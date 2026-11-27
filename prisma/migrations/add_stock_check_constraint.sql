-- Migration: add DB-level stock CHECK constraint as a safety net.
-- This runs AFTER prisma migrate to add a constraint Prisma doesn't generate natively.
-- It ensures stock can NEVER go below 0 at the database level, even if application
-- code has a bug. This is the "second safety net" mentioned in the spec.

ALTER TABLE "Product" ADD CONSTRAINT "Product_stock_non_negative" CHECK (stock >= 0);
