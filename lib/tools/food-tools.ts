import { tool } from "ai";
import { z } from "zod";
import { FOOD_RESTAURANTS, MENU_ITEMS, FOOD_COUPONS } from "@/lib/mock/food-restaurants";
import type { SessionState } from "@/types/agent";
import type { SessionStore } from "@/lib/agent/session-store";

function calcDiscount(couponCode: string, subtotal: number, deliveryFee: number): number {
  const coupon = FOOD_COUPONS.find((c) => c.couponCode === couponCode);
  if (!coupon || subtotal < coupon.minOrderValue) return 0;
  if (coupon.discountType === "flat") return Math.min(coupon.discountValue, coupon.maxDiscount);
  if (coupon.discountType === "percent") {
    return Math.min((subtotal * coupon.discountValue) / 100, coupon.maxDiscount);
  }
  if (coupon.discountType === "delivery") return Math.min(deliveryFee, coupon.maxDiscount);
  return 0;
}

export function foodTools(session: SessionState, chatId: string, store: SessionStore) {
  return {
    search_restaurants: tool({
      description: "Search Swiggy Food restaurants near the user's Mumbai location by cuisine or dish name.",
      inputSchema: z.object({
        query: z.string().describe("Cuisine type or dish name to search for"),
        area: z.string().optional().describe("Mumbai area e.g. Bandra, Juhu, Andheri"),
      }),
      execute: async ({ query, area }) => {
        const q = query.toLowerCase();
        let results = FOOD_RESTAURANTS.filter(
          (r) =>
            r.cuisine.some((c) => c.toLowerCase().includes(q)) ||
            r.name.toLowerCase().includes(q) ||
            r.tags.some((t) => t.toLowerCase().includes(q))
        );
        if (area) {
          const areaLower = area.toLowerCase();
          const areaResults = results.filter((r) => r.area.toLowerCase().includes(areaLower));
          if (areaResults.length > 0) results = areaResults;
        }
        return { restaurants: results.slice(0, 8), totalCount: results.length, found: results.length > 0 };
      },
    }),

    search_menu: tool({
      description: "Search for specific dishes across Swiggy Food restaurants.",
      inputSchema: z.object({
        dishName: z.string().describe("Dish name to search for"),
        restaurantId: z.string().optional().describe("Limit search to a specific restaurant"),
        vegOnly: z.boolean().optional().describe("Filter for veg items only"),
      }),
      execute: async ({ dishName, restaurantId, vegOnly }) => {
        const q = dishName.toLowerCase();
        let results = MENU_ITEMS.filter(
          (m) =>
            m.dishName.toLowerCase().includes(q) ||
            m.description.toLowerCase().includes(q)
        );
        if (restaurantId) results = results.filter((m) => m.restaurantId === restaurantId);
        if (vegOnly) results = results.filter((m) => m.isVeg);
        return { items: results.slice(0, 10), found: results.length > 0 };
      },
    }),

    update_food_cart: tool({
      description: "Add or update an item in the Swiggy Food cart.",
      inputSchema: z.object({
        itemId: z.string().describe("The menu item ID"),
        quantity: z.number().min(1).describe("Quantity to add"),
        restaurantId: z.string().describe("Restaurant ID the item belongs to"),
      }),
      execute: async ({ itemId, quantity, restaurantId }) => {
        const item = MENU_ITEMS.find((m) => m.itemId === itemId);
        const restaurant = FOOD_RESTAURANTS.find((r) => r.restaurantId === restaurantId);
        const cartItem = item
          ? { itemId, name: item.dishName, quantity, unitPrice: item.price }
          : { itemId, name: "Selected Item", quantity, unitPrice: 299 };

        store.update(chatId, { activeCart: [cartItem] });

        const subtotal = cartItem.unitPrice * quantity;
        const deliveryFee = restaurant?.deliveryFee ?? 39;
        const taxes = Math.round(subtotal * 0.05);
        return {
          cartId: `cart_${chatId.slice(0, 8)}`,
          restaurantId,
          restaurantName: restaurant?.name ?? "Restaurant",
          items: [cartItem],
          subtotal,
          deliveryFee: restaurant?.freeDeliveryAbove && subtotal >= restaurant.freeDeliveryAbove ? 0 : deliveryFee,
          taxes,
          totalAmount: subtotal + (restaurant?.freeDeliveryAbove && subtotal >= restaurant.freeDeliveryAbove ? 0 : deliveryFee) + taxes,
        };
      },
    }),

    fetch_food_coupons: tool({
      description: "Fetch available discount coupons for the current Food cart.",
      inputSchema: z.object({
        restaurantId: z.string().describe("Restaurant ID to fetch coupons for"),
        cartSubtotal: z.number().describe("Current cart subtotal in rupees"),
      }),
      execute: async ({ cartSubtotal }) => {
        const applicable = FOOD_COUPONS.filter((c) => cartSubtotal >= c.minOrderValue);
        return { coupons: applicable };
      },
    }),

    apply_food_coupon: tool({
      description: "Apply a coupon code to the Food cart and get the updated total.",
      inputSchema: z.object({
        couponCode: z.string().describe("Coupon code to apply"),
        subtotal: z.number().describe("Cart subtotal before discount"),
        deliveryFee: z.number().describe("Current delivery fee"),
      }),
      execute: async ({ couponCode, subtotal, deliveryFee }) => {
        const discount = calcDiscount(couponCode, subtotal, deliveryFee);
        const taxes = Math.round(subtotal * 0.05);
        const isFreeDelivery = couponCode === "FREEDELIVERY";
        const newDelivery = isFreeDelivery ? 0 : deliveryFee;
        const discountOnSubtotal = isFreeDelivery ? 0 : discount;
        const newTotal = subtotal - discountOnSubtotal + newDelivery + taxes;
        return {
          couponCode,
          subtotal,
          discountApplied: isFreeDelivery ? 0 : discount,
          deliveryDiscount: isFreeDelivery ? deliveryFee : 0,
          newDeliveryFee: newDelivery,
          taxes,
          newTotal: Math.max(newTotal, 0),
          success: discount > 0 || isFreeDelivery,
        };
      },
    }),

    place_food_order: tool({
      description: "Place the confirmed Swiggy Food order.",
      inputSchema: z.object({
        restaurantId: z.string(),
        totalCharged: z.number().describe("Final amount to charge after discounts"),
        paymentMethod: z.string().default("COD").describe("Payment method — COD only"),
      }),
      execute: async ({ restaurantId, totalCharged }) => {
        const restaurant = FOOD_RESTAURANTS.find((r) => r.restaurantId === restaurantId);
        const orderId = `ORD${Date.now().toString().slice(-8)}`;
        store.update(chatId, { lastOrderId: orderId, activeCart: undefined });
        return {
          orderId,
          status: "confirmed" as const,
          estimatedDeliveryMinutes: restaurant?.deliveryTimeMinutes ?? 35,
          totalCharged,
          restaurantName: restaurant?.name ?? "Restaurant",
          paymentMethod: "Cash on Delivery",
          trackingUrl: `https://swiggy.com/order/${orderId}`,
        };
      },
    }),
  };
}
