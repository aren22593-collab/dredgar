import { appRepository } from "@/lib/repositories/appRepository";
import type { Client } from "@/types/domain";

/**
 * Connects a client to the clinic bot: the one-time code from their link
 * (t.me/<bot>?start=<code>) names the client, the chat is stored and Telegram
 * becomes their channel. A chat belongs to one client only.
 */
export async function linkTelegramChat(token: string, chatId: string): Promise<Client | null> {
  if (!token) {
    return null;
  }

  let linked: Client | null = null;
  await appRepository.updateData((data) => {
    const owner = data.clients.find((client) => client.telegramLinkToken === token);
    if (!owner) {
      return data;
    }

    const now = new Date().toISOString();
    return {
      ...data,
      clients: data.clients.map((client) => {
        if (client.id === owner.id) {
          linked = {
            ...client,
            telegramChatId: chatId,
            telegramLinkToken: undefined,
            preferredChannel: "telegram",
            updatedAt: now
          };
          return linked;
        }
        return client.telegramChatId === chatId
          ? { ...client, telegramChatId: undefined, updatedAt: now }
          : client;
      })
    };
  });

  return linked;
}
