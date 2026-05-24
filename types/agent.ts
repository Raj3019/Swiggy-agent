export type DineoutStep =
  | "guests"
  | "food_pref"
  | "vibe"
  | "occasion"
  | "budget"
  | "selecting"
  | "done";

export type FoodPref = "veg" | "nonveg" | "both";
export type Vibe = "rooftop" | "romantic" | "garden" | "casual" | "bar";
export type Occasion = "anniversary" | "birthday" | "first-date" | "casual" | "skip";

export interface DineoutCandidate {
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

export interface DineoutIntake {
  step: DineoutStep;
  location: string;
  date: string;
  time: string;
  guests?: number;
  foodPref?: FoodPref;
  vibe?: Vibe;
  occasion?: Occasion;
  budgetMin?: number;
  budgetMax?: number;
  candidates?: DineoutCandidate[];
}

export interface CartItem {
  itemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface HistoryMessage {
  role: "user" | "assistant";
  content: string;
}

export interface SessionState {
  chatId: string;
  selectedModel?: string;
  dineout?: DineoutIntake;
  activeCart?: CartItem[];
  lastOrderId?: string;
  history?: HistoryMessage[];
}

export interface AddOn {
  name: string;
  price: number;
}

export interface MenuItem {
  itemId: string;
  restaurantId: string;
  restaurantName: string;
  dishName: string;
  description: string;
  price: number;
  mrp: number | null;
  isVeg: boolean;
  isBestseller: boolean;
  rating: number;
  ratingCount: number;
  portionSize: string;
  addOns: AddOn[];
  customizations: string[];
}

export interface FoodRestaurant {
  restaurantId: string;
  name: string;
  cuisine: string[];
  area: string;
  rating: number;
  ratingCount: number;
  deliveryTimeMinutes: number;
  distanceKm: number;
  priceForTwo: number;
  deliveryFee: number;
  freeDeliveryAbove: number | null;
  minOrderValue: number;
  isOpen: boolean;
  isVegOnly: boolean;
  offer: string | null;
  tags: string[];
}

export interface FoodCoupon {
  couponCode: string;
  description: string;
  discountType: "percent" | "flat" | "delivery";
  discountValue: number;
  maxDiscount: number;
  minOrderValue: number;
}

export interface InstamartProduct {
  productId: string;
  name: string;
  brand: string;
  category: string;
  unit: string;
  price: number;
  mrp: number;
  discountPercent: number;
  inStock: boolean;
  deliveryTimeMinutes: number;
  isPopular: boolean;
}

export interface DineoutDeal {
  title: string;
  terms: string;
  isDefault: boolean;
}

export interface DineoutRestaurant {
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

export interface TimeSlot {
  slotTime: string;
  available: boolean;
  seatsRemaining: number;
}
