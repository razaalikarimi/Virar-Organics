import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { signToken, cookieOptions } from "@/lib/auth";
import { loginSchema } from "@/lib/validators";
import { apiError, apiSuccess, checkRateLimit } from "@/lib/utils";
import { cookies } from "next/headers";

export async function POST(req: NextRequest) {
  // Rate limit: 5 login attempts per IP per minute
  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  const { allowed } = checkRateLimit(`login:${ip}`, 5, 60_000);
  if (!allowed) {
    return apiError("Too many login attempts. Please wait a moment.", 429);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid JSON", 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Validation failed", 422, parsed.error.flatten());
  }

  const { email, password } = parsed.data;

  // Use a consistent error message whether email or password is wrong
  // (prevents email enumeration attacks)
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return apiError("Invalid email or password", 401);
  }

  const passwordMatch = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatch) {
    return apiError("Invalid email or password", 401);
  }

  const token = signToken({
    userId: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
  });

  const cookieStore = await cookies();
  cookieStore.set(cookieOptions.name, token, cookieOptions);

  return apiSuccess({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
}
