import { streamText, stepCountIs, convertToModelMessages } from "ai";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { NextRequest } from "next/server";
import type { UIMessage } from "ai";
import { SYSTEM_PROMPT } from "@/lib/agent/system-prompt";
import { sessionStore } from "@/lib/agent/session-store";
import { foodTools } from "@/lib/tools/food-tools";
import { instamartTools } from "@/lib/tools/instamart-tools";
import { dineoutTools } from "@/lib/tools/dineout-tools";

export const runtime = "nodejs";
export const maxDuration = 60;

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY!,
});

export async function POST(request: NextRequest) {
  const { messages, chatId } = (await request.json()) as {
    messages: UIMessage[];
    chatId: string;
  };

  const session = sessionStore.getOrCreate(chatId);

  const sessionContext =
    session.dineout || session.activeCart || session.lastOrderId
      ? `\n\n<session_state>${JSON.stringify(session, null, 2)}</session_state>`
      : "";

  const result = streamText({
    model: openrouter("anthropic/claude-sonnet-4-6"),
    system: SYSTEM_PROMPT + sessionContext,
    messages: await convertToModelMessages(messages),
    tools: {
      ...foodTools(session, chatId, sessionStore),
      ...instamartTools(session, chatId, sessionStore),
      ...dineoutTools(session, chatId, sessionStore),
    },
    stopWhen: stepCountIs(10),
  });

  return result.toUIMessageStreamResponse();
}
