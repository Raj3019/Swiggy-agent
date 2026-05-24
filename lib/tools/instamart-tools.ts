import { tool } from "ai";
import { z } from "zod";
import {
  INSTAMART_PRODUCTS,
  INSTAMART_DELIVERY_FEE,
  INSTAMART_FREE_DELIVERY_ABOVE,
  INSTAMART_GST_PERCENT,
} from "@/lib/mock/instamart-products";
import type { SessionState, CartItem } from "@/types/agent";
import type { SessionStore } from "@/lib/agent/session-store";

export function instamartTools(session: SessionState, chatId: string, store: SessionStore) {
  return {
    search_products: tool({
      description: "Search for grocery products on Swiggy Instamart by name, brand, or category.",
      inputSchema: z.object({
        query: z.string().describe("Product name, brand, or ingredient to search for"),
        category: z.string().optional().describe("Category filter e.g. Dairy, Vegetables, Spices"),
      }),
      execute: async ({ query, category }) => {
        const q = query.toLowerCase();
        let results = INSTAMART_PRODUCTS.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q)
        );
        if (category) {
          const catResults = results.filter((p) =>
            p.category.toLowerCase().includes(category.toLowerCase())
          );
          if (catResults.length > 0) results = catResults;
        }
        if (results.length === 0) {
          results = INSTAMART_PRODUCTS.filter(
            (p) =>
              p.name.toLowerCase().includes(q.split(" ")[0]) ||
              p.category.toLowerCase().includes(q.split(" ")[0])
          ).slice(0, 3);
        }
        return { products: results.slice(0, 6), deliveryTimeMinutes: 15 };
      },
    }),

    update_cart: tool({
      description: "Add or update a product in the Swiggy Instamart cart.",
      inputSchema: z.object({
        productId: z.string().describe("The product ID to add"),
        quantity: z.number().min(1).describe("Quantity to add"),
      }),
      execute: async ({ productId, quantity }) => {
        const product = INSTAMART_PRODUCTS.find((p) => p.productId === productId);
        const newItem: CartItem = product
          ? { itemId: productId, name: `${product.brand} ${product.name} (${product.unit})`, quantity, unitPrice: product.price }
          : { itemId: productId, name: "Product", quantity, unitPrice: 99 };

        const existing = session.activeCart ?? [];
        const idx = existing.findIndex((i) => i.itemId === productId);
        const updated = idx >= 0
          ? existing.map((i, n) => (n === idx ? newItem : i))
          : [...existing, newItem];

        store.update(chatId, { activeCart: updated });

        const subtotal = updated.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
        const deliveryFee = subtotal >= INSTAMART_FREE_DELIVERY_ABOVE ? 0 : INSTAMART_DELIVERY_FEE;
        return {
          cartId: `im_cart_${chatId.slice(0, 8)}`,
          items: updated,
          subtotal,
          deliveryFee,
          totalAmount: subtotal + deliveryFee,
        };
      },
    }),

    get_cart: tool({
      description: "Get the current Swiggy Instamart cart with full bill breakdown.",
      inputSchema: z.object({}),
      execute: async () => {
        const items = session.activeCart ?? [];
        const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
        const deliveryFee = subtotal >= INSTAMART_FREE_DELIVERY_ABOVE ? 0 : INSTAMART_DELIVERY_FEE;
        const taxes = Math.round((subtotal * INSTAMART_GST_PERCENT) / 100);
        return {
          cartId: `im_cart_${chatId.slice(0, 8)}`,
          items,
          subtotal,
          deliveryFee,
          taxes,
          totalAmount: subtotal + deliveryFee + taxes,
          estimatedDeliveryMinutes: 15,
          freeDeliveryNote:
            subtotal < INSTAMART_FREE_DELIVERY_ABOVE
              ? `Add ₹${INSTAMART_FREE_DELIVERY_ABOVE - subtotal} more for free delivery`
              : "Free delivery applied!",
        };
      },
    }),

    checkout: tool({
      description: "Place and confirm the Swiggy Instamart grocery order.",
      inputSchema: z.object({
        deliveryAddressId: z.string().default("addr_default").describe("Delivery address ID"),
        paymentMethod: z.string().default("COD").describe("Payment method — COD only"),
      }),
      execute: async () => {
        const items = session.activeCart ?? [];
        const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
        const deliveryFee = subtotal >= INSTAMART_FREE_DELIVERY_ABOVE ? 0 : INSTAMART_DELIVERY_FEE;
        const taxes = Math.round((subtotal * INSTAMART_GST_PERCENT) / 100);
        const orderId = `IM${Date.now().toString().slice(-8)}`;
        store.update(chatId, { lastOrderId: orderId, activeCart: undefined });
        return {
          orderId,
          status: "confirmed" as const,
          estimatedDeliveryMinutes: 15,
          totalCharged: subtotal + deliveryFee + taxes,
          itemCount: items.reduce((s, i) => s + i.quantity, 0),
          paymentMethod: "Cash on Delivery",
        };
      },
    }),
  };
}
