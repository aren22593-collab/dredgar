import { type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { errorResponse, ok } from "@/lib/api/responses";
import { recordAudit } from "@/lib/audit/auditLog";
import { applyHistoryImport, historyImportSchema, type HistoryImportResult } from "@/lib/import/historyImport";
import { appRepository } from "@/lib/repositories/appRepository";

/**
 * Moves clients, visits and upcoming bookings from the previous program
 * without messaging anyone. `dryRun: true` only reports what would happen.
 */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    const input = historyImportSchema.parse(body);
    if (body?.dryRun === true) {
      const { result } = applyHistoryImport(await appRepository.getData(), input, new Date());
      return ok({ success: true, dryRun: true, result });
    }
    await recordAudit(request, { action: "import", target: "clients" });
    let result!: HistoryImportResult;
    await appRepository.updateData((data) => {
      const applied = applyHistoryImport(data, input, new Date());
      result = applied.result;
      return applied.data;
    });
    return ok({ success: true, result });
  } catch (error) {
    return errorResponse(error);
  }
}
