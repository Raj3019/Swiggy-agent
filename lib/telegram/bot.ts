import { Bot, Context, InlineKeyboard, webhookCallback } from "grammy";
import { runAgent } from "@/lib/agent/run-agent";
import { sessionStore } from "@/lib/agent/session-store";

const token = process.env.TELEGRAM_BOT_TOKEN;

const MODELS: Record<string, { label: string; description: string }> = {
  "anthropic/claude-sonnet-4-6": {
    label: "Claude Sonnet 4.6",
    description: "Anthropic · Best tool use & agentic flows",
  },
  "anthropic/claude-haiku-4-5": {
    label: "Claude Haiku 4.5",
    description: "Anthropic · Fastest Claude, lowest cost",
  },
  "google/gemini-2.5-flash": {
    label: "Gemini 2.5 Flash",
    description: "Google · Fast, cheap & great vision",
  },
  "google/gemini-2.5-pro": {
    label: "Gemini 2.5 Pro",
    description: "Google · Most capable Gemini model",
  },
  "openai/gpt-4o": {
    label: "GPT-4o",
    description: "OpenAI · Strong vision & tool use",
  },
};

function modelSelectionKeyboard(): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const [id, { label, description }] of Object.entries(MODELS)) {
    kb.text(`${label} — ${description}`, `model:${id}`).row();
  }
  return kb;
}

function mdToPlain(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/_(.*?)_/g, "$1")
    .replace(/`{3}[\s\S]*?`{3}/g, (m) => m.replace(/`{3}\w*\n?/g, "").trim())
    .replace(/`(.*?)`/g, "$1");
}

async function downloadTelegramFile(filePath: string): Promise<ArrayBuffer> {
  const url = `https://api.telegram.org/file/bot${token}/${filePath}`;
  const res = await fetch(url);
  return res.arrayBuffer();
}

async function requireModel(ctx: Context): Promise<boolean> {
  const chatId = String(ctx.chat?.id);
  const session = sessionStore.getOrCreate(chatId);
  if (!session.selectedModel) {
    await ctx.reply("Please choose a model first:", {
      reply_markup: modelSelectionKeyboard(),
    });
    return false;
  }
  return true;
}

// Registers all message/command handlers on any Bot instance.
// Called for both the polling bot (dev) and the webhook bot (prod).
export function registerHandlers(bot: Bot): void {
  bot.command("start", async (ctx) => {
    await ctx.reply(
      "Welcome to Swiggy AI! 🍽️\n\nI can help you:\n• Order food from Swiggy\n• Shop groceries on Instamart\n• Book a restaurant table via Dineout\n\nFirst, pick the AI model you'd like to use:",
      { reply_markup: modelSelectionKeyboard() }
    );
  });

  bot.on("callback_query:data", async (ctx) => {
    const data = ctx.callbackQuery.data;
    if (!data.startsWith("model:")) return ctx.answerCallbackQuery();

    const modelId = data.slice("model:".length);
    const chatId = String(ctx.chat?.id ?? ctx.callbackQuery.from.id);
    const meta = MODELS[modelId];

    if (!meta) return ctx.answerCallbackQuery({ text: "Unknown model." });

    sessionStore.update(chatId, { selectedModel: modelId });
    await ctx.answerCallbackQuery({ text: `${meta.label} selected!` });

    await ctx.editMessageText(
      `Model: ${meta.label} (${meta.description.split("·")[0].trim()})\n\nYou're all set! Here's what I can do:\n\n` +
        "• Send a dish photo → I'll order it from Swiggy Food\n" +
        "• Send a recipe screenshot → I'll order the ingredients from Instamart\n" +
        '• "Book a table Saturday 8pm Bandra" → I\'ll find and book a restaurant\n\n' +
        "What would you like to do?",
      { reply_markup: undefined }
    );
  });

  bot.on("message:text", async (ctx) => {
    if (!(await requireModel(ctx))) return;
    const chatId = String(ctx.chat.id);

    // Show "typing…" indicator — refresh every 4s since it expires after 5s
    await ctx.replyWithChatAction("typing");
    const typingInterval = setInterval(() => {
      ctx.replyWithChatAction("typing").catch(() => {});
    }, 4000);

    try {
      const reply = await runAgent(chatId, ctx.message.text);
      await ctx.reply(mdToPlain(reply));
    } catch (err) {
      console.error("[telegram] text error:", err);
      await ctx.reply("Something went wrong. Please try again.");
    } finally {
      clearInterval(typingInterval);
    }
  });

  bot.on("message:photo", async (ctx) => {
    if (!(await requireModel(ctx))) return;
    const chatId = String(ctx.chat.id);
    const caption = ctx.message.caption ?? "What is this? Help me order.";

    await ctx.replyWithChatAction("typing");
    const typingInterval = setInterval(() => {
      ctx.replyWithChatAction("typing").catch(() => {});
    }, 4000);

    try {
      const photos = ctx.message.photo;
      const largest = photos[photos.length - 1];
      const fileInfo = await ctx.api.getFile(largest.file_id);
      if (!fileInfo.file_path) {
        await ctx.reply("Couldn't retrieve that image. Please try again.");
        return;
      }
      const imageBuffer = await downloadTelegramFile(fileInfo.file_path);
      const reply = await runAgent(chatId, [
        { type: "image", image: imageBuffer, mimeType: "image/jpeg" },
        { type: "text", text: caption },
      ]);
      await ctx.reply(mdToPlain(reply));
    } catch (err) {
      console.error("[telegram] photo error:", err);
      await ctx.reply("Couldn't process that image. Please try again.");
    } finally {
      clearInterval(typingInterval);
    }
  });

  bot.on("message:document", async (ctx) => {
    await ctx.reply(
      "Please send photos directly (not as files) for the best experience."
    );
  });

  bot.command("help", async (ctx) => {
    const chatId = String(ctx.chat.id);
    const session = sessionStore.getOrCreate(chatId);
    const modelLabel = session.selectedModel
      ? (MODELS[session.selectedModel]?.label ?? session.selectedModel)
      : "not selected";
    await ctx.reply(
      `Swiggy AI — Help\n\nCurrent model: ${modelLabel}\n\n` +
        "Commands:\n" +
        "/start — Welcome + model selection\n" +
        "/model — Switch AI model\n" +
        "/help — This message\n" +
        "/reset — Clear cart, booking, and history"
    );
  });

  bot.command("model", async (ctx) => {
    await ctx.reply("Choose a different model:", {
      reply_markup: modelSelectionKeyboard(),
    });
  });

  bot.command("reset", async (ctx) => {
    const chatId = String(ctx.chat.id);
    sessionStore.update(chatId, {
      dineout: undefined,
      activeCart: undefined,
      lastOrderId: undefined,
      history: [],
    });
    await ctx.reply("Session cleared. Your model choice is kept — start chatting!");
  });
}

// Production webhook handler — used by /api/telegram route.
// This is the ONLY place webhookCallback is called, keeping the webhook-mode
// flag isolated from the polling bot created in instrumentation.ts.
let handleUpdate: ((req: Request) => Promise<Response>) | null = null;

if (token) {
  const webhookBot = new Bot(token);
  registerHandlers(webhookBot);
  handleUpdate = webhookCallback(webhookBot, "std/http");
}

export { handleUpdate };
