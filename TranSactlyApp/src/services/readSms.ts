import { getUser } from './auth/userStorage';
import { secureGet, secureSet } from './secureStorage';
import { sessionGeneration } from './auth/authStorage';
import { Alert, NativeModules } from 'react-native';
import { analyzeSMS, type SanitizedSMSPayload } from './api/smsApi';
import { sanitizeSms } from '../utils/sanitizeSms';
import { Transaction } from '../types/Transaction';

const { SmsModule } = NativeModules;

export const fetchSMSMessages = async () => {
  return await SmsModule.getSMS();
};

export const getBankingSMS = async (startDate?: Date, endDate?: Date) => {
  const messages = await fetchSMSMessages();

  const filteredMessages = messages.filter((msg: any) => {
    const body = (msg.body || '').toLowerCase();

    // SMS date
    const smsDate = new Date(
      typeof msg.date === 'string' || typeof msg.date === 'number'
        ? Number(msg.date)
        : msg.date,
    );

    // Date range filtering
    const normalizedSmsDate = new Date(
      smsDate.getFullYear(),
      smsDate.getMonth(),
      smsDate.getDate(),
    );

    const normalizedStart = startDate
      ? new Date(
          startDate.getFullYear(),
          startDate.getMonth(),
          startDate.getDate(),
        )
      : null;

    const normalizedEnd = endDate
      ? new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate())
      : null;

    const isWithinRange =
      (!normalizedStart || normalizedSmsDate >= normalizedStart) &&
      (!normalizedEnd || normalizedSmsDate <= normalizedEnd);

    // Must contain amount
    const hasAmount = /(?:rs\.?|inr|₹)\s?\d+/i.test(body);

    // Must contain real transaction action
    const hasTransactionAction =
      body.includes('debited') ||
      body.includes('credited') ||
      body.includes('withdrawn') ||
      body.includes('sent') ||
      body.includes('received') ||
      body.includes('paid');

    // Must reference account/card/payment
    const hasAccountReference =
      body.includes('a/c') ||
      body.includes('account') ||
      body.includes('card') ||
      body.includes('upi');

    // Must look like real banking grammar
    const isRealTransactionGrammar =
      body.includes('debited by') ||
      body.includes('credited by') ||
      body.includes('debited from') ||
      body.includes('credited to your') ||
      body.includes('sent to') ||
      body.includes('received from') ||
      body.includes('upi payment') ||
      body.includes('txn of') ||
      body.includes('payment to');

    // OTP rejection
    const isOtp = body.includes('otp') || body.includes('one time password');

    // Promotion rejection
    const isPromotional =
      body.includes('offer') ||
      body.includes('cashback') ||
      body.includes('sale') ||
      body.includes('discount') ||
      body.includes('voucher') ||
      body.includes('coupon') ||
      body.includes('reward');

    // Spam / gambling / fake finance rejection
    const looksLikeAd =
      body.includes('welcome bonus') ||
      body.includes('claim now') ||
      body.includes('download now') ||
      body.includes('rummy') ||
      body.includes('bonus') ||
      body.includes('loan approved') ||
      body.includes('pre-approved');

    // Failed transaction rejection
    const isFailed =
      body.includes('failed') ||
      body.includes('declined') ||
      body.includes('unsuccessful');

    return (
      hasAmount &&
      hasTransactionAction &&
      hasAccountReference &&
      isRealTransactionGrammar &&
      !isOtp &&
      !isPromotional &&
      !looksLikeAd &&
      !isFailed &&
      isWithinRange
    );
  });

  // Keep latest 100 only
  return filteredMessages.slice(0, 100);
};

// READ_SMS is a device permission, not an account-specific grant.
async function confirmInbox(generation: number) {
  const user = await getUser();
  if (!user?.id || generation !== sessionGeneration()) return false;
  const key = 'sms_import_owner_v1';
  if ((await secureGet(key)) === user.id) return true;
  if (generation !== sessionGeneration()) return false;
  const consent = await new Promise<boolean>(resolve => {
    Alert.alert('Import financial messages?',
      'Only continue if this inbox belongs to ' + user.email +
      '. Sanitized messages will be linked to this account. Merchant details may be sent to an AI provider.',
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Import', onPress: () => resolve(true) },
      ], { cancelable: false });
  });
  if (!consent || generation !== sessionGeneration()) return false;
  await secureSet(key, user.id);
  return true;
}

export const parseSMSIntoTransactions = async (
  startDate?: Date,
  endDate?: Date,
): Promise<Transaction[]> => {
  try {
    const generation = sessionGeneration();
    if (!(await confirmInbox(generation)) || generation !== sessionGeneration()) return [];
    const rawSmsList = await getBankingSMS(startDate, endDate);

    // Edge Sanitization: Process immediately in memory, reject unsafe/unparseable messages,
    // and never preserve the original raw SMS string.
    const sanitizedPayloads: SanitizedSMSPayload[] = [];
    const seenDeduplication = new Set<string>();

    for (const msg of rawSmsList) {
      const rawBody = msg.body || '';
      const isoDate = new Date(Number(msg.date)).toISOString();

      // Local on-device sanitization
      const sanitized = sanitizeSms(rawBody);

      // Fail-closed requirement: If sanitization returns null, skip transmission
      if (!sanitized) {
        continue;
      }

      const dedupeKey = `${sanitized}-${isoDate}`;
      if (!seenDeduplication.has(dedupeKey)) {
        seenDeduplication.add(dedupeKey);
        sanitizedPayloads.push({
          sanitized_sms: sanitized,
          date: isoDate,
        });
      }
    }

    if (sanitizedPayloads.length === 0) {
      return [];
    }

    // Only sanitized text is transmitted to the backend
    if (sessionGeneration() !== generation) return [];
    const response = await analyzeSMS(sanitizedPayloads);
    const analyzed = response.data || [];

    // Map response to structured Transaction model (without raw SMS or text field)
    return analyzed.map((tx: any, index: number): Transaction => ({
      id: tx.id ? String(tx.id) : index.toString(),
      amount: tx.amount,
      merchant: tx.merchant,
      category: tx.category,
      intent: tx.intent || '',
      type: tx.type,
      date: tx.transaction_date,
    }));
  } catch (error) {
    return [];
  }
};
