// Product categories a receipt line can land in.
// "featured" categories get the large card on the landing page.

export type Category = {
  slug: string;
  name: string;
  emoji: string;
  tagline: string;
  description: string;
  examples: string[];
  tracks: string[];
  featured?: boolean;
};

export const categories: Category[] = [
  {
    slug: "big-purchases",
    name: "Big purchases",
    emoji: "💎",
    tagline: "Protect the things that cost the most.",
    description:
      "Expensive items get a digital twin: receipt, photo, price and every warranty date, ready for a claim or an insurer.",
    examples: ["TV", "Laptop", "Washing machine", "Sofa", "E-bike"],
    tracks: [
      "Legal guarantee (2 years)",
      "Mandatory warranty (2 or 3 years by price)",
      "14-day return window for online orders",
      "Insurance value",
    ],
    featured: true,
  },
  {
    slug: "tech",
    name: "Tech",
    emoji: "💻",
    tagline: "Phones, headphones, cables and gadgets.",
    description:
      "Every tech item gets a twin, even a cheap cable, so a faulty product can be claimed with the receipt.",
    examples: ["Phone", "Headphones", "Charger", "Smartwatch"],
    tracks: ["Legal guarantee", "Warranty end date", "Return window"],
  },
  {
    slug: "sneakers",
    name: "Sneakers & fashion",
    emoji: "👟",
    tagline: "Shoes, clothes and accessories.",
    description:
      "Keep the receipt for returns and faulty-goods claims, and see the resale value of limited pairs.",
    examples: ["Sneakers", "Jacket", "Bag", "Watch"],
    tracks: ["Legal guarantee", "Return window", "Purchase price"],
  },
  {
    slug: "home",
    name: "Home & appliances",
    emoji: "🏠",
    tagline: "Small appliances, furniture and tools.",
    description:
      "Everything in the home inventory, grouped by room, with values for an insurance claim.",
    examples: ["Coffee machine", "Vacuum", "Drill", "Lamp"],
    tracks: ["Legal guarantee", "Warranty end date", "Room and value"],
  },
  {
    slug: "collectibles",
    name: "Collectibles",
    emoji: "🍷",
    tagline: "Vintage wine, aged whisky and other valuables.",
    description:
      "Consumables that keep or gain value get a collectible twin, as proof of ownership after a burglary or fire.",
    examples: ["Vintage wine", "18-year whisky", "Cognac"],
    tracks: ["Vintage or age", "Purchase price", "Photo and receipt"],
  },
  {
    slug: "groceries",
    name: "Groceries",
    emoji: "🛒",
    tagline: "See what your weekly shop should have cost.",
    description:
      "Grocery lines are matched to Árfigyelő prices to show cheaper chains and cheaper swaps.",
    examples: ["Milk", "Bread", "Sour cream", "Fruit"],
    tracks: ["Overpaid amount", "Cheaper swaps", "Yearly saving"],
  },
];

export function getCategory(slug: string) {
  return categories.find((c) => c.slug === slug);
}
