import {
  pgTable,
  text,
  timestamp,
  integer,
  numeric,
  boolean,
  uuid,
  varchar,
  pgEnum,
} from "drizzle-orm/pg-core";

export const listingTypeEnum = pgEnum("listing_type", ["rent", "sale"]);
export const listingStatusEnum = pgEnum("listing_status", [
  "active",
  "rented",
  "sold",
  "inactive",
]);

export const agents = pgTable("agents", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  phone: text("phone"),
  logoUrl: text("logo_url"),
  brandColor: varchar("brand_color", { length: 7 }).default("#3B82F6"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const listings = pgTable("listings", {
  id: uuid("id").defaultRandom().primaryKey(),
  agentId: uuid("agent_id")
    .notNull()
    .references(() => agents.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  type: listingTypeEnum("type").notNull(),
  status: listingStatusEnum("status").default("active").notNull(),
  price: integer("price").notNull(),
  currency: varchar("currency", { length: 3 }).default("ILS"),
  address: text("address").notNull(),
  neighborhood: text("neighborhood"),
  latitude: numeric("latitude", { precision: 10, scale: 7 }).notNull(),
  longitude: numeric("longitude", { precision: 10, scale: 7 }).notNull(),
  rooms: numeric("rooms", { precision: 3, scale: 1 }),
  sizeSquareMeters: integer("size_square_meters"),
  floor: integer("floor"),
  totalFloors: integer("total_floors"),
  hasElevator: boolean("has_elevator").default(false),
  hasParking: boolean("has_parking").default(false),
  hasBalcony: boolean("has_balcony").default(false),
  hasMamad: boolean("has_mamad").default(false),
  isRenovated: boolean("is_renovated").default(false),
  yearBuilt: integer("year_built"),
  availableFrom: timestamp("available_from"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const photos = pgTable("photos", {
  id: uuid("id").defaultRandom().primaryKey(),
  listingId: uuid("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  key: text("key").notNull(),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
