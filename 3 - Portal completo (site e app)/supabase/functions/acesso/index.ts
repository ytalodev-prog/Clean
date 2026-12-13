// PORTAL CLEAN · função "acesso"
// Cria e troca as chaves de acesso. Só a equipe usa (e a configuração inicial).
import { createClient } from '@supabase/supabase-js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const DOMINIO = 'acesso.portalclean.app';
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const EQUIPE = [
  { nome: 'Agência Clean', prefixo: 'CLEAN' },
  { nome: 'Rhuan Ferreira', prefixo: 'RHUAN' },
  { nome: 'Yasmin Gregorio', prefixo: 'YASMIN' },
];

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

function sorteio(n: number) {
  const v = new Uint32Array(n);
  crypto.getRandomValues(v);
  return Array.from(v, (x) => LETRAS[x % LETRAS.length]).join('');
}
function gerarChave(nome: string) {
  const p = (String(nome || '').normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 5).toUpperCase() || 'CLNT').padEnd(4, 'X');
  return `${p}-${sorteio(4)}-${sorteio(4)}`;
}
const emailDe = (chave: string) => `${chave.toLowerCase()}@${DOMINIO}`;
const b64u = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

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
    const body = await req.json().catch(() => ({}));
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return json({ erro: 'Corpo da requisição inválido.' }, 400);
    }

    // Configuração inicial: cria os 3 acessos da equipe e as chaves de notificação
    if (body.acao === 'setup') {
      const token = Deno.env.get('SETUP_TOKEN');
      if (!token || body.token !== token) return json({ erro: 'Código de configuração inválido.' }, 403);
      const { count, error: countError } = await admin.from('perfis').select('user_id', { count: 'exact', head: true }).eq('papel', 'equipe');
      if (countError) throw countError;
      if ((count || 0) > 0) return json({ erro: 'A equipe já foi configurada. Para trocar uma chave, use a área "Clientes e acessos".' }, 409);
      const chaves: { nome: string; chave: string }[] = [];
      const usersCreated: string[] = [];
      try {
        for (const m of EQUIPE) {
          const chave = `${m.prefixo}-${sorteio(4)}-${sorteio(4)}`;
          const { data, error } = await admin.auth.admin.createUser({ email: emailDe(chave), password: chave, email_confirm: true });
          if (error) throw error;
          if (!data.user) throw new Error('Supabase não retornou o usuário criado.');
          usersCreated.push(data.user.id);
          const { error: profileError } = await admin.from('perfis').insert({ user_id: data.user.id, papel: 'equipe', nome: m.nome });
          if (profileError) throw profileError;
          chaves.push({ nome: m.nome, chave });
        }
        const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
        const privada = await crypto.subtle.exportKey('jwk', par.privateKey);
        const publica = b64u(await crypto.subtle.exportKey('raw', par.publicKey));
        const { error: secretError } = await admin.from('segredos').upsert([
          { nome: 'vapid_privada', valor: JSON.stringify(privada) },
          { nome: 'vapid_publica', valor: publica },
        ]);
        if (secretError) throw secretError;
      } catch (error) {
        const cleanupErrors: string[] = [];
        for (const userId of usersCreated.reverse()) {
          const { error: cleanupError } = await admin.auth.admin.deleteUser(userId);
          if (cleanupError) cleanupErrors.push(cleanupError.message);
        }
        if (cleanupErrors.length) {
          throw new Error(`${error instanceof Error ? error.message : String(error)}; limpeza incompleta: ${cleanupErrors.join('; ')}`);
        }
        throw error;
      }
      return json({ chaves });
    }

    // Daqui para baixo, só quem é da equipe
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u } = await admin.auth.getUser(jwt);
    if (!u?.user) return json({ erro: 'Faça login novamente.' }, 401);
    const { data: eu, error: teamError } = await admin.from('perfis').select('papel,nome').eq('user_id', u.user.id).maybeSingle();
    if (teamError) throw teamError;
    if (eu?.papel !== 'equipe') return json({ erro: 'Só a equipe Clean pode fazer isso.' }, 403);

    if (body.acao === 'criar_cliente' || body.acao === 'nova_chave') {
      const clientId = String(body.client_id || '');
      if (!UUID.test(clientId)) return json({ erro: 'Cliente não encontrado.' }, 404);
      const { data: doc, error: docError } = await admin.from('docs').select('id,data').eq('id', clientId).eq('kind', 'client').maybeSingle();
      if (docError) throw docError;
      if (!doc) return json({ erro: 'Cliente não encontrado.' }, 404);
      const nome = String(doc.data?.nome || body.nome || 'Cliente');
      const chave = gerarChave(nome);
      const { data: perfil, error: perfilError } = await admin.from('perfis').select('user_id').eq('client_id', clientId).eq('papel', 'cliente').maybeSingle();
      if (perfilError) throw perfilError;
      if (perfil) {
        const { error } = await admin.auth.admin.updateUserById(perfil.user_id, { email: emailDe(chave), password: chave, email_confirm: true });
        if (error) throw error;
        const { error: updateError } = await admin.from('perfis').update({ nome }).eq('user_id', perfil.user_id);
        if (updateError) throw updateError;
      } else {
        const { data, error } = await admin.auth.admin.createUser({ email: emailDe(chave), password: chave, email_confirm: true });
        if (error) throw error;
        if (!data.user) throw new Error('Supabase não retornou o usuário criado.');
        const { error: insertError } = await admin.from('perfis').insert({ user_id: data.user.id, papel: 'cliente', client_id: clientId, nome });
        if (insertError) {
          const { error: rollbackError } = await admin.auth.admin.deleteUser(data.user.id);
          if (rollbackError) throw new Error(`${insertError.message}; não foi possível limpar o usuário criado: ${rollbackError.message}`);
          throw insertError;
        }
      }
      const { error: saveKeyError } = await admin.from('docs').update({ data: { ...doc.data, key: chave } }).eq('id', clientId);
      if (saveKeyError) throw saveKeyError;
      return json({ chave });
    }

    if (body.acao === 'nome_cliente') {
      // mantém o nome do perfil igual ao nome do cliente (aparece em "quem fez")
      const clientId = String(body.client_id || '');
      if (!UUID.test(clientId)) return json({ erro: 'Cliente não encontrado.' }, 404);
      const { error } = await admin.from('perfis').update({ nome: String(body.nome || '') }).eq('client_id', clientId).eq('papel', 'cliente');
      if (error) throw error;
      return json({ ok: true });
    }

    if (body.acao === 'nova_chave_equipe') {
      const m = EQUIPE.find((x) => x.nome === body.nome);
      if (!m) return json({ erro: 'Pessoa não encontrada.' }, 404);
      const { data: perfil, error: perfilError } = await admin.from('perfis').select('user_id').eq('nome', m.nome).eq('papel', 'equipe').maybeSingle();
      if (perfilError) throw perfilError;
      if (!perfil) return json({ erro: 'Acesso não encontrado.' }, 404);
      const chave = `${m.prefixo}-${sorteio(4)}-${sorteio(4)}`;
      const { error } = await admin.auth.admin.updateUserById(perfil.user_id, { email: emailDe(chave), password: chave, email_confirm: true });
      if (error) throw error;
      return json({ chave });
    }

    if (body.acao === 'remover_cliente') {
      const clientId = String(body.client_id || '');
      if (!UUID.test(clientId)) return json({ erro: 'Cliente não encontrado.' }, 404);
      const { data: perfil, error: perfilError } = await admin.from('perfis').select('user_id').eq('client_id', clientId).eq('papel', 'cliente').maybeSingle();
      if (perfilError) throw perfilError;
      const storage = admin.storage.from('arquivos');
      for (const pasta of ['contrato', 'boleto', 'recibo']) {
        const caminho = `${clientId}/${pasta}`;
        for (let offset = 0; ; offset += 100) {
          const { data: arquivos, error: listError } = await storage.list(caminho, { limit: 100, offset });
          if (listError) throw listError;
          const caminhos = (arquivos || [])
            .filter((arquivo) => arquivo.id)
            .map((arquivo) => `${caminho}/${arquivo.name}`);
          if (caminhos.length) {
            const { error: removeError } = await storage.remove(caminhos);
            if (removeError) throw removeError;
          }
          if ((arquivos || []).length < 100) break;
        }
      }
      if (perfil) {
        const { error: deleteUserError } = await admin.auth.admin.deleteUser(perfil.user_id);
        if (deleteUserError) throw deleteUserError;
      }
      const { error: clientDocsError } = await admin.from('docs').delete().eq('client_id', clientId);
      if (clientDocsError) throw clientDocsError;
      const { error: clientError } = await admin.from('docs').delete().eq('id', clientId);
      if (clientError) throw clientError;
      return json({ ok: true });
    }

    return json({ erro: 'Ação desconhecida.' }, 400);
  } catch (e) {
    console.error(e);
    return json({ erro: 'Erro no servidor: ' + ((e as Error)?.message || e) }, 500);
  }
});
