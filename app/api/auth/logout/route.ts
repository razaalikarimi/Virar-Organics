import { cookies } from "next/headers";
import { cookieOptions } from "@/lib/auth";
import { apiSuccess } from "@/lib/utils";

export async function POST() {
  const cookieStore = await cookies();
  // Clear the auth cookie by setting maxAge to 0
  cookieStore.set(cookieOptions.name, "", { ...cookieOptions, maxAge: 0 });
  return apiSuccess({ message: "Logged out successfully" });
}
