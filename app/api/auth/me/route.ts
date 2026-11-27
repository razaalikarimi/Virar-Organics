import { getAuthUser } from "@/lib/auth";
import { apiError, apiSuccess } from "@/lib/utils";

export async function GET() {
  const user = await getAuthUser();
  if (!user) {
    return apiError("Not authenticated", 401);
  }
  // Never return passwordHash — only expose safe fields from the JWT payload
  return apiSuccess({ user });
}
