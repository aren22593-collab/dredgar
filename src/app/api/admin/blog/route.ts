import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { errorResponse, ok } from "@/lib/api/responses";
import { appRepository } from "@/lib/repositories/appRepository";
import { blogPostInputSchema } from "@/lib/validation/schemas";
import type { BlogPost } from "@/types/domain";

/** All posts (drafts included), newest first. */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const data = await appRepository.getData();
    const posts = [...(data.blogPosts ?? [])].sort((a, b) =>
      `${b.date} ${b.createdAt}`.localeCompare(`${a.date} ${a.createdAt}`)
    );
    return ok({ posts });
  } catch (error) {
    return errorResponse(error);
  }
}

/** A new post. */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    const input = blogPostInputSchema.parse(await request.json());
    const now = new Date().toISOString();
    const post: BlogPost = {
      id: `post_${randomUUID()}`,
      title: input.title,
      body: input.body,
      imageUrl: input.imageUrl || undefined,
      media: input.media ?? [],
      published: input.published,
      date: input.date,
      createdAt: now,
      updatedAt: now
    };
    await appRepository.updateData((data) => ({ ...data, blogPosts: [...(data.blogPosts ?? []), post] }));
    return ok({ success: true, post });
  } catch (error) {
    return errorResponse(error);
  }
}
