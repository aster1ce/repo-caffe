import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import * as schema from "./schema";

// Demo cafe seed: explicitly requested demo content. Seeded once (guarded by
// the settings row); every row is editable/deletable from the admin panel.
const DEMO_MENU = [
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

const ADDONS = [
  { key: "extra-shot", label: "Extra shot espresso", price: 5000, categories: ["Kopi"] },
  { key: "oat-milk", label: "Ganti oat milk", price: 6000, categories: ["Kopi", "Non-Kopi"] },
  { key: "telur", label: "Tambah telur", price: 5000, categories: ["Makanan"] },
  { key: "nasi", label: "Tambah nasi", price: 5000, categories: ["Makanan"] },
  { key: "keju", label: "Extra keju", price: 5000, categories: ["Camilan", "Makanan"] },
  { key: "saus-keju", label: "Saus keju", price: 6000, categories: ["Camilan"] },
];

// Kasir/admin hanya untuk pemilik cafe (viewer terverifikasi), bukan pelanggan
// yang membuka halaman QR. Toggle tampilan di client bukan otorisasi.
function requireOwner(ctx: Ctx) {
  if (!ctx.viewer?.isOwner) {
    throw new Error("Panel kasir hanya bisa dibuka pemilik cafe.");
  }
}

async function ensureSeed(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const existing = await db.select().from(schema.settings).limit(1);
  if (existing.length > 0) {
    // Rebrand demo lama yang belum diubah pemilik: Kopi Senja -> Repo Caffe.
    const current = existing[0];
    // Tagline default lama (belum pernah diubah pemilik) ikut konsep baru.
    if (current && current.cafeName === "Repo Caffe" &&
        ["Ngopi santai, pesan dari meja", "Coffee · Kitchen · Space"].includes(current.tagline)) {
      await db.update(schema.settings)
        .set({ tagline: "Tempat rasa & cerita disimpan" })
        .where(eq(schema.settings.id, current.id));
    }
    if (current && current.cafeName === "Kopi Senja") {
      await db.update(schema.settings).set({
        cafeName: "Repo Caffe",
        tagline: ["Ngopi santai, pesan dari meja", "Coffee · Kitchen · Space"].includes(current.tagline) ? "Tempat rasa & cerita disimpan" : current.tagline,
        promo: current.promo.startsWith("Promo hari ini: beli 2 kopi susu")
          ? "Hari ini: beli 2 Es Kopi Susu Repo, gratis Kentang Goreng."
          : current.promo,
        wifiName: current.wifiName === "KopiSenja_Guest" ? "RepoCaffe_Guest" : current.wifiName,
        wifiPassword: current.wifiPassword === "senja123" ? "ngopidulu" : current.wifiPassword,
      }).where(eq(schema.settings.id, current.id));
      await db.update(schema.menuItems).set({ name: "Es Kopi Susu Repo" })
        .where(eq(schema.menuItems.name, "Es Kopi Susu Senja"));
    }
    return false;
  }
  await db.insert(schema.settings).values({
    id: 1,
    cafeName: "Repo Caffe",
    tagline: "Tempat rasa & cerita disimpan",
    promo: "Hari ini: beli 2 Es Kopi Susu Repo, gratis Kentang Goreng.",
    wifiName: "RepoCaffe_Guest",
    wifiPassword: "ngopidulu",
    tableCount: 12,
  });
  await db.insert(schema.menuItems).values(
    DEMO_MENU.map((m, i) => ({ ...m, available: true, sortOrder: i })),
  );
  return true;
}

const menuItemSchema = z.object({
  id: z.number(),
  name: z.string(),
  category: z.string(),
  description: z.string(),
  price: z.number(),
  imageKey: z.string().nullable(),
  available: z.boolean(),
  bestSeller: z.boolean(),
  sortOrder: z.number(),
});

const settingsSchema = z.object({
  cafeName: z.string(),
  tagline: z.string(),
  promo: z.string(),
  wifiName: z.string(),
  wifiPassword: z.string(),
  tableCount: z.number(),
});

const orderSchema = z.object({
  id: z.number(),
  code: z.string(),
  tableNo: z.number(),
  customerName: z.string(),
  note: z.string(),
  status: z.enum(["baru", "diproses", "siap", "selesai", "batal"]),
  total: z.number(),
  createdAt: z.string(),
  items: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      unitPrice: z.number(),
      qty: z.number(),
      variant: z.string(),
      note: z.string(),
    }),
  ),
});

async function loadOrders(ctx: Ctx, scope?: { tableNo: number; tokens: string[] }) {
  const db = ctx.db<typeof schema>();
  const rows = scope
    ? scope.tokens.length === 0
      ? []
      : await db.select().from(schema.orders)
          .where(and(eq(schema.orders.tableNo, scope.tableNo), inArray(schema.orders.accessToken, scope.tokens)))
          .orderBy(desc(schema.orders.id)).limit(20)
    : await db.select().from(schema.orders).orderBy(desc(schema.orders.id)).limit(100);
  const ids = rows.map((r) => r.id);
  const items = ids.length
    ? await db.select().from(schema.orderItems).where(inArray(schema.orderItems.orderId, ids)).orderBy(asc(schema.orderItems.id))
    : [];
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    tableNo: r.tableNo,
    customerName: r.customerName,
    note: r.note,
    status: r.status,
    total: r.total,
    createdAt: r.createdAt.toISOString(),
    items: items
      .filter((i) => i.orderId === r.id)
      .map((i) => ({ id: i.id, name: i.name, unitPrice: i.unitPrice, qty: i.qty, variant: i.variant, note: i.note })),
  }));
}

export const Actions = {
  seedDemo: defineAction({
    description: "Mengisi menu demo dan pengaturan cafe sekali saja bila database masih kosong.",
    request: z.object({}),
    response: z.object({ seeded: z.boolean() }),
    async handler(ctx) {
      const seeded = await ensureSeed(ctx);
      ctx.invalidateQueries();
      return { seeded };
    },
  }),

  getMenu: defineAction({
    description: "Mengambil daftar menu, pengaturan cafe, dan pilihan tambahan (add-on) untuk halaman pelanggan.",
    request: z.object({}),
    response: z.object({
      items: z.array(menuItemSchema),
      settings: settingsSchema,
      addons: z.array(
        z.object({ key: z.string(), label: z.string(), price: z.number(), categories: z.array(z.string()) }),
      ),
    }),
    async handler(ctx) {
      await ensureSeed(ctx);
      const db = ctx.db<typeof schema>();
      const items = await db.select().from(schema.menuItems).orderBy(asc(schema.menuItems.sortOrder), asc(schema.menuItems.id));
      const [s] = await db.select().from(schema.settings).limit(1);
      if (!s) throw new Error("Pengaturan cafe belum ada.");
      return {
        items: items.map((i) => ({
          id: i.id, name: i.name, category: i.category, description: i.description,
          price: i.price, imageKey: i.imageKey, available: i.available,
          bestSeller: i.bestSeller, sortOrder: i.sortOrder,
        })),
        settings: {
          cafeName: s.cafeName, tagline: s.tagline, promo: s.promo,
          wifiName: s.wifiName, wifiPassword: s.wifiPassword, tableCount: s.tableCount,
        },
        addons: ADDONS,
      };
    },
  }),

  placeOrder: defineAction({
    description: "Mengirim pesanan pelanggan dari meja ke kasir; harga dihitung ulang di server dari menu.",
    request: z.object({
      tableNo: z.number().int().min(1).max(200),
      customerName: z.string().trim().max(60).default(""),
      note: z.string().trim().max(300).default(""),
      items: z.array(
        z.object({
          menuItemId: z.number().int().positive(),
          qty: z.number().int().min(1).max(50),
          variant: z.string().trim().max(200).default(""),
          addonKeys: z.array(z.string().max(40)).max(10).default([]),
          note: z.string().trim().max(200).default(""),
        }),
      ).min(1).max(50),
    }),
    response: z.object({ id: z.number(), code: z.string(), total: z.number(), token: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const menu = await db.select().from(schema.menuItems);
      const byId = new Map(menu.map((m) => [m.id, m]));
      let total = 0;
      const lines = args.items.map((line) => {
        const item = byId.get(line.menuItemId);
        if (!item) throw new Error("Ada menu yang tidak ditemukan. Muat ulang halaman ya.");
        if (!item.available) throw new Error(`Maaf, ${item.name} sedang habis.`);
        const addons = line.addonKeys
          .map((k) => ADDONS.find((a) => a.key === k))
          .filter((a) => a !== undefined);
        const unitPrice = item.price + addons.reduce((sum, a) => sum + a.price, 0);
        total += unitPrice * line.qty;
        const variantParts = [line.variant, ...addons.map((a) => `+ ${a.label}`)].filter(Boolean);
        return {
          menuItemId: item.id,
          name: item.name,
          unitPrice,
          qty: line.qty,
          variant: variantParts.join(" · "),
          note: line.note,
        };
      });
      const token = crypto.randomUUID();
      const [order] = await db
        .insert(schema.orders)
        .values({ tableNo: args.tableNo, customerName: args.customerName, note: args.note, status: "baru", total, accessToken: token })
        .returning();
      if (!order) throw new Error("Pesanan gagal dibuat, coba lagi ya.");
      const code = `RC-${String(order.id).padStart(4, "0")}`;
      await db.update(schema.orders).set({ code }).where(eq(schema.orders.id, order.id));
      await db.insert(schema.orderItems).values(lines.map((l) => ({ ...l, orderId: order.id })));
      ctx.invalidateQueries();
      return { id: order.id, code, total, token };
    },
  }),

  listTableOrders: defineAction({
    description: "Mengambil pesanan milik pelanggan ini dari token pesanan yang diterimanya saat memesan, beserta statusnya.",
    request: z.object({
      tableNo: z.number().int().min(1).max(200),
      tokens: z.array(z.string().min(1).max(80)).max(50).default([]),
    }),
    response: z.object({ orders: z.array(orderSchema) }),
    async handler(ctx, args) {
      return { orders: await loadOrders(ctx, { tableNo: args.tableNo, tokens: args.tokens }) };
    },
  }),

  createServiceRequest: defineAction({
    description: "Mengirim panggilan pelayan atau permintaan bill dari meja ke kasir.",
    request: z.object({
      tableNo: z.number().int().min(1).max(200),
      kind: z.enum(["panggil", "bill"]),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.insert(schema.serviceRequests).values({ tableNo: args.tableNo, kind: args.kind, status: "baru" });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adminState: defineAction({
    description: "Mengambil semua pesanan dan panggilan meja untuk dashboard kasir/admin.",
    request: z.object({}),
    response: z.object({
      orders: z.array(orderSchema),
      serviceRequests: z.array(
        z.object({
          id: z.number(),
          tableNo: z.number(),
          kind: z.enum(["panggil", "bill"]),
          status: z.enum(["baru", "selesai"]),
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx) {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      const reqs = await db
        .select()
        .from(schema.serviceRequests)
        .orderBy(desc(schema.serviceRequests.id))
        .limit(50);
      return {
        orders: await loadOrders(ctx),
        serviceRequests: reqs.map((r) => ({
          id: r.id, tableNo: r.tableNo, kind: r.kind, status: r.status,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    },
  }),

  updateOrderStatus: defineAction({
    description: "Mengubah status pesanan (baru, diproses, siap, selesai, batal) dari kasir.",
    request: z.object({
      id: z.number().int().positive(),
      status: z.enum(["baru", "diproses", "siap", "selesai", "batal"]),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      await db.update(schema.orders).set({ status: args.status, updatedAt: new Date() }).where(eq(schema.orders.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  resolveServiceRequest: defineAction({
    description: "Menandai panggilan meja atau permintaan bill sebagai selesai ditangani.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      await db.update(schema.serviceRequests).set({ status: "selesai" }).where(eq(schema.serviceRequests.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  upsertMenuItem: defineAction({
    description: "Menambah atau mengubah menu (nama, kategori, harga, deskripsi, ketersediaan) dari admin.",
    request: z.object({
      id: z.number().int().positive().optional(),
      name: z.string().trim().min(1, "Nama menu wajib diisi.").max(80),
      category: z.string().trim().min(1, "Kategori wajib diisi.").max(40),
      description: z.string().trim().max(300).default(""),
      price: z.number().int().min(0).max(10000000),
      available: z.boolean().default(true),
      bestSeller: z.boolean().default(false),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      if (args.id) {
        await db
          .update(schema.menuItems)
          .set({
            name: args.name, category: args.category, description: args.description,
            price: args.price, available: args.available, bestSeller: args.bestSeller,
            updatedAt: new Date(),
          })
          .where(eq(schema.menuItems.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const existing = await db.select().from(schema.menuItems);
      const [inserted] = await db
        .insert(schema.menuItems)
        .values({
          name: args.name, category: args.category, description: args.description,
          price: args.price, available: args.available, bestSeller: args.bestSeller,
          sortOrder: existing.length,
        })
        .returning();
      if (!inserted) throw new Error("Menu gagal ditambahkan.");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  deleteMenuItem: defineAction({
    description: "Menghapus satu menu dari daftar.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      await db.delete(schema.menuItems).where(eq(schema.menuItems.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  updateSettings: defineAction({
    description: "Mengubah nama cafe, promo, info Wi-Fi, dan jumlah meja.",
    request: z.object({
      cafeName: z.string().trim().min(1, "Nama cafe wajib diisi.").max(60),
      tagline: z.string().trim().max(120).default(""),
      promo: z.string().trim().max(200).default(""),
      wifiName: z.string().trim().max(60).default(""),
      wifiPassword: z.string().trim().max(60).default(""),
      tableCount: z.number().int().min(1).max(100),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      requireOwner(ctx);
      await ensureSeed(ctx);
      const db = ctx.db<typeof schema>();
      await db.update(schema.settings).set(args).where(eq(schema.settings.id, 1));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
