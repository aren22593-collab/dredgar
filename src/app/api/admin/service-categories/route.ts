import { type NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { errorResponse, ok } from "@/lib/api/responses";
import { appRepository, CATEGORY_IN_USE } from "@/lib/repositories/appRepository";
import { resolveServiceCategories } from "@/lib/services/serviceCategories";
import { categoryMovesSchema, serviceCategoriesSchema } from "@/lib/validation/schemas";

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

/**
 * Saves the whole list: names, order, new ones, removed ones. `moves` says where
 * a removed category's treatments go; without it a category that still has
 * treatments cannot be removed.
 */
export async function PUT(request: NextRequest) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    const categories = serviceCategoriesSchema.parse(body?.categories);
    const moves = categoryMovesSchema.parse(body?.moves);
    const data = await appRepository.saveServiceCategories(categories, moves);
    return ok({
      success: true,
      categories: resolveServiceCategories(data.settings.serviceCategories),
      services: data.services
    });
  } catch (error) {
    if (error instanceof Error && error.message === CATEGORY_IN_USE) {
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
    return errorResponse(error);
  }
}
