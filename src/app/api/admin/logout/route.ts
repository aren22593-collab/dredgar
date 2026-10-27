import { type NextRequest, NextResponse } from "next/server";
import { clearAdminSession, isCrossSiteWrite } from "@/lib/admin/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (isCrossSiteWrite(request)) {
    return NextResponse.json({ success: false }, { status: 403 });
  }
  // Revokes the session server-side as well as dropping the cookie, so a copied
  // cookie value is useless after logout.
  await clearAdminSession();
  return NextResponse.json({ success: true });
}
