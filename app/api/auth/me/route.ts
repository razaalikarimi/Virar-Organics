import { getAuthUser } from "@/lib/auth";
import { apiSuccess } from "@/lib/utils";

export async function GET() {
  const user = await getAuthUser();
  // Return 200 with user: null for guests to avoid noisy 401 console errors on public pages
  return apiSuccess({ user: user ?? null });
}
