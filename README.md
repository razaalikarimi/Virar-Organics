# Virar Organics — E-Commerce Storefront & Mini CRM

A production-grade mini e-commerce and CRM system built for **Virar Organics** (an organic food seller in Virar, Maharashtra) to replace WhatsApp ordering and Excel enquiry tracking, eliminate overselling, and ensure zero missed enquiries or lost payment confirmations.

---

## Tech Stack & Why

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Framework** | Next.js (App Router) + TypeScript | Unified full-stack React + API Route Handlers, SSR, and zero-config Vercel deployment. |
| **Database & ORM** | PostgreSQL (Neon) + Prisma ORM | ACID transactions for atomic stock updates, relational integrity, and type-safe queries. |
| **Auth & RBAC** | JWT in `httpOnly` cookie + `bcryptjs` | Stateless, XSS-safe cookie auth checked in both `middleware.ts` and server-side `requireRole()`. |
| **Validation** | Zod | Single schema source for API input validation with structured 422 error responses. |
| **UI** | Tailwind CSS + shadcn/ui + `lucide-react` + `framer-motion` + `recharts` | Clean, accessible, mobile-first organic green UI without heavy runtime overhead. |
| **Payments** | Razorpay (Test Mode) + Cash on Delivery | Standard Indian payment gateway with server-side signature & webhook verification. |
| **Testing** | Vitest + `tsx` scripts | Fast unit/integration tests for stock, RBAC, cancellation, and webhook idempotency. |

---

## Features

### Customer Storefront
- **Product Catalog**: Category filters, debounced server-side search, pagination, responsive grid, skeleton loaders, and empty states.
- **Product Detail**: Live stock badges (`In stock`, `Only N left`, `Out of stock`), quantity clamped to stock, add-to-cart disabled when out of stock.
- **Auth**: Sign up, login, logout with `bcrypt` password hashing and rate-limited login.
- **Cart & Checkout**: `localStorage` cart re-validated on the server (`/api/cart/validate`), server-side price recalculation, Razorpay Checkout + Cash on Delivery.
- **My Orders**: Order list & detail view with status timeline (`PENDING → PAID → SHIPPED → DELIVERED` or `CANCELLED`).
- **Bulk Order Enquiry**: Zod-validated form with rate limiting and hidden honeypot field; automatically creates a CRM `Lead` with status `NEW`.

### Admin Panel & Mini CRM (`/admin`)
- **Dashboard (`ADMIN` only)**: Orders today (IST), revenue this month (IST, excluding `CANCELLED`), new leads count, low-stock alerts, and 7-day revenue chart.
- **Products (`ADMIN` only)**: Add/edit/soft-delete products and adjust stock with a mandatory reason logged in `StockMovement`.
- **Orders (`ADMIN` only)**: Status filter, server-enforced state transitions, and atomic once-only stock restoration on cancellation.
- **CRM Leads & Follow-ups (`ADMIN` & `SALES`)**: Status filter (`NEW → CONTACTED → CONVERTED / LOST`), notes timeline, follow-up date scheduling, and "Today's Follow-ups" view with overdue leads highlighted.

---

## Database Schema & ER Diagram

```mermaid
erDiagram
    User ||--o{ Order : places
    User ||--o{ Lead : assignedTo
    User ||--o{ LeadNote : authors
    Category ||--o{ Product : contains
    Product ||--o{ OrderItem : in
    Product ||--o{ Lead : enquiredAbout
    Product ||--o{ StockMovement : tracked
    Order ||--o{ OrderItem : has
    Lead ||--o{ LeadNote : has
```

A raw SQL migration (`prisma/migrations/add_stock_check_constraint.sql`) adds `CHECK (stock >= 0)` on `"Product"` as a database-level safety net.

---

## RBAC Matrix

Enforced server-side via `requireRole()` in every Route Handler and in `middleware.ts`:

| Resource / Route | `CUSTOMER` | `SALES` | `ADMIN` |
| :--- | :---: | :---: | :---: |
| Public Catalog (`/api/products`, `/api/categories`) | ✅ | ✅ | ✅ |
| Bulk Enquiry Submit (`POST /api/leads`) | ✅ | ✅ | ✅ |
| My Orders (`/api/orders`, `/orders`) | Own only | ❌ 403 | ✅ All |
| CRM Leads & Follow-ups (`/api/leads`, `/admin/leads`, `/admin/follow-ups`) | ❌ 403 | ✅ | ✅ |
| Admin Products & Stock (`/api/admin/products`, `/admin/products`) | ❌ 403 | ❌ 403 | ✅ |
| Admin Order Transitions (`PATCH /api/orders/[id]`) | ❌ 403 | ❌ 403 | ✅ |
| Admin Dashboard (`/api/admin/dashboard`, `/admin`) | ❌ 403 | ❌ 403 | ✅ |

---

## Problem 1 — Last Item in Stock (Race Condition)

**Why it happens**: Classic `SELECT stock` → `if (stock >= qty)` → `UPDATE stock` allows two concurrent requests to both read `stock = 1` and oversell to `-1`.

**Solution**:
1. **Atomic conditional update** inside `prisma.$transaction` (`lib/services/stock.service.ts`):
   ```sql
   UPDATE "Product"
   SET stock = stock - $qty
   WHERE id = $id AND stock >= $qty AND "isActive" = true
   ```
   If `affectedRows === 0`, the entire transaction rolls back and returns `409 Conflict`.
2. **Deterministic lock ordering**: Cart items are sorted by `productId` before updating to prevent deadlocks.
3. **15-minute reservation expiry**: Razorpay orders reserve stock as `PENDING`; `/api/cron/expire-orders` (Vercel Cron every 15 mins) cancels stale unpaid Razorpay orders and restores stock once (`stockRestored` flag).
4. **DB `CHECK (stock >= 0)` constraint**: Final database-level safety net.

### Running the Concurrency Test
Start the server (`npm run dev`), ensure the DB is seeded (`npm run db:seed`), then run:
```bash
npm run test:concurrent
```
This fires **20 parallel checkout requests** for `Turmeric Powder` (`stock = 1`) and asserts **exactly 1 succeeds (201)**, **19 fail (409)**, and **final stock = 0**.

---

## Problem 2 — Paid but Browser Closed (Webhook + Idempotency)

```mermaid
sequenceDiagram
    participant Browser
    participant API as Next.js API
    participant RZP as Razorpay
    participant DB as PostgreSQL

    Browser->>API: POST /api/orders (RAZORPAY)
    API->>DB: Atomic stock decrement + Order (PENDING)
    Browser->>RZP: User completes UPI/Card payment
    Note over Browser: User closes tab before redirect!
    RZP->>API: POST /api/webhooks/razorpay (payment.captured)
    API->>API: Verify X-Razorpay-Signature (HMAC-SHA256)
    API->>DB: INSERT WebhookEvent (eventId UNIQUE)
    API->>DB: UPDATE Order SET status='PAID' WHERE id=? AND status='PENDING'
    API-->>RZP: 200 OK
```

**Three-Layer Idempotency** (`app/api/webhooks/razorpay/route.ts` & `lib/services/order.service.ts`):
- **(a) `WebhookEvent.eventId` (`UNIQUE`)**: Duplicate `x-razorpay-event-id` returns `200 OK` immediately without re-processing.
- **(b) Conditional `UPDATE` (`markOrderPaid`)**: Shared by both `/api/payment/verify` and `/api/webhooks/razorpay` — updates only `WHERE id = ? AND status = 'PENDING'`. Whichever arrives first wins; the second is a no-op.
- **(c) `Order.razorpayPaymentId` (`UNIQUE`)**: Database-level guard against duplicate payment attachment.
- `payment.failed` events restore reserved stock once via `restoreOrderStock()`.

### Testing Webhooks Locally
1. Expose local server: `ngrok http 3000`
2. In Razorpay Dashboard (Test Mode) → Webhooks → Add `https://<ngrok-url>/api/webhooks/razorpay` and copy the secret to `RAZORPAY_WEBHOOK_SECRET`.
3. Or run the built-in signed duplicate-webhook simulation script:
   ```bash
   npx tsx scripts/simulate-webhook.ts order_seed_001
   ```

---

## Running Locally

1. **Install dependencies**:
   ```bash
   npm install --legacy-peer-deps
   ```
2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   Fill in `DATABASE_URL` (Neon PostgreSQL), `JWT_SECRET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, and `CRON_SECRET`.
3. **Run migrations & DB constraint**:
   ```bash
   npx prisma migrate deploy
   psql "$DATABASE_URL" -f prisma/migrations/add_stock_check_constraint.sql
   ```
4. **Seed the database**:
   ```bash
   npm run db:seed
   ```
5. **Start dev server**:
   ```bash
   npm run dev
   ```

### Test Logins (from `prisma/seed.ts`)
| Role | Email | Password |
| :--- | :--- | :--- |
| **ADMIN** | `admin@virarorganics.test` | `Admin@123` |
| **SALES** | `sales@virarorganics.test` | `Sales@123` |
| **CUSTOMER** | `customer@virarorganics.test` | `Customer@123` |

---

## Testing

```bash
# Unit & integration tests (stock, webhook idempotency, RBAC, order cancellation)
npm test

# TypeScript check
npx tsc --noEmit

# Concurrency test (requires running server + seeded DB)
npm run test:concurrent
```

---

## Deployment (Vercel + Neon)

1. Create a PostgreSQL database on [Neon](https://neon.tech) and copy the pooled connection string.
2. Push this repository to GitHub and import it in [Vercel](https://vercel.com).
3. Add all variables from `.env.example` in Vercel Project Settings → Environment Variables.
4. Run migrations & seed against Neon from your terminal:
   ```bash
   npx prisma migrate deploy
   psql "$DATABASE_URL" -f prisma/migrations/add_stock_check_constraint.sql
   npm run db:seed
   ```
5. Deploy on Vercel (`npm run build` automatically runs `prisma generate && next build`, and `vercel.json` schedules `/api/cron/expire-orders` every 15 minutes).
6. In Razorpay Dashboard (Test Mode) → Webhooks, add `https://<your-vercel-domain>/api/webhooks/razorpay` for `payment.captured`, `order.paid`, and `payment.failed`.

---

## Assumptions

1. **Currency & Timezone**: All prices are stored in **paise** (integers) and formatted in **INR (₹)**; all business reporting boundaries ("Today", "This Month") use **IST (`Asia/Kolkata`)**.
2. **Shipping**: Free delivery is assumed across Virar/Mumbai for this MVP; shipping address is embedded on `Order` as an immutable snapshot at checkout.
3. **Auth**: JWT in `httpOnly` cookie (7-day expiry) is sufficient without refresh token rotation for this assignment scale.
4. **Rate Limiting**: In-memory rate limiter (`lib/utils.ts`) is used for login and bulk enquiry endpoints; in multi-instance serverless production this should be backed by Upstash Redis.
5. **Razorpay Test Mode**: Online payments use Razorpay Test Mode keys; COD orders start as `PENDING` and are marked `PAID` / `DELIVERED` by Admin.
6. **Sales Role Scope**: `SALES` users can view and manage all CRM leads, notes, and follow-ups, but are blocked server-side (`403`) from products, orders, and revenue metrics.

## Known Limitations
- In-memory rate limiter resets across serverless cold starts.
- No email/WhatsApp notification sender is wired on order creation (can be added via Resend/Twilio).
- E2E browser tests (Playwright) are not included; Vitest covers API/service logic and `scripts/` cover live concurrency and webhook simulation.
