const jwt = require('jsonwebtoken');

const jwt_token = process.env.JWT_SECRET;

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

module.exports = { authenticateToken, jwt_token };
