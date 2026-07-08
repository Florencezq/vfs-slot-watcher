import "dotenv/config";
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { createNotifier } from "./notify.mjs";

const DETAIL_URL = "https://vfseu.mioot.com/forms/ITACHN/customer/mydetail/";
const PAYLOAD_URL = "https://vfseu.mioot.com/forms/ITACHN/payload/";
const DEFAULT_INTERVAL_MINUTES = 15;
const PAGE_READY_TIMEOUT_MS = 10 * 60 * 1000;

const config = {
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || "",
  telegramChatId: process.env.TELEGRAM_CHAT_ID || "",
  checkIntervalMinutes: readNumberEnv("CHECK_INTERVAL_MINUTES", DEFAULT_INTERVAL_MINUTES),
  autoOpenPayload: readBooleanEnv("AUTO_OPEN_PAYLOAD", true),
  userDataDir: path.resolve(process.env.USER_DATA_DIR || ".vfs-playwright-profile"),
};

const notifier = createNotifier({
  botToken: config.telegramBotToken,
  chatId: config.telegramChatId,
  logger: { log },
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function stamp() {
  return new Date().toLocaleString();
}

function log(message, extra) {
  if (extra === undefined) {
    console.log(`[${stamp()}] ${message}`);
  } else {
    console.log(`[${stamp()}] ${message}`, extra);
  }
}

function readNumberEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function readBooleanEnv(name, fallback) {
  const value = process.env[name];
  if (value == null || value === "") {
    return fallback;
  }

  return !["0", "false", "no", "off"].includes(value.toLowerCase());
}

function intervalMs(minutes = config.checkIntervalMinutes) {
  return Math.max(minutes, DEFAULT_INTERVAL_MINUTES) * 60 * 1000;
}

export function formatCheckFailureMessage(error) {
  const message = (error?.message || String(error)).replace(/[.。]+$/, "");
  return `Check failed: ${message}. Will retry later.`;
}

export function formatFatalFailureMessage(error) {
  return error?.message || String(error);
}

async function waitForDetailPage(page) {
  log("Browser opened. Please log in and solve the captcha manually if needed.");
  log("Waiting for the VFS appointment detail page...");

  const start = Date.now();

  while (Date.now() - start < PAGE_READY_TIMEOUT_MS) {
    const currentUrl = page.url();
    const hasFields = await page
      .locator("#GlobalRequestId, #Globalsessionid, #Globalsessiontoken, #actionForm")
      .count()
      .catch(() => 0);

    if (currentUrl.includes("/customer/mydetail/") && hasFields >= 4) {
      log("Appointment detail page detected.");
      return;
    }

    await sleep(1000);
  }

  throw new Error("Timed out waiting for the appointment detail page.");
}

async function readSessionFields(page) {
  return page.evaluate(() => {
    const get = (id) => document.getElementById(id)?.value?.trim() || "";

    return {
      request_id: get("GlobalRequestId"),
      session_id: get("Globalsessionid"),
      session_token: get("Globalsessiontoken"),
    };
  });
}

async function checkSlot(page) {
  const fields = await readSessionFields(page);

  if (!fields.request_id || !fields.session_id || !fields.session_token) {
    throw new Error("Missing request/session fields. The page may have expired.");
  }

  return page.evaluate(async ({ fields }) => {
    const response = await fetch("../../api/slotBlock/", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify(fields),
      cache: "no-store",
      credentials: "same-origin",
    });

    if (!response.ok) {
      throw new Error(`slotBlock HTTP ${response.status}`);
    }

    return response.json();
  }, { fields });
}

async function submitPayload(page) {
  const popupPromise = page.waitForEvent("popup", { timeout: 10000 }).catch(() => null);

  await page.evaluate((payloadUrl) => {
    const form = document.getElementById("actionForm");
    if (!form) {
      throw new Error("Cannot find actionForm.");
    }

    form.action = payloadUrl;
    form.target = "_blank";
    form.submit();
  }, PAYLOAD_URL);

  const popup = await popupPromise;

  if (popup) {
    await popup.bringToFront();
    log(`Payload page opened: ${popup.url()}`);
  } else {
    log(`Payload submitted. Current page: ${page.url()}`);
  }
}

function installDialogReporter(page) {
  page.on("dialog", async (dialog) => {
    const message = dialog.message();
    log(`Browser dialog [${dialog.type()}]: ${message}`);
    await notifier.notify("VFS browser dialog", message || `Dialog type: ${dialog.type()}`);

    try {
      if (dialog.type() === "prompt") {
        await dialog.dismiss();
      } else {
        await dialog.accept();
      }
    } catch (error) {
      log(`Failed to close browser dialog: ${error.message}`);
    }
  });
}

async function handleAvailableSlot(page) {
  await notifier.notify("VFS slot available", "A slot appears available. Please take over in the browser.");

  if (!config.autoOpenPayload) {
    log("AUTO_OPEN_PAYLOAD=false. Stopping before payload submission.");
    return;
  }

  log("Slot appears available. Opening payload page now.");
  await submitPayload(page);
  await notifier.notify("VFS payload opened", "The payment/next-step page is open. Please complete it manually.");
}

async function main() {
  await mkdir(config.userDataDir, { recursive: true });

  if (notifier.enabled) {
    log("Telegram notifications enabled.");
    await notifier.notify("VFS watcher started", "Watcher is running and will notify you when a slot is available.");
  } else {
    log("Telegram notifications disabled. Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID to enable them.");
  }

  const context = await chromium.launchPersistentContext(config.userDataDir, {
    headless: false,
    viewport: null,
    args: ["--start-maximized"],
  });

  const page = context.pages()[0] || (await context.newPage());
  installDialogReporter(page);
  await page.goto(DETAIL_URL, { waitUntil: "domcontentloaded" });
  await waitForDetailPage(page);

  let attempt = 0;

  for (;;) {
    attempt += 1;
    log(`Attempt ${attempt}: checking slotBlock...`);

    let waitMs = intervalMs();

    try {
      const result = await checkSlot(page);
      log("slotBlock response:", result);

      if (result.status === 1) {
        await handleAvailableSlot(page);
        log("Stopped watcher. Please take over in the headed browser.");
        return;
      }

      if (result.status === 2) {
        await notifier.notify("VFS already blocked", "The server says a slot is already blocked. Please check the browser.");
        log("Server returned status=2 Already slot blocked. Please check manually.");
        return;
      }

      if (result.status === 3) {
        log("Slots Not Available. Waiting before the next attempt.");
      } else if (result.status === 4) {
        const minutes = Number(result.waittime);
        const safeMinutes = Number.isFinite(minutes) && minutes > 0 ? minutes : DEFAULT_INTERVAL_MINUTES;
        waitMs = intervalMs(safeMinutes);
        log(`Server asked to wait ${safeMinutes} minute(s).`);
      } else {
        await notifier.notify("VFS unexpected response", JSON.stringify(result));
        log("Unexpected response. Stopping so you can inspect it:", result);
        return;
      }
    } catch (error) {
      const failureMessage = formatCheckFailureMessage(error);
      log(failureMessage);
      await notifier.notify("VFS watcher error", failureMessage);
    }

    await sleep(waitMs);
  }
}

export async function runCli() {
  try {
    await main();
  } catch (error) {
    console.error(error);
    await notifier.notify("VFS watcher stopped", formatFatalFailureMessage(error));
    process.exitCode = 1;
  }
}

function isMainModule() {
  return process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
}

if (isMainModule()) {
  await runCli();
}
