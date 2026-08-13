const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const express = require('express');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const { Pool } = require('pg');
require('dotenv').config();

const jwt_token = process.env.JWT_SECRET;

const app = express();

app.use(cors({
  origin: process.env.ALLOWED_ORIGIN,
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());
app.use(express.static('../frontend'));

const pool = new Pool({
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
});

pool.connect()
    .then(() => console.log("✅ Connection success"))
    .catch(err => console.log("❌ Error:", err.stack));

// Rate limiting to protect against brute-force attacks
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes in milliseconds
  max: 10, // 10 attempts
  message: { message: "Too many login attempts. Please try again later." }
});

// Token verification middleware
const authenticateToken = (req, res, next) => {
  const token = req.cookies.token;

  if (!token) {
    return res.status(401).json({ message: 'Connection is prohibited' });
  }

  try {
    const token_verify = jwt.verify(token, jwt_token);

    req.user = token_verify;

    next();
  } catch (error) {
    // If the token is invalid or expired
    return res.status(403).json({ message: 'Invalid token' });
  }
};

// Client Routes
// Fetch all companies
app.get('/api/client/companies', async(req, res) => {
  try {
    const query = `SELECT companies.*, admins.id AS admin_id, admins.name, admins.phone_number FROM companies JOIN admins ON admins.id=companies.owner_id WHERE companies.status = 'active';`;

    const result = await pool.query(query);
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ error: 'Internal server error during search' });
  }
});

// Filtering for client
app.post('/api/client/companies/search/', async (req, res) => {
  try {
    const { finances, license, realactivity, priceMax, priceMin, region } = req.body;
    let query = `SELECT companies.*, admins.id AS admin_id, admins.name, admins.phone_number FROM companies JOIN admins ON admins.id=companies.owner_id WHERE companies.status='active'`;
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

app.post('/api/client/request', async (req, res) => {
  try {
    const { name, phone_number, company_id} = req.body;

    const ownerQuery = 'SELECT owner_id FROM companies WHERE id = $1';
    const ownerResult = await pool.query(ownerQuery, [company_id]);

    if (ownerResult.rows.length === 0) {
      return res.status(404).json({ message: 'Company not found' });
    }

    const admin_id = ownerResult.rows[0].owner_id;

    const query = `
      INSERT INTO clients (name, phone_number, company_id, admin_id)
      VALUES ($1, $2, $3, $4)
        RETURNING *;
    `;

    const values = [name, phone_number, company_id, admin_id];
    const result = await pool.query(query, values);

    res.status(201).json({
      message: 'Request successfully submitted!',
      company: result.rows[0]
    });
  } catch (error) {
    console.error("❌ Error submitting request:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Authorization and token issuance
app.post('/api/admins', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password || typeof email !== 'string') {
      return res.status(400).json({ message: 'Invalid input' });
    }

    const query = `
      SELECT * FROM admins
      WHERE email=$1
    `;

    const values = [email];
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, result.rows[0].password_hash);
    if (isMatch === true) {
      // Issue token
      const token = jwt.sign(
          {
            email: result.rows[0].email,
            id: result.rows[0].id
          },
          jwt_token,
          { expiresIn: '2h' }
      );

      res.cookie('token', token, {
        httpOnly: true,
        maxAge: 2*60*60*1000,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict'
      });

      res.status(200).json({
        message: 'Successfully authorized: ',
        name: result.rows[0].name
      });
    } else {
      res.status(401).json({
        message: 'Invalid credentials'
      });
    }
  } catch (error) {
    console.error("❌ Error during authorization:", error);
    res.status(500).json({ error: 'Internal server error during search' });
  }
});

// Apply token verification globally for all subsequent routes
app.use('/api', authenticateToken);

// Admin Routes
// Route to add a new company
app.post('/api/admin/add/companies', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const owner_id = req.user.id;
    const { title, oked, region, realactivity, activity, licenses, price, taxes, finances, seller_id, new_seller } = req.body;

    let finalSellerId = seller_id;

    if (!finalSellerId && new_seller) {
      const insertSellerQuery = `
        INSERT INTO sellers (admin_id, name, surname, phone_number)
        VALUES ($1, $2, $3, $4)
        RETURNING id;
      `;
      const values = [owner_id, new_seller.name, new_seller.surname, new_seller.phone_number];
      const sellerResult = await client.query(insertSellerQuery, values);
      finalSellerId = sellerResult.rows[0].id;
    }

    const query = `
      INSERT INTO companies (owner_id, title, region, oked, realactivity, activity, licenses, price, taxes, finances, seller_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *;
    `;

    const companyValues = [owner_id, title, region, oked, realactivity, activity, licenses, price, taxes, finances, finalSellerId];
    const result = await client.query(query, companyValues);

    await client.query('COMMIT');

    res.status(201).json({
      message: 'Company successfully added!',
      company: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("❌ Error saving company:", error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Route to get all companies
app.get('/api/admin/get/companies', async (req, res) => {
  try {
    // Query the database: select everything from the companies table
    // ORDER BY id DESC means "sort descending", so new ones are on top
    const owner_id = req.user.id;

    const isArchived = req.query.status === 'archived';
    const statusCondition = isArchived ? "comp.status != 'active'" : "comp.status = 'active'";

    const query = `
      SELECT comp.* FROM companies comp
      LEFT JOIN clients cl ON cl.company_id = comp.id
      WHERE comp.owner_id=$1 AND ${statusCondition}
      GROUP BY comp.id
      ORDER BY MAX(cl.created_at) DESC NULLS LAST, comp.id DESC;
    `;

    const values = [owner_id];
    const result = await pool.query(query, values);

    // Send array with companies to frontend
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Error fetching companies:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route to get all clients
app.get('/api/admin/get/clients', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const company_id = req.query.company_id;

    let query = `SELECT * FROM clients WHERE admin_id=$1`;
    const values = [owner_id];

    if (company_id) {
      values.push(company_id);
      query += ` AND company_id=$2`;
    }

    query += ` ORDER BY id DESC;`;

    const result = await pool.query(query, values);

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Error fetching clients:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route to get all sellers
app.get('/api/admin/get/sellers', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const query = `SELECT * FROM sellers WHERE admin_id=$1 ORDER BY id DESC;`;

    const values = [owner_id];
    const result = await pool.query(query, values);

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Error fetching sellers:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/admin/crm/clients', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const query = `SELECT cl.*, com.title, com.price, com.status AS company_status FROM clients cl LEFT JOIN companies com ON cl.admin_id=com.owner_id AND cl.company_id=com.id WHERE admin_id=$1 ORDER BY id DESC;`;

    const values = [owner_id];
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(200).json({ message: 'No clients found' });
    }

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Error fetching clients:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route to add a note
app.post('/api/admin/clients/note-add', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { noteBody, clientId} = req.body;
    const query = `UPDATE clients SET notes = COALESCE(notes, '[]'::jsonb) || $1::jsonb WHERE id=$2 AND admin_id=$3 RETURNING *;`;

    const values = [noteBody, clientId, owner_id];
    const result = await pool.query(query, values);
    res.status(200).json({ message: 'Note added!', result });
  } catch (error) {
    console.error("❌ Error adding note:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route to change client status
app.put('/api/admin/clients/status', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { statusSelect, clientId } = req.body;

    const query = `
      UPDATE clients
      SET status=$1
      WHERE id=$2 AND admin_id=$3
      RETURNING *;
    `;

    const values = [statusSelect, clientId, owner_id];
    const result = await pool.query(query, values);
    res.status(200).json({ message: 'Status successfully changed!', result });
  } catch (error) {
    console.error("❌ Error changing status:", error);
    res.status(500).json({error: 'Internal server error'});
  }
});

// Route to delete a client
app.delete('/api/admin/clients/delete', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { clientId } = req.body;

    const query = `
      DELETE FROM clients WHERE id=$1 AND admin_id=$2
      RETURNING *;
    `;

    const values = [clientId, owner_id];
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'No client found' });
    }

    res.status(200).json({ message: 'Request successfully deleted!' });
  } catch (error) {
    console.error("❌ Error changing status:", error);
    res.status(500).json({error: 'Internal server error'});
  }
});

// Route to delete a seller
app.delete('/api/admin/sellers/delete', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { sellerId } = req.body;

    const query = `
      DELETE FROM sellers WHERE id=$1 AND admin_id=$2
      RETURNING *;
    `;

    const values = [sellerId, owner_id];
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'No seller found' });
    }

    res.status(200).json({ message: 'Seller successfully deleted!' });
  } catch (error) {
    console.error("❌ Error changing status:", error);
    res.status(400).json({error: 'Internal server error'});
  }
});

app.get('/api/admin/crm/sellers', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const query = `
      SELECT sl.*, com.title, com.price, com.id AS company_id, com.status
      FROM sellers sl 
      LEFT JOIN companies com ON sl.admin_id=com.owner_id 
      AND sl.id=com.seller_id 
      WHERE sl.admin_id=$1 
      ORDER BY sl.id DESC;
    `;

    const result = await pool.query(query, [owner_id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'No sellers found' });
    }

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Error fetching clients:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route to add a note
app.post('/api/admin/sellers/note-add', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { noteBody, sellerId} = req.body;
    const query = `UPDATE sellers SET notes = COALESCE(notes, '[]'::jsonb) || $1::jsonb WHERE id=$2 AND admin_id=$3 RETURNING *;`;

    const values = [noteBody, sellerId, owner_id];
    const result = await pool.query(query, values);

    res.status(200).json({ message: 'Note added!'});
  } catch (error) {
    console.error("❌ Error adding note:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get(`/api/admin/get/sellers/:id`, async (req, res) => {
  try {
    const owner_id = req.user.id;
    const company_id = req.params.id;
    const query = `
      SELECT s.* FROM sellers s LEFT JOIN companies c ON c.seller_id = s.id WHERE c.owner_id=$1 AND c.id=$2;
    `;
    const values = [owner_id, company_id];
    const result = await pool.query(query, values);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'No sellers found' });
    }
    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error("❌ Error adding note:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put(`/api/admin/update/sellers/:id`, async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { newSellerData } = req.body;
    const seller_id = req.params.id;
    const { name, surname, phone_number } = newSellerData;

    const query = `
      UPDATE sellers 
      SET name=$1, surname=$2, phone_number=$3
      WHERE admin_id=$4 AND id=$5
      RETURNING *;
    `;

    const values = [name, surname, phone_number, owner_id, seller_id];
    const result = await pool.query(query, values);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'No sellers found' });
    }

    res.status(200).json({ message: 'Seller successfully updated!', id: result.rows[0].id });
  } catch (error) {
    console.error("❌ Error adding note:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route to delete a company by its ID
app.delete('/api/admin/delete/companies/:id', async (req, res) => {
  try {
    const owner_id = req.user.id;
    // Extract the ID from the URL path
    const companyId = req.params.id;

    // SQL query: delete row from companies table where id equals our value
    const query = 'DELETE FROM companies WHERE id = $1 AND owner_id=$2 RETURNING *;';
    const result = await pool.query(query, [companyId, owner_id]);

    // If the database didn't delete anything (ID doesn't exist), return error
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Company not found' });
    }

    // If everything is successful, send response to frontend
    res.status(200).json({ message: 'Company successfully deleted' });

  } catch (error) {
    console.error("❌ Error deleting company:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Load profile
app.get('/api/admins/', async (req, res) => {
  try {
    const owner_id = req.user.id;

    const query = 'SELECT name, surname FROM admins WHERE id = $1;';

    const values = [owner_id]
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error("Error loading profile:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Filtering
app.post('/api/admin/companies/search/', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { is_archived, status, seller, finances, license, realactivity, priceMax, priceMin, region } = req.body;

    let query = `
      SELECT c.*
      FROM companies c
      LEFT JOIN sellers s ON c.seller_id = s.id
      WHERE c.owner_id = $1
    `;

    const values = [owner_id];
    const conditions = [];

    if (is_archived) {
      conditions.push(`c.status != 'active'`);
    } else {
      conditions.push(`c.status = 'active'`);
    }

    if (status && status === 'sold') {
      conditions.push(`c.status = 'sold'`);
    } else if (status && status === 'unsold') {
      conditions.push(`c.status = 'unsold'`);
    }

    if (seller && seller !== "all") {
      values.push(seller);
      conditions.push(`s.id = $${values.length}`);
    }

    if (priceMin) {
      values.push(priceMin);
      conditions.push(`c.price >= $${values.length}`);
    }

    if (priceMax) {
      values.push(priceMax);
      conditions.push(`c.price <= $${values.length}`);
    }

    if (finances) {
      if (finances.sgdMin) {
        values.push(finances.sgdMin);
        conditions.push(`((c.finances->>'sgd')::numeric >= $${values.length} OR (c.finances->>'sgd') IS NULL)`);
      }
      if (finances.sgdMax) {
        values.push(finances.sgdMax);
        conditions.push(`((c.finances->>'sgd')::numeric <= $${values.length} OR (c.finances->>'sgd') IS NULL)`);
      }
      if (finances.punMin) {
        values.push(finances.punMin);
        conditions.push(`((c.finances->>'pun')::numeric >= $${values.length} OR (c.finances->>'pun') IS NULL)`);
      }
      if (finances.punMax) {
        values.push(finances.punMax);
        conditions.push(`((c.finances->>'pun')::numeric <= $${values.length} OR (c.finances->>'pun') IS NULL)`);
      }
      if (finances.osMin) {
        values.push(finances.osMin);
        conditions.push(`((c.finances->>'os')::numeric >= $${values.length} OR (c.finances->>'os') IS NULL)`);
      }
      if (finances.osMax) {
        values.push(finances.osMax);
        conditions.push(`((c.finances->>'os')::numeric <= $${values.length} OR (c.finances->>'os') IS NULL)`);
      }
      if (finances.fotMin) {
        values.push(finances.fotMin);
        conditions.push(`((c.finances->>'fot')::numeric >= $${values.length} OR (c.finances->>'fot') IS NULL)`);
      }
      if (finances.fotMax) {
        values.push(finances.fotMax);
        conditions.push(`((c.finances->>'fot')::numeric <= $${values.length} OR (c.finances->>'fot') IS NULL)`);
      }
    }

    if (region !== 'all') {
      values.push(region);
      conditions.push(`c.region = $${values.length}`);
    }

    if (license === 'yes') {
      conditions.push(`c.licenses IS NOT NULL`);
    } else if (license === 'no') {
      conditions.push(`c.licenses IS NULL`);
    }

    if (realactivity && realactivity.length > 0) {
      values.push(realactivity);
      conditions.push(`c.realactivity = ANY($${values.length})`);
    }

    if (conditions.length > 0) {
      query += ` AND ` + conditions.join(' AND ') + `;`;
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

// Find company on card click
app.get('/api/admin/get/companies/:id', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const companyId = req.params.id;

    const query = 'SELECT * FROM companies WHERE id = $1 AND owner_id=$2';
    const result = await pool.query(query, [companyId, owner_id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Company not found' });
    }

    // If everything is successful, send response to frontend
    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error("❌ Error during modification:", error);
    res.status(500).json({ error: 'Internal server error during search' });
  }
});

// Modify data
app.put('/api/admin/update/companies/:id', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const owner_id = req.user.id;
    const companyId = req.params.id;

    const { title, oked, region, realactivity, activity, licenses, price, taxes, finances, seller_id, new_seller } = req.body;

    let finalSellerId = seller_id;

    if (!finalSellerId && new_seller) {
      const insertSellerQuery = `
        INSERT INTO sellers (admin_id, name, surname, phone_number)
        VALUES ($1, $2, $3, $4)
        RETURNING id;
      `;
      const sellerValues = [owner_id, new_seller.name, new_seller.surname, new_seller.phone_number];
      const sellerResult = await client.query(insertSellerQuery, sellerValues);

      finalSellerId = sellerResult.rows[0].id;
    }

    const updateCompanyQuery = `
      UPDATE companies
      SET title=$1, oked=$2, region=$3, realactivity=$4, activity=$5, licenses=$6, price=$7, taxes=$8, finances=$9, seller_id=$10
      WHERE id=$11 AND owner_id=$12
      RETURNING *;
    `;
    const companyValues = [title, oked, region, realactivity, activity, licenses, price, taxes, finances, finalSellerId, companyId, owner_id];
    const result = await client.query(updateCompanyQuery, companyValues);

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Company not found' });
    }

    await client.query('COMMIT');

    res.status(200).json({
      message: 'Data has been modified',
      company: result.rows[0]
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error("❌ Error during modification:", error);
    res.status(500).json({ error: 'Internal server error during search' });
  } finally {
    client.release();
  }
});

app.put('/api/admin/companies/archive/:id', async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const owner_id = req.user.id;
    const companyId = req.params.id;
    const { status, client_id, final_price, archive_reason } = req.body;

    const companyQuery = `
        UPDATE companies 
        SET status=$1, client_id=$2, final_price=$3, archive_reason=$4, archived_at=CURRENT_TIMESTAMP
        WHERE owner_id=$5 AND id=$6
        RETURNING *;
    `;
    const companyValues = [status, client_id, final_price, archive_reason, owner_id, companyId];
    const companyResult = await client.query(companyQuery, companyValues);

    if (companyResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Company not found' });
    }

    if (status === "sold") {
      if (client_id) {
        await client.query(
            `UPDATE clients SET status='success' WHERE admin_id=$1 AND id=$2`,
            [owner_id, client_id]
        );
        await client.query(
            `UPDATE clients SET status='denial' WHERE admin_id=$1 AND company_id=$2 AND id != $3`,
            [owner_id, companyId, client_id]
        );
      }
    } else {
      await client.query(
          `UPDATE clients SET status='denial' WHERE admin_id=$1 AND company_id=$2`,
          [owner_id, companyId]
      );
    }

    await client.query('COMMIT');

    res.status(200).json({
      message: 'Company successfully archived and statuses updated!',
      company: companyResult.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("❌ Error during archivation:", error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Unarchive route
app.put('/api/admin/companies/unarchive/:id', async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const owner_id = req.user.id;
    const companyId = req.params.id;

    const unarchiveCompanyQuery = `
      UPDATE companies 
      SET 
        status = 'active', 
        client_id = NULL, 
        final_price = NULL, 
        archive_reason = NULL, 
        archived_at = NULL 
      WHERE owner_id = $1 AND id = $2
      RETURNING *;
    `;
    const companyResult = await client.query(unarchiveCompanyQuery, [owner_id, companyId]);

    await client.query(
        `UPDATE clients SET status = 'work' WHERE admin_id = $1 AND company_id = $2`,
        [owner_id, companyId]
    );

    await client.query('COMMIT');

    res.status(200).json({
      message: 'Company successfully returned to catalog, statuses reset to work!',
      company: companyResult.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("❌ Error during unarchivation:", error);
    res.status(500).json({ error: 'Internal server error during unarchivation' });
  } finally {
    client.release();
  }
});

// --- STATISTICS ---
app.get('/api/admin/statistics/get-admins', async (req, res) => {
  try {
    const query = `SELECT id, name, surname FROM admins`;

    const result = await pool.query(query);

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error loading profile:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Sales volume
app.get('/api/admin/statistics/sales-volume', async (req, res) => {
  try {
    const { period, region, realactivity, broker } = req.query;

    const values = [];
    const conditions = [];

    let query = `
      SELECT 
          TO_CHAR(DATE_TRUNC('month', archived_at), 'YYYY-MM') AS month_label,
          SUM(final_price) AS total_volume
      FROM companies
      WHERE
        status = 'sold' 
        AND archived_at IS NOT NULL
    `;

    //FILTERS
    if (period === 'this_year') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE)`);
    } else if (period === 'last_year') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - 1`);
    } else if (period === 'q1') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 1`);
    } else if (period === 'q2') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 2`);
    } else if (period === 'q3') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 3`);
    } else if (period === 'q4') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 4`);
    }

    if (region && region !== 'all') {
      values.push(region);
      conditions.push(`region = $${values.length}`);
    }

    if (realactivity && realactivity.length > 0) {
      const activitiesArray = Array.isArray(realactivity)
          ? realactivity
          : realactivity.split(',');

      values.push(activitiesArray);
      conditions.push(`realactivity = ANY($${values.length})`);
    }

    if (broker && broker !== 'all') {
      values.push(broker);
      conditions.push(`owner_id = $${values.length}`);
    }

    if (conditions.length > 0) {
      query += ` AND ` + conditions.join(' AND ');
    }

    // GROUP AND SORT
    query += `
      GROUP BY DATE_TRUNC('month', archived_at)
      ORDER BY DATE_TRUNC('month', archived_at) ASC;
    `;

    const result = await pool.query(query, values);

    const labels = [];
    const volumes = [];

    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    result.rows.forEach(row => {
      const [year, month] = row.month_label.split('-');

      const formattedLabel = `${monthNames[parseInt(month) - 1]} ${year}`;

      labels.push(formattedLabel);

      volumes.push(parseFloat(row.total_volume) || 0);
    });

    res.status(200).json({ labels, volumes });

  } catch (error) {
    console.error("❌ Error fetching sales volume analytics:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- STATISTICS: WIN / LOSS RATIO ---
app.get('/api/admin/statistics/win-loss', async (req, res) => {
  try {
    const { period, region, broker, realactivity } = req.query;

    const values = [];
    const conditions = [];

    let query = `
      SELECT 
        COUNT(CASE WHEN status = 'sold' THEN 1 END) AS sold_count,
        COUNT(CASE WHEN status = 'unsold' THEN 1 END) AS unsold_count
      FROM companies
      WHERE status IN ('sold', 'unsold')
    `;

    if (region && region !== 'all') {
      values.push(region);
      conditions.push(`region = $${values.length}`);
    }

    if (broker && broker !== 'all') {
      values.push(broker);
      conditions.push(`owner_id = $${values.length}`);
    }

    if (realactivity && realactivity.length > 0) {
      const activitiesArray = Array.isArray(realactivity) ? realactivity : realactivity.split(',');
      values.push(activitiesArray);
      conditions.push(`realactivity = ANY($${values.length})`);
    }

    if (period === 'this_year') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE)`);
    } else if (period === 'last_year') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - 1`);
    } else if (period === 'q1') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 1`);
    } else if (period === 'q2') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 2`);
    } else if (period === 'q3') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 3`);
    } else if (period === 'q4') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 4`);
    }

    if (conditions.length > 0) {
      query += ` AND ` + conditions.join(' AND ');
    }

    const result = await pool.query(query, values);

    const sold = parseInt(result.rows[0].sold_count) || 0;
    const unsold = parseInt(result.rows[0].unsold_count) || 0;

    res.status(200).json({ sold, unsold });

  } catch (error) {
    console.error("❌ Error fetching win/loss analytics:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- STATISTICS: LEADERBOARD ---
app.get('/api/admin/statistics/leaderboard', async (req, res) => {
  try {
    const { period, region, broker, realactivity } = req.query;

    const values = [];
    const conditions = [];

    let query = `
      SELECT 
        a.name,
        a.surname,
        SUM(c.final_price) AS total_volume
      FROM companies c
      JOIN admins a ON c.owner_id = a.id
      WHERE c.status = 'sold'
    `;

    if (region && region !== 'all') {
      values.push(region);
      conditions.push(`c.region = $${values.length}`);
    }

    if (broker && broker !== 'all') {
      values.push(broker);
      conditions.push(`c.owner_id = $${values.length}`);
    }

    if (realactivity && realactivity.length > 0) {
      const activitiesArray = Array.isArray(realactivity) ? realactivity : realactivity.split(',');
      values.push(activitiesArray);
      conditions.push(`c.realactivity = ANY($${values.length})`);
    }

    if (period === 'this_year') {
      conditions.push(`EXTRACT(YEAR FROM c.archived_at) = EXTRACT(YEAR FROM CURRENT_DATE)`);
    } else if (period === 'last_year') {
      conditions.push(`EXTRACT(YEAR FROM c.archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - 1`);
    } else if (period === 'q1') {
      conditions.push(`EXTRACT(YEAR FROM c.archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM c.archived_at) = 1`);
    } else if (period === 'q2') {
      conditions.push(`EXTRACT(YEAR FROM c.archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM c.archived_at) = 2`);
    } else if (period === 'q3') {
      conditions.push(`EXTRACT(YEAR FROM c.archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM c.archived_at) = 3`);
    } else if (period === 'q4') {
      conditions.push(`EXTRACT(YEAR FROM c.archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM c.archived_at) = 4`);
    }

    if (conditions.length > 0) {
      query += ` AND ` + conditions.join(' AND ');
    }

    query += `
      GROUP BY a.id, a.name, a.surname
      ORDER BY total_volume DESC
    `;

    const result = await pool.query(query, values);

    const labels = [];
    const volumes = [];

    result.rows.forEach(row => {
      labels.push(`${row.name} ${row.surname}`);
      volumes.push(parseFloat(row.total_volume) || 0);
    });

    res.status(200).json({ labels, volumes });

  } catch (error) {
    console.error("❌ Error fetching leaderboard analytics:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- STATISTICS: REGION vs. ACTIVITY ---
app.get('/api/admin/statistics/regions', async (req, res) => {
  try {
    const { period, region, broker, realactivity } = req.query;

    const values = [];
    const conditions = [];

    let query = `
      SELECT 
        region,
        realactivity,
        SUM(final_price) AS total_volume
      FROM companies
      WHERE status = 'sold'
    `;

    if (region && region !== 'all') {
      values.push(region);
      conditions.push(`region = $${values.length}`);
    }

    if (broker && broker !== 'all') {
      values.push(broker);
      conditions.push(`owner_id = $${values.length}`);
    }

    if (realactivity && realactivity.length > 0) {
      const activitiesArray = Array.isArray(realactivity) ? realactivity : realactivity.split(',');
      values.push(activitiesArray);
      conditions.push(`realactivity = ANY($${values.length})`);
    }

    if (period === 'this_year') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE)`);
    } else if (period === 'last_year') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - 1`);
    } else if (period === 'q1') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 1`);
    } else if (period === 'q2') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 2`);
    } else if (period === 'q3') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 3`);
    } else if (period === 'q4') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 4`);
    }

    if (conditions.length > 0) {
      query += ` AND ` + conditions.join(' AND ');
    }

    query += `
      GROUP BY region, realactivity
      ORDER BY total_volume DESC
    `;

    const result = await pool.query(query, values);

    // FORMATTING
    const regionNames = {
      almaty: "Алматы", astana: "Астана", shymkent: "Шымкент", abai_region: "Абайская область",
      akmola_region: "Акмолинская область", aktobe_region: "Актюбинская область", almaty_region: "Алматинская область",
      atyrau_region: "Атырауская область", east_kazakhstan_region: "Восточно-Казахстанская область",
      zhambyl_region: "Жамбылская область", zhetysu_region: "Область Жетісу", west_kazakhstan_region: "Западно-Казахстанская область",
      karaganda_region: "Карагандинская область", kostanay_region: "Костанайская область", kyzylorda_region: "Кызылординская область",
      mangystau_region: "Мангистауская область", pavlodar_region: "Павлодарская область", north_kazakhstan_region: "Северо-Казахстанская область",
      turkistan_region: "Туркестанская область", ulytau_region: "Область Ұлытау"
    };

    const activityNames = {
      trade: "Торговля", services_and_business: "Услуги и бизнес", production: "Производство",
      professional_activity: "Профессиональная деятельность", construction: "Строительство",
      agriculture: "Сельское хозяйство", project_activity: "Проектная деятельность"
    };

    const colorPalette = ['#fdd835', '#4ab73a', '#2f3e45', '#e74c3c', '#407991', '#cfd8dc', '#fbc02d'];

    const uniqueRegionsRaw = [...new Set(result.rows.map(r => r.region))];
    const uniqueActivitiesRaw = [...new Set(result.rows.map(r => r.realactivity))];

    const labels = uniqueRegionsRaw.map(r => regionNames[r] || r);

    const datasets = uniqueActivitiesRaw.map((activityRaw, index) => {
      const data = uniqueRegionsRaw.map(regionRaw => {
        const row = result.rows.find(r => r.region === regionRaw && r.realactivity === activityRaw);
        return row ? parseFloat(row.total_volume) : 0;
      });

      return {
        label: activityNames[activityRaw] || activityRaw,
        data: data,
        backgroundColor: colorPalette[index % colorPalette.length],
        borderRadius: 4
      };
    });

    res.status(200).json({ labels, datasets });

  } catch (error) {
    console.error("❌ Error fetching region analytics:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- STATISTICS: KPI ---
app.get('/api/admin/statistics/kpi', async (req, res) => {
  try {
    const { period, region, broker, realactivity } = req.query;

    const fetchMetricsForPeriod = async (isPrevious = false) => {
      const values = [];
      const conditions = [];
      let yearOffset = isPrevious ? 1 : 0; // Сдвиг года

      let query = `
        SELECT 
          SUM(CASE WHEN status = 'sold' THEN final_price ELSE 0 END) AS total_volume,
          AVG(CASE WHEN status = 'sold' THEN EXTRACT(EPOCH FROM (archived_at - created_at))/86400 ELSE NULL END) AS avg_time_to_sell,
          COUNT(CASE WHEN status = 'sold' THEN 1 END) AS sold_count,
          COUNT(CASE WHEN status = 'unsold' THEN 1 END) AS unsold_count
        FROM companies
        WHERE status IN ('sold', 'unsold')
      `;

      if (region && region !== 'all') {
        values.push(region);
        conditions.push(`region = $${values.length}`);
      }
      if (broker && broker !== 'all') {
        values.push(broker);
        conditions.push(`owner_id = $${values.length}`);
      }
      if (realactivity && realactivity.length > 0) {
        const activitiesArray = Array.isArray(realactivity) ? realactivity : realactivity.split(',');
        values.push(activitiesArray);
        conditions.push(`realactivity = ANY($${values.length})`);
      }

      if (period === 'this_year') {
        conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - ${yearOffset}`);
      } else if (period === 'last_year') {
        conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - 1 - ${yearOffset}`);
      } else if (period === 'q1') {
        conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - ${yearOffset} AND EXTRACT(QUARTER FROM archived_at) = 1`);
      } else if (period === 'q2') {
        conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - ${yearOffset} AND EXTRACT(QUARTER FROM archived_at) = 2`);
      } else if (period === 'q3') {
        conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - ${yearOffset} AND EXTRACT(QUARTER FROM archived_at) = 3`);
      } else if (period === 'q4') {
        conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - ${yearOffset} AND EXTRACT(QUARTER FROM archived_at) = 4`);
      }

      if (conditions.length > 0) {
        query += ` AND ` + conditions.join(' AND ');
      }

      const result = await pool.query(query, values);
      const row = result.rows[0];

      const volume = parseFloat(row.total_volume) || 0;
      const time = Math.round(parseFloat(row.avg_time_to_sell)) || 0;
      const sold = parseInt(row.sold_count) || 0;
      const unsold = parseInt(row.unsold_count) || 0;
      const winRate = (sold + unsold) > 0 ? Math.round((sold / (sold + unsold)) * 100) : 0;

      return { volume, time, winRate };
    };

    const [current, previous] = await Promise.all([
      fetchMetricsForPeriod(false),
      fetchMetricsForPeriod(true)
    ]);

    let trends = null;

    if (period && period !== 'all') {
      trends = {
        volume: previous.volume > 0
            ? Math.round(((current.volume - previous.volume) / previous.volume) * 100)
            : (current.volume > 0 ? 100 : 0),

        time: current.time - previous.time,

        winRate: current.winRate - previous.winRate
      };
    }

    res.status(200).json({
      totalVolume: current.volume,
      timeToSell: current.time,
      winRate: current.winRate,
      trends: trends
    });

  } catch (error) {
    console.error("❌ Error fetching KPI analytics:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server is started on PORT ${PORT}`);
});