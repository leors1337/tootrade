DROP TABLE IF EXISTS sellers CASCADE;
DROP TABLE IF EXISTS clients CASCADE;
DROP TABLE IF EXISTS companies CASCADE;
DROP TABLE IF EXISTS admins CASCADE;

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
                         created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- One request per company from one IP
CREATE UNIQUE INDEX idx_clients_company_ip
    ON clients (company_id, ip_address);

ALTER TABLE companies
    ADD CONSTRAINT fk_companies_client
        FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL;

CREATE INDEX idx_companies_analytics
    ON companies (owner_id, status, archived_at);

--Test data
--passwords are hashed by bcrypt

-- Администраторы,
INSERT INTO admins (name, surname, phone_number, email, password_hash) VALUES
                                                                           ('Айсултан', 'Алтаев', '+7(701)111-22-33', 'ice@tootrade.kz', '$2b$10$6rUt7nwrDgtCwqn1MtjXne3LN6lSQjDPtPVbcdxc80eZ/XiYNKETO'),
                                                                           ('Джон', 'Смит', '+7(702)444-55-66', 'john@tootrade.kz', '$2b$10$6rUt7nwrDgtCwqn1MtjXne3LN6lSQjDPtPVbcdxc80eZ/XiYNKETO');

-- Супер админ: управляет брокерами, своих компаний не имеет
INSERT INTO admins (name, surname, phone_number, email, password_hash, role) VALUES
    ('Супер', 'Админ', '+7(700)000-00-00', 'super@tootrade.kz', '$2b$10$6rUt7nwrDgtCwqn1MtjXne3LN6lSQjDPtPVbcdxc80eZ/XiYNKETO', 'superadmin');

-- Продавцы
INSERT INTO sellers (admin_id, name, surname, phone_number) VALUES
                                                                (1, 'Джон', 'Джонсон', '+7(771)888-77-12'),
                                                                (1, 'Меган', 'Фокс', '+7(707)123-12-12'),
                                                                (2, 'Питер', 'Диего', '+7(111)222-33-44'),
                                                                (2, 'Дон', 'Корлеоне', '+7(090)999-11-44');


-- Компании для Айсултана
INSERT INTO companies (owner_id, seller_id, title, region, oked, activity, price, taxes, finances, licenses, realactivity, created_at) VALUES
-- Активные
(1, 1, 'ТОО Mega Company', 'astana', '46909', 'Оптовая торговля', 30000000, '{"2022": 1500000}'::jsonb, '{"sgd": 15000000, "pun": 5, "os": 2000000, "fot": 3000000}'::jsonb, 'Имеется лицензия', 'trade', '2026-07-01 10:00:00'),
(1, 2, 'ТОО Almaty IT solutions', 'almaty', '62011', 'Разработка ПО', 15500000, '{"2022": 800000}'::jsonb, '{"sgd": 8000000, "pun": 10, "os": 500000, "fot": 4000000}'::jsonb, NULL, 'professional_activity', '2026-07-15 11:30:00'),
(1, 1, 'ТОО Qazaq Build', 'astana', '41201', 'Строительство', 85000000, '{"2022": 4500000}'::jsonb, '{"sgd": 45000000, "pun": 12, "os": 15000000}'::jsonb, 'II категория', 'construction', '2026-08-01 09:00:00'),
-- Архив
(1, 1, 'ТОО Kaskelen Agro', 'almaty_region', '01111', 'Сельское хозяйство', 45000000, '{"2022": 1200000}'::jsonb, '{"sgd": 12000000, "pun": 8}'::jsonb, NULL, 'agriculture', '2025-11-10 10:00:00'),
(1, 2, 'ТОО Saryarka Services', 'karaganda_region', '96090', 'Бизнес-услуги', 12000000, '{"2022": 500000}'::jsonb, '{"sgd": 5000000, "pun": 15}'::jsonb, NULL, 'services_and_business', '2025-12-05 14:00:00'),
(1, 1, 'ТОО Vostok Food', 'east_kazakhstan_region', '10110', 'Производство мяса', 120000000, '{"2022": 8000000}'::jsonb, '{"sgd": 80000000, "pun": 20}'::jsonb, 'Пищевая безопасность', 'production', '2026-01-15 10:00:00'),
(1, 2, 'ТОО Mangystau Oil Supply', 'mangystau_region', '46710', 'Оптовая торговля топливом', 250000000, '{"2022": 15000000}'::jsonb, '{"sgd": 150000000, "pun": 10}'::jsonb, 'Лицензия на торговлю нефтью', 'trade', '2026-02-20 11:00:00'),
(1, 1, 'ТОО Taraz Metals', 'zhambyl_region', '24440', 'Производство меди', 180000000, '{"2022": 11000000}'::jsonb, '{"sgd": 110000000, "pun": 12}'::jsonb, NULL, 'production', '2026-03-10 09:30:00'),
(1, 2, 'ТОО Astana Logistics', 'astana', '52291', 'Транспортные услуги', 65000000, '{"2022": 3000000}'::jsonb, '{"sgd": 30000000, "pun": 18}'::jsonb, NULL, 'services_and_business', '2026-04-05 16:00:00'),
(1, 1, 'ТОО Almaty Retail Group', 'almaty', '47111', 'Супермаркеты', 95000000, '{"2022": 5500000}'::jsonb, '{"sgd": 55000000, "pun": 11}'::jsonb, 'Лицензия на алкоголь', 'trade', '2026-04-20 12:00:00'),
(1, 2, 'ТОО Shymkent Tech', 'shymkent', '62021', 'IT консалтинг', 22000000, '{"2022": 900000}'::jsonb, '{"sgd": 9000000, "pun": 25}'::jsonb, NULL, 'professional_activity', '2026-05-10 10:00:00'),
(1, 1, 'ТОО Aktobe Pharma', 'aktobe_region', '46460', 'Фармацевтика', 140000000, '{"2022": 7000000}'::jsonb, '{"sgd": 70000000, "pun": 14}'::jsonb, 'Фармацевтическая лицензия', 'trade', '2026-05-25 14:00:00'),
(1, 2, 'ТОО Pavlodar Energy', 'pavlodar_region', '35114', 'Производство энергии', 300000000, '{"2022": 25000000}'::jsonb, '{"sgd": 250000000, "pun": 9}'::jsonb, 'Энергетическая лицензия', 'production', '2026-06-01 09:00:00'),
-- Непродано
(1, 1, 'ТОО Atyrau Fish', 'atyrau_region', '03110', 'Рыболовство', 35000000, '{"2022": 1500000}'::jsonb, '{"sgd": 15000000, "pun": 10}'::jsonb, NULL, 'agriculture', '2025-10-01 10:00:00'),
(1, 2, 'ТОО Semey Auto', 'abai_region', '45111', 'Автодилер', 75000000, '{"2022": 4000000}'::jsonb, '{"sgd": 40000000, "pun": 8}'::jsonb, NULL, 'trade', '2026-01-10 12:00:00');

-- Компании для Джона
INSERT INTO companies (owner_id, seller_id, title, region, oked, activity, price, taxes, finances, licenses, realactivity, created_at) VALUES
-- Активные
(2, 3, 'ТОО Shymkent Trade', 'shymkent', '47111', 'Розничная торговля', 45000000, '{"2022": 3200000}'::jsonb, '{"sgd": 25000000, "pun": 8.5}'::jsonb, 'Лицензия на алкоголь', 'trade', '2026-07-05 10:00:00'),
(2, 4, 'ТОО Agro Farms', 'north_kazakhstan_region', '01111', 'Выращивание зерновых', 120000000, '{"2022": 5000000}'::jsonb, '{"sgd": 40000000, "pun": 12.0}'::jsonb, NULL, 'agriculture', '2026-07-20 14:00:00'),
(2, 3, 'ТОО Zhetysu Fruits', 'zhetysu_region', '01240', 'Выращивание яблок', 55000000, '{"2022": 2000000}'::jsonb, '{"sgd": 20000000, "pun": 15}'::jsonb, NULL, 'agriculture', '2026-08-05 11:00:00'),
-- Архив
(2, 3, 'ТОО Euro Import', 'astana', '46909', 'Импорт товаров', 80000000, '{"2022": 4500000}'::jsonb, '{"sgd": 45000000, "pun": 9}'::jsonb, NULL, 'trade', '2025-11-20 10:00:00'),
(2, 4, 'ТОО Kokshetau Wood', 'akmola_region', '16100', 'Деревообработка', 42000000, '{"2022": 1800000}'::jsonb, '{"sgd": 18000000, "pun": 14}'::jsonb, NULL, 'production', '2025-12-15 12:00:00'),
(2, 3, 'ТОО Karaganda Coal', 'karaganda_region', '05101', 'Добыча угля', 280000000, '{"2022": 18000000}'::jsonb, '{"sgd": 180000000, "pun": 18}'::jsonb, 'Лицензия на недропользование', 'production', '2026-01-05 09:00:00'),
(2, 4, 'ТОО Ural Trans', 'west_kazakhstan_region', '49410', 'Грузоперевозки', 68000000, '{"2022": 3200000}'::jsonb, '{"sgd": 32000000, "pun": 11}'::jsonb, NULL, 'services_and_business', '2026-02-10 15:00:00'),
(2, 3, 'ТОО Taldykorgan Soft', 'zhetysu_region', '62011', 'Программное обеспечение', 18000000, '{"2022": 800000}'::jsonb, '{"sgd": 8000000, "pun": 20}'::jsonb, NULL, 'professional_activity', '2026-03-01 10:00:00'),
(2, 4, 'ТОО Kyzylorda Rice', 'kyzylorda_region', '01112', 'Выращивание риса', 92000000, '{"2022": 4800000}'::jsonb, '{"sgd": 48000000, "pun": 13}'::jsonb, NULL, 'agriculture', '2026-03-25 11:30:00'),
(2, 3, 'ТОО Aktau Port Services', 'mangystau_region', '52220', 'Портовые операции', 150000000, '{"2022": 8500000}'::jsonb, '{"sgd": 85000000, "pun": 16}'::jsonb, 'Портовая лицензия', 'services_and_business', '2026-04-15 14:00:00'),
(2, 4, 'ТОО Ulytau Minerals', 'ulytau_region', '07290', 'Горнодобывающая промышленность', 210000000, '{"2022": 12000000}'::jsonb, '{"sgd": 120000000, "pun": 22}'::jsonb, 'Лицензия на разведку', 'production', '2026-05-05 10:00:00'),
(2, 3, 'ТОО Kosta Agro', 'kostanay_region', '01111', 'Выращивание пшеницы', 110000000, '{"2022": 5500000}'::jsonb, '{"sgd": 55000000, "pun": 12}'::jsonb, NULL, 'agriculture', '2026-05-20 16:00:00'),
(2, 4, 'ТОО Astana Design', 'astana', '71111', 'Архитектура', 35000000, '{"2022": 1500000}'::jsonb, '{"sgd": 15000000, "pun": 18}'::jsonb, 'I категория (проектная)', 'project_activity', '2026-06-10 11:00:00'),
-- Непродано
(2, 3, 'ТОО Turkistan Cotton', 'turkistan_region', '01160', 'Выращивание хлопка', 48000000, '{"2022": 2200000}'::jsonb, '{"sgd": 22000000, "pun": 9}'::jsonb, NULL, 'agriculture', '2025-10-15 09:00:00'),
(2, 4, 'ТОО Almaty Hotels', 'almaty', '55101', 'Гостиничный бизнес', 180000000, '{"2022": 9000000}'::jsonb, '{"sgd": 90000000, "pun": 15}'::jsonb, NULL, 'services_and_business', '2026-02-05 12:00:00');


-- Клиенты
INSERT INTO clients (admin_id, company_id, name, phone_number, status, created_at)
SELECT
    owner_id,
    id,
    'Клиент ' || id || 'А',
    '+7(701)000-' || LPAD(id::text, 2, '0') || '-11',
    'success',
    created_at + INTERVAL '5 days'
FROM companies WHERE title NOT IN ('ТОО Mega Company', 'ТОО Almaty IT solutions', 'ТОО Qazaq Build', 'ТОО Shymkent Trade', 'ТОО Agro Farms', 'ТОО Zhetysu Fruits', 'ТОО Atyrau Fish', 'ТОО Semey Auto', 'ТОО Turkistan Cotton', 'ТОО Almaty Hotels');

-- Непродано
INSERT INTO clients (admin_id, company_id, name, phone_number, status, created_at)
SELECT
    owner_id,
    id,
    'Клиент ' || id || 'Б',
    '+7(705)111-' || LPAD(id::text, 2, '0') || '-22',
    'denial',
    created_at + INTERVAL '10 days'
FROM companies WHERE title IN ('ТОО Atyrau Fish', 'ТОО Semey Auto', 'ТОО Turkistan Cotton', 'ТОО Almaty Hotels');

-- Добавление активных клиентов в компанию
INSERT INTO clients (admin_id, company_id, name, phone_number, status, created_at)
SELECT owner_id, id, 'Активный клиент 1', '+7(777)555-11-22', 'negotiation', created_at + INTERVAL '2 days'
FROM companies WHERE title IN ('ТОО Mega Company', 'ТОО Shymkent Trade');

INSERT INTO clients (admin_id, company_id, name, phone_number, status, created_at)
SELECT owner_id, id, 'Активный клиент 2', '+7(707)999-33-44', 'new', created_at + INTERVAL '1 day'
FROM companies WHERE title IN ('ТОО Almaty IT solutions', 'ТОО Agro Farms', 'ТОО Qazaq Build', 'ТОО Zhetysu Fruits');


-- Перенос в архив

-- Продано
UPDATE companies
SET
    status = 'sold',
    final_price = price * 0.95,
    archived_at = created_at + INTERVAL '45 days',
    client_id = (SELECT id FROM clients WHERE clients.company_id = companies.id LIMIT 1)
WHERE title NOT IN ('ТОО Mega Company', 'ТОО Almaty IT solutions', 'ТОО Qazaq Build', 'ТОО Shymkent Trade', 'ТОО Agro Farms', 'ТОО Zhetysu Fruits', 'ТОО Atyrau Fish', 'ТОО Semey Auto', 'ТОО Turkistan Cotton', 'ТОО Almaty Hotels');

-- Непродано
UPDATE companies
SET
    status = 'unsold',
    archive_reason = 'Владелец передумал продавать бизнес',
    archived_at = created_at + INTERVAL '20 days'
WHERE title IN ('ТОО Atyrau Fish', 'ТОО Semey Auto', 'ТОО Turkistan Cotton', 'ТОО Almaty Hotels');