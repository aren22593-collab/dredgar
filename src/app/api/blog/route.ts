import { errorResponse, ok } from "@/lib/api/responses";
import { publishedPosts } from "@/lib/blog/blog";
import { appRepository } from "@/lib/repositories/appRepository";

export const dynamic = "force-dynamic";

/** The doctor's published blog posts, newest first (drafts never leave the admin). */
export async function GET() {
  try {
    const data = await appRepository.getData();
    const posts = publishedPosts(data.blogPosts).map(({ id, title, body, imageUrl, media, date }) => ({
      id,
      title,
      body,
      imageUrl,
      media: media ?? [],
      date
    }));
    return ok({ posts });
  } catch (error) {
    return errorResponse(error);
  }
}
