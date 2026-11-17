const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const rateLimit = require('express-rate-limit');
const pool = require('../db');
const { authenticateToken, jwt_token } = require('../middleware/auth');

const router = express.Router();

// Compared against when the email isn't found, so the response time doesn't reveal which emails exist
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 10);

// Rate limiting to protect against brute-force attacks
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes in milliseconds
  max: 10, // 10 attempts
  message: { message: "Too many login attempts. Please try again later." }
});

// Authorization and token issuance
router.post('/', loginLimiter, async (req, res) => {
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

    const admin = result.rows[0];
    const isMatch = await bcrypt.compare(String(password), admin ? admin.password_hash : DUMMY_HASH);
    if (admin && isMatch === true) {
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
        secure: req.secure,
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

// Logout: remove the token cookie and return to the login page
router.post('/logout', (req, res) => {
  res.clearCookie('token', {
    httpOnly: true,
    secure: req.secure,
    sameSite: 'strict'
  });
  res.redirect(303, '/login/login.html');
});

// Load profile
router.get('/', authenticateToken, async (req, res) => {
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

module.exports = router;
