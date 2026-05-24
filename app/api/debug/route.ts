export const runtime = "nodejs";

export async function GET() {
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN;
  const openrouterKey = process.env.OPENROUTER_API_KEY;

  const status = {
    openrouter: openrouterKey && openrouterKey !== "your-key-here"
      ? `set (${openrouterKey.slice(0, 8)}...)`
      : "MISSING or placeholder",
    telegram: telegramToken && telegramToken.length > 10
      ? `set (...${telegramToken.slice(-6)})`
      : "MISSING or empty",
    nodeEnv: process.env.NODE_ENV,
  };

  return Response.json(status);
}
