import { setTimeout as sleep } from "node:timers/promises";
import { handleTelegramCallback } from "../../api/telegram/webhook.js";
import { telegramRequest } from "./telegramBot.js";

// A local development server has no public HTTPS callback URL. Use one
// consumer for this dedicated bot and leave any registered webhook alone.
export async function listenForDeliveryButtons() {
  let offset;
  let started = false;
  let listening = false;
  while (true) {
    try {
      if (!started) {
        const info = await telegramRequest("getWebhookInfo", {});
        if (info.url) {
          console.info("Telegram webhook active. Local polling disabled.");
          return;
        }
        started = true;
      }
      const updates = await telegramRequest("getUpdates", {
        offset, timeout: listening ? 25 : 0, allowed_updates: ["callback_query"],
      }, 35_000);
      if (!listening) {
        console.info("Telegram delivery listener connected.");
        listening = true;
      }
      for (const update of updates) {
        const callback = update.callback_query;
        if (callback?.data?.startsWith("deliver:")) {
          await handleTelegramCallback(callback);
        }
        offset = update.update_id + 1;
      }
    } catch (error) {
      if ([401, 409].includes(error.status)) {
        console.warn("Telegram polling stopped. Check bot credentials and other active consumers.");
        return;
      }
      console.warn("Telegram delivery listener unavailable. Retrying shortly.");
      await sleep(5000);
    }
  }
}
