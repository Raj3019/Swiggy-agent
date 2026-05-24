import { generateText, stepCountIs } from "ai";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { SYSTEM_PROMPT } from "@/lib/agent/system-prompt";
import { sessionStore } from "@/lib/agent/session-store";
import { foodTools } from "@/lib/tools/food-tools";
import { instamartTools } from "@/lib/tools/instamart-tools";
import { dineoutTools } from "@/lib/tools/dineout-tools";

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY!,
});

type ImagePart = { type: "image"; image: string | ArrayBuffer; mimeType?: string };
type TextPart = { type: "text"; text: string };
export type UserContent = string | Array<TextPart | ImagePart>;

export async function runAgent(chatId: string, userContent: UserContent): Promise<string> {
  const session = sessionStore.getOrCreate(chatId);

  const sessionContext =
    session.dineout || session.activeCart || session.lastOrderId
      ? `\n\n<session_state>${JSON.stringify(session, null, 2)}</session_state>`
      : "";

  // Build full history for context, then append the new user message
  const history = (session.history ?? []).map((h) => ({
    role: h.role as "user" | "assistant",
    content: h.content,
  }));

  const messages = [
    ...history,
    { role: "user" as const, content: userContent },
  ];

  const model = session.selectedModel ?? "anthropic/claude-sonnet-4-6";

  const result = await generateText({
    model: openrouter(model),
    system: SYSTEM_PROMPT + sessionContext,
    messages,
    tools: {
      ...foodTools(session, chatId, sessionStore),
      ...instamartTools(session, chatId, sessionStore),
      ...dineoutTools(session, chatId, sessionStore),
    },
    stopWhen: stepCountIs(10),
  });

  const responseText = result.text;

  // Persist conversation history (cap at 30 entries to avoid memory bloat)
  const contentSummary =
    typeof userContent === "string" ? userContent : "[image + text]";

  const updatedHistory = [
    ...(session.history ?? []),
    { role: "user" as const, content: contentSummary },
    { role: "assistant" as const, content: responseText },
  ].slice(-30);

  sessionStore.update(chatId, { history: updatedHistory });

  return responseText;
}
