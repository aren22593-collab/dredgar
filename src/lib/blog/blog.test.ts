import { describe, expect, it } from "vitest";
import { blogPostInputSchema } from "@/lib/validation/schemas";
import type { BlogPost } from "@/types/domain";
import { excerpt, publishedPosts, textIn } from "./blog";

const post = (id: string, patch: Partial<BlogPost> = {}): BlogPost => ({
  id,
  title: { hy: "", ru: `Пост ${id}`, en: "" },
  body: { hy: "", ru: "Текст", en: "" },
  published: true,
  date: "2026-11-01",
  createdAt: "2026-11-01T10:00:00.000Z",
  updatedAt: "2026-11-01T10:00:00.000Z",
  ...patch
});

describe("blog", () => {
  it("shows the visitor's language, else another filled one", () => {
    expect(textIn({ hy: "Բարև", ru: "Привет", en: "" }, "ru")).toBe("Привет");
    expect(textIn({ hy: "", ru: "Привет", en: "" }, "hy")).toBe("Привет");
    expect(textIn({ hy: "", ru: "", en: "Hi" }, "hy")).toBe("Hi");
  });

  it("lists only published posts, newest first", () => {
    const list = publishedPosts([
      post("a", { date: "2026-10-01" }),
      post("b", { date: "2026-11-20" }),
      post("c", { published: false, date: "2026-12-01" })
    ]);
    expect(list.map((item) => item.id)).toEqual(["b", "a"]);
    expect(publishedPosts(undefined)).toEqual([]);
  });

  it("cuts the excerpt on a whole word", () => {
    expect(excerpt("короткий текст")).toBe("короткий текст");
    const long = "слово ".repeat(60);
    const cut = excerpt(long, 50);
    expect(cut.endsWith("…")).toBe(true);
    expect(cut.length).toBeLessThanOrEqual(51);
  });

  it("needs a title in one language and accepts only uploaded photos", () => {
    const empty = { hy: "", ru: "", en: "" };
    const base = { body: empty, published: true, date: "2026-11-28" };
    expect(blogPostInputSchema.safeParse({ ...base, title: empty }).success).toBe(false);
    expect(blogPostInputSchema.safeParse({ ...base, title: { ...empty, en: "Hi" } }).success).toBe(true);
    expect(
      blogPostInputSchema.safeParse({ ...base, title: { ...empty, en: "Hi" }, imageUrl: "/media/portfolio/a1.webp" }).success
    ).toBe(true);
    expect(
      blogPostInputSchema.safeParse({ ...base, title: { ...empty, en: "Hi" }, imageUrl: "https://evil.example/x.png" }).success
    ).toBe(false);
  });
});
