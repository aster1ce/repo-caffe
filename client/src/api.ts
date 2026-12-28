// Standalone local data layer for the Vercel build.
//
// The original Muse Space version called server actions through
// `@hatch/space-sdk` (see `server/src/actions.ts`, kept in this repo as
// the reference backend). That SDK is not published to npm, so this
// build implements the exact same action names, signatures, seed data,
// and price-recalculation logic in the browser, persisted to
// localStorage. Data therefore lives per-browser (demo hosting): menu
// edits, orders, and cashier actions work end-to-end on one device,
// but are not shared between devices. Swap this file for `fetch` calls
// to a real backend to go multi-device; the UI does not need changes.

export type MenuItem = {
  id: number;
  name: string;
  category: string;
  description: string;
  price: number;
  imageKey: string | null;
  available: boolean;
  bestSeller: boolean;
  sortOrder: number;
};

export type CafeSettings = {
  cafeName: string;
  tagline: string;
  promo: string;
  wifiName: string;
  wifiPassword: string;
  tableCount: number;
};

export type Addon = {
  key: string;
  label: string;
  price: number;
  categories: string[];
};

export type OrderStatus = "baru" | "diproses" | "siap" | "selesai" | "batal";

export type Order = {
  id: number;
  code: string;
  tableNo: number;
  customerName: string;
  note: string;
  status: OrderStatus;
  total: number;
  createdAt: string;
  items: {
    id: number;
    name: string;
    unitPrice: number;
    qty: number;
    variant: string;
    note: string;
  }[];
};

export type ServiceRequest = {
  id: number;
  tableNo: number;
  kind: "panggil" | "bill";
  status: "baru" | "selesai";
  createdAt: string;
};

type PlaceOrderLine = {
  menuItemId: number;
  qty: number;
  variant?: string;
  addonKeys?: string[];
  note?: string;
};

// Same contract the server actions exposed; `ApiResponse`/`ApiRequest`
// keep the call sites in App.tsx typed exactly as before.
export interface ActionContract {
  seedDemo: { request: Record<string, never>; response: { seeded: boolean } };
  getMenu: {
    request: Record<string, never>;
    response: { items: MenuItem[]; settings: CafeSettings; addons: Addon[] };
  };
  placeOrder: {
    request: {
      tableNo: number;
      customerName?: string;
      note?: string;
      items: PlaceOrderLine[];
    };
    response: { id: number; code: string; total: number; token: string };
  };
  listTableOrders: {
    request: { tableNo: number; tokens?: string[] };
    response: { orders: Order[] };
  };
  createServiceRequest: {
    request: { tableNo: number; kind: "panggil" | "bill" };
    response: { ok: boolean };
  };
  adminState: {
    request: Record<string, never>;
    response: { orders: Order[]; serviceRequests: ServiceRequest[] };
  };
  updateOrderStatus: {
    request: { id: number; status: OrderStatus };
    response: { ok: boolean };
  };
  resolveServiceRequest: { request: { id: number }; response: { ok: boolean } };
  upsertMenuItem: {
    request: {
      id?: number;
      name: string;
      category: string;
      description?: string;
      price: number;
      available?: boolean;
      bestSeller?: boolean;
    };
    response: { id: number };
  };
  deleteMenuItem: { request: { id: number }; response: { ok: boolean } };
  updateSettings: { request: CafeSettings; response: { ok: boolean } };
}

export type ApiResponse<_Api, K extends keyof ActionContract> =
  ActionContract[K]["response"];
export type ApiRequest<_Api, K extends keyof ActionContract> =
  ActionContract[K]["request"];

// Demo seed: identical to `server/src/actions.ts`.
const DEMO_MENU: Omit<MenuItem, "id" | "available" | "sortOrder">[] = [
  { name: "Es Kopi Susu Repo", category: "Kopi", description: "Espresso, susu segar, dan gula aren asli. Manisnya pas, kopinya tetap nendang.", price: 18000, imageKey: "kopi-susu", bestSeller: true },
  { name: "Americano", category: "Kopi", description: "Double shot espresso diseduh air dingin. Pahit bersih buat yang serius ngopi.", price: 15000, imageKey: "americano", bestSeller: false },
  { name: "Cafe Latte", category: "Kopi", description: "Espresso dengan susu steamed yang lembut, bisa panas atau dingin.", price: 20000, imageKey: "latte", bestSeller: false },
  { name: "Matcha Latte", category: "Non-Kopi", description: "Matcha premium di-whisk manual, dicampur susu segar. Creamy dan earthy.", price: 22000, imageKey: "matcha", bestSeller: true },
  { name: "Es Cokelat Klasik", category: "Non-Kopi", description: "Cokelat pekat dengan susu, disajikan dingin dengan es batu kristal.", price: 18000, imageKey: "cokelat", bestSeller: false },
  { name: "Lemon Tea", category: "Non-Kopi", description: "Teh melati, perasan lemon segar, dan daun mint. Seger banget buat siang.", price: 12000, imageKey: "lemon-tea", bestSeller: false },
  { name: "Nasi Goreng Ayam", category: "Makanan", description: "Nasi goreng bumbu dapur, ayam suwir, telur mata sapi, kerupuk, dan acar.", price: 25000, imageKey: "nasi-goreng", bestSeller: true },
  { name: "Mie Goreng Spesial", category: "Makanan", description: "Mie goreng smoky dengan ayam, bakso, telur, dan sayuran. Level pedas bebas pilih.", price: 23000, imageKey: "mie-goreng", bestSeller: false },
  { name: "Ayam Geprek Sambal Bawang", category: "Makanan", description: "Ayam crispy digeprek sambal bawang dadakan, plus nasi hangat dan lalapan.", price: 20000, imageKey: "ayam-geprek", bestSeller: true },
  { name: "Kentang Goreng", category: "Camilan", description: "Kentang goreng renyah dengan taburan garam laut, saus sambal dan mayo.", price: 15000, imageKey: "kentang", bestSeller: false },
  { name: "Pisang Goreng Keju", category: "Camilan", description: "Pisang raja goreng tepung renyah, ditaburi keju parut dan susu kental manis.", price: 16000, imageKey: "pisang-keju", bestSeller: false },
  { name: "Roti Bakar Cokelat Keju", category: "Camilan", description: "Roti bakar mentega dengan meses cokelat dan keju parut melimpah.", price: 17000, imageKey: "roti-bakar", bestSeller: false },
];

const ADDONS: Addon[] = [
  { key: "extra-shot", label: "Extra shot espresso", price: 5000, categories: ["Kopi"] },
  { key: "oat-milk", label: "Ganti oat milk", price: 6000, categories: ["Kopi", "Non-Kopi"] },
  { key: "telur", label: "Tambah telur", price: 5000, categories: ["Makanan"] },
  { key: "nasi", label: "Tambah nasi", price: 5000, categories: ["Makanan"] },
  { key: "keju", label: "Extra keju", price: 5000, categories: ["Camilan", "Makanan"] },
  { key: "saus-keju", label: "Saus keju", price: 6000, categories: ["Camilan"] },
];

const DEFAULT_SETTINGS: CafeSettings = {
  cafeName: "Repo Caffe",
  tagline: "Tempat rasa & cerita disimpan",
  promo: "Hari ini: beli 2 Es Kopi Susu Repo, gratis Kentang Goreng.",
  wifiName: "RepoCaffe_Guest",
  wifiPassword: "ngopidulu",
  tableCount: 12,
};

type StoredOrder = Order & { accessToken: string };

type LocalDb = {
  menuItems: MenuItem[];
  settings: CafeSettings;
  orders: StoredOrder[];
  serviceRequests: ServiceRequest[];
  nextMenuId: number;
  nextOrderId: number;
  nextOrderItemId: number;
  nextServiceRequestId: number;
};

const STORAGE_KEY = "repo-caffe-db-v1";

function seedDb(): LocalDb {
  return {
    menuItems: DEMO_MENU.map((m, i) => ({
      ...m,
      id: i + 1,
      available: true,
      sortOrder: i,
    })),
    settings: { ...DEFAULT_SETTINGS },
    orders: [],
    serviceRequests: [],
    nextMenuId: DEMO_MENU.length + 1,
    nextOrderId: 1,
    nextOrderItemId: 1,
    nextServiceRequestId: 1,
  };
}

function loadDb(): LocalDb {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedDb();
    const parsed = JSON.parse(raw) as Partial<LocalDb>;
    if (!Array.isArray(parsed.menuItems) || !parsed.settings) return seedDb();
    return { ...seedDb(), ...parsed } as LocalDb;
  } catch {
    return seedDb();
  }
}

function saveDb(db: LocalDb) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Storage full/blocked: keep serving from memory for this call.
  }
}

function publicOrder(order: StoredOrder): Order {
  const { accessToken: _token, ...rest } = order;
  return { ...rest, items: order.items.map((i) => ({ ...i })) };
}

const byNewest = <T extends { id: number }>(rows: T[]) =>
  [...rows].sort((a, b) => b.id - a.id);

export const api = {
  async seedDemo(
    _args: ActionContract["seedDemo"]["request"],
  ): Promise<ActionContract["seedDemo"]["response"]> {
    const existed = window.localStorage.getItem(STORAGE_KEY) !== null;
    if (!existed) saveDb(seedDb());
    return { seeded: !existed };
  },

  async getMenu(
    _args: ActionContract["getMenu"]["request"],
  ): Promise<ActionContract["getMenu"]["response"]> {
    const db = loadDb();
    saveDb(db);
    return {
      items: [...db.menuItems]
        .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
        .map((i) => ({ ...i })),
      settings: { ...db.settings },
      addons: ADDONS.map((a) => ({ ...a, categories: [...a.categories] })),
    };
  },

  async placeOrder(
    args: ActionContract["placeOrder"]["request"],
  ): Promise<ActionContract["placeOrder"]["response"]> {
    const db = loadDb();
    const byId = new Map(db.menuItems.map((m) => [m.id, m]));
    let total = 0;
    const lines = args.items.map((line) => {
      const item = byId.get(line.menuItemId);
      if (!item) throw new Error("Ada menu yang tidak ditemukan. Muat ulang halaman ya.");
      if (!item.available) throw new Error(`Maaf, ${item.name} sedang habis.`);
      const addons = (line.addonKeys ?? [])
        .map((k) => ADDONS.find((a) => a.key === k))
        .filter((a) => a !== undefined);
      const unitPrice = item.price + addons.reduce((sum, a) => sum + a.price, 0);
      total += unitPrice * line.qty;
      const variantParts = [line.variant ?? "", ...addons.map((a) => `+ ${a.label}`)].filter(Boolean);
      return {
        id: db.nextOrderItemId++,
        name: item.name,
        unitPrice,
        qty: line.qty,
        variant: variantParts.join(" · "),
        note: (line.note ?? "").trim(),
      };
    });
    const id = db.nextOrderId++;
    const code = `RC-${String(id).padStart(4, "0")}`;
    const token =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `tok-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    db.orders.push({
      id,
      code,
      tableNo: args.tableNo,
      customerName: (args.customerName ?? "").trim(),
      note: (args.note ?? "").trim(),
      status: "baru",
      total,
      createdAt: new Date().toISOString(),
      items: lines,
      accessToken: token,
    });
    saveDb(db);
    return { id, code, total, token };
  },

  async listTableOrders(
    args: ActionContract["listTableOrders"]["request"],
  ): Promise<ActionContract["listTableOrders"]["response"]> {
    const db = loadDb();
    const tokens = args.tokens ?? [];
    if (tokens.length === 0) return { orders: [] };
    return {
      orders: byNewest(db.orders)
        .filter((o) => o.tableNo === args.tableNo && tokens.includes(o.accessToken))
        .slice(0, 20)
        .map(publicOrder),
    };
  },

  async createServiceRequest(
    args: ActionContract["createServiceRequest"]["request"],
  ): Promise<ActionContract["createServiceRequest"]["response"]> {
    const db = loadDb();
    db.serviceRequests.push({
      id: db.nextServiceRequestId++,
      tableNo: args.tableNo,
      kind: args.kind,
      status: "baru",
      createdAt: new Date().toISOString(),
    });
    saveDb(db);
    return { ok: true };
  },

  // Demo hosting has no owner login: the cashier panel is open on this
  // device. The reference server version restricts it to the owner.
  async adminState(
    _args: ActionContract["adminState"]["request"],
  ): Promise<ActionContract["adminState"]["response"]> {
    const db = loadDb();
    return {
      orders: byNewest(db.orders).slice(0, 100).map(publicOrder),
      serviceRequests: byNewest(db.serviceRequests)
        .slice(0, 50)
        .map((r) => ({ ...r })),
    };
  },

  async updateOrderStatus(
    args: ActionContract["updateOrderStatus"]["request"],
  ): Promise<ActionContract["updateOrderStatus"]["response"]> {
    const db = loadDb();
    const order = db.orders.find((o) => o.id === args.id);
    if (order) order.status = args.status;
    saveDb(db);
    return { ok: true };
  },

  async resolveServiceRequest(
    args: ActionContract["resolveServiceRequest"]["request"],
  ): Promise<ActionContract["resolveServiceRequest"]["response"]> {
    const db = loadDb();
    const req = db.serviceRequests.find((r) => r.id === args.id);
    if (req) req.status = "selesai";
    saveDb(db);
    return { ok: true };
  },

  async upsertMenuItem(
    args: ActionContract["upsertMenuItem"]["request"],
  ): Promise<ActionContract["upsertMenuItem"]["response"]> {
    const db = loadDb();
    if (args.id) {
      const item = db.menuItems.find((m) => m.id === args.id);
      if (item) {
        item.name = args.name;
        item.category = args.category;
        item.description = args.description ?? "";
        item.price = args.price;
        item.available = args.available ?? true;
        item.bestSeller = args.bestSeller ?? false;
      }
      saveDb(db);
      return { id: args.id };
    }
    const id = db.nextMenuId++;
    db.menuItems.push({
      id,
      name: args.name,
      category: args.category,
      description: args.description ?? "",
      price: args.price,
      imageKey: null,
      available: args.available ?? true,
      bestSeller: args.bestSeller ?? false,
      sortOrder: db.menuItems.length,
    });
    saveDb(db);
    return { id };
  },

  async deleteMenuItem(
    args: ActionContract["deleteMenuItem"]["request"],
  ): Promise<ActionContract["deleteMenuItem"]["response"]> {
    const db = loadDb();
    db.menuItems = db.menuItems.filter((m) => m.id !== args.id);
    saveDb(db);
    return { ok: true };
  },

  async updateSettings(
    args: ActionContract["updateSettings"]["request"],
  ): Promise<ActionContract["updateSettings"]["response"]> {
    const db = loadDb();
    db.settings = { ...args };
    saveDb(db);
    return { ok: true };
  },
};
