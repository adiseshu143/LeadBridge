import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    companyName: text("company_name"),
    role: text("role").notNull().default("member"),
    defaultExportFormat: text("default_export_format").notNull().default("xlsx"),
    defaultCountry: text("default_country").notNull().default("United States"),
    defaultPaginationSize: integer("default_pagination_size")
      .notNull()
      .default(25),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("users_email_uidx").on(table.email)]
);

export const buyers = pgTable(
  "buyers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    companyName: text("company_name").notNull(),
    companyWebsite: text("company_website"),
    normalizedDomain: text("normalized_domain"),
    industry: text("industry"),
    companySize: text("company_size"),
    businessType: text("business_type"),
    country: text("country").notNull(),
    state: text("state"),
    city: text("city"),
    companyLinkedin: text("company_linkedin"),
    contactName: text("contact_name"),
    designation: text("designation"),
    department: text("department"),
    businessEmail: text("business_email"),
    normalizedEmail: text("normalized_email"),
    businessPhone: text("business_phone"),
    professionalProfile: text("professional_profile"),
    requirementTitle: text("requirement_title"),
    requirementDescription: text("requirement_description"),
    requiredSkills: text("required_skills"),
    hiringType: text("hiring_type"),
    expectedBudget: text("expected_budget"),
    currency: text("currency").default("USD"),
    openings: integer("openings"),
    priority: text("priority").notNull().default("Medium"),
    dataSource: text("data_source").notNull().default("Manual Entry"),
    sourceUrl: text("source_url"),
    verificationStatus: text("verification_status").notNull().default("Pending"),
    verificationEvidence: text("verification_evidence"),
    leadStatus: text("lead_status").notNull().default("New"),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("buyers_user_id_idx").on(table.userId),
    index("buyers_country_idx").on(table.country),
    index("buyers_industry_idx").on(table.industry),
    index("buyers_normalized_email_idx").on(table.normalizedEmail),
    index("buyers_normalized_domain_idx").on(table.normalizedDomain),
    index("buyers_lead_status_idx").on(table.leadStatus),
    index("buyers_verification_status_idx").on(table.verificationStatus),
    index("buyers_created_at_idx").on(table.createdAt),
    uniqueIndex("buyers_user_normalized_email_uidx")
      .on(table.userId, table.normalizedEmail)
      .where(sql`${table.normalizedEmail} IS NOT NULL`),
  ]
);

export const savedLists = pgTable(
  "saved_lists",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("saved_lists_user_id_idx").on(table.userId),
    uniqueIndex("saved_lists_user_name_uidx").on(table.userId, table.name),
  ]
);

export const savedListBuyers = pgTable(
  "saved_list_buyers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    listId: uuid("list_id")
      .notNull()
      .references(() => savedLists.id, { onDelete: "cascade" }),
    buyerId: uuid("buyer_id")
      .notNull()
      .references(() => buyers.id, { onDelete: "cascade" }),
    addedAt: timestamp("added_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("saved_list_buyers_list_id_idx").on(table.listId),
    index("saved_list_buyers_buyer_id_idx").on(table.buyerId),
    uniqueIndex("saved_list_buyers_list_buyer_uidx").on(
      table.listId,
      table.buyerId
    ),
  ]
);

export const importHistory = pgTable(
  "import_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    fileType: text("file_type").notNull(),
    totalRecords: integer("total_records").notNull(),
    validRecords: integer("valid_records").notNull(),
    invalidRecords: integer("invalid_records").notNull(),
    duplicateRecords: integer("duplicate_records").notNull(),
    importedRecords: integer("imported_records").notNull(),
    failedRecords: integer("failed_records").notNull(),
    duplicateStrategy: text("duplicate_strategy").notNull(),
    status: text("status").notNull(),
    errorSummary: jsonb("error_summary")
      .$type<Array<{ row: number; reason: string }>>()
      .notNull()
      .default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("import_history_user_id_idx").on(table.userId),
    index("import_history_created_at_idx").on(table.createdAt),
  ]
);

export const exportHistory = pgTable(
  "export_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    format: text("format").notNull(),
    appliedFilters: jsonb("applied_filters")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    selectedColumns: jsonb("selected_columns")
      .$type<string[]>()
      .notNull()
      .default([]),
    recordCount: integer("record_count").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("export_history_user_id_idx").on(table.userId),
    index("export_history_created_at_idx").on(table.createdAt),
  ]
);

export const activityLogs = pgTable(
  "activity_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    buyerId: uuid("buyer_id").references(() => buyers.id, {
      onDelete: "set null",
    }),
    activityType: text("activity_type").notNull(),
    recordCount: integer("record_count").notNull().default(1),
    description: text("description").notNull(),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("activity_logs_user_id_idx").on(table.userId),
    index("activity_logs_created_at_idx").on(table.createdAt),
  ]
);
