const express = require('express');
const bcrypt = require('bcrypt');
const rateLimit = require('express-rate-limit');
const pool = require('../db');
const { authenticateToken, setTokenCookie } = require('../middleware/auth');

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
    // A blocked broker gets the same answer as a wrong password
    if (admin && isMatch === true && admin.is_active) {
      setTokenCookie(req, res, { email: admin.email, id: admin.id });
      await pool.query('UPDATE admins SET last_login_at = CURRENT_TIMESTAMP WHERE id = $1', [admin.id]);

      res.status(200).json({
        message: 'Successfully authorized: ',
        name: admin.name,
        role: admin.role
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

    const query = 'SELECT name, surname, role FROM admins WHERE id = $1;';

    const values = [owner_id]
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    // The panel shows a "return to super admin" banner while a super admin works in this account
    res.status(200).json({ ...result.rows[0], impersonated: Boolean(req.user.impersonated_by) });
  } catch (error) {
    console.error("Error loading profile:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Super admin leaves a broker's account and gets their own token back
router.post('/stop-impersonation', authenticateToken, async (req, res) => {
  const superId = req.user.impersonated_by;
  if (!superId) {
    return res.status(400).json({ message: 'Not impersonating' });
  }

  try {
    // loadSession has already checked that this super admin is still active
    const result = await pool.query('SELECT id, email FROM admins WHERE id = $1', [superId]);
    setTokenCookie(req, res, { email: result.rows[0].email, id: result.rows[0].id });
    res.status(200).json({ message: 'Returned to super admin' });
  } catch (error) {
    console.error("❌ Error stopping impersonation:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
