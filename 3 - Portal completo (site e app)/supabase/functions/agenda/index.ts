// PORTAL CLEAN · função "agenda"
// Lê os horários ocupados do Google Agenda e cria/move/cancela os eventos dos agendamentos.
// Segredos: GOOGLE_SERVICE_ACCOUNT (o JSON inteiro da conta de serviço) e GOOGLE_CALENDAR_ID.
// Sem esses segredos o portal funciona só com os horários manuais.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const TZ = 'America/Sao_Paulo';
const OFFSET = '-03:00';
const DURACAO: Record<string, number> = { 'Reunião': 45, 'Captação de Reels': 120 };

const b64u = (s: string | Uint8Array) => {
  const bytes = typeof s === 'string' ? new TextEncoder().encode(s) : s;
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

async function tokenGoogle(conta: { client_email: string; private_key: string }) {
  const pem = conta.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const chave = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const agora = Math.floor(Date.now() / 1000);
  const cab = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const corpo = b64u(JSON.stringify({
    iss: conta.client_email,
    scope: 'https://www.googleapis.com/auth/calendar',
    aud: 'https://oauth2.googleapis.com/token',
    iat: agora,
    exp: agora + 3600,
  }));
  const assin = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', chave, new TextEncoder().encode(`${cab}.${corpo}`)));
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${cab}.${corpo}.${b64u(assin)}` }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error('Google recusou o acesso: ' + (j.error_description || j.error));
  return j.access_token as string;
}

function horario(data: string, hora: string, minutos: number) {
  const ini = new Date(`${data}T${hora}:00${OFFSET}`);
  const fim = new Date(ini.getTime() + minutos * 60000);
  const fmt = (d: Date) => {
    const l = new Date(d.getTime() - 3 * 3600000);
    return l.toISOString().slice(0, 19);
  };
  return { start: { dateTime: fmt(ini), timeZone: TZ }, end: { dateTime: fmt(fim), timeZone: TZ } };
}

  Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u } = await admin.auth.getUser(jwt);
    if (!u?.user) return json({ erro: 'Faça login novamente.' }, 401);
    const { data: eu } = await admin.from('perfis').select('papel,client_id,nome').eq('user_id', u.user.id).maybeSingle();
    if (!eu) return json({ erro: 'Acesso não encontrado.' }, 403);

    const body = await req.json().catch(() => ({}));
    const acoes = new Set(['ocupados', 'criar', 'mover', 'cancelar']);
    if (!acoes.has(body.acao)) return json({ erro: 'Ação inválida.' }, 400);

    let doc: { id: string; client_id: string | null; data: Record<string, unknown> } | null = null;
    if (body.acao !== 'ocupados') {
      const id = String(body.id || '');
      if (!id) return json({ erro: 'Agendamento não encontrado.' }, 404);
      const resultado = await admin.from('docs').select('id,client_id,data').eq('id', id).eq('kind', 'booking').maybeSingle();
      if (resultado.error) throw resultado.error;
      doc = resultado.data;
      if (!doc) return json({ erro: 'Agendamento não encontrado.' }, 404);
      if (eu.papel === 'cliente' && doc.client_id !== eu.client_id) return json({ erro: 'Sem permissão.' }, 403);
    }

    const bruto = Deno.env.get('GOOGLE_SERVICE_ACCOUNT');
    const cal = Deno.env.get('GOOGLE_CALENDAR_ID');
    if (!bruto || !cal) return json({ configurado: false, ocupados: [] });
    const token = await tokenGoogle(JSON.parse(bruto));
    const api = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cal)}/events`;
    const H = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    if (body.acao === 'ocupados') {
      const de = String(body.de), ate = String(body.ate);
      const r = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
        method: 'POST',
        headers: H,
        body: JSON.stringify({ timeMin: `${de}T00:00:00${OFFSET}`, timeMax: `${ate}T23:59:59${OFFSET}`, timeZone: TZ, items: [{ id: cal }] }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error?.message || 'Falha ao ler a agenda');
      return json({ configurado: true, ocupados: j.calendars?.[cal]?.busy || [] });
    }

    if (body.acao === 'cancelar') {
      const b = doc!.data as { gid?: string };
      if (b.gid) {
        const r = await fetch(`${api}/${encodeURIComponent(b.gid)}`, { method: 'DELETE', headers: H });
        if (!r.ok && r.status !== 404) {
          const j = await r.json().catch(() => ({}));
          throw new Error(j?.error?.message || 'Falha ao cancelar o evento');
        }
      }
      return json({ ok: true });
    }

    const b = doc!.data as { tipo: string; data: string; hora: string; gid?: string };
    const { data: cli } = await admin.from('docs').select('data').eq('id', doc!.client_id).maybeSingle();
    const { data: ct } = await admin.from('docs').select('data').eq('chave', `contato:${doc!.client_id}`).maybeSingle();
    const nomeCli = cli?.data?.nome || 'Cliente';
    const evento = {
      summary: `${b.tipo} · ${nomeCli}`,
      description: `Agendado pelo Portal Clean.\nContato: ${ct?.data?.tel || '-'} · ${ct?.data?.email || '-'}`,
      location: ct?.data?.local || '',
      ...horario(b.data, b.hora, DURACAO[b.tipo] || 60),
    };
    if (body.acao === 'mover' && b.gid) {
      const r = await fetch(`${api}/${encodeURIComponent(b.gid)}`, { method: 'PATCH', headers: H, body: JSON.stringify(evento) });
      if (r.ok) return json({ gid: b.gid });
      if (r.status !== 404) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j?.error?.message || 'Falha ao atualizar o evento');
      }
    }
    const r = await fetch(api, { method: 'POST', headers: H, body: JSON.stringify(evento) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j?.error?.message || 'Falha ao criar o evento');
    const { error } = await admin.from('docs').update({ data: { ...b, gid: j.id } }).eq('id', doc!.id);
    if (error) throw error;
    return json({ gid: j.id });
  } catch (e) {
    console.error(e);
    return json({ erro: 'Erro na agenda: ' + ((e as Error)?.message || e) }, 500);
  }
});
