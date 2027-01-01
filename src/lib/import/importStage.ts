import { randomBytes, timingSafeEqual } from "node:crypto";

/**
 * TEMPORARY, for the move from Bumpix. The doctor's Bumpix page cannot write
 * to the admin directly (another site), so the admin opens a one-time ticket,
 * the data is sent with it once, and only the admin can read it back. Nothing
 * is written to the database here; everything is in memory and expires.
 */
const LIFETIME_MS = 10 * 60 * 1000;
export const MAX_STAGE_BYTES = 8 * 1024 * 1024;

type Stage = { ticket: string; expiresAt: number; payload?: string };
type StageGlobal = typeof globalThis & { __edgarImportStage?: Stage };
const holder = globalThis as StageGlobal;

const current = (now: number) => {
  if (holder.__edgarImportStage && holder.__edgarImportStage.expiresAt <= now) {
    holder.__edgarImportStage = undefined;
  }
  return holder.__edgarImportStage;
};

/** A new ticket; an earlier one (and its data) stops working. */
export function openStage(now = Date.now()): string {
  const ticket = randomBytes(32).toString("hex");
  holder.__edgarImportStage = { ticket, expiresAt: now + LIFETIME_MS };
  return ticket;
}

/** Takes the data once, with the right ticket. */
export function putStage(ticket: unknown, payload: string, now = Date.now()): boolean {
  const stage = current(now);
  if (!stage || stage.payload !== undefined || typeof ticket !== "string") return false;
  const given = Buffer.from(ticket);
  const expected = Buffer.from(stage.ticket);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
  stage.payload = payload;
  return true;
}

/** The data, once: reading it clears it. */
export function takeStage(now = Date.now()): string | null {
  const payload = current(now)?.payload ?? null;
  if (payload !== null) holder.__edgarImportStage = undefined;
  return payload;
}
