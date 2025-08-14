import {
  pgTable,
  text,
  integer,
  bytea,
  index,
  real,
  timestamp,
  boolean,
  serial,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table (mandatory for Replit Auth)
export const sessions = pgTable(
  "sessions",
  {
    sid: text("sid").primaryKey(),
    sess: text("sess").notNull(), // Store JSON as text
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// Tenant/Company table
export const tenants = pgTable("tenants", {
  id: text("id").primaryKey(),
  companyName: text("company_name").notNull(),
  cin: text("cin"), // Company Identification Number
  gstin: text("gstin"), // GST Identification Number
  pan: text("pan"), // PAN Number
  registeredAddress: text("registered_address"),
  city: text("city"),
  state: text("state"),
  pinCode: text("pin_code"),
  phone: text("phone"),
  email: text("email"),
  website: text("website"),
  industryType: text("industry_type"),
  subscriptionPlan: text("subscription_plan").default("trial").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User storage table (mandatory for Replit Auth)
export const users = pgTable("users", {
  id: text("id").primaryKey().notNull(),
  email: text("email"),
  passwordHash: text("password_hash"),
  firstName: text("first_name"),
  lastName: text("last_name"),
  profileImageUrl: text("profile_image_url"),
  role: text("role").default("finance_exec").notNull(),
  tenantId: text("tenant_id").references(() => tenants.id),
  tenantRole: text("tenant_role").default("finance_exec").notNull(),
  phone: text("phone"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Documents table
export const documents = pgTable("documents", {
  id: text("id").primaryKey(),
  fileName: text("file_name").notNull(),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  fileSize: integer("file_size").notNull(),
  filePath: text("file_path").notNull(),
  documentType: text("document_type"), // journal, gst, tds, trial_balance, etc.
  status: text("status").default("uploaded").notNull(), // uploaded, processing, classified, etc.
  uploadedBy: text("uploaded_by").references(() => users.id).notNull(),
  tenantId: text("tenant_id").references(() => tenants.id).notNull(),
  metadata: text("metadata"), // JSON stored as text
  extractedData: text("extracted_data"), // JSON stored as text
  validationErrors: text("validation_errors"), // JSON stored as text
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Agent jobs table
export const agentJobs = pgTable("agent_jobs", {
  id: text("id").primaryKey(),
  jobId: text("job_id").notNull(),
  agentName: text("agent_name").notNull(),
  status: text("status").default("idle").notNull(), // idle, running, completed, failed, paused
  documentId: text("document_id").references(() => documents.id),
  tenantId: text("tenant_id").references(() => tenants.id).notNull(),
  input: text("input"), // JSON stored as text
  output: text("output"), // JSON stored as text
  error: text("error"),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Journal entries table
export const journalEntries = pgTable("journal_entries", {
  id: text("id").primaryKey(),
  journalId: text("journal_id").notNull(),
  date: timestamp("date").notNull(),
  accountCode: text("account_code").notNull(),
  accountName: text("account_name").notNull(),
  debitAmount: real("debit_amount").default(0),
  creditAmount: real("credit_amount").default(0),
  narration: text("narration"),
  entity: text("entity"),
  documentId: text("document_id").references(() => documents.id),
  tenantId: text("tenant_id").references(() => tenants.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Sales transactions table
export const salesTransactions = pgTable("sales_transactions", {
  id: text("id").primaryKey(),
  documentId: text("document_id").references(() => documents.id).notNull(),
  tenantId: text("tenant_id").references(() => tenants.id).notNull(),
  invoiceNumber: text("invoice_number"),
  invoiceDate: text("invoice_date"),
  customer: text("customer"),
  amount: real("amount").default(0),
  taxAmount: real("tax_amount").default(0),
  totalAmount: real("total_amount").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Purchase transactions table
export const purchaseTransactions = pgTable("purchase_transactions", {
  id: text("id").primaryKey(),
  documentId: text("document_id").references(() => documents.id).notNull(),
  tenantId: text("tenant_id").references(() => tenants.id).notNull(),
  billNumber: text("bill_number"),
  billDate: text("bill_date"),
  vendor: text("vendor"),
  amount: real("amount").default(0),
  taxAmount: real("tax_amount").default(0),
  totalAmount: real("total_amount").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Bank transactions table
export const bankTransactions = pgTable("bank_transactions", {
  id: text("id").primaryKey(),
  documentId: text("document_id").references(() => documents.id).notNull(),
  tenantId: text("tenant_id").references(() => tenants.id).notNull(),
  transactionDate: text("transaction_date"),
  description: text("description"),
  debitAmount: real("debit_amount").default(0),
  creditAmount: real("credit_amount").default(0),
  balance: real("balance").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Trial balance table
export const trialBalance = pgTable("trial_balance", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").references(() => tenants.id).notNull(),
  accountCode: text("account_code").notNull(),
  accountName: text("account_name").notNull(),
  accountType: text("account_type").notNull(), // asset, liability, equity, revenue, expense
  debitBalance: real("debit_balance").default(0),
  creditBalance: real("credit_balance").default(0),
  periodEndDate: text("period_end_date").notNull(),
  fiscalYear: text("fiscal_year").notNull(),
  quarter: text("quarter"), // Q1, Q2, Q3, Q4
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Audit trail table
export const auditTrail = pgTable("audit_trail", {
  id: text("id").primaryKey(),
  action: text("action").notNull(),
  tableName: text("table_name").notNull(),
  recordId: text("record_id").notNull(),
  oldValues: text("old_values"), // JSON stored as text
  newValues: text("new_values"), // JSON stored as text
  userId: text("user_id").references(() => users.id).notNull(),
  tenantId: text("tenant_id").references(() => tenants.id).notNull(),
  timestamp: timestamp("timestamp").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  tenant: one(tenants, { fields: [users.tenantId], references: [tenants.id] }),
  documents: many(documents),
  journalEntries: many(journalEntries),
  auditTrail: many(auditTrail),
}));

export const tenantsRelations = relations(tenants, ({ many }) => ({
  users: many(users),
  documents: many(documents),
  journalEntries: many(journalEntries),
  auditTrail: many(auditTrail),
  salesTransactions: many(salesTransactions),
  trialBalance: many(trialBalance),
  purchaseTransactions: many(purchaseTransactions),
  bankTransactions: many(bankTransactions),
}));

export const documentsRelations = relations(documents, ({ one, many }) => ({
  uploadedByUser: one(users, { fields: [documents.uploadedBy], references: [users.id] }),
  tenant: one(tenants, { fields: [documents.tenantId], references: [tenants.id] }),
  journalEntries: many(journalEntries),
  agentJobs: many(agentJobs),
  salesTransactions: many(salesTransactions),
  purchaseTransactions: many(purchaseTransactions),
  bankTransactions: many(bankTransactions),
}));

export const journalEntriesRelations = relations(journalEntries, ({ one }) => ({
  document: one(documents, { fields: [journalEntries.documentId], references: [documents.id] }),
  tenant: one(tenants, { fields: [journalEntries.tenantId], references: [tenants.id] }),
}));

export const agentJobsRelations = relations(agentJobs, ({ one }) => ({
  document: one(documents, { fields: [agentJobs.documentId], references: [documents.id] }),
  tenant: one(tenants, { fields: [agentJobs.tenantId], references: [tenants.id] }),
}));

export const salesTransactionsRelations = relations(salesTransactions, ({ one }) => ({
  document: one(documents, { fields: [salesTransactions.documentId], references: [documents.id] }),
  tenant: one(tenants, { fields: [salesTransactions.tenantId], references: [tenants.id] }),
}));

export const purchaseTransactionsRelations = relations(purchaseTransactions, ({ one }) => ({
  document: one(documents, { fields: [purchaseTransactions.documentId], references: [documents.id] }),
  tenant: one(tenants, { fields: [purchaseTransactions.tenantId], references: [tenants.id] }),
}));

export const bankTransactionsRelations = relations(bankTransactions, ({ one }) => ({
  document: one(documents, { fields: [bankTransactions.documentId], references: [documents.id] }),
  tenant: one(tenants, { fields: [bankTransactions.tenantId], references: [tenants.id] }),
}));

export const auditTrailRelations = relations(auditTrail, ({ one }) => ({
  user: one(users, { fields: [auditTrail.userId], references: [users.id] }),
  tenant: one(tenants, { fields: [auditTrail.tenantId], references: [tenants.id] }),
}));

export const trialBalanceRelations = relations(trialBalance, ({ one }) => ({
  tenant: one(tenants, { fields: [trialBalance.tenantId], references: [tenants.id] }),
}));

// Zod schemas for validation
export const insertTenantSchema = createInsertSchema(tenants);
export const insertUserSchema = createInsertSchema(users);
export const insertDocumentSchema = createInsertSchema(documents);
export const insertJournalEntrySchema = createInsertSchema(journalEntries);
export const insertAgentJobSchema = createInsertSchema(agentJobs);
export const insertSalesTransactionSchema = createInsertSchema(salesTransactions);
export const insertPurchaseTransactionSchema = createInsertSchema(purchaseTransactions);
export const insertBankTransactionSchema = createInsertSchema(bankTransactions);
export const insertAuditTrailSchema = createInsertSchema(auditTrail);
export const insertTrialBalanceSchema = createInsertSchema(trialBalance);

// Type definitions
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Tenant = typeof tenants.$inferSelect;
export type InsertTenant = z.infer<typeof insertTenantSchema>;
export type Document = typeof documents.$inferSelect;
export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type JournalEntry = typeof journalEntries.$inferSelect;
export type InsertJournalEntry = z.infer<typeof insertJournalEntrySchema>;
export type AgentJob = typeof agentJobs.$inferSelect;
export type InsertAgentJob = z.infer<typeof insertAgentJobSchema>;
export type SalesTransaction = typeof salesTransactions.$inferSelect;
export type InsertSalesTransaction = z.infer<typeof insertSalesTransactionSchema>;
export type PurchaseTransaction = typeof purchaseTransactions.$inferSelect;
export type InsertPurchaseTransaction = z.infer<typeof insertPurchaseTransactionSchema>;
export type BankTransaction = typeof bankTransactions.$inferSelect;
export type InsertBankTransaction = z.infer<typeof insertBankTransactionSchema>;
export type AuditTrail = typeof auditTrail.$inferSelect;
export type InsertAuditTrail = z.infer<typeof insertAuditTrailSchema>;
export type TrialBalance = typeof trialBalance.$inferSelect;
export type InsertTrialBalance = z.infer<typeof insertTrialBalanceSchema>;

// Type exports
export type InsertTenant = z.infer<typeof insertTenantSchema>;
export type SelectTenant = typeof tenants.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type SelectUser = typeof users.$inferSelect;
export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type SelectDocument = typeof documents.$inferSelect;
export type InsertJournalEntry = z.infer<typeof insertJournalEntrySchema>;
export type SelectJournalEntry = typeof journalEntries.$inferSelect;
export type InsertAgentJob = z.infer<typeof insertAgentJobSchema>;
export type SelectAgentJob = typeof agentJobs.$inferSelect;
export type InsertAuditTrail = z.infer<typeof insertAuditTrailSchema>;
export type SelectAuditTrail = typeof auditTrail.$inferSelect;