import { handleUpdate } from "@/lib/telegram/bot";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  if (!handleUpdate) {
    return new Response("Telegram bot not configured — set TELEGRAM_BOT_TOKEN in .env.local", {
      status: 503,
    });
  }
  return handleUpdate(request);
}
