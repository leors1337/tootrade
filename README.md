# Tootrade CRM – Broker Management System

##  Overview
Tootrade CRM is a comprehensive B2B/B2C web management application with an integrated CRM system specifically designed for business brokers. It provides a powerful dashboard to manage catalogs of businesses for sale (LLCs), seamlessly track client requests, negotiations, and analyze deal outcomes.

The application features a custom, interactive UI with advanced filtering capabilities, a dedicated pipeline for client requests, a timeline-based note-tracking system, and a robust data analytics module for performance tracking.

##  Key Features

### Analytics & Reporting (New!)
* **Interactive Dashboard:** Visualize key business metrics using `Chart.js`, including Sales Volume, Win/Loss ratios, Broker Leaderboards, and Region/Activity Heatmaps (Stacked Bar Charts).
* **Advanced KPI Tracking:** Automatically calculates Total Sales Volume, Average Time-to-Sell, and Win Rate.
* **Year-over-Year (YoY) Trends:** Dynamic comparison of current metrics against historical data from the previous year.

### Archive & Transaction Management (New!)
* **Deal Archivation:** Move companies to the archive upon successful sale or owner withdrawal, automatically calculating the final price and tracking the winning client.
* **Database Transactions:** Archiving and unarchiving operations are protected by SQL transactions (`BEGIN`, `COMMIT`, `ROLLBACK`) ensuring absolute data integrity across multiple interconnected tables (companies, clients, sellers).

### Company Catalog Management
* **Advanced Filtering & Search:** Search companies by price range, financial indicators (SGD, PUN, OS, FOT), region, licenses, and OKED (business activity codes).
* **CRUD Operations:** Brokers can easily add new businesses to the catalog, edit their details, or delete them when sold.

### Client Requests (CRM)
* **Interactive Status Pipeline:** A custom-built dropdown UI to track the status of each client request (e.g., *New Request, In Negotiation, In Progress, Success, Denial*).
* **Real-time Notes Timeline:** A popover interface that allows brokers to add timestamped notes to specific client requests, making it easy to track the history of negotiations. Features Optimistic UI updates for a snappy user experience.
* **Instant Row Deletion:** Remove invalid or outdated requests dynamically without reloading the page.

### Security & Authentication
* **JWT Authentication:** Secure login using JSON Web Tokens stored securely in `httpOnly` cookies.
* **Password Hashing:** Utilizing `bcrypt` for secure database storage.
* **Brute-force Protection:** Integrated `express-rate-limit` to prevent repeated login attempts.
* **Protected Routes:** API endpoints are secured and accessible only by authenticated brokers.

### Super Admin
* **Broker management:** add, edit (including a new password), block/unblock and delete brokers. On deletion the broker's companies, requests and sellers are either transferred to another broker or deleted.
* **Overview:** KPI totals and a per-broker table (companies on sale, sold, sales volume, requests, sellers, last login).
* **Open broker's account:** the super admin works in the regular broker panel; a banner on top returns them to their own panel.
* A blocked broker can't log in, their open sessions stop working at once, and their companies are hidden from the public site.

## Tech Stack

**Frontend:**
* HTML5 / CSS3 (Custom responsive layout, CSS Grid, Flexbox)
* Vanilla JavaScript (ES6+ Modules, Fetch API)
* Vite (Development server & bundler)
* Chart.js (Data visualization)
* FontAwesome (Icons)

**Backend:**
* Node.js & Express.js
* PostgreSQL (via `pg` pool)
* `jsonwebtoken` & `cookie-parser` for Auth
* `cors` (Cross-Origin Resource Sharing with credentials support)

## Project Structure
This repository contains both the frontend and backend of the application:
* `/frontend/client` - Public website (served on the main domain).
* `/frontend/admin` - Admin panel (served only on the `ADMIN_HOST` subdomain, pages require login).
* `/backend` - Express server:
  * `server.js` - app setup, mounts the routers
  * `db.js` - PostgreSQL pool
  * `middleware/auth.js` - JWT verification; `middleware/hosts.js` - site/admin separation by host, static pages
  * `routes/client.js` - `/api/client/*` (public site)
  * `routes/auth.js` - `/api/admins` (login, logout, profile)
  * `routes/admin/` - `/api/admin/*`: `companies.js`, `clients.js`, `sellers.js`, `statistics.js`
  * `routes/superadmin.js` - `/api/superadmin/*` (broker management, super admin only)
  * `hash.js` - bcrypt password hashing script
* `database.sql` - SQL schema to easily initialize the PostgreSQL database tables. **Passwords for admins are "1234"**. Super admin: `super@tootrade.kz`
* `deploy/migrations/` - changes for databases created before them (`002_superadmin.sql` adds roles and the super admin)

## Local Setup & Installation

**1. Clone the repository**
```bash
git clone https://github.com/leors1337/tootrade.git
cd tootrade
```

**2. Database Configuration**
* Ensure PostgreSQL is installed and running.
* Execute the SQL commands inside `database.sql` to create the required tables (`admins`, `companies`, `clients`, `sellers`).

**3. Backend Setup**
```bash
cd backend
npm install
```
* Rename `.env.example` to `.env` and fill in your database credentials and secret keys.
* Start the server:
```bash
node server.js
```

**4. Frontend Setup**
```bash
cd ../frontend
npm install
npm run dev          # public site:  http://localhost:5173
npm run dev:admin    # admin panel:  http://admin.localhost:5174/login/login.html
```

**5. Production**

The backend serves both parts itself and tells them apart by the `Host` header:
* `tootrade.kz` → `frontend/client` + `/api/client/*`
* `ADMIN_HOST` (e.g. `admin.tootrade.kz`) → `frontend/admin` + `/api/admin/*`

Deployment steps:
1. DNS: add `A` records for `tootrade.kz`, `www` and `admin` pointing to the server IP.
2. Server `backend/.env`: `ADMIN_HOST=admin.tootrade.kz`, `NODE_ENV=production`, `ALLOWED_ORIGIN=https://tootrade.kz`.
3. nginx: use `deploy/nginx.conf` (install steps are in the file). It keeps the original `Host` header, which the backend needs.

***
