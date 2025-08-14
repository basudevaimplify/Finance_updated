import OpenAI from "openai";
import XLSX from 'xlsx';
import fs from 'fs';

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface JournalEntry {
  date: string;
  description: string;
  reference: string;
  debitAccount: string;
  debitAccountCode?: string;
  debitAmount: number;
  creditAccount: string;
  creditAccountCode?: string;
  creditAmount: number;
  narration: string;
  documentType: 'bank' | 'purchase' | 'sales' | 'journal';
  sourceDocument: string;
}

export interface DocumentData {
  type: 'bank' | 'purchase' | 'sales' | 'journal';
  filename: string;
  data: any[];
  headers: string[];
}

export class OpenAIJournalGenerator {
  
  async readExcelFile(filePath: string): Promise<{ data: any[], headers: string[] }> {
    try {
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      
      // Convert to JSON with header row
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      
      if (jsonData.length === 0) {
        throw new Error('Excel file is empty');
      }
      
      const headers = jsonData[0] as string[];
      const data = jsonData.slice(1);
      
      return { data, headers };
    } catch (error) {
      throw new Error(`Failed to read Excel file: ${error.message}`);
    }
  }

  async processDocuments(documents: { type: string, filePath: string }[]): Promise<DocumentData[]> {
    const processedDocs: DocumentData[] = [];
    
    for (const doc of documents) {
      try {
        const { data, headers } = await this.readExcelFile(doc.filePath);
        processedDocs.push({
          type: doc.type as 'bank' | 'purchase' | 'sales' | 'journal',
          filename: doc.filePath.split('/').pop() || '',
          data,
          headers
        });
      } catch (error) {
        console.error(`Error processing ${doc.filePath}:`, error);
      }
    }
    
    return processedDocs;
  }

  async generateJournalEntries(documents: DocumentData[]): Promise<JournalEntry[]> {
    try {
      const prompt = this.createJournalPrompt(documents);
      
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are an expert Indian chartered accountant specializing in automated journal entry generation. 
            Your task is to analyze financial documents and generate accurate double-entry journal entries following Indian accounting standards.
            
            Key Requirements:
            1. Follow Indian Chart of Accounts (GL codes)
            2. Use proper Indian accounting conventions
            3. Generate intelligent narrations based on transaction context
            4. Ensure debits equal credits for each entry
            5. Use appropriate account names (Sales Account, Purchase Account, Bank Account, etc.)
            6. Include GST treatment where applicable
            7. Generate comprehensive entries covering all transaction types
            
            Return only valid JSON in the specified format.`
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.2
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      if (!result.journalEntries || !Array.isArray(result.journalEntries)) {
        throw new Error('Invalid response format from OpenAI');
      }
      
      return result.journalEntries;
      
    } catch (error) {
      console.error('OpenAI journal generation error:', error);
      throw new Error(`Failed to generate journal entries: ${error.message}`);
    }
  }

  private createJournalPrompt(documents: DocumentData[]): string {
    let prompt = `Analyze the following financial documents and generate comprehensive journal entries for an Indian company:

DOCUMENTS PROVIDED:
`;

    documents.forEach(doc => {
      prompt += `\n${doc.type.toUpperCase()} DOCUMENT (${doc.filename}):`;
      prompt += `\nHeaders: ${doc.headers.join(', ')}`;
      prompt += `\nSample Data (first 5 rows):`;
      
      const sampleData = doc.data.slice(0, 5);
      sampleData.forEach((row, idx) => {
        prompt += `\nRow ${idx + 1}: ${JSON.stringify(row)}`;
      });
      prompt += `\nTotal Rows: ${doc.data.length}\n`;
    });

    prompt += `

INSTRUCTIONS:
1. Generate journal entries for ALL transactions in ALL documents
2. For Bank statements: Create entries for receipts, payments, bank charges, interest
3. For Purchase documents: Create entries with proper GST treatment, vendor payables
4. For Sales documents: Create entries with GST output, customer receivables  
5. For Journal vouchers: Validate and recreate the manual entries
6. Use intelligent narrations that describe the business purpose
7. Include proper GL account codes where possible
8. Ensure all entries balance (Debit = Credit)

INDIAN CHART OF ACCOUNTS REFERENCE:
- Bank Account: 1001-1099
- Cash Account: 1100-1199  
- Accounts Receivable: 1200-1299
- Accounts Payable: 2000-2099
- Sales Account: 4000-4099
- Purchase Account: 5000-5099
- GST Input Tax: 1800-1899
- GST Output Tax: 2800-2899
- Interest Income: 4900-4999
- Bank Charges: 6100-6199

Return JSON in this exact format:
{
  "journalEntries": [
    {
      "date": "YYYY-MM-DD",
      "description": "Brief description of transaction",
      "reference": "Reference number/document number",
      "debitAccount": "Account Name",
      "debitAccountCode": "GL Code",
      "debitAmount": 0.00,
      "creditAccount": "Account Name", 
      "creditAccountCode": "GL Code",
      "creditAmount": 0.00,
      "narration": "Detailed business context narration",
      "documentType": "bank|purchase|sales|journal",
      "sourceDocument": "filename"
    }
  ]
}`;

    return prompt;
  }

  async validateJournalEntries(entries: JournalEntry[]): Promise<{
    isValid: boolean;
    errors: string[];
    summary: {
      totalEntries: number;
      totalDebits: number;
      totalCredits: number;
      balanceCheck: boolean;
    }
  }> {
    const errors: string[] = [];
    let totalDebits = 0;
    let totalCredits = 0;

    entries.forEach((entry, index) => {
      // Check required fields
      if (!entry.date) errors.push(`Entry ${index + 1}: Missing date`);
      if (!entry.debitAccount) errors.push(`Entry ${index + 1}: Missing debit account`);
      if (!entry.creditAccount) errors.push(`Entry ${index + 1}: Missing credit account`);
      if (!entry.debitAmount || entry.debitAmount <= 0) errors.push(`Entry ${index + 1}: Invalid debit amount`);
      if (!entry.creditAmount || entry.creditAmount <= 0) errors.push(`Entry ${index + 1}: Invalid credit amount`);
      
      // Check if debit equals credit
      if (Math.abs(entry.debitAmount - entry.creditAmount) > 0.01) {
        errors.push(`Entry ${index + 1}: Debit (${entry.debitAmount}) does not equal Credit (${entry.creditAmount})`);
      }
      
      totalDebits += entry.debitAmount || 0;
      totalCredits += entry.creditAmount || 0;
    });

    const balanceCheck = Math.abs(totalDebits - totalCredits) < 0.01;
    if (!balanceCheck) {
      errors.push(`Total debits (${totalDebits}) do not equal total credits (${totalCredits})`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      summary: {
        totalEntries: entries.length,
        totalDebits,
        totalCredits,
        balanceCheck
      }
    };
  }
}