// PORTAL CLEAN · função "lembretes"
// Roda todo dia (agendada no Supabase). Para cada cliente:
//  - cria a mensalidade do mês, se ainda não existir;
//  - avisa pagamento a partir de 5 dias antes do vencimento;
//  - avisa conteúdos esperando aprovação;
//  - avisa a edição nova do Fique por dentro (uma vez);
//  - pede o feedback do mês anterior nos 5 primeiros dias do mês.
// Envia notificação no celular (app instalado) e, se configurado, e-mail (Resend).
// Também responde ao app qual é o texto da última notificação (?ultimo=...).
import { createClient } from '@supabase/supabase-js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const p2 = (n: number) => String(n).padStart(2, '0');
const brl = (n: number) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
type Doc = { id: string; kind: string; client_id: string | null; chave: string | null; data: Record<string, any>; created_at: string };

function hojeSP(): string {
  const d = new Date(Date.now() - 3 * 3600000);
  return d.toISOString().slice(0, 10);
}
const dias = (a: string, b: string) => Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 864e5);
const b64u = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  bytes.forEach((x) => (s += String.fromCharCode(x)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

async function enviarPush(endpoint: string, priv: JsonWebKey, pub: string, contato: string) {
  const aud = new URL(endpoint).origin;
  const key = await crypto.subtle.importKey('jwk', { ...priv, key_ops: ['sign'] }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const enc = (o: unknown) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const h = enc({ typ: 'JWT', alg: 'ES256' });
  const p = enc({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:' + (contato || 'contato@portalclean.app') });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${h}.${p}`));
  return fetch(endpoint, {
    method: 'POST',
    headers: { TTL: '86400', Urgency: 'normal', Authorization: `vapid t=${h}.${p}.${b64u(sig)}, k=${pub}`, 'Content-Length': '0' },
    signal: AbortSignal.timeout(15_000),
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceKey) return json({ erro: 'Configuração do Supabase incompleta.' }, 500);
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const url = new URL(req.url);
    // O app pergunta o texto da notificação que acabou de chegar
    const ultimo = url.searchParams.get('ultimo');
    if (ultimo) {
      if (req.method !== 'GET') return json({ erro: 'Método não permitido.' }, 405);
      const { data, error } = await admin.from('docs').select('data').eq('kind', 'push').eq('data->>endpoint', ultimo).maybeSingle();
      if (error) throw error;
      return json(data?.data?.ultimo || { titulo: 'Portal Clean', corpo: 'Você tem novidades no portal.' });
    }
    if (req.method !== 'POST') return json({ erro: 'Método não permitido.' }, 405);

    const segredo = Deno.env.get('CRON_TOKEN') || Deno.env.get('SETUP_TOKEN');
    if (!segredo || req.headers.get('x-cron') !== segredo) return json({ erro: 'Sem permissão.' }, 403);

    const hoje = hojeSP();
    const mes = hoje.slice(0, 7);
    const dHoje = new Date(hoje + 'T12:00:00Z');
    const mesAnt = (() => { const d = new Date(dHoje); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); })();

    const docs: Doc[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data: pagina, error } = await admin.from('docs')
        .select('id,kind,client_id,chave,data,created_at')
        .in('kind', ['client', 'pay', 'appr', 'news', 'lido', 'push', 'contato', 'fb'])
        .order('created_at')
        .range(offset, offset + 999);
      if (error) throw error;
      const registros = (pagina || []) as Doc[];
      docs.push(...registros);
      if (registros.length < 1000) break;
    }
    const de = (k: string) => docs.filter((d) => d.kind === k);
    const clientes = de('client').filter((c) => c.data?.ativo !== false);
    const news = de('news').sort((a, b) => (a.data.sem < b.data.sem ? 1 : -1))[0];

    // chaves das notificações
    const { data: seg, error: secretError } = await admin.from('segredos').select('nome,valor').in('nome', ['vapid_privada', 'vapid_publica']);
    if (secretError) throw secretError;
    const priv = seg?.find((s) => s.nome === 'vapid_privada')?.valor;
    const pub = seg?.find((s) => s.nome === 'vapid_publica')?.valor;
    const { data: cleanDoc, error: cleanError } = await admin.from('docs').select('data').eq('chave', 'clean').maybeSingle();
    if (cleanError) throw cleanError;
    const resend = Deno.env.get('RESEND_API_KEY');
    const remetente = Deno.env.get('EMAIL_REMETENTE') || 'Portal Clean <onboarding@resend.dev>';
    const siteUrl = Deno.env.get('SITE_URL') || '';

    const resumo: Record<string, string[]> = {};
    for (const c of clientes) {
      const cid = c.id;
      const msgs: string[] = [];

      // 1. mensalidade do mês
      const venc = Math.min(28, Math.max(1, Number(c.data.venc) || 10));
      const inicio = String(c.data.inicio || mes);
      if (inicio <= mes && c.data.valor) {
        const chave = `pay:${cid}:${mes}`;
        if (!docs.some((d) => d.chave === chave)) {
          const nova = { kind: 'pay', client_id: cid, chave, data: { cid, mes, venc: `${mes}-${p2(venc)}`, valor: Number(c.data.valor), pago: false, pagoEm: '', recibo: '', boleto: null } };
          const { error: payError } = await admin.from('docs').upsert(nova, { onConflict: 'chave', ignoreDuplicates: true });
          if (payError) throw payError;
          docs.push({ id: '', created_at: '', ...nova } as Doc);
        }
      }
      // 2. pagamento vencendo ou atrasado
      for (const p of de('pay').filter((d) => d.client_id === cid && !d.data.pago)) {
        const d = dias(p.data.venc, hoje);
        if (d <= 5) msgs.push(d < 0 ? `Seu pagamento de ${MESES[Number(p.data.mes.slice(5, 7)) - 1]} está em atraso (${brl(p.data.valor)}).`
          : d === 0 ? `Seu pagamento de ${brl(p.data.valor)} vence hoje.` : `Seu pagamento de ${brl(p.data.valor)} vence em ${d} dia${d > 1 ? 's' : ''}.`);
      }
      // 3. aprovação pendente
      const a = de('appr').find((d) => d.client_id === cid);
      if (a && !a.data.sent && (a.data.items || []).length) {
        const d = a.data.prazo ? dias(a.data.prazo, hoje) : 99;
        if (d >= -1) msgs.push(`${a.data.items.length} conteúdos esperando sua aprovação${a.data.prazo ? (d <= 0 ? ' (prazo hoje)' : ` até ${a.data.prazo.slice(8, 10)}/${a.data.prazo.slice(5, 7)}`) : ''}.`);
      }
      // 4. Fique por dentro novo (avisa uma vez)
      const lido = de('lido').find((d) => d.client_id === cid);
      if (news && lido?.data?.ed !== news.id && lido?.data?.avisado !== news.id && (news.data.itens || []).length) {
        msgs.push('Saiu a nova edição do Fique por dentro.');
        const { error: lidoError } = await admin.from('docs').upsert({ kind: 'lido', client_id: cid, chave: `lido:${cid}`, data: { ...(lido?.data || {}), avisado: news.id } }, { onConflict: 'chave' });
        if (lidoError) throw lidoError;
      }
      // 5. feedback do mês anterior
      const dia = Number(hoje.slice(8, 10));
      if (dia <= 5 && inicio <= mesAnt && !de('fb').some((f) => f.client_id === cid && f.data.mes === mesAnt)) {
        msgs.push(`Conte como foi ${MESES[Number(mesAnt.slice(5, 7)) - 1]} com a Clean: deixe seu feedback do mês.`);
      }
      if (!msgs.length) continue;
      resumo[c.data.nome] = msgs;
      const ultimo = { titulo: 'Portal Clean', corpo: msgs.join(' '), url: siteUrl || './' };

      // notificação no celular
      for (const s of de('push').filter((d) => d.client_id === cid)) {
        const { error: pushSaveError } = await admin.from('docs').update({ data: { ...s.data, ultimo } }).eq('id', s.id);
        if (pushSaveError) throw pushSaveError;
        if (!priv || !pub) continue;
        try {
          const r = await enviarPush(s.data.endpoint, JSON.parse(priv), pub, cleanDoc?.data?.email || '');
          if (r.status === 404 || r.status === 410) {
            const { error: deletePushError } = await admin.from('docs').delete().eq('id', s.id);
            if (deletePushError) throw deletePushError;
          } else if (!r.ok) {
            console.error('Falha ao enviar push:', r.status);
          }
        } catch (e) { console.error('push', e); }
      }
      // e-mail (opcional)
      const email = de('contato').find((d) => d.client_id === cid)?.data?.email;
      if (resend && email) {
        try {
          const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: `Bearer ${resend}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              from: remetente, to: [email], subject: 'Lembretes do Portal Clean',
              text: `Olá, ${c.data.nome}!\n\n${msgs.map((m) => '• ' + m).join('\n')}\n\n${siteUrl ? 'Acesse: ' + siteUrl + '\n\n' : ''}Equipe Clean`,
            }),
            signal: AbortSignal.timeout(15_000),
          });
          if (!response.ok) console.error('Falha ao enviar e-mail de lembrete:', response.status);
        } catch (e) { console.error('email', e); }
      }
    }
    return json({ hoje, avisos: resumo });
  } catch (e) {
    console.error(e);
    return json({ erro: 'Erro nos lembretes: ' + ((e as Error)?.message || e) }, 500);
  }
});
