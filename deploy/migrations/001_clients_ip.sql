-- One request per company from one IP (for databases created before this change)
ALTER TABLE clients ADD COLUMN IF NOT EXISTS ip_address VARCHAR(45);

CREATE UNIQUE INDEX IF NOT EXISTS idx_clients_company_ip
    ON clients (company_id, ip_address);
