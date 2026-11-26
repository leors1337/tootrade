-- Client accounts: registered clients can log in, edit and follow their requests
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(20) NOT NULL,
    phone_number VARCHAR(17) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- A request made while logged in belongs to the account; guest requests keep user_id NULL
ALTER TABLE clients ADD COLUMN IF NOT EXISTS user_id INT REFERENCES users(id) ON DELETE SET NULL;

-- One request per company from one account
CREATE UNIQUE INDEX IF NOT EXISTS idx_clients_company_user
    ON clients (company_id, user_id) WHERE user_id IS NOT NULL;
