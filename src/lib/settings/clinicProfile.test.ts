import { writeFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDefaultAppData, defaultClinicProfile, defaultSettings } from "@/lib/data/defaultData";
import { fillPolicyText, privacyPolicy } from "@/data/privacyPolicy";
import { clinicInLanguage, resolveClinicProfile } from "./clinicProfile";
import { instagramHandleFromUrl } from "./clinicHandle";
import type { Client } from "@/types/domain";

describe("clinic profile", () => {
  it("fills missing languages from the first filled one and keeps the old address", () => {
    const profile = resolveClinicProfile({
      address: "Yerevan, Abovyan 1",
      clinic: { name: { hy: "", ru: "Клиника Анны", en: "" } }
    });
    expect(profile.name).toEqual({ hy: "Клиника Анны", ru: "Клиника Анны", en: "Клиника Анны" });
    expect(profile.address.ru).toBe("Yerevan, Abovyan 1");
    expect(profile.doctorName).toEqual(defaultClinicProfile.doctorName);
  });

  it("gives the Instagram handle and the texts of one language", () => {
    expect(instagramHandleFromUrl("https://www.instagram.com/anna.clinic/")).toBe("@anna.clinic");
    expect(instagramHandleFromUrl("https://facebook.com/x")).toBe("");
    const clinic = clinicInLanguage(
      { ...defaultSettings, clinic: { ...defaultClinicProfile, name: { hy: "Ա", ru: "Б", en: "C" } } },
      "ru"
    );
    expect(clinic.name).toBe("Б");
    expect(clinic.phone).toBe(defaultSettings.phone);
  });

  it("puts the clinic into the privacy policy", () => {
    const text = fillPolicyText(privacyPolicy.ru, { name: "Клиника Анны", address: "Абовяна 1", phone: "+37410000000" });
    const all = text.sections.flatMap((section) => section.paragraphs).join(" ");
    expect(all).toContain("Клиника Анны");
    expect(all).toContain("Абовяна 1");
    expect(all).not.toContain("{{clinic");
  });
});

describe("messages use the clinic name from the settings", () => {
  beforeAll(() => {
    const client: Client = {
      id: "c1",
      fullName: "Anna P",
      firstName: "Anna",
      phone: "+37491555000",
      normalizedPhone: "+37491555000",
      status: "active",
      isVip: false,
      isBlacklisted: false,
      language: "ru",
      preferredChannel: "sms",
      marketingConsent: true,
      createdAt: "2025-01-01T00:00:00.000Z",
      updatedAt: "2025-01-01T00:00:00.000Z"
    };
    const data = {
      ...createDefaultAppData(),
      clients: [client],
      settings: {
        ...defaultSettings,
        clinic: { ...defaultClinicProfile, name: { hy: "Աննա", ru: "Клиника Анны", en: "Anna Clinic" } }
      }
    };
    writeFileSync(path.join(process.env.STORAGE_DIR!, "app-data.json"), JSON.stringify(data));
    vi.spyOn(console, "info").mockImplementation(() => undefined);
  });

  afterAll(() => vi.restoreAllMocks());

  it("renders {{clinicName}} in the client's language", async () => {
    const { sendClientMessage } = await import("@/lib/sms/smsService");
    const { appRepository } = await import("@/lib/repositories/appRepository");
    const client = (await appRepository.getData()).clients[0];
    const result = await sendClientMessage({
      type: "loyalty",
      client,
      variables: { customMessage: "-10%" },
      ignoreQuietHours: true
    });
    expect(result.item?.message).toContain("Клиника Анны");
    expect(result.item?.message).not.toContain("Edgar");
  });
});
