import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { signToken, cookieOptions } from "@/lib/auth";
import { signupSchema } from "@/lib/validators";
import { apiError, apiSuccess } from "@/lib/utils";
import { cookies } from "next/headers";

const SALT_ROUNDS = 12;

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid JSON", 400);
  }

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Validation failed", 422, parsed.error.flatten());
  }

  const { name, email, phone, password } = parsed.data;

  // Check for existing email
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return apiError("An account with this email already exists", 409);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await prisma.user.create({
    data: { name, email, phone, passwordHash, role: "CUSTOMER" },
  });

  const token = signToken({
    userId: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
  });

  const cookieStore = await cookies();
  cookieStore.set(cookieOptions.name, token, cookieOptions);

  return apiSuccess(
    {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    },
    201
  );
}
