require('dotenv').config();
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const { getAdmin, json } = require('./server/common');
const routes = {
  '/api/acesso': require('./server/routes/acesso'),
  '/api/agenda': require('./server/routes/agenda'),
  '/api/ia': require('./server/routes/ia'),
  '/api/lembretes': require('./server/routes/lembretes'),
};

const WEB_ROOT = path.join(__dirname, 'web');
const PORT = Number(process.env.PORT || 3000);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('PORT precisa ser um número entre 1 e 65535.');
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  const route = routes[url.pathname];
  if (route) {
    res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*');
    res.setHeader('Access-Control-Allow-Headers', 'authorization, x-client-info, apikey, content-type, x-cron');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    let body = {};
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      try {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 1_000_000) {
            json(res, { erro: 'Corpo da requisição muito grande.' }, 413);
            return;
          }
          chunks.push(chunk);
        }
        if (chunks.length) {
          try {
            body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          } catch {
            json(res, { erro: 'Corpo JSON inválido.' }, 400);
            return;
          }
          if (!body || typeof body !== 'object' || Array.isArray(body)) {
            json(res, { erro: 'Corpo da requisição inválido.' }, 400);
            return;
          }
        }
      } catch (error) {
        console.error('Falha ao ler a requisição:', error);
        json(res, { erro: 'Não foi possível ler a requisição.' }, 400);
        return;
      }
    }

    try {
      await route({ req, res, url, body, admin: getAdmin() });
    } catch (error) {
      console.error(`Erro na rota ${url.pathname}:`, error);
      json(res, { erro: 'Erro interno no servidor.' }, 500);
    }
    return;
  }

  if (url.pathname === '/health') {
    json(res, { ok: true });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400);
    res.end();
    return;
  }

  const file = pathname === '/'
    ? path.join(WEB_ROOT, 'index.html')
    : path.resolve(WEB_ROOT, `.${pathname.replace(/\//g, path.sep)}`);
  const relative = path.relative(WEB_ROOT, file);
  if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    res.writeHead(403);
    res.end();
    return;
  }

  fs.stat(file, (statError, stats) => {
    if (statError || !stats.isFile()) {
      res.writeHead(404);
      res.end('Não encontrado.');
      return;
    }

    res.writeHead(200, {
      'Content-Length': stats.size,
      'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(file);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Portal Clean disponível em http://localhost:${PORT}`);
});
