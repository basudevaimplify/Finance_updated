const XLSX = require('xlsx');
const fs = require('fs');

// Simple extraction test for the Sales file
console.log('=== TESTING SIMPLE DATA EXTRACTION ===');

const salesFile = 'uploads/d1944d449c246d7a587008b5bcad16e0';
if (fs.existsSync(salesFile)) {
  console.log('Processing Sales.xlsx...');
  const workbook = XLSX.readFile(salesFile);
  const worksheet = workbook.Sheets[workbook.SheetNames[0]];
  const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

  let totalSales = 0;
  let salesCount = 0;

  // Data starts from row 4 (index 4)
  for (let i = 4; i < data.length; i++) {
    const row = data[i];
    if (!row || row.length < 4) continue;

    const customer = String(row[1] || '').trim();
    const debit = parseFloat(String(row[4] || '0')) || 0;
    const credit = parseFloat(String(row[5] || '0')) || 0;

    // Skip invalid/cancelled entries
    if (customer.toLowerCase().includes('cancelled') || customer === '') continue;
    
    const amount = debit > 0 ? debit : credit;
    if (amount > 0) {
      salesCount++;
      totalSales += amount;
      console.log(`Sale ${salesCount}: ${customer} - Amount: ${amount}`);
    }
  }

  console.log(`Sales Summary: ${salesCount} transactions, Total: ${totalSales}`);
}

const purchaseFile = 'uploads/56892d8a056c4c2c776714a917b13438';
if (fs.existsSync(purchaseFile)) {
  console.log('\nProcessing Purchases.xlsx...');
  const workbook = XLSX.readFile(purchaseFile);
  const worksheet = workbook.Sheets[workbook.SheetNames[0]];
  const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

  let totalPurchases = 0;
  let purchaseCount = 0;

  // Data starts from row 4 (index 4)
  for (let i = 4; i < data.length; i++) {
    const row = data[i];
    if (!row || row.length < 4) continue;

    const vendor = String(row[1] || '').trim();
    const debit = parseFloat(String(row[4] || '0')) || 0;
    const credit = parseFloat(String(row[5] || '0')) || 0;

    if (vendor === '' || (!debit && !credit)) continue;
    
    const amount = debit > 0 ? debit : credit;
    if (amount > 0) {
      purchaseCount++;
      totalPurchases += amount;
      console.log(`Purchase ${purchaseCount}: ${vendor} - Amount: ${amount}`);
    }
  }

  console.log(`Purchase Summary: ${purchaseCount} transactions, Total: ${totalPurchases}`);
}

const bankFile = 'uploads/286c0647ba021918a3c0f90da9157ca1';
if (fs.existsSync(bankFile)) {
  console.log('\nProcessing Bank Statement.xlsx...');
  const workbook = XLSX.readFile(bankFile);
  
  let bankCount = 0;
  let totalDebit = 0;
  let totalCredit = 0;

  // Process first sheet only for test
  const worksheet = workbook.Sheets[workbook.SheetNames[0]];
  const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

  // Data starts from row 5 (index 5)
  for (let i = 5; i < data.length; i++) {
    const row = data[i];
    if (!row || row.length < 7) continue;

    const particulars = String(row[2] || '').trim();
    const debit = parseFloat(String(row[7] || '0')) || 0;
    const credit = parseFloat(String(row[8] || '0')) || 0;

    if (particulars === '' || (!debit && !credit)) continue;
    
    bankCount++;
    totalDebit += debit;
    totalCredit += credit;
    console.log(`Bank ${bankCount}: ${particulars} - Debit: ${debit}, Credit: ${credit}`);
  }

  console.log(`Bank Summary: ${bankCount} transactions, Debit: ${totalDebit}, Credit: ${totalCredit}`);
}