# Virar Organics — 5-Minute Step-by-Step Video Recording Script

> **Before you hit Record**:
> 1. Open **3 tabs** in your browser:
>    - Tab 1: `https://virar.alirazakarimi.in` (logged out)
>    - Tab 2: `https://github.com/razaalikarimi/Virar-Organics`
> 2. Open **VS Code** with `e:\Assignment\Virar Organics` and a **Terminal** ready at the bottom.
> 3. Start **Loom** (Screen + Mic, no camera needed) or press **`Win + Alt + R`**.

---

## Step 1: Intro & Architecture (0:00 – 0:35)
- **Show on screen**: VS Code explorer (`app/(store)`, `app/admin`, `lib/services`, `prisma/schema.prisma`) and briefly scroll `README.md`.
- **Say aloud**:
  > "Hi, I'm Ali. This is my full-stack e-commerce and mini CRM project for **Virar Organics**, built with **Next.js App Router, TypeScript, PostgreSQL, Prisma ORM, Tailwind CSS, and Razorpay**.
  > I kept all business logic cleanly separated in `lib/services`, all inputs validated with **Zod**, and all prices stored in **integer paise** to avoid floating-point rounding bugs."

---

## Step 2: Customer Storefront Flow (0:35 – 1:45)
- **Action 1**: Switch to Browser Tab 1 (`https://virar.alirazakarimi.in`).
- **Action 2**: Click a category pill (e.g., **Spices & Herbs**), then type `"ghee"` in the search bar.
- **Say aloud**:
  > "On the customer storefront, users can filter by category and search with a debounced server-side query. Each product card shows live stock badges — In stock, Only N left, or Out of stock."
- **Action 3**: Click **Coriander Powder** (Out of stock) to show the disabled **Add to Cart** button, then go back and add **Organic Brown Rice** to Cart.
- **Action 4**: Open `/cart`, click **Proceed to Checkout**, sign in using the **1-click Customer demo button** on `/login`.
- **Action 5**: On `/checkout`, fill a delivery address, select **Cash on Delivery**, and click **Place COD Order**. Show the `/orders/[id]` status timeline.
- **Say aloud**:
  > "Cart is saved in localStorage for guests and re-verified on the server at checkout. Here I'm placing a Cash on Delivery order — prices are always recalculated on the server from PostgreSQL, never trusted from the client. We also support Razorpay Test Mode, and customers can track the live status timeline in My Orders."
- **Action 6**: Click **Bulk Order** (`/enquiry`), fill quick details, and submit.
- **Say aloud**:
  > "On the Bulk Order Enquiry page, submitting this Zod-validated and rate-limited form automatically creates a `NEW` lead in our CRM."

---

## Step 3: Admin Panel, Mini CRM & RBAC (1:45 – 3:15)
- **Action 1**: Click Logout (top-right icon), go to `/login`, click **Admin** quick-fill button → **Sign In**.
- **Action 2**: Show `/admin` Dashboard.
- **Say aloud**:
  > "Now I'm logged in as **Admin**. The dashboard shows Today's Orders and Monthly Revenue using **IST (Asia/Kolkata)** timezone boundaries, excluding cancelled orders, along with new leads, a 7-day chart, and low-stock alerts."
- **Action 3**: Click **Products** (`/admin/products`) → click the **History (clock) icon** on a product to show the `StockMovement` audit log.
- **Say aloud**:
  > "In Products, Admin can add, edit, soft-delete, or adjust stock with a reason — every change is logged in the `StockMovement` audit table."
- **Action 4**: Click **Orders** (`/admin/orders`) → cancel the COD order we just placed (or transition one to `SHIPPED`).
- **Say aloud**:
  > "In Orders, status transitions are validated on the server. When an order is cancelled, stock is restored atomically inside a transaction, guarded by a `stockRestored` flag so it can never be restored twice."
- **Action 5**: Logout → `/login` → click **Sales** quick-fill button → **Sign In**.
- **Action 6**: Show `/admin/leads` (only **CRM Leads** and **Today's Follow-ups** in the sidebar). Click **Notes & Status** on a lead, add a note and follow-up date, then open **Today's Follow-ups** (`/admin/follow-ups`). Try typing `/admin/products` in the URL bar to show it redirects back to `/admin/leads`.
- **Say aloud**:
  > "Now I'm logged in as a **Sales Executive**. Notice the sidebar only shows CRM Leads and Today's Follow-ups, where overdue follow-ups are highlighted in red. This RBAC is enforced on the server via `requireRole()` — if a Sales token hits product, order, or dashboard APIs, the server returns `403 Forbidden`."

---

## Step 4: Problem 1 — Last Item in Stock (3:15 – 4:10)
- **Action 1**: Switch to VS Code → open `lib/services/stock.service.ts` (show the `UPDATE "Product" SET stock = stock - ... WHERE id = ... AND stock >= ...` query) and `prisma/migrations/add_stock_check_constraint.sql`.
- **Say aloud**:
  > "To solve **Problem 1 — Last item in stock**, I never use read-then-write. Inside a single Prisma transaction, I run an atomic conditional `UPDATE` checking `stock >= quantity`, with items sorted by `productId` to prevent deadlocks, plus a PostgreSQL `CHECK (stock >= 0)` constraint as a second safety net."
- **Action 2**: In the Terminal, run:
  ```bash
  npx tsx --env-file=.env scripts/concurrency-test.ts
  ```
- **Say aloud**:
  > "I'm now running my concurrency test script, which fires 20 parallel checkout requests for a product with `stock = 1`. As you can see, **exactly 1 order succeeds (201), 19 are rejected (409), and final stock is 0** — zero overselling."

---

## Step 5: Problem 2 — Paid but Browser Closed (4:10 – 4:55)
- **Action 1**: Open `app/api/webhooks/razorpay/route.ts` in VS Code.
- **Say aloud**:
  > "For **Problem 2**, if a customer pays on Razorpay and closes the browser, Razorpay calls our webhook `POST /api/webhooks/razorpay`. We verify the raw body using HMAC-SHA256 with `timingSafeEqual`, and enforce **three-layer idempotency**: unique `eventId` in `WebhookEvent`, a conditional `UPDATE WHERE status = 'PENDING'` in `markOrderPaid`, and a unique `razorpayPaymentId` column."
- **Action 2**: In the Terminal, run:
  ```bash
  npx tsx --env-file=.env scripts/simulate-webhook.ts order_seed_001
  ```
- **Say aloud**:
  > "Here I simulate sending the exact same signed webhook twice. The first returns `200 ok`, and the second returns `200 already processed` without updating the order twice."

---

## Step 6: Wrap-Up (4:55 – 5:15)
- **Action**: Run `npm test` in the Terminal and briefly show `https://github.com/razaalikarimi/Virar-Organics`.
- **Say aloud**:
  > "Finally, all Vitest unit and integration tests for stock, webhook idempotency, RBAC, and order cancellation pass, and the full project with 25+ commits is deployed live on Vercel with Supabase PostgreSQL. Thank you!"
