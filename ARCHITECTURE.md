# Swiggy AI Agent — Architecture & Implementation Reference

Full technical reference for everything built in this project. Covers every file, all TypeScript interfaces, all tools, mock data, AI SDK v6 patterns, and how to extend or productionise the agent.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [File Structure](#2-file-structure)
3. [TypeScript Interfaces](#3-typescript-interfaces)
4. [Session Management](#4-session-management)
5. [Mock Data](#5-mock-data)
6. [Tool Definitions](#6-tool-definitions)
7. [AI API Route](#7-ai-api-route)
8. [System Prompt](#8-system-prompt)
9. [Dineout State Machine](#9-dineout-state-machine)
10. [Chat UI](#10-chat-ui)
11. [Vercel AI SDK v6 — Breaking Changes](#11-vercel-ai-sdk-v6--breaking-changes)
12. [OpenRouter — Model Switching](#12-openrouter--model-switching)
13. [Wiring Grammy Telegram Bot (Deferred)](#13-wiring-grammy-telegram-bot-deferred)
14. [Replacing Mocks with Real Swiggy MCP](#14-replacing-mocks-with-real-swiggy-mcp)

---

## 1. Project Overview

An AI agent that handles three Swiggy services through a single conversational chat interface:

| Service | Trigger | Flow |
|---|---|---|
| **Swiggy Food** | Photo of a dish OR text order request | Vision → search restaurants → search menu → cart → coupon → order |
| **Swiggy Instamart** | Photo of a recipe/ingredient list | Vision → extract ingredients → search products → cart → checkout |
| **Swiggy Dineout** | "Book a table" intent | 5-question intake → parallel slot search → ranked shortlist → confirm |

All Swiggy MCP responses are **mocked** with realistic Mumbai data. Production MCP access is obtained by applying to [Swiggy Builders Club](https://mcp.swiggy.com/builders).

---

## 2. File Structure

```
swiggy-agent/
├── app/
│   ├── api/
│   │   └── chat/
│   │       └── route.ts          ← POST /api/chat — streaming AI endpoint
│   ├── globals.css               ← Tailwind base styles (unchanged)
│   ├── layout.tsx                ← Root layout (unchanged)
│   └── page.tsx                  ← Swiggy-branded chat UI (fully replaced)
├── lib/
│   ├── agent/
│   │   ├── session-store.ts      ← In-memory Map<chatId, SessionState> singleton
│   │   ├── system-prompt.ts      ← Claude system prompt string
│   │   └── dineout-intake.ts     ← Helper functions for 5-step intake state machine
│   ├── mock/
│   │   ├── food-restaurants.ts   ← 10 Mumbai restaurants, 9 menu items, 6 coupons
│   │   ├── instamart-products.ts ← 35 products across 9 categories
│   │   └── dineout-restaurants.ts← 6 dineout venues + slot availability data
│   └── tools/
│       ├── food-tools.ts         ← 6 Swiggy Food MCP tools (mocked)
│       ├── instamart-tools.ts    ← 4 Swiggy Instamart MCP tools (mocked)
│       └── dineout-tools.ts      ← 5 Swiggy Dineout MCP tools (mocked)
├── types/
│   └── agent.ts                  ← All TypeScript interfaces
├── .env.local                    ← OPENROUTER_API_KEY (not committed)
├── CLAUDE.md                     ← Claude Code project instructions
├── README.md                     ← Quick-start guide
└── ARCHITECTURE.md               ← This file
```

---

## 3. TypeScript Interfaces

All types live in `types/agent.ts`.

### Session State

```ts
interface SessionState {
  chatId: string;
  dineout?: DineoutIntake;      // only present during an active dineout booking
  activeCart?: CartItem[];       // food or instamart cart items
  lastOrderId?: string;          // most recent confirmed order/booking ID
}

interface CartItem {
  itemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
}
```

### Dineout Intake

```ts
type DineoutStep = "guests" | "food_pref" | "vibe" | "occasion" | "budget" | "selecting" | "done";
type FoodPref = "veg" | "nonveg" | "both";
type Vibe = "rooftop" | "romantic" | "garden" | "casual" | "bar";
type Occasion = "anniversary" | "birthday" | "first-date" | "casual" | "skip";

interface DineoutIntake {
  step: DineoutStep;
  location: string;
  date: string;       // ISO date or natural language from user's initial message
  time: string;       // "20:00" format
  guests?: number;
  foodPref?: FoodPref;
  vibe?: Vibe;
  occasion?: Occasion;
  budgetMin?: number;
  budgetMax?: number;
  candidates?: DineoutCandidate[];
}

interface DineoutCandidate {
  restaurantId: string;
  name: string;
  rating: number;
  costForTwo: number;
  availableSlot: string;
  vibes: string[];
  address: string;
  description: string;
  deal: string | null;
}
```

### Food Interfaces

```ts
interface FoodRestaurant {
  restaurantId: string;
  name: string;
  cuisine: string[];
  area: string;
  rating: number;
  ratingCount: number;
  deliveryTimeMinutes: number;
  distanceKm: number;
  priceForTwo: number;
  deliveryFee: number;          // ₹0–₹49
  freeDeliveryAbove: number | null;  // cart threshold for free delivery, null = never free
  minOrderValue: number;
  isOpen: boolean;
  isVegOnly: boolean;
  offer: string | null;         // e.g. "50% off up to ₹100"
  tags: string[];               // e.g. ["Bestseller", "Fast Delivery"]
}

interface MenuItem {
  itemId: string;
  restaurantId: string;
  restaurantName: string;
  dishName: string;
  description: string;
  price: number;
  mrp: number | null;           // crossed-out MRP, null if no discount
  isVeg: boolean;
  isBestseller: boolean;
  rating: number;
  ratingCount: number;
  portionSize: string;          // "Serves 1", "Serves 2", "Full (750g)"
  addOns: AddOn[];
  customizations: string[];
}

interface AddOn {
  name: string;
  price: number;
}

interface FoodCoupon {
  couponCode: string;
  description: string;
  discountType: "percent" | "flat" | "delivery";
  discountValue: number;        // % value or flat ₹ value
  maxDiscount: number;          // cap in ₹
  minOrderValue: number;
}
```

### Instamart Interface

```ts
interface InstamartProduct {
  productId: string;
  name: string;
  brand: string;
  category: string;
  unit: string;                 // "500g", "1L", "dozen", "Pack of 4"
  price: number;                // selling price
  mrp: number;                  // crossed-out MRP
  discountPercent: number;      // e.g. 12
  inStock: boolean;
  deliveryTimeMinutes: number;  // 10–18 min (quick commerce)
  isPopular: boolean;
}
```

### Dineout Interfaces

```ts
interface DineoutRestaurant {
  restaurantId: string;
  name: string;
  address: string;
  area: string;
  rating: number;
  ratingCount: number;
  costForTwo: number;
  cuisines: string[];
  vibes: string[];
  hasVegMenu: boolean;
  description: string;
  isBookable: boolean;
  parkingAvailable: boolean;
  deals: DineoutDeal[];
}

interface DineoutDeal {
  title: string;    // e.g. "20% off on food bill"
  terms: string;    // e.g. "Valid Mon–Thu, dine-in only"
  isDefault: boolean;
}

interface TimeSlot {
  slotTime: string;        // "20:00"
  available: boolean;
  seatsRemaining: number;
}
```

---

## 4. Session Management

**File:** `lib/agent/session-store.ts`

A module-level singleton `Map` keyed by `chatId`. Because Next.js App Router API routes run in a long-lived Node.js process (not Edge), the module-level Map persists across requests.

```ts
class SessionStore {
  private store = new Map<string, SessionState>();

  getOrCreate(chatId: string): SessionState {
    if (!this.store.has(chatId)) {
      this.store.set(chatId, { chatId });
    }
    return this.store.get(chatId)!;
  }

  update(chatId: string, partial: Partial<SessionState>): void {
    const existing = this.getOrCreate(chatId);
    this.store.set(chatId, { ...existing, ...partial });
  }

  get(chatId: string): SessionState | undefined {
    return this.store.get(chatId);
  }
}

export const sessionStore = new SessionStore();
```

**How session state reaches Claude:**
On every POST request, if the session has any meaningful state (dineout intake in progress, active cart, or a recent order), it's serialised as XML and appended to the system prompt:

```ts
const sessionContext = session.dineout || session.activeCart || session.lastOrderId
  ? `\n\n<session_state>${JSON.stringify(session, null, 2)}</session_state>`
  : "";

const result = streamText({
  system: SYSTEM_PROMPT + sessionContext,
  ...
});
```

This means Claude always knows exactly where the user is in the dineout intake or what's in their cart — without a separate tool call to read state.

**Caveat:** The in-memory Map is cleared on process restart (e.g. `npm run dev` reload, Vercel cold start). For production, replace with Redis or a KV store.

---

## 5. Mock Data

### 5.1 Food Restaurants — `lib/mock/food-restaurants.ts`

**10 Mumbai restaurants:**

| ID | Name | Cuisine | Area | Rating | ETA | Dist | Price/2 | Del Fee | Free Del ≥ | Min Order |
|---|---|---|---|---|---|---|---|---|---|---|
| `rest_001` | Bohri Ali's Biryani | Mughlai, Biryani | Bandra West | 4.6 (2,341) | 35 min | 1.8km | ₹500 | ₹39 | ₹299 | ₹149 |
| `rest_002` | The Bagel Shop | Continental, Cafe | Bandra West | 4.4 (987) | 25 min | 1.2km | ₹600 | ₹29 | ₹249 | ₹99 |
| `rest_003` | Mama's Kitchen | North Indian | Andheri West | 4.3 (1,654) | 30 min | 2.4km | ₹350 | ₹49 | ₹349 | ₹149 |
| `rest_004` | Govinda's | Pure Veg, South Indian | Juhu | 4.5 (3,210) | 20 min | 0.9km | ₹300 | ₹25 | ₹199 | ₹99 |
| `rest_005` | Bachelorr's | Juices, Fast Food | Juhu | 4.2 (876) | 15 min | 0.6km | ₹200 | ₹0 | — | ₹79 |
| `rest_006` | Hitchki | Fusion Indian | Bandra West | 4.4 (1,120) | 40 min | 2.1km | ₹800 | ₹49 | ₹499 | ₹199 |
| `rest_007` | Haji Ali Juice Centre | Juices, Milkshakes | Lower Parel | 4.7 (5,432) | 25 min | 3.2km | ₹250 | ₹39 | ₹249 | ₹99 |
| `rest_008` | Soda Bottle Opener Wala | Parsi, Cafe | Bandra | 4.3 (743) | 35 min | 1.5km | ₹700 | ₹49 | ₹399 | ₹199 |
| `rest_009` | Shree Thaker Bhojanalay | Gujarati Thali | Kalbadevi | 4.6 (4,109) | 45 min | 4.8km | ₹400 | ₹49 | ₹399 | ₹149 |
| `rest_010` | Trishna | Seafood, Indian | Fort | 4.8 (6,782) | 50 min | 5.1km | ₹1200 | ₹0 | — | ₹299 |

**6 coupons (exported as `FOOD_COUPONS`):**

| Code | Type | Value | Max Discount | Min Order | Description |
|---|---|---|---|---|---|
| `SWIGGYFIRST` | percent | 50% | ₹100 | ₹149 | 50% off up to ₹100 on first order |
| `SWIGGY50` | flat | ₹50 | ₹50 | ₹199 | Flat ₹50 off |
| `TASTY100` | flat | ₹100 | ₹100 | ₹399 | Flat ₹100 off |
| `BOGO30` | percent | 30% | ₹75 | ₹249 | 30% off selected restaurants |
| `FREEDELIVERY` | delivery | delivery_fee | — | ₹149 | Free delivery |
| `SUPER20` | percent | 20% | ₹60 | ₹199 | 20% off for Swiggy One members |

**Coupon logic** (in `food-tools.ts`):

```ts
function calcDiscount(couponCode: string, subtotal: number, deliveryFee: number): number {
  const coupon = FOOD_COUPONS.find((c) => c.couponCode === couponCode);
  if (!coupon || subtotal < coupon.minOrderValue) return 0;
  if (coupon.discountType === "flat") return Math.min(coupon.discountValue, coupon.maxDiscount);
  if (coupon.discountType === "percent")
    return Math.min((subtotal * coupon.discountValue) / 100, coupon.maxDiscount);
  if (coupon.discountType === "delivery") return Math.min(deliveryFee, coupon.maxDiscount);
  return 0;
}
```

The agent automatically calls `fetch_food_coupons` + `apply_food_coupon` and picks the coupon with the highest rupee saving.

**9 menu items (exported as `MENU_ITEMS`):**

Span Biryani, Masala Dosa, Filter Coffee, Chicken Burger, Veg Burger, Bagel with Cream Cheese, Dal Makhani, Butter Garlic Crab, Prawn Masala — each with `mrp`, `isBestseller`, `portionSize`, `addOns`, `customizations`.

### 5.2 Instamart Products — `lib/mock/instamart-products.ts`

**35 products across 9 categories:**

| Category | Products |
|---|---|
| Dairy | Full Cream Milk, Butter, Fresh Cream, Curd, Cheese Slices, Parmesan |
| Vegetables | Tomatoes, Cherry Tomatoes, Onions, Potatoes, Garlic, Ginger, Spinach |
| Herbs | Fresh Basil |
| Grains | Basmati Rice, Atta |
| Pasta | Penne Pasta (Del Monte), Penne Pasta (Barilla) |
| Spices | Biryani Masala, Garam Masala, Soy Sauce |
| Oils | Sunflower Oil, Olive Oil |
| Beverages | Tropicana Orange, Red Bull, Bisleri Water |
| Snacks | Haldirams Mixture, Lay's Classic, Good Day Butter, Maggi Noodles, Ketchup, Mixed Fruit Jam |

**Pricing constants:**

```ts
export const INSTAMART_DELIVERY_FEE = 25;         // ₹25 flat delivery
export const INSTAMART_FREE_DELIVERY_ABOVE = 499; // free if cart ≥ ₹499
export const INSTAMART_GST_PERCENT = 5;           // 5% GST on all items
```

### 5.3 Dineout Venues — `lib/mock/dineout-restaurants.ts`

**6 venues:**

| ID | Name | Area | Rating | Cost/2 | Vibes | Default Deal |
|---|---|---|---|---|---|---|
| `dine_001` | The Table | Colaba | 4.7 (3,102) | ₹3800 | romantic, candlelit, intimate | 15% off food bill |
| `dine_002` | Bastian Juhu | Juhu | 4.5 (4,871) | ₹4200 | lively, bar, seafood | 1+1 on cocktails (Tue–Thu) |
| `dine_003` | Pali Village Cafe | Bandra | 4.4 (2,234) | ₹2800 | garden, casual, quiet | 10% off total bill |
| `dine_004` | Foo | Lower Parel | 4.3 (1,987) | ₹3200 | rooftop, bar, Asian | 20% off food (Mon–Wed) |
| `dine_005` | Bandra 32 | Bandra West | 4.2 (1,543) | ₹3500 | casual, indoor, Continental | — |
| `dine_006` | Olive Bar & Kitchen | Bandra | 4.6 (2,890) | ₹4500 | romantic, candlelit, garden | 15% off food bill |

**Slot data (exported as `SLOT_DATA: Record<string, TimeSlot[]>`):**

- Slots at: 18:30, 19:00, 19:30, 20:00, 20:30, 21:00, 21:30
- The Table + Olive: 20:00 and 20:30 have `seatsRemaining: 2` (simulates peak demand pressure)
- Bastian: 20:00 is `available: false` (fully booked)
- All other slots: `seatsRemaining: 6–8`

---

## 6. Tool Definitions

All tools use **Vercel AI SDK v6** `tool()` with `inputSchema` (not `parameters`).

### 6.1 Food Tools — `lib/tools/food-tools.ts`

**`search_restaurants`**
```
inputSchema: { query: string, area?: string }
returns: { restaurants: FoodRestaurant[], totalCount: number }
```
Filters `FOOD_RESTAURANTS` by cuisine/name/tags match. Falls back to first 5 if no match.

**`search_menu`**
```
inputSchema: { dishName: string, restaurantId?: string, vegOnly?: boolean }
returns: { items: MenuItem[] }
```
Searches `MENU_ITEMS` by dish name or description. Returns up to 10 items.

**`update_food_cart`**
```
inputSchema: { itemId: string, quantity: number, restaurantId: string }
returns: { cartId, restaurantId, restaurantName, items, subtotal, deliveryFee, taxes, totalAmount }
```
Replaces the active cart with a single item (one restaurant at a time). Persists to session store.

**`fetch_food_coupons`**
```
inputSchema: { restaurantId: string, cartSubtotal: number }
returns: { coupons: FoodCoupon[] }
```
Returns all coupons where `cartSubtotal >= minOrderValue`.

**`apply_food_coupon`**
```
inputSchema: { couponCode: string, subtotal: number, deliveryFee: number }
returns: { couponCode, discountApplied, newDeliveryFee, taxes, newTotal, success }
```
Uses `calcDiscount()` to compute saving. FREEDELIVERY coupon zeroes delivery fee instead of applying discount.

**`place_food_order`**
```
inputSchema: { restaurantId: string, totalCharged: number, paymentMethod?: string }
returns: { orderId, status: "confirmed", estimatedDeliveryMinutes, totalCharged, restaurantName, paymentMethod, trackingUrl }
```
Generates `ORD{timestamp}` order ID. Clears the active cart.

### 6.2 Instamart Tools — `lib/tools/instamart-tools.ts`

**`search_products`**
```
inputSchema: { query: string, category?: string }
returns: { products: InstamartProduct[], deliveryTimeMinutes: 15 }
```
Matches by product name, brand, or category. Returns up to 6 results.

**`update_cart`**
```
inputSchema: { productId: string, quantity: number }
returns: { cartId, items, subtotal, deliveryFee, totalAmount }
```
Upserts item in the active cart (by `itemId`). Calculates delivery fee from constants.

**`get_cart`**
```
inputSchema: {}
returns: { cartId, items, subtotal, deliveryFee, taxes, totalAmount, estimatedDeliveryMinutes, freeDeliveryNote }
```
Full bill breakdown including 5% GST. Includes tip: "Add ₹X more for free delivery" if applicable.

**`checkout`**
```
inputSchema: { deliveryAddressId?: string, paymentMethod?: string }
returns: { orderId, status: "confirmed", estimatedDeliveryMinutes: 15, totalCharged, itemCount, paymentMethod }
```
Generates `IM{timestamp}` order ID. Clears cart.

### 6.3 Dineout Tools — `lib/tools/dineout-tools.ts`

**`search_restaurants_dineout`**
```
inputSchema: { area: string, date: string, guestCount?: number, vegOnly?: boolean, maxCostForTwo?: number }
returns: { restaurants: DineoutRestaurant[], date, area }
```
Filters by area, veg menu, cost. Sorts by rating descending.

**`get_available_slots`**
```
inputSchema: { restaurantId: string, date: string, preferredTime?: string }
returns: { restaurantId, slots: TimeSlot[], hasAvailability: boolean }
```
Helper `slotWithinRange()` filters to ±45 minutes of `preferredTime`:
```ts
function slotWithinRange(slotTime: string, targetTime: string, rangeMinutes = 45): boolean {
  const [sh, sm] = slotTime.split(":").map(Number);
  const [th, tm] = targetTime.split(":").map(Number);
  return Math.abs(sh * 60 + sm - (th * 60 + tm)) <= rangeMinutes;
}
```

**`create_cart`**
```
inputSchema: { restaurantId: string, slotTime: string, date: string, guestCount: number }
returns: { bookingCartId, restaurantId, date, slotTime, guestCount, status: "pending" }
```
Cart ID format: `bc_{chatId.slice(0,8)}_{timestamp.slice(-6)}`.

**`book_table`**
```
inputSchema: { bookingCartId: string, restaurantId: string, slotTime: string, date: string, guestCount: number }
returns: { bookingId, restaurantId, restaurantName, address, date, slotTime, guestCount, status: "confirmed", confirmationCode, deal }
```
Generates `BKG{timestamp}` booking ID and `SW{random 6-char}` confirmation code. Advances dineout step to `"done"`.

**`get_booking_status`**
```
inputSchema: { bookingId: string }
returns: { bookingId, status: "confirmed", restaurantName, date, slotTime, guestCount }
```

---

## 7. AI API Route

**File:** `app/api/chat/route.ts`

```ts
import { streamText, stepCountIs, convertToModelMessages } from "ai";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { NextRequest } from "next/server";
import type { UIMessage } from "ai";

export const runtime = "nodejs";   // in-memory Map needs persistent process (not Edge)
export const maxDuration = 60;     // allows multi-step parallel slot fetching

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY!,
});

export async function POST(request: NextRequest) {
  const { messages, chatId } = await request.json() as { messages: UIMessage[]; chatId: string };

  const session = sessionStore.getOrCreate(chatId);

  // Inject session state into system prompt so Claude knows intake progress / cart state
  const sessionContext = session.dineout || session.activeCart || session.lastOrderId
    ? `\n\n<session_state>${JSON.stringify(session, null, 2)}</session_state>`
    : "";

  const result = streamText({
    model: openrouter("anthropic/claude-sonnet-4-6"),
    system: SYSTEM_PROMPT + sessionContext,
    messages: await convertToModelMessages(messages),  // convertToModelMessages is async in v6
    tools: {
      ...foodTools(session, chatId, sessionStore),
      ...instamartTools(session, chatId, sessionStore),
      ...dineoutTools(session, chatId, sessionStore),
    },
    stopWhen: stepCountIs(10),  // allows multi-step: search → menu → cart → coupon → order
  });

  return result.toUIMessageStreamResponse();  // v6 method (not toDataStreamResponse)
}
```

**Key design decisions:**
- `runtime = "nodejs"`: The in-memory `sessionStore` Map requires a persistent process. Edge runtime would reset state on every invocation.
- `maxDuration = 60`: The parallel `get_available_slots` calls (one per restaurant) can take several seconds; 60s gives enough headroom.
- `stopWhen: stepCountIs(10)`: Allows up to 10 tool-call steps per request. A full food order flow uses ~5 steps (search → menu → cart → coupon → order). Dineout slot checking uses 1 + N steps where N = number of candidate restaurants (up to 6).

---

## 8. System Prompt

**File:** `lib/agent/system-prompt.ts`

The prompt covers two features with strict behavioral rules:

**Screenshot Reorder — Mode A (dish photo):**
1. Identify dish from image
2. `search_restaurants` → `search_menu`
3. Present top 3 as numbered list (name, price, rating, ETA, delivery fee)
4. Wait for user selection
5. `update_food_cart` → `fetch_food_coupons` → auto-pick best coupon → `apply_food_coupon`
6. `place_food_order` → confirm with order ID + ETA

**Screenshot Reorder — Mode B (recipe photo):**
1. Extract ingredient list from image
2. Ask what the user already has at home
3. `search_products` for each missing ingredient
4. Show cart summary (price, MRP, discount, subtotal, GST, delivery fee)
5. Ask for confirmation
6. `update_cart` per item → `get_cart` → `checkout`

**Dineout Concierge:**
- Never skip the 5-question intake — one question at a time
- After all 5 answers: `search_restaurants_dineout` → `get_available_slots` per restaurant
- Filter by food pref + budget → rank by rating → top 3 numbered list
- User picks → `create_cart` → `book_table` → `get_booking_status`

**Global rules:**
- Always in ₹ format
- Auto-apply best coupon for food (don't ask user)
- Always show Instamart cart summary before checkout, always ask for confirmation
- Mumbai geography: Bandra, Juhu, Andheri, Worli, Lower Parel, Colaba, Fort
- Short responses, numbered lists for options

---

## 9. Dineout State Machine

**File:** `lib/agent/dineout-intake.ts`

Pure helper functions for managing the 5-step conversational intake. State is stored in `SessionState.dineout` (a `DineoutIntake` object) and persisted in the session store after each tool call.

```
User: "book a table Saturday 8pm Bandra"
  → DineoutIntake created with step: "guests", location: "Bandra", date: "Saturday", time: "20:00"

step: "guests"   → Q: "How many guests will be dining?"
step: "food_pref" → Q: "Food preference? Veg only / Non-veg / Both?"
step: "vibe"     → Q: "What's the vibe? Reply with a number: 1.Rooftop 2.Candlelit..."
step: "occasion" → Q: "Any special occasion?"
step: "budget"   → Q: "What's your budget for two?"
step: "selecting" → search_restaurants_dineout → get_available_slots (×N) → top 3 list
step: "done"     → create_cart → book_table → get_booking_status → confirmation
```

**Exported functions:**

```ts
// Creates initial DineoutIntake from the user's first message
export function createDineoutSession(location: string, date: string, time: string): DineoutIntake

// Advances the intake one step and stores the answer
export function advanceDineoutStep(intake: DineoutIntake, answers: Partial<DineoutIntake>): DineoutIntake

// True when all 5 questions have been answered (step is "selecting" or "done")
export function isDineoutComplete(intake: DineoutIntake): boolean

// Formats the top-3 candidate list for display
export function formatCandidatesForDisplay(candidates: DineoutCandidate[], date: string, area: string): string
```

---

## 10. Chat UI

**File:** `app/page.tsx`

A full Swiggy-branded chat UI replacing the Next.js boilerplate.

**Key implementation details:**

```ts
"use client";
import { useChat } from "@ai-sdk/react";        // v6: moved to @ai-sdk/react (not ai/react)
import { DefaultChatTransport } from "ai";
import type { FileUIPart } from "ai";

// Stable chatId per browser tab — sent in every request body for session lookup
const CHAT_ID = typeof crypto !== "undefined" ? crypto.randomUUID() : "default-session";

// Transport configuration (v6 pattern — replaces api prop on useChat)
const transport = useMemo(
  () => new DefaultChatTransport({ api: "/api/chat", body: { chatId: CHAT_ID } }),
  []
);

// v6 useChat API — no input/handleInputChange/append/isLoading
const { messages, sendMessage, status } = useChat({ transport, id: CHAT_ID });
const isLoading = status === "submitted" || status === "streaming";
```

**Image upload:**
```ts
// FileReader reads file as base64 data URL
reader.readAsDataURL(file);
// Sent as FileUIPart (v6 type — not { type: "image", image: base64 })
const filePart: FileUIPart = { type: "file", mediaType: mimeType, url: dataUrl };
await sendMessage({ text: "What is this? Help me order.", files: [filePart] });
```

**Message rendering:**
```ts
// Messages have .parts array, not .content string
m.parts.map((part) => {
  if (part.type === "file" && "url" in part)        // → <img> preview
  if (part.type === "text" && "text" in part)       // → <p> text bubble
  if (part.type === "tool-invocation")              // → pill badge (✓ done / ⟳ calling)
})
```

**Branding:**
- Header + user bubbles: `#FC8019` (Swiggy orange)
- Assistant bubbles: white with gray border + shadow
- Loading: three-dot bounce animation (`animationDelay: 0ms / 150ms / 300ms`)

---

## 11. Vercel AI SDK v6 — Breaking Changes

This project uses AI SDK **v6** (6.0.191+). If you're familiar with v3/v4/v5, these are the changes that matter:

| API | v5 and earlier | v6 |
|---|---|---|
| `useChat` import | `import { useChat } from "ai/react"` | `import { useChat } from "@ai-sdk/react"` |
| Tool schema key | `parameters: z.object({...})` | `inputSchema: z.object({...})` |
| Multi-step limit | `maxSteps: 10` in `streamText` | `stopWhen: stepCountIs(10)` (import `stepCountIs` from `"ai"`) |
| Message conversion | `convertToModelMessages(messages)` (sync) | `await convertToModelMessages(messages)` (async) |
| Stream response | `result.toDataStreamResponse()` | `result.toUIMessageStreamResponse()` |
| Transport | `useChat({ api: "/api/chat" })` | `useChat({ transport: new DefaultChatTransport({ api, body }) })` |
| Input state | `input`, `handleInputChange` on `useChat` | Removed — manage with `useState` |
| Sending messages | `append({ role: "user", content: ... })` | `sendMessage({ text, files })` |
| Loading state | `isLoading` boolean | `status === "submitted" \| "streaming"` |
| Image upload type | `{ type: "image", image: base64 }` | `FileUIPart: { type: "file", mediaType, url }` |
| Message content | `m.content` string | `m.parts` array of typed parts |

---

## 12. OpenRouter — Model Switching

OpenRouter provides a single API endpoint + key for 300+ models. One string change switches models.

**Setup:**
```bash
npm install @openrouter/ai-sdk-provider
```

**.env.local:**
```
OPENROUTER_API_KEY=sk-or-...
```

**Usage (one place — `app/api/chat/route.ts`):**
```ts
import { createOpenRouter } from "@openrouter/ai-sdk-provider";

const openrouter = createOpenRouter({ apiKey: process.env.OPENROUTER_API_KEY! });

// Change this one string to switch models:
model: openrouter("anthropic/claude-sonnet-4-6")   // default — best tool use
model: openrouter("google/gemini-2.5-flash")        // cheapest + fast + good vision
model: openrouter("openai/gpt-4o")                  // OpenAI alternative
model: openrouter("anthropic/claude-haiku-4-5")     // fastest Claude, cheapest
```

**Available vision + tool-use capable models:**

| Model String | Provider | Speed | Vision | Tool Use | Best For |
|---|---|---|---|---|---|
| `anthropic/claude-sonnet-4-6` | Anthropic | Fast | Excellent | Best-in-class | **Default — agentic flows** |
| `anthropic/claude-opus-4-7` | Anthropic | Slow | Excellent | Excellent | Highest quality |
| `anthropic/claude-haiku-4-5` | Anthropic | Very fast | Good | Good | Dev/testing |
| `google/gemini-2.5-flash` | Google | Very fast | Excellent | Good | **Best budget pick** |
| `google/gemini-2.5-pro` | Google | Medium | Excellent | Excellent | Most capable Google |
| `openai/gpt-4o` | OpenAI | Fast | Excellent | Excellent | GPT option |
| `openai/gpt-4o-mini` | OpenAI | Very fast | Good | Good | Cheapest OpenAI with vision |

---

## 13. Telegram Bot

**Files:** `lib/telegram/bot.ts`, `app/api/telegram/route.ts`, `lib/agent/run-agent.ts`

The Telegram bot shares all of `lib/tools/*`, `lib/mock/*`, and `lib/agent/session-store.ts` with the web chat. The only difference is the transport: web chat streams via `streamText`, Telegram waits for the full response via `generateText` in `run-agent.ts`.

### Shared Agent Runner (`lib/agent/run-agent.ts`)

```ts
export async function runAgent(chatId: string, userContent: UserContent): Promise<string>
```

- Loads session state + conversation history (last 30 messages) from `sessionStore`
- Builds messages array: history + new user message
- Calls `generateText` with all tools and `stopWhen: stepCountIs(10)`
- Appends new turn to `session.history` and saves
- Returns the final response text

`UserContent` is `string | Array<TextPart | ImagePart>` — covers both text messages and photo uploads.

### Grammy Bot (`lib/telegram/bot.ts`)

Only instantiated when `TELEGRAM_BOT_TOKEN` is set. Gracefully exports `null` for `handleUpdate` otherwise — the route returns HTTP 503.

**Message handlers:**
- `message:text` → calls `runAgent(chatId, ctx.message.text)`
- `message:photo` → downloads the largest photo from Telegram's file servers as `ArrayBuffer`, calls `runAgent(chatId, [{ type: "image", image: buffer }, { type: "text", text: caption }])`
- `message:document` → asks user to send photos directly (not as files)

**Commands:**
- `/start` — welcome message with feature overview
- `/help` — command reference
- `/reset` — clears cart, dineout progress, and conversation history for that chat

**Markdown stripping:** Claude's responses use `**bold**` and other markdown that Telegram's plain text mode doesn't render. The `mdToPlain()` helper strips formatting before replying.

### Webhook Route (`app/api/telegram/route.ts`)

```ts
export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  if (!handleUpdate) return new Response("...", { status: 503 });
  return handleUpdate(request);
}
```

Grammy's `webhookCallback(bot, "std/http")` returns a `(req: Request) => Promise<Response>` handler compatible with Next.js App Router.

### Env var

```
TELEGRAM_BOT_TOKEN=...   # from @BotFather on Telegram
```

### Register webhook (once, after deploying)

```
https://api.telegram.org/bot{TOKEN}/setWebhook?url=https://your-domain.com/api/telegram
```

For local dev with ngrok:
```bash
ngrok http 3000
# then register the ngrok URL as the webhook
```

---

## 14. Replacing Mocks with Real Swiggy MCP

All mock `execute` bodies in `lib/tools/*.ts` are the only things that change. The tool schemas (`inputSchema`), tool names, return shapes, and agent logic stay the same.

**Production MCP endpoints:**
```
https://mcp.swiggy.com/food      ← Swiggy Food (14 tools)
https://mcp.swiggy.com/im        ← Swiggy Instamart (13 tools)
https://mcp.swiggy.com/dineout   ← Swiggy Dineout (8 tools)
```

**Protocol:** JSON-RPC 2.0 over streamable HTTP transport. OAuth 2.1 with PKCE for auth.

**Example replacement (food `search_restaurants`):**

```ts
// BEFORE (mock)
execute: async ({ query, area }) => {
  const results = FOOD_RESTAURANTS.filter(...);
  return { restaurants: results, totalCount: results.length };
}

// AFTER (real MCP)
execute: async ({ query, area }) => {
  const response = await fetch("https://mcp.swiggy.com/food", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      method: "tools/call",
      params: { name: "search_restaurants", arguments: { query, area } },
      id: 1,
    }),
  });
  const data = await response.json();
  return data.result;
}
```

**Apply for access:** [https://mcp.swiggy.com/builders](https://mcp.swiggy.com/builders)

Once approved, you receive OAuth credentials to exchange for bearer tokens with the standard PKCE flow.
