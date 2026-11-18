const jwt = require('jsonwebtoken');
const pool = require('../db');

const jwt_token = process.env.JWT_SECRET;

// Verify the token and read the role from the database, so blocking or deleting a broker works at once,
// not when the token expires. Returns null for any token that no longer grants access
const loadSession = async (token) => {
  let payload;
  try {
    payload = jwt.verify(token, jwt_token);
  } catch (error) {
    return null;
  }

  const result = await pool.query('SELECT id, email, role, is_active FROM admins WHERE id=$1', [payload.id]);
  const admin = result.rows[0];
  if (!admin || !admin.is_active) {
    return null;
  }

  // A super admin working in a broker's account: the super admin must still exist
  if (payload.impersonated_by) {
    const superResult = await pool.query(
        `SELECT 1 FROM admins WHERE id=$1 AND role='superadmin' AND is_active`,
        [payload.impersonated_by]
    );
    if (superResult.rows.length === 0 || admin.role !== 'broker') {
      return null;
    }
  }

  return { id: admin.id, email: admin.email, role: admin.role, impersonated_by: payload.impersonated_by || null };
};

// Token verification middleware
const authenticateToken = async (req, res, next) => {
  const token = req.cookies.token;

  if (!token) {
    return res.status(401).json({ message: 'Connection is prohibited' });
  }

  const user = await loadSession(token);
  if (!user) {
    // If the token is invalid, expired or the account is blocked
    return res.status(403).json({ message: 'Invalid token' });
  }

  req.user = user;
  next();
};

// Broker routes: a super admin gets there only through "open broker's account"
const onlyBroker = (req, res, next) => {
  if (req.user.role !== 'broker') {
    return res.status(403).json({ message: 'Forbidden' });
  }
  next();
};

const onlySuperAdmin = (req, res, next) => {
  if (req.user.role !== 'superadmin') {
    return res.status(403).json({ message: 'Forbidden' });
  }
  next();
};

const TOKEN_TTL_MS = 2 * 60 * 60 * 1000;

// Issue a token in an httpOnly cookie; the payload carries only ids, the role is always read from the database
const setTokenCookie = (req, res, payload) => {
  const token = jwt.sign(payload, jwt_token, { expiresIn: TOKEN_TTL_MS / 1000 });

  res.cookie('token', token, {
    httpOnly: true,
    maxAge: TOKEN_TTL_MS,
    secure: req.secure,
    sameSite: 'strict'
  });
};

module.exports = { authenticateToken, onlyBroker, onlySuperAdmin, loadSession, setTokenCookie, jwt_token };
