import type { NextRequest } from "next/server";
import type { JwtPayload } from "./auth";

const COOKIE_NAME = "vo_auth";

/**
 * Edge-compatible HS256 JWT verifier using Web Crypto API (crypto.subtle).
 * Next.js middleware runs in the Edge Runtime where Node's `jsonwebtoken`
 * throws, causing silent auth failures. This works in both Edge and Node.
 */
export async function getAuthUserFromRequestEdge(
  req: NextRequest
): Promise<JwtPayload | null> {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  const secret = process.env.JWT_SECRET;
  if (!token || !secret) return null;

  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const [headerB64, payloadB64, sigB64] = parts;
    const data = new TextEncoder().encode(`${headerB64}.${payloadB64}`);

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    // Convert base64url signature to Uint8Array (with proper padding)
    const pad = (s: string) => s + "=".repeat((4 - (s.length % 4)) % 4);
    const sigStr = atob(pad(sigB64.replace(/-/g, "+").replace(/_/g, "/")));
    const sigBytes = new Uint8Array(sigStr.length);
    for (let i = 0; i < sigStr.length; i++) {
      sigBytes[i] = sigStr.charCodeAt(i);
    }

    const valid = await crypto.subtle.verify("HMAC", key, sigBytes, data);
    if (!valid) return null;

    const payloadBin = atob(pad(payloadB64.replace(/-/g, "+").replace(/_/g, "/")));
    const payloadBytes = Uint8Array.from(payloadBin, (c) => c.charCodeAt(0));
    const payloadJson = new TextDecoder().decode(payloadBytes);
    const payload = JSON.parse(payloadJson) as JwtPayload & { exp?: number };

    if (payload.exp && Date.now() >= payload.exp * 1000) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}
