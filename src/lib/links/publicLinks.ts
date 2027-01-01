/**
 * Links that go out to clients: the clinic on Google Maps and the booking
 * form. The Maps "search" URL opens the Google Maps app on phones that have
 * it and the website everywhere else.
 */

export const googleMapsUrl = (address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;

/** Dr. Edgar's own page in Google Maps (Sayat-Nova 33); dredgar.am/map leads here. */
export const CLINIC_MAPS_PLACE_URL = "https://www.google.com/maps?cid=3235531022020665215";

/**
 * Public address of the site (PUBLIC_SITE_URL, e.g. https://dredgar.am),
 * without a trailing slash; "" when it is not set.
 */
export const publicSiteUrl = () => {
  const value = (process.env.PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "");
  return /^https?:\/\/[^\s/]+/i.test(value) ? value : "";
};

/** Link straight to the booking page (/book), or "" when PUBLIC_SITE_URL is not set. */
export const bookingUrl = () => {
  const site = publicSiteUrl();
  return site ? `${site}/book` : "";
};
