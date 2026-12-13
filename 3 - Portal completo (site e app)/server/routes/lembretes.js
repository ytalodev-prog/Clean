const { json } = require('../common');

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const p2 = (value) => String(value).padStart(2, '0');
const brl = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function hojeSP() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function dias(a, b) {
  return Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000);
}

function b64u(value) {
  return Buffer.from(value).toString('base64url');
}

async function enviarPush(endpoint, privateKey, publicKey, contato) {
  const aud = new URL(endpoint).origin;
  const key = await crypto.subtle.importKey(
    'jwk',
    { ...privateKey, key_ops: ['sign'] },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const encode = (value) => b64u(Buffer.from(JSON.stringify(value)));
  const header = encode({ typ: 'JWT', alg: 'ES256' });
  const claims = encode({
    aud,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: `mailto:${contato || 'contato@portalclean.app'}`,
  });
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    Buffer.from(`${header}.${claims}`),
  );
  return fetch(endpoint, {
    method: 'POST',
    headers: {
      TTL: '86400',
      Urgency: 'normal',
      Authorization: `vapid t=${header}.${claims}.${b64u(signature)}, k=${publicKey}`,
      'Content-Length': '0',
    },
    signal: AbortSignal.timeout(15_000),
  });
}

module.exports = async function lembretes({ req, res, url, admin }) {
  try {
    const ultimo = url.searchParams.get('ultimo');
    if (ultimo) {
      if (req.method !== 'GET') return json(res, { erro: 'Método não permitido.' }, 405);
      const { data, error } = await admin.from('docs')
        .select('data')
        .eq('kind', 'push')
        .eq('data->>endpoint', ultimo)
        .maybeSingle();
      if (error) throw error;
      return json(res, data?.data?.ultimo || {
        titulo: 'Portal Clean',
        corpo: 'Você tem novidades no portal.',
      });
    }
    if (req.method !== 'POST') return json(res, { erro: 'Método não permitido.' }, 405);

    const secret = process.env.CRON_TOKEN || process.env.SETUP_TOKEN;
    if (!secret || req.headers['x-cron'] !== secret) {
      return json(res, { erro: 'Sem permissão.' }, 403);
    }

    const hoje = hojeSP();
    const mes = hoje.slice(0, 7);
    const today = new Date(`${hoje}T12:00:00Z`);
    const mesAntDate = new Date(today);
    mesAntDate.setUTCDate(1);
    mesAntDate.setUTCMonth(mesAntDate.getUTCMonth() - 1);
    const mesAnt = mesAntDate.toISOString().slice(0, 7);

    const docs = [];
    for (let offset = 0; ; offset += 1000) {
      const { data: pagina, error } = await admin.from('docs')
        .select('id,kind,client_id,chave,data,created_at')
        .in('kind', ['client', 'pay', 'appr', 'news', 'lido', 'push', 'contato', 'fb'])
        .order('created_at')
        .range(offset, offset + 999);
      if (error) throw error;
      docs.push(...(pagina || []));
      if ((pagina || []).length < 1000) break;
    }
    const de = (kind) => docs.filter((doc) => doc.kind === kind);
    const clients = de('client').filter((client) => client.data?.ativo !== false);
    const news = de('news').sort((a, b) => (a.data.sem < b.data.sem ? 1 : -1))[0];

    const { data: secrets, error: secretError } = await admin.from('segredos')
      .select('nome,valor')
      .in('nome', ['vapid_privada', 'vapid_publica']);
    if (secretError) throw secretError;
    const privateKey = secrets?.find((secretItem) => secretItem.nome === 'vapid_privada')?.valor;
    const publicKey = secrets?.find((secretItem) => secretItem.nome === 'vapid_publica')?.valor;
    const { data: cleanDoc, error: cleanError } = await admin.from('docs')
      .select('data')
      .eq('chave', 'clean')
      .maybeSingle();
    if (cleanError) throw cleanError;
    const resend = process.env.RESEND_API_KEY;
    const remetente = process.env.EMAIL_REMETENTE || 'Portal Clean <onboarding@resend.dev>';
    const siteUrl = process.env.SITE_URL || '';
    const resumo = {};

    for (const client of clients) {
      const clientId = client.id;
      const messages = [];

      const venc = Math.min(28, Math.max(1, Number(client.data.venc) || 10));
      const inicio = String(client.data.inicio || mes);
      if (inicio <= mes && client.data.valor) {
        const chave = `pay:${clientId}:${mes}`;
        if (!docs.some((doc) => doc.chave === chave)) {
          const nova = {
            kind: 'pay',
            client_id: clientId,
            chave,
            data: {
              cid: clientId,
              mes,
              venc: `${mes}-${p2(venc)}`,
              valor: Number(client.data.valor),
              pago: false,
              pagoEm: '',
              recibo: '',
              boleto: null,
            },
          };
          const { error } = await admin.from('docs')
            .upsert(nova, { onConflict: 'chave', ignoreDuplicates: true });
          if (error) throw error;
          docs.push({ id: '', created_at: '', ...nova });
        }
      }

      for (const payment of de('pay').filter((doc) => doc.client_id === clientId && !doc.data.pago)) {
        const remaining = dias(payment.data.venc, hoje);
        const monthIndex = Number(payment.data.mes.slice(5, 7)) - 1;
        if (remaining <= 5) {
          messages.push(remaining < 0
            ? `Seu pagamento de ${MESES[monthIndex]} está em atraso (${brl(payment.data.valor)}).`
            : remaining === 0
              ? `Seu pagamento de ${brl(payment.data.valor)} vence hoje.`
              : `Seu pagamento de ${brl(payment.data.valor)} vence em ${remaining} dia${remaining > 1 ? 's' : ''}.`);
        }
      }

      const approval = de('appr').find((doc) => doc.client_id === clientId);
      if (approval && !approval.data.sent && (approval.data.items || []).length) {
        const remaining = approval.data.prazo ? dias(approval.data.prazo, hoje) : 99;
        if (remaining >= -1) {
          messages.push(`${approval.data.items.length} conteúdos esperando sua aprovação${approval.data.prazo
            ? (remaining <= 0 ? ' (prazo hoje)' : ` até ${approval.data.prazo.slice(8, 10)}/${approval.data.prazo.slice(5, 7)}`)
            : ''}.`);
        }
      }

      const readDoc = de('lido').find((doc) => doc.client_id === clientId);
      if (news && readDoc?.data?.ed !== news.id && readDoc?.data?.avisado !== news.id && (news.data.itens || []).length) {
        messages.push('Saiu a nova edição do Fique por dentro.');
        const { error } = await admin.from('docs').upsert({
          kind: 'lido',
          client_id: clientId,
          chave: `lido:${clientId}`,
          data: { ...(readDoc?.data || {}), avisado: news.id },
        }, { onConflict: 'chave' });
        if (error) throw error;
      }

      const day = Number(hoje.slice(8, 10));
      if (day <= 5 && inicio <= mesAnt && !de('fb').some((doc) => doc.client_id === clientId && doc.data.mes === mesAnt)) {
        messages.push(`Conte como foi ${MESES[Number(mesAnt.slice(5, 7)) - 1]} com a Clean: deixe seu feedback do mês.`);
      }
      if (!messages.length) continue;

      resumo[client.data.nome] = messages;
      const latest = { titulo: 'Portal Clean', corpo: messages.join(' '), url: siteUrl || './' };

      for (const subscription of de('push').filter((doc) => doc.client_id === clientId)) {
        const { error } = await admin.from('docs')
          .update({ data: { ...subscription.data, ultimo: latest } })
          .eq('id', subscription.id);
        if (error) throw error;
        if (!privateKey || !publicKey) continue;
        try {
          const response = await enviarPush(
            subscription.data.endpoint,
            JSON.parse(privateKey),
            publicKey,
            cleanDoc?.data?.email || '',
          );
          if (response.status === 404 || response.status === 410) {
            const { error: deleteError } = await admin.from('docs').delete().eq('id', subscription.id);
            if (deleteError) throw deleteError;
          } else if (!response.ok) {
            console.error('Falha ao enviar push:', response.status);
          }
        } catch (error) {
          console.error('Falha ao enviar push:', error);
        }
      }

      const email = de('contato').find((doc) => doc.client_id === clientId)?.data?.email;
      if (resend && email) {
        try {
          const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: `Bearer ${resend}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              from: remetente,
              to: [email],
              subject: 'Lembretes do Portal Clean',
              text: `Olá, ${client.data.nome}!\n\n${messages.map((message) => `• ${message}`).join('\n')}\n\n${siteUrl ? `Acesse: ${siteUrl}\n\n` : ''}Equipe Clean`,
            }),
            signal: AbortSignal.timeout(15_000),
          });
          if (!response.ok) console.error('Falha ao enviar e-mail de lembrete:', response.status);
        } catch (error) {
          console.error('Falha ao enviar e-mail de lembrete:', error);
        }
      }
    }
    return json(res, { hoje, avisos: resumo });
  } catch (error) {
    console.error('Erro na rota lembretes:', error);
    return json(res, { erro: `Erro nos lembretes: ${error.message || String(error)}` }, 500);
  }
};
