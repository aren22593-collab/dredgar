import type { Booking } from "@/types/domain";

/**
 * Colours of calendar entries, the same idea in the app and in Google
 * Calendar: a booking by the category of its first treatment, the doctor's
 * own events (sleep, gym, meals...) by what they are.
 */

/** Treatment names of visits moved from the old program, which carry no category. */
const CATEGORY_BY_NAME: Array<[RegExp, string]> = [
  [/կորեկցիա/i, "correction"],
  [/բոտուլին|botox|lip flip|allergan|հիպերհիդր/i, "botox"],
  [/խորհրդատվ/i, "consultation"],
  [/լիֆտինգ|бланш|բլանչ/i, "contouring"],
  [/meso |մեզո|strong hair|ճարպայրիչ|պլազմո|whitening/i, "mesotherapy"],
  [/կոկտե?յ?լ|мона лиза|acne stop/i, "cocktails"],
  [/բիոստիմ|բիոր|jalupro|aqualight|eye patch|hyalual|plinest/i, "biorevitalization"],
  [/ellure|lanluma|linerase|karisma|nithya|collagen|collost|revacoll|radi|^rich\b|aesthefill/i, "collagen"],
  [/ultraformer/i, "ultraformer"],
  [/մաքրում|պիլինգ|խնամք|դիմակ|morph/i, "skincare"],
  [/volax|jalor intense/i, "fillers"],
  [/stylage|neauvia|rejeun|e\.p\.t\.q|richesse|belotero|juv|restylane|revanesse|art filler|sardenya|elasty|chaeum|k-1|շուրթ/i, "lips"]
];

export function bookingCategory(booking: Pick<Booking, "servicesSnapshot">): string {
  const service = booking.servicesSnapshot[0];
  if (!service) return "";
  return service.category || CATEGORY_BY_NAME.find(([pattern]) => pattern.test(service.name.hy))?.[1] || "";
}

const hash = (text: string) => [...text].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 0);

/** Google's event colours: 1 lavender, 2 sage, 3 grape, 4 flamingo, 5 banana, 6 tangerine, 7 peacock, 8 graphite, 9 blueberry, 10 basil, 11 tomato. */
const GOOGLE_COLOR_BY_CATEGORY: Record<string, string> = {
  consultation: "8",
  fillers: "4",
  lips: "11",
  botox: "7",
  biorevitalization: "3",
  collagen: "5",
  ultraformer: "6",
  mesotherapy: "10",
  skincare: "2",
  correction: "1",
  cocktails: "9",
  contouring: "6"
};

export function bookingGoogleColor(booking: Pick<Booking, "servicesSnapshot">): string {
  const category = bookingCategory(booking);
  return GOOGLE_COLOR_BY_CATEGORY[category] ?? ["1", "9", "4", "2"][hash(category) % 4];
}

type PersonalKind = { pattern: RegExp; googleColor: string; className: string };

const PERSONAL_KINDS: PersonalKind[] = [
  { pattern: /քուն|քնի|քնել|сон|спать|sleep/i, googleColor: "8", className: "border-slate-500 bg-slate-200/90 text-slate-800" },
  { pattern: /սնունդ|ճաշ|նախաճաշ|ընթրիք|обед|завтрак|ужин|lunch|meal/i, googleColor: "5", className: "border-yellow-400 bg-yellow-100/90 text-yellow-900" },
  { pattern: /gym|մարզ|спорт|трениров|primo/i, googleColor: "10", className: "border-emerald-500 bg-emerald-100/90 text-emerald-900" },
  { pattern: /հիվանդանոց|больниц|prp|clinic/i, googleColor: "11", className: "border-red-400 bg-red-100/90 text-red-900" },
  { pattern: /աշխատանք|работа|work/i, googleColor: "9", className: "border-indigo-500 bg-indigo-100/90 text-indigo-900" },
  { pattern: /ճանապարհ|վերադառ|дорога|travel/i, googleColor: "6", className: "border-orange-400 bg-orange-100/90 text-orange-900" },
  { pattern: /արթնանալ|հիգիենա|հանգիստ|отдых/i, googleColor: "2", className: "border-teal-400 bg-teal-100/90 text-teal-900" },
  { pattern: /instagram|նկարահան|blog|բլոգ/i, googleColor: "4", className: "border-pink-400 bg-pink-100/90 text-pink-900" }
];

const OTHER_KINDS: Array<Omit<PersonalKind, "pattern">> = [
  { googleColor: "1", className: "border-violet-400 bg-violet-100/90 text-violet-900" },
  { googleColor: "3", className: "border-fuchsia-500 bg-fuchsia-100/90 text-fuchsia-900" },
  { googleColor: "7", className: "border-sky-400 bg-sky-100/90 text-sky-900" }
];

/** The same name always gets the same colour. */
export function personalEventColor(summary: string): { googleColor: string; className: string } {
  return (
    PERSONAL_KINDS.find((kind) => kind.pattern.test(summary)) ??
    OTHER_KINDS[hash(summary.trim().toLocaleLowerCase()) % OTHER_KINDS.length]
  );
}
