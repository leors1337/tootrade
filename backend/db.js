const { Pool } = require('pg');

const pool = new Pool({
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
});

// Check the connection with a one-off query: pool.connect() would hold a client forever
pool.query('SELECT 1')
    .then(() => console.log("✅ Connection success"))
    .catch(err => console.log("❌ Error:", err.stack));

module.exports = pool;
