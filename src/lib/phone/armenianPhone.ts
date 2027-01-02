export const PHONE_ERROR = "Խնդրում ենք մուտքագրել ճիշտ հեռախոսահամար";

const ARMENIA_COUNTRY_CODE = "374";

/**
 * E.164 allows up to 15 digits. We require a sane minimum so obviously broken
 * input is rejected, and disallow a leading 0 in the country code position.
 */
const isE164Digits = (digits: string) => /^[1-9]\d{7,14}$/.test(digits);

/**
 * Total digit counts (country code included) for countries whose numbers have
 * one fixed length. A number with one of these codes but another length is a
 * typo (Jan 2027: "+347020900" was taken as a Spanish number). Countries with
 * several lengths are not listed and keep the generic 8-15 check.
 */
const FIXED_LENGTHS: Array<[string, number]> = [
  ["374", 11], ["995", 12], ["994", 12], ["380", 12], ["375", 12], ["373", 11], ["996", 12], ["998", 12],
  ["992", 12], ["993", 11], ["971", 12], ["972", 12], ["966", 12], ["974", 11], ["963", 12], ["420", 12],
  ["371", 11], ["370", 11], ["351", 12], ["1", 11], ["7", 11], ["20", 12], ["30", 12], ["31", 11],
  ["33", 11], ["34", 11], ["41", 11], ["44", 12], ["48", 11], ["61", 11], ["86", 13], ["90", 12],
  ["91", 12], ["98", 12]
];

/**
 * Armenian national numbers: 8 digits. Mobile operators' codes, Ucom's 60 and
 * the fixed lines (area codes start with 1, 2 or 3).
 */
const ARMENIAN_PREFIXES = new Set(["33", "41", "43", "44", "47", "49", "55", "60", "77", "91", "93", "94", "95", "96", "97", "98", "99"]);
const isArmenianNational = (national: string) =>
  /^\d{8}$/.test(national) && (ARMENIAN_PREFIXES.has(national.slice(0, 2)) || /^[123]/.test(national));

const checkInternational = (digits: string): string | null => {
  if (!isE164Digits(digits)) {
    return null;
  }
  if (digits.startsWith(ARMENIA_COUNTRY_CODE)) {
    return isArmenianNational(digits.slice(3)) ? `+${digits}` : null;
  }
  const fixed = FIXED_LENGTHS.find(([code]) => digits.startsWith(code));
  if (fixed && digits.length !== fixed[1]) {
    return null;
  }
  return `+${digits}`;
};

/** The number as people read it: +374 98 123456, other countries +<digits>. */
export function formatPhoneForDisplay(normalized: string): string {
  const match = /^\+374(\d{2})(\d{6})$/.exec(normalized);
  return match ? `+374 ${match[1]} ${match[2]}` : normalized;
}

/**
 * Strict check for a number a person typed (booking form, doctor's forms):
 * without "+" only the local Armenian shapes are accepted (a foreign number
 * must be written with its "+"), Armenian numbers need 8 digits with a real
 * operator or area code, and countries with one fixed length are checked for
 * it. Jan 2027: a client's mistyped "347020900" had passed as a foreign number.
 */
export function normalizeEnteredPhone(phone: string): string | null {
  if (!phone) {
    return null;
  }

  const compact = phone.trim().replace(/[^\d+]/g, "");
  const plusCount = [...compact].filter((char) => char === "+").length;

  if (
    !compact ||
    plusCount > 1 ||
    (plusCount === 1 && !compact.startsWith("+"))
  ) {
    return null;
  }

  const digits = compact.replace(/\D/g, "");

  if (!digits) {
    return null;
  }

  // Explicit international: preserve the full number with its country code.
  if (compact.startsWith("+")) {
    return checkInternational(digits);
  }

  // International access code (00XX...) -> +XX...
  if (digits.startsWith("00")) {
    return checkInternational(digits.slice(2));
  }

  // Without "+" only the local Armenian shapes are accepted; a foreign number
  // must be written with its "+" (a typo must not pass as some other country).
  if (digits.startsWith(ARMENIA_COUNTRY_CODE) && digits.length === 11) {
    return checkInternational(digits);
  }

  if (digits.length === 9 && digits.startsWith("0")) {
    return checkInternational(`${ARMENIA_COUNTRY_CODE}${digits.slice(1)}`);
  }

  if (digits.length === 8) {
    return checkInternational(`${ARMENIA_COUNTRY_CODE}${digits}`);
  }

  return null;
}

/**
 * Normalize a phone number to international E.164 format (+<countrycode><number>).
 *
 * Rules (see project requirements):
 *  - A number entered with a leading "+" is treated as international and its
 *    country code is preserved (never stripped) — e.g. +7..., +1..., +374...
 *  - A "00" prefix is the international access code and becomes "+".
 *  - Local Armenian formats (091123456, 0XXXXXXXX, 8-digit, 374XXXXXXXX) default
 *    to +374 — we do NOT assume every number is Armenian, only these local
 *    shapes.
 *  - Any other digits-only value that already looks like it carries a country
 *    code is accepted as international with a prepended "+".
 *
 * This lenient form is for matching numbers already stored or sent by
 * gateways. Numbers people TYPE go through normalizeEnteredPhone (strict).
 *
 * Returns the normalized +E.164 string, or null when the input is invalid.
 */
export function normalizePhoneNumber(phone: string): string | null {
  if (!phone) {
    return null;
  }
  const compact = phone.trim().replace(/[^\d+]/g, "");
  const plusCount = [...compact].filter((char) => char === "+").length;
  if (!compact || plusCount > 1 || (plusCount === 1 && !compact.startsWith("+"))) {
    return null;
  }
  const digits = compact.replace(/\D/g, "");
  if (!digits) {
    return null;
  }
  if (compact.startsWith("+")) {
    return isE164Digits(digits) ? `+${digits}` : null;
  }
  if (digits.startsWith("00")) {
    const international = digits.slice(2);
    return isE164Digits(international) ? `+${international}` : null;
  }
  if (digits.startsWith(ARMENIA_COUNTRY_CODE) && digits.length === 11) {
    return `+${ARMENIA_COUNTRY_CODE}${digits.slice(3)}`;
  }
  if (digits.length === 9 && digits.startsWith("0")) {
    return `+${ARMENIA_COUNTRY_CODE}${digits.slice(1)}`;
  }
  if (digits.length === 8) {
    return `+${ARMENIA_COUNTRY_CODE}${digits}`;
  }
  return isE164Digits(digits) ? `+${digits}` : null;
}
