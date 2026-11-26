DROP TABLE IF EXISTS sellers CASCADE;
DROP TABLE IF EXISTS clients CASCADE;
DROP TABLE IF EXISTS companies CASCADE;
DROP TABLE IF EXISTS admins CASCADE;
DROP TABLE IF EXISTS users CASCADE;

CREATE TABLE admins (
                        id SERIAL PRIMARY KEY,
                        name VARCHAR(15) NOT NULL,
                        surname VARCHAR(15) NOT NULL,
                        phone_number VARCHAR(20) NOT NULL,
                        email VARCHAR(100) NOT NULL UNIQUE,
                        password_hash VARCHAR(255) NOT NULL,
                        role VARCHAR(20) NOT NULL DEFAULT 'broker' CHECK (role IN ('broker', 'superadmin')),
                        is_active BOOLEAN NOT NULL DEFAULT true,
                        last_login_at TIMESTAMP,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
-- Registered clients of the public site
CREATE TABLE users (
                       id SERIAL PRIMARY KEY,
                       name VARCHAR(20) NOT NULL,
                       phone_number VARCHAR(17) NOT NULL,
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
                           client_id INT,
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
                         ip_address VARCHAR(45),
                         user_id INT REFERENCES users(id) ON DELETE SET NULL,
                         created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- One request per company from one IP
CREATE UNIQUE INDEX idx_clients_company_ip
    ON clients (company_id, ip_address);

-- One request per company from one account
CREATE UNIQUE INDEX idx_clients_company_user
    ON clients (company_id, user_id) WHERE user_id IS NOT NULL;

ALTER TABLE companies
    ADD CONSTRAINT fk_companies_client
        FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL;

CREATE INDEX idx_companies_analytics
    ON companies (owner_id, status, archived_at);

--Test data
--passwords are hashed by bcrypt

--Administrators,
INSERT INTO admins (name, surname, phone_number, email, password_hash) VALUES
                                                                           ('Aisultan', 'Altayev', '+7(701)111-22-33', 'ice@tootrade.kz', '$2b$10$6rUt7nwrDgtCwqn1MtjXne3LN6lSQjDPtPVbcdxc80eZ/XiYNKETO'),
                                                                           ('John', 'Smith', '+7(702)444-55-66', 'john@tootrade.kz', '$2b$10$6rUt7nwrDgtCwqn1MtjXne3LN6lSQjDPtPVbcdxc80eZ/XiYNKETO');

-- Super admin: manages brokers, owns no companies
INSERT INTO admins (name, surname, phone_number, email, password_hash, role) VALUES
    ('Super', 'Admin', '+7(700)000-00-00', 'super@tootrade.kz', '$2b$10$6rUt7nwrDgtCwqn1MtjXne3LN6lSQjDPtPVbcdxc80eZ/XiYNKETO', 'superadmin');

-- Sellers
INSERT INTO sellers (admin_id, name, surname, phone_number) VALUES
                                                                (1, 'John', 'Johnson', '+7(771)888-77-12'),
                                                                (1, 'Megan', 'Fox', '+7(707)123-12-12'),
                                                                (2, 'Peter', 'Diego', '+7(111)222-33-44'),
                                                                (2, 'Don', 'Carleone', '+7(090)999-11-44');


-- Companies for Aisultan
INSERT INTO companies (owner_id, seller_id, title, region, oked, activity, price, taxes, finances, licenses, realactivity, created_at) VALUES
-- Active
(1, 1, 'LLC Mega Company', 'astana', '46909', 'Wholesale trade', 30000000, '{"2022": 1500000}'::jsonb, '{"sgd": 15000000, "pun": 5, "os": 2000000, "fot": 3000000}'::jsonb, 'Some license', 'trade', '2026-07-01 10:00:00'),
(1, 2, 'LLC Almaty IT solutions', 'almaty', '62011', 'Developing SW', 15500000, '{"2022": 800000}'::jsonb, '{"sgd": 8000000, "pun": 10, "os": 500000, "fot": 4000000}'::jsonb, NULL, 'professional_activity', '2026-07-15 11:30:00'),
(1, 1, 'LLC Qazaq Build', 'astana', '41201', 'Construction', 85000000, '{"2022": 4500000}'::jsonb, '{"sgd": 45000000, "pun": 12, "os": 15000000}'::jsonb, 'Category II', 'construction', '2026-08-01 09:00:00'),
-- Archive
(1, 1, 'LLC Kaskelen Agro', 'almaty_region', '01111', 'Agriculture', 45000000, '{"2022": 1200000}'::jsonb, '{"sgd": 12000000, "pun": 8}'::jsonb, NULL, 'agriculture', '2025-11-10 10:00:00'),
(1, 2, 'LLC Saryarka Services', 'karaganda_region', '96090', 'Business services', 12000000, '{"2022": 500000}'::jsonb, '{"sgd": 5000000, "pun": 15}'::jsonb, NULL, 'services_and_business', '2025-12-05 14:00:00'),
(1, 1, 'LLC Vostok Food', 'east_kazakhstan_region', '10110', 'Meat production', 120000000, '{"2022": 8000000}'::jsonb, '{"sgd": 80000000, "pun": 20}'::jsonb, 'Food Safety', 'production', '2026-01-15 10:00:00'),
(1, 2, 'LLC Mangystau Oil Supply', 'mangystau_region', '46710', 'Fuel wholesale', 250000000, '{"2022": 15000000}'::jsonb, '{"sgd": 150000000, "pun": 10}'::jsonb, 'Oil Trade License', 'trade', '2026-02-20 11:00:00'),
(1, 1, 'LLC Taraz Metals', 'zhambyl_region', '24440', 'Copper production', 180000000, '{"2022": 11000000}'::jsonb, '{"sgd": 110000000, "pun": 12}'::jsonb, NULL, 'production', '2026-03-10 09:30:00'),
(1, 2, 'LLC Astana Logistics', 'astana', '52291', 'Transport services', 65000000, '{"2022": 3000000}'::jsonb, '{"sgd": 30000000, "pun": 18}'::jsonb, NULL, 'services_and_business', '2026-04-05 16:00:00'),
(1, 1, 'LLC Almaty Retail Group', 'almaty', '47111', 'Supermarkets', 95000000, '{"2022": 5500000}'::jsonb, '{"sgd": 55000000, "pun": 11}'::jsonb, 'Alcohol License', 'trade', '2026-04-20 12:00:00'),
(1, 2, 'LLC Shymkent Tech', 'shymkent', '62021', 'IT Consulting', 22000000, '{"2022": 900000}'::jsonb, '{"sgd": 9000000, "pun": 25}'::jsonb, NULL, 'professional_activity', '2026-05-10 10:00:00'),
(1, 1, 'LLC Aktobe Pharma', 'aktobe_region', '46460', 'Pharmaceuticals', 140000000, '{"2022": 7000000}'::jsonb, '{"sgd": 70000000, "pun": 14}'::jsonb, 'Pharma License', 'trade', '2026-05-25 14:00:00'),
(1, 2, 'LLC Pavlodar Energy', 'pavlodar_region', '35114', 'Energy production', 300000000, '{"2022": 25000000}'::jsonb, '{"sgd": 250000000, "pun": 9}'::jsonb, 'Energy License', 'production', '2026-06-01 09:00:00'),
-- Unsold
(1, 1, 'LLC Atyrau Fish', 'atyrau_region', '03110', 'Fishing', 35000000, '{"2022": 1500000}'::jsonb, '{"sgd": 15000000, "pun": 10}'::jsonb, NULL, 'agriculture', '2025-10-01 10:00:00'),
(1, 2, 'LLC Semey Auto', 'abai_region', '45111', 'Car dealer', 75000000, '{"2022": 4000000}'::jsonb, '{"sgd": 40000000, "pun": 8}'::jsonb, NULL, 'trade', '2026-01-10 12:00:00');

-- Companies for John
INSERT INTO companies (owner_id, seller_id, title, region, oked, activity, price, taxes, finances, licenses, realactivity, created_at) VALUES
-- Active
(2, 3, 'LLC Shymkent Trade', 'shymkent', '47111', 'Retail sales', 45000000, '{"2022": 3200000}'::jsonb, '{"sgd": 25000000, "pun": 8.5}'::jsonb, 'Alcohol license', 'trade', '2026-07-05 10:00:00'),
(2, 4, 'LLC Agro Farms', 'north_kazakhstan_region', '01111', 'Growing crops', 120000000, '{"2022": 5000000}'::jsonb, '{"sgd": 40000000, "pun": 12.0}'::jsonb, NULL, 'agriculture', '2026-07-20 14:00:00'),
(2, 3, 'LLC Zhetysu Fruits', 'zhetysu_region', '01240', 'Apple farming', 55000000, '{"2022": 2000000}'::jsonb, '{"sgd": 20000000, "pun": 15}'::jsonb, NULL, 'agriculture', '2026-08-05 11:00:00'),
-- Archive
(2, 3, 'LLC Euro Import', 'astana', '46909', 'Import goods', 80000000, '{"2022": 4500000}'::jsonb, '{"sgd": 45000000, "pun": 9}'::jsonb, NULL, 'trade', '2025-11-20 10:00:00'),
(2, 4, 'LLC Kokshetau Wood', 'akmola_region', '16100', 'Wood processing', 42000000, '{"2022": 1800000}'::jsonb, '{"sgd": 18000000, "pun": 14}'::jsonb, NULL, 'production', '2025-12-15 12:00:00'),
(2, 3, 'LLC Karaganda Coal', 'karaganda_region', '05101', 'Coal mining', 280000000, '{"2022": 18000000}'::jsonb, '{"sgd": 180000000, "pun": 18}'::jsonb, 'Mining License', 'production', '2026-01-05 09:00:00'),
(2, 4, 'LLC Ural Trans', 'west_kazakhstan_region', '49410', 'Freight transport', 68000000, '{"2022": 3200000}'::jsonb, '{"sgd": 32000000, "pun": 11}'::jsonb, NULL, 'services_and_business', '2026-02-10 15:00:00'),
(2, 3, 'LLC Taldykorgan Soft', 'zhetysu_region', '62011', 'Software', 18000000, '{"2022": 800000}'::jsonb, '{"sgd": 8000000, "pun": 20}'::jsonb, NULL, 'professional_activity', '2026-03-01 10:00:00'),
(2, 4, 'LLC Kyzylorda Rice', 'kyzylorda_region', '01112', 'Rice farming', 92000000, '{"2022": 4800000}'::jsonb, '{"sgd": 48000000, "pun": 13}'::jsonb, NULL, 'agriculture', '2026-03-25 11:30:00'),
(2, 3, 'LLC Aktau Port Services', 'mangystau_region', '52220', 'Port operations', 150000000, '{"2022": 8500000}'::jsonb, '{"sgd": 85000000, "pun": 16}'::jsonb, 'Port License', 'services_and_business', '2026-04-15 14:00:00'),
(2, 4, 'LLC Ulytau Minerals', 'ulytau_region', '07290', 'Mining', 210000000, '{"2022": 12000000}'::jsonb, '{"sgd": 120000000, "pun": 22}'::jsonb, 'Exploration License', 'production', '2026-05-05 10:00:00'),
(2, 3, 'LLC Kosta Agro', 'kostanay_region', '01111', 'Wheat farming', 110000000, '{"2022": 5500000}'::jsonb, '{"sgd": 55000000, "pun": 12}'::jsonb, NULL, 'agriculture', '2026-05-20 16:00:00'),
(2, 4, 'LLC Astana Design', 'astana', '71111', 'Architecture', 35000000, '{"2022": 1500000}'::jsonb, '{"sgd": 15000000, "pun": 18}'::jsonb, 'Category I Project', 'project_activity', '2026-06-10 11:00:00'),
-- Unsold
(2, 3, 'LLC Turkistan Cotton', 'turkistan_region', '01160', 'Cotton farming', 48000000, '{"2022": 2200000}'::jsonb, '{"sgd": 22000000, "pun": 9}'::jsonb, NULL, 'agriculture', '2025-10-15 09:00:00'),
(2, 4, 'LLC Almaty Hotels', 'almaty', '55101', 'Hotel business', 180000000, '{"2022": 9000000}'::jsonb, '{"sgd": 90000000, "pun": 15}'::jsonb, NULL, 'services_and_business', '2026-02-05 12:00:00');


-- Clients
INSERT INTO clients (admin_id, company_id, name, phone_number, status, created_at)
SELECT
    owner_id,
    id,
    'Client ' || id || 'A',
    '+7(701)000-' || LPAD(id::text, 2, '0') || '-11',
    'success',
    created_at + INTERVAL '5 days'
FROM companies WHERE title NOT IN ('LLC Mega Company', 'LLC Almaty IT solutions', 'LLC Qazaq Build', 'LLC Shymkent Trade', 'LLC Agro Farms', 'LLC Zhetysu Fruits', 'LLC Atyrau Fish', 'LLC Semey Auto', 'LLC Turkistan Cotton', 'LLC Almaty Hotels');

-- Unsold
INSERT INTO clients (admin_id, company_id, name, phone_number, status, created_at)
SELECT
    owner_id,
    id,
    'Client ' || id || 'B',
    '+7(705)111-' || LPAD(id::text, 2, '0') || '-22',
    'denial',
    created_at + INTERVAL '10 days'
FROM companies WHERE title IN ('LLC Atyrau Fish', 'LLC Semey Auto', 'LLC Turkistan Cotton', 'LLC Almaty Hotels');

-- Adding current client to company
INSERT INTO clients (admin_id, company_id, name, phone_number, status, created_at)
SELECT owner_id, id, 'Active Client 1', '+7(777)555-11-22', 'negotiation', created_at + INTERVAL '2 days'
FROM companies WHERE title IN ('LLC Mega Company', 'LLC Shymkent Trade');

INSERT INTO clients (admin_id, company_id, name, phone_number, status, created_at)
SELECT owner_id, id, 'Active Client 2', '+7(707)999-33-44', 'new', created_at + INTERVAL '1 day'
FROM companies WHERE title IN ('LLC Almaty IT solutions', 'LLC Agro Farms', 'LLC Qazaq Build', 'LLC Zhetysu Fruits');


-- Transfer to archive

-- Sold
UPDATE companies
SET
    status = 'sold',
    final_price = price * 0.95,
    archived_at = created_at + INTERVAL '45 days',
    client_id = (SELECT id FROM clients WHERE clients.company_id = companies.id LIMIT 1)
WHERE title NOT IN ('LLC Mega Company', 'LLC Almaty IT solutions', 'LLC Qazaq Build', 'LLC Shymkent Trade', 'LLC Agro Farms', 'LLC Zhetysu Fruits', 'LLC Atyrau Fish', 'LLC Semey Auto', 'LLC Turkistan Cotton', 'LLC Almaty Hotels');

-- Unsold
UPDATE companies
SET
    status = 'unsold',
    archive_reason = 'Owner decided not to sell the business',
    archived_at = created_at + INTERVAL '20 days'
WHERE title IN ('LLC Atyrau Fish', 'LLC Semey Auto', 'LLC Turkistan Cotton', 'LLC Almaty Hotels');