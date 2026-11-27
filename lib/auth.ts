import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";

const JWT_SECRET = process.env.JWT_SECRET!;
const COOKIE_NAME = "vo_auth";

export type JwtPayload = {
  userId: string;
  role: "ADMIN" | "SALES" | "CUSTOMER";
  name: string;
  email: string;
};

/** Sign a JWT and return it. Expires in 7 days. */
export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
}

/** Verify and decode a JWT string. Returns null if invalid/expired. */
export function verifyToken(token: string): JwtPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JwtPayload;
  } catch {
    return null;
  }
}

/**
 * Read the auth cookie from Next.js server-side context.
 * Works in both Server Components and Route Handlers.
 */
export async function getAuthUser(): Promise<JwtPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyToken(token);
}

/**
 * Read the auth cookie from a raw NextRequest (middleware / Route Handlers).
 * Middleware cannot use `cookies()` from next/headers, so we parse the request directly.
 */
export function getAuthUserFromRequest(req: NextRequest): JwtPayload | null {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyToken(token);
}

/** Cookie options shared across set/clear operations. */
export const cookieOptions = {
  name: COOKIE_NAME,
  httpOnly: true,          // Not accessible from JS — prevents XSS token theft
  secure: process.env.NODE_ENV === "production" && !process.env.APP_URL?.startsWith("http://localhost"),
  sameSite: "lax" as const, // Protects against CSRF while allowing navigation
  maxAge: 7 * 24 * 60 * 60, // 7 days in seconds
  path: "/",
};

/**
 * requireRole — reusable RBAC guard for Route Handlers.
 * Usage: const user = await requireRole(["ADMIN"]) — throws if not authorized.
 * Returns the authenticated user payload on success.
 */
export async function requireRole(
  allowedRoles: Array<"ADMIN" | "SALES" | "CUSTOMER">
): Promise<JwtPayload> {
  const user = await getAuthUser();
  if (!user) {
    throw new AuthError("Not authenticated", 401);
  }
  if (!allowedRoles.includes(user.role)) {
    throw new AuthError("Forbidden: insufficient permissions", 403);
  }
  return user;
}

/** Typed auth error with HTTP status for clean error handling in Route Handlers. */
export class AuthError extends Error {
  constructor(
    message: string,
    public status: number = 401
  ) {
    super(message);
    this.name = "AuthError";
  }
}
