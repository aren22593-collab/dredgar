/** "@dr.clinic" from "https://www.instagram.com/dr.clinic/"; empty when it is not an Instagram link. */
export const instagramHandleFromUrl = (url: string | undefined) => {
  const match = /instagram\.com\/([A-Za-z0-9._]+)/i.exec(url ?? "");
  return match ? `@${match[1]}` : "";
};
