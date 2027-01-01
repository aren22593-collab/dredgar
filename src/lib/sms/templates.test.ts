import { describe, expect, it } from "vitest";
import { formatRescheduleOptions } from "@/lib/bookings/messages";
import { isDispatchAllowed } from "@/lib/sms/smsService";
import {
  AVAILABLE_TEMPLATE_VARIABLES,
  createDefaultSmsTemplates,
  renderTemplateBody,
  TEMPLATE_TYPES
} from "@/lib/sms/templates";
import { createDefaultAppData } from "@/lib/data/defaultData";

describe("renderTemplateBody", () => {
  it("fills variables, with or without spaces inside the braces", () => {
    expect(renderTemplateBody("Բարև {{clientName}}, {{ date }} ժամը {{time}}", {
      clientName: "Անի",
      date: "2026-10-01",
      time: "10:30"
    })).toBe("Բարև Անի, 2026-10-01 ժամը 10:30");
  });

  it("drops missing and unknown variables without leaving double spaces", () => {
    expect(renderTemplateBody("Զեղչ {{discount}} Ձեզ {{unknown}} համար", {})).toBe("Զեղչ Ձեզ համար");
    expect(renderTemplateBody("  {{customMessage}}  \nՇնորհակալություն ", {})).toBe("\nՇնորհակալություն".trim());
  });

  it("every default template only uses known variables and renders fully", () => {
    const known = new Set<string>(AVAILABLE_TEMPLATE_VARIABLES);
    const templates = createDefaultSmsTemplates();
    // Every message type has a text in Armenian, Russian and English.
    expect(templates).toHaveLength(TEMPLATE_TYPES.length * 3);
    for (const type of TEMPLATE_TYPES) {
      expect(templates.filter((template) => template.type === type).map((template) => template.language).sort()).toEqual(
        ["en", "hy", "ru"]
      );
    }
    for (const template of templates) {
      const used = [...template.body.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((match) => match[1]);
      used.forEach((name) => expect(known.has(name)).toBe(true));
      const rendered = renderTemplateBody(template.body, {
        clientName: "Անի Սարգսյան",
        date: "2026-10-01",
        time: "10:30",
        services: "Մեզոթերապիա",
        doctorName: "Dr. Edgar",
        clinicName: "Dr. Edgar",
        discount: "10%",
        customMessage: "Սպասում ենք Ձեզ։"
      });
      expect(rendered).not.toMatch(/\{\{|\}\}/);
    }
  });
});

describe("formatRescheduleOptions", () => {
  it("lists the offered slots in order", () => {
    const text = formatRescheduleOptions([
      { date: "2026-10-01", startTime: "10:00", endTime: "11:00" },
      { date: "2026-10-02", startTime: "15:30", endTime: "16:30" }
    ]);
    expect(text.split("\n")).toEqual(["1. 01.10.2026 10:00-11:00", "2. 02.10.2026 15:30-16:30"]);
  });
});

describe("isDispatchAllowed (safety gate)", () => {
  const settings = createDefaultAppData().settings;

  it("log-only providers are always safe: mock SMS and demo WhatsApp/Telegram", () => {
    for (const channel of ["sms", "whatsapp", "telegram"] as const) {
      expect(isDispatchAllowed({ ...settings, smsAutoSendEnabled: false }, channel)).toBe(true);
    }
  });
});

describe("smsParts", () => {
  it("counts Latin text by 160/153 and Armenian or Russian by 70/67", async () => {
    const { smsParts } = await import("@/lib/sms/templates");
    expect(smsParts("a".repeat(160))).toEqual({ characters: 160, parts: 1, unicode: false });
    expect(smsParts("a".repeat(161)).parts).toBe(2);
    expect(smsParts("я".repeat(70))).toEqual({ characters: 70, parts: 1, unicode: true });
    expect(smsParts("Ա".repeat(71)).parts).toBe(2);
    expect(smsParts("Ա".repeat(135)).parts).toBe(3);
    expect(smsParts("").parts).toBe(0);
  });
});

describe("reminder text upgrade (Jan 2027)", () => {
  it("replaces a stored reminder once and keeps the doctor's later edits", async () => {
    const { withMissingDefaultTemplates, createDefaultSmsTemplates } = await import("./templates");
    const old = createDefaultSmsTemplates().map((template) =>
      template.type === "booking_reminder"
        ? { ...template, body: "Old text {{date}}", revision: undefined }
        : template
    );
    const upgraded = withMissingDefaultTemplates(old);
    const hy = upgraded.find((t) => t.id === "tmpl_booking_reminder")!;
    expect(hy.body).toContain("https://dredgar.am/map");
    expect(hy.revision).toBe(3);

    const edited = upgraded.map((t) => (t.id === hy.id ? { ...t, body: "Doctor's own" } : t));
    expect(withMissingDefaultTemplates(edited).find((t) => t.id === hy.id)!.body).toBe("Doctor's own");
    expect(upgraded.find((t) => t.id === "tmpl_booking_reminder_ru")!.body).toContain("https://dredgar.am/map");
    expect(upgraded.find((t) => t.id === "tmpl_booking_reminder_en")!.body).toContain("https://dredgar.am/map");
  });

  it("the confirmation has Dr. Edgar's text in three languages", async () => {
    const { withMissingDefaultTemplates, createDefaultSmsTemplates, renderMessage, formatMessagePrice } = await import("./templates");
    const stored = createDefaultSmsTemplates().map((template) =>
      template.type === "booking_confirmation" ? { ...template, body: "Old text", revision: undefined } : template
    );
    const templates = withMissingDefaultTemplates(stored);
    const render = (language: "hy" | "ru" | "en", amount = 60000) =>
      renderMessage(templates, {
        type: "booking_confirmation",
        language,
        channel: "sms",
        variables: { clientName: "Anna", date: "05.01.2027", time: "14:00", services: "Botox", price: formatMessagePrice(amount, language) }
      });
    expect(render("hy")).toMatch(/^Հարգելի Anna! Ձեր այցը Dr\. Edgar-ի մոտ ամրագրված է՝ 05\.01\.2027-ի, ժամը 14:00-ին։ Ծառայություններ՝ Botox։ Արժեքը՝ 60 000 դրամ։\n/);
    expect(render("hy")).toMatch(/\nՀասցեն՝ https:\/\/dredgar\.am\/map\nՀարգանքներով՝ Dr\. Edgar$/);
    expect(render("ru")).toMatch(/05\.01\.2027 в 14:00\. Услуги: Botox\. Стоимость: 60 000 драм\.\nАдрес: https:\/\/dredgar\.am\/map\n/);
    expect(render("en")).toMatch(/05\.01\.2027 at 14:00\. Services: Botox\. Price: 60,000 AMD\.\nAddress: https:\/\/dredgar\.am\/map\n/);
    // No price: the sentence is left out, never "0 AMD".
    expect(render("hy", 0)).toContain("Botox։\nՀասցեն՝");
    expect(formatMessagePrice(1250000, "ru")).toBe("Стоимость: 1 250 000 драм.");
  });
});

describe("no SMS reply hint (Jan 2027)", () => {
  it("drops the stored reply-hint template and {{replyHint}} from stored texts", async () => {
    const { withMissingDefaultTemplates, createDefaultSmsTemplates } = await import("./templates");
    const stored = [
      ...createDefaultSmsTemplates().map((template) =>
        template.id === "tmpl_booking_reminder_en"
          ? { ...template, body: "Own text {{time}}.\n{{replyHint}}" }
          : template
      ),
      {
        id: "tmpl_attendance_reply_hint",
        type: "attendance_reply_hint" as const,
        name: "Reply hint",
        language: "hy" as const,
        body: "Պատասխանեք 1՝ կգամ, 2՝ չեմ գա։",
        enabled: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z"
      }
    ];
    const result = withMissingDefaultTemplates(stored);
    expect(result.some((t) => t.type === "attendance_reply_hint")).toBe(false);
    expect(result.find((t) => t.id === "tmpl_booking_reminder_en")!.body).toBe("Own text {{time}}.");
    expect(result.every((t) => !t.body.includes("replyHint"))).toBe(true);
  });
});

describe("no reason request (Jan 2027)", () => {
  it("drops stored thanks-for-the-reason texts and updates the cancel reply once", async () => {
    const { withMissingDefaultTemplates, createDefaultSmsTemplates } = await import("./templates");
    const old = [
      ...createDefaultSmsTemplates().map((template) =>
        template.type === "attendance_ask_reason"
          ? { ...template, body: "Cancelled. Please write the reason.", revision: undefined }
          : template
      ),
      {
        id: "tmpl_attendance_reason_thanks",
        type: "attendance_reason_thanks" as const,
        name: "Thanks",
        language: "hy" as const,
        body: "Շնորհակալություն, փոխանցեցինք բժշկին։",
        enabled: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z"
      }
    ];
    const result = withMissingDefaultTemplates(old);
    expect(result.some((t) => t.type === "attendance_reason_thanks")).toBe(false);
    const hy = result.find((t) => t.id === "tmpl_attendance_ask_reason")!;
    expect(hy.body).toBe("Ձեր գրանցումը {{date}}, ժամը {{time}}-ին չեղարկվեց։ Նոր ժամի կարող եք գրանցվել ցանկացած պահի։");
  });
});

describe("cancellation text (Jan 2027)", () => {
  it("is Dr. Edgar's text in three languages and replaces the stored one once", async () => {
    const { withMissingDefaultTemplates, createDefaultSmsTemplates, renderMessage } = await import("./templates");
    const old = createDefaultSmsTemplates().map((template) =>
      template.type === "booking_cancelled" ? { ...template, body: "Old {{date}}", revision: undefined } : template
    );
    const templates = withMissingDefaultTemplates(old);
    const variables = { clientName: "Անի", date: "20.10.2026", clinicName: "X" };
    expect(renderMessage(templates, { type: "booking_cancelled", language: "hy", variables })).toBe(
      "Բարև Ձեզ։ Հարգելի Անի։ Ձեր այցը Dr. Edgar-ի մոտ՝ 20.10.2026 օրվա համար չեղարկվել է։ Խնդրում ենք կապ հաստատել մեզ հետ՝ նոր հարմար ժամ ընտրելու համար։"
    );
    expect(renderMessage(templates, { type: "booking_cancelled", language: "ru", variables })).toContain("Ваш визит к Dr. Edgar на 20.10.2026 отменён.");
    expect(renderMessage(templates, { type: "booking_cancelled", language: "en", variables })).toContain("Your visit to Dr. Edgar on 20.10.2026 has been cancelled.");
    const edited = templates.map((t) => (t.id === "tmpl_booking_cancelled" ? { ...t, body: "Own" } : t));
    expect(withMissingDefaultTemplates(edited).find((t) => t.id === "tmpl_booking_cancelled")!.body).toBe("Own");
  });
});
