const XLSX = require('xlsx');
const fs = require('fs');
const { Pool } = require('@neondatabase/serverless');
const ws = require("ws");

// Configure Neon
const { neonConfig } = require('@neondatabase/serverless');
neonConfig.webSocketConstructor = ws;

// Database connection
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

function convertExcelDate(dateValue) {
  if (typeof dateValue === 'number') {
    const excelDate = new Date((dateValue - 25569) * 86400 * 1000);
    return excelDate.toISOString().split('T')[0];
  } else if (dateValue) {
    return String(dateValue);
  }
  return null;
}

async function populateTransactionData() {
  try {
    console.log('🔄 Starting transaction data population...');

    // Get document IDs
    const docResult = await pool.query(`
      SELECT id, original_name, document_type, file_path 
      FROM documents 
      WHERE tenant_id = 'test-tenant-123' 
      AND original_name IN ('Sales.xlsx', 'Purchases.xlsx', 'Bank Statement.xlsx')
      ORDER BY original_name
    `);
    
    const docs = docResult.rows;
    console.log(`📄 Found ${docs.length} documents to process`);

    for (const doc of docs) {
      console.log(`\n--- Processing: ${doc.original_name} ---`);
      
      if (!fs.existsSync(doc.file_path)) {
        console.log(`❌ File not found: ${doc.file_path}`);
        continue;
      }

      if (doc.original_name === 'Sales.xlsx') {
        const workbook = XLSX.readFile(doc.file_path);
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

        let salesCount = 0;
        for (let i = 4; i < data.length; i++) {
          const row = data[i];
          if (!row || row.length < 4) continue;

          const dateValue = row[0];
          const customer = String(row[1] || '').trim();
          const vchNo = String(row[3] || '').trim();
          const debit = parseFloat(String(row[4] || '0')) || 0;
          const credit = parseFloat(String(row[5] || '0')) || 0;

          if (customer.toLowerCase().includes('cancelled') || customer === '') continue;
          
          const amount = debit > 0 ? debit : credit;
          if (amount > 0) {
            await pool.query(`
              INSERT INTO sales_transactions (id, document_id, tenant_id, invoice_number, invoice_date, customer, amount, tax_amount, total_amount)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            `, [
              `sales_${doc.id}_${salesCount}`,
              doc.id,
              'test-tenant-123',
              vchNo,
              convertExcelDate(dateValue),
              customer,
              amount,
              0,
              amount
            ]);
            salesCount++;
          }
        }
        console.log(`✅ Sales: ${salesCount} transactions added`);

      } else if (doc.original_name === 'Purchases.xlsx') {
        const workbook = XLSX.readFile(doc.file_path);
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

        let purchaseCount = 0;
        for (let i = 4; i < data.length; i++) {
          const row = data[i];
          if (!row || row.length < 4) continue;

          const dateValue = row[0];
          const vendor = String(row[1] || '').trim();
          const billNo = String(row[3] || '').trim();
          const debit = parseFloat(String(row[4] || '0')) || 0;
          const credit = parseFloat(String(row[5] || '0')) || 0;

          if (vendor === '' || (!debit && !credit)) continue;
          
          const amount = debit > 0 ? debit : credit;
          if (amount > 0) {
            await pool.query(`
              INSERT INTO purchase_transactions (id, document_id, tenant_id, bill_number, bill_date, vendor, amount, tax_amount, total_amount)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            `, [
              `purchase_${doc.id}_${purchaseCount}`,
              doc.id,
              'test-tenant-123',
              billNo,
              convertExcelDate(dateValue),
              vendor,
              amount,
              0,
              amount
            ]);
            purchaseCount++;
          }
        }
        console.log(`✅ Purchases: ${purchaseCount} transactions added`);

      } else if (doc.original_name === 'Bank Statement.xlsx') {
        const workbook = XLSX.readFile(doc.file_path);
        let bankCount = 0;

        // Process all sheets
        for (const sheetName of workbook.SheetNames) {
          const worksheet = workbook.Sheets[sheetName];
          const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

          for (let i = 5; i < data.length; i++) {
            const row = data[i];
            if (!row || row.length < 7) continue;

            const dateValue = row[0];
            const particulars = String(row[2] || '').trim();
            const debit = parseFloat(String(row[7] || '0')) || 0;
            const credit = parseFloat(String(row[8] || '0')) || 0;

            if (particulars === '' || (!debit && !credit)) continue;
            
            await pool.query(`
              INSERT INTO bank_transactions (id, document_id, tenant_id, transaction_date, description, debit_amount, credit_amount, balance)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            `, [
              `bank_${doc.id}_${bankCount}`,
              doc.id,
              'test-tenant-123',
              convertExcelDate(dateValue),
              particulars,
              debit,
              credit,
              0
            ]);
            bankCount++;
          }
        }
        console.log(`✅ Bank: ${bankCount} transactions added`);
      }

      // Update document status
      await pool.query("UPDATE documents SET status = 'processed' WHERE id = $1", [doc.id]);
    }

    console.log('\n🎉 Transaction data population complete!');

  } catch (error) {
    console.error('❌ Error populating data:', error);
  } finally {
    await pool.end();
  }
}

populateTransactionData();