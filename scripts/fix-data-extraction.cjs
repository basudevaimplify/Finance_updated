const XLSX = require('xlsx');
const fs = require('fs');
const { drizzle } = require('drizzle-orm/neon-serverless');
const { Pool } = require('@neondatabase/serverless');
const { eq } = require('drizzle-orm');
const ws = require("ws");

// Configure Neon
const { neonConfig } = require('@neondatabase/serverless');
neonConfig.webSocketConstructor = ws;

// Import schema
const { documents, salesTransactions, purchaseTransactions, bankTransactions } = require('../shared/schema.ts');

// Database connection
if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is required');
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle({ client: pool, schema: { documents, salesTransactions, purchaseTransactions, bankTransactions } });

// Enhanced data extraction functions
function extractSalesData(filePath) {
  console.log(`Extracting sales data from: ${filePath}`);
  const workbook = XLSX.readFile(filePath);
  const worksheet = workbook.Sheets[workbook.SheetNames[0]];
  const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

  const sales = [];
  let totalSales = 0;

  // Headers are at row 2 (index 2)
  const headers = data[2] ? data[2].map(cell => String(cell || '').toLowerCase()) : [];
  console.log('Sales headers:', headers);

  // Data starts from row 4 (index 4), skip row 3 which is sub-headers
  for (let i = 4; i < data.length; i++) {
    const row = data[i];
    if (!row || row.length < 4) continue;

    const dateValue = row[0];
    const customer = String(row[1] || '').trim();
    const vchType = String(row[2] || '').trim();
    const vchNo = String(row[3] || '').trim();
    const debit = parseFloat(String(row[4] || '0')) || 0;
    const credit = parseFloat(String(row[5] || '0')) || 0;

    // Skip invalid/cancelled entries
    if (customer.toLowerCase().includes('cancelled') || customer === '') continue;

    const sale = {
      date: convertExcelDate(dateValue),
      customer: customer,
      invoiceNo: vchNo,
      amount: debit > 0 ? debit : credit,
      total: debit > 0 ? debit : credit,
      tax: 0 // Can be calculated if needed
    };

    if (sale.amount > 0) {
      sales.push(sale);
      totalSales += sale.amount;
    }
  }

  console.log(`Extracted ${sales.length} sales transactions, total: ${totalSales}`);
  return { sales, totalSales, totalTax: 0, totalAmount: totalSales };
}

function extractPurchaseData(filePath) {
  console.log(`Extracting purchase data from: ${filePath}`);
  const workbook = XLSX.readFile(filePath);
  const worksheet = workbook.Sheets[workbook.SheetNames[0]];
  const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

  const purchases = [];
  let totalPurchases = 0;

  // Headers are at row 2 (index 2)
  const headers = data[2] ? data[2].map(cell => String(cell || '').toLowerCase()) : [];
  console.log('Purchase headers:', headers);

  // Data starts from row 4 (index 4), skip row 3 which is sub-headers
  for (let i = 4; i < data.length; i++) {
    const row = data[i];
    if (!row || row.length < 4) continue;

    const dateValue = row[0];
    const vendor = String(row[1] || '').trim();
    const vchType = String(row[2] || '').trim();
    const billNo = String(row[3] || '').trim();
    const debit = parseFloat(String(row[4] || '0')) || 0;
    const credit = parseFloat(String(row[5] || '0')) || 0;

    // Skip invalid entries
    if (vendor === '' || (!debit && !credit)) continue;

    const purchase = {
      date: convertExcelDate(dateValue),
      vendor: vendor,
      billNo: billNo,
      amount: debit > 0 ? debit : credit,
      total: debit > 0 ? debit : credit,
      tax: 0 // Can be calculated if needed
    };

    if (purchase.amount > 0) {
      purchases.push(purchase);
      totalPurchases += purchase.amount;
    }
  }

  console.log(`Extracted ${purchases.length} purchase transactions, total: ${totalPurchases}`);
  return { purchases, totalPurchases, totalTax: 0, totalAmount: totalPurchases };
}

function extractBankData(filePath) {
  console.log(`Extracting bank data from: ${filePath}`);
  const workbook = XLSX.readFile(filePath);
  
  const transactions = [];
  let totalDebit = 0;
  let totalCredit = 0;

  // Process all sheets in the bank statement
  for (const sheetName of workbook.SheetNames) {
    console.log(`Processing bank sheet: ${sheetName}`);
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

    // Headers are at row 4 (index 4) for bank statements
    const headers = data[4] ? data[4].map(cell => String(cell || '').toLowerCase()) : [];
    console.log('Bank headers:', headers);

    // Data starts from row 5 (index 5)
    for (let i = 5; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length < 7) continue;

      const dateValue = row[0];
      const particulars = String(row[2] || '').trim(); // Particulars is at index 2
      const vchType = String(row[5] || '').trim();
      const vchNo = String(row[6] || '').trim();
      const debit = parseFloat(String(row[7] || '0')) || 0;
      const credit = parseFloat(String(row[8] || '0')) || 0;

      // Skip empty or invalid entries
      if (particulars === '' || (!debit && !credit)) continue;

      const transaction = {
        date: convertExcelDate(dateValue),
        description: particulars,
        debit: debit,
        credit: credit,
        balance: 0 // Could calculate running balance if needed
      };

      transactions.push(transaction);
      totalDebit += debit;
      totalCredit += credit;
    }
  }

  console.log(`Extracted ${transactions.length} bank transactions, debit: ${totalDebit}, credit: ${totalCredit}`);
  return { transactions, totalDebit, totalCredit };
}

function convertExcelDate(dateValue) {
  if (typeof dateValue === 'number') {
    // Excel date serial number to JavaScript date
    const excelDate = new Date((dateValue - 25569) * 86400 * 1000);
    return excelDate.toISOString().split('T')[0];
  } else if (dateValue) {
    return String(dateValue);
  }
  return null;
}

// Main reprocessing function using Drizzle ORM
async function reprocessDocuments() {
  try {
    console.log('Starting document reprocessing...');
    
    // Get all documents from test tenant using raw SQL first
    const result = await pool.query(
      "SELECT * FROM documents WHERE tenant_id = 'test-tenant-123' ORDER BY created_at DESC"
    );
    
    const docs = result.rows;
    console.log(`Found ${docs.length} documents to reprocess`);

    let processedCount = 0;
    let totalTransactions = 0;

    for (const doc of docs) {
      console.log(`\n--- Processing: ${doc.original_name} (${doc.document_type}) ---`);
      
      if (!fs.existsSync(doc.file_path)) {
        console.log(`❌ File not found: ${doc.file_path}`);
        continue;
      }

      try {
        // Clear existing transaction data using raw SQL for simplicity
        await pool.query("DELETE FROM sales_transactions WHERE document_id = $1", [doc.id]);
        await pool.query("DELETE FROM purchase_transactions WHERE document_id = $1", [doc.id]);
        await pool.query("DELETE FROM bank_transactions WHERE document_id = $1", [doc.id]);

        let transactionCount = 0;

        // Process based on document type
        if (doc.document_type?.toLowerCase() === 'sales_register') {
          const salesData = extractSalesData(doc.file_path);
          
          for (let i = 0; i < salesData.sales.length; i++) {
            const sale = salesData.sales[i];
            await pool.query(`
              INSERT INTO sales_transactions (id, document_id, tenant_id, invoice_number, invoice_date, customer, amount, tax_amount, total_amount)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            `, [
              `sales_${doc.id}_${i}`,
              doc.id,
              doc.tenant_id,
              sale.invoiceNo,
              sale.date,
              sale.customer,
              sale.amount,
              sale.tax || 0,
              sale.total
            ]);
          }
          transactionCount = salesData.sales.length;
          
        } else if (doc.document_type?.toLowerCase() === 'purchase_register') {
          const purchaseData = extractPurchaseData(doc.file_path);
          
          for (let i = 0; i < purchaseData.purchases.length; i++) {
            const purchase = purchaseData.purchases[i];
            await pool.query(`
              INSERT INTO purchase_transactions (id, document_id, tenant_id, bill_number, bill_date, vendor, amount, tax_amount, total_amount)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            `, [
              `purchase_${doc.id}_${i}`,
              doc.id,
              doc.tenant_id,
              purchase.billNo,
              purchase.date,
              purchase.vendor,
              purchase.amount,
              purchase.tax || 0,
              purchase.total
            ]);
          }
          transactionCount = purchaseData.purchases.length;
          
        } else if (doc.document_type?.toLowerCase() === 'bank_statement') {
          const bankData = extractBankData(doc.file_path);
          
          for (let i = 0; i < bankData.transactions.length; i++) {
            const transaction = bankData.transactions[i];
            await pool.query(`
              INSERT INTO bank_transactions (id, document_id, tenant_id, transaction_date, description, debit_amount, credit_amount, balance)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            `, [
              `bank_${doc.id}_${i}`,
              doc.id,
              doc.tenant_id,
              transaction.date,
              transaction.description,
              transaction.debit,
              transaction.credit,
              transaction.balance
            ]);
          }
          transactionCount = bankData.transactions.length;
        }

        // Update document status
        await pool.query("UPDATE documents SET status = 'processed' WHERE id = $1", [doc.id]);
        
        console.log(`✅ Processed ${doc.original_name}: ${transactionCount} transactions`);
        processedCount++;
        totalTransactions += transactionCount;
        
      } catch (error) {
        console.error(`❌ Error processing ${doc.original_name}:`, error.message);
      }
    }

    console.log(`\n🎉 Reprocessing complete!`);
    console.log(`📊 Documents processed: ${processedCount}/${docs.length}`);
    console.log(`📈 Total transactions extracted: ${totalTransactions}`);
    
  } catch (error) {
    console.error('❌ Reprocessing failed:', error);
  } finally {
    await pool.end();
  }
}

// Run the reprocessing
reprocessDocuments();