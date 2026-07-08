import { execFile } from "node:child_process";
import process from "node:process";

export function createNotifier({ botToken = "", chatId = "", logger = console } = {}) {
  async function sendTelegram(title, message) {
    if (!botToken || !chatId) {
      return false;
    }

    const text = `*${escapeMarkdown(title)}*\n${escapeMarkdown(message)}`;
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "MarkdownV2",
        disable_web_page_preview: true,
      }),
    });

    if (!response.ok) {
      throw new Error(`Telegram HTTP ${response.status}: ${await response.text()}`);
    }

    return true;
  }

  async function notify(title, message) {
    process.stdout.write("\u0007");
    sendMacNotification(title, message);

    try {
      await sendTelegram(title, message);
    } catch (error) {
      logger.log(`Telegram notification failed: ${error.message}`);
    }
  }

  return {
    enabled: Boolean(botToken && chatId),
    notify,
    sendTelegram,
  };
}

function sendMacNotification(title, message) {
  if (process.platform !== "darwin") {
    return;
  }

  execFile(
    "osascript",
    ["-e", `display notification ${JSON.stringify(message)} with title ${JSON.stringify(title)}`],
    () => {},
  );
}

function escapeMarkdown(value) {
  return String(value).replace(/[_*[\]()~`>#+\-=|{}.!]/g, "\\$&");
}
