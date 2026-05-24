export const runtime = "nodejs";

export async function GET() {
  const token = process.env.TELEGRAM_BOT_TOKEN ?? "";

  if (!token) {
    return Response.json({ error: "TELEGRAM_BOT_TOKEN not set" }, { status: 400 });
  }

  const tokenInfo = {
    length: token.length,
    preview: `${token.slice(0, 6)}...${token.slice(-5)}`,
    hasColon: token.includes(":"),
    colonIndex: token.indexOf(":"),
    trimmedLength: token.trim().length,
    matchesTrimmed: token === token.trim(),
  };

  // Raw fetch — no Grammy, no URL parsing, just a direct call
  let telegramResponse: unknown = null;
  let httpStatus: number | null = null;
  let fetchError: string | null = null;

  try {
    const url = `https://api.telegram.org/bot${token.trim()}/getMe`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    httpStatus = res.status;
    telegramResponse = await res.json();
  } catch (err) {
    fetchError = String(err);
  }

  return Response.json({ tokenInfo, httpStatus, telegramResponse, fetchError });
}
