const express = require('express');
const rateLimit = require('express-rate-limit');
const pool = require('../db');
const { loadClient } = require('../middleware/clientAuth');

const router = express.Router();

// Only the fields the public catalog shows: internal ids (owner, seller) stay private
const PUBLIC_COMPANY_FIELDS = `
  companies.id, companies.title, companies.region, companies.oked, companies.realactivity,
  companies.activity, companies.licenses, companies.price, companies.taxes, companies.finances,
  admins.name, admins.phone_number
`;

// Limits requests from one IP across all companies, so the form can't flood brokers with fake leads
const requestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  message: { message: "Too many requests. Please try again later." }
});

// Fetch all companies
router.get('/companies', async(req, res) => {
  try {
    const query = `SELECT ${PUBLIC_COMPANY_FIELDS} FROM companies JOIN admins ON admins.id=companies.owner_id WHERE companies.status = 'active' AND admins.is_active;`;

    const result = await pool.query(query);
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ error: 'Internal server error during search' });
  }
});

// Filtering for client
router.post('/companies/search/', async (req, res) => {
  try {
    const { finances, license, realactivity, priceMax, priceMin, region } = req.body;

    if (realactivity !== undefined && !Array.isArray(realactivity)) {
      return res.status(400).json({ message: 'Invalid realactivity' });
    }
    const numbers = [priceMin, priceMax, ...Object.values(finances || {})];
    if (numbers.some(n => n !== undefined && n !== null && n !== '' && !Number.isFinite(Number(n)))) {
      return res.status(400).json({ message: 'Invalid number' });
    }
    let query = `SELECT ${PUBLIC_COMPANY_FIELDS} FROM companies JOIN admins ON admins.id=companies.owner_id WHERE companies.status='active' AND admins.is_active`;
    const values = [];

    if (priceMin) {
      values.push(priceMin)
      query += ` AND price >= $${values.length}`;
    }

    if (priceMax) {
      values.push(priceMax)
      query += ` AND price <= $${values.length}`;
    }

    if (priceMin && priceMax && Number(priceMin) > Number(priceMax)) {
      return res.status(400).json({ message: 'priceMin cannot be greater than priceMax' });
    }

    if (finances && finances.sgdMin) {
      values.push(finances.sgdMin);
      query += ` AND ((finances->>'sgd')::numeric >= $${values.length} OR (finances->>'sgd') IS NULL)`;
    }

    if (finances && finances.sgdMax) {
      values.push(finances.sgdMax);
      query += ` AND ((finances->>'sgd')::numeric <= $${values.length} OR (finances->>'sgd') IS NULL)`;
    }

    if (finances && finances.punMax) {
      values.push(finances.punMax);
      query += ` AND ((finances->>'pun')::numeric <= $${values.length} OR (finances->>'pun') IS NULL)`;
    }

    if (finances && finances.punMin) {
      values.push(finances.punMin);
      query += ` AND ((finances->>'pun')::numeric >= $${values.length} OR (finances->>'pun') IS NULL)`;
    }

    if (finances && finances.osMax) {
      values.push(finances.osMax);
      query += ` AND ((finances->>'os')::numeric <= $${values.length} OR (finances->>'os') IS NULL)`;
    }

    if (finances && finances.osMin) {
      values.push(finances.osMin);
      query += ` AND ((finances->>'os')::numeric >= $${values.length} OR (finances->>'os') IS NULL)`;
    }

    if (finances && finances.fotMax) {
      values.push(finances.fotMax);
      query += ` AND ((finances->>'fot')::numeric <= $${values.length} OR (finances->>'fot') IS NULL)`;
    }

    if (finances && finances.fotMin) {
      values.push(finances.fotMin);
      query += ` AND ((finances->>'fot')::numeric >= $${values.length} OR (finances->>'fot') IS NULL)`;
    }

    if (region) {
      values.push(region);
      query += ` AND region = $${values.length}`;
    }

    if (license === 'yes') {
      query += ` AND licenses is not NULL `
    }

    if (license === 'no') {
      query += ` AND licenses is NULL `
    }

    if (realactivity && realactivity.length > 0) {
      values.push(realactivity);
      query += ` AND realactivity = ANY($${values.length})`;
    }

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(200).json({
        message: 'No companies found',
        companies: []
      });
    }

    res.status(200).json({
      message: 'Filter successfully applied!',
      companies: result.rows
    });
  } catch (error) {
    console.error("❌ Error during filtering:", error);
    res.status(500).json({ error: 'Internal server error during search' });
  }
});

router.post('/request', requestLimiter, async (req, res) => {
  try {
    const { name, phone_number, company_id} = req.body;

    // Validate public input: limits match the clients table, phone matches the form mask
    if (typeof name !== 'string' || name.trim().length === 0 || name.trim().length > 20) {
      return res.status(400).json({ message: 'Invalid name' });
    }
    if (typeof phone_number !== 'string' || !/^\+7\(\d{3}\)-\d{3}-\d{2}-\d{2}$/.test(phone_number)) {
      return res.status(400).json({ message: 'Invalid phone number' });
    }
    if (!Number.isInteger(company_id) || company_id <= 0) {
      return res.status(400).json({ message: 'Invalid company' });
    }

    // Requests are accepted only for companies that are still on sale by an active broker
    const ownerQuery = `
      SELECT companies.owner_id FROM companies JOIN admins ON admins.id=companies.owner_id
      WHERE companies.id = $1 AND companies.status = 'active' AND admins.is_active
    `;
    const ownerResult = await pool.query(ownerQuery, [company_id]);

    if (ownerResult.rows.length === 0) {
      return res.status(404).json({ message: 'Company not found' });
    }

    const admin_id = ownerResult.rows[0].owner_id;

    // The unique index (company_id, ip_address) keeps one request per company from one IP, even for parallel requests
    // A logged-in client's request is linked to the account, so they can follow it
    const account = await loadClient(req);

    const query = `
      INSERT INTO clients (name, phone_number, company_id, admin_id, ip_address, user_id)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT DO NOTHING
        RETURNING id, name, phone_number, company_id, status, created_at;
    `;

    const values = [name.trim(), phone_number, company_id, admin_id, req.ip, account ? account.id : null];
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(409).json({ message: 'Request already submitted' });
    }

    res.status(201).json({
      message: 'Request successfully submitted!',
      company: result.rows[0]
    });
  } catch (error) {
    console.error("❌ Error submitting request:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
