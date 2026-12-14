import { useState } from 'react';
import {
  Bot,
  Send,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { askAiDairyAssistant } from '../services/aiAssistantService';
import { todayIsoDate } from '../services/dairyService';

const SUGGESTED_QUESTIONS = [
  'Which customers have paused deliveries?',
  "What is this month's total milk distribution?",
  'Which deliveries are pending?',
  'What is the total monthly revenue?',
];

export default function AiDairyAssistant({
  customers = [],
  subscriptions = [],
  pauses = [],
  deliveries = [],
  monthlyBills = [],
  selectedMonthKey,
  milkPrice = 56,
}) {
  const [question, setQuestion] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      source: 'system',
      text: 'Ask me about monthly milk distribution, revenue, paused subscriptions, pending deliveries, or a specific customer billing summary.',
    },
  ]);

  const subByCust = new Map(subscriptions.map((s) => [s.customer_id, s]));
  const normalizedCustomers = customers.map((c) => {
    const sub = subByCust.get(c.id);
    const activePause = pauses.find(
      (p) => p.customer_id === c.id && p.status === 'active'
    );
    return {
      id: c.id,
      name: c.name,
      dailyQuantity: Number(sub?.daily_quantity || 0),
      pricePerLiter: Number(sub?.milk_price || milkPrice),
      status: sub?.status || 'active',
      pausedFrom: activePause?.start_date || '',
      pausedUntil: activePause?.end_date || '',
      pausedReason: activePause?.reason || '',
    };
  });

  const normalizedPauses = pauses.map((p) => ({
    id: p.id,
    customerId: p.customer_id,
    startDate: p.start_date,
    endDate: p.end_date,
    reason: p.reason,
    status: p.status,
  }));

  const today = todayIsoDate();
  const custById = new Map(customers.map((c) => [c.id, c]));
  const todaysDeliveries = deliveries
    .filter((d) => d.delivery_date === today)
    .map((d) => ({
      id: d.id,
      customerId: d.customer_id,
      customerName: custById.get(d.customer_id)?.name || 'Customer',
      address: custById.get(d.customer_id)?.address || '',
      route: custById.get(d.customer_id)?.route_name || '',
      quantity: Number(d.quantity || 0),
      status: d.status === 'completed' ? 'delivered' : d.status,
      deliveredAt: d.delivered_at || null,
    }));

  const normalizedBills = monthlyBills.map((b) => ({
    ...b,
    month: b.monthLabel,
    status: b.paymentStatus,
  }));

  const adminMetrics = {
    todayLitresDistributed: todaysDeliveries
      .filter((d) => d.status === 'delivered')
      .reduce((s, d) => s + d.quantity, 0),
    todaysCompleted: todaysDeliveries.filter((d) => d.status === 'delivered')
      .length,
    todaysPending: todaysDeliveries.filter((d) => d.status === 'pending').length,
    totalLitresDistributed: deliveries
      .filter((d) => d.status === 'completed' || d.status === 'delivered')
      .reduce((s, d) => s + Number(d.quantity || 0), 0),
  };

  async function handleAsk(promptText) {
    const query = (promptText ?? question).trim();
    setErrorMsg('');
    if (!query) {
      setErrorMsg('Please enter a question for the AI Dairy Assistant.');
      return;
    }

    setMessages((prev) => [
      ...prev,
      { id: `user-${Date.now()}`, role: 'user', text: query },
    ]);
    if (!promptText) setQuestion('');
    setIsAsking(true);

    try {
      const response = await askAiDairyAssistant({
        question: query,
        context: {
          customers: normalizedCustomers,
          pauses: normalizedPauses,
          todaysDeliveries,
          allMonthlyBills: normalizedBills,
          adminMetrics,
          selectedMonthKey,
        },
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          source: response.source,
          text: response.answer,
        },
      ]);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsAsking(false);
    }
  }

  return (
    <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">
                AI Dairy Assistant
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <ShieldCheck className="h-3 w-3" />
                Live Supabase Data Grounded
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Uses actual database records via Edge Function or grounded queries
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={isAsking}
            onClick={() => handleAsk(q)}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
          >
            <Sparkles className="h-3 w-3" />
            {q}
          </button>
        ))}
      </div>

      <div className="mt-4 max-h-64 space-y-2.5 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50/60 p-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed whitespace-pre-line sm:text-sm ${
                m.role === 'user'
                  ? 'bg-emerald-600 text-white'
                  : 'border border-emerald-100 bg-white text-slate-800'
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
      </div>

      {errorMsg && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          <AlertCircle className="h-4 w-4" />
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAsk();
        }}
        className="mt-4 flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about milk distribution, revenue, paused customers..."
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
        />
        <button
          type="submit"
          disabled={isAsking}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {isAsking ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          Ask
        </button>
      </form>
    </div>
  );
}
