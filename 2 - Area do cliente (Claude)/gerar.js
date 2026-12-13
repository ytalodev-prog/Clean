'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

const CLIENT_KINDS = new Set([
  'client', 'contato', 'brief', 'onb', 'post', 'reel', 'week', 'idea',
  'appr', 'pay', 'contrato', 'fb', 'booking', 'lab',
]);
const GLOBAL_KINDS = new Set(['news', 'pix', 'clean', 'block', 'extra']);

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function pythonTruthy(value) {
  if (value === null || value === undefined || value === false || value === 0 || value === '') return false;
  if (Array.isArray(value) || isObject(value)) return Object.keys(value).length > 0;
  return true;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function brazilTimestamp(date) {
  const local = new Date(date.getTime() - 3 * 60 * 60 * 1000);
  const iso = local.toISOString();
  return {
    date: iso.slice(0, 10),
    display: `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)} às ${iso.slice(11, 16)}`,
  };
}

function safeJsonForHtml(value) {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (character) => ({
    '<': '\\u003c',
    '>': '\\u003e',
    '&': '\\u0026',
    '\u2028': '\\u2028',
    '\u2029': '\\u2029',
  })[character]);
}

async function generateClientPortal({ docsPath, clientId, outputPath, assetsPath }) {
  const docsRaw = JSON.parse(await fs.readFile(docsPath, 'utf8'));
  if (!Array.isArray(docsRaw)) throw new Error('O arquivo de dados deve conter uma lista JSON de documentos.');

  const assetMap = assetsPath ? JSON.parse(await fs.readFile(assetsPath, 'utf8')) : {};
  if (!isObject(assetMap)) throw new Error('O mapa de arquivos deve ser um objeto JSON.');

  const today = brazilTimestamp(new Date()).date;
  const assets = new Set();
  const occupied = [];
  const docs = [];
  let client = null;

  for (const record of docsRaw) {
    if (!isObject(record)) throw new Error('Cada documento deve ser um objeto JSON.');
    const document = isObject(record.data) ? record.data : record;
    const kind = document.kind;
    const owner = document.client_id;

    if (kind === 'booking' && owner !== clientId) {
      const booking = isObject(document.data) ? document.data : {};
      if (String(booking.data || '') >= today) {
        occupied.push({ data: booking.data, hora: booking.hora });
      }
      continue;
    }
    if (!(GLOBAL_KINDS.has(kind) && !pythonTruthy(owner)) && !(CLIENT_KINDS.has(kind) && owner === clientId)) continue;

    const body = isObject(document.data) ? JSON.parse(JSON.stringify(document.data)) : {};
    if (kind === 'client') {
      delete body.key;
      client = body;
    }
    if (kind === 'week' && !pythonTruthy(body.pub)) continue;
    if (kind === 'contrato') replaceAsset(body, assetMap, assets);
    if (kind === 'pay') {
      replaceAsset(body.boleto, assetMap, assets);
      replaceAsset(body.recibo, assetMap, assets);
    }
    if (kind === 'block' && String(body.data || '') < today) continue;

    docs.push({
      id: document.id || record.id,
      kind,
      client_id: owner,
      chave: document.chave,
      data: body,
      por: document.por,
      created_at: document.created_at || '',
    });
  }

  if (!pythonTruthy(client)) throw new Error(`Cliente não encontrado: ${clientId}`);
  if (!pythonTruthy(client.stories)) {
    for (let index = docs.length - 1; index >= 0; index -= 1) {
      if (docs[index].kind === 'lab') docs.splice(index, 1);
    }
  }
  docs.sort((left, right) => String(left.created_at).localeCompare(String(right.created_at)));

  const now = brazilTimestamp(new Date());
  const data = {
    cid: clientId,
    atualizado: now.display,
    docs,
    ocupados: occupied,
  };
  const templatePath = path.join(__dirname, 'index.tpl.html');
  const template = await fs.readFile(templatePath, 'utf8');
  const title = `Clean · ${escapeHtml(client.nome || 'Cliente')}`;
  const html = template
    .replace('__DADOS__', safeJsonForHtml(data))
    .replace('__TITULO__', title);

  await fs.writeFile(outputPath, html, 'utf8');
  await fs.writeFile(`${outputPath}.assets.json`, `${JSON.stringify([...assets].sort(), null, 2)}\n`, 'utf8');
  console.log(`OK: ${client.nome || 'Cliente'}, ${docs.length} documentos, ${assets.size} arquivos.`);
}

function replaceAsset(value, assetMap, assets) {
  if (!isObject(value) || !value.asset) return;
  const asset = value.asset;
  assets.add(asset);
  if (Object.prototype.hasOwnProperty.call(assetMap, asset)) value.asset = assetMap[asset];
}

async function main(args) {
  if (args.length < 3 || args.length > 4) {
    throw new Error('Uso: node gerar.js docs.json <client_id> saida.html [mapa_assets.json]');
  }
  await generateClientPortal({
    docsPath: args[0],
    clientId: args[1],
    outputPath: args[2],
    assetsPath: args[3],
  });
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`Erro ao gerar a página do cliente: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { generateClientPortal };
