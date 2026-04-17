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
  index,
  uniqueIndex,
  primaryKey,
  date,
} from "drizzle-orm/pg-core";

export const listingTypeEnum = pgEnum("listing_type", ["rent", "sale"]);
export const listingStatusEnum = pgEnum("listing_status", [
  "active",
  "rented",
  "sold",
  "inactive",
]);

// ─── Enums for analytics ───────────────────────────────────────────
export const pageTypeEnum = pgEnum("page_type", [
  "agent_map",
  "listing_detail",
]);
export const interactionTypeEnum = pgEnum("interaction_type", [
  "whatsapp_click",
  "phone_click",
  "share",
  "favorite",
  "listing_click",
]);
export const deviceTypeEnum = pgEnum("device_type", [
  "mobile",
  "desktop",
  "tablet",
]);

// ─── Existing tables ───────────────────────────────────────────────
export const agents = pgTable("agents", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  phone: text("phone"),
  logoKey: text("logo_key"),
  licenseNumber: varchar("license_number", { length: 20 }).unique(),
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

// ─── Analytics: Page Views ─────────────────────────────────────────
export const pageViews = pgTable(
  "page_views",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => agents.id, { onDelete: "cascade" }),
    listingId: uuid("listing_id").references(() => listings.id, {
      onDelete: "set null",
    }),
    pageType: pageTypeEnum("page_type").notNull(),
    source: varchar("source", { length: 200 }), // utm_source or referrer
    deviceType: deviceTypeEnum("device_type"),
    timestamp: timestamp("timestamp").defaultNow().notNull(),
  },
  (table) => [
    index("page_views_agent_ts_idx").on(table.agentId, table.timestamp),
    index("page_views_listing_ts_idx").on(table.listingId, table.timestamp),
  ]
);

// ─── Analytics: Interactions ───────────────────────────────────────
export const interactions = pgTable(
  "interactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => agents.id, { onDelete: "cascade" }),
    listingId: uuid("listing_id").references(() => listings.id, {
      onDelete: "set null",
    }),
    type: interactionTypeEnum("type").notNull(),
    timestamp: timestamp("timestamp").defaultNow().notNull(),
  },
  (table) => [
    index("interactions_agent_type_ts_idx").on(
      table.agentId,
      table.type,
      table.timestamp
    ),
  ]
);

// ─── Utility transfer feature ──────────────────────────────────────
// Supported utility types. `arnona` is the Israeli municipal property tax.
export const utilityTypeEnum = pgEnum("utility_type", [
  "electricity",
  "water",
  "gas",
  "arnona",
]);

// Status machine for each utility transfer request tied to a lease.
// pending          → no action taken yet
// form_generated   → authorization PDF produced, awaiting signatures / submission
// submitted        → form sent to the provider (by tenant, agent, or our system)
// confirmed        → provider has confirmed the account is in the tenant's name
// failed           → provider rejected; see notes
export const utilityTransferStatusEnum = pgEnum("utility_transfer_status", [
  "pending",
  "form_generated",
  "submitted",
  "confirmed",
  "failed",
]);

export const leaseStatusEnum = pgEnum("lease_status", [
  "draft",
  "active",
  "ended",
  "cancelled",
]);

// Electricity market is deregulated — IEC is the default but private suppliers are common.
export const electricityProviderEnum = pgEnum("electricity_provider", [
  "iec", // חברת החשמל
  "electra_power",
  "cellcom_energy",
  "pazgas_energy",
  "hot_energy",
  "amisragas_energy",
  "bezeq_energy",
  "partner_energy",
  "other",
]);

export const gasProviderEnum = pgEnum("gas_provider", [
  "pazgas",
  "amisragas",
  "supergas",
  "dorgas",
  "other",
]);

// Tenants are lightweight — we don't require them to have a login.
// An agent creates them as part of setting up a lease.
export const tenants = pgTable(
  "tenants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => agents.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    idNumber: varchar("id_number", { length: 9 }), // Israeli teudat zehut (9 digits)
    phone: text("phone"),
    email: text("email"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("tenants_agent_idx").on(table.agentId)]
);

// A lease ties a listing to one or more tenants for a time window.
// Creating an active lease flips the listing status to "rented".
export const leases = pgTable(
  "leases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => agents.id, { onDelete: "cascade" }),
    status: leaseStatusEnum("status").default("draft").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
    monthlyRent: integer("monthly_rent"), // ILS, copied from listing on create but editable
    // UUID v4 acts as a bearer token for the tenant-facing portal.
    // Given to the tenant via WhatsApp so they can sign without an account.
    // 122 bits of entropy — effectively unguessable.
    tenantAccessToken: uuid("tenant_access_token").defaultRandom().notNull().unique(),
    // Parallel token for the landlord / outgoing-payer portal. Sent to the
    // current utility-bill holder so they can sign off on the transfer OUT
    // of their name. Every Israeli utility requires both parties' signatures.
    landlordAccessToken: uuid("landlord_access_token").defaultRandom().notNull().unique(),
    // Per-role last-read watermarks for the lease_messages thread. Each is
    // the timestamp the relevant party last opened the thread; any messages
    // with created_at > watermark (authored by another role) count as unread.
    agentLastReadAt: timestamp("agent_last_read_at"),
    tenantLastReadAt: timestamp("tenant_last_read_at"),
    landlordLastReadAt: timestamp("landlord_last_read_at"),
    // Scanned/signed lease agreement PDF. Collected once per lease and reused
    // across all provider submissions — Tel Aviv arnona and Mei Avivim both
    // require this document on every transfer. Stored as an R2 object key.
    leaseAgreementKey: text("lease_agreement_key"),
    leaseAgreementName: text("lease_agreement_name"),
    leaseAgreementMime: text("lease_agreement_mime"),
    leaseAgreementSize: integer("lease_agreement_size"),
    leaseAgreementUploadedAt: timestamp("lease_agreement_uploaded_at"),
    // Cached tenant info at moment of creation — used on generated PDFs so historical
    // authorisations stay stable even if tenant records later change.
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("leases_agent_idx").on(table.agentId),
    index("leases_listing_idx").on(table.listingId),
  ]
);

// Many-to-many so a lease can have co-tenants (common in TLV flat-shares).
export const leaseTenants = pgTable(
  "lease_tenants",
  {
    leaseId: uuid("lease_id")
      .notNull()
      .references(() => leases.id, { onDelete: "cascade" }),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    isPrimary: boolean("is_primary").default(false).notNull(),
  },
  (table) => [primaryKey({ columns: [table.leaseId, table.tenantId] })]
);

// Per-listing utility identifiers. One row per listing; created lazily the first
// time an agent visits the utilities editor or triggers a transfer.
export const listingUtilities = pgTable("listing_utilities", {
  listingId: uuid("listing_id")
    .primaryKey()
    .references(() => listings.id, { onDelete: "cascade" }),

  // Municipality name (in Hebrew) used on arnona forms. Tel Aviv-Yafo has the best online flow;
  // others will use our printable packet path.
  municipalityHe: text("municipality_he"),

  // Name currently on all the bills (often the landlord / previous tenant).
  currentPayerName: text("current_payer_name"),
  currentPayerIdNumber: varchar("current_payer_id_number", { length: 9 }),
  currentPayerPhone: text("current_payer_phone"),
  currentPayerEmail: text("current_payer_email"),

  // Electricity
  electricityProvider: electricityProviderEnum("electricity_provider"),
  electricityAccountNumber: text("electricity_account_number"),
  electricityMeterNumber: text("electricity_meter_number"),

  // Water (Mei Avivim in TLV, Hagihon in Jerusalem, etc.)
  waterCorporation: text("water_corporation"),
  waterAccountNumber: text("water_account_number"),
  waterMeterNumber: text("water_meter_number"),

  // Gas
  gasProvider: gasProviderEnum("gas_provider"),
  gasAccountNumber: text("gas_account_number"),

  // Arnona
  arnonaAccountNumber: text("arnona_account_number"),

  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Audit log of every submission packet we email out on the agent's behalf.
// Each row records what was sent, where, and whether the provider accepted
// the SMTP handoff. Retry / status-change logic hangs off this table later.
export const packetDispatchStatusEnum = pgEnum(
  "packet_dispatch_status",
  [
    // The mail provider accepted our submission (SMTP handoff succeeded).
    "sent",
    // Our request to the provider failed (bad API key, network, validation).
    "failed",
    // Provider webhook confirmed delivery into the recipient's mailbox.
    "delivered",
    // Provider webhook reported a hard bounce.
    "bounced",
    // Recipient marked the email as spam / complained.
    "complained",
  ]
);

// How the packet was delivered to the provider. Drives routing in the dispatch
// endpoint: email goes through Resend; portal runs a Playwright driver
// against the provider's actual online form.
export const packetDispatchChannelEnum = pgEnum("packet_dispatch_channel", [
  "email",
  "portal",
]);

// ─── 3-party messaging ─────────────────────────────────────────────
// Every TelAvio lease has exactly three parties — agent (realtor), tenant,
// and landlord — and a single shared thread so they can coordinate without
// dropping into WhatsApp group chats where the agent loses visibility.
export const participantRoleEnum = pgEnum("participant_role", [
  "agent",
  "tenant",
  "landlord",
]);

export const leaseMessages = pgTable(
  "lease_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    leaseId: uuid("lease_id")
      .notNull()
      .references(() => leases.id, { onDelete: "cascade" }),
    senderRole: participantRoleEnum("sender_role").notNull(),
    // Cached display name at time of posting so history survives agent/tenant
    // renames and the tenant/landlord writing from an unauthenticated token.
    senderName: text("sender_name").notNull(),
    body: text("body").notNull(),
    // Optional attachment — one-per-message for now. Image attachments render
    // inline as thumbnails; other types render as download links.
    attachmentKey: text("attachment_key"), // R2 / B2 object key
    attachmentMime: text("attachment_mime"), // e.g. "image/jpeg"
    attachmentName: text("attachment_name"), // original filename for display
    attachmentSize: integer("attachment_size"), // bytes
    // Optional utility relevance tag. NULL = "include in every utility packet"
    // (sensible default for ambiguous stuff like ID scans that every provider
    // might want). One of the utility type values = "only include in that
    // utility's submission packet". Set by the sender in the attach UI.
    attachmentTargetUtility: utilityTypeEnum("attachment_target_utility"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("lease_messages_lease_ts_idx").on(table.leaseId, table.createdAt)]
);

export const packetDispatches = pgTable(
  "packet_dispatches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    leaseId: uuid("lease_id")
      .notNull()
      .references(() => leases.id, { onDelete: "cascade" }),
    utility: utilityTypeEnum("utility").notNull(),
    // toEmail is only meaningful for channel=email dispatches. For portal
    // dispatches we store a synthetic "portal:iec" / "portal:mei-avivim"
    // marker so the dispatch history still has something stable to show.
    toEmail: text("to_email").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    // Count of files attached, and total bytes, for at-a-glance auditing.
    attachmentCount: integer("attachment_count").default(0).notNull(),
    attachmentTotalBytes: integer("attachment_total_bytes").default(0).notNull(),
    status: packetDispatchStatusEnum("status").notNull(),
    // email | portal. Defaults to email so all existing rows are backwards-compatible.
    channel: packetDispatchChannelEnum("channel").default("email").notNull(),
    providerMessageId: text("provider_message_id"), // id from Resend etc.
    // Reference number the provider's portal assigned us on successful submit
    // (e.g. IEC returns a "פנייה מספר 12345"). Used to look up the submission
    // later without re-querying the portal.
    confirmationReference: text("confirmation_reference"),
    // R2 key for the success-page screenshot captured after portal submission.
    // Kept as evidence that the submission actually went through.
    confirmationScreenshotKey: text("confirmation_screenshot_key"),
    errorMessage: text("error_message"),
    sentAt: timestamp("sent_at").defaultNow().notNull(),
  },
  (table) => [
    index("packet_dispatches_lease_idx").on(table.leaseId, table.sentAt),
  ]
);

// One row per (lease, utility). Created up-front when a lease is activated so
// the transfer hub has four cards to show, each trackable independently.
export const utilityTransfers = pgTable(
  "utility_transfers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    leaseId: uuid("lease_id")
      .notNull()
      .references(() => leases.id, { onDelete: "cascade" }),
    utility: utilityTypeEnum("utility").notNull(),
    status: utilityTransferStatusEnum("status").default("pending").notNull(),

    // Meter reading on the day of handover — required on every transfer form.
    handoverMeterReading: text("handover_meter_reading"),
    handoverDate: date("handover_date"),

    // Object key in R2 for the generated PDF (regenerated on demand if null).
    pdfKey: text("pdf_key"),
    pdfGeneratedAt: timestamp("pdf_generated_at"),

    // Tenant-drawn signature, stored as a base64 PNG data URL.
    // Kept in the same row as the transfer so re-signing one utility doesn't
    // affect the others. In practice all 4 rows share a signature on the
    // current "sign everything at once" flow, but keeping it per-row leaves
    // room for per-utility signing later.
    tenantSignaturePng: text("tenant_signature_png"),
    tenantSignedAt: timestamp("tenant_signed_at"),
    // Landlord (outgoing-payer) signature — same shape as tenant's. Both
    // parties must sign before the authorization is valid at any Israeli
    // provider. The agent can either sign as landlord themselves (if they
    // have power of attorney) or share the landlord portal link.
    landlordSignaturePng: text("landlord_signature_png"),
    landlordSignedAt: timestamp("landlord_signed_at"),

    submittedAt: timestamp("submitted_at"),
    confirmedAt: timestamp("confirmed_at"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("utility_transfers_lease_idx").on(table.leaseId),
    // Ensure a lease only ever has one row per utility type.
    uniqueIndex("utility_transfers_lease_utility_idx").on(
      table.leaseId,
      table.utility
    ),
  ]
);
