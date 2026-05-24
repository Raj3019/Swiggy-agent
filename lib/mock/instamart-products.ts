import type { InstamartProduct } from "@/types/agent";

export const INSTAMART_PRODUCTS: InstamartProduct[] = [
  // Dairy
  { productId: "im_amul_milk", name: "Full Cream Milk", brand: "Amul", category: "Dairy", unit: "1L", price: 66, mrp: 68, discountPercent: 3, inStock: true, deliveryTimeMinutes: 12, isPopular: true },
  { productId: "im_amul_butter", name: "Butter", brand: "Amul", category: "Dairy", unit: "500g", price: 275, mrp: 290, discountPercent: 5, inStock: true, deliveryTimeMinutes: 12, isPopular: true },
  { productId: "im_amul_cream", name: "Fresh Cream", brand: "Amul", category: "Dairy", unit: "200ml", price: 42, mrp: 45, discountPercent: 7, inStock: true, deliveryTimeMinutes: 12, isPopular: false },
  { productId: "im_md_curd", name: "Curd", brand: "Mother Dairy", category: "Dairy", unit: "400g", price: 52, mrp: 55, discountPercent: 5, inStock: true, deliveryTimeMinutes: 12, isPopular: true },
  { productId: "im_brit_cheese", name: "Cheese Slices", brand: "Britannia", category: "Dairy", unit: "200g", price: 99, mrp: 110, discountPercent: 10, inStock: true, deliveryTimeMinutes: 15, isPopular: false },
  { productId: "im_lebon_parmesan", name: "Parmesan Cheese", brand: "Le Bon", category: "Dairy", unit: "100g", price: 245, mrp: 280, discountPercent: 13, inStock: true, deliveryTimeMinutes: 18, isPopular: false },

  // Produce
  { productId: "im_tomatoes", name: "Tomatoes", brand: "Fresh", category: "Vegetables", unit: "500g", price: 35, mrp: 40, discountPercent: 13, inStock: true, deliveryTimeMinutes: 10, isPopular: true },
  { productId: "im_cherry_tomatoes", name: "Cherry Tomatoes", brand: "Fresh", category: "Vegetables", unit: "200g", price: 80, mrp: 85, discountPercent: 6, inStock: true, deliveryTimeMinutes: 10, isPopular: false },
  { productId: "im_onions", name: "Onions", brand: "Fresh", category: "Vegetables", unit: "1kg", price: 45, mrp: 50, discountPercent: 10, inStock: true, deliveryTimeMinutes: 10, isPopular: true },
  { productId: "im_potatoes", name: "Potatoes", brand: "Fresh", category: "Vegetables", unit: "1kg", price: 38, mrp: 42, discountPercent: 10, inStock: true, deliveryTimeMinutes: 10, isPopular: true },
  { productId: "im_garlic", name: "Garlic", brand: "Fresh", category: "Vegetables", unit: "250g", price: 55, mrp: 60, discountPercent: 8, inStock: true, deliveryTimeMinutes: 10, isPopular: true },
  { productId: "im_ginger", name: "Ginger", brand: "Fresh", category: "Vegetables", unit: "250g", price: 48, mrp: 52, discountPercent: 8, inStock: true, deliveryTimeMinutes: 10, isPopular: true },
  { productId: "im_basil", name: "Fresh Basil", brand: "Fresho", category: "Herbs", unit: "50g", price: 55, mrp: 60, discountPercent: 8, inStock: true, deliveryTimeMinutes: 15, isPopular: false },
  { productId: "im_spinach", name: "Spinach", brand: "Fresh", category: "Vegetables", unit: "250g", price: 35, mrp: 38, discountPercent: 8, inStock: true, deliveryTimeMinutes: 10, isPopular: false },
  { productId: "im_spring_onion", name: "Spring Onion", brand: "Fresh", category: "Vegetables", unit: "100g", price: 25, mrp: 28, discountPercent: 11, inStock: true, deliveryTimeMinutes: 10, isPopular: false },
  { productId: "im_coriander", name: "Coriander Leaves", brand: "Fresh", category: "Herbs", unit: "100g", price: 18, mrp: 20, discountPercent: 10, inStock: true, deliveryTimeMinutes: 10, isPopular: true },
  { productId: "im_lemon", name: "Lemon", brand: "Fresh", category: "Fruits", unit: "6 pcs", price: 30, mrp: 35, discountPercent: 14, inStock: true, deliveryTimeMinutes: 10, isPopular: true },

  // Pantry & Grains
  { productId: "im_ig_basmati", name: "Basmati Rice", brand: "India Gate", category: "Rice & Grains", unit: "1kg", price: 140, mrp: 155, discountPercent: 10, inStock: true, deliveryTimeMinutes: 15, isPopular: true },
  { productId: "im_aashirvaad_atta", name: "Whole Wheat Atta", brand: "Aashirvaad", category: "Flour", unit: "5kg", price: 260, mrp: 280, discountPercent: 7, inStock: true, deliveryTimeMinutes: 15, isPopular: true },
  { productId: "im_delm_penne", name: "Penne Pasta", brand: "Del Monte", category: "Pasta", unit: "500g", price: 89, mrp: 99, discountPercent: 10, inStock: true, deliveryTimeMinutes: 15, isPopular: false },
  { productId: "im_barilla_penne", name: "Penne Pasta", brand: "Barilla", category: "Pasta", unit: "500g", price: 180, mrp: 199, discountPercent: 10, inStock: true, deliveryTimeMinutes: 15, isPopular: false },
  { productId: "im_mdh_biryani", name: "Biryani Masala", brand: "MDH", category: "Spices", unit: "50g", price: 65, mrp: 72, discountPercent: 10, inStock: true, deliveryTimeMinutes: 12, isPopular: true },
  { productId: "im_everest_garam", name: "Garam Masala", brand: "Everest", category: "Spices", unit: "100g", price: 78, mrp: 85, discountPercent: 8, inStock: true, deliveryTimeMinutes: 12, isPopular: true },
  { productId: "im_maggi", name: "Noodles", brand: "Maggi", category: "Instant Food", unit: "Pack of 4", price: 74, mrp: 80, discountPercent: 8, inStock: true, deliveryTimeMinutes: 12, isPopular: true },

  // Oils & Condiments
  { productId: "im_fortune_oil", name: "Sunflower Oil", brand: "Fortune", category: "Oils", unit: "1L", price: 148, mrp: 165, discountPercent: 10, inStock: true, deliveryTimeMinutes: 15, isPopular: true },
  { productId: "im_figaro_olive", name: "Extra Virgin Olive Oil", brand: "Figaro", category: "Oils", unit: "500ml", price: 399, mrp: 450, discountPercent: 11, inStock: true, deliveryTimeMinutes: 15, isPopular: false },
  { productId: "im_kikkoman_soy", name: "Soy Sauce", brand: "Kikkoman", category: "Condiments", unit: "150ml", price: 195, mrp: 220, discountPercent: 11, inStock: true, deliveryTimeMinutes: 15, isPopular: false },
  { productId: "im_heinz_ketchup", name: "Tomato Ketchup", brand: "Heinz", category: "Condiments", unit: "450g", price: 175, mrp: 195, discountPercent: 10, inStock: true, deliveryTimeMinutes: 15, isPopular: true },
  { productId: "im_kissan_jam", name: "Mixed Fruit Jam", brand: "Kissan", category: "Spreads", unit: "500g", price: 145, mrp: 160, discountPercent: 9, inStock: true, deliveryTimeMinutes: 15, isPopular: false },

  // Beverages
  { productId: "im_tropicana_oj", name: "Orange Juice", brand: "Tropicana", category: "Juices", unit: "1L", price: 99, mrp: 110, discountPercent: 10, inStock: true, deliveryTimeMinutes: 12, isPopular: true },
  { productId: "im_red_bull", name: "Energy Drink", brand: "Red Bull", category: "Energy Drinks", unit: "250ml", price: 125, mrp: 135, discountPercent: 7, inStock: true, deliveryTimeMinutes: 12, isPopular: false },
  { productId: "im_bisleri", name: "Packaged Drinking Water", brand: "Bisleri", category: "Water", unit: "1L", price: 20, mrp: 20, discountPercent: 0, inStock: true, deliveryTimeMinutes: 10, isPopular: true },

  // Snacks
  { productId: "im_haldirams", name: "Aloo Bhujia", brand: "Haldirams", category: "Snacks", unit: "400g", price: 110, mrp: 120, discountPercent: 8, inStock: true, deliveryTimeMinutes: 12, isPopular: true },
  { productId: "im_lays", name: "Classic Salted Chips", brand: "Lay's", category: "Snacks", unit: "52g", price: 20, mrp: 20, discountPercent: 0, inStock: true, deliveryTimeMinutes: 12, isPopular: true },
  { productId: "im_brit_goodday", name: "Good Day Butter Cookies", brand: "Britannia", category: "Biscuits", unit: "120g", price: 35, mrp: 38, discountPercent: 8, inStock: true, deliveryTimeMinutes: 12, isPopular: false },
];

export const INSTAMART_DELIVERY_FEE = 25;
export const INSTAMART_FREE_DELIVERY_ABOVE = 499;
export const INSTAMART_GST_PERCENT = 5;
