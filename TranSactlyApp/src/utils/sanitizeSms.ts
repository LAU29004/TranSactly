/**
 * Context-Aware SMS Sanitization Utility for Edge-Device (Option A)
 *
 * Removes sensitive financial identifiers (account numbers, cards, UPI ref/UTR/RRN,
 * PRN, OTPs, available balances, personal identity info) while preserving:
 * - Transaction amount (e.g. INR 1,250.00, Rs. 500)
 * - Merchant / Counterparty names (e.g. Swiggy, Zomato, Uber, Amazon)
 * - Dates and timestamps (e.g. 04-Nov-2026, 24/10/2026)
 * - Transaction direction (debited, credited, withdrawn, spent, sent to, received from)
 * - Structural keywords required by backend NLP and classifier models.
 *
 * Fail-Closed: If sanitization cannot confidently verify that sensitive identifiers
 * were safely removed or if the message becomes invalid, returns null.
 */

export interface SanitizationResult {
  sanitizedText: string;
  isSafe: boolean;
  originalRedactedCount: number;
}

/**
 * Normalizes extra whitespace while preserving punctuation and numbers.
 */
function normalizeSpacing(text: string): string {
  return text
    .replace(/[ \t\r\f]+/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/([.,])\s*(?=\1)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Step 1: Remove OTP / One-Time Password sentences and patterns.
 */
function removeOtpAndAuthTokens(text: string): string {
  let cleaned = text;

  cleaned = cleaned.replace(
    /(?:otp|one\s*time\s*password|verification\s*code|secret\s*code|passcode)[\s:=-]+([0-9]{4,8})\b/gi,
    '[AUTH_CODE_REMOVED]'
  );

  cleaned = cleaned.replace(
    /\b(?:code|otp|pin)\s*(?:is)?\s*:?\s*([0-9]{4,8})\b/gi,
    '[AUTH_CODE_REMOVED]'
  );

  cleaned = cleaned.replace(
    /(?:do\s*not|never)\s*share\s*(?:your)?\s*(?:otp|password|pin|mpin)[^.]*(?:\.|$)/gi,
    ''
  );

  return cleaned;
}

/**
 * Step 2: Remove Account & Card Identifiers.
 * Preserves amounts and dates while neutralizing accounts.
 */
function removeAccountAndCardNumbers(text: string): string {
  let cleaned = text;

  // 1. Standalone credit/debit card 16-digit sequences (with dashes or spaces)
  cleaned = cleaned.replace(
    /\b(?:\d{4}[-\s]\d{4}[-\s]\d{4}[-\s]\d{4}|\d{16})\b/g,
    'account'
  );

  // 2. Explicit Account/Card labels followed by numbers (masked or unmasked)
  cleaned = cleaned.replace(
    /\b(?:a\/c(?:\s*no\.?)?|acct(?:\s*no\.?)?|account(?:\s*no\.?)?|card(?:\s*no\.?)?)\s*(?:ending\s*(?:with|in)?)?\s*[:#-]?\s*([xX*Nn-]{2,16}\d{2,6}|\d{4,18})\b/gi,
    'account'
  );

  // 3. Standalone card or account references: "card ending in 1234", "in A/c 5432"
  cleaned = cleaned.replace(
    /\b(?:card|a\/c|account)\s+ending\s+(?:in|with)\s+(\d{3,6})\b/gi,
    'account'
  );

  // 4. Masked account patterns like "XX1234", "XXXX-XXXX-1234", "**9988", "X9823"
  cleaned = cleaned.replace(
    /\b(?:[xX*]{2,12}[-\s]?\d{3,6})\b/g,
    'account'
  );

  // 5. Raw bank account numbers (typically 9 to 18 digits in India) NOT preceded by currency symbols
  cleaned = cleaned.replace(
    /(^|[^\d₹.,])(\d{9,18})\b/g,
    (match, prefix, digits) => {
      if (/(?:rs\.?|inr|₹|\$)\s*$/i.test(prefix)) {
        return match;
      }
      return `${prefix}[REF_REMOVED]`;
    }
  );

  return cleaned;
}

/**
 * Step 3: Remove UPI References, UTR, RRN, PRN, and Transaction IDs.
 */
function removeTransactionReferences(text: string): string {
  let cleaned = text;

  cleaned = cleaned.replace(
    /\b(?:upi\s*(?:ref(?:erence)?(?:\s*no\.?)?|txn\s*id|id)|utr(?:\s*no\.?)?|rrn(?:\s*no\.?)?|prn(?:\s*no\.?)?|txn(?:\s*id)?|ref(?:\s*no\.?)?|reference(?:\s*no\.?)?)\s*[:#-]?\s*([A-Za-z0-9]{6,25})\b/gi,
    ''
  );

  cleaned = cleaned.replace(
    /\b(?:ref|reference)\s*[:#-]?\s*\d{6,18}\b/gi,
    ''
  );

  cleaned = cleaned.replace(
    /(UPI)[/-](\d{6,18})([/-]|\s+)/gi,
    '$1-REF $3'
  );

  return cleaned;
}

/**
 * Step 4: Remove Available Balances, Ledger Balances, and Limits.
 */
function removeBalancesAndLimits(text: string): string {
  let cleaned = text;

  cleaned = cleaned.replace(
    /\b(?:avl\s*bal(?:ance)?|available\s*bal(?:ance)?|total\s*bal(?:ance)?|closing\s*bal(?:ance)?|new\s*bal(?:ance)?|clear\s*bal(?:ance)?|bal(?:ance)?)\s*(?:is|:)?\s*(?:inr|rs\.?|₹)?\s*[\d,]+(?:\.\d{1,2})?\b/gi,
    ''
  );

  cleaned = cleaned.replace(
    /\b(?:your\s+balance\s+is)\s+(?:inr|rs\.?|₹)?\s*[\d,]+(?:\.\d{1,2})?\b/gi,
    ''
  );

  cleaned = cleaned.replace(
    /\b(?:avl\s*limit|credit\s*limit)\s*(?:is|:)?\s*(?:inr|rs\.?|₹)?\s*[\d,]+(?:\.\d{1,2})?\b/gi,
    ''
  );

  return cleaned;
}

/**
 * Step 5: Remove Personal Identifiers (Phone numbers, PAN)
 */
function removePersonalIdentifiers(text: string): string {
  let cleaned = text;

  cleaned = cleaned.replace(
    /\b(?:call|sms|helpline|care|ph|phone|mobile|mo)\s*[:#-]?\s*(?:\+?91|0)?[6-9]\d{9}\b/gi,
    ''
  );

  cleaned = cleaned.replace(
    /\b(?:\+91[\-\s]?)?[6-9]\d{9}\b/g,
    '[PHONE_REMOVED]'
  );

  cleaned = cleaned.replace(
    /\b[A-Z]{5}[0-9]{4}[A-Z]{1}\b/g,
    '[PAN_REMOVED]'
  );

  return cleaned;
}

/**
 * Master sanitization routine.
 */
export function sanitizeSms(originalSms: string): string | null {
  if (!originalSms || typeof originalSms !== 'string') {
    return null;
  }

  const trimmed = originalSms.trim();
  if (trimmed.length < 10) {
    return null;
  }

  // 1. Remove OTPs and auth tokens
  let processed = removeOtpAndAuthTokens(trimmed);

  // 2. Remove balances and limits
  processed = removeBalancesAndLimits(processed);

  // 3. Remove transaction reference numbers & UTR
  processed = removeTransactionReferences(processed);

  // 4. Remove account numbers and cards
  processed = removeAccountAndCardNumbers(processed);

  // 5. Remove personal identifiers
  processed = removePersonalIdentifiers(processed);

  // Normalize spaces
  const sanitized = normalizeSpacing(processed);

  // Fail-closed validation
  if (!validateSanitizedSms(sanitized, originalSms)) {
    return null;
  }

  return sanitized;
}

/**
 * Fail-Closed Validator.
 */
export function validateSanitizedSms(
  sanitized: string,
  original: string
): boolean {
  if (!sanitized || sanitized.trim().length < 10) {
    return false;
  }

  const lower = sanitized.toLowerCase();

  // 1. Must NOT contain active OTP indicators with actual digits
  if (/\b(?:otp|one time password)\s*(?:is)?\s*:?\s*\d+/i.test(sanitized)) {
    return false;
  }

  // 2. Must NOT contain unmasked bank account numbers (9-18 consecutive digits)
  const longDigitMatches = sanitized.match(/\b\d{9,18}\b/g);
  if (longDigitMatches && longDigitMatches.length > 0) {
    for (const match of longDigitMatches) {
      const pos = sanitized.indexOf(match);
      const prefix = sanitized.slice(Math.max(0, pos - 10), pos);
      if (!/(?:rs\.?|inr|₹)\s*$/i.test(prefix)) {
        return false;
      }
    }
  }

  // 3. Must NOT contain balance remnants
  if (/\b(?:avl\s*bal|available\s*balance)\b/i.test(lower)) {
    return false;
  }

  // 4. Must retain an amount pattern
  const hasAmount =
    /(?:rs\.?|inr|₹)\s*\d+/i.test(sanitized) ||
    /\d+\s*(?:rs\.?|inr|₹)/i.test(sanitized);

  if (!hasAmount) {
    return false;
  }

  // 5. Must retain transaction direction indicator
  const hasDirection =
    lower.includes('debited') ||
    lower.includes('credited') ||
    lower.includes('withdrawn') ||
    lower.includes('sent') ||
    lower.includes('received') ||
    lower.includes('paid') ||
    lower.includes('txn');

  if (!hasDirection) {
    return false;
  }

  return true;
}
