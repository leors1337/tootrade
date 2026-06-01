# Tootrade CRM – Broker Management System

##  Overview
Tootrade CRM is a full-stack Customer Relationship Management system specifically designed for business brokers in Kazakhstan. It provides a comprehensive dashboard to manage catalogs of businesses for sale (LLCs) and seamlessly track client requests, negotiations, and deal statuses.

The application features a custom, interactive UI with advanced filtering capabilities, a dedicated pipeline for client requests, and a timeline-based note-tracking system.

##  Key Features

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

## Tech Stack

**Frontend:**
* HTML5 / CSS3 (Custom responsive layout, Flexbox)
* Vanilla JavaScript (ES6+ Modules, Fetch API)
* Vite (Development server & bundler)
* FontAwesome (Icons)

**Backend:**
* Node.js & Express.js
* PostgreSQL (via `pg` pool)
* `jsonwebtoken` & `cookie-parser` for Auth
* `cors` (Cross-Origin Resource Sharing with credentials support)

## Project Structure
This repository contains both the frontend and backend of the application:
* `/frontend` - Contains all Vite, HTML, CSS, and client-side JavaScript files.
* `/backend` - Contains the Express server, REST API routes, password hashing script using bcrypt, and database connection logic.
* `database.sql` - SQL schema to easily initialize the PostgreSQL database tables. **Passwords for admins are "1234"**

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
npm run dev
```

***
