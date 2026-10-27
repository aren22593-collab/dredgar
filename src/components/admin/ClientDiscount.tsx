"use client";

import type { ClientStats } from "@/lib/clients/clientSegments";
import { useLanguage } from "@/lib/i18n/useLanguage";

/** "15% · VIP" - the discount the doctor should give, and where it comes from. */
export function useDiscountLabel() {
  const { t } = useLanguage();
  return (discount: ClientStats["discount"]) => {
    if (!discount) {
      return t.clients.noDiscount;
    }
    const source = {
      manual: t.clients.discountManual,
      vip: t.clients.discountVip,
      birthday: t.clients.discountBirthday
    }[discount.source];
    return `${discount.percent}% · ${source}`;
  };
}

export default function ClientDiscountBadge({
  discount,
  testId
}: {
  discount: ClientStats["discount"];
  testId?: string;
}) {
  const label = useDiscountLabel();
  if (!discount) {
    return null;
  }
  return (
    <span
      className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800"
      data-testid={testId}
    >
      −{label(discount)}
    </span>
  );
}
