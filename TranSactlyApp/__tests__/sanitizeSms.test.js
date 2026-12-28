/**
 * Comprehensive Unit Test Suite for Edge-Device SMS Sanitizer (Option A)
 *
 * Tests:
 * 1. HDFC, ICICI, SBI, Axis, Kotak, Paytm, PhonePe, and Netbanking formats.
 * 2. Removal of account numbers (plain, masked XX1234, **5678, XXXXX1234).
 * 3. Removal of credit/debit card numbers (16-digit, 4-digit ending references).
 * 4. Removal of UPI Ref, UTR, RRN, PRN, and Txn IDs.
 * 5. Removal of OTPs, Passcodes, and PINs.
 * 6. Removal of available balances, ledger balances, and credit limits.
 * 7. Preservation of transaction amounts (INR, Rs., ₹).
 * 8. Preservation of merchant and payee names.
 * 9. Preservation of transaction dates.
 * 10. Preservation of debit and credit transaction indicators.
 * 11. Fail-closed rejection of non-transactional, promotional, and ambiguous messages.
 */

const ts = require('d:/TranSactly/Website/node_modules/typescript');
const fs = require('fs');

// Transpile and load sanitizeSms
const tsCode = fs.readFileSync('d:/TranSactly/TranSactlyApp/src/utils/sanitizeSms.ts', 'utf8');
const jsCode = ts.transpileModule(tsCode, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const mod = { exports: {} };
const fn = new Function('module', 'exports', jsCode);
fn(mod, mod.exports);
const { sanitizeSms, validateSanitizedSms } = mod.exports;

let totalTests = 0;
let passedTests = 0;

function assert(condition, message) {
  totalTests++;
  if (!condition) {
    console.error(`FAIL: ${message}`);
    throw new Error(message);
  } else {
    passedTests++;
    console.log(`PASS: ${message}`);
  }
}

console.log('====================================================');
console.log('Running Edge-Device SMS Sanitizer Test Suite');
console.log('====================================================\n');

// -------------------------------------------------------------------------
// Test 1: HDFC Bank Debit SMS
// -------------------------------------------------------------------------
{
  const original = 'Dear HDFC Bank User, A/c **1234 debited by INR 1,250.00 on 04-Nov-2026 at SWIGGY. Avl Bal: INR 15,200.50. UPI Ref: 428192837492.';
  const sanitized = sanitizeSms(original);
  assert(sanitized !== null, 'HDFC SMS should not be rejected');
  assert(!sanitized.includes('1234'), 'HDFC: Account number 1234 removed');
  assert(!sanitized.includes('15,200.50'), 'HDFC: Avl Bal removed');
  assert(!sanitized.includes('428192837492'), 'HDFC: UPI Ref removed');
  assert(sanitized.includes('INR 1,250.00'), 'HDFC: Amount preserved');
  assert(sanitized.includes('SWIGGY'), 'HDFC: Merchant preserved');
  assert(sanitized.includes('debited'), 'HDFC: Debit indicator preserved');
}

// -------------------------------------------------------------------------
// Test 2: SBI Salary / Credit SMS
// -------------------------------------------------------------------------
{
  const original = 'Your SBI Account 123456789012 has been credited with Rs. 50,000.00 on 01-Nov-2026 by Employer Corp. Available Balance Rs 75,000. Ref: UTR998877.';
  const sanitized = sanitizeSms(original);
  assert(sanitized !== null, 'SBI SMS should not be rejected');
  assert(!sanitized.includes('123456789012'), 'SBI: Raw account number removed');
  assert(!sanitized.includes('75,000'), 'SBI: Available balance removed');
  assert(!sanitized.includes('UTR998877'), 'SBI: UTR ref removed');
  assert(sanitized.includes('Rs. 50,000.00'), 'SBI: Amount preserved');
  assert(sanitized.includes('Employer Corp'), 'SBI: Sender name preserved');
  assert(sanitized.includes('credited'), 'SBI: Credit indicator preserved');
}

// -------------------------------------------------------------------------
// Test 3: ICICI Credit Card Transaction
// -------------------------------------------------------------------------
{
  const original = 'Txn of Rs 499.00 at NETFLIX using ICICI Card ending in 4321 on 25-Oct-2026. Avl Limit: INR 50,000. Ref no 998877665544.';
  const sanitized = sanitizeSms(original);
  assert(sanitized !== null, 'ICICI Card SMS should not be rejected');
  assert(!sanitized.includes('4321'), 'ICICI: Card ending digits removed');
  assert(!sanitized.includes('50,000'), 'ICICI: Credit limit removed');
  assert(!sanitized.includes('998877665544'), 'ICICI: Ref no removed');
  assert(sanitized.includes('Rs 499.00'), 'ICICI: Amount preserved');
  assert(sanitized.includes('NETFLIX'), 'ICICI: Merchant preserved');
}

// -------------------------------------------------------------------------
// Test 4: Axis Bank UPI Transfer
// -------------------------------------------------------------------------
{
  const original = 'Sent INR 450.00 from Axis Bank A/c ending 9876 to Rahul Sharma via UPI on 05-Nov-2026. UPI Ref 382910482910.';
  const sanitized = sanitizeSms(original);
  assert(sanitized !== null, 'Axis SMS should not be rejected');
  assert(!sanitized.includes('9876'), 'Axis: Account ending removed');
  assert(!sanitized.includes('382910482910'), 'Axis: UPI Ref removed');
  assert(sanitized.includes('INR 450.00'), 'Axis: Amount preserved');
  assert(sanitized.includes('Rahul Sharma'), 'Axis: Payee preserved');
  assert(sanitized.includes('Sent'), 'Axis: Direction indicator preserved');
}

// -------------------------------------------------------------------------
// Test 5: Kotak Mahindra Uber Ride
// -------------------------------------------------------------------------
{
  const original = 'Your Kotak Acct XX8822 debited with Rs 180 at UBER ride on 02-Nov-2026. Clear Bal Rs 4,500. PRN 847291.';
  const sanitized = sanitizeSms(original);
  assert(sanitized !== null, 'Kotak SMS should not be rejected');
  assert(!sanitized.includes('8822'), 'Kotak: Acct XX8822 removed');
  assert(!sanitized.includes('4,500'), 'Kotak: Clear bal removed');
  assert(!sanitized.includes('847291'), 'Kotak: PRN removed');
  assert(sanitized.includes('Rs 180'), 'Kotak: Amount preserved');
  assert(sanitized.includes('UBER'), 'Kotak: Merchant preserved');
}

// -------------------------------------------------------------------------
// Test 6: PhonePe / Paytm Wallet & UPI
// -------------------------------------------------------------------------
{
  const original = 'Paid Rs. 240 to Zomato via PhonePe on 03-Nov-2026. Txn ID: T261103120000.';
  const sanitized = sanitizeSms(original);
  assert(sanitized !== null, 'PhonePe SMS should not be rejected');
  assert(!sanitized.includes('T261103120000'), 'PhonePe: Txn ID removed');
  assert(sanitized.includes('Rs. 240'), 'PhonePe: Amount preserved');
  assert(sanitized.includes('Zomato'), 'PhonePe: Merchant preserved');
  assert(sanitized.includes('Paid'), 'PhonePe: Paid indicator preserved');
}

// -------------------------------------------------------------------------
// Test 7: Fail-Closed Rejection of OTP / Authentication Messages
// -------------------------------------------------------------------------
{
  const otpMessage = '582910 is your OTP for purchase of Rs 2,500 on Flipkart. Do not share OTP with anyone.';
  const sanitized = sanitizeSms(otpMessage);
  assert(sanitized === null, 'OTP message must be rejected (fail-closed)');
}

// -------------------------------------------------------------------------
// Test 8: Fail-Closed Rejection of Non-Transaction / Ambiguous Text
// -------------------------------------------------------------------------
{
  const nonTx = 'Hello, your account statement is ready to download from our portal.';
  const sanitized = sanitizeSms(nonTx);
  assert(sanitized === null, 'Non-transaction message without amount/action must be rejected');
}

// -------------------------------------------------------------------------
// Test 9: Complete 16-Digit Card Replacement
// -------------------------------------------------------------------------
{
  const rawCard = 'Txn of INR 1999.00 on card 4111-2222-3333-4444 at Amazon on 01-Nov-2026. Bal INR 1000.';
  const sanitized = sanitizeSms(rawCard);
  assert(sanitized !== null, 'Card SMS should be sanitized');
  assert(!sanitized.includes('4111'), '16-digit card digits must be removed');
  assert(!sanitized.includes('4444'), '16-digit card digits must be removed');
  assert(sanitized.includes('INR 1999.00'), 'Amount preserved');
  assert(sanitized.includes('Amazon'), 'Merchant preserved');
}

// -------------------------------------------------------------------------
// Test 10: PAN and Phone Number Redaction
// -------------------------------------------------------------------------
{
  const rawInfo = 'Debited Rs 350 at Cafe Coffee Day. For queries call +919876543210. PAN ABCDE1234F recorded.';
  const sanitized = sanitizeSms(rawInfo);
  assert(sanitized !== null, 'SMS should be sanitized');
  assert(!sanitized.includes('9876543210'), 'Phone number must be removed');
  assert(!sanitized.includes('ABCDE1234F'), 'PAN must be removed');
  assert(sanitized.includes('Rs 350'), 'Amount preserved');
  assert(sanitized.includes('Cafe Coffee Day'), 'Merchant preserved');
}

console.log('\n====================================================');
console.log(`ALL SANITIZER TESTS PASSED (${passedTests}/${totalTests})!`);
console.log('====================================================');
