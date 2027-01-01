import { NextResponse } from "next/server";
import { CLINIC_MAPS_PLACE_URL } from "@/lib/links/publicLinks";

/**
 * https://dredgar.am/map - the short link in messages to clients: opens the
 * clinic in Google Maps. Not permanent (302), so the place can be changed.
 */
export function GET() {
  return NextResponse.redirect(CLINIC_MAPS_PLACE_URL, 302);
}
