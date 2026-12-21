# TECHSYS'27 — State Level Intercollegiate Meet

A futuristic full-stack event showcase and content management system built for the **Department of Computer Science (UG & PG), Rajapalayam Rajus' College, Rajapalayam**.

- **Event Date:** 21 January 2027, 09:30 AM IST (`Asia/Kolkata`)
- **Stack:** React 19, TypeScript, Tailwind CSS v4, Framer Motion, GSAP, Three.js, Node.js, Express 5, MySQL (`mysql2`) + zero-config local SQLite (`node:sqlite`) adapter

## Quick Start (Local Development)

1. Copy `.env.example` to `.env` and set your own strong `ADMIN_PASSWORD`:
   ```env
   ADMIN_USERNAME=admin
   ADMIN_PASSWORD=your-strong-password
   DB_CLIENT=sqlite
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Initialize & seed the database:
   ```bash
   npm run db:init
   ```
4. Start both the Express API server (`:5000`) and Vite frontend (`:5173`):
   ```bash
   npm run dev
   ```
5. Open:
   - Public website: `http://localhost:5173`
   - Admin CMS: `http://localhost:5173/admin`

## Switching to MySQL (Production)

The complete normalized MySQL schema is located in [`server/db/schema.sql`](server/db/schema.sql).

1. Create a MySQL database or ensure the configured MySQL user can create one.
2. Update `.env`:
   ```env
   DB_CLIENT=mysql
   MYSQL_HOST=127.0.0.1
   MYSQL_PORT=3306
   MYSQL_USER=your_mysql_user
   MYSQL_PASSWORD=your_mysql_password
   MYSQL_DATABASE=techsys27
   ```
3. Initialize and seed MySQL tables:
   ```bash
   npm run db:init
   ```
4. Build and start the unified production server (serves API + built React app):
   ```bash
   npm run build
   npm start
   ```

## Admin CMS Capabilities (`/admin`)

- **Authentication:** `bcryptjs` password hashing, DB-backed sessions, HttpOnly SameSite cookies, rate-limited login endpoint, zero hardcoded frontend credentials.
- **Overview:** Event/schedule/media/revision counts, live IST countdown readout, publish status, recent activity.
- **Events (Full CRUD):** Create, edit, delete with confirmation, reorder, publish/unpublish, edit rules & presentation topics, upload event banners.
- **Schedule (Full CRUD):** Add, edit, delete, reorder timeline sessions, optionally link to an event modal.
- **Content & Countdown:** Edit title, tagline, college/department info, about statement, IST event start/end timestamps, registration fee/deadline/Google Form URL, general instructions, coordinators, email, and footer.
- **Theme & Media:** Customize neon accent colors, background style, particle/3D toggles, upload/delete image assets, assign Hero/About banners.
- **Draft / Preview / Publish / Revert:** Save drafts privately, preview via `/?preview=draft` (admin session only), publish live, and restore any prior revision snapshot.

## Database Tables

- `admins` — Administrator accounts with `bcryptjs` password hashes
- `sessions` — SHA-256 hashed session tokens with expiry timestamps
- `events` — Event metadata, JSON rules/topics, venue, timing, banner URL, sort order, publish state
- `schedule_items` — Interactive timeline entries linked optionally to `events`
- `site_settings` — Separate `draft_json` and `published_json` configuration
- `site_revisions` — Full snapshots for revert/restore
- `media_assets` — Uploaded image metadata stored in `server/uploads/`
"# Techsys2027" 
