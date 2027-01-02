import type { Metadata } from "next";
import { connection } from "next/server";
import { appRepository } from "@/lib/repositories/appRepository";
import { GOOGLE_SITE_VERIFICATION, doctorStructuredData, searchSnippet, siteUrl } from "@/lib/site/seo";
import "./globals.css";

/** The tab title and search description use the clinic's name from Settings. */
export async function generateMetadata(): Promise<Metadata> {
  // Read the settings on every request, not once at build time.
  await connection();
  let snippet = searchSnippet(undefined);
  try {
    snippet = searchSnippet(await appRepository.getData());
  } catch {
    // Keep the default texts.
  }
  return {
    metadataBase: new URL(siteUrl()),
    title: snippet.title,
    description: snippet.description,
    openGraph: {
      type: "website",
      siteName: "Dr. Edgar",
      locale: "hy_AM",
      title: snippet.title,
      description: snippet.description
    }
  };
}

export default async function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  let structuredData = doctorStructuredData(undefined);
  try {
    structuredData = doctorStructuredData(await appRepository.getData());
  } catch {
    // Keep the defaults.
  }
  return (
    <html lang="hy">
      <head>
        {/* Written here, not in the streamed metadata, so Google's ownership check always finds it. */}
        <meta name="google-site-verification" content={GOOGLE_SITE_VERIFICATION} />
      </head>
      <body>
        <script
          type="application/ld+json"
          // The doctor's details for Google (name, full name, address, Maps page, booking link).
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
        />
        {children}
      </body>
    </html>
  );
}
