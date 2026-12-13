// PORTAL CLEAN · função "ia"
// Escreve as análises de métricas e as explicações de orçamento com o Claude.
// Precisa do segredo ANTHROPIC_API_KEY (console.anthropic.com).
import { createClient } from '@supabase/supabase-js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ erro: 'Método não permitido.' }, 405);
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceKey) return json({ erro: 'Configuração do Supabase incompleta.' }, 500);
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u } = await admin.auth.getUser(jwt);
    if (!u?.user) return json({ erro: 'Faça login novamente.' }, 401);
    const { data: eu, error: profileError } = await admin.from('perfis').select('papel').eq('user_id', u.user.id).maybeSingle();
    if (profileError) throw profileError;
    if (eu?.papel !== 'equipe') return json({ erro: 'Só a equipe Clean usa a IA.' }, 403);

    const key = Deno.env.get('ANTHROPIC_API_KEY');
    if (!key) return json({ erro: 'IA não configurada', codigo: 'sem_chave' }, 503);
    let body: unknown;
    try { body = await req.json(); } catch { return json({ erro: 'Corpo JSON inválido.' }, 400); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return json({ erro: 'Corpo da requisição inválido.' }, 400);
    }
    const prompt = 'prompt' in body ? body.prompt : undefined;
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 60000) {
      return json({ erro: 'Pedido inválido.' }, 400);
    }

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: Deno.env.get('ANTHROPIC_MODEL') || 'claude-sonnet-5-5',
        max_tokens: 1500,
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const j = await r.json();
    if (!r.ok) return json({ erro: j?.error?.message || 'A IA não respondeu.', codigo: 'api' }, 502);
    const text = (j.content || []).filter((c: { type: string }) => c.type === 'text').map((c: { text: string }) => c.text).join('');
    return json({ text });
  } catch (e) {
    console.error(e);
    return json({ erro: 'Erro no servidor: ' + ((e as Error)?.message || e) }, 500);
  }
});
