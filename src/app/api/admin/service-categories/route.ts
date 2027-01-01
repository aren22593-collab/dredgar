import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { errorResponse, ok } from "@/lib/api/responses";
import { appRepository } from "@/lib/repositories/appRepository";
import { resolveServiceCategories } from "@/lib/services/serviceCategories";
import { serviceCategoriesSchema } from "@/lib/validation/schemas";

/** The treatment categories (the starting list until the doctor saves his own). */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const data = await appRepository.getData();
    return ok({ categories: resolveServiceCategories(data.settings.serviceCategories) });
  } catch (error) {
    return errorResponse(error);
  }
}

const moveServicesSchema = z
  .object({ from: z.string().trim().min(1).max(40), to: z.string().trim().min(1).max(40) })
  .optional();

/**
 * Saves the whole list: names, order, new ones. To remove a category that has
 * treatments, `moveServices` says which category takes them (works photos of
 * that category move too); without it such a removal is refused.
 */
export async function PUT(request: NextRequest) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    const categories = serviceCategoriesSchema.parse(body?.categories);
    const move = moveServicesSchema.parse(body?.moveServices);
    const kept = new Set(categories.map((category) => category.id));
    const moved = <T extends { category?: string }>(item: T): T =>
      move && kept.has(move.to) && item.category === move.from ? { ...item, category: move.to } : item;

    // Checked and written in one step, so a treatment added meanwhile is not left without a category.
    let inUse = false;
    const data = await appRepository.updateData((current) => {
      const services = current.services.map(moved);
      inUse = services.some((service) => !kept.has(service.category));
      if (inUse) return current;
      return {
        ...current,
        services,
        portfolio: current.portfolio.map(moved),
        settings: { ...current.settings, serviceCategories: categories }
      };
    });
    if (inUse) {
      return NextResponse.json(
        {
          success: false,
          code: "category_in_use",
          error: "This category still has treatments",
          message: "This category still has treatments"
        },
        { status: 409 }
      );
    }
    return ok({
      success: true,
      categories: resolveServiceCategories(data.settings.serviceCategories),
      services: data.services
    });
  } catch (error) {
    return errorResponse(error);
  }
}
