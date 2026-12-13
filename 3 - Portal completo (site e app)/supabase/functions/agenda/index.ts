// PORTAL CLEAN · função "agenda"
// Sincroniza os agendamentos do portal com o Google Agenda.
import { createClient } from "@supabase/supabase-js";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const TZ = "America/Sao_Paulo";
const OFFSET = "-03:00";
const DURACAO: Record<string, number> = {
  "Reunião": 45,
  "Captação de Reels": 120,
};
const ACOES: ReadonlySet<string> = new Set([
  "ocupados",
  "criar",
  "mover",
  "cancelar",
]);
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const GOOGLE_TIMEOUT_MS = 15_000;

type JsonObject = Record<string, unknown>;
type Booking = JsonObject & {
  tipo: string;
  data: string;
  hora: string;
  gid?: string;
};

declare const Deno: {
  env: {
    get(name: string): string | undefined;
  };
  serve(handler: (req: Request) => Response | Promise<Response>): unknown;
};

const json = (body: JsonObject, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" },
  });

function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(timestamp) &&
    new Date(timestamp).toISOString().slice(0, 10) === value;
}

function isTime(value: unknown): value is string {
  return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function isBooking(value: unknown): value is Booking {
  return isObject(value) &&
    typeof value.tipo === "string" &&
    value.tipo.trim().length > 0 &&
    isDate(value.data) &&
    isTime(value.hora) &&
    (value.gid === undefined || typeof value.gid === "string");
}

async function readJson(response: Response): Promise<JsonObject> {
  try {
    const body: unknown = await response.json();
    return isObject(body) ? body : {};
  } catch {
    return {};
  }
}

function apiError(body: JsonObject, fallback: string): string {
  if (typeof body.error_description === "string") return body.error_description;
  if (typeof body.error === "string") return body.error;
  if (isObject(body.error) && typeof body.error.message === "string") {
    return body.error.message;
  }
  return fallback;
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function b64u(value: string | Uint8Array): string {
  const bytes = typeof value === "string"
    ? new TextEncoder().encode(value)
    : value;
  let binary = "";
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(
    /=+$/,
    "",
  );
}

async function tokenGoogle(
  account: { client_email: string; private_key: string },
): Promise<string> {
  const pem = account.private_key.replace(/-----[^-]+-----/g, "").replace(
    /\s+/g,
    "",
  );
  const der = Uint8Array.from(
    atob(pem),
    (character) => character.charCodeAt(0),
  );
  const key = await crypto.subtle.importKey(
    "pkcs8",
    der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const now = Math.floor(Date.now() / 1000);
  const header = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64u(JSON.stringify({
    iss: account.client_email,
    scope: "https://www.googleapis.com/auth/calendar",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  }));
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      "RSASSA-PKCS1-v1_5",
      key,
      new TextEncoder().encode(`${header}.${claims}`),
    ),
  );
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${header}.${claims}.${b64u(signature)}`,
    }),
    signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
  });
  const body = await readJson(response);
  if (!response.ok) {
    throw new Error(
      `Google recusou o acesso: ${apiError(body, "falha na autenticação")}`,
    );
  }
  if (typeof body.access_token !== "string" || !body.access_token) {
    throw new Error("Google não retornou um token de acesso válido.");
  }
  return body.access_token;
}

function horario(date: string, time: string, minutes: number) {
  const start = new Date(`${date}T${time}:00${OFFSET}`);
  if (Number.isNaN(start.getTime())) {
    throw new Error("Data ou horário do agendamento inválido.");
  }
  const end = new Date(start.getTime() + minutes * 60_000);
  return {
    start: { dateTime: start.toISOString(), timeZone: TZ },
    end: { dateTime: end.toISOString(), timeZone: TZ },
  };
}

function fetchGoogle(url: string, init: RequestInit): Promise<Response> {
  return fetch(url, {
    ...init,
    signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") {
    return json({ erro: "Método não permitido." }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) {
      console.error(
        "SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY não configurado.",
      );
      return json({ erro: "Configuração do Supabase incompleta." }, 500);
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const jwt = req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)
      ?.[1];
    if (!jwt) return json({ erro: "Faça login novamente." }, 401);

    const { data: userData, error: userError } = await admin.auth.getUser(jwt);
    if (userError || !userData.user) {
      return json({ erro: "Faça login novamente." }, 401);
    }

    const { data: profile, error: profileError } = await admin
      .from("perfis")
      .select("papel,client_id")
      .eq("user_id", userData.user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (
      !isObject(profile) ||
      (profile.papel !== "equipe" && profile.papel !== "cliente")
    ) {
      return json({ erro: "Acesso não encontrado." }, 403);
    }

    const clientId = typeof profile.client_id === "string"
      ? profile.client_id
      : null;
    if (profile.papel === "cliente" && !clientId) {
      return json({ erro: "Acesso não encontrado." }, 403);
    }

    let parsedBody: unknown;
    try {
      parsedBody = await req.json();
    } catch {
      return json({ erro: "Corpo JSON inválido." }, 400);
    }
    if (!isObject(parsedBody)) {
      return json({ erro: "Corpo da requisição inválido." }, 400);
    }
    const body = parsedBody;
    if (typeof body.acao !== "string" || !ACOES.has(body.acao)) {
      return json({ erro: "Ação inválida." }, 400);
    }
    const action = body.acao;

    let bookingDoc: { id: string; client_id: string; data: unknown } | null =
      null;
    if (action !== "ocupados") {
      if (typeof body.id !== "string" || !UUID.test(body.id)) {
        return json({ erro: "Agendamento não encontrado." }, 404);
      }
      const { data, error } = await admin
        .from("docs")
        .select("id,client_id,data")
        .eq("id", body.id)
        .eq("kind", "booking")
        .maybeSingle();
      if (error) throw error;
      if (!isObject(data) || typeof data.id !== "string") {
        return json({ erro: "Agendamento não encontrado." }, 404);
      }
      if (profile.papel === "cliente" && data.client_id !== clientId) {
        return json({ erro: "Sem permissão." }, 403);
      }
      if (typeof data.client_id !== "string") {
        return json(
          { erro: "O agendamento não está vinculado a um cliente." },
          409,
        );
      }
      bookingDoc = { id: data.id, client_id: data.client_id, data: data.data };
    }

    const doc = bookingDoc;
    let booking: Booking | null = null;
    if (action !== "ocupados") {
      if (!doc) return json({ erro: "Agendamento não encontrado." }, 404);
      if (!isBooking(doc.data)) {
        return json(
          { erro: "Data, horário ou tipo do agendamento inválido." },
          400,
        );
      }
      booking = doc.data;
    }

    if (
      action === "ocupados" &&
      (!isDate(body.de) || !isDate(body.ate) || body.de > body.ate)
    ) {
      return json({ erro: "Informe um intervalo de datas válido." }, 400);
    }

    const serviceAccountJson = Deno.env.get("GOOGLE_SERVICE_ACCOUNT");
    const calendarId = Deno.env.get("GOOGLE_CALENDAR_ID")?.trim();
    if (!serviceAccountJson && !calendarId) {
      if (action === "ocupados") {
        return json({ configurado: false, ocupados: [] });
      }
      if (booking?.gid) {
        return json({
          erro: "O evento está vinculado ao Google Agenda, mas a integração não está configurada.",
        }, 503);
      }
      return json({ configurado: false });
    }
    if (!serviceAccountJson || !calendarId) {
      return json({
        erro: "Configure GOOGLE_SERVICE_ACCOUNT e GOOGLE_CALENDAR_ID.",
      }, 503);
    }

    let account: unknown;
    try {
      account = JSON.parse(serviceAccountJson);
    } catch {
      return json(
        { erro: "GOOGLE_SERVICE_ACCOUNT não contém JSON válido." },
        500,
      );
    }
    if (
      !isObject(account) || typeof account.client_email !== "string" ||
      typeof account.private_key !== "string"
    ) {
      return json({
        erro: "GOOGLE_SERVICE_ACCOUNT não contém as credenciais necessárias.",
      }, 500);
    }

    const token = await tokenGoogle({
      client_email: account.client_email,
      private_key: account.private_key,
    });
    const api = `https://www.googleapis.com/calendar/v3/calendars/${
      encodeURIComponent(calendarId)
    }/events`;
    const headers = {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };

    if (action === "ocupados") {
      const nextDay = new Date(`${body.ate}T00:00:00.000Z`);
      nextDay.setUTCDate(nextDay.getUTCDate() + 1);
      const response = await fetchGoogle(
        "https://www.googleapis.com/calendar/v3/freeBusy",
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            timeMin: `${body.de}T00:00:00${OFFSET}`,
            timeMax: `${nextDay.toISOString().slice(0, 10)}T00:00:00${OFFSET}`,
            timeZone: TZ,
            items: [{ id: calendarId }],
          }),
        },
      );
      const result = await readJson(response);
      if (!response.ok) {
        throw new Error(apiError(result, "Falha ao consultar os horários."));
      }
      const calendars = result.calendars;
      const calendar = isObject(calendars) ? calendars[calendarId] : null;
      if (!isObject(calendar) || !Array.isArray(calendar.busy)) {
        throw new Error("Google não retornou os horários ocupados da agenda.");
      }
      if (Array.isArray(calendar.errors) && calendar.errors.length > 0) {
        throw new Error("Google não conseguiu consultar esta agenda.");
      }
      return json({ configurado: true, ocupados: calendar.busy });
    }

    if (!doc || !booking) {
      return json({ erro: "Agendamento não encontrado." }, 404);
    }

    if (action === "cancelar") {
      if (booking.gid) {
        const response = await fetchGoogle(
          `${api}/${encodeURIComponent(booking.gid)}`,
          {
            method: "DELETE",
            headers,
          },
        );
        if (!response.ok && response.status !== 404) {
          const result = await readJson(response);
          throw new Error(
            apiError(result, "Falha ao cancelar o evento no Google Agenda."),
          );
        }
      }
      return json({ ok: true });
    }

    const [clientResult, contactResult] = await Promise.all([
      admin.from("docs").select("data").eq("id", doc.client_id).eq(
        "kind",
        "client",
      ).maybeSingle(),
      admin.from("docs").select("data").eq("chave", `contato:${doc.client_id}`)
        .eq("kind", "contato").maybeSingle(),
    ]);
    if (clientResult.error) throw clientResult.error;
    if (contactResult.error) throw contactResult.error;
    if (!clientResult.data) {
      return json({ erro: "Cliente do agendamento não encontrado." }, 404);
    }

    const clientData = isObject(clientResult.data.data)
      ? clientResult.data.data
      : {};
    const contactData = isObject(contactResult.data?.data)
      ? contactResult.data.data
      : {};
    const clientName = text(clientData.nome, "Cliente") || "Cliente";
    const phone = text(contactData.tel, "-");
    const email = text(contactData.email, "-");
    const event = {
      summary: `${booking.tipo} · ${clientName}`,
      description: `Agendado pelo Portal Clean.\nContato: ${phone} · ${email}`,
      location: text(contactData.local),
      ...horario(booking.data, booking.hora, DURACAO[booking.tipo] || 60),
    };

    if (booking.gid) {
      const response = await fetchGoogle(
        `${api}/${encodeURIComponent(booking.gid)}`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify(event),
        },
      );
      if (response.ok) return json({ gid: booking.gid });
      if (response.status !== 404) {
        const result = await readJson(response);
        throw new Error(
          apiError(result, "Falha ao atualizar o evento no Google Agenda."),
        );
      }
    }

    const response = await fetchGoogle(api, {
      method: "POST",
      headers,
      body: JSON.stringify(event),
    });
    const result = await readJson(response);
    if (!response.ok) {
      throw new Error(
        apiError(result, "Falha ao criar o evento no Google Agenda."),
      );
    }
    if (typeof result.id !== "string" || !result.id) {
      throw new Error("Google não retornou o identificador do evento criado.");
    }

    const { error: saveError } = await admin
      .from("docs")
      .update({ data: { ...booking, gid: result.id } })
      .eq("id", doc.id);
    if (saveError) {
      let cleanupError = "";
      try {
        const cleanup = await fetchGoogle(
          `${api}/${encodeURIComponent(result.id)}`,
          {
            method: "DELETE",
            headers,
          },
        );
        if (!cleanup.ok && cleanup.status !== 404) {
          const cleanupBody = await readJson(cleanup);
          cleanupError = apiError(
            cleanupBody,
            "não foi possível remover o evento criado",
          );
        }
      } catch (error) {
        cleanupError = error instanceof Error ? error.message : String(error);
      }
      const detail = cleanupError
        ? ` A limpeza do evento também falhou: ${cleanupError}`
        : "";
      throw new Error(
        `O evento foi criado, mas não foi possível salvar o vínculo no portal: ${saveError.message}.${detail}`,
      );
    }
    return json({ gid: result.id });
  } catch (error) {
    console.error("Erro na função agenda:", error);
    const message = error instanceof Error ? error.message : String(error);
    return json({ erro: `Erro na agenda: ${message}` }, 500);
  }
});
