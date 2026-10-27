import type { Client } from "@/types/domain";

/** Where a client came from: booked on the site, or added by the doctor (by hand, a booking he made, or import). */
export type ClientOrigin = "online" | "doctor";

export const clientOrigin = (client: Pick<Client, "source">): ClientOrigin =>
  client.source === "booking" ? "online" : "doctor";
