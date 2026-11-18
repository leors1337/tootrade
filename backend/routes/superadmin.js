const express = require('express');
const bcrypt = require('bcrypt');
const pool = require('../db');
const { authenticateToken, onlySuperAdmin, setTokenCookie } = require('../middleware/auth');

const router = express.Router();

// All super admin routes require a super admin's own token (not one opened in a broker's account)
router.use(authenticateToken, onlySuperAdmin);

const MIN_PASSWORD_LENGTH = 8;

// Limits match the admins table
const validateBroker = ({ name, surname, phone_number, email, password }, isNew) => {
  const isText = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;

  if (!isText(name, 15)) return 'Invalid name';
  if (!isText(surname, 15)) return 'Invalid surname';
  if (!isText(phone_number, 20)) return 'Invalid phone number';
  if (!isText(email, 100) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Invalid email';

  // On update an empty password means "keep the current one"
  if (isNew || password) {
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH || password.length > 72) {
      return 'Invalid password';
    }
  }
  return null;
};

const parseId = (value) => (/^\d+$/.test(String(value)) ? Number(value) : null);

// Totals across all brokers for the KPI row
router.get('/overview', async (req, res) => {
  try {
    const query = `
      SELECT
        (SELECT COUNT(*) FROM admins WHERE role = 'broker') AS brokers_total,
        (SELECT COUNT(*) FROM admins WHERE role = 'broker' AND is_active) AS brokers_active,
        (SELECT COUNT(*) FROM companies WHERE status = 'active') AS active_companies,
        (SELECT COUNT(*) FROM clients WHERE status = 'new') AS clients_new,
        (SELECT COALESCE(SUM(final_price), 0) FROM companies WHERE status = 'sold') AS sales_volume;
    `;
    const result = await pool.query(query);
    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error("❌ Error fetching overview:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Brokers with the numbers of their dashboards
router.get('/brokers', async (req, res) => {
  try {
    const query = `
      SELECT
        a.id, a.name, a.surname, a.phone_number, a.email, a.is_active, a.last_login_at, a.created_at,
        COALESCE(comp.active_companies, 0) AS active_companies,
        COALESCE(comp.sold_companies, 0) AS sold_companies,
        COALESCE(comp.sales_volume, 0) AS sales_volume,
        COALESCE(cl.clients_total, 0) AS clients_total,
        COALESCE(cl.clients_new, 0) AS clients_new,
        COALESCE(sl.sellers_total, 0) AS sellers_total
      FROM admins a
      LEFT JOIN (
        SELECT owner_id,
          COUNT(*) FILTER (WHERE status = 'active') AS active_companies,
          COUNT(*) FILTER (WHERE status = 'sold') AS sold_companies,
          SUM(final_price) FILTER (WHERE status = 'sold') AS sales_volume
        FROM companies GROUP BY owner_id
      ) comp ON comp.owner_id = a.id
      LEFT JOIN (
        SELECT admin_id,
          COUNT(*) AS clients_total,
          COUNT(*) FILTER (WHERE status = 'new') AS clients_new
        FROM clients GROUP BY admin_id
      ) cl ON cl.admin_id = a.id
      LEFT JOIN (
        SELECT admin_id, COUNT(*) AS sellers_total FROM sellers GROUP BY admin_id
      ) sl ON sl.admin_id = a.id
      WHERE a.role = 'broker'
      ORDER BY a.id;
    `;
    const result = await pool.query(query);
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Error fetching brokers:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Add a broker
router.post('/brokers', async (req, res) => {
  try {
    const error = validateBroker(req.body, true);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const { name, surname, phone_number, email, password } = req.body;
    const password_hash = await bcrypt.hash(password, 10);

    const query = `
      INSERT INTO admins (name, surname, phone_number, email, password_hash, role)
      VALUES ($1, $2, $3, $4, $5, 'broker')
      RETURNING id;
    `;
    const values = [name.trim(), surname.trim(), phone_number.trim(), email.trim(), password_hash];
    const result = await pool.query(query, values);

    res.status(201).json({ message: 'Broker successfully added!', id: result.rows[0].id });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'Email already exists' });
    }
    console.error("❌ Error adding broker:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Change a broker's data; the password changes only when a new one is sent
router.put('/brokers/:id', async (req, res) => {
  try {
    const brokerId = parseId(req.params.id);
    const error = brokerId ? validateBroker(req.body, false) : 'Invalid id';
    if (error) {
      return res.status(400).json({ message: error });
    }

    const { name, surname, phone_number, email, password } = req.body;
    const password_hash = password ? await bcrypt.hash(password, 10) : null;

    const query = `
      UPDATE admins
      SET name=$1, surname=$2, phone_number=$3, email=$4, password_hash=COALESCE($5, password_hash)
      WHERE id=$6 AND role='broker'
      RETURNING id;
    `;
    const values = [name.trim(), surname.trim(), phone_number.trim(), email.trim(), password_hash, brokerId];
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Broker not found' });
    }

    res.status(200).json({ message: 'Broker successfully updated!' });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'Email already exists' });
    }
    console.error("❌ Error updating broker:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Block / unblock: a blocked broker can't log in, and their companies leave the public site
router.patch('/brokers/:id/status', async (req, res) => {
  try {
    const brokerId = parseId(req.params.id);
    const { is_active } = req.body;
    if (!brokerId || typeof is_active !== 'boolean') {
      return res.status(400).json({ message: 'Invalid input' });
    }

    const result = await pool.query(
        `UPDATE admins SET is_active=$1 WHERE id=$2 AND role='broker' RETURNING id;`,
        [is_active, brokerId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Broker not found' });
    }

    res.status(200).json({ message: is_active ? 'Broker unblocked' : 'Broker blocked' });
  } catch (error) {
    console.error("❌ Error changing broker status:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete a broker. With transfer_to their companies, requests and sellers go to another broker,
// without it they are deleted together with the broker
router.delete('/brokers/:id', async (req, res) => {
  const brokerId = parseId(req.params.id);
  const transferTo = req.body && req.body.transfer_to ? parseId(req.body.transfer_to) : null;

  if (!brokerId || (req.body && req.body.transfer_to && (!transferTo || transferTo === brokerId))) {
    return res.status(400).json({ message: 'Invalid input' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const brokerCheck = await client.query(`SELECT 1 FROM admins WHERE id=$1 AND role='broker' FOR UPDATE`, [brokerId]);
    if (brokerCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Broker not found' });
    }

    if (transferTo) {
      const targetCheck = await client.query(`SELECT 1 FROM admins WHERE id=$1 AND role='broker' FOR UPDATE`, [transferTo]);
      if (targetCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'Target broker not found' });
      }

      await client.query('UPDATE sellers SET admin_id=$1 WHERE admin_id=$2', [transferTo, brokerId]);
      await client.query('UPDATE companies SET owner_id=$1 WHERE owner_id=$2', [transferTo, brokerId]);
      await client.query('UPDATE clients SET admin_id=$1 WHERE admin_id=$2', [transferTo, brokerId]);
    } else {
      // Explicit order: companies.seller_id is ON DELETE RESTRICT, so sellers go after the companies
      await client.query('DELETE FROM clients WHERE admin_id=$1', [brokerId]);
      await client.query('DELETE FROM companies WHERE owner_id=$1', [brokerId]);
      await client.query('DELETE FROM sellers WHERE admin_id=$1', [brokerId]);
    }

    await client.query('DELETE FROM admins WHERE id=$1', [brokerId]);
    await client.query('COMMIT');

    res.status(200).json({ message: 'Broker successfully deleted!' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error("❌ Error deleting broker:", error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Open a broker's account: the super admin works in the usual broker panel and can return at any time
router.post('/brokers/:id/impersonate', async (req, res) => {
  try {
    const brokerId = parseId(req.params.id);
    if (!brokerId) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    const result = await pool.query(
        `SELECT id, email FROM admins WHERE id=$1 AND role='broker' AND is_active`,
        [brokerId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Broker not found' });
    }

    const broker = result.rows[0];
    setTokenCookie(req, res, { email: broker.email, id: broker.id, impersonated_by: req.user.id });
    res.status(200).json({ message: 'Impersonation started' });
  } catch (error) {
    console.error("❌ Error starting impersonation:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
