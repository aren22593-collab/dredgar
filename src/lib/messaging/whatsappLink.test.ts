import { describe, expect, it } from "vitest";
import { whatsappLink, whatsappPhoneDigits, whatsappTemplateText } from "./whatsappLink";

describe("manual WhatsApp link", () => {
  it("normalizes the phone for wa.me: no +, spaces or leading 0", () => {
    expect(whatsappPhoneDigits("091 23 45 67")).toBe("37491234567");
    expect(whatsappPhoneDigits("+374 91 234567")).toBe("37491234567");
    expect(whatsappPhoneDigits("374-91-23-45-67")).toBe("37491234567");
    expect(whatsappPhoneDigits("(055) 777-888")).toBe("37455777888");
    expect(whatsappPhoneDigits("+7 916 123 45 67")).toBe("79161234567");
    expect(whatsappPhoneDigits("12")).toBeNull();
    expect(whatsappPhoneDigits("")).toBeNull();
  });

  it("builds https://wa.me/<digits>?text=<encoded text>", () => {
    expect(whatsappLink("091234567", "Բարև Ձեզ։ 14:00 & ok")).toBe(
      `https://wa.me/37491234567?text=${encodeURIComponent("Բարև Ձեզ։ 14:00 & ok")}`
    );
    expect(whatsappLink("091234567", "  ")).toBe("https://wa.me/37491234567");
    expect(whatsappLink("abc", "hi")).toBeNull();
  });

  it("writes the templates in the client's language", () => {
    const input = { name: "Աննա", date: "28.11.2026", time: "14:00" };
    expect(whatsappTemplateText("reminder", "hy", input)).toBe(
      "Բարև Ձեզ, Աննա։ Հիշեցնում եմ, որ 28.11.2026, ժամը 14:00-ին Դուք գրանցված եք ընդունելության։ Խնդրում եմ հաստատել, որ կգաք։"
    );
    expect(whatsappTemplateText("reminder", "ru", { ...input, name: "Анна" })).toContain("28.11.2026 в 14:00");
    expect(whatsappTemplateText("birthday", "en", { name: "Anna" })).toMatch(/^Hello, Anna! Happy birthday!/);
    expect(whatsappTemplateText("free", "hy", input)).toBe("");
    // No visit: the reminder is only the greeting.
    expect(whatsappTemplateText("reminder", "ru", { name: "Анна" })).toBe("Здравствуйте, Анна!");
  });
});
