import { type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { errorResponse, ok } from "@/lib/api/responses";
import { readInstagramConnection, removeInstagramConnection } from "@/lib/instagram/instagramStore";
import { connectInstagram } from "@/lib/instagram/instagramSync";

export const runtime = "nodejs";

/** The state of the connection; the key itself never leaves the server. */
const status = async () => {
  const connection = await readInstagramConnection();
  return connection
    ? {
        connected: true,
        username: connection.username,
        lastSyncAt: connection.lastSyncAt,
        keyRejected: connection.lastError === "Instagram key rejected"
      }
    : { connected: false };
};

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    return ok(await status());
  } catch (error) {
    return errorResponse(error);
  }
}

const keySchema = z.object({ token: z.string().trim().min(20).max(2000).regex(/^[A-Za-z0-9_-]+$/) });

/** The doctor pastes the key from the Meta dashboard. */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    const { token } = keySchema.parse(await request.json());
    await connectInstagram(token);
    return ok({ success: true, ...(await status()) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireAdmin(request);
    await removeInstagramConnection();
    return ok({ success: true, connected: false });
  } catch (error) {
    return errorResponse(error);
  }
}
