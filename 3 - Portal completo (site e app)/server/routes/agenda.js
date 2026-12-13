const { getProfile, isObject, json } = require('../common');

const TZ = 'America/Sao_Paulo';
const OFFSET = '-03:00';
const DURACAO = { 'Reunião': 45, 'Captação de Reels': 120 };
const ACOES = new Set(['ocupados', 'criar', 'mover', 'cancelar']);
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const GOOGLE_TIMEOUT_MS = 15_000;

function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function isTime(value) {
  return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function isBooking(value) {
  return isObject(value) &&
    typeof value.tipo === 'string' && value.tipo.trim().length > 0 &&
    isDate(value.data) && isTime(value.hora) &&
    (value.gid === undefined || typeof value.gid === 'string');
}

async function readJson(response) {
  try {
    const body = await response.json();
    return isObject(body) ? body : {};
  } catch {
    return {};
  }
}

function apiError(body, fallback) {
  if (typeof body.error_description === 'string') return body.error_description;
  if (typeof body.error === 'string') return body.error;
  if (isObject(body.error) && typeof body.error.message === 'string') return body.error.message;
  return fallback;
}

function text(value, fallback = '') {
  return typeof value === 'string' ? value.trim() : fallback;
}

function b64u(value) {
  return Buffer.from(typeof value === 'string' ? value : value).toString('base64url');
}

async function tokenGoogle(account) {
  const pem = account.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Buffer.from(pem, 'base64');
  const key = await crypto.subtle.importKey(
    'pkcs8',
    der,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const now = Math.floor(Date.now() / 1000);
  const header = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64u(JSON.stringify({
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/calendar',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }));
  const signature = new Uint8Array(await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    Buffer.from(`${header}.${claims}`),
  ));
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claims}.${b64u(signature)}`,
    }),
    signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
  });
  const result = await readJson(response);
  if (!response.ok) throw new Error(`Google recusou o acesso: ${apiError(result, 'falha na autenticação')}`);
  if (typeof result.access_token !== 'string' || !result.access_token) {
    throw new Error('Google não retornou um token de acesso válido.');
  }
  return result.access_token;
}

function horario(date, time, minutes) {
  const start = new Date(`${date}T${time}:00${OFFSET}`);
  if (Number.isNaN(start.getTime())) throw new Error('Data ou horário do agendamento inválido.');
  const end = new Date(start.getTime() + minutes * 60_000);
  return {
    start: { dateTime: start.toISOString(), timeZone: TZ },
    end: { dateTime: end.toISOString(), timeZone: TZ },
  };
}

function fetchGoogle(url, init) {
  return fetch(url, { ...init, signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS) });
}

module.exports = async function agenda({ req, res, body, admin }) {
  if (req.method !== 'POST') return json(res, { erro: 'Método não permitido.' }, 405);
  try {
    const auth = await getProfile(req, admin);
    if (auth.error) return json(res, { erro: auth.error.message }, auth.error.status);
    const { profile } = auth;
    if (!profile || !['equipe', 'cliente'].includes(profile.papel)) {
      return json(res, { erro: 'Acesso não encontrado.' }, 403);
    }
    const clientId = typeof profile.client_id === 'string' ? profile.client_id : null;
    if (profile.papel === 'cliente' && !clientId) {
      return json(res, { erro: 'Acesso não encontrado.' }, 403);
    }
    if (typeof body.acao !== 'string' || !ACOES.has(body.acao)) {
      return json(res, { erro: 'Ação inválida.' }, 400);
    }
    const action = body.acao;

    let doc = null;
    let booking = null;
    if (action !== 'ocupados') {
      if (typeof body.id !== 'string' || !UUID.test(body.id)) {
        return json(res, { erro: 'Agendamento não encontrado.' }, 404);
      }
      const { data, error } = await admin.from('docs')
        .select('id,client_id,data')
        .eq('id', body.id)
        .eq('kind', 'booking')
        .maybeSingle();
      if (error) throw error;
      if (!isObject(data) || typeof data.id !== 'string') {
        return json(res, { erro: 'Agendamento não encontrado.' }, 404);
      }
      if (profile.papel === 'cliente' && data.client_id !== clientId) {
        return json(res, { erro: 'Sem permissão.' }, 403);
      }
      if (typeof data.client_id !== 'string') {
        return json(res, { erro: 'O agendamento não está vinculado a um cliente.' }, 409);
      }
      doc = { id: data.id, client_id: data.client_id, data: data.data };
      if (!isBooking(doc.data)) {
        return json(res, { erro: 'Data, horário ou tipo do agendamento inválido.' }, 400);
      }
      booking = doc.data;
    }

    if (action === 'ocupados' && (!isDate(body.de) || !isDate(body.ate) || body.de > body.ate)) {
      return json(res, { erro: 'Informe um intervalo de datas válido.' }, 400);
    }
    const serviceAccountJson = process.env.GOOGLE_SERVICE_ACCOUNT;
    const calendarId = process.env.GOOGLE_CALENDAR_ID?.trim();
    if (!serviceAccountJson && !calendarId) {
      if (action === 'ocupados') return json(res, { configurado: false, ocupados: [] });
      if (booking?.gid) {
        return json(res, { erro: 'O evento está vinculado ao Google Agenda, mas a integração não está configurada.' }, 503);
      }
      return json(res, { configurado: false });
    }
    if (!serviceAccountJson || !calendarId) {
      return json(res, { erro: 'Configure GOOGLE_SERVICE_ACCOUNT e GOOGLE_CALENDAR_ID.' }, 503);
    }

    let account;
    try {
      account = JSON.parse(serviceAccountJson);
    } catch {
      return json(res, { erro: 'GOOGLE_SERVICE_ACCOUNT não contém JSON válido.' }, 500);
    }
    if (!isObject(account) || typeof account.client_email !== 'string' || typeof account.private_key !== 'string') {
      return json(res, { erro: 'GOOGLE_SERVICE_ACCOUNT não contém as credenciais necessárias.' }, 500);
    }

    const token = await tokenGoogle(account);
    const api = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;
    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    if (action === 'ocupados') {
      const nextDay = new Date(`${body.ate}T00:00:00.000Z`);
      nextDay.setUTCDate(nextDay.getUTCDate() + 1);
      const response = await fetchGoogle('https://www.googleapis.com/calendar/v3/freeBusy', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          timeMin: `${body.de}T00:00:00${OFFSET}`,
          timeMax: `${nextDay.toISOString().slice(0, 10)}T00:00:00${OFFSET}`,
          timeZone: TZ,
          items: [{ id: calendarId }],
        }),
      });
      const result = await readJson(response);
      if (!response.ok) throw new Error(apiError(result, 'Falha ao consultar os horários.'));
      const calendar = isObject(result.calendars) ? result.calendars[calendarId] : null;
      if (!isObject(calendar) || !Array.isArray(calendar.busy)) {
        throw new Error('Google não retornou os horários ocupados da agenda.');
      }
      if (Array.isArray(calendar.errors) && calendar.errors.length) {
        throw new Error('Google não conseguiu consultar esta agenda.');
      }
      return json(res, { configurado: true, ocupados: calendar.busy });
    }

    if (!doc || !booking) return json(res, { erro: 'Agendamento não encontrado.' }, 404);
    if (action === 'cancelar') {
      if (booking.gid) {
        const response = await fetchGoogle(`${api}/${encodeURIComponent(booking.gid)}`, { method: 'DELETE', headers });
        if (!response.ok && response.status !== 404) {
          throw new Error(apiError(await readJson(response), 'Falha ao cancelar o evento no Google Agenda.'));
        }
      }
      return json(res, { ok: true });
    }

    const [clientResult, contactResult] = await Promise.all([
      admin.from('docs').select('data').eq('id', doc.client_id).eq('kind', 'client').maybeSingle(),
      admin.from('docs').select('data').eq('chave', `contato:${doc.client_id}`).eq('kind', 'contato').maybeSingle(),
    ]);
    if (clientResult.error) throw clientResult.error;
    if (contactResult.error) throw contactResult.error;
    if (!clientResult.data) return json(res, { erro: 'Cliente do agendamento não encontrado.' }, 404);

    const clientData = isObject(clientResult.data.data) ? clientResult.data.data : {};
    const contactData = isObject(contactResult.data?.data) ? contactResult.data.data : {};
    const event = {
      summary: `${booking.tipo} · ${text(clientData.nome, 'Cliente') || 'Cliente'}`,
      description: `Agendado pelo Portal Clean.\nContato: ${text(contactData.tel, '-')} · ${text(contactData.email, '-')}`,
      location: text(contactData.local),
      ...horario(booking.data, booking.hora, DURACAO[booking.tipo] || 60),
    };

    if (booking.gid) {
      const response = await fetchGoogle(`${api}/${encodeURIComponent(booking.gid)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(event),
      });
      if (response.ok) return json(res, { gid: booking.gid });
      if (response.status !== 404) {
        throw new Error(apiError(await readJson(response), 'Falha ao atualizar o evento no Google Agenda.'));
      }
    }

    const response = await fetchGoogle(api, { method: 'POST', headers, body: JSON.stringify(event) });
    const result = await readJson(response);
    if (!response.ok) throw new Error(apiError(result, 'Falha ao criar o evento no Google Agenda.'));
    if (typeof result.id !== 'string' || !result.id) {
      throw new Error('Google não retornou o identificador do evento criado.');
    }

    const { error: saveError } = await admin.from('docs')
      .update({ data: { ...booking, gid: result.id } })
      .eq('id', doc.id);
    if (saveError) {
      let cleanupError = '';
      try {
        const cleanup = await fetchGoogle(`${api}/${encodeURIComponent(result.id)}`, { method: 'DELETE', headers });
        if (!cleanup.ok && cleanup.status !== 404) {
          cleanupError = apiError(await readJson(cleanup), 'não foi possível remover o evento criado');
        }
      } catch (error) {
        cleanupError = error.message || String(error);
      }
      const detail = cleanupError ? ` A limpeza do evento também falhou: ${cleanupError}` : '';
      throw new Error(`O evento foi criado, mas não foi possível salvar o vínculo no portal: ${saveError.message}.${detail}`);
    }
    return json(res, { gid: result.id });
  } catch (error) {
    console.error('Erro na rota agenda:', error);
    return json(res, { erro: `Erro na agenda: ${error.message || String(error)}` }, 500);
  }
};
