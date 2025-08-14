import {
  users,
  tenants,
  documents,
  journalEntries,
  agentJobs,
  auditTrail,
  salesTransactions,
  purchaseTransactions,
  bankTransactions,
  trialBalance,
  type User,
  type InsertUser,
  type Tenant,
  type InsertTenant,
  type Document,
  type InsertDocument,
  type JournalEntry,
  type InsertJournalEntry,
  type AgentJob,
  type InsertAgentJob,
  type AuditTrail,
  type InsertAuditTrail,
  type SalesTransaction,
  type InsertSalesTransaction,
  type PurchaseTransaction,
  type InsertPurchaseTransaction,
  type BankTransaction,
  type InsertBankTransaction,
  type TrialBalance,
  type InsertTrialBalance,
} from "@shared/schema";
import { z } from "zod";
import { db } from "./db";
import { eq, desc, and, sql, count } from "drizzle-orm";

export interface IStorage {
  // User operations (mandatory for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  getUserById(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: any): Promise<User>;
  
  // Tenant operations
  createTenant(tenant: any): Promise<Tenant>;
  getTenant(id: string): Promise<Tenant | undefined>;
  
  // Document operations
  createDocument(document: InsertDocument): Promise<Document>;
  getDocument(id: string): Promise<Document | undefined>;
  getDocumentsByTenant(tenantId: string): Promise<Document[]>;
  updateDocument(id: string, updates: Partial<InsertDocument>): Promise<Document | undefined>;
  deleteDocument(id: string): Promise<void>;
  
  // Journal entry operations
  createJournalEntry(entry: InsertJournalEntry): Promise<JournalEntry>;
  getJournalEntriesByTenant(tenantId: string): Promise<JournalEntry[]>;
  deleteJournalEntriesByDocument(documentId: string): Promise<void>;
  deleteJournalEntriesByTenant(tenantId: string): Promise<void>;
  
  // Agent job operations
  createAgentJob(job: InsertAgentJob): Promise<AgentJob>;
  getAgentJob(id: string): Promise<AgentJob | undefined>;
  
  // Transaction operations
  createSalesTransaction(transaction: InsertSalesTransaction): Promise<SalesTransaction>;
  createPurchaseTransaction(transaction: InsertPurchaseTransaction): Promise<PurchaseTransaction>;
  createBankTransaction(transaction: InsertBankTransaction): Promise<BankTransaction>;
  getSalesTransactionsByDocument(documentId: string): Promise<SalesTransaction[]>;
  getPurchaseTransactionsByDocument(documentId: string): Promise<PurchaseTransaction[]>;
  getBankTransactionsByDocument(documentId: string): Promise<BankTransaction[]>;
  deleteSalesTransactionsByDocument(documentId: string): Promise<void>;
  deletePurchaseTransactionsByDocument(documentId: string): Promise<void>;
  deleteBankTransactionsByDocument(documentId: string): Promise<void>;
  
  // Audit trail operations
  createAuditTrail(audit: InsertAuditTrail): Promise<AuditTrail>;
  getAuditTrail(tenantId: string): Promise<AuditTrail[]>;
  
  // Trial balance operations
  createTrialBalanceEntry(entry: InsertTrialBalance): Promise<TrialBalance>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    return this.getUserById(id);
  }

  async getUserById(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return result[0];
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return result[0];
  }

  async createUser(userData: any): Promise<User> {
    const user: InsertUser = {
      id: userData.id || `user_${Math.random().toString(36).substr(2, 9)}`,
      email: userData.email,
      passwordHash: userData.passwordHash,
      firstName: userData.firstName,
      lastName: userData.lastName,
      profileImageUrl: userData.profileImageUrl,
      role: userData.role || "finance_exec",
      tenantId: userData.tenantId,
      tenantRole: userData.tenantRole || "finance_exec",
      phone: userData.phone,
      isActive: userData.isActive !== undefined ? userData.isActive : true,
    };

    const result = await db.insert(users).values(user).returning();
    return result[0];
  }

  // Tenant operations
  async createTenant(tenantData: any): Promise<Tenant> {
    const tenant: InsertTenant = {
      id: tenantData.id || `tenant_${Math.random().toString(36).substr(2, 9)}`,
      companyName: tenantData.companyName,
      cin: tenantData.cin,
      gstin: tenantData.gstin,
      pan: tenantData.pan,
      registeredAddress: tenantData.registeredAddress,
      city: tenantData.city,
      state: tenantData.state,
      pinCode: tenantData.pinCode,
      phone: tenantData.phone,
      email: tenantData.email,
      website: tenantData.website,
      industryType: tenantData.industryType,
      subscriptionPlan: tenantData.subscriptionPlan || "trial",
      isActive: tenantData.isActive !== undefined ? tenantData.isActive : true,
    };

    const result = await db.insert(tenants).values(tenant).returning();
    return result[0];
  }

  async getTenant(id: string): Promise<Tenant | undefined> {
    const result = await db.select().from(tenants).where(eq(tenants.id, id)).limit(1);
    return result[0];
  }

  // Document operations
  async createDocument(documentData: InsertDocument): Promise<Document> {
    const document: InsertDocument = {
      ...documentData,
      id: documentData.id || `doc_${Math.random().toString(36).substr(2, 9)}`,
    };

    const result = await db.insert(documents).values(document).returning();
    return result[0];
  }

  async getDocument(id: string): Promise<Document | undefined> {
    const result = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
    return result[0];
  }

  async getDocumentsByTenant(tenantId: string): Promise<Document[]> {
    return db.select().from(documents).where(eq(documents.tenantId, tenantId));
  }

  async updateDocument(id: string, updates: Partial<InsertDocument>): Promise<Document | undefined> {
    const result = await db.update(documents)
      .set(updates)
      .where(eq(documents.id, id))
      .returning();
    return result[0];
  }

  async deleteDocument(id: string): Promise<void> {
    await db.delete(documents).where(eq(documents.id, id));
  }

  // Journal entry operations
  async createJournalEntry(entryData: InsertJournalEntry): Promise<JournalEntry> {
    const entry: InsertJournalEntry = {
      ...entryData,
      id: entryData.id || `journal_${Math.random().toString(36).substr(2, 9)}`,
    };

    const result = await db.insert(journalEntries).values(entry).returning();
    return result[0];
  }

  async getJournalEntriesByTenant(tenantId: string): Promise<JournalEntry[]> {
    return db.select().from(journalEntries).where(eq(journalEntries.tenantId, tenantId));
  }

  async deleteJournalEntriesByDocument(documentId: string): Promise<void> {
    await db.delete(journalEntries).where(eq(journalEntries.documentId, documentId));
  }

  async deleteJournalEntriesByTenant(tenantId: string): Promise<void> {
    await db.delete(journalEntries).where(eq(journalEntries.tenantId, tenantId));
  }

  // Agent job operations
  async createAgentJob(jobData: InsertAgentJob): Promise<AgentJob> {
    const now = new Date();
    const job: InsertAgentJob = {
      ...jobData,
      id: jobData.id || `job_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: now,
      updatedAt: now,
    };

    const result = await db.insert(agentJobs).values(job).returning();
    return result[0];
  }

  async getAgentJob(id: string): Promise<AgentJob | undefined> {
    const result = await db.select().from(agentJobs).where(eq(agentJobs.id, id)).limit(1);
    return result[0];
  }

  // Audit trail operations
  async createAuditTrail(auditData: InsertAuditTrail): Promise<AuditTrail> {
    const audit: InsertAuditTrail = {
      ...auditData,
      id: auditData.id || `audit_${Math.random().toString(36).substr(2, 9)}`,
    };

    const result = await db.insert(auditTrail).values(audit).returning();
    return result[0];
  }

  async getAuditTrail(tenantId: string): Promise<AuditTrail[]> {
    return db.select().from(auditTrail).where(eq(auditTrail.tenantId, tenantId));
  }

  // Transaction operations
  async createSalesTransaction(transactionData: InsertSalesTransaction): Promise<SalesTransaction> {
    const transaction: InsertSalesTransaction = {
      ...transactionData,
      id: transactionData.id || `sales_${Math.random().toString(36).substr(2, 9)}`,
    };

    const result = await db.insert(salesTransactions).values(transaction).returning();
    return result[0];
  }

  async createPurchaseTransaction(transactionData: InsertPurchaseTransaction): Promise<PurchaseTransaction> {
    const transaction: InsertPurchaseTransaction = {
      ...transactionData,
      id: transactionData.id || `purchase_${Math.random().toString(36).substr(2, 9)}`,
    };

    const result = await db.insert(purchaseTransactions).values(transaction).returning();
    return result[0];
  }

  async createBankTransaction(transactionData: InsertBankTransaction): Promise<BankTransaction> {
    const transaction: InsertBankTransaction = {
      ...transactionData,
      id: transactionData.id || `bank_${Math.random().toString(36).substr(2, 9)}`,
    };

    const result = await db.insert(bankTransactions).values(transaction).returning();
    return result[0];
  }

  async getSalesTransactionsByDocument(documentId: string): Promise<SalesTransaction[]> {
    return db.select().from(salesTransactions).where(eq(salesTransactions.documentId, documentId));
  }

  async getPurchaseTransactionsByDocument(documentId: string): Promise<PurchaseTransaction[]> {
    return db.select().from(purchaseTransactions).where(eq(purchaseTransactions.documentId, documentId));
  }

  async getBankTransactionsByDocument(documentId: string): Promise<BankTransaction[]> {
    return db.select().from(bankTransactions).where(eq(bankTransactions.documentId, documentId));
  }

  async deleteSalesTransactionsByDocument(documentId: string): Promise<void> {
    await db.delete(salesTransactions).where(eq(salesTransactions.documentId, documentId));
  }

  async deletePurchaseTransactionsByDocument(documentId: string): Promise<void> {
    await db.delete(purchaseTransactions).where(eq(purchaseTransactions.documentId, documentId));
  }

  async deleteBankTransactionsByDocument(documentId: string): Promise<void> {
    await db.delete(bankTransactions).where(eq(bankTransactions.documentId, documentId));
  }

  async createTrialBalanceEntry(entry: InsertTrialBalance): Promise<TrialBalance> {
    const [created] = await db.insert(trialBalance).values(entry).returning();
    return created;
  }
}

export const storage: IStorage = new DatabaseStorage();