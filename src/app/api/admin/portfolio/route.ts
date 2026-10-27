import { type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { errorResponse, ok } from "@/lib/api/responses";
import { appRepository } from "@/lib/repositories/appRepository";
import { portfolioItemSchema } from "@/lib/validation/schemas";
import { assertPortfolioConsent } from "@/lib/portfolio/portfolioConsent";
import { archivePortfolioImageByUrl } from "@/lib/portfolio/portfolioImageStorage";
import { orphanedImageUrls } from "@/lib/portfolio/portfolioTools";
import { recordAudit } from "@/lib/audit/auditLog";

const portfolioSchema = z.object({
  portfolio: z
    .array(portfolioItemSchema)
    .max(2000)
    .refine((items) => new Set(items.map((item) => item.id)).size === items.length, "Duplicate portfolio id")
});

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const data = await appRepository.getData();
    return ok({ portfolio: data.portfolio.sort((a, b) => a.order - b.order) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requireAdmin(request);
    const payload = portfolioSchema.parse(await request.json());
    const current = await appRepository.getData();
    assertPortfolioConsent(payload.portfolio, current.portfolio, current.clients);
    const data = await appRepository.updatePortfolio(payload.portfolio);
    // Deleted or replaced uploads are moved aside (restorable), not left served.
    for (const url of orphanedImageUrls(current.portfolio, data.portfolio)) {
      await archivePortfolioImageByUrl(url);
    }
    await recordAudit(request, { action: "update", target: "portfolio" });
    return ok({ success: true, portfolio: data.portfolio.sort((a, b) => a.order - b.order) });
  } catch (error) {
    return errorResponse(error);
  }
}
