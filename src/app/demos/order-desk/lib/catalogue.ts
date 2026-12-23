/**
 * Sample of a wholesale price list: names, carton sizes, prices and stock as shown on the
 * company's public website on 23 December 2026. Only used for this demo.
 */
export interface Product {
  id: string;
  name: string;
  pack: string;
  brand?: string;
  price: number;
  /** Net weight of one carton, used when a customer orders in kilos. */
  kg?: number;
  /** Inner packs in one carton, used when a customer orders in packets. */
  packs?: number;
  soldOut?: boolean;
  /** Products that can replace each other. */
  group: string;
  /** Words that must all be in the message before this product is considered. */
  must: string[];
  /** Other words that point to this product. */
  tags: string[];
  /** Words a customer would normally say if they wanted this version. */
  special?: string[];
}

export const PRODUCTS: Product[] = [
  // Chicken
  { id: "thigh-bl", name: "Chicken Thigh Boneless Skinless", pack: "6x2 kg", brand: "JBQ", price: 238.9, kg: 12, packs: 6, group: "chicken-leg", must: ["thigh"], tags: ["chicken", "boneless", "skinless"] },
  { id: "leg-bl", name: "Chicken Leg Boneless", pack: "6x2 kg", brand: "JBQ", price: 189.9, kg: 12, packs: 6, group: "chicken-leg", must: ["leg"], tags: ["chicken", "boneless"] },
  { id: "leg-quarter", name: "Chicken Leg Quarter", pack: "15 kg block", price: 136.9, kg: 15, group: "chicken-leg", must: ["leg", "quarter"], tags: ["chicken", "block"] },
  { id: "breast-block", name: "Chicken Breast Block", pack: "6x2 kg", brand: "JBQ", price: 210, kg: 12, packs: 6, group: "chicken-breast", must: ["breast"], tags: ["chicken", "block"], special: ["block"] },
  { id: "breast-aurora", name: "Chicken Breast Boneless", pack: "6x2 kg", brand: "Aurora", price: 222, kg: 12, packs: 6, group: "chicken-breast", must: ["breast"], tags: ["chicken", "boneless"] },
  { id: "breast-tender", name: "Chicken Breast Tenderized", pack: "10x1 kg", brand: "Golden Fresh", price: 155.5, kg: 10, packs: 10, group: "chicken-breast", must: ["breast"], tags: ["chicken", "tenderized"], special: ["tenderized"] },
  { id: "shawarma-jbq", name: "Chicken Boneless Shawarma", pack: "10 kg", brand: "JBQ", price: 163.9, kg: 10, group: "shawarma", must: ["shawarma"], tags: ["chicken", "boneless"] },
  { id: "shawarma-dip", name: "Chicken Boneless Shawarma", pack: "4x2.5 kg", brand: "Diplomata", price: 169.9, kg: 10, packs: 4, group: "shawarma", must: ["shawarma"], tags: ["chicken", "boneless"] },
  { id: "whole-900", name: "Whole Chicken 900 g", pack: "10x900 g", brand: "Nat", price: 123, kg: 9, packs: 10, group: "whole-chicken", must: ["whole", "chicken"], tags: ["900g", "griller"] },
  { id: "whole-1000", name: "Whole Chicken 1000 g", pack: "10x1000 g", brand: "Nat", price: 131.9, kg: 10, packs: 10, group: "whole-chicken", must: ["whole", "chicken"], tags: ["1000g", "griller"] },
  { id: "whole-1100", name: "Whole Chicken 1100 g", pack: "10x1100 g", brand: "Nat", price: 140, kg: 11, packs: 10, group: "whole-chicken", must: ["whole", "chicken"], tags: ["1100g", "griller"] },
  { id: "whole-1200", name: "Whole Chicken 1200 g", pack: "10x1200 g", brand: "Nat", price: 143.9, kg: 12, packs: 10, group: "whole-chicken", must: ["whole", "chicken"], tags: ["1200g", "griller"] },
  { id: "wings-nat", name: "Chicken Wings", pack: "12x900 g", brand: "Nat", price: 244, kg: 10.8, packs: 12, group: "wings", must: ["wing"], tags: ["chicken"] },
  { id: "wings-aurora", name: "Chicken Wings", pack: "15 kg", brand: "Aurora", price: 411.9, kg: 15, group: "wings", must: ["wing"], tags: ["chicken"] },
  { id: "wings-top", name: "Chicken Wings Top", pack: "10x1 kg", price: 315.9, kg: 10, packs: 10, group: "wings", must: ["wing"], tags: ["chicken", "top"], special: ["top"] },
  { id: "wings-lower", name: "Chicken Wings Lower", pack: "10x1 kg", price: 345, kg: 10, packs: 10, group: "wings", must: ["wing"], tags: ["chicken", "lower"], special: ["lower"] },
  { id: "zinger-fillet", name: "Chicken Zinger Fillet", pack: "10x1 kg", price: 239.9, kg: 10, packs: 10, group: "zinger", must: ["zinger"], tags: ["chicken", "fillet"] },
  { id: "zinger-finger", name: "Chicken Zinger Fingers", pack: "10 kg", price: 230.5, kg: 10, group: "zinger", must: ["zinger", "finger"], tags: ["chicken"] },
  { id: "mince-chicken", name: "Chicken Mince", pack: "20x400 g", price: 60, kg: 8, packs: 20, group: "chicken-mince", must: ["mince", "chicken"], tags: [] },
  { id: "balls-chicken", name: "Chicken Balls", pack: "10x1 kg", brand: "Golden Fresh", price: 187, kg: 10, packs: 10, group: "balls", must: ["ball", "chicken"], tags: [] },

  // Beef, veal and mutton
  { id: "mince-beef-s", name: "Beef Mince", pack: "20x400 g", price: 43, kg: 8, packs: 20, group: "beef-mince", must: ["mince", "beef"], tags: ["400g"] },
  { id: "mince-beef-l", name: "Beef Mince for Restaurants", pack: "10x1 kg", brand: "Golden Fresh", price: 280.9, kg: 10, packs: 10, group: "beef-mince", must: ["mince", "beef"], tags: ["1kg", "restaurant"] },
  { id: "beef-tenderloin", name: "Beef Tenderloin Brazil", pack: "about 20 kg", price: 1988.9, kg: 20, group: "tenderloin", must: ["tenderloin"], tags: ["beef", "brazil"] },
  { id: "buffalo-tenderloin", name: "Buffalo Tenderloin Boneless", pack: "18 kg", brand: "Golden Fresh", price: 842, kg: 18, group: "tenderloin", must: ["tenderloin", "buffalo"], tags: ["boneless"] },
  { id: "beef-topside", name: "Beef Topside Brazil", pack: "about 20 kg", brand: "Friboi", price: 959, kg: 20, group: "topside", must: ["topside"], tags: ["beef", "brazil"] },
  { id: "beef-slices", name: "Beef Slices", pack: "20x900 g", brand: "Al Hilal", price: 427, kg: 18, packs: 20, group: "beef-slices", must: ["slice", "beef"], tags: [] },
  { id: "beef-sausage", name: "Beef Sausage", pack: "10x1 kg", price: 187.2, kg: 10, packs: 10, soldOut: true, group: "sausage", must: ["sausage"], tags: ["beef"] },
  { id: "beef-burger", name: "Beef Burger 100 g", pack: "10x1 kg", price: 140, kg: 10, packs: 10, group: "burger", must: ["burger"], tags: ["beef", "100g", "patty"] },
  { id: "wagyu-burger", name: "Wagyu Beef Burger", pack: "5x1 kg", price: 325.5, kg: 5, packs: 5, group: "burger", must: ["burger", "wagyu"], tags: ["beef", "patty"] },
  { id: "veg-burger", name: "Vegetable Burger", pack: "10x1 kg", price: 187, kg: 10, packs: 10, group: "burger", must: ["burger", "vegetable"], tags: ["patty"] },
  { id: "veal-leg", name: "Veal Leg Boneless", pack: "18 kg", brand: "Al Alam", price: 469.5, kg: 18, group: "veal", must: ["veal"], tags: ["leg", "boneless"] },
  { id: "mutton-leg", name: "Mutton Leg Boneless", pack: "20 kg", brand: "Fletcher", price: 1121, kg: 20, group: "mutton", must: ["mutton", "leg"], tags: ["boneless"] },
  { id: "mutton-whole", name: "Whole Mutton Carcass Tanzania", pack: "about 10 kg", price: 304, kg: 10, group: "mutton", must: ["mutton"], tags: ["whole", "carcass", "tanzania"], special: ["whole"] },
  { id: "mutton-sixway", name: "Mutton Six-Way Cut Tanzania", pack: "about 10 kg", price: 339, kg: 10, group: "mutton", must: ["mutton"], tags: ["cut", "curry", "tanzania"], special: ["cut"] },
  { id: "mince-mutton", name: "Pure Mutton Mince", pack: "10x900 g", price: 320, kg: 9, packs: 10, group: "mutton-mince", must: ["mince", "mutton"], tags: ["pure"] },
  { id: "lamb-liver", name: "Lamb Liver", pack: "12 kg", price: 252, kg: 12, group: "lamb-offal", must: ["liver"], tags: ["lamb"] },

  // Seafood
  { id: "fish-fillet", name: "Fish Fillet White", pack: "10 kg", price: 134.9, kg: 10, group: "fish", must: ["fish"], tags: ["fillet", "white"] },
  { id: "fish-finger", name: "Breaded Fish Finger", pack: "10x1 kg", price: 189.9, kg: 10, packs: 10, group: "fish", must: ["fish", "finger"], tags: ["breaded"] },
  { id: "shrimp-1115", name: "Shrimps PD Large 11/15", pack: "10x1 kg", brand: "Golden Fresh", price: 321.9, kg: 10, packs: 10, group: "shrimp", must: ["shrimp"], tags: ["11/15", "large", "pd"] },
  { id: "shrimp-1620", name: "Shrimps PD 16/20", pack: "10x1 kg", brand: "Golden Fresh", price: 304, kg: 10, packs: 10, group: "shrimp", must: ["shrimp"], tags: ["16/20", "pd", "medium"] },
  { id: "shrimp-2125", name: "Shrimps PD 21/25", pack: "10x1 kg", brand: "Golden Fresh", price: 304, kg: 10, packs: 10, group: "shrimp", must: ["shrimp"], tags: ["21/25", "pd", "medium"] },
  { id: "shrimp-2630", name: "Shrimps PD 26/30", pack: "10x1 kg", brand: "Golden Fresh", price: 285.5, kg: 10, packs: 10, group: "shrimp", must: ["shrimp"], tags: ["26/30", "small", "pd"] },
  { id: "shrimp-breaded", name: "Breaded Butterfly Shrimps", pack: "5x1 kg", price: 280.9, kg: 5, packs: 5, group: "shrimp-breaded", must: ["shrimp"], tags: ["breaded", "butterfly"], special: ["breaded", "butterfly"] },
  { id: "squid-rings", name: "Squid Rings", pack: "10x1 kg", price: 220.5, kg: 10, packs: 10, group: "squid", must: ["squid"], tags: ["ring"] },
  { id: "squid-tube", name: "Squid Tube", pack: "10x1 kg", price: 175.9, kg: 10, packs: 10, group: "squid", must: ["squid"], tags: ["tube"] },

  // Fries and snacks
  { id: "fries-6-shoe", name: "French Fries 6 mm Shoestring", pack: "4x2.5 kg", brand: "American Mark", price: 70, kg: 10, packs: 4, group: "fries", must: ["fries"], tags: ["french", "6mm", "shoestring", "potato"] },
  { id: "fries-9-gf", name: "French Fries 9 mm", pack: "4x2.5 kg", brand: "Golden Fresh", price: 57.9, kg: 10, packs: 4, group: "fries", must: ["fries"], tags: ["french", "9mm", "straight", "potato"] },
  { id: "fries-9-gc", name: "French Fries 9 mm Straight Cut", pack: "4x2.5 kg", brand: "Golden Crunch", price: 60, kg: 10, packs: 4, group: "fries", must: ["fries"], tags: ["french", "9mm", "straight", "potato"] },
  { id: "fries-9-am", name: "Straight Cut Fries 9 mm", pack: "4x2.5 kg", brand: "American Mark", price: 64, kg: 10, packs: 4, group: "fries", must: ["fries"], tags: ["french", "9mm", "straight", "potato"] },
  { id: "fries-coat-6", name: "Coated Fries 6 mm", pack: "4x2.5 kg", brand: "American Mark", price: 87.9, kg: 10, packs: 4, group: "fries", must: ["fries"], tags: ["french", "6mm", "coated", "potato"], special: ["coated"] },
  { id: "fries-coat-9", name: "Coated Fries 9 mm", pack: "4x2.5 kg", brand: "American Mark", price: 111, kg: 10, packs: 4, group: "fries", must: ["fries"], tags: ["french", "9mm", "coated", "potato"], special: ["coated"] },
  { id: "fries-crinkle", name: "Crinkle Cut Fries", pack: "4x2.5 kg", price: 81.9, kg: 10, packs: 4, group: "fries", must: ["fries", "crinkle"], tags: ["potato"] },
  { id: "fries-masala", name: "Masala Fries", pack: "5x2 kg", brand: "American Mark", price: 102.9, kg: 10, packs: 5, group: "fries", must: ["fries", "masala"], tags: ["potato"] },
  { id: "hash-brown", name: "Potato Hash Brown", pack: "4x2.5 kg", brand: "American Mark", price: 111, kg: 10, packs: 4, group: "hash", must: ["hash"], tags: ["brown", "potato"] },
  { id: "onion-rings", name: "Battered Onion Rings", pack: "6x908 g", brand: "Golden Fresh", price: 105, kg: 5.4, packs: 6, group: "onion-rings", must: ["onion", "ring"], tags: ["battered"] },
  { id: "samosa-veg", name: "Vegetable Samosa", pack: "5x1 kg", price: 87.9, kg: 5, packs: 5, group: "samosa", must: ["samosa"], tags: ["vegetable"] },
  { id: "samosa-beef", name: "Beef Samosa", pack: "5x1 kg", price: 99, kg: 5, packs: 5, group: "samosa", must: ["samosa"], tags: ["beef"] },
  { id: "samosa-cheese", name: "Cheese Samosa", pack: "5x1 kg", price: 110, kg: 5, packs: 5, group: "samosa", must: ["samosa"], tags: ["cheese"] },
  { id: "samosa-chicken", name: "Chicken Samosa", pack: "24x240 g", price: 128.9, kg: 5.76, packs: 24, group: "samosa", must: ["samosa"], tags: ["chicken"] },
  { id: "samosa-sheet", name: "Samosa Sheet Leaves", pack: "20x500 g", brand: "Baikal", price: 128.9, kg: 10, packs: 20, group: "sheets", must: ["samosa", "sheet"], tags: ["leaf", "patti"] },
  { id: "roll-veg", name: "Vegetable Spring Roll", pack: "5x1 kg", price: 87.9, kg: 5, packs: 5, group: "spring-roll", must: ["spring", "roll"], tags: ["vegetable"] },
  { id: "roll-chicken", name: "Chicken Spring Roll", pack: "24x240 g", price: 128.9, kg: 5.76, packs: 24, group: "spring-roll", must: ["spring", "roll"], tags: ["chicken"] },
  { id: "roll-cheese", name: "Cheese Spring Roll", pack: "5x1 kg", price: 111, kg: 5, packs: 5, soldOut: true, group: "spring-roll", must: ["spring", "roll"], tags: ["cheese"] },
  { id: "roll-sheet", name: "Spring Roll Sheet Leaves", pack: "30x300 g", brand: "Baikal", price: 108, kg: 9, packs: 30, group: "sheets", must: ["spring", "roll", "sheet"], tags: ["leaf", "patti"] },
  { id: "falafel", name: "Falafel", pack: "5x1 kg", price: 84.9, kg: 5, packs: 5, group: "falafel", must: ["falafel"], tags: [] },
  { id: "momo-veg", name: "Vegetable Momos", pack: "10x1 kg", price: 351, kg: 10, packs: 10, group: "momo", must: ["momo"], tags: ["vegetable"] },
  { id: "momo-paneer", name: "Paneer Momos", pack: "10x1 kg", price: 386, kg: 10, packs: 10, group: "momo", must: ["momo"], tags: ["paneer"] },

  // Vegetables, dairy and fruit
  { id: "peas-l", name: "Green Peas", pack: "4x2.5 kg", brand: "American Mark", price: 75, kg: 10, packs: 4, group: "peas", must: ["pea"], tags: ["green"] },
  { id: "peas-s", name: "Green Peas", pack: "20x400 g", brand: "American Mark", price: 59.9, kg: 8, packs: 20, group: "peas", must: ["pea"], tags: ["green", "400g"] },
  { id: "mixed-veg", name: "Mixed Vegetables", pack: "4x2.5 kg", brand: "American Mark", price: 58.9, kg: 10, packs: 4, group: "mixed-veg", must: ["mixed"], tags: ["vegetable"] },
  { id: "cauliflower", name: "Cauliflower", pack: "4x2.5 kg", brand: "Nowaco", price: 95, kg: 10, packs: 4, soldOut: true, group: "florets", must: ["cauliflower"], tags: [] },
  { id: "broccoli", name: "IQF Broccoli", pack: "4x2.5 kg", brand: "Golden Fresh", price: 126.9, kg: 10, packs: 4, soldOut: true, group: "florets", must: ["broccoli"], tags: ["iqf"] },
  { id: "corn-cob", name: "Corn on the Cob", pack: "12x4 pcs", brand: "Golden Fresh", price: 78.9, packs: 12, group: "corn", must: ["corn"], tags: ["cob", "sweet"] },
  { id: "onion-slices", name: "White Onion Slices", pack: "10x1 kg", brand: "American Mark", price: 79.9, kg: 10, packs: 10, group: "onion", must: ["onion"], tags: ["white", "slice"] },
  { id: "ginger", name: "Peeled Ginger", pack: "10x1 kg", price: 81.9, kg: 10, packs: 10, group: "ginger", must: ["ginger"], tags: ["peeled"] },
  { id: "mozzarella", name: "Shredded Mozzarella Pizza Topping", pack: "10x1 kg", brand: "Sepas", price: 156, kg: 10, packs: 10, group: "mozzarella", must: ["mozzarella"], tags: ["cheese", "pizza", "shredded", "topping"] },
  { id: "cheese-slice", name: "Yellow Cheese Slice", pack: "4x2.27 kg", brand: "American Mark", price: 298.5, kg: 9.08, packs: 4, group: "cheese-slice", must: ["cheese", "slice"], tags: ["yellow", "burger"] },
  { id: "cheese-sauce", name: "Cheese Sauce", pack: "24x500 g", brand: "American Mark", price: 294.9, kg: 12, packs: 24, group: "cheese-sauce", must: ["cheese", "sauce"], tags: [] },
  { id: "paneer", name: "Fresh Malai Paneer", pack: "10x1 kg", brand: "Golden Fresh", price: 245.9, kg: 10, packs: 10, group: "paneer", must: ["paneer"], tags: ["malai", "fresh"] },
  { id: "butter-amul-s", name: "Amul Butter Salted", pack: "20x500 g", brand: "Amul", price: 500, kg: 10, packs: 20, soldOut: true, group: "butter", must: ["butter"], tags: ["amul", "salted"] },
  { id: "butter-amul-u", name: "Amul Butter Unsalted", pack: "20x500 g", brand: "Amul", price: 500, kg: 10, packs: 20, soldOut: true, group: "butter", must: ["butter"], tags: ["amul", "unsalted"], special: ["unsalted"] },
  { id: "butter", name: "Butter Salted", pack: "20x500 g", price: 409.9, kg: 10, packs: 20, group: "butter", must: ["butter"], tags: ["salted"] },
  { id: "mango-alphonso", name: "Alphonso Mango Pulp", pack: "16x1 kg", brand: "Golden Fresh", price: 204.9, kg: 16, packs: 16, group: "mango-pulp", must: ["mango", "pulp"], tags: ["alphonso"] },
  { id: "mango-totapuri", name: "Totapuri Mango Pulp", pack: "16x1 kg", brand: "Golden Fresh", price: 117, kg: 16, packs: 16, group: "mango-pulp", must: ["mango", "pulp"], tags: ["totapuri"] },
];

export const byId = new Map(PRODUCTS.map((p) => [p.id, p]));

/** What people type on WhatsApp, mapped to the word used in the list. */
export const SYNONYMS: Record<string, string> = {
  prawn: "shrimp", jhinga: "shrimp", chemmeen: "shrimp",
  murgh: "chicken", murg: "chicken", chiken: "chicken", chkn: "chicken", chk: "chicken", kozhi: "chicken", dajaj: "chicken",
  gosht: "mutton", bakra: "mutton",
  keema: "mince", kheema: "mince", qeema: "mince", minced: "mince",
  matar: "pea", mutter: "pea", muttar: "pea",
  gobi: "cauliflower", gobhi: "cauliflower",
  aloo: "potato", pyaz: "onion", adrak: "ginger", makhan: "butter", machli: "fish", meen: "fish",
  fry: "fries", chip: "fries", ff: "fries",
  veg: "vegetable", veggie: "vegetable", vegitable: "vegetable",
  shawerma: "shawarma", shawrma: "shawarma", shwarma: "shawarma",
  bnls: "boneless", boneles: "boneless",
  mozz: "mozzarella", mozarella: "mozzarella", mozzarela: "mozzarella",
  hashbrown: "hash", calamari: "squid", dumpling: "momo", leave: "leaf",
  full: "whole", patties: "patty", buff: "buffalo",
};
