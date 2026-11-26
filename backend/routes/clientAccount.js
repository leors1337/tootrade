const express = require('express');
const bcrypt = require('bcrypt');
const rateLimit = require('express-rate-limit');
const pool = require('../db');
const { setClientCookie, clearClientCookie, requireClient } = require('../middleware/clientAuth');

const router = express.Router();

// Compared against when the email isn't found, so the response time doesn't reveal which emails exist
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 10);

const PHONE_RE = /^\+7\(\d{3}\)-\d{3}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Requests stay editable until the broker finishes the deal
const EDITABLE_STATUSES = ['new', 'negotiation'];

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { message: 'Too many login attempts. Please try again later.' }
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: { message: 'Too many registrations. Please try again later.' }
});

const validName = (name) => typeof name === 'string' && name.trim().length > 0 && name.trim().length <= 20;
const validPhone = (phone) => typeof phone === 'string' && PHONE_RE.test(phone);

router.post('/auth/register', registerLimiter, async (req, res) => {
  try {
    const { name, phone_number, email, password } = req.body;

    if (!validName(name)) return res.status(400).json({ message: 'Invalid name' });
    if (!validPhone(phone_number)) return res.status(400).json({ message: 'Invalid phone number' });
    if (typeof email !== 'string' || email.length > 100 || !EMAIL_RE.test(email.trim())) {
      return res.status(400).json({ message: 'Invalid email' });
    }
    // bcrypt reads only the first 72 bytes
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ message: 'Password must be 8-72 characters' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (name, phone_number, email, password_hash)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, name, phone_number, email`,
      [name.trim(), phone_number, email.trim().toLowerCase(), passwordHash]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({ message: 'This email is already registered' });
    }

    setClientCookie(req, res, result.rows[0].id);
    res.status(201).json({ user: result.rows[0] });
  } catch (error) {
    console.error('❌ Error during registration:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/auth/login', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ message: 'Invalid input' });
    }

    const result = await pool.query('SELECT * FROM users WHERE email=$1', [email.trim().toLowerCase()]);
    const user = result.rows[0];
    const isMatch = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);

    if (!user || !isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    setClientCookie(req, res, user.id);
    res.status(200).json({ user: { id: user.id, name: user.name, phone_number: user.phone_number, email: user.email } });
  } catch (error) {
    console.error('❌ Error during login:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/auth/logout', (req, res) => {
  clearClientCookie(req, res);
  res.status(200).json({ message: 'Logged out' });
});

router.get('/auth/me', requireClient, (req, res) => {
  res.status(200).json({ user: req.client });
});

// The client's own requests with their progress. Broker's private notes are not selected
router.get('/my-requests', requireClient, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT cl.id, cl.name, cl.phone_number, cl.status, cl.created_at,
              com.title AS company_title, com.status AS company_status
       FROM clients cl JOIN companies com ON com.id=cl.company_id
       WHERE cl.user_id=$1
       ORDER BY cl.id DESC`,
      [req.client.id]
    );
    res.status(200).json(result.rows.map((row) => ({ ...row, editable: EDITABLE_STATUSES.includes(row.status) })));
  } catch (error) {
    console.error('❌ Error loading requests:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Edit name and phone in own request, while it is still in progress
router.patch('/my-requests/:id', requireClient, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, phone_number } = req.body;

    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ message: 'Invalid request' });
    if (!validName(name)) return res.status(400).json({ message: 'Invalid name' });
    if (!validPhone(phone_number)) return res.status(400).json({ message: 'Invalid phone number' });

    const result = await pool.query(
      `UPDATE clients SET name=$1, phone_number=$2
       WHERE id=$3 AND user_id=$4 AND status = ANY($5)
       RETURNING id, name, phone_number, status`,
      [name.trim(), phone_number, id, req.client.id, EDITABLE_STATUSES]
    );

    if (result.rows.length === 0) {
      // Tell a finished request from a missing or foreign one
      const exists = await pool.query('SELECT 1 FROM clients WHERE id=$1 AND user_id=$2', [id, req.client.id]);
      return exists.rows.length > 0
        ? res.status(409).json({ message: 'This request can no longer be edited' })
        : res.status(404).json({ message: 'Request not found' });
    }

    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error('❌ Error editing request:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
