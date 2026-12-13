const { createClient } = require('@supabase/supabase-js');

let admin;

function getAdmin() {
  if (admin) return admin;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.');
  admin = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return admin;
}

function json(res, body, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function getProfile(req, adminClient) {
  const jwt = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!jwt) return { error: jsonError('Faça login novamente.', 401) };
  const { data, error } = await adminClient.auth.getUser(jwt);
  if (error || !data.user) return { error: jsonError('Faça login novamente.', 401) };
  const { data: profile, error: profileError } = await adminClient
    .from('perfis')
    .select('papel,client_id,nome')
    .eq('user_id', data.user.id)
    .maybeSingle();
  if (profileError) throw profileError;
  return { user: data.user, profile };
}

function jsonError(message, status) {
  return { message, status };
}

module.exports = { getAdmin, getProfile, isObject, json };
