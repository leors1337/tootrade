require('dotenv').config();

// Fail at startup, not on the first login: without these auth and the admin host check don't work
for (const name of ['JWT_SECRET', 'ADMIN_HOST']) {
  if (!process.env[name]) {
    console.error(`❌ ${name} is not set in .env`);
    process.exit(1);
  }
}

const cookieParser = require('cookie-parser');
const express = require('express');
const cors = require('cors');
const { onlyAdminHost, onlyClientHost, servePages } = require('./middleware/hosts');
const { securityHeaders } = require('./middleware/security');

const app = express();

// The app runs behind nginx on the same machine: trust X-Forwarded-* only from loopback.
// Doesn't depend on NODE_ENV, so a forgotten variable can't merge all clients into nginx's IP
app.set('trust proxy', 'loopback');

app.use(securityHeaders);
// Without ALLOWED_ORIGIN cross-origin requests are refused (cors would otherwise answer "*")
app.use(cors({
  origin: process.env.ALLOWED_ORIGIN || false,
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// Pages: public site on the main domain, admin panel on ADMIN_HOST
app.use(servePages);

// API
app.use('/api/client', onlyClientHost, require('./routes/client'));
app.use('/api/client', onlyClientHost, require('./routes/clientAccount'));
app.use('/api/admins', onlyAdminHost, require('./routes/auth'));
app.use('/api/admin', onlyAdminHost, require('./routes/admin'));
app.use('/api/superadmin', onlyAdminHost, require('./routes/superadmin'));

// Never send stack traces to the client, whatever NODE_ENV is
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) {
    console.error("❌ Unhandled error:", err);
  }
  res.status(status).json({ error: status >= 500 ? 'Internal server error' : 'Bad request' });
});

const PORT = process.env.PORT || 5000;
// Listen only on localhost: from outside the app is reachable only through nginx
const HOST = process.env.HOST || '127.0.0.1';
app.listen(PORT, HOST, () => {
  console.log(`🚀 Server is started on ${HOST}:${PORT}`);
});
