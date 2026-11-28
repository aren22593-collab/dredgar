import { describe, expect, it } from "vitest";
import { hasVideoSignature, safeBlogVideoName } from "./blogVideoStorage";
import { youtubeId } from "./blog";

describe("blog videos", () => {
  it("recognizes MP4/MOV and WebM by their first bytes", () => {
    const mp4 = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
    const webm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0]);
    expect(hasVideoSignature(mp4, "video/mp4")).toBe(true);
    expect(hasVideoSignature(mp4, "video/quicktime")).toBe(true);
    expect(hasVideoSignature(webm, "video/webm")).toBe(true);
    expect(hasVideoSignature(new TextEncoder().encode("<html>hello</html>"), "video/mp4")).toBe(false);
  });

  it("serves only names it created", () => {
    expect(safeBlogVideoName.test("0f8c2a1e-1111-4abc-9def-123456789abc.mp4")).toBe(true);
    expect(safeBlogVideoName.test("../storage/app-data.json")).toBe(false);
    expect(safeBlogVideoName.test("a.mp4.part")).toBe(false);
  });

  it("reads the YouTube id from any usual link", () => {
    for (const link of [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://youtu.be/dQw4w9WgXcQ?si=abc",
      "youtube.com/shorts/dQw4w9WgXcQ",
      "https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=10",
      "https://www.youtube.com/embed/dQw4w9WgXcQ",
      "dQw4w9WgXcQ"
    ]) {
      expect(youtubeId(link)).toBe("dQw4w9WgXcQ");
    }
    expect(youtubeId("https://vimeo.com/123")).toBeNull();
    expect(youtubeId("https://www.youtube.com/watch?v=short")).toBeNull();
  });
});
