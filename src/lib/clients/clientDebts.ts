import type { ClientProcedureRecord } from "@/types/domain";

/** What is left to pay: the price minus what was paid (never below zero). */
export const remainingDebt = (price: number, paid: number) => Math.max(0, price - paid);

/** Debts live in the visits; a client's debt is their sum. */
export const totalDebt = (records: Array<Pick<ClientProcedureRecord, "debt">>) =>
  records.reduce((sum, record) => sum + (record.debt ?? 0), 0);

/** Debt of every client who has one. */
export function debtsByClient(records: Array<Pick<ClientProcedureRecord, "clientId" | "debt">>): Record<string, number> {
  const debts: Record<string, number> = {};
  for (const { clientId, debt } of records) {
    if (debt) debts[clientId] = (debts[clientId] ?? 0) + debt;
  }
  return debts;
}
