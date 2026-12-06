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
  // Its main group when it is neither used up nor kept (Services & fees).
  group?: GroupId;
};

export const categories: Category[] = [
  // Consumables
  { slug: "groceries", name: "Groceries", emoji: "🛒", color: "#16a34a", tagline: "Food and everyday drinks.", hint: "food, soft drinks, everyday beer and wine without a vintage", examples: ["Milk", "Bread", "Fruit", "Cheese"], durable: false, mandatoryWarranty: false },
  { slug: "drugstore", name: "Drugstore & health", emoji: "🧴", color: "#db2777", tagline: "Toiletries, cleaning, medicine and vitamins.", hint: "toiletries, cosmetics, cleaning and paper products, medicine, vitamins, supplements", examples: ["Shampoo", "Detergent", "Vitamins", "Painkillers"], durable: false, mandatoryWarranty: false },
  { slug: "pets", name: "Pets", emoji: "🐾", color: "#ca8a04", tagline: "Pet food and litter.", hint: "pet food, litter, pet treats", examples: ["Dog food", "Cat litter", "Treats", "Bird seed"], durable: false, mandatoryWarranty: false },
  { slug: "other", name: "Other", emoji: "📦", color: "#78716c", tagline: "Everything else that gets used up.", hint: "anything used up that fits nowhere else, including fuel, batteries and deposits", examples: ["Gift card", "Bottle deposit", "Fuel"], durable: false, mandatoryWarranty: false },
  // Services & fees: paid on the receipt, but nothing you use up or keep.
  { slug: "services", name: "Delivery, warranties & fees", emoji: "🚚", color: "#0891b2", tagline: "Delivery, paid extended warranties and other fees.", hint: "delivery and shipping fees, paid extended warranties, service, handling and packaging fees", examples: ["Delivery fee", "Extended warranty", "Service fee"], durable: false, mandatoryWarranty: false, group: "service" },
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
export type GroupId = "consumable" | "valuable" | "service";

export const groups: { id: GroupId; name: string; emoji: string; tagline: string }[] = [
  { id: "consumable", name: "Consumables", emoji: "🛒", tagline: "Groceries and everyday things that get used up." },
  { id: "valuable", name: "Valuables", emoji: "💎", tagline: "Things you keep." },
  { id: "service", name: "Services & fees", emoji: "🚚", tagline: "Delivery, paid warranties and other fees." },
];

export const groupOf = (c: Category): GroupId =>
  c.group ?? (c.durable ? "valuable" : "consumable");

export const getGroup = (id: GroupId) => groups.find((g) => g.id === id)!;

export const categoriesIn = (id: GroupId) =>
  categories.filter((c) => groupOf(c) === id);

// Where a line lands when its category is not in its group (Gemini or the
// user put it in the other group): the nearest one there, else the group's
// "other" category.
export const OTHER_IN: Record<GroupId, string> = {
  consumable: "other",
  valuable: "valuables-other",
  service: "services",
};
const NEAREST: Record<GroupId, Record<string, string>> = {
  consumable: { collectibles: "groceries" }, // an everyday bottle
  valuable: { groceries: "collectibles" }, // a vintage bottle
  service: {},
};

// The kind of a line decides its group: used up = Consumables, anything with
// a digital twin = Valuables.
export const groupOfKind = (kind: string): GroupId =>
  kind === "consumable" ? "consumable" : "valuable";

// The category a line is shown under: its own when it belongs to the group,
// else the group's "other". A used-up line can also be a service or fee.
export function placeCategory(slug: string, group: GroupId): string {
  const c = getCategory(currentSlug(slug));
  if (c && (groupOf(c) === group || (group === "consumable" && groupOf(c) === "service"))) return c.slug;
  return NEAREST[group][c?.slug ?? ""] ?? OTHER_IN[group];
}

// Delivery fees and paid extended warranty lines saved under "Other" (before
// the Services & fees group, or as Gemini is told to file a paid warranty) are
// shown under Services & fees. A warranty folded into its product (the
// product line's own extraWarranty) is not a line of its own, so stays put.
const FEE_RE = /garanci|jotallas|warranty|kiterjesztett|\b(ki)?szallitas|szallitasi dij|hazhozszallitas|postakoltseg|postadij|csomagolasi dij|kezelesi dij|szolgaltatasi dij|delivery|shipping|postage|handling fee|service fee/;
const foldText = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

type FeeLine = { category: string; rawName: string; productName?: string; productNameHu?: string; warrantyYears?: number };

export function lineCategory(l: FeeLine) {
  const slug = currentSlug(l.category);
  if (slug !== "other") return slug;
  if ((l.warrantyYears ?? 0) > 0) return "services";
  return FEE_RE.test(foldText(`${l.rawName} ${l.productName ?? ""} ${l.productNameHu ?? ""}`)) ? "services" : slug;
}

// Where a receipt line is shown: placeCategory of its category, with fees and
// paid warranties moved out of "Other".
export const placeLine = (
  l: FeeLine,
  group: GroupId,
) => placeCategory(lineCategory(l), group);
