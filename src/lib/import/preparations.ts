import type { ClientProcedureRecord } from "@/types/domain";

/**
 * The preparation named in the old program's treatment name, e.g.
 * "STYLAGE (France) 0,5 ml" -> Stylage, 0.5 ml. Only names that really say
 * which preparation was used; cleanings, peels, "correction" etc. give null.
 */
const PREPARATIONS: Array<[RegExp, string]> = [
  [/allergan/i, "Botox (Allergan)"],
  [/\(botox\)/i, "Botox"],
  [/sardenya/i, "Sardenya"],
  [/youthfill/i, "Youthfill"],
  [/stylage/i, "Stylage"],
  [/neauvia.*hydro|hydro deluxe/i, "Neauvia Hydro Deluxe"],
  [/neauvia/i, "Neauvia"],
  [/rejeunesse/i, "Rejeunesse"],
  [/e\.p\.t\.q/i, "E.P.T.Q"],
  [/richesse/i, "Richesse"],
  [/belotero/i, "Belotero"],
  [/juv[eé]derm ultra 3/i, "Juvéderm Ultra 3"],
  [/juv[eé]derm ultra 4/i, "Juvéderm Ultra 4"],
  [/juv[eé]derm volax/i, "Juvéderm Volax"],
  [/juv[eé]derm/i, "Juvéderm"],
  [/restylane/i, "Restylane Kysse"],
  [/revanesse/i, "Revanesse Kiss"],
  [/art filler/i, "Art Filler Lips"],
  [/elasty/i, "Elasty"],
  [/chaeum/i, "Chaeum Premium"],
  [/neuramis/i, "Neuramis"],
  [/revolax/i, "Revolax"],
  [/revofil/i, "Revofil"],
  [/hamax/i, "Hamax"],
  [/jalor intense/i, "Jalor Intense"],
  [/jalor revi?y?form/i, "Jalor Reviform"],
  [/hyalual/i, "Hyalual"],
  [/plinest/i, "Plinest"],
  [/novakutan/i, "Novakutan"],
  [/kiara/i, "Kiara Reju"],
  [/revi eye/i, "Revi Eye"],
  [/jalupro/i, "Jalupro"],
  [/aqualight/i, "Mesoten Aqualight"],
  [/aquashine/i, "Aquashine"],
  [/vitjal/i, "VitJal"],
  [/mezoheal/i, "Mezoheal+"],
  [/linerase/i, "Linerase"],
  [/nithya/i, "Nithya"],
  [/ellure/i, "Ellure PLLA + CMC"],
  [/lanluma/i, "Lanluma"],
  [/karisma/i, "Karisma"],
  [/aesthefill/i, "AestheFill"],
  [/radias|radiesse/i, "Radiesse"],
  [/microcollost/i, "MicroCollost light"],
  [/revacoll/i, "Revacoll"],
  [/^rich\b/i, "Rich"],
  [/collagen coctel/i, "Collagen cocktail"],
  [/meso eye/i, "Meso Eye C71"],
  [/meso sculpt/i, "Meso Sculpt C71"],
  [/meso xanthin/i, "Meso Xanthin P199"],
  [/meso warton/i, "Meso Warton P199"],
  [/^k-1/i, "K-1"],
  [/coco/i, "Coco"],
  [/strong hair/i, "Strong hair"],
  [/acne stop/i, "Acne Stop"],
  [/мона лиза/i, "Мона Лиза"],
  [/молодости lux/i, "Эликсир молодости Lux"],
  [/молодости premium/i, "Эликсир молодости Premium"],
  [/молодости restart/i, "Эликсир молодости Restart"],
  [/biorepeel/i, "BioRePeel"]
];

export function preparationFromServiceName(
  name: string
): Pick<ClientProcedureRecord, "preparationName" | "amount" | "unit"> | null {
  const preparationName = PREPARATIONS.find(([pattern]) => pattern.test(name))?.[1];
  if (!preparationName) return null;
  // One volume in the name is the volume used; two ("1 ml ... 0.5 ml - 30,000") do not tell which.
  const volumes = [...name.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:ml|մլ|мл)/gi)].map((match) => match[1].replace(",", "."));
  return new Set(volumes).size === 1 ? { preparationName, amount: volumes[0], unit: "ml" } : { preparationName };
}
