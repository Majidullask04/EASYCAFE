# Easy Cafe

Easy Cafe is an ultra-fast, real-time cafe operating system: an intuitive operator dashboard with Kitchen Display System (KDS), POS register, menu catalogue, stock management, table QR code generator, and contactless mobile customer ordering.

## Run the web app

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## Features

- **Real-Time Order Sync**: Cross-tab & multi-device instant synchronization with audible POS/Kitchen bells.
- **Customer QR Mobile App**: Contactless ordering with table selection, customizations, and live step-by-step order tracking.
- **Kitchen Display System (KDS)**: Kanban board (`New` → `Preparing` → `Ready` → `Completed`) with prep timer tracking.
- **Staff POS Quick Order**: Ring up walk-in customers quickly with payment methods (Cash, Card, UPI).
- **Interactive Menu Catalogue**: Instant availability toggles (86 item), item creation, and category management.
- **Real-time Inventory**: Auto-stock deduction upon order completion and quick restock actions.
- **Table QR Generator**: Interactive floor plan and instant scannable/printable table QR codes.
- **Settings & Config**: Configurable Easy Cafe fee model (Customer pays vs Cafe absorbs) and audio chimes.

- `GET /v1/menu`
- `POST /v1/orders`
- `PATCH /v1/orders/:id/status`
- `GET /v1/inventory`
- `GET /v1/analytics/sales`

The immutable fee model is persisted on order creation so later fee configuration changes do not rewrite historical accounting.

## Verification

```bash
npm run build
npm run api:build
```

## Before a public launch

This repository is now deployable as a development/staging foundation, but a real production launch still requires the security and external-service layer: OTP/JWT authentication, authorization middleware that derives the tenant from the authenticated principal rather than trusting `X-Tenant-ID`, PostgreSQL RLS policies, Razorpay webhook signature verification, Redis-backed rate limiting and jobs, structured logs/metrics, backups, and end-to-end tests. Do not expose the current header-only tenant boundary to the public internet.
# EASYCAFE
