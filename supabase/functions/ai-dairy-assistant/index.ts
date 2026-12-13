// Supabase Edge Function: ai-dairy-assistant
// Deploy with: supabase functions deploy ai-dairy-assistant
// Set secret server-side (never in frontend): supabase secrets set GEMINI_API_KEY=your_key

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing Authorization header.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY') ?? '';

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized user session.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Enforce admin authorization via profiles table
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'ADMIN') {
      return new Response(
        JSON.stringify({ error: 'Admin access required for AI Dairy Assistant.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { question, monthKey } = await req.json();
    if (!question || typeof question !== 'string' || !question.trim()) {
      return new Response(
        JSON.stringify({ error: 'Please provide a valid question.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch actual database records under authenticated admin RLS
    const [customersRes, subsRes, deliveriesRes, pausesRes, billsRes] =
      await Promise.all([
        supabase.from('customers').select('id, name, route_name, address, is_active'),
        supabase
          .from('subscriptions')
          .select('customer_id, milk_type, daily_quantity, milk_price, status'),
        supabase
          .from('deliveries')
          .select('customer_id, delivery_date, quantity, unit_price, status'),
        supabase
          .from('pauses')
          .select('customer_id, start_date, end_date, reason, status'),
        supabase
          .from('bills')
          .select(
            'customer_id, billing_month, total_litres, completed_days, total_amount, payment_status'
          ),
      ]);

    const snapshot = {
      monthKey: monthKey || new Date().toISOString().slice(0, 7),
      customers: customersRes.data || [],
      subscriptions: subsRes.data || [],
      deliveries: deliveriesRes.data || [],
      pauses: pausesRes.data || [],
      bills: billsRes.data || [],
    };

    if (!geminiApiKey) {
      return new Response(
        JSON.stringify({
          mode: 'edge-no-ai-key',
          answer:
            'Edge Function connected to Supabase database, but GEMINI_API_KEY secret is not configured on the server. Set GEMINI_API_KEY via Supabase Secrets to enable LLM responses.',
          snapshotSummary: {
            customersCount: snapshot.customers.length,
            deliveriesCount: snapshot.deliveries.length,
          },
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const systemInstruction = [
      'You are the Gokula Fresh Dairy Assistant for the dairy admin.',
      'Answer strictly using ONLY the JSON database snapshot provided.',
      'Never invent customer names, delivery statuses, litres, or financial amounts.',
      'If requested data is missing or empty, clearly state that the data is unavailable.',
      'Billing formula is: Total delivered litres x Rs. 56 (counting only completed deliveries, excluding paused and missed dates).',
    ].join(' ');

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Database Snapshot:\n${JSON.stringify(snapshot)}\n\nAdmin Question: ${question.trim()}`,
                },
              ],
            },
          ],
          generationConfig: { temperature: 0.1 },
        }),
      }
    );

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return new Response(
        JSON.stringify({ error: `AI provider error: ${errText}` }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const geminiJson = await geminiRes.json();
    const answer =
      geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text ||
      'No response generated by the AI provider.';

    return new Response(
      JSON.stringify({ mode: 'supabase-edge-ai', answer }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message || 'Internal Edge Function error.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
