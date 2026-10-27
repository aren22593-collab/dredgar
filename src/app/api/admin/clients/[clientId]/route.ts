import { type NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/audit/auditLog";
import { errorResponse, ok } from "@/lib/api/responses";
import { updateManualClient } from "@/lib/clients/clientEditor";
import { loadClientInsights } from "@/lib/clients/clientInsights";
import { clientsRepository } from "@/lib/repositories/clientsRepository";

type RouteContext = {
  params: Promise<{ clientId: string }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    await requireAdmin(request);
    const { clientId } = await context.params;
    await recordAudit(request, { action: "view", target: "client", clientId });
    const client = await clientsRepository.getClientById(clientId);

    if (!client) {
      return NextResponse.json(
        {
          success: false,
          code: "client_not_found",
          error: "Client not found",
          message: "Client not found"
        },
        { status: 404 }
      );
    }

    const { clientRules, stats } = await loadClientInsights();
    return ok({ client, clientRules, stats: stats[client.id] });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    await requireAdmin(request);
    const { clientId } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const client = await updateManualClient(clientId, body);
    // Field names only: the journal never holds the values.
    const fields = Object.keys(body ?? {}).sort();
    await recordAudit(request, { action: "update", target: "client", clientId, details: fields.join(",") });
    if (fields.some((field) => field.endsWith("Consent"))) {
      await recordAudit(request, {
        action: "consent",
        target: "client",
        clientId,
        details: fields.filter((field) => field.endsWith("Consent")).join(",")
      });
    }

    if (!client) {
      return NextResponse.json(
        {
          success: false,
          code: "client_not_found",
          error: "Client not found",
          message: "Client not found"
        },
        { status: 404 }
      );
    }

    return ok({ success: true, client });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    await requireAdmin(request);
    const { clientId } = await context.params;
    await recordAudit(request, { action: "delete", target: "client", clientId });
    const deleted = await clientsRepository.deleteClientsByIds([clientId]);

    return ok({ success: true, deleted });
  } catch (error) {
    return errorResponse(error);
  }
}
