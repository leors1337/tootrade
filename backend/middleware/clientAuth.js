const jwt = require('jsonwebtoken');
const pool = require('../db');

// Clients of the public site have their own cookie and token kind, so a client token never works for the admin panel
const COOKIE = 'client_token';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const cookieOptions = (req) => ({
  httpOnly: true,
  secure: req.secure,
  sameSite: 'strict'
});

const setClientCookie = (req, res, userId) => {
  const token = jwt.sign({ uid: userId, kind: 'client' }, process.env.JWT_SECRET, { expiresIn: TOKEN_TTL_MS / 1000 });
  res.cookie(COOKIE, token, { ...cookieOptions(req), maxAge: TOKEN_TTL_MS });
};

const clearClientCookie = (req, res) => res.clearCookie(COOKIE, cookieOptions(req));

// Returns the account of a valid token, or null. The account is read from the database, so deleting it logs the client out at once
const loadClient = async (req) => {
  const token = req.cookies[COOKIE];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.kind !== 'client') return null;
    const result = await pool.query('SELECT id, name, phone_number, email FROM users WHERE id=$1', [payload.uid]);
    return result.rows[0] || null;
  } catch (error) {
    return null;
  }
};

const requireClient = async (req, res, next) => {
  const user = await loadClient(req);
  if (!user) {
    return res.status(401).json({ message: 'Not authorized' });
  }
  req.client = user;
  next();
};

module.exports = { setClientCookie, clearClientCookie, loadClient, requireClient };
