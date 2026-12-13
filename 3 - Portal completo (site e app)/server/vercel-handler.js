const { getAdmin, isObject, json } = require('./common');

const BODY_LIMIT = 1_000_000;

function readBody(req, res) {
  let body = req.body;
  if (body === undefined || body === '') return {};
  if (body === null) {
    json(res, { erro: 'Corpo da requisição inválido.' }, 400);
    return null;
  }
  if (Buffer.isBuffer(body)) body = body.toString('utf8');
  if (typeof body === 'string') {
    if (Buffer.byteLength(body, 'utf8') > BODY_LIMIT) {
      json(res, { erro: 'Corpo da requisição muito grande.' }, 413);
      return null;
    }
    try {
      body = JSON.parse(body);
    } catch {
      json(res, { erro: 'Corpo JSON inválido.' }, 400);
      return null;
    }
  }
  if (!isObject(body)) {
    json(res, { erro: 'Corpo da requisição inválido.' }, 400);
    return null;
  }
  if (Buffer.byteLength(JSON.stringify(body), 'utf8') > BODY_LIMIT) {
    json(res, { erro: 'Corpo da requisição muito grande.' }, 413);
    return null;
  }
  return body;
}

function createVercelHandler(route) {
  return async function vercelHandler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*');
    res.setHeader('Access-Control-Allow-Headers', 'authorization, x-client-info, apikey, content-type, x-cron');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Vary', 'Origin');

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    const body = req.method === 'GET' || req.method === 'HEAD' ? {} : readBody(req, res);
    if (body === null) return;

    try {
      await route({
        req,
        res,
        url: new URL(req.url || '/', 'http://localhost'),
        body,
        admin: getAdmin(),
      });
    } catch (error) {
      console.error('Erro na função Vercel:', error);
      json(res, { erro: 'Erro interno no servidor.' }, 500);
    }
  };
}

module.exports = createVercelHandler;
