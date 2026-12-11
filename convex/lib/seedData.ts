import type { Doc } from "../_generated/dataModel";
import type { ToolCategory, ToolCondition } from "./constants";

// "me" is the real account passed to the seed, every other key is a demo neighbor.
export const SEED_NEIGHBORS = {
  maya: { name: "Maya Chen", isTrustedLender: true },
  carlos: { name: "Carlos Rivera", isTrustedLender: true },
  priya: { name: "Priya Patel", isTrustedLender: false },
  jonas: { name: "Jonas Weber", isTrustedLender: false },
  aisha: { name: "Aisha Okafor", isTrustedLender: true },
  liam: { name: "Liam O'Connor", isTrustedLender: false },
  sofia: { name: "Sofia Rossi", isTrustedLender: false },
  kenji: { name: "Kenji Tanaka", isTrustedLender: true },
  elena: { name: "Elena Petrova", isTrustedLender: false },
  omar: { name: "Omar Haddad", isTrustedLender: false },
  grace: { name: "Grace Kim", isTrustedLender: false },
  alexandra: {
    name: "Alexandra Konstantinopoulos-Montgomery",
    isTrustedLender: true,
  },
} as const;

export type SeedPerson = keyof typeof SEED_NEIGHBORS | "me";

interface SeedTool {
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  owner: SeedPerson;
  description: string;
  isRemoved?: boolean;
}

export const SEED_TOOLS: SeedTool[] = [
  {
    name: "Electric Hedge Trimmer",
    category: "garden",
    condition: "fair",
    owner: "me",
    description: "22-inch blade. Retired after the motor gave out.",
    isRemoved: true,
  },
  {
    name: "DeWalt 20V Cordless Drill",
    category: "power_tools",
    condition: "like_new",
    owner: "maya",
    description:
      "Includes two charged 20V batteries, charger, and a 30-piece bit set.",
  },
  {
    name: "Bosch Random Orbit Sander",
    category: "power_tools",
    condition: "good",
    owner: "carlos",
    description:
      "5-inch orbital sander with dust canister and extra 120 and 220 grit discs.",
  },
  {
    name: "Sun Joe Electric Pressure Washer",
    category: "garden",
    condition: "like_new",
    owner: "maya",
    description: "2030 PSI electric washer with 5 quick-connect spray tips.",
  },
  {
    name: "Fiskars Telescoping Tree Pruner",
    category: "garden",
    condition: "good",
    owner: "priya",
    description: "Extends up to 12 ft for high branches without a ladder.",
  },
  {
    name: "KitchenAid Artisan Stand Mixer",
    category: "kitchen",
    condition: "like_new",
    owner: "priya",
    description:
      "5-quart stainless bowl with dough hook, flat beater, and whisk.",
  },
  {
    name: "REI Half Dome 2-Person Tent",
    category: "camping",
    condition: "good",
    owner: "carlos",
    description:
      "3-season backpacking tent with footprint, rainfly, and stakes.",
  },
  {
    name: "NOCO Boost Plus Jump Starter",
    category: "automotive",
    condition: "like_new",
    owner: "carlos",
    description: "1000A portable lithium jump pack with heavy-duty clamps.",
  },
  {
    name: "Stanley 65-Piece Socket & Wrench Set",
    category: "hand_tools",
    condition: "fair",
    owner: "maya",
    description:
      "Metric and SAE sockets, 3/8-inch ratchet, and hex keys in case.",
  },
  {
    name: "Folding Utility Wagon",
    category: "other",
    condition: "good",
    owner: "grace",
    description: "Carries up to 70 kg. Folds flat into a car trunk.",
  },
  {
    name: "Hydraulic Floor Jack, 3 Ton",
    category: "automotive",
    condition: "good",
    owner: "omar",
    description: "Low-profile steel jack. Comes with two axle stands.",
  },
  {
    name: "Breville Pasta Maker",
    category: "kitchen",
    condition: "good",
    owner: "sofia",
    description: "Four cutting attachments and a drying rack.",
  },
  {
    name: "Cast Iron Raclette Grill",
    category: "kitchen",
    condition: "fair",
    owner: "jonas",
    description: "Serves eight. Wipe clean only, please no soap.",
  },
  {
    name: "Jetboil Flash Camping Stove",
    category: "camping",
    condition: "like_new",
    owner: "kenji",
    description:
      "Boils water in under two minutes. Fuel canister not included.",
  },
  {
    name: "Osprey 65L Hiking Backpack",
    category: "camping",
    condition: "good",
    owner: "elena",
    description: "Size M with adjustable torso and a rain cover.",
  },
  {
    name: "Japanese Pull Saw",
    category: "hand_tools",
    condition: "like_new",
    owner: "kenji",
    description: "Double-sided blade for rip and cross cuts.",
  },
  {
    name: "Cordless Leaf Blower",
    category: "garden",
    condition: "good",
    owner: "liam",
    description: "Quiet 40V blower. One battery lasts about 25 minutes.",
  },
  {
    name: "Portable Projector and Screen",
    category: "other",
    condition: "like_new",
    owner: "aisha",
    description:
      "1080p projector with a 100-inch folding screen and HDMI cable.",
  },
  {
    name: "Professional Rotary Hammer Drill with SDS-Plus Chisel and Masonry Bits",
    category: "power_tools",
    condition: "good",
    owner: "alexandra",
    description:
      "Heavy-duty rotary hammer for concrete, brick, and stone. The case holds the drill, a side handle, a depth stop, three chisels, and eight masonry bits from 6 to 20 mm. Please wear eye and ear protection, keep the vents clear of dust, and let the motor cool for ten minutes after every half hour of chiseling. Pickup is after 18:00 on weekdays or any time on weekends. Ring the top bell, the bottom one is broken.",
  },
  {
    name: "Tile Cutter, 24 Inch",
    category: "hand_tools",
    condition: "fair",
    owner: "omar",
    description:
      "Manual cutter for ceramic and porcelain. Wheel replaced in May.",
  },
  {
    name: "Torque Wrench",
    category: "automotive",
    condition: "like_new",
    owner: "me",
    description: "Half-inch drive, 20 to 200 Nm, calibrated this year.",
  },
  {
    name: "Aluminum Extension Ladder",
    category: "other",
    condition: "good",
    owner: "me",
    description: "Extends to 7 m. Needs a roof rack or two people to carry.",
  },
  {
    name: "Weber Go-Anywhere Grill",
    category: "camping",
    condition: "fair",
    owner: "me",
    description: "Compact charcoal grill. Return it empty and brushed.",
  },
  {
    name: "Makita Circular Saw",
    category: "power_tools",
    condition: "good",
    owner: "me",
    description: "7-1/4 inch saw with a fresh framing blade and a rip fence.",
  },
  {
    name: "Coleman 4-Person Tent",
    category: "camping",
    condition: "like_new",
    owner: "me",
    description: "Sets up in ten minutes. Two sleeping mats included.",
  },
  {
    name: "Le Creuset Dutch Oven",
    category: "kitchen",
    condition: "like_new",
    owner: "me",
    description: "5.5-quart enameled pot, great for bread and stews.",
  },
];

interface SeedLoan {
  tool: string;
  borrower: SeedPerson;
  status: Doc<"loans">["status"];
  requestedDaysAgo: number;
  start: number;
  end: number;
  notification?: "failed" | "skipped";
  reminders?: Array<{ daysAgo: number; status: "sent" | "failed" }>;
  workflowError?: boolean;
}

// start and end are day offsets from today.
export const SEED_LOANS: SeedLoan[] = [
  // Requests on my tools
  {
    tool: "Aluminum Extension Ladder",
    borrower: "maya",
    status: "returned",
    requestedDaysAgo: 60,
    start: -58,
    end: -55,
  },
  {
    tool: "Makita Circular Saw",
    borrower: "liam",
    status: "returned",
    requestedDaysAgo: 52,
    start: -50,
    end: -48,
  },
  {
    tool: "Aluminum Extension Ladder",
    borrower: "carlos",
    status: "returned",
    requestedDaysAgo: 40,
    start: -38,
    end: -36,
  },
  {
    tool: "Weber Go-Anywhere Grill",
    borrower: "sofia",
    status: "returned",
    requestedDaysAgo: 33,
    start: -31,
    end: -29,
  },
  {
    tool: "Electric Hedge Trimmer",
    borrower: "omar",
    status: "declined",
    requestedDaysAgo: 28,
    start: -25,
    end: -22,
  },
  {
    tool: "Aluminum Extension Ladder",
    borrower: "elena",
    status: "declined",
    requestedDaysAgo: 20,
    start: -18,
    end: -10,
  },
  {
    tool: "Le Creuset Dutch Oven",
    borrower: "grace",
    status: "cancelled",
    requestedDaysAgo: 15,
    start: -12,
    end: -11,
  },
  {
    tool: "Weber Go-Anywhere Grill",
    borrower: "carlos",
    status: "approved",
    requestedDaysAgo: 11,
    start: -9,
    end: -4,
    reminders: [
      { daysAgo: 3, status: "sent" },
      { daysAgo: 2, status: "sent" },
      { daysAgo: 1, status: "failed" },
    ],
  },
  {
    tool: "Makita Circular Saw",
    borrower: "priya",
    status: "approved",
    requestedDaysAgo: 3,
    start: -1,
    end: 3,
  },
  {
    tool: "Coleman 4-Person Tent",
    borrower: "maya",
    status: "approved",
    requestedDaysAgo: 2,
    start: 7,
    end: 10,
    notification: "failed",
  },
  {
    tool: "Le Creuset Dutch Oven",
    borrower: "kenji",
    status: "pending",
    requestedDaysAgo: 1.5,
    start: 2,
    end: 4,
    notification: "skipped",
  },
  {
    tool: "Coleman 4-Person Tent",
    borrower: "alexandra",
    status: "pending",
    requestedDaysAgo: 0.4,
    start: 14,
    end: 17,
  },
  {
    tool: "Le Creuset Dutch Oven",
    borrower: "aisha",
    status: "pending",
    requestedDaysAgo: 0.1,
    start: 3,
    end: 5,
  },

  // My requests
  {
    tool: "Cast Iron Raclette Grill",
    borrower: "me",
    status: "returned",
    requestedDaysAgo: 58,
    start: -56,
    end: -55,
  },
  {
    tool: "DeWalt 20V Cordless Drill",
    borrower: "me",
    status: "returned",
    requestedDaysAgo: 45,
    start: -44,
    end: -42,
  },
  {
    tool: "Japanese Pull Saw",
    borrower: "me",
    status: "returned",
    requestedDaysAgo: 36,
    start: -34,
    end: -30,
  },
  {
    tool: "Osprey 65L Hiking Backpack",
    borrower: "me",
    status: "returned",
    requestedDaysAgo: 26,
    start: -24,
    end: -20,
  },
  {
    tool: "Breville Pasta Maker",
    borrower: "me",
    status: "declined",
    requestedDaysAgo: 19,
    start: -16,
    end: -15,
  },
  {
    tool: "Cordless Leaf Blower",
    borrower: "me",
    status: "cancelled",
    requestedDaysAgo: 14,
    start: -10,
    end: -9,
  },
  {
    tool: "Tile Cutter, 24 Inch",
    borrower: "me",
    status: "approved",
    requestedDaysAgo: 10,
    start: -8,
    end: -2,
    reminders: [{ daysAgo: 1, status: "sent" }],
  },
  {
    tool: "Hydraulic Floor Jack, 3 Ton",
    borrower: "me",
    status: "declined",
    requestedDaysAgo: 6,
    start: -3,
    end: -1,
    notification: "failed",
  },
  {
    tool: "Portable Projector and Screen",
    borrower: "me",
    status: "approved",
    requestedDaysAgo: 4,
    start: 0,
    end: 2,
  },
  {
    tool: "Jetboil Flash Camping Stove",
    borrower: "me",
    status: "approved",
    requestedDaysAgo: 2.5,
    start: 5,
    end: 8,
  },
  {
    tool: "Folding Utility Wagon",
    borrower: "me",
    status: "pending",
    requestedDaysAgo: 1,
    start: 6,
    end: 6,
  },
  {
    tool: "Professional Rotary Hammer Drill with SDS-Plus Chisel and Masonry Bits",
    borrower: "me",
    status: "pending",
    requestedDaysAgo: 0.2,
    start: 9,
    end: 12,
  },

  // Loans between neighbors, visible to admins only
  {
    tool: "KitchenAid Artisan Stand Mixer",
    borrower: "maya",
    status: "returned",
    requestedDaysAgo: 10.5,
    start: -9,
    end: -7,
  },
  {
    tool: "REI Half Dome 2-Person Tent",
    borrower: "priya",
    status: "approved",
    requestedDaysAgo: 7,
    start: -5,
    end: -2,
    reminders: [{ daysAgo: 1, status: "sent" }],
    workflowError: true,
  },
  {
    tool: "Sun Joe Electric Pressure Washer",
    borrower: "carlos",
    status: "approved",
    requestedDaysAgo: 2.2,
    start: -1,
    end: 2,
  },
  {
    tool: "Bosch Random Orbit Sander",
    borrower: "jonas",
    status: "pending",
    requestedDaysAgo: 0.6,
    start: 4,
    end: 6,
  },
];
