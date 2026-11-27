# Part 4 — Scenario & Reflection Answers

## a) Emails going to spam (GoDaddy domain + Hostinger email)
1. **Manage DNS in one place**: Verify whether nameservers on GoDaddy point to GoDaddy or Hostinger; edit DNS records only in the active DNS provider to avoid conflicting records.
2. **MX records**: Ensure MX records point strictly to Hostinger's mail servers (`mx1.hostinger.com`, `mx2.hostinger.com`).
3. **SPF**: Add a single `TXT` SPF record (`v=spf1 include:_spf.mail.hostinger.com ~all`). Never create two SPF records—multiple SPF records cause a permanent `permerror` fail.
4. **DKIM & DMARC**: Enable DKIM in Hostinger and add the provided `CNAME`/`TXT` keys to DNS; add a DMARC `TXT` record at `_dmarc` starting with `v=DMARC1; p=none; rua=mailto:...`, then tighten to `p=quarantine` / `p=reject` after monitoring.
5. **Alignment, Blacklist & Testing**: Ensure the `From` header domain matches the authenticated domain, check IP/domain reputation (MXToolbox) and rDNS, warm up sending volume gradually, and test deliverability with `mail-tester.com` and Google Postmaster Tools.

## b) 502 Bad Gateway during a night sale
1. **Triage immediately**: Check Vercel/hosting status and application/runtime logs to see if the Next.js server/serverless function is crashing, timing out, or returning malformed responses.
2. **Check Database & Connections**: In a flash sale, PostgreSQL connection exhaustion is a prime suspect—verify Neon/DB CPU, active connections, and ensure connection pooling (`pgbouncer` / Neon pooled URL) is enabled.
3. **Check Recent Deploy & Resources**: If a deploy happened recently, roll back immediately; check memory/CPU limits (OOM kills) and upstream proxy/Nginx timeout or `proxy_pass` configuration if self-hosted.
4. **Stabilize & Mitigate**: Scale compute/concurrency, add CDN/edge caching for read-heavy catalog pages (`GET /api/products`), and verify recovery with synthetic health checks.
5. **Communicate & Prevent**: Notify the client once stable, write a blameless post-mortem, and set up UptimeRobot + Sentry alerts so downtime is caught before customers report it.

## c) What I did not finish & what I would improve
- **Not finished / Live external wiring**: Because this environment has no Neon/Razorpay credentials configured, live DB migration/seeding against Neon, live Razorpay Checkout UI testing, and live `concurrency-test.ts` execution against a running DB are left for the final deployment step (all unit/integration tests for stock atomicity, webhook idempotency, RBAC, and cancellation stock return pass locally).
- **What I would improve next**:
  1. Replace the in-memory rate limiter in `lib/utils.ts` with **Upstash Redis** so limits persist across serverless instances.
  2. Add transactional **email/WhatsApp order confirmations** (e.g., Resend) and a customer-facing **order cancellation** button for `PENDING` orders.
  3. Add **Playwright E2E tests** and structured logging (Pino + Sentry) for production observability.
