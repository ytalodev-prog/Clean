const { getProfile, json } = require('../common');

const DOMINIO = 'acesso.portalclean.app';
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const EQUIPE = [
  { nome: 'Agência Clean', prefixo: 'CLEAN' },
  { nome: 'Rhuan Ferreira', prefixo: 'RHUAN' },
  { nome: 'Yasmin Gregorio', prefixo: 'YASMIN' },
];

function sorteio(tamanho) {
  const valores = new Uint32Array(tamanho);
  crypto.getRandomValues(valores);
  return Array.from(valores, (valor) => LETRAS[valor % LETRAS.length]).join('');
}

function b64u(value) {
  return Buffer.from(value).toString('base64url');
}

function emailDe(chave) {
  return `${chave.toLowerCase()}@${DOMINIO}`;
}

function gerarChave(nome) {
  const prefixo = String(nome || '')
    .normalize('NFD')
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 5)
    .toUpperCase() || 'CLNT';
  return `${prefixo.padEnd(4, 'X')}-${sorteio(4)}-${sorteio(4)}`;
}

async function removerArquivosCliente(admin, clientId) {
  const storage = admin.storage.from('arquivos');
  for (const pasta of ['contrato', 'boleto', 'recibo']) {
    const caminho = `${clientId}/${pasta}`;
    for (let offset = 0; ; offset += 100) {
      const { data: arquivos, error } = await storage.list(caminho, { limit: 100, offset });
      if (error) throw error;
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
}

module.exports = async function acesso({ req, res, body, admin }) {
  if (req.method !== 'POST') return json(res, { erro: 'Método não permitido.' }, 405);
  try {
    if (body.acao === 'setup') {
      const token = process.env.SETUP_TOKEN;
      if (!token || body.token !== token) return json(res, { erro: 'Código de configuração inválido.' }, 403);
      const { count, error: countError } = await admin.from('perfis')
        .select('user_id', { count: 'exact', head: true })
        .eq('papel', 'equipe');
      if (countError) throw countError;
      if ((count || 0) > 0) {
        return json(res, { erro: 'A equipe já foi configurada. Para trocar uma chave, use a área "Clientes e acessos".' }, 409);
      }

      const chaves = [];
      const usersCreated = [];
      try {
        for (const pessoa of EQUIPE) {
          const chave = `${pessoa.prefixo}-${sorteio(4)}-${sorteio(4)}`;
          const { data, error } = await admin.auth.admin.createUser({
            email: emailDe(chave),
            password: chave,
            email_confirm: true,
          });
          if (error) throw error;
          if (!data.user) throw new Error('Supabase não retornou o usuário criado.');
          usersCreated.push(data.user.id);
          const { error: profileError } = await admin.from('perfis').insert({
            user_id: data.user.id,
            papel: 'equipe',
            nome: pessoa.nome,
          });
          if (profileError) throw profileError;
          chaves.push({ nome: pessoa.nome, chave });
        }

        const pair = await crypto.subtle.generateKey(
          { name: 'ECDSA', namedCurve: 'P-256' },
          true,
          ['sign', 'verify'],
        );
        const privateKey = await crypto.subtle.exportKey('jwk', pair.privateKey);
        const publicKey = b64u(await crypto.subtle.exportKey('raw', pair.publicKey));
        const { error: secretError } = await admin.from('segredos').upsert([
          { nome: 'vapid_privada', valor: JSON.stringify(privateKey) },
          { nome: 'vapid_publica', valor: publicKey },
        ]);
        if (secretError) throw secretError;
      } catch (error) {
        const cleanupErrors = [];
        for (const userId of usersCreated.reverse()) {
          const { error: cleanupError } = await admin.auth.admin.deleteUser(userId);
          if (cleanupError) cleanupErrors.push(cleanupError.message);
        }
        if (cleanupErrors.length) {
          throw new Error(`${error.message || String(error)}; limpeza incompleta: ${cleanupErrors.join('; ')}`);
        }
        throw error;
      }
      return json(res, { chaves });
    }

    const auth = await getProfile(req, admin);
    if (auth.error) return json(res, { erro: auth.error.message }, auth.error.status);
    if (auth.profile?.papel !== 'equipe') {
      return json(res, { erro: 'Só a equipe Clean pode fazer isso.' }, 403);
    }

    if (body.acao === 'criar_cliente' || body.acao === 'nova_chave') {
      const clientId = String(body.client_id || '');
      if (!UUID.test(clientId)) return json(res, { erro: 'Cliente não encontrado.' }, 404);
      const { data: doc, error: docError } = await admin.from('docs')
        .select('id,data')
        .eq('id', clientId)
        .eq('kind', 'client')
        .maybeSingle();
      if (docError) throw docError;
      if (!doc) return json(res, { erro: 'Cliente não encontrado.' }, 404);
      const nome = String(doc.data?.nome || body.nome || 'Cliente');
      const chave = gerarChave(nome);
      const { data: profile, error: profileError } = await admin.from('perfis')
        .select('user_id')
        .eq('client_id', clientId)
        .eq('papel', 'cliente')
        .maybeSingle();
      if (profileError) throw profileError;

      if (profile) {
        const { error } = await admin.auth.admin.updateUserById(profile.user_id, {
          email: emailDe(chave),
          password: chave,
          email_confirm: true,
        });
        if (error) throw error;
        const { error: updateError } = await admin.from('perfis')
          .update({ nome })
          .eq('user_id', profile.user_id);
        if (updateError) throw updateError;
      } else {
        const { data, error } = await admin.auth.admin.createUser({
          email: emailDe(chave),
          password: chave,
          email_confirm: true,
        });
        if (error) throw error;
        if (!data.user) throw new Error('Supabase não retornou o usuário criado.');
        const { error: insertError } = await admin.from('perfis').insert({
          user_id: data.user.id,
          papel: 'cliente',
          client_id: clientId,
          nome,
        });
        if (insertError) {
          const { error: rollbackError } = await admin.auth.admin.deleteUser(data.user.id);
          if (rollbackError) {
            throw new Error(`${insertError.message}; não foi possível limpar o usuário criado: ${rollbackError.message}`);
          }
          throw insertError;
        }
      }

      const { error: saveKeyError } = await admin.from('docs')
        .update({ data: { ...doc.data, key: chave } })
        .eq('id', clientId);
      if (saveKeyError) throw saveKeyError;
      return json(res, { chave });
    }

    if (body.acao === 'nome_cliente') {
      const clientId = String(body.client_id || '');
      if (!UUID.test(clientId)) return json(res, { erro: 'Cliente não encontrado.' }, 404);
      const { error } = await admin.from('perfis')
        .update({ nome: String(body.nome || '') })
        .eq('client_id', clientId)
        .eq('papel', 'cliente');
      if (error) throw error;
      return json(res, { ok: true });
    }

    if (body.acao === 'nova_chave_equipe') {
      const pessoa = EQUIPE.find((item) => item.nome === body.nome);
      if (!pessoa) return json(res, { erro: 'Pessoa não encontrada.' }, 404);
      const { data: profile, error: profileError } = await admin.from('perfis')
        .select('user_id')
        .eq('nome', pessoa.nome)
        .eq('papel', 'equipe')
        .maybeSingle();
      if (profileError) throw profileError;
      if (!profile) return json(res, { erro: 'Acesso não encontrado.' }, 404);
      const chave = `${pessoa.prefixo}-${sorteio(4)}-${sorteio(4)}`;
      const { error } = await admin.auth.admin.updateUserById(profile.user_id, {
        email: emailDe(chave),
        password: chave,
        email_confirm: true,
      });
      if (error) throw error;
      return json(res, { chave });
    }

    if (body.acao === 'remover_cliente') {
      const clientId = String(body.client_id || '');
      if (!UUID.test(clientId)) return json(res, { erro: 'Cliente não encontrado.' }, 404);
      const { data: profile, error: profileError } = await admin.from('perfis')
        .select('user_id')
        .eq('client_id', clientId)
        .eq('papel', 'cliente')
        .maybeSingle();
      if (profileError) throw profileError;
      await removerArquivosCliente(admin, clientId);
      if (profile) {
        const { error } = await admin.auth.admin.deleteUser(profile.user_id);
        if (error) throw error;
      }
      const { error: docsError } = await admin.from('docs').delete().eq('client_id', clientId);
      if (docsError) throw docsError;
      const { error: clientError } = await admin.from('docs').delete().eq('id', clientId);
      if (clientError) throw clientError;
      return json(res, { ok: true });
    }

    return json(res, { erro: 'Ação desconhecida.' }, 400);
  } catch (error) {
    console.error('Erro na rota acesso:', error);
    return json(res, { erro: `Erro no servidor: ${error.message || String(error)}` }, 500);
  }
};
