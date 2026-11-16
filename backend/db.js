const { Pool } = require('pg');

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

module.exports = pool;
