import type { Metadata } from "next";
import { connection } from "next/server";
import { appRepository } from "@/lib/repositories/appRepository";
import { clinicInLanguage } from "@/lib/settings/clinicProfile";
import "./globals.css";

const bookingLine = "Առցանց գրանցում / Онлайн-запись / Online booking.";

/** The tab title and search description use the clinic's name from Settings. */
export async function generateMetadata(): Promise<Metadata> {
  // Read the settings on every request, not once at build time.
  await connection();
  try {
    const data = await appRepository.getData();
    const clinic = clinicInLanguage(data.settings, "hy");
    return {
      title: clinic.name,
      description: `${clinic.name} — ${clinic.specialization}։ ${bookingLine}`
    };
  } catch {
    return { title: "Online booking", description: bookingLine };
  }
}

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="hy">
      <body>{children}</body>
    </html>
  );
}
