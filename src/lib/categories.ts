// Item categories. Gemini puts every receipt line into exactly one of these
// (the slugs below are its enum). Each category belongs to one of two main
// groups, derived from `durable`. "Big purchases" is not a category: it is a
// price filter across all of them, set in Settings.

export type Category = {
  slug: string;
  name: string;
  emoji: string;
  color: string; // bar colour on the home page
  tagline: string;
  hint: string; // tells Gemini what belongs here
  examples: string[];
  durable: boolean; // gets a guarantee date (see src/lib/warranty.ts)
  mandatoryWarranty: boolean; // on the 10/2024 IM list of durable goods
};

export const categories: Category[] = [
  { slug: "groceries", name: "Groceries", emoji: "🛒", color: "#16a34a", tagline: "Food and everyday drinks.", hint: "food, soft drinks, everyday beer and wine without a vintage", examples: ["Milk", "Bread", "Fruit", "Cheese"], durable: false, mandatoryWarranty: false },
  { slug: "drugstore", name: "Drugstore & beauty", emoji: "🧴", color: "#db2777", tagline: "Toiletries, cosmetics and cleaning.", hint: "toiletries, cosmetics, cleaning and paper products", examples: ["Shampoo", "Toothpaste", "Detergent", "Make-up"], durable: false, mandatoryWarranty: false },
  { slug: "health", name: "Health & pharmacy", emoji: "💊", color: "#0891b2", tagline: "Medicine, vitamins and medical devices.", hint: "medicine, vitamins, supplements, medical devices", examples: ["Vitamins", "Painkillers", "Thermometer", "Glasses"], durable: false, mandatoryWarranty: false },
  { slug: "tech", name: "Tech & electronics", emoji: "💻", color: "#2563eb", tagline: "Phones, laptops, TVs and gadgets.", hint: "phones, computers, TVs, audio, cables, chargers, gadgets", examples: ["Phone", "Laptop", "TV", "Headphones"], durable: true, mandatoryWarranty: true },
  { slug: "appliances", name: "Home appliances", emoji: "🔌", color: "#7c3aed", tagline: "Large and small kitchen and home appliances.", hint: "washing machines, fridges, vacuums, coffee machines, kitchen appliances", examples: ["Washing machine", "Fridge", "Vacuum", "Coffee machine"], durable: true, mandatoryWarranty: true },
  { slug: "home", name: "Home & furniture", emoji: "🛋️", color: "#a16207", tagline: "Furniture, decor and household goods.", hint: "furniture, decor, bedding, kitchenware, lighting", examples: ["Sofa", "Lamp", "Pan set", "Bedding"], durable: true, mandatoryWarranty: true },
  { slug: "fashion", name: "Sneakers & fashion", emoji: "👟", color: "#ea580c", tagline: "Shoes, clothes, bags and accessories.", hint: "shoes, sneakers, clothes, bags, jewellery, watches", examples: ["Sneakers", "Jacket", "Bag", "Watch"], durable: true, mandatoryWarranty: false },
  { slug: "sports", name: "Sports & outdoors", emoji: "🚲", color: "#059669", tagline: "Bikes, gym gear and camping.", hint: "bikes, e-bikes, scooters, fitness and camping gear", examples: ["E-bike", "Running watch", "Tent", "Dumbbells"], durable: true, mandatoryWarranty: true },
  { slug: "kids", name: "Kids & toys", emoji: "🧸", color: "#e11d48", tagline: "Toys, baby gear and school supplies.", hint: "toys, LEGO, baby products, prams, school supplies", examples: ["LEGO", "Pram", "Car seat", "Board game"], durable: true, mandatoryWarranty: false },
  { slug: "entertainment", name: "Games, books & media", emoji: "🎮", color: "#4f46e5", tagline: "Consoles, games, books and music.", hint: "game consoles, video games, books, music, films", examples: ["Console", "Video game", "Books", "Vinyl"], durable: true, mandatoryWarranty: false },
  { slug: "car-diy", name: "Car & DIY", emoji: "🔧", color: "#475569", tagline: "Tools, garden and car accessories.", hint: "tools, garden equipment, car parts and accessories (not fuel)", examples: ["Drill", "Lawn mower", "Tyres", "Dashcam"], durable: true, mandatoryWarranty: true },
  { slug: "pets", name: "Pets", emoji: "🐾", color: "#ca8a04", tagline: "Pet food and accessories.", hint: "pet food, litter, pet accessories", examples: ["Dog food", "Cat litter", "Leash", "Pet bed"], durable: false, mandatoryWarranty: false },
  { slug: "collectibles", name: "Collectibles", emoji: "🍷", color: "#9f1239", tagline: "Vintage wine, aged whisky and other valuables.", hint: "items that keep value: wine with a vintage year, aged spirits (\"18 éves\"), art, coins", examples: ["Vintage wine", "18-year whisky", "Cognac", "Art"], durable: true, mandatoryWarranty: false },
  { slug: "other", name: "Other", emoji: "📦", color: "#78716c", tagline: "Everything else.", hint: "anything that fits nowhere else, including fuel, services and deposits", examples: ["Gift card", "Bottle deposit", "Service fee"], durable: false, mandatoryWarranty: false },
];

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
