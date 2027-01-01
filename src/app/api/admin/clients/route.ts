import { type NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/audit/auditLog";
import { autoCompletePastBookingsThrottled } from "@/lib/bookings/autoCompleteBookings";
import { errorResponse, ok } from "@/lib/api/responses";
import { createManualClient } from "@/lib/clients/clientEditor";
import { loadClientInsights } from "@/lib/clients/clientInsights";
import { clientsRepository } from "@/lib/repositories/clientsRepository";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    await recordAudit(request, { action: "list", target: "clients" });
    // Visit counters shown in the client list depend on finished visits.
    await autoCompletePastBookingsThrottled();
    const { clientRules, stats, debts } = await loadClientInsights();
    return ok({ clients: await clientsRepository.listClients(), clientRules, stats, debts });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    await recordAudit(request, { action: "create", target: "client" });
    const { client, created } = await createManualClient(await request.json());

    return ok({ success: true, client, created });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireAdmin(request);
    await recordAudit(request, { action: "delete", target: "clients" });

    const body = (await request.json()) as {
      clientIds?: unknown;
    };

    if (
      !Array.isArray(body.clientIds) ||
      body.clientIds.some((clientId) => typeof clientId !== "string")
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "client_ids_required",
          error: "clientIds are required",
          message: "clientIds are required"
        },
        { status: 400 }
      );
    }

    const deleted = await clientsRepository.deleteClientsByIds(body.clientIds);
    return ok({ success: true, deleted });
  } catch (error) {
    return errorResponse(error);
  }
}
