DROP TABLE IF EXISTS sellers CASCADE;
DROP TABLE IF EXISTS clients CASCADE;
DROP TABLE IF EXISTS companies CASCADE;
DROP TABLE IF EXISTS admins CASCADE;

--Create tables
CREATE TABLE admins (
    id SERIAL PRIMARY KEY,
    name VARCHAR(15) NOT NULL,
    surname VARCHAR(15) NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE sellers (
     id SERIAL PRIMARY KEY,
     admin_id INT REFERENCES admins(id) ON DELETE CASCADE,
     name VARCHAR(225) NOT NULL,
     surname VARCHAR(225) NOT NULL,
     phone_number VARCHAR(17) NOT NULL,
     notes JSONB,
     created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE companies (
    id SERIAL PRIMARY KEY,
    owner_id INT REFERENCES admins(id) ON DELETE CASCADE,
    seller_id INT REFERENCES sellers(id) ON DELETE RESTRICT,
    title VARCHAR(200) NOT NULL,
    region VARCHAR(100) NOT NULL,
    oked VARCHAR(10) NOT NULL,
    activity TEXT NOT NULL,
    price NUMERIC(15) NOT NULL,
    taxes JSONB NOT NULL,
    finances JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    licenses TEXT,
    realactivity VARCHAR(100),
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    client_id INT REFERENCES clients(id) ON DELETE CASCADE,
    archive_reason TEXT,
    archived_at TIMESTAMP,
    final_price NUMERIC(15)
);
CREATE TABLE clients (
    id SERIAL PRIMARY KEY,
    admin_id INT NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
    company_id INT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    name VARCHAR(20) NOT NULL,
    phone_number VARCHAR(17) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'new',
    notes JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

--Test data
--passwords are hashed by bcrypt

--Administrators,
INSERT INTO admins (name, surname, phone_number, email, password_hash) VALUES
('Aisultan', 'Altayev', '+7(701)111-22-33', 'ice@tootrade.kz', '$2b$10$6rUt7nwrDgtCwqn1MtjXne3LN6lSQjDPtPVbcdxc80eZ/XiYNKETO'),
('John', 'Smith', '+7(702)444-55-66', 'john@tootrade.kz', '$2b$10$6rUt7nwrDgtCwqn1MtjXne3LN6lSQjDPtPVbcdxc80eZ/XiYNKETO');

INSERT INTO sellers (admin_id, name, surname, phone_number) VALUES
(
    1,
    'John',
    'Johnson',
    '+7(771)888-77-12'
),
(
    1,
    'Megan',
    'Fox',
    '+(707)123-12-12'
),
(
    2,
    'Peter',
    'Diego',
    '+7(111)222-33-44'
),
(
    2,
    'Don',
    'Carleone',
    '+7(090)999-11-44'
);

--Companies for Aisultan
INSERT INTO companies (owner_id, seller_id, title, region, oked, activity, price, taxes, finances, licenses, realactivity) VALUES
(
    1,
    1,
    'LLC Mega Company',
    'astana',
    '46909',
    'Wholesale trade of a wide range of goods',
    30000000,
    '{"2021": 1500000, "2022": 2100000}'::jsonb,
    '{"sgd": 15000000, "pun": 500000, "os": 2000000, "fot": 3000000}'::jsonb,
    'Some license',
    'construction'
),
(
    1,
    2,
    'LLC Almaty IT solutions',
    'almaty',
    '62011',
    'Developing SW',
    15500000,
    '{"2021": 800000, "2022": 1200000}'::jsonb,
    '{"sgd": 8000000, "pun": 100000, "os": 500000, "fot": 4000000}'::jsonb,
    NULL,
    'professional_activity'
);

--Companies for John
INSERT INTO companies (owner_id, seller_id, title, region, oked, activity, price, taxes, finances, licenses, realactivity) VALUES
(
    2,
    3,
    'LLC Shymkent Trade',
    'shymkent',
    '47111',
    'Retail sales in non-specialized stores',
    45000000,
    '{"2022": 3200000, "2023": 4500000}'::jsonb,
    '{"sgd": 25000000, "pun": 8.5, "os": 5000000, "fot": 6000000}'::jsonb,
    'Alcohol retail license',
    'trade'
),
(
    2,
    4,
    'LLC Agro Farms',
    'north_kazakhstan_region',
    '01111',
    'Growing of cereals and leguminous crops',
    120000000,
    '{"2022": 5000000, "2023": 6100000}'::jsonb,
    '{"sgd": 40000000, "pun": 12.0, "os": 15000000, "fot": 8000000}'::jsonb,
    NULL,
    'agriculture'
);

--Clients for John
INSERT INTO clients (admin_id, company_id, name, phone_number, status, notes) VALUES
(
    2,
    3,
    'Michael',
    '+7(701)555-12-12',
    'success',
    '[{"time": "05.05.2024, 09:00", "note": "Deal closed successfully. Preparing documents for re-registration."}]'::jsonb
),
(
    2,
    4,
    'Sarah',
    '+7(775)333-88-99',
    'negotiation',
    '[{"time": "06.05.2024, 11:30", "note": "Client asked for detailed financial reports for 2023."}]'::jsonb
),
(
    2,
    3,
    'David',
    '+7(708)111-22-44',
    'denial',
    NULL
);


--Clients
INSERT INTO clients (admin_id, company_id, name, phone_number, status, notes) VALUES
(
  1,
  1,
  'Petr',
  '+7(777)123-45-67',
  'negotiation',
  '[{"time": "03.05.2024, 14:30", "note": "Some notes about negotiations..."}]'::jsonb
),
(
  1,
  2,
  'Karl',
  '+7(707)987-65-43',
  'work',
  '[{"time": "02.05.2024, 10:15", "note": "Another notes about negotiations..."}]'::jsonb
),
(
  1,
  1,
  'Nintendo',
  '+7(705)111-22-33',
  'new',
  NULL
);