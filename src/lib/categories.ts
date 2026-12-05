// Item categories. Gemini puts every receipt line into exactly one of these
// (the slugs below are its enum). Each category belongs to one of two main
// groups, derived from `durable`. A line's group follows its kind (used up =
// Consumables, digital twin = Valuables; src/lib/classify.ts), and its
// category is always one of that group's (see `placeCategory`). "Big purchases" is not a category: it is a
// price filter across all of them, set in Settings.

export type Category = {
  slug: string;
  name: string;
  emoji: string;
  color: string; // bar colour on the home page
  tagline: string;
  hint: string; // tells Gemini what belongs here
  examples: string[];
  // Default kind of its lines when Gemini gave none (old receipts); a line's
  // own `kind` decides (src/lib/classify.ts), so glasses in Drugstore can be
  // kept items and art in Collectibles is durable.
  durable: boolean;
  // Fallback only, for receipts saved before the IM list item was read
  // (`imItem`, src/lib/imList.ts): a rough per-category guess, labelled
  // "estimated from the category" in the app.
  mandatoryWarranty: boolean;
};

export const categories: Category[] = [
  // Consumables
  { slug: "groceries", name: "Groceries", emoji: "🛒", color: "#16a34a", tagline: "Food and everyday drinks.", hint: "food, soft drinks, everyday beer and wine without a vintage", examples: ["Milk", "Bread", "Fruit", "Cheese"], durable: false, mandatoryWarranty: false },
  { slug: "drugstore", name: "Drugstore & health", emoji: "🧴", color: "#db2777", tagline: "Toiletries, cleaning, medicine and vitamins.", hint: "toiletries, cosmetics, cleaning and paper products, medicine, vitamins, supplements", examples: ["Shampoo", "Detergent", "Vitamins", "Painkillers"], durable: false, mandatoryWarranty: false },
  { slug: "pets", name: "Pets", emoji: "🐾", color: "#ca8a04", tagline: "Pet food and litter.", hint: "pet food, litter, pet treats", examples: ["Dog food", "Cat litter", "Treats", "Bird seed"], durable: false, mandatoryWarranty: false },
  { slug: "other", name: "Other", emoji: "📦", color: "#78716c", tagline: "Everything else that gets used up.", hint: "anything used up that fits nowhere else, including fuel, batteries, services and deposits", examples: ["Gift card", "Bottle deposit", "Fuel"], durable: false, mandatoryWarranty: false },
  // Valuables
  { slug: "tech", name: "Electronics & appliances", emoji: "💻", color: "#2563eb", tagline: "Phones, laptops, TVs and home appliances.", hint: "phones, computers, TVs, audio, cables, chargers, gadgets, washing machines, fridges, vacuums, coffee machines, kitchen appliances", examples: ["Phone", "Laptop", "TV", "Washing machine"], durable: true, mandatoryWarranty: true },
  { slug: "home", name: "Home, DIY & car", emoji: "🛋️", color: "#a16207", tagline: "Furniture, tools, garden and car parts.", hint: "furniture, decor, bedding, kitchenware, lighting, tools, garden equipment, car parts and accessories (not fuel)", examples: ["Sofa", "Lamp", "Drill", "Tyres"], durable: true, mandatoryWarranty: true },
  { slug: "sports", name: "Sports & outdoors", emoji: "🚲", color: "#059669", tagline: "Bikes, gym gear and camping.", hint: "bikes, e-bikes, scooters, fitness and camping gear", examples: ["E-bike", "Running watch", "Tent", "Dumbbells"], durable: true, mandatoryWarranty: true },
  { slug: "fashion", name: "Fashion", emoji: "👟", color: "#ea580c", tagline: "Shoes, clothes, bags and accessories.", hint: "shoes, sneakers, clothes, bags, jewellery, watches", examples: ["Sneakers", "Jacket", "Bag", "Watch"], durable: true, mandatoryWarranty: false },
  { slug: "entertainment", name: "Toys, games & media", emoji: "🎮", color: "#4f46e5", tagline: "Toys, baby gear, consoles, books and music.", hint: "toys, LEGO, baby products, prams, school supplies, game consoles, video games, books, music, films", examples: ["LEGO", "Console", "Books", "Pram"], durable: true, mandatoryWarranty: false },
  { slug: "collectibles", name: "Collectibles", emoji: "🍷", color: "#9f1239", tagline: "Vintage wine, aged whisky and other valuables.", hint: "items that keep value: wine with a vintage year, aged spirits (\"18 éves\"), art, coins", examples: ["Vintage wine", "18-year whisky", "Cognac", "Art"], durable: true, mandatoryWarranty: false },
  { slug: "valuables-other", name: "Other valuables", emoji: "💎", color: "#64748b", tagline: "Glasses, pet gear and anything else you keep.", hint: "kept items that fit nowhere else: glasses, small medical devices, pet accessories (leash, bed, cage)", examples: ["Glasses", "Thermometer", "Pet bed", "Leash"], durable: true, mandatoryWarranty: false },
];

// Categories that were merged into another one. Receipts saved before the
// merge, and any old slug Gemini still returns, are read as the new one.
export const mergedCategories: Record<string, string> = {
  health: "drugstore",
  appliances: "tech",
  "car-diy": "home",
  kids: "entertainment",
};
export const currentSlug = (slug: string) => mergedCategories[slug] ?? slug;

export const categorySlugs = categories.map((c) => c.slug);

export function getCategory(slug: string) {
  return categories.find((c) => c.slug === slug);
}

// ---- Main groups ----
export type GroupId = "consumable" | "valuable";

export const groups: { id: GroupId; name: string; emoji: string; tagline: string }[] = [
  { id: "consumable", name: "Consumables", emoji: "🛒", tagline: "Groceries and everyday things that get used up." },
  { id: "valuable", name: "Valuables", emoji: "💎", tagline: "Things you keep, with a 2-year legal guarantee." },
];

export const groupOf = (c: Category): GroupId =>
  c.durable ? "valuable" : "consumable";

export const getGroup = (id: GroupId) => groups.find((g) => g.id === id)!;

export const categoriesIn = (id: GroupId) =>
  categories.filter((c) => groupOf(c) === id);

// Where a line lands when its category is not in its group (Gemini or the
// user put it in the other group): the nearest one there, else the group's
// "other" category.
export const OTHER_IN: Record<GroupId, string> = {
  consumable: "other",
  valuable: "valuables-other",
};
const NEAREST: Record<GroupId, Record<string, string>> = {
  consumable: { collectibles: "groceries" }, // an everyday bottle
  valuable: { groceries: "collectibles" }, // a vintage bottle
};

// The kind of a line decides its group: used up = Consumables, anything with
// a digital twin = Valuables.
export const groupOfKind = (kind: string): GroupId =>
  kind === "consumable" ? "consumable" : "valuable";

// The category a line is shown under: its own when it belongs to the group,
// else the group's "other".
export function placeCategory(slug: string, group: GroupId): string {
  const c = getCategory(currentSlug(slug));
  if (c && groupOf(c) === group) return c.slug;
  return NEAREST[group][c?.slug ?? ""] ?? OTHER_IN[group];
}
