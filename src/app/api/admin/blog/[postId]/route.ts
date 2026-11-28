import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { errorResponse, ok } from "@/lib/api/responses";
import { appRepository } from "@/lib/repositories/appRepository";
import { blogPostInputSchema } from "@/lib/validation/schemas";
import type { BlogPost } from "@/types/domain";

type RouteContext = { params: Promise<{ postId: string }> };

const notFound = () =>
  NextResponse.json({ success: false, code: "not_found", message: "Post not found" }, { status: 404 });

/** Edit a post (texts, photo, date, published). */
export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    await requireAdmin(request);
    const { postId } = await context.params;
    const input = blogPostInputSchema.parse(await request.json());
    let updated: BlogPost | undefined;
    await appRepository.updateData((data) => ({
      ...data,
      blogPosts: (data.blogPosts ?? []).map((post) => {
        if (post.id !== postId) return post;
        updated = {
          ...post,
          title: input.title,
          body: input.body,
          imageUrl: input.imageUrl || undefined,
          media: input.media ?? [],
          published: input.published,
          date: input.date,
          updatedAt: new Date().toISOString()
        };
        return updated;
      })
    }));
    return updated ? ok({ success: true, post: updated }) : notFound();
  } catch (error) {
    return errorResponse(error);
  }
}

/** Remove a post. */
export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    await requireAdmin(request);
    const { postId } = await context.params;
    let found = false;
    await appRepository.updateData((data) => ({
      ...data,
      blogPosts: (data.blogPosts ?? []).filter((post) => {
        if (post.id === postId) found = true;
        return post.id !== postId;
      })
    }));
    return found ? ok({ success: true }) : notFound();
  } catch (error) {
    return errorResponse(error);
  }
}
