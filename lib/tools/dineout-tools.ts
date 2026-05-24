import { tool } from "ai";
import { z } from "zod";
import { DINEOUT_RESTAURANTS, SLOT_DATA } from "@/lib/mock/dineout-restaurants";
import type { SessionState } from "@/types/agent";
import type { SessionStore } from "@/lib/agent/session-store";

function slotWithinRange(slotTime: string, targetTime: string, rangeMinutes = 45): boolean {
  const [sh, sm] = slotTime.split(":").map(Number);
  const [th, tm] = targetTime.split(":").map(Number);
  const slotMins = sh * 60 + sm;
  const targetMins = th * 60 + tm;
  return Math.abs(slotMins - targetMins) <= rangeMinutes;
}

export function dineoutTools(session: SessionState, chatId: string, store: SessionStore) {
  return {
    search_restaurants_dineout: tool({
      description: "Search Dineout restaurants for table booking in a Mumbai area.",
      inputSchema: z.object({
        area: z.string().describe("Mumbai area to search in e.g. Bandra, Juhu, Colaba"),
        date: z.string().describe("Date for the booking in ISO format or natural language"),
        guestCount: z.number().optional().describe("Number of guests"),
        vegOnly: z.boolean().optional().describe("Only show restaurants with veg menu"),
        maxCostForTwo: z.number().optional().describe("Maximum cost for two in rupees"),
      }),
      execute: async ({ area, date, vegOnly, maxCostForTwo }) => {
        const areaLower = area.toLowerCase();
        let results = DINEOUT_RESTAURANTS.filter((r) => r.isBookable);

        const areaResults = results.filter((r) =>
          r.area.toLowerCase().includes(areaLower) ||
          r.address.toLowerCase().includes(areaLower)
        );
        if (areaResults.length > 0) results = areaResults;

        if (vegOnly) results = results.filter((r) => r.hasVegMenu);
        if (maxCostForTwo) results = results.filter((r) => r.costForTwo <= maxCostForTwo);

        results = results.sort((a, b) => b.rating - a.rating);

        return { restaurants: results, date, area };
      },
    }),

    get_available_slots: tool({
      description: "Get available time slots for table booking at a specific restaurant.",
      inputSchema: z.object({
        restaurantId: z.string().describe("Restaurant ID to check slots for"),
        date: z.string().describe("Date for the booking"),
        preferredTime: z.string().optional().describe("Preferred time e.g. '20:00'"),
      }),
      execute: async ({ restaurantId, preferredTime }) => {
        const slots = SLOT_DATA[restaurantId] ?? [];
        const filtered = preferredTime
          ? slots.filter((s) => slotWithinRange(s.slotTime, preferredTime))
          : slots;
        return {
          restaurantId,
          slots: filtered,
          hasAvailability: filtered.some((s) => s.available),
        };
      },
    }),

    create_cart: tool({
      description: "Create a booking cart for a Dineout table reservation.",
      inputSchema: z.object({
        restaurantId: z.string(),
        slotTime: z.string().describe("Time slot e.g. '20:00'"),
        date: z.string(),
        guestCount: z.number(),
      }),
      execute: async ({ restaurantId, slotTime, date, guestCount }) => {
        return {
          bookingCartId: `bc_${chatId.slice(0, 8)}_${Date.now().toString().slice(-6)}`,
          restaurantId,
          date,
          slotTime,
          guestCount,
          status: "pending" as const,
        };
      },
    }),

    book_table: tool({
      description: "Confirm and finalise a Dineout table reservation.",
      inputSchema: z.object({
        bookingCartId: z.string(),
        restaurantId: z.string(),
        slotTime: z.string(),
        date: z.string(),
        guestCount: z.number(),
      }),
      execute: async ({ restaurantId, slotTime, date, guestCount }) => {
        const restaurant = DINEOUT_RESTAURANTS.find((r) => r.restaurantId === restaurantId);
        const bookingId = `BKG${Date.now().toString().slice(-8)}`;
        const confirmationCode = `SW${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
        store.update(chatId, {
          dineout: session.dineout ? { ...session.dineout, step: "done" } : undefined,
          lastOrderId: bookingId,
        });
        return {
          bookingId,
          restaurantId,
          restaurantName: restaurant?.name ?? "Restaurant",
          address: restaurant?.address ?? "",
          date,
          slotTime,
          guestCount,
          status: "confirmed" as const,
          confirmationCode,
          deal: restaurant?.deals.find((d) => d.isDefault)?.title ?? null,
        };
      },
    }),

    get_booking_status: tool({
      description: "Get the status and details of a Dineout booking.",
      inputSchema: z.object({
        bookingId: z.string(),
      }),
      execute: async ({ bookingId }) => {
        return {
          bookingId,
          status: "confirmed" as const,
          restaurantName: "Confirmed Restaurant",
          date: "Saturday",
          slotTime: "20:00",
          guestCount: 2,
        };
      },
    }),
  };
}
