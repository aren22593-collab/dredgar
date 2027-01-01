import { type NextRequest, NextResponse } from "next/server";
import { MAX_STAGE_BYTES, putStage } from "@/lib/import/importStage";

const ALLOWED_ORIGIN = "https://bumpix.net";
const headers = { "Access-Control-Allow-Origin": ALLOWED_ORIGIN, Vary: "Origin" };
const refuse = (status: number) => NextResponse.json({ success: false }, { status, headers });

/** TEMPORARY (see lib/import/importStage.ts): first line = the ticket, the rest = the data. */
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== ALLOWED_ORIGIN) return refuse(403);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_STAGE_BYTES) return refuse(413);
  const text = await request.text();
  if (text.length > MAX_STAGE_BYTES) return refuse(413);
  const split = text.indexOf("\n");
  if (split < 0 || !putStage(text.slice(0, split), text.slice(split + 1))) return refuse(403);
  return NextResponse.json({ success: true }, { headers });
}
