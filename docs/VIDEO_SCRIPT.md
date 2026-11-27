# Virar Organics — 5-Minute Demo Video Script

## 1. Architecture Overview (0:00 – 0:30)
- Show `README.md` ER diagram and folder structure (`app/(store)`, `app/admin`, `lib/services`, `lib/auth.ts`).
- Highlight key design choice: business logic lives in `/lib/services` (never in UI), money stored in integer paise, IST timezone for reporting.

## 2. Customer Storefront Flow (0:30 – 1:30)
- Browse `/` catalog: test category filter, debounced search, pagination, and stock badges (`In stock`, `Only 1 left`, `Out of stock`).
- Open an out-of-stock product (`Coriander Powder`) -> show disabled Add to Cart button.
- Add `Organic Brown Rice` to cart -> open `/cart` -> proceed to `/checkout` -> place a **COD** order -> show `/orders/[id]` status timeline.
- Submit a **Bulk Order Enquiry** at `/enquiry` -> show toast confirmation.

## 3. Admin Panel, CRM & RBAC (1:30 – 3:00)
- Log in as `admin@virarorganics.test`:
  - Show `/admin` Dashboard (IST today's orders, monthly revenue excluding cancelled, low-stock list, 7-day chart).
  - Show `/admin/products`: adjust stock with a reason (logged in `StockMovement`).
  - Show `/admin/orders`: transition an order or cancel it (restores stock once).
- Log in as `sales@virarorganics.test`:
  - Show sidebar only has **CRM Leads** and **Today's Follow-ups**.
  - Try navigating to `/admin/products` or calling `/api/admin/products` -> demonstrate `403` / redirect enforcement.
  - Open `/admin/leads`, add a note + follow-up date, and show overdue highlight on `/admin/follow-ups`.

## 4. Problem 1 Demo — Last Item in Stock (3:00 – 4:00)
- Show `lib/services/stock.service.ts` (`UPDATE "Product" SET stock = stock - qty WHERE id = ? AND stock >= qty` + `CHECK (stock >= 0)`).
- Run `npm run test:concurrent` in terminal: 20 parallel requests for `Turmeric Powder` (`stock = 1`) -> **1 succeeds (201), 19 rejected (409), final stock = 0**.

## 5. Problem 2 Demo — Paid but Browser Closed (4:00 – 5:00)
- Show `app/api/webhooks/razorpay/route.ts`: raw body HMAC-SHA256 verification + 3-layer idempotency (`WebhookEvent.eventId`, `markOrderPaid` conditional update, `razorpayPaymentId` unique).
- Run `npx tsx scripts/simulate-webhook.ts` twice -> first processes, second returns `200 OK` (`already processed`).

## 6. Deployment & Learnings (5:00 – 5:30)
- Show `.env.example`, `vercel.json` (15-min `/api/cron/expire-orders`), and `npm test` passing all suites.
