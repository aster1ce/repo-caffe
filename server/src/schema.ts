import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const menuItems = sqliteTable("menu_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull().default(""),
  price: integer("price").notNull(),
  imageKey: text("image_key"),
  available: integer("available", { mode: "boolean" }).notNull().default(true),
  bestSeller: integer("best_seller", { mode: "boolean" }).notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const orders = sqliteTable("orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().default(""),
  accessToken: text("access_token").notNull().default(""),
  tableNo: integer("table_no").notNull(),
  customerName: text("customer_name").notNull().default(""),
  note: text("note").notNull().default(""),
  status: text("status", { enum: ["baru", "diproses", "siap", "selesai", "batal"] })
    .notNull()
    .default("baru"),
  total: integer("total").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const orderItems = sqliteTable("order_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id").notNull(),
  menuItemId: integer("menu_item_id"),
  name: text("name").notNull(),
  unitPrice: integer("unit_price").notNull(),
  qty: integer("qty").notNull(),
  variant: text("variant").notNull().default(""),
  note: text("note").notNull().default(""),
});

export const serviceRequests = sqliteTable("service_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tableNo: integer("table_no").notNull(),
  kind: text("kind", { enum: ["panggil", "bill"] }).notNull(),
  status: text("status", { enum: ["baru", "selesai"] }).notNull().default("baru"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  cafeName: text("cafe_name").notNull(),
  tagline: text("tagline").notNull().default(""),
  promo: text("promo").notNull().default(""),
  wifiName: text("wifi_name").notNull().default(""),
  wifiPassword: text("wifi_password").notNull().default(""),
  tableCount: integer("table_count").notNull().default(12),
});
