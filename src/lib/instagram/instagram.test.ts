// @vitest-environment node
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { captionLanguage, captionToTexts, isInstagramFileUrl } from "./instagramPost";

describe("caption of a post", () => {
  it("finds the language and ignores hashtags", () => {
    expect(captionLanguage("Շուրթերի կորեկցիա #lips #botox #filler")).toBe("hy");
    expect(captionLanguage("Коррекция губ, препарат Juvederm")).toBe("ru");
    expect(captionLanguage("Lip correction")).toBe("en");
  });

  it("the first line is the title, the rest the text, hashtag lines are left out", () => {
    const { title, body } = captionToTexts("Շուրթերի կորեկցիա ✨\n\nՄանրամասներ։\n#lips #botox", "2027-01-05");
    expect(title).toEqual({ hy: "Շուրթերի կորեկցիա ✨", ru: "", en: "" });
    expect(body.hy).toBe("Մանրամասներ։");
    expect(captionToTexts("#a #b", "2027-01-05").title.hy).toBe("Instagram, 05.01.2027");
    const long = captionToTexts(`Первое предложение тут. ${"слово ".repeat(60)}`, "2027-01-05");
    expect(long.title.ru).toBe("Первое предложение тут.");
    expect(long.body.ru.startsWith("Первое предложение тут. слово")).toBe(true);
  });

  it("files only come from Instagram's servers", () => {
    expect(isInstagramFileUrl("https://scontent-fra3-1.cdninstagram.com/v/a.jpg")).toBe(true);
    for (const bad of ["http://x.cdninstagram.com/a", "https://cdninstagram.com.evil.am/a", "https://127.0.0.1/a", undefined]) {
      expect(isInstagramFileUrl(bad)).toBe(false);
    }
  });
});

describe("Instagram -> blog drafts", () => {
  let dir = "";
  const uploads: string[] = [];
  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "edgar-ig-"));
    vi.stubEnv("STORAGE_DIR", dir);
    vi.resetModules();
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    await rm(dir, { recursive: true, force: true });
    for (const url of uploads.splice(0)) {
      await rm(path.join(process.cwd(), "public", "uploads", "portfolio", path.basename(url)), { force: true });
    }
  });

  it("brings only new posts, hidden, with their files; once; the key stays in its own file", async () => {
    const image = await sharp({ create: { width: 40, height: 40, channels: 3, background: "red" } }).jpeg().toBuffer();
    const video = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(40)]);
    const cdn = "https://x.cdninstagram.com/";
    const posts = [
      { id: "3", media_type: "CAROUSEL_ALBUM", caption: "Альбом", timestamp: "2027-01-05T10:00:00+0000", permalink: "https://www.instagram.com/p/3/",
        children: { data: [{ id: "3a", media_type: "IMAGE", media_url: `${cdn}a.jpg` }, { id: "3b", media_type: "IMAGE", media_url: `${cdn}b.jpg` }] } },
      { id: "2", media_type: "VIDEO", caption: "Reel", timestamp: "2027-01-04T10:00:00+0000", media_url: `${cdn}v.mp4`, thumbnail_url: `${cdn}t.jpg` },
      { id: "1", media_type: "IMAGE", caption: "Старый пост", timestamp: "2026-12-01T10:00:00+0000", media_url: `${cdn}o.jpg` }
    ];
    const key = "IGAAsecretsecretsecretsecret";
    let rejected = false;
    vi.stubGlobal("fetch", vi.fn(async (input: string) => {
      if (rejected) return Response.json({ error: { code: 190 } }, { status: 400 });
      if (input.startsWith(`${cdn}v`)) return new Response(new Uint8Array(video));
      if (input.startsWith(cdn)) return new Response(new Uint8Array(image));
      if (input.includes("/me/media")) return Response.json({ data: posts });
      return Response.json({ username: "dr.edgar__" });
    }));

    const { connectInstagram, syncInstagram } = await import("./instagramSync");
    const { appRepository } = await import("@/lib/repositories/appRepository");
    expect((await syncInstagram()).status).toBe("not_connected");
    await connectInstagram(key, new Date("2027-01-02T00:00:00Z"));

    expect((await syncInstagram()).added).toBe(2);
    let blog = (await appRepository.getData()).blogPosts!;
    for (const post of blog) uploads.push(post.imageUrl ?? "", ...(post.media ?? []).map((item) => item.src));
    expect(blog.map((post) => [post.instagramId, post.published, post.date])).toEqual([["2", false, "2027-01-04"], ["3", false, "2027-01-05"]]);
    expect(blog[0].media?.map((item) => item.kind)).toEqual(["video"]);
    expect(blog[1].imageUrl).toMatch(/^\/media\/portfolio\/.+\.webp$/);
    expect(blog[1].media?.map((item) => item.kind)).toEqual(["image"]);
    expect(blog[1].title.ru).toBe("Альбом");

    // A deleted draft does not come back; old posts only when asked for.
    await appRepository.updateData((data) => ({ ...data, blogPosts: [] }));
    expect((await syncInstagram()).added).toBe(0);
    expect((await syncInstagram({ latest: 10 })).added).toBe(1);
    blog = (await appRepository.getData()).blogPosts!;
    uploads.push(blog[0].imageUrl ?? "");
    expect(blog.map((post) => post.instagramId)).toEqual(["1"]);

    expect(await readFile(path.join(dir, "app-data.json"), "utf8")).not.toContain(key);
    rejected = true;
    await expect(syncInstagram()).rejects.toThrow("Instagram key rejected");
    expect(await readFile(path.join(dir, "instagram.json"), "utf8")).toContain("Instagram key rejected");
  });
});
