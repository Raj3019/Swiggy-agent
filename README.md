# Swiggy AI Agent

An AI-powered agent built on the Swiggy Builders Club MCP platform. Handles food ordering, grocery shopping, and restaurant table bookings through a conversational chat interface and Telegram — with vision support for screenshot-based ordering.

Built with Next.js 16, Vercel AI SDK v6, and OpenRouter (multi-model support).

---

## Features

### Screenshot Reorder
- **Dish photo → Food order**: Send any food photo, agent identifies the dish and finds matching restaurants on Swiggy Food
- **Recipe photo → Grocery order**: Send a recipe screenshot, agent extracts ingredients and orders missing items from Instamart

### Dineout Parallel Slot Concierge
- Conversational 5-question intake (guests, food preference, vibe, occasion, budget)
- Checks all candidate restaurants simultaneously for slot availability
- Presents ranked shortlist, books on user selection

### Telegram Bot
- Full feature parity with the web UI
- Supports text messages and photo uploads
- Commands: `/start`, `/help`, `/reset`
- Conversation history maintained per chat session

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Set up environment

Create a `.env.local` file in the project root:

```
OPENROUTER_API_KEY=sk-or-...
TELEGRAM_BOT_TOKEN=...        # optional — only needed for Telegram
```

Get your OpenRouter key at [openrouter.ai](https://openrouter.ai).
Get a Telegram bot token from [@BotFather](https://t.me/BotFather) on Telegram.

### 3. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the web UI.

### 4. Register the Telegram webhook (when deploying)

After deploying to a public URL (e.g. Vercel), register the webhook once:

```
https://api.telegram.org/bot{YOUR_TOKEN}/setWebhook?url=https://your-domain.com/api/telegram
```

For local development with Telegram, use [ngrok](https://ngrok.com) to expose your local server:

```bash
ngrok http 3000
# then register: https://api.telegram.org/bot{TOKEN}/setWebhook?url=https://xxxx.ngrok.io/api/telegram
```

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16.2.6 (App Router) |
| AI SDK | Vercel AI SDK v6 |
| Model Provider | OpenRouter |
| Default Model | `anthropic/claude-sonnet-4-6` |
| State | In-memory Map (per chat session) |
| Telegram | Grammy v1 (webhook mode) |

---

## Switching Models

Change one string in `app/api/chat/route.ts` (web) or `lib/agent/run-agent.ts` (Telegram):

```ts
model: openrouter("anthropic/claude-sonnet-4-6")  // default — best tool use
model: openrouter("google/gemini-2.5-flash")       // cheapest + fast + good vision
model: openrouter("openai/gpt-4o")                 // OpenAI alternative
model: openrouter("anthropic/claude-haiku-4-5")    // fastest Claude, cheapest
```

---

## Project Structure

```
app/
  api/
    chat/route.ts       ← Web chat streaming endpoint (streamText)
    telegram/route.ts   ← Telegram webhook endpoint (POST /api/telegram)
  page.tsx              ← Chat UI
lib/
  agent/
    run-agent.ts        ← Shared agent core (generateText) — used by Telegram
    session-store.ts    ← In-memory session Map singleton
    system-prompt.ts    ← Claude system prompt
    dineout-intake.ts   ← 5-step intake helpers
  mock/                 ← Mumbai restaurants, products, dineout venues
  telegram/
    bot.ts              ← Grammy bot setup (text + photo handlers, /commands)
  tools/                ← Swiggy MCP tool implementations (mocked)
types/
  agent.ts              ← TypeScript interfaces
```

---

## MCP Access

This project currently uses **mocked Swiggy MCP responses** with realistic Mumbai data. Production MCP access requires applying to [Swiggy Builders Club](https://mcp.swiggy.com/builders).

Once access is granted, replace the mock `execute` bodies in `lib/tools/` with real JSON-RPC calls to:
- `https://mcp.swiggy.com/food`
- `https://mcp.swiggy.com/im`
- `https://mcp.swiggy.com/dineout`

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full technical reference including tool schemas, mock data, and replacement patterns.
