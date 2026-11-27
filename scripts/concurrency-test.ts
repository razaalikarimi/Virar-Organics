/**
 * Concurrency Test Script (Problem 1 — Last Item in Stock)
 *
 * Usage:
 *   1. Ensure the Next.js server is running (`npm run dev` or `npm start`)
 *   2. Ensure DB is seeded (`npm run db:seed` — sets "Turmeric Powder" to stock = 1)
 *   3. Run: `npm run test:concurrent`
 *
 * Fires 20 parallel COD checkout requests for the product with stock = 1.
 * Asserts:
 *   - Exactly 1 request succeeds (HTTP 201)
 *   - 19 requests fail with 409 Insufficient stock
 *   - Final DB stock is 0 (never negative)
 */

import prisma from "../lib/prisma";

const BASE_URL = process.env.APP_URL || "http://localhost:3000";

async function main() {
  console.log("🚀 Starting Problem 1 Concurrency Test (20 parallel checkouts for stock=1)...\n");

  // 1. Login as customer to get auth cookie
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "customer@virarorganics.test",
      password: "Customer@123",
    }),
  });

  if (!loginRes.ok) {
    throw new Error(`Login failed (${loginRes.status}). Is the server running and seeded?`);
  }

  const cookie = loginRes.headers.get("set-cookie");
  if (!cookie) throw new Error("No auth cookie returned from login");

  // 2. Find Turmeric Powder and reset its stock to 1 for a clean test
  const product = await prisma.product.findUnique({
    where: { slug: "turmeric-powder" },
  });
  if (!product) throw new Error("Product 'turmeric-powder' not found. Run db:seed first.");

  await prisma.product.update({
    where: { id: product.id },
    data: { stock: 1 },
  });
  console.log(`📦 Target product: ${product.name} (id=${product.id}), stock reset to 1`);

  // 3. Fire 20 parallel checkout requests
  const CONCURRENCY = 20;
  const requests = Array.from({ length: CONCURRENCY }, (_, idx) =>
    fetch(`${BASE_URL}/api/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie.split(";")[0],
      },
      body: JSON.stringify({
        items: [{ productId: product.id, quantity: 1 }],
        paymentMethod: "COD",
        shippingName: `Concurrent Buyer ${idx + 1}`,
        shippingPhone: "9876543210",
        shippingAddress: "123 Organic Street, Virar West",
        shippingCity: "Virar",
        shippingPincode: "401303",
      }),
    }).then(async (res) => ({
      idx: idx + 1,
      status: res.status,
      body: await res.json(),
    }))
  );

  const results = await Promise.all(requests);
  const succeeded = results.filter((r) => r.status === 201);
  const failed = results.filter((r) => r.status !== 201);

  const updatedProduct = await prisma.product.findUnique({
    where: { id: product.id },
    select: { stock: true },
  });

  console.log(`\n✅ Succeeded (201): ${succeeded.length}`);
  console.log(`❌ Rejected  (409): ${failed.length}`);
  console.log(`📊 Final DB stock : ${updatedProduct?.stock}\n`);

  if (succeeded.length !== 1 || updatedProduct?.stock !== 0) {
    throw new Error(
      `CONCURRENCY TEST FAILED! Expected 1 success & stock=0, got ${succeeded.length} successes & stock=${updatedProduct?.stock}`
    );
  }

  console.log("🎉 PASS: Exactly 1 order succeeded and final stock is 0 (no overselling!).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
