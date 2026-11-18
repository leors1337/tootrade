-- Super admin role, broker blocking and last login (for databases created before this change)
ALTER TABLE admins ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'broker';
ALTER TABLE admins ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE admins ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP;

ALTER TABLE admins DROP CONSTRAINT IF EXISTS admins_role_check;
ALTER TABLE admins ADD CONSTRAINT admins_role_check CHECK (role IN ('broker', 'superadmin'));

-- Test super admin, password "1234": change it right after the first login on a real server
INSERT INTO admins (name, surname, phone_number, email, password_hash, role) VALUES
    ('Супер', 'Админ', '+7(700)000-00-00', 'super@tootrade.kz', '$2b$10$6rUt7nwrDgtCwqn1MtjXne3LN6lSQjDPtPVbcdxc80eZ/XiYNKETO', 'superadmin')
ON CONFLICT (email) DO NOTHING;
