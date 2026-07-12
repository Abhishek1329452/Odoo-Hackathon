# AssetFlow

AssetFlow is a full-stack enterprise asset and shared-resource management platform built for the Odoo Hackathon.

## Highlights

- Asset lifecycle tracking: Available, Allocated, Reserved, Under Maintenance, Lost, Retired, and Disposed
- Double-allocation conflict prevention with transfer guidance
- Shared-resource booking with overlap validation
- Maintenance approval workflow that automatically updates asset status
- Audit cycles, discrepancy reporting, KPI dashboard, activity log, reporting, and organization master data
- JWT authentication and secure role-based authorization (Employee, Department Head, Asset Manager, Admin)
- SQLite-backed REST API with activity logging and persistent workflow state
- Production deployment configuration for Render and Docker

## Run locally

```bash
cp .env.example .env
npm install
npm start
```

Open `http://localhost:3000`. Use `alex@northstar.test` / `Demo@123` for the seeded Asset Manager account. Change `JWT_SECRET` before production use.

### API highlights

`POST /api/auth/signup`, `POST /api/auth/login`, `GET/POST /api/assets`, `POST /api/assets/:id/allocate`, `POST /api/assets/:id/return`, `GET/POST /api/bookings`, `GET/POST /api/maintenance`, `PATCH /api/maintenance/:id`, `GET /api/dashboard`, `GET /api/activity`.

## Deploy

Deploy the included `render.yaml` to Render, or build and run the included Dockerfile. The Express server serves both the secure API and the web application from one service.
