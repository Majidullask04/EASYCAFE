# EasyCafe

QR ordering, counter POS and a live kitchen display for independent cafes — a real
multi-tenant service (NestJS + Prisma + PostgreSQL) with a warm, high-contrast
hospitality UI. No `localStorage` mock data, no client-trusted totals.

**Design constitution:** [`design.md`](./design.md) — read this before changing UI.

---

## What runs

| Surface | Route | Notes |
| --- | --- | --- |
| Merchant console | `/overview`, `/orders`, `/pos`, `/menu`, `/tables`, `/inventory`, `/customers`, `/settings` | JWT staff session, role-gated |
| Kitchen display (KDS) | `/orders` | SSE live tickets, SLA clocks, KOT print |
| Guest QR app | `/t/:cafeSlug/:tableToken` | No login, signed per-table token |
| Guest order tracker | `/t/:cafeSlug/:tableToken/order/:orderId` | Live status over SSE |
| API | `http://localhost:3001/api/v1` | NestJS 11 + Prisma 6 + PostgreSQL 16 |

## Run it locally

```bash
# 1. Database (Docker maps to 5434 to avoid clashing with other local Postgres)
npm run db:up

# 2. Web dependencies + API dependencies
npm install
npm install --prefix apps/api

# 3. Schema + demo data
cp apps/api/.env.example apps/api/.env      # then set JWT secrets
npm run prisma:generate --prefix apps/api
npm run db:migrate
npm run db:seed

# 4. Two terminals
npm run api:dev      # API on :3001 (proxied by Vite)
npm run dev          # Web on :5173
```

Optional defence-in-depth database policies:

```bash
psql "$DATABASE_URL" -f apps/api/prisma/rls.sql
```

### Demo logins

| Email | Password | Role |
| --- | --- | --- |
| `owner@easycafe.in` | `EasyCafe@123` | Owner |
| `manager@easycafe.in` | `EasyCafe@123` | Manager |
| `cashier@easycafe.in` | `EasyCafe@123` | Cashier |
| `kitchen@easycafe.in` | `EasyCafe@123` | Kitchen |

Guest QR demo: `http://localhost:5173/t/bean-theory/bt-t01-2f7a9c`

## Security model

- **Auth:** bcrypt password hashes, short-lived access JWT (`{sub, tenantId, role}`)
  plus rotating, single-use refresh tokens stored hashed (sha256) server-side.
- **Tenant:** derived only from the verified JWT. `X-Tenant-ID` is not read by any
  route; a request that sends only that header is rejected with 401.
- **Public QR:** tenant resolved from `cafeSlug` + an unguessable per-table token;
  table tokens can be rotated from `/tables`, which invalidates printed cards.
- **RBAC:** `@Roles(OWNER | MANAGER | CASHIER | KITCHEN)` with a global guard.
  Kitchen can move tickets; only owner/manager can edit menu, staff or tax.
- **Money:** every order is re-priced server-side from the database menu —
  discounts, CGST/SGST per dish rate and service fees are computed in
  `orders/fee.service.ts` (unit-tested). Client totals are ignored.
- **Payments:** Razorpay order creation + HMAC-SHA256 webhook verification against
  the raw body; a clearly-labelled sandbox mode runs when keys are absent.
- **Hardening:** helmet, compression, strict `ValidationPipe`
  (`whitelist`, `forbidNonWhitelisted`), throttling, structured request logs.

## API map

```
POST   /auth/register | /auth/login | /auth/refresh | /auth/logout
GET    /auth/me
GET    /menu                              CRUD: /menu/items, /menu/categories
GET    /orders                            PATCH /orders/:id/status, POST /orders/:id/pay
GET    /orders/stream                     SSE (staff, ?token=access JWT)
GET    /inventory  /inventory/logs        POST /inventory/:id/adjust
GET    /tables                            POST /tables/:id/rotate-token, PATCH status
GET    /customers  /customers/:id         (auto-populated from served orders)
GET    /settings  /settings/staff         PATCH /settings, staff CRUD
GET    /analytics/overview
GET    /payments                          POST /payments/razorpay/order, /webhook
GET    /public/:cafeSlug/tables/:token/menu
POST   /public/:cafeSlug/tables/:token/orders
GET    /public/:cafeSlug/tables/:token/orders/:orderId
GET    /public/:cafeSlug/orders/:orderId/stream        SSE (guest tracker)
POST   /public/:cafeSlug/tables/:token/bill-request
```

## Verification

```bash
npm run verify        # typecheck + web build + API build + API unit tests
node scripts/e2e-flow.mjs        # guest order → KDS → stock → revenue (needs both servers)
node scripts/visual-qa.mjs round1   # screenshots + console/network/overflow report
node scripts/dom-audit.mjs          # contrast, tap targets, tiny text, overflow
```

Artifacts land in `.artifacts/qa/<round>/` (git-ignored).

## Stack

React 19 · Vite 8 · TypeScript 5.9 · Tailwind CSS v4 · TanStack Query 5 ·
React Router 7 · lucide-react · `@lucasmarkes/hairline` · NestJS 11 · Prisma 6 ·
PostgreSQL 16 · Jest.

## Known limits

- Redis-backed rate limiting/jobs and object storage for dish photos are not wired;
  the image URL field accepts an external URL today.
- The RLS script is opt-in and needs a per-request `SET app.tenant_id` hook.
- Razorpay needs live keys and a public webhook URL for real capture.
