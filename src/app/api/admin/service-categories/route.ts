import { type NextRequest, NextResponse } from "next/server";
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

/** Saves the whole list: names, order, new ones. A category still used by a treatment cannot be removed. */
export async function PUT(request: NextRequest) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    const categories = serviceCategoriesSchema.parse(body?.categories);
    const services = await appRepository.listServices(true);
    const kept = new Set(categories.map((category) => category.id));
    const stillUsed = services.find((service) => !kept.has(service.category));
    if (stillUsed) {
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
    const data = await appRepository.updateSettings({ serviceCategories: categories });
    return ok({ success: true, categories: resolveServiceCategories(data.settings.serviceCategories) });
  } catch (error) {
    return errorResponse(error);
  }
}
