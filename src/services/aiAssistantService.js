import { supabase, isSupabaseConfigured } from '../lib/supabaseClient.js';
import { todayIsoDate } from '../services/dairyService.js';

const TODAY_DATE = todayIsoDate();
const CURRENT_MONTH_KEY = TODAY_DATE.slice(0, 7);

/**
 * Deterministic, strictly grounded query responder used when the Supabase
 * Edge Function / external AI provider is not connected.
 * Never fabricates customer records or financial figures.
 */
export function answerFromGroundedData(question, context) {
  const raw = (question || '').trim();
  if (!raw) {
    throw new Error('Please enter a question for the AI Dairy Assistant.');
  }

  const q = raw.toLowerCase();
  const {
    customers = [],
    pauses = [],
    todaysDeliveries = [],
    allMonthlyBills = [],
    adminMetrics = {},
    selectedMonthKey = CURRENT_MONTH_KEY,
  } = context;

  if (customers.length === 0) {
    return {
      source: 'grounded-local',
      answer:
        'No customer or delivery records are currently available in the database to answer this question.',
    };
  }

  const monthBills = allMonthlyBills.filter(
    (b) => b.monthKey === selectedMonthKey
  );
  const monthLabel =
    monthBills[0]?.month ||
    new Date(`${selectedMonthKey}-01T00:00:00`).toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
    });

  // 1. Check if the question asks about a specific customer by name
  const matchedCustomer = customers.find((c) =>
    q.includes(c.name.toLowerCase())
  );

  // Detect possessive/named customer queries for someone NOT in database (e.g. "Elon Musk's milk bill")
  if (!matchedCustomer) {
    const possessiveMatch = raw.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)'s\b/);
    if (
      possessiveMatch &&
      !['month', 'today', 'dairy', 'system'].includes(
        possessiveMatch[1].toLowerCase()
      )
    ) {
      return {
        source: 'grounded-local',
        answer: `No matching data found: customer "${possessiveMatch[1]}" does not exist in the current database records.`,
      };
    }
  }

  if (matchedCustomer) {
    const custBill = monthBills.find(
      (b) => b.customerId === matchedCustomer.id
    );
    const custPauses = pauses.filter(
      (p) => p.customerId === matchedCustomer.id
    );
    const todayStop = todaysDeliveries.find(
      (d) => d.customerId === matchedCustomer.id
    );

    const lines = [
      `Billing & Subscription Summary for ${matchedCustomer.name} (${monthLabel}):`,
      `• Daily quantity: ${matchedCustomer.dailyQuantity} L/day at ₹${matchedCustomer.pricePerLiter}/L (${matchedCustomer.status})`,
    ];

    if (custBill) {
      lines.push(
        `• Completed deliveries: ${custBill.deliveredDays} days (${custBill.totalLitres} L)`,
        `• Excluded days: ${custBill.pausedDays} paused, ${custBill.missedDays} missed`,
        `• Calculation: ${custBill.formulaText}`,
        `• Payment status: ${custBill.status.toUpperCase()}`
      );
    } else {
      lines.push(`• No billing records available for ${monthLabel}.`);
    }

    if (custPauses.length > 0) {
      lines.push(
        `• Logged pauses: ${custPauses
          .map((p) => `${p.startDate} to ${p.endDate} (${p.reason || p.status})`)
          .join('; ')}`
      );
    }

    if (todayStop) {
      lines.push(
        `• Today (${TODAY_DATE}) status: ${todayStop.status.toUpperCase()}${
          todayStop.deliveredAt ? ` at ${todayStop.deliveredAt}` : ''
        }`
      );
    }

    return { source: 'grounded-local', answer: lines.join('\n') };
  }

  // 2. Paused subscriptions / paused deliveries
  if (q.includes('pause') || q.includes('paused') || q.includes('hold')) {
    const pausedOrScheduled = customers.filter(
      (c) => c.status === 'paused' || Boolean(c.pausedFrom)
    );
    const activeTodayPaused = todaysDeliveries.filter(
      (d) => d.status === 'paused'
    );

    if (pausedOrScheduled.length === 0 && pauses.length === 0) {
      return {
        source: 'grounded-local',
        answer: 'There are currently 0 paused subscriptions or scheduled pause windows in the records.',
      };
    }

    const details = pausedOrScheduled.map((c) => {
      const range = c.pausedFrom
        ? `${c.pausedFrom} to ${c.pausedUntil || 'open'}`
        : 'currently paused';
      return `• ${c.name} (${c.dailyQuantity} L/day) — ${range}${
        c.pausedReason ? ` [${c.pausedReason}]` : ''
      }`;
    });

    return {
      source: 'grounded-local',
      answer: [
        `Paused / Scheduled Pause Subscriptions (${pausedOrScheduled.length} household(s)):`,
        ...details,
        `• Paused on today's route (${TODAY_DATE}): ${activeTodayPaused.length} household(s).`,
      ].join('\n'),
    };
  }

  // 3. Pending deliveries
  if (q.includes('pending') || q.includes('remaining') || q.includes('today')) {
    const pending = todaysDeliveries.filter((d) => d.status === 'pending');
    const completed = todaysDeliveries.filter((d) => d.status === 'delivered');

    if (todaysDeliveries.length === 0) {
      return {
        source: 'grounded-local',
        answer: `No delivery records are available for today (${TODAY_DATE}).`,
      };
    }

    if (pending.length === 0) {
      return {
        source: 'grounded-local',
        answer: `All scheduled deliveries for today (${TODAY_DATE}) are completed (${completed.length} delivered).`,
      };
    }

    const totalPendingLitres = pending.reduce(
      (sum, d) => sum + Number(d.quantity || 0),
      0
    );

    return {
      source: 'grounded-local',
      answer: [
        `Pending Deliveries for Today (${TODAY_DATE}): ${pending.length} stop(s), ${totalPendingLitres.toFixed(1)} L remaining:`,
        ...pending.map(
          (d) => `• ${d.customerName} — ${d.quantity} L (${d.route}, ${d.address})`
        ),
      ].join('\n'),
    };
  }

  // 4. Monthly milk distribution
  if (
    q.includes('distribution') ||
    q.includes('milk') ||
    q.includes('litre') ||
    q.includes('liter')
  ) {
    const monthLitres = monthBills.reduce((s, b) => s + b.totalLitres, 0);
    const monthDays = monthBills.reduce((s, b) => s + b.deliveredDays, 0);

    return {
      source: 'grounded-local',
      answer: [
        `Milk Distribution Summary (${monthLabel}):`,
        `• Total delivered in ${monthLabel}: ${monthLitres.toFixed(2)} L across ${monthDays} completed deliveries`,
        `• Delivered today (${TODAY_DATE}): ${adminMetrics.todayLitresDistributed ?? 0} L (${adminMetrics.todaysCompleted ?? 0} completed, ${adminMetrics.todaysPending ?? 0} pending)`,
        `• Total delivered across all logged records: ${adminMetrics.totalLitresDistributed ?? 0} L`,
      ].join('\n'),
    };
  }

  // 5. Monthly revenue & customer billing summaries
  if (
    q.includes('revenue') ||
    q.includes('bill') ||
    q.includes('billing') ||
    q.includes('earn') ||
    q.includes('amount') ||
    q.includes('paid')
  ) {
    const totalRev = monthBills.reduce((s, b) => s + b.totalAmount, 0);
    const paidRev = monthBills
      .filter((b) => b.status === 'paid')
      .reduce((s, b) => s + b.totalAmount, 0);
    const pendingRev = Number((totalRev - paidRev).toFixed(2));
    const totalLitres = monthBills.reduce((s, b) => s + b.totalLitres, 0);

    return {
      source: 'grounded-local',
      answer: [
        `Monthly Revenue & Billing Summary (${monthLabel}):`,
        `• Total billed revenue: ₹${totalRev.toLocaleString('en-IN')} (${totalLitres.toFixed(2)} L × ₹56/L)`,
        `• Collected (Paid): ₹${paidRev.toLocaleString('en-IN')}`,
        `• Outstanding (Pending): ₹${pendingRev.toLocaleString('en-IN')}`,
        `• Top households in ${monthLabel}:`,
        ...monthBills
          .slice()
          .sort((a, b) => b.totalAmount - a.totalAmount)
          .slice(0, 4)
          .map(
            (b) =>
              `  - ${b.customerName}: ${b.formulaText} [${b.status.toUpperCase()}]`
          ),
      ].join('\n'),
    };
  }

  // Fallback when asked something outside available data
  return {
    source: 'grounded-local',
    answer:
      'I can only answer using actual Gokula Fresh Dairy database records for monthly milk distribution, monthly revenue, paused subscriptions, pending deliveries, and customer billing summaries. No matching data was found for that specific query.',
  };
}

/**
 * Queries the Supabase Edge Function `ai-dairy-assistant` when Supabase is
 * connected, falling back transparently to the strictly grounded local query
 * engine if the Edge Function or external AI provider is not deployed yet.
 */
export async function askAiDairyAssistant({ question, context }) {
  const trimmed = (question || '').trim();
  if (!trimmed) {
    throw new Error('Please enter a question before sending.');
  }

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.functions.invoke(
        'ai-dairy-assistant',
        {
          body: {
            question: trimmed,
            monthKey: context?.selectedMonthKey || CURRENT_MONTH_KEY,
          },
        }
      );

      if (!error && data?.answer && data.mode === 'supabase-edge-ai') {
        return {
          source: 'supabase-edge-ai',
          answer: data.answer,
        };
      }
    } catch {
      // Edge function unavailable or AI secret not configured — fall back cleanly below
    }
  }

  return answerFromGroundedData(trimmed, context);
}
