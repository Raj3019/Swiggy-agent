export async function register() {
  // Skip the Edge runtime invocation — only run in Node.js server process
  if (process.env.NEXT_RUNTIME === "edge") return;

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const openrouterKey = process.env.OPENROUTER_API_KEY;

  console.log(
    "[swiggy-agent] OpenRouter key:",
    openrouterKey && openrouterKey !== "your-openrouter-key-here"
      ? "✓ set"
      : "✗ MISSING — set OPENROUTER_API_KEY in .env.local"
  );
  console.log(
    "[swiggy-agent] Telegram token:",
    token ? "✓ set" : "✗ MISSING — set TELEGRAM_BOT_TOKEN in .env.local"
  );

  if (!token || process.env.NODE_ENV !== "development") return;

  // Lazy import so these modules are never loaded in production builds
  const { Bot } = await import("grammy");
  const { registerHandlers } = await import("./lib/telegram/bot");

  // Fresh bot instance with NO webhookCallback — polling mode only.
  // The webhook-mode bot lives separately in lib/telegram/bot.ts for /api/telegram.
  const pollingBot = new Bot(token);
  registerHandlers(pollingBot);

  // Remove any registered webhook so polling can receive updates.
  // Non-fatal — swallow errors and let bot.start() surface real token issues.
  try {
    await pollingBot.api.deleteWebhook({ drop_pending_updates: true });
    console.log("[telegram] webhook cleared");
  } catch (err) {
    console.warn("[telegram] deleteWebhook skipped:", (err as Error).message);
  }

  // Start long-polling — fire-and-forget, errors surface via the catch handler
  pollingBot.start().catch((err: unknown) => {
    const code = (err as { error_code?: number }).error_code;
    if (code === 404) {
      console.error(
        "\n[telegram] ✗ Bot not found (404) — the bot token is invalid or the bot was deleted.\n" +
        "  → Go to @BotFather → /mybots → select your bot → API Token → Revoke current token\n" +
        "  → Paste the new token into .env.local and restart.\n"
      );
    } else {
      console.error("[telegram] polling stopped unexpectedly:", err);
    }
  });

  console.log("[telegram] ✓ polling started — send your bot a message");
}
