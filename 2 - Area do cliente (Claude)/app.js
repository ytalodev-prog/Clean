// =====================================================================
// PORTAL CLEAN · área do cliente (página de leitura, respostas pelo WhatsApp)
// =====================================================================
{
const CFG = self.CLEAN_CONFIG || {};
const DOMINIO = 'acesso.portalclean.app';
const TEAM = ['Agência Clean', 'Rhuan Ferreira', 'Yasmin Gregorio'];
const DADOS = JSON.parse(document.getElementById('dados').textContent);
const UIKEY = 'cleancli.' + DADOS.cid;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = (n) => Number(n || 0).toLocaleString('pt-BR');
const p2 = (n) => String(n).padStart(2, '0');
const D = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dm = (s) => { if (!s) return ''; const d = D(s); return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}`; };
const dmy = (s) => { if (!s) return ''; const d = D(s); return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`; };
const hm = () => { const d = new Date(); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
const HOJE = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; })();
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES3 = MES.map((m) => m.slice(0, 3));
const mesNome = (m) => { const d = D(m + '-01'); return MES[d.getMonth()] + ' de ' + d.getFullYear(); };
const mesC = (m) => { const x = mesNome(m); return x[0].toUpperCase() + x.slice(1); };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Math.random().toString(36).slice(2) + Date.now().toString(36));
const days = (a, b) => Math.round((D(a) - D(b)) / 864e5);
const pct = (v) => (isFinite(v) ? v : 0).toFixed(1).replace('.', ',') + '%';
const TIPO = { Reels: 't-reels', Carrossel: 't-car', 'Estático': 't-est' };
const ST = { publicado: ['Publicado', 's-pub'], aprovado: ['Aprovado', 's-ok'], aguardando: ['Aguardando aprovação', 's-wait'], ajuste: ['Ajuste pedido', 's-adj'], producao: ['Em produção', 's-prod'] };
const ONB = ['Contrato assinado via gov.br', 'Briefing respondido', 'Acessos enviados (Instagram e Meta Business)', 'Reunião de kickoff', 'Primeira captação'];
const DURACAO = { 'Reunião': 45, 'Captação de Reels': 120 };
const LAB_PADRAO = {
  cron: 'Seg | Bastidores da semana | Enquete: o que você quer ver?\nTer | Dica rápida em 3 telas | Caixinha de perguntas\nQua | Respostas da caixinha | Link para agendar\nQui | Rotina da equipe | Quiz rápido\nSex | Reforço do post do feed | Contagem regressiva',
  vis: 'Antes e depois com uma linha desenhada por cima\nCâmera no chão mostrando de perto\nTexto grande sobre a cor da marca, sem foto\nMãos trabalhando, sem mostrar dados de clientes',
  fmt: 'Dica em 3 telas\nEnquete + resposta no dia seguinte\nCaixinha de perguntas\nQuiz\nBastidor sem roteiro\nFigurinha de link',
  hooks: 'Você faz isso todo dia e não percebe\nResponde rápido: sim ou não?\nO erro que mais vejo por aqui\nFiz um teste com a equipe hoje',
  ctas: 'Responde a enquete que amanhã eu trago a resposta\nToca no link e garante seu horário\nManda para quem precisa ouvir isso\nMe conta na caixinha',
};

// semanas (segunda a domingo)
const segunda = (d) => { const x = new Date(d); const w = (x.getDay() + 6) % 7; x.setDate(x.getDate() - w); return x; };
const somaDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const rotuloSemana = (ini) => { const fim = somaDias(ini, 6); return ini.getMonth() === fim.getMonth() ? `${p2(ini.getDate())}–${p2(fim.getDate())} ${MES3[fim.getMonth()]}` : `${p2(ini.getDate())} ${MES3[ini.getMonth()]}–${p2(fim.getDate())} ${MES3[fim.getMonth()]}`; };
const extensoSemana = (ini) => { const fim = somaDias(ini, 6); return ini.getMonth() === fim.getMonth() ? `${ini.getDate()} a ${fim.getDate()} de ${MES[fim.getMonth()]}` : `${ini.getDate()} de ${MES[ini.getMonth()]} a ${fim.getDate()} de ${MES[fim.getMonth()]}`; };

// ---------------------------------------------------------------------
// Conexão com o Claude (dados, pessoas, IA, arquivos, downloads)
// ---------------------------------------------------------------------
let DB = null, USER = null, SAMPLE = null, ASSETS = null, DL = null, UID = null;
const WPP = '';
const UIKEY_SUF = '';
// Estado da interface (fica no aparelho)
let UI = { tab: 'inicio', sub: { cal: 'cal', rid: null, ver: null, edit: false, cen: 'pag', ag: 'Reunião', idf: 'Todas', wk: null, fin: 'res', fbn: 0, lg: 'Todos' }, mes: iso(HOJE).slice(0, 7), qd: null, cid: null, finMes: iso(HOJE).slice(0, 7) };
try { const u = JSON.parse(localStorage.getItem(UIKEY)); if (u) UI = { ...UI, ...u, sub: { ...UI.sub, ...(u.sub || {}) } }; } catch (e) { /* sem cache */ }
const qdPadrao = () => ({ nome: '', empresa: '', contato: '', obj: '', itens: {}, desc: 0, val: 15, dval: 0, dloc: '', obs: 'Pagamento mensal via Pix até o dia do vencimento. Contrato mínimo de 3 meses.', porque: '', alcance: '' });
if (!UI.qd) UI.qd = qdPadrao();

// S = dados vindos do banco + estado da interface
let S = null;
const vazio = () => ({ role: null, user: '', myCid: null, preview: false, clients: [], pays: [], posts: [], cposts: [], reels: [], weeks: [], ideas: [], fb: [], bookings: [], blocks: [], extras: [], demands: [], prices: [], quotes: [], log: [], news: [],
  onb: {}, brief: {}, appr: {}, contratos: {}, lido: {}, lab: {}, pix: { tipo: 'CNPJ', chave: '', fav: 'Clean Marketing Digital', banco: '' }, clean: { email: '', tel: '', local: '' }, fin: { reserva: 10, socias: [{ nome: 'Rhuan Ferreira', pct: 50 }, { nome: 'Yasmin Gregorio', pct: 50 }], costs: [] },
  busy: [], gbusy: [], gcfg: null, agLoaded: 0 });
S = vazio();
const syncUI = () => { try { localStorage.setItem(UIKEY, JSON.stringify(UI)); } catch (e) { /* sem espaço */ } };

// ---------------------------------------------------------------------
// Carregar e salvar
// ---------------------------------------------------------------------
const ARR = { client: 'clients', pay: 'pays', post: 'posts', cpost: 'cposts', reel: 'reels', week: 'weeks', idea: 'ideas', fb: 'fb', booking: 'bookings', block: 'blocks', extra: 'extras', demand: 'demands', price: 'prices', quote: 'quotes', log: 'log', news: 'news', cost: 'costs' };
const MAPS = { onb: 'onb', brief: 'brief', appr: 'appr', contrato: 'contratos', lido: 'lido', lab: 'lab' };
const GLOBAL_KINDS = new Set(['news', 'pix', 'clean', 'block', 'extra', 'fin', 'price', 'quote', 'cost', 'log', 'cpost']);
const W_CLIENTE = new Set(['contato', 'brief', 'idea', 'appr', 'reel', 'fb', 'booking', 'lido']);
const DEL_CLIENTE = new Set(['booking']);

function montar(docs) {
  const n = vazio();
  n.role = S.role; n.user = S.user; n.myCid = S.myCid; n.preview = S.preview; n.busy = S.busy; n.gbusy = S.gbusy; n.gcfg = S.gcfg; n.agLoaded = S.agLoaded;
  const contatos = {};
  for (const d of docs) {
    const base = { ...d.data, id: d.id };
    if (d.chave) base._chave = d.chave;
    if (d.client_id && !GLOBAL_KINDS.has(d.kind)) base.cid = d.client_id;
    if (d.kind === 'cost') { n.fin.costs.push(base); continue; }
    if (ARR[d.kind]) { n[ARR[d.kind]].push(base); continue; }
    if (MAPS[d.kind]) { n[MAPS[d.kind]][d.client_id] = d.kind === 'onb' ? (d.data.v || [0, 0, 0, 0, 0]) : { ...d.data }; continue; }
    if (d.kind === 'contato') { contatos[d.client_id] = d.data; continue; }
    if (d.kind === 'pix') n.pix = { ...n.pix, ...d.data };
    if (d.kind === 'clean') n.clean = { ...n.clean, ...d.data };
    if (d.kind === 'fin') n.fin = { ...n.fin, ...d.data, costs: n.fin.costs };
  }
  n.clients.forEach((c) => { const ct = contatos[c.id] || {}; c.email = ct.email || ''; c.tel = ct.tel || ''; c.local = ct.local || ''; });
  n.clients.sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
  n.news.sort((a, b) => (a.sem < b.sem ? 1 : -1));
  n.log.reverse();
  return n;
}
// Transforma o estado em registros do banco
function registros() {
  const out = [];
  const semId = (o) => { const { id, _chave, cid, ...r } = o; return r; };
  const ehCliente = (cid) => S.clients.some((c) => c.id === cid);
  const push = (kind, o, extra = {}) => {
    const cid = extra.client_id !== undefined ? extra.client_id : (GLOBAL_KINDS.has(kind) ? null : (ehCliente(o.cid) ? o.cid : null));
    const data = extra.data || semId(o);
    if (!GLOBAL_KINDS.has(kind) && o.cid && kind !== 'client') data.cid = o.cid;
    out.push({ key: o._chave || o.id, id: o.id, chave: o._chave || null, kind, client_id: cid, data });
  };
  S.clients.forEach((c) => {
    const { email, tel, local, ...r } = c;
    push('client', r, { client_id: c.id, data: semId(r) });
    out.push({ key: 'contato:' + c.id, chave: 'contato:' + c.id, kind: 'contato', client_id: c.id, data: { email: email || '', tel: tel || '', local: local || '' } });
  });
  for (const [kind, arr] of Object.entries(ARR)) {
    if (kind === 'client' || kind === 'cost') continue;
    S[arr].forEach((o) => push(kind, o));
  }
  S.fin.costs.forEach((o) => push('cost', o));
  for (const [kind, map] of Object.entries(MAPS)) {
    for (const [cid, v] of Object.entries(S[map])) {
      if (!v) continue;
      const chave = `${kind}:${cid}`;
      const data = kind === 'onb' ? { v } : { ...v };
      delete data.id; delete data._chave; delete data.cid;
      out.push({ key: chave, chave, kind, client_id: cid, data });
    }
  }
  const { costs, ...fin } = S.fin;
  out.push({ key: 'pix', chave: 'pix', kind: 'pix', client_id: null, data: S.pix });
  out.push({ key: 'clean', chave: 'clean', kind: 'clean', client_id: null, data: S.clean });
  out.push({ key: 'fin', chave: 'fin', kind: 'fin', client_id: null, data: fin });
  return out;
}
const assinatura = (d) => JSON.stringify([d.kind, d.client_id, d.data]);
let SNAP = new Map();
const fotografar = () => { SNAP = new Map(registros().map((d) => [d.key, { s: assinatura(d), id: d.id, kind: d.kind }])); };
const podeEscrever = (kind) => S.role === 'admin' || W_CLIENTE.has(kind);
const podeApagar = (kind) => kind !== 'log' && (S.role === 'admin' || DEL_CLIENTE.has(kind));

let syncTimer = null, syncando = false, pendente = false;
function save() { syncUI(); }
async function flush() { clearTimeout(syncTimer); syncTimer = null; await sincronizar(); while (syncando) await new Promise((r) => setTimeout(r, 60)); }
async function sincronizar() {
  if (!S.role) return;
  if (syncando) { pendente = true; return; }
  syncando = true;
  let falhou = null;
  try {
    const atual = registros();
    const chaves = new Set();
    for (const d of atual) {
      chaves.add(d.key);
      const s = assinatura(d);
      const ant = SNAP.get(d.key);
      if (ant && ant.s === s) continue;
      if (!podeEscrever(d.kind) || (S.role !== 'admin' && ant && (d.kind === 'idea' || d.kind === 'fb' || d.kind === 'booking'))) { SNAP.set(d.key, { s, id: d.id, kind: d.kind }); continue; }
      let r;
      r = await gravar(d, ant);
      if (r.error) { falhou = r.error; SNAP.set(d.key, { s, id: d.id, kind: d.kind }); continue; }
      SNAP.set(d.key, { s, id: d.id, kind: d.kind });
    }
    for (const [k, v] of [...SNAP]) {
      if (chaves.has(k)) continue;
      SNAP.delete(k);
      if (!podeApagar(v.kind)) continue;
      const r = await apagar(k);
      if (r.error) falhou = r.error;
    }
  } catch (e) { falhou = e; }
  syncando = false;
  if (falhou) { console.error(falhou); toast('Não foi possível salvar: ' + (falhou.message || 'sem conexão') + '.'); setTimeout(aplicar, 1200); }
  if (pendente) { pendente = false; sincronizar(); }
}
// atualiza a "fotografia" de registros que o servidor já gravou (para não reenviar)
const adotar = (...keys) => { const m = new Map(registros().map((d) => [d.key, d])); keys.forEach((k) => { const d = m.get(k); if (d) SNAP.set(k, { s: assinatura(d), id: d.id, kind: d.kind }); }); };

const enc = (k) => String(k).replace(/[^A-Za-z0-9_\-.~:@+]/g, '_');
const CRIADO = new Map();
async function gravar(d) {
  const agora = new Date().toISOString();
  const body = { id: d.id || null, kind: d.kind, client_id: d.client_id || null, chave: d.chave || null, data: d.data, por: S.user || null, by: UID, created_at: CRIADO.get(d.key) || agora, updated_at: agora };
  for (let t = 0; t < 2; t++) {
    try { await DB.doc('docs/' + enc(d.key)).set(JSON.parse(JSON.stringify(body))); CRIADO.set(d.key, body.created_at); return {}; }
    catch (e) { if (e && e.code === 'unavailable' && t === 0) { await new Promise((r) => setTimeout(r, 600 + Math.random() * 600)); continue; } return { error: { message: e?.code === 'quota_exceeded' ? 'o espaço de dados está cheio' : e?.message || String(e) } }; }
  }
  return { error: { message: 'sem conexão' } };
}
async function apagar(key) { try { await DB.doc('docs/' + enc(key)).delete(); return {}; } catch (e) { return { error: { message: e?.message || String(e) } }; } }
let ULTIMO = null, aplicarTimer = null, primeiraCarga = false, servidorOk = false;
function aplicar() {
  clearTimeout(aplicarTimer);
  if (!ULTIMO) return;
  const a = document.activeElement;
  if (syncTimer || syncando || (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && primeiraCarga) || ($('#modal').innerHTML && primeiraCarga)) { aplicarTimer = setTimeout(aplicar, 1500); return; }
  const docs = ULTIMO;
  docs.forEach((d) => CRIADO.set(d.chave || d.id, d.created_at));
  const role = S.role, user = S.user, preview = S.preview;
  S = montar(docs.filter((d) => d.kind !== 'membro'));
  S.role = role; S.user = user; S.preview = preview;
  S.membros = docs.filter((d) => d.kind === 'membro');
  fotografar();
  if (!primeiraCarga) { primeiraCarga = true; }
  if (servidorOk) rotinas();
  render();
}
async function recarregar() { await flush(); aplicar(); }
let unsub = null;
function aoVivo() {
  if (unsub) return;
  const timer = setTimeout(() => { if (!primeiraCarga) toast('Os dados ainda não carregaram. Confira a conexão.'); }, 10000);
  unsub = DB.collection('docs').onSnapshot((snap) => {
    clearTimeout(timer);
    if (!snap.metadata.fromCache) servidorOk = true;
    ULTIMO = snap.docs.map((x) => { const b = x.data() || {}; return { id: b.id || x.id, kind: b.kind, client_id: b.client_id || null, chave: b.chave || null, data: JSON.parse(JSON.stringify(b.data || {})), por: b.por, created_at: b.created_at || '' }; })
      .sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0));
    if (!primeiraCarga || !S.role) { primeiraCarga || (S.role = 'admin'); }
    aplicar();
  }, (e) => { clearTimeout(timer); toast('Conexão com os dados perdida. Recarregue a página.'); console.error(e); });
}
// rotinas que rodam quando os dados chegam do servidor
let rotinaFeita = false;
function rotinas() {
  if (rotinaFeita || S.role !== 'admin' || !S.user) return;
  rotinaFeita = true;
  const mes = iso(HOJE).slice(0, 7); let mudou = false;
  S.clients.filter((c) => c.ativo !== false && c.valor && String(c.inicio || mes) <= mes).forEach((c) => {
    const ch = `pay:${c.id}:${mes}`;
    if (!S.pays.some((p) => p._chave === ch || (p.cid === c.id && p.mes === mes))) { S.pays.push({ id: uid(), _chave: ch, cid: c.id, mes, venc: `${mes}-${p2(Math.min(28, Math.max(1, +c.venc || 10)))}`, valor: +c.valor, pago: false, pagoEm: '', recibo: '', boleto: null }); mudou = true; }
  });
  if (ULTIMO && !ULTIMO.some((d) => d.kind === 'semente')) {
    if (!S.prices.length) [['Gestão de Instagram', '12 posts por mês, legendas e calendário', 1500, 'mês'], ['Gestão + Reels', '8 posts e 4 Reels por mês', 2200, 'mês'], ['Laboratório de Stories', 'Cronograma, ganchos e CTAs semanais', 600, 'mês'], ['Captação de Reels', 'Diária de 2 horas com roteiro', 450, 'captação'], ['Identidade visual do feed', 'Paleta, fontes e modelos de post', 900, 'projeto'], ['Consultoria de perfil', '1h30 de análise com plano de ação', 350, 'sessão']].forEach(([nome, desc, preco, un]) => S.prices.push({ id: uid(), nome, desc, preco, un }));
    gravar({ key: 'semente', chave: 'semente', kind: 'semente', client_id: null, data: { em: iso(HOJE) } });
    mudou = true;
  }
  if (S.log.length > 300) { const velhos = S.log.slice(300); S.log = S.log.slice(0, 300); velhos.forEach((l) => { SNAP.delete(l.id); apagar(l.id); }); }
  if (mudou) save();
}
window.addEventListener('online', () => { $('#offl')?.remove(); });
window.addEventListener('offline', () => { if (!$('#offl')) document.body.insertAdjacentHTML('afterbegin', '<div class="offline" id="offl">Sem internet. As mudanças serão salvas quando a conexão voltar.</div>'); });

// ---------------------------------------------------------------------
// Utilidades de interface
// ---------------------------------------------------------------------
const cli = () => S.clients.find((c) => c.id === UI.cid) || S.clients[0] || { id: '', nome: 'Nenhum cliente', nicho: '', venc: 10, valor: 0, inicio: iso(HOJE).slice(0, 7) };
const adm = () => S.role === 'admin' && !S.preview;
const me = () => (S.role === 'admin' ? S.user : cli().nome);
const log = (t) => { if (S.role !== 'admin') return; S.log.unshift({ id: uid(), quem: S.user, txt: t, q: iso(HOJE) + ' ' + hm() }); };
const byl = (n, e) => (n ? `<span class="by">por <b>${esc(n)}</b>${e ? ' · ' + dm(e) : ''}</span>` : '');
const toast = (m) => { const w = $('#toastw'); w.innerHTML = `<div class="toast" role="status">${esc(m)}</div>`; clearTimeout(toast.t); toast.t = setTimeout(() => (w.innerHTML = ''), 3600); };
const modal = (h) => { $('#modal').innerHTML = h ? `<div class="ov" data-a="ovx"><div class="md" role="dialog" aria-modal="true">${h}</div></div>` : ''; const f = $('#modal input:not([type=hidden]),#modal textarea,#modal button'); f && f.focus(); };
const foneClean = () => { let d = String(S.clean.tel || '').replace(/\D/g, ''); if (d && d.length <= 11) d = '55' + d; return d; };
const wa = (t) => `https://wa.me/${foneClean()}?text=${encodeURIComponent(t)}`;
function enviarWA(titulo, txt) {
  const n = foneClean();
  modal(`<h2>${esc(titulo)}</h2><p class="hint" style="margin:0">Confira a mensagem. Ela vai para o WhatsApp da Clean.</p><pre>${esc(txt)}</pre><div class="row">${n ? `<a class="btn pri" href="${wa(txt)}" target="_blank" rel="noopener">Abrir WhatsApp</a>` : ''}<button class="btn" data-a="copy" data-v="${esc(txt)}">Copiar texto</button><button class="btn" data-a="mclose">Fechar</button></div>${n ? '' : '<p class="hint" style="margin:0">Copie e cole no WhatsApp da Clean.</p>'}`);
}
const prevMes = () => { const d = new Date(HOJE); d.setDate(1); d.setMonth(d.getMonth() - 1); return iso(d).slice(0, 7); };
const meus = (arr) => arr.filter((x) => x.cid === cli().id);
const onbOf = (cid) => { const o = [...(S.onb[cid] || [0, 0, 0, 0, 0])]; if (S.contratos[cid]) o[0] = 1; if (S.brief[cid]?.em) o[1] = 1; return o; };
const labOf = (cid) => ({ ...LAB_PADRAO, ...(S.lab[cid] || {}) });
const linhas = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean);
const fn = async () => { throw new Error('indisponível nesta versão'); };
// IA: usa o Claude de quem clica
async function aiJSON(prompt) {
  if (!SAMPLE) throw new Error('IA indisponível nesta visualização');
  try { return await SAMPLE.json(prompt, { cache: false }); }
  catch (e) { throw new Error(e?.code === 'not_granted' ? 'IA não autorizada' : e?.code === 'rate_limited' ? 'muitos pedidos seguidos' : 'sem resposta'); }
}
let BUSY = {};

// Arquivos (guardados no próprio Claude)
const TIPOS = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
function pickFile(accept, pasta, cb) {
  if (!ASSETS) { toast('Envio de arquivos indisponível nesta visualização.'); return; }
  const i = document.createElement('input'); i.type = 'file'; i.accept = accept;
  i.onchange = async () => {
    const f = i.files && i.files[0]; if (!f) return;
    const r = await subir(f); if (r) cb(r);
  };
  i.click();
}
async function subir(f) {
  if (f.size > 32 * 1024 * 1024) { toast('Arquivo maior que 32 MB.'); return null; }
  const ext = (f.name.split('.').pop() || '').toLowerCase(); const type = TIPOS[ext] || f.type;
  if (!Object.values(TIPOS).includes(type)) { toast('Envie PDF ou imagem.'); return null; }
  toast('Enviando arquivo…');
  try { const up = await ASSETS.upload(f, { type }); return { nome: f.name, tam: Math.max(1, Math.round(f.size / 1024)) + ' KB', asset: up.id }; }
  catch (e) { toast('Não foi possível enviar: ' + (e?.code === 'too_large' ? 'arquivo grande demais' : e?.code === 'quota_or_state' ? 'espaço de arquivos cheio' : e?.message || 'erro')); return null; }
}
async function abrirArquivo(meta) {
  if (!meta?.asset) { toast('Arquivo não encontrado.'); return; }
  try { const buf = await (await fetch('/_blob/' + meta.asset)).arrayBuffer(); await baixarBlob(buf, meta.nome, ''); }
  catch (e) { toast('Não foi possível abrir o arquivo.'); }
}
async function baixarBlob(dados, nome) {
  if (!DL) { toast('Download indisponível nesta visualização.'); return false; }
  try { await DL.save({ filename: nome, data: dados }); return true; }
  catch (e) { toast(e?.code === 'declined' ? 'Download cancelado' : 'Não foi possível baixar'); return false; }
}

const cartaoApp = () => '';

// ---------------------------------------------------------------------
// Lembretes (sino)
// ---------------------------------------------------------------------
const payDue = (cid) => S.pays.filter((p) => p.cid === cid && !p.pago).sort((a, b) => (a.venc < b.venc ? -1 : 1))[0];
const fbMissing = (cid) => { const c = S.clients.find((x) => x.id === cid); return !!c && !S.fb.some((f) => f.cid === cid && f.mes === prevMes()) && String(c.inicio || '9') <= prevMes(); };
const newsNova = (cid) => S.news[0] && (S.news[0].itens || []).length && S.lido[cid]?.ed !== S.news[0].id;
function notifs() {
  const out = [];
  if (adm()) {
    S.clients.forEach((c) => {
      const a = S.appr[c.id];
      if (a && a.sent) { const n = (a.items || []).filter((i) => i.dec === 'ajuste').length; n && out.push({ t: 'aprovacao', cid: c.id, al: 1, b: `${c.nome} pediu ajustes`, s: `${n} conteúdo(s) para ajustar` }); }
      const p = payDue(c.id);
      if (p) { const d = days(p.venc, iso(HOJE)); if (d <= 5) out.push({ t: 'central', cid: c.id, al: d < 0, b: `${c.nome}: pagamento ${d < 0 ? 'em atraso' : 'vence ' + (d === 0 ? 'hoje' : 'em ' + d + ' dia' + (d > 1 ? 's' : ''))}`, s: `${brl(p.valor)} · vencimento ${dm(p.venc)} · dar baixa ao receber o comprovante` }); }
      const dr = S.weeks.filter((w) => w.cid === c.id && !w.pub);
      if (dr.length) out.push({ t: 'metricas', cid: c.id, b: `${c.nome}: métricas de ${dr[0].label} em rascunho`, s: 'Revisar a análise e publicar' });
    });
    const hj = S.demands.filter((d) => d.col < 3 && d.prazo <= iso(HOJE)).length;
    if (hj) out.push({ t: 'demandas', al: 1, b: `${hj} demandas vencem hoje ou estão atrasadas`, s: 'Demandas da semana' });
    const nf = S.fb.filter((f) => f.em >= iso(somaDias(HOJE, -7))).length;
    if (nf) out.push({ t: 'clientes', b: `${nf} feedback(s) novo(s) de clientes`, s: 'Em Clientes e acessos' });
    return out;
  }
  const c = cli(), p = payDue(c.id);
  if (p) { const d = days(p.venc, iso(HOJE)); if (d <= 5) out.push({ t: 'central', al: 1, b: d < 0 ? 'Pagamento em atraso' : `Seu pagamento vence ${d === 0 ? 'hoje' : 'em ' + d + ' dia' + (d > 1 ? 's' : '')}`, s: `${brl(p.valor)} · vencimento ${dm(p.venc)}. Pague pelo Pix e envie o comprovante no WhatsApp.` }); }
  const a = S.appr[c.id];
  if (a && !a.sent && (a.items || []).length) { const n = a.items.filter((i) => !i.dec).length; out.push({ t: 'aprovacao', al: a.prazo && days(a.prazo, iso(HOJE)) <= 1, b: `${a.items.length} conteúdos esperando sua aprovação`, s: `Semana de ${a.semana}${a.prazo ? ` · responder até ${DIAS[D(a.prazo).getDay()]}, ${dm(a.prazo)}` : ''}${n < a.items.length ? ` · faltam ${n}` : ''}` }); }
  if (newsNova(c.id)) out.push({ t: 'fique', b: 'Nova edição do Fique por dentro', s: `Semana de ${dm(S.news[0].sem)}` });
  if (fbMissing(c.id)) out.push({ t: 'central', fb: 1, b: `Como foi ${MES[D(prevMes() + '-01').getMonth()]} com a Clean?`, s: 'Deixe seu feedback do mês, leva 1 minuto' });
  const bk = S.bookings.filter((b) => b.cid === c.id && b.data >= iso(HOJE)).sort((x, y) => (x.data < y.data ? -1 : 1))[0];
  if (bk && days(bk.data, iso(HOJE)) <= 7) out.push({ t: 'agenda', b: `${bk.tipo} em ${DIAS[D(bk.data).getDay()]}, ${dm(bk.data)}`, s: `às ${bk.hora}` });
  if (!onbOf(c.id)[1]) out.push({ t: 'inicio', al: 1, b: 'Falta responder o briefing', s: 'Ele guia todo o seu conteúdo' });
  return out;
}
const navBadge = (t) => notifs().filter((n) => n.t === t).length;

const NAV_C = [['inicio', 'Início'], ['calendario', 'Calendário de conteúdo'], ['metricas', 'Métricas'], ['ideias', 'Banco de ideias'], ['aprovacao', 'Aprovação'], ['central', 'Central Clean'], ['agenda', 'Agendamentos'], ['stories', 'Laboratório de Stories'], ['fique', 'Fique por dentro']];
const NAV_A = [['cleancal', 'Calendário da Clean'], ['clientes', 'Clientes'], ['demandas', 'Demandas da semana'], ['orcamentos', 'Orçamentos'], ['financeiro', 'Financeiro'], ['historico', 'Quem fez o quê']];

// ---------------------------------------------------------------------
// Desenho das telas
// ---------------------------------------------------------------------
function render() {
  $('#boot')?.remove();
  if (!S.role) return;
  $('#login').hidden = true; $('#app').hidden = false;
  if (S.role !== 'admin') UI.cid = S.myCid;
  if (!S.clients.some((c) => c.id === UI.cid)) UI.cid = S.clients[0]?.id || null;
  const semCli = !S.clients.length;
  if (adm() && semCli && NAV_C.some(([t]) => t === UI.tab)) UI.tab = 'clientes';
  const c = cli();
  const nb = (t, l) => { const n = navBadge(t); const lk = t === 'stories' && !c.stories; return `<button class="${UI.tab === t ? 'on' : ''}" data-a="tab" data-t="${t}"><span>${l}</span>${lk ? '<span class="lock">bloqueado</span>' : n ? `<span class="badge">${n}</span>` : ''}</button>`; };
  $('#nav').innerHTML = (adm() ? `<small>Só a equipe Clean</small>${NAV_A.map(([t, l]) => nb(t, l)).join('')}${semCli ? '' : `<small>Área do cliente: ${esc(c.nome)}</small>`}` : '') + (semCli && adm() ? '' : NAV_C.map(([t, l]) => nb(t, l)).join(''));
  $('#sfoot').innerHTML = `<span>${S.clean.tel ? esc(S.clean.tel) + '<br>' : ''}${esc(S.clean.email || '')}</span>`;
  $('#pv').innerHTML = S.preview ? `<div class="preview"><span>Você está vendo o portal como ${esc(c.nome)} vê.</span><button data-a="unpreview">Voltar para a visão da equipe</button></div>` : '';
  $('#who').innerHTML = adm() ? `<span class="role">${esc(S.user)}</span>${semCli ? '' : `<label class="row"><span class="mut" style="font-size:14px;font-weight:600">Cliente</span><select class="inp" style="min-height:38px;padding:4px 10px;width:auto" data-c="cid">${S.clients.map((x) => `<option value="${x.id}"${x.id === c.id ? ' selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>`}` : `<span class="role">Cliente</span><b>${esc(c.nome)}</b>`;
  const n = notifs().length; $('#bellb').innerHTML = `Lembretes${n ? `<span class="badge">${n}</span>` : ''}`;
  const v = V[UI.tab] || V.inicio;
  $('#page').innerHTML = v();
  after();
  syncUI();
}
let ro = null;
function after() { if (ro) { ro.disconnect(); ro = null; } const s = $('#chart'); if (s) { ro = new ResizeObserver(() => drawChart(s)); ro.observe(s); } if (UI.tab === 'orcamentos') qPrev(); if (UI.tab === 'agenda') carregarAgenda(); }
const head = (t, sub, r = '') => `<div class="ph"><div><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="phr">${r}</div></div>`;
const stp = (s) => `<span class="pill ${(ST[s] || ST.producao)[1]}">${(ST[s] || ST.producao)[0]}</span>`;
const tpp = (t) => `<span class="pill tp ${TIPO[t] || 't-est'}">${esc(t)}</span>`;
const V = {};

V.inicio = () => {
  const c = cli(), p = payDue(c.id), a = S.appr[c.id], o = onbOf(c.id), b = S.brief[c.id] || {};
  const pd = p ? days(p.venc, iso(HOJE)) : null;
  const bk = S.bookings.filter((x) => x.cid === c.id && x.data >= iso(HOJE)).sort((x, y) => (x.data < y.data ? -1 : 1))[0];
  const pend = a && !a.sent ? (a.items || []).length : 0;
  const F = (k, l, ph) => `<div class="field"><label for="b-${k}">${l}</label><textarea id="b-${k}" name="${k}" class="inp" placeholder="${ph}">${esc(b[k] || '')}</textarea></div>`;
  return `<section class="hello"><div><h1>Olá, ${esc(c.nome)}</h1><p>${o.every(Boolean) ? 'Tudo pronto por aqui. Veja o que pede sua atenção esta semana.' : 'Bem-vindo à Clean! Complete os primeiros passos abaixo para começarmos.'}</p></div>
  <div class="tiles">
    <button class="tile ${pd !== null && pd <= 5 ? 'al' : ''}" data-a="tab" data-t="central"><span>Próximo pagamento</span><b>${p ? brl(p.valor) : 'Em dia'}</b><small>${p ? `vence ${DIAS[D(p.venc).getDay()]}, ${dm(p.venc)}` : 'nenhuma pendência'}</small></button>
    <button class="tile ${pend ? 'al' : ''}" data-a="tab" data-t="aprovacao"><span>Para aprovar</span><b>${pend ? pend + ' conteúdos' : 'Tudo respondido'}</b><small>${pend && a.prazo ? `até ${DIAS[D(a.prazo).getDay()]}, ${dm(a.prazo)}` : pend ? 'responda quando puder' : 'obrigada!'}</small></button>
    <button class="tile" data-a="tab" data-t="agenda"><span>Próximo agendamento</span><b>${bk ? esc(bk.tipo) : 'Nada marcado'}</b><small>${bk ? `${DIAS[D(bk.data).getDay()]}, ${dm(bk.data)} às ${bk.hora}` : 'veja os horários livres'}</small></button>
  </div></section>
  ${cartaoApp()}
  ${fbMissing(c.id) && !adm() ? `<div class="banner"><span><b>Como foi ${MES[D(prevMes() + '-01').getMonth()]} com a Clean?</b> Seu feedback mensal nos ajuda a melhorar. Só você e a equipe veem.</span><button class="btn pri sm" data-a="gofb">Deixar feedback</button></div>` : ''}
  <div class="g2" style="grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr)">
    <div class="card"><div class="row sp"><h2>Onboarding</h2><span class="pill s-ok">${o.filter(Boolean).length} de ${ONB.length}</span></div>
      <div class="chk">${ONB.map((s, i) => `<div class="ck ${o[i] ? 'done' : ''}"><i>${o[i] ? '✓' : i + 1}</i><span>${s}</span>${adm() && !(i === 0 && S.contratos[c.id]) && !(i === 1 && b.em) ? `<button class="btn sm" data-a="onb" data-i="${i}">${o[i] ? 'Desmarcar' : 'Marcar'}</button>` : !adm() && i === 3 && !o[i] ? `<button class="btn sm" data-a="tab" data-t="agenda">Agendar</button>` : ''}</div>`).join('')}</div>
      <p class="hint" style="margin-bottom:0">Depois de concluído, o briefing continua guardado aqui ao lado para consulta.</p></div>
    <form class="card form" data-f="brief"><div class="row sp"><h2>Briefing</h2>${b.em ? `<span class="pill s-ok">Respondido em ${dm(b.em)}</span>` : '<span class="pill s-adj">Pendente</span>'}</div>
      ${F('negocio', 'Sobre o negócio', 'O que você faz e como funciona')}${F('publico', 'Quem é o seu cliente ideal', 'Idade, rotina, dores')}
      <div class="f2">${F('dif', 'Diferenciais', 'Por que escolhem você')}${F('tom', 'Tom de voz', 'Como a marca fala')}</div>
      <div class="f2">${F('refs', 'Referências', 'Perfis ou conteúdos que você admira')}${F('evitar', 'O que não quer ver', 'Assuntos, estilos, palavras')}</div>
      ${F('obj', 'Objetivo principal no Instagram', 'Vender, agendar, ser referência...')}
      <div class="row sp"><button class="btn pri" type="submit">Enviar briefing pelo WhatsApp</button>${b.por ? byl(b.por, b.em) : ''}</div></form>
  </div>`;
};

function calView(arr, src) {
  const [y, m] = UI.mes.split('-').map(Number), first = new Date(y, m - 1, 1), nd = new Date(y, m, 0).getDate();
  const ps = arr.filter((p) => String(p.d).startsWith(UI.mes)).sort((a, b) => (a.d < b.d ? -1 : 1));
  let cells = DIAS.map((d) => `<div class="wd">${d}</div>`).join(''); for (let i = 0; i < first.getDay(); i++) cells += '<div class="cc x"></div>';
  for (let d = 1; d <= nd; d++) { const ds = `${UI.mes}-${p2(d)}`; cells += `<div class="cc${ds === iso(HOJE) ? ' today' : ''}"><span class="dn">${d}</span>${ps.filter((p) => p.d === ds).map((p) => `<button class="pc ${TIPO[p.tipo]} st-${p.status}" data-a="post" data-src="${src}" data-id="${p.id}"><b>${esc(p.tipo)}</b> ${esc(p.tema)}</button>`).join('')}</div>`; }
  const tail = (7 - ((first.getDay() + nd) % 7)) % 7; for (let i = 0; i < tail; i++) cells += '<div class="cc x"></div>';
  const cnt = (t) => ps.filter((p) => p.tipo === t).length;
  return {
    sub: `${ps.length} conteúdos em ${mesNome(UI.mes)} · ${cnt('Reels')} Reels, ${cnt('Carrossel')} carrosséis, ${cnt('Estático')} estáticos`,
    right: `<button class="btn sm" data-a="mes" data-d="-1" aria-label="Mês anterior">←</button><span class="pill" style="font-size:15px;padding:8px 14px;background:var(--cream);color:var(--head)">${mesNome(UI.mes)}</span><button class="btn sm" data-a="mes" data-d="1" aria-label="Próximo mês">→</button>${adm() ? `<button class="btn pri sm" data-a="post" data-src="${src}" data-id="">Novo conteúdo</button>` : ''}`,
    body: `<div class="row sp" style="margin-bottom:12px"><div class="legend">${tpp('Reels')}${tpp('Carrossel')}${tpp('Estático')}</div><span class="hint">Toque em um conteúdo para ver tema, copy e legenda</span></div>
  <div class="cal">${cells}</div>
  <div class="clist">${ps.length ? ps.map((p) => `<button class="li" data-a="post" data-src="${src}" data-id="${p.id}"><span class="dt">${D(p.d).getDate()}<small>${DIAS[D(p.d).getDay()]}</small></span><span><span class="row">${tpp(p.tipo)}${stp(p.status)}</span><b style="display:block;margin-top:4px">${esc(p.tema)}</b></span></button>`).join('') : '<div class="empty">Nenhum conteúdo neste mês ainda.</div>'}</div>`,
  };
}
V.calendario = () => {
  const sub = UI.sub.cal;
  const tabs = `<div class="tabs"><button class="${sub === 'cal' ? 'on' : ''}" data-a="sub" data-k="cal" data-v="cal">Calendário</button><button class="${sub === 'rot' ? 'on' : ''}" data-a="sub" data-k="cal" data-v="rot">Roteiros de Reels</button></div>`;
  if (sub === 'rot') return head('Calendário de conteúdo', 'Os roteiros guardam cada versão. Quando alguém ajusta, nasce uma nova versão e o que mudou fica marcado.') + tabs + rot();
  const cv = calView(meus(S.posts), 'cli');
  return head('Calendário de conteúdo', cv.sub, cv.right) + tabs + cv.body;
};
V.cleancal = () => { const cv = calView(S.cposts, 'clean'); return head('Calendário da Clean', `Conteúdos do Instagram da própria Clean. Só a equipe vê. ${cv.sub}`, cv.right) + cv.body; };

function diffHTML(a, b) { if (a == null) return b.split('\n').map((l) => `<div class="ln">${esc(l)}</div>`).join(''); const A = new Set(a.split('\n')), B = new Set(b.split('\n')); return b.split('\n').map((l) => `<div class="ln${A.has(l) ? '' : ' add'}">${esc(l)}</div>`).join('') + a.split('\n').filter((l) => !B.has(l)).map((l) => `<div class="ln del">${esc(l)}</div>`).join(''); }
function rot() {
  const R = meus(S.reels);
  if (!R.length) return `<div class="empty">Nenhum roteiro ainda. ${adm() ? 'Os roteiros nascem quando vocês cadastram um Reels no calendário.' : 'Assim que a Clean cadastrar um Reels, o roteiro aparece aqui.'}</div>`;
  const r = R.find((x) => x.id === UI.sub.rid) || R[0];
  const vers = r.vers || [];
  const vi = UI.sub.ver == null || !vers[UI.sub.ver] ? vers.length - 1 : UI.sub.ver; const v = vers[vi], pv = vers[vi - 1];
  const list = R.map((x) => `<button class="rl ${x.id === r.id ? 'on' : ''}" data-a="rsel" data-id="${x.id}"><b>${esc(x.titulo)}</b><span class="hint">${(x.vers || []).length} ${(x.vers || []).length > 1 ? 'versões' : 'versão'} · última por ${esc((x.vers || []).at(-1)?.autor || '')}</span></button>`).join('');
  const body = UI.sub.edit ? `<form class="form" data-f="rver"><div class="field"><label for="rt">Roteiro</label><textarea id="rt" name="txt" class="inp" style="min-height:240px">${esc(vers.at(-1)?.txt || '')}</textarea></div><div class="field"><label for="rn">O que mudou e por quê</label><input id="rn" name="nota" class="inp" placeholder="ex.: troquei o gancho para algo mais direto"></div><div class="row"><button class="btn pri" type="submit">Enviar ajuste pelo WhatsApp</button><button class="btn" type="button" data-a="redit" data-v="0">Cancelar</button></div></form>`
    : `<div class="row sp" style="margin-bottom:10px"><div class="pills">${vers.map((x, i) => `<button class="${i === vi ? 'on' : ''}" data-a="rver" data-i="${i}">v${x.v}</button>`).join('')}</div><button class="btn sm pri" data-a="redit" data-v="1">${adm() ? 'Editar roteiro' : 'Sugerir ajuste'}</button></div>
    ${v ? `<p class="hint" style="margin:0 0 10px">v${v.v} · por <b style="color:var(--head)">${esc(v.autor)}</b> em ${dm(v.em)}${v.nota && vi > 0 ? ` · "${esc(v.nota)}"` : ''}</p><div class="script">${diffHTML(pv ? pv.txt : null, v.txt || '')}</div>${pv ? '<p class="hint">Em azul o que entrou nesta versão, riscado o que saiu.</p>' : ''}` : ''}`;
  return `<div class="rgrid"><div>${list}</div><div class="card"><h2>${esc(r.titulo)}</h2>${body}</div></div>`;
}

// ----- Métricas -----
const semanasCli = () => meus(S.weeks);
const visW = () => semanasCli().filter((w) => adm() || w.pub);
const ctr = (x) => (x.vis ? (x.clq / x.vis) * 100 : 0);
function heur(w, pw) {
  const c = w.cont || []; if (!c.length) return { leitura: '', posts: [] };
  const sc = (x) => x.alc + 3 * x.comp + 2 * x.salv + 5 * x.clq; const s = c.map(sc);
  const bi = s.indexOf(Math.max(...s)), wi = s.indexOf(Math.min(...s)); const b = c[bi], z = c[wi];
  const da = pw && pw.alc ? ((w.alc - pw.alc) / pw.alc) * 100 : 0;
  return {
    leitura: `${pw ? (da >= 0 ? `O alcance subiu ${pct(da)} em relação à semana anterior` : `O alcance caiu ${pct(-da)} em relação à semana anterior`) : 'Primeira semana medida'}, com ${num(w.seg - (pw ? pw.seg : w.seg))} novos seguidores e taxa de clique no link de ${pct(ctr(w))}. O destaque foi "${b.t}"${c.length > 1 ? `, e "${z.t}" ficou abaixo do esperado` : ''}. Para a próxima semana, vale repetir o formato que funcionou e ajustar o que não rodou.`,
    posts: c.map((x, i) => ({ i, destaque: i === bi ? 'melhor' : i === wi && c.length > 1 ? 'pior' : '', porque: i === bi ? `Maior resultado da semana: ${num(x.alc)} de alcance, ${num(x.comp)} envios e ${num(x.salv)} salvamentos.` : i === wi && c.length > 1 ? `Alcance de ${num(x.alc)} e poucas interações (${num(x.salv)} salvamentos, ${num(x.comp)} envios). Faltou um motivo para salvar ou compartilhar.` : '' })),
  };
}
async function analisar(wid) {
  const c = cli(), W = semanasCli(), i = W.findIndex((x) => x.id === wid), w = W[i], pw = W[i - 1];
  if (!w || !(w.cont || []).length) { toast('Cadastre pelo menos um post antes de analisar'); return; }
  BUSY.an = 1; render();
  const hist = W.slice(Math.max(0, i - 3), i + 1).map((x) => `${x.label}: seguidores ${x.seg}, alcance ${x.alc}, visitas ao perfil ${x.vis}, cliques no link ${x.clq}`).join('\n');
  const posts = w.cont.map((x, j) => `${j}. [${x.tipo}] "${x.t}": alcance ${x.alc}, salvamentos ${x.salv}, envios ${x.comp}, cliques ${x.clq}`).join('\n');
  const prompt = `Você é analista de redes sociais de uma agência brasileira. Escreva em português do Brasil, tom próximo e claro, para o dono do negócio (sem jargão).
Cliente: ${c.nome} (${c.nicho || 'nicho não informado'}). Objetivo no Instagram: ${(S.brief[c.id] || {}).obj || 'não informado'}.
Métricas do perfil por semana (a última é a semana analisada):
${hist}
Posts da semana ${w.label}:
${posts}
Responda só com JSON neste formato:
{"leitura":"3 a 5 frases: o que aconteceu no perfil, comparando com a semana anterior, e o que faremos na próxima semana","posts":[{"i":0,"destaque":"melhor"|"pior"|"","porque":"1 a 2 frases explicando o desempenho com base nos números e no formato"}]}
Marque exatamente um post como "melhor" e um como "pior" (se houver mais de um post). Para os demais, "porque" pode ser vazio.`;
  let r;
  try { r = await aiJSON(prompt); if (!r || typeof r.leitura !== 'string' || !Array.isArray(r.posts)) throw new Error('formato'); toast('Análise gerada pela IA. Revise antes de publicar.'); }
  catch (e) { r = heur(w, pw); toast('A IA não respondeu (' + e.message + '). Gerei um rascunho automático para você ajustar.'); }
  w.leitura = String(r.leitura || ''); w.cont.forEach((x) => { x.f = ''; x.why = ''; });
  r.posts.forEach((p) => { const x = w.cont[+p.i]; if (!x) return; x.f = p.destaque === 'melhor' ? 'best' : p.destaque === 'pior' ? 'worst' : ''; x.why = String(p.porque || ''); });
  w.aiEm = iso(HOJE); log(`Gerou a análise das métricas de ${w.label} (${c.nome})`); BUSY.an = 0; save(); render();
}
function metEditor(w) {
  return `<section class="ed"><div class="row sp"><h2>Editar métricas: ${esc(w.label)}</h2><span class="row">${w.pub ? '<span class="pill s-ok">Pronta</span>' : '<span class="pill s-wait">Rascunho</span>'}${byl(w.por)}</span></div>
  <div><span class="lbl">Métricas gerais do perfil</span><div class="f3" style="grid-template-columns:repeat(5,minmax(0,1fr));margin-top:6px">${[['label', 'Semana', 'text'], ['seg', 'Seguidores'], ['alc', 'Alcance'], ['vis', 'Visitas ao perfil'], ['clq', 'Cliques no link']].map(([k, l, t]) => `<div class="field"><label for="wm-${k}">${l}</label><input id="wm-${k}" class="inp" ${t ? '' : 'type="number" min="0"'} data-wm="${k}" value="${esc(w[k] ?? '')}"></div>`).join('')}</div></div>
  <div><span class="lbl">Métricas de cada post</span><div class="tbl-w" style="margin-top:6px"><table class="etbl"><thead><tr><th>Post</th><th>Formato</th><th class="n">Alcance</th><th class="n">Salv.</th><th class="n">Envios</th><th class="n">Cliques</th><th></th></tr></thead><tbody>
  ${(w.cont || []).map((x, j) => `<tr><td><input class="inp" data-wp="${j}" data-k="t" value="${esc(x.t)}" aria-label="Título do post"></td><td><select class="inp" data-wp="${j}" data-k="tipo" aria-label="Formato">${Object.keys(TIPO).map((t) => `<option${t === x.tipo ? ' selected' : ''}>${t}</option>`).join('')}</select></td>${['alc', 'salv', 'comp', 'clq'].map((k) => `<td><input class="inp num" type="number" min="0" data-wp="${j}" data-k="${k}" value="${x[k]}" aria-label="${k}"></td>`).join('')}<td><button class="btn sm" data-a="wpdel" data-i="${j}" aria-label="Remover post">×</button></td></tr>`).join('')}
  </tbody></table></div><div class="row" style="margin-top:8px"><button class="btn sm" data-a="wpadd">Adicionar post</button><button class="btn sm" data-a="wpcal">Puxar posts publicados da semana</button></div></div>
  <div class="aibox"><div class="row sp"><span><b style="color:var(--head)">Análise da semana</b><br><span class="hint">A IA escreve a leitura e explica o melhor e o pior post. Você ajusta o texto antes de publicar.</span></span>${BUSY.an ? '<span class="thinking">Analisando os números…</span>' : `<button class="btn ai" data-a="analisar" data-id="${w.id}">${w.leitura ? 'Gerar de novo com IA' : 'Gerar análise com IA'}</button>`}</div>
  <div class="field"><label for="wl">Leitura da semana (o cliente vê este texto)</label><textarea id="wl" class="inp" data-wm="leitura" style="min-height:120px">${esc(w.leitura || '')}</textarea></div>
  ${(w.cont || []).filter((x) => x.f).map((x) => `<div class="field"><label for="why-${x.id}">${x.f === 'best' ? 'Por que funcionou' : 'Por que não performou'}: ${esc(x.t)}</label><textarea id="why-${x.id}" class="inp" data-why="${x.id}">${esc(x.why)}</textarea></div>`).join('')}</div>
  <div class="row sp"><span class="row"><button class="btn" data-a="wknew">Nova semana</button><button class="btn" data-a="wkdel" data-id="${w.id}">Excluir semana</button></span><span class="row"><button class="btn" data-a="copymet">Copiar relatório para o cliente</button><button class="btn pri" data-a="wkpub" data-id="${w.id}">${w.pub ? 'Voltar para rascunho' : 'Marcar como pronta'}</button></span></div></section>`;
}
V.metricas = () => {
  const W = visW();
  if (!W.length) return head('Métricas da semana', 'Atualizadas toda sexta com os resultados da semana anterior.') + (adm() ? `<div class="empty"><p>Nenhuma semana cadastrada para ${esc(cli().nome)}.</p><button class="btn pri" data-a="wknew">Cadastrar a primeira semana</button></div>` : '<div class="empty">As primeiras métricas aparecem aqui na sexta-feira.</div>');
  if (!W.find((w) => w.id === UI.sub.wk)) UI.sub.wk = W.at(-1).id;
  const i = W.findIndex((w) => w.id === UI.sub.wk), w = W[i], pw = W[i - 1];
  const dl = (a, b, pc) => { if (b == null) return '<span class="mut" style="font-size:14px;font-weight:600">primeira semana</span>'; if (pc && !b) return ''; const d = pc ? ((a - b) / b) * 100 : a - b; const up = d >= 0; return `<span class="${up ? 'up' : 'down'}">${up ? '▲' : '▼'} ${pc ? pct(Math.abs(d)) : (up ? '+' : '−') + num(Math.abs(d))} vs semana anterior</span>`; };
  const cont = w.cont || []; const mx = Math.max(1, ...cont.map((c) => c.alc));
  return head('Métricas da semana', 'Atualizadas toda sexta com os resultados da semana anterior.', `<div class="pills">${W.map((x) => `<button class="${x.id === w.id ? 'on' : ''}" data-a="wk" data-id="${x.id}">${esc(x.label)}${x.pub ? '' : ' · rascunho'}</button>`).join('')}</div>`) +
  `${adm() ? metEditor(w) : ''}
  ${adm() ? '<h2 style="font-size:18px;margin-bottom:12px">Como fica para o cliente</h2>' : ''}
  <div class="kpis"><div class="kpi"><span>Seguidores</span><b>${num(w.seg)}</b>${dl(w.seg, pw?.seg)}</div><div class="kpi"><span>Alcance</span><b>${num(w.alc)}</b>${dl(w.alc, pw?.alc, 1)}</div>
  <div class="kpi"><span>Taxa de clique no link</span><b>${pct(ctr(w))}</b>${pw ? `<span class="${ctr(w) >= ctr(pw) ? 'up' : 'down'}">${ctr(w) >= ctr(pw) ? '▲' : '▼'} era ${pct(ctr(pw))}</span>` : ''}</div><div class="kpi"><span>Cliques no link</span><b>${num(w.clq)}</b>${dl(w.clq, pw?.clq)}</div></div>
  <div class="g2" style="grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);margin-bottom:18px">
    <div class="card"><h2>Crescimento de seguidores</h2><div class="fig"><svg id="chart" role="img" aria-label="Linha de seguidores por semana"></svg></div></div>
    <div class="card cr"><h2>Leitura da semana</h2><p style="margin:0;font-weight:500">${w.leitura ? esc(w.leitura) : 'A leitura desta semana ainda não foi escrita.'}</p>${w.pub ? `<p style="margin-bottom:0">${byl(w.por)}</p>` : ''}</div></div>
  <div class="card"><h2>Como cada conteúdo performou</h2>${cont.length ? `<div class="perf"><div class="pr h"><span>Conteúdo</span><span>Alcance</span><span class="v">Salv.</span><span class="v">Envios</span><span class="v">Cliques</span></div>
    ${cont.slice().sort((a, b) => b.alc - a.alc).map((c) => `<div class="pr ${c.f || ''}"><span><span class="row">${tpp(c.tipo)}${c.f === 'best' ? '<span class="pill s-ok">Melhor da semana</span>' : c.f === 'worst' ? '<span class="pill s-adj">Abaixo do esperado</span>' : ''}</span><b style="display:block;margin-top:4px">${esc(c.t)}</b></span>
    <span class="row" style="flex-wrap:nowrap"><span class="bar" style="flex:1"><i style="width:${(c.alc / mx) * 100}%"></i></span><span class="v" style="width:60px">${num(c.alc)}</span></span><span class="v">${num(c.salv)}</span><span class="v">${num(c.comp)}</span><span class="v">${num(c.clq)}</span>
    ${c.why ? `<div class="why"><b>${c.f === 'best' ? 'Por que funcionou' : 'Por que não performou'}</b>${esc(c.why)}</div>` : ''}</div>`).join('')}</div>` : '<div class="empty">O detalhamento por conteúdo desta semana não foi cadastrado.</div>'}</div>`;
};
function drawChart(s) {
  const W = s.clientWidth, H = s.clientHeight; if (!W || !H) return; const d = visW(), m = { l: 16, r: 66, t: 26, b: 34 }; if (!d.length) return;
  const vs = d.map((x) => +x.seg || 0), lo = Math.min(...vs) * 0.985, hi = Math.max(...vs) * 1.01 || 1;
  const X = (i) => m.l + (d.length < 2 ? (W - m.l - m.r) / 2 : (i * (W - m.l - m.r)) / (d.length - 1)), Y = (v) => m.t + (1 - (v - lo) / (hi - lo || 1)) * (H - m.t - m.b);
  const pts = d.map((x, i) => `${X(i)},${Y(+x.seg || 0)}`).join(' '); const sel = d.findIndex((x) => x.id === UI.sub.wk); const narrow = W < 520;
  const sl = (l) => { const [p, q = ''] = String(l).split('–'); return /[a-z]/i.test(p) ? p.trim() : p.trim() + ' ' + q.trim().split(' ').pop(); };
  s.innerHTML = `<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fa7c4" stop-opacity=".5"/><stop offset="1" stop-color="#8fa7c4" stop-opacity="0"/></linearGradient></defs>
  <polygon points="${X(0)},${H - m.b} ${pts} ${X(d.length - 1)},${H - m.b}" fill="url(#ga)"/><line x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}" stroke="var(--line)"/>
  <polyline points="${pts}" fill="none" stroke="var(--brand)" stroke-width="3" stroke-linejoin="round"/>
  ${d.map((x, i) => `<circle cx="${X(i)}" cy="${Y(+x.seg || 0)}" r="${i === sel ? 7 : 4}" fill="${i === sel ? 'var(--brand)' : 'var(--bg)'}" stroke="var(--brand)" stroke-width="2.5"/>${!narrow || i % 2 === 0 || i === d.length - 1 ? `<text x="${X(i)}" y="${H - 10}" text-anchor="${d.length < 2 ? 'middle' : i === 0 ? 'start' : i === d.length - 1 ? 'end' : 'middle'}">${esc(sl(x.label))}</text>` : ''}`).join('')}
  <text x="${X(d.length - 1) + 10}" y="${Y(vs.at(-1)) + 5}" style="font-weight:800;fill:var(--ink)">${num(vs.at(-1))}</text>
  ${d.length > 1 ? `<text x="${m.l}" y="${m.t - 8}">${vs.at(-1) - vs[0] >= 0 ? '+' : '−'}${num(Math.abs(vs.at(-1) - vs[0]))} seguidores em ${d.length} semanas</text>` : ''}`;
}

V.ideias = () => {
  const f = UI.sub.idf; const isT = (n) => TEAM.includes(n);
  const list = meus(S.ideas).filter((i) => f === 'Todas' || (f === 'Clean' && isT(i.autor)) || (f === 'Cliente' && !isT(i.autor)) || i.tag === f).sort((a, b) => (a.em < b.em ? 1 : -1));
  return head('Banco de ideias', 'Ideias e referências que a Clean e você vão guardando. Tudo o que entrar aqui pode virar pauta.') +
  `<div class="g2" style="grid-template-columns:minmax(0,1fr) minmax(0,2fr);align-items:start">
  <form class="card form" data-f="idea"><h2>Adicionar ideia</h2>
    <div class="field"><label for="i-t">Ideia</label><input id="i-t" name="titulo" class="inp" required placeholder="ex.: Reels respondendo dúvida de cliente"></div>
    <div class="field"><label for="i-n">Detalhes</label><textarea id="i-n" name="nota" class="inp" placeholder="Como imagina, o que mostrar"></textarea></div>
    <div class="field"><label for="i-l">Link de referência</label><input id="i-l" name="link" class="inp" type="url" placeholder="https://"></div>
    <div class="field"><label for="i-g">Formato</label><select id="i-g" name="tag" class="inp"><option>Reels</option><option>Carrossel</option><option>Stories</option><option>Estático</option></select></div>
    <div class="row sp"><button class="btn pri">Enviar ideia pelo WhatsApp</button></div></form>
  <div><div class="pills" style="margin-bottom:14px">${[['Todas', 'Todas'], ['Clean', 'Da Clean'], ['Cliente', 'Do cliente'], ['Reels', 'Reels'], ['Carrossel', 'Carrossel'], ['Stories', 'Stories']].map(([k, l]) => `<button class="${f === k ? 'on' : ''}" data-a="idf" data-v="${k}">${l}</button>`).join('')}</div>
  <div class="ideas">${list.length ? list.map((i) => `<article class="idea"><div class="row sp"><span class="pill">${esc(i.tag)}</span>${isT(i.autor) ? '' : '<span class="pill s-wait">Ideia do cliente</span>'}</div><h3 style="margin:0">${esc(i.titulo)}</h3>${i.nota ? `<p>${esc(i.nota)}</p>` : ''}${/^https:\/\//.test(i.link || '') ? `<a href="${esc(i.link)}" target="_blank" rel="noopener">Abrir referência</a>` : ''}<div class="row sp">${byl(i.autor, i.em)}${adm() ? `<button class="btn sm" data-a="ideadel" data-id="${i.id}">Remover</button>` : ''}</div></article>`).join('') : '<div class="empty">Nenhuma ideia neste filtro.</div>'}</div></div></div>`;
};

// ----- Aprovação -----
function montarRodada(c) {
  const cand = meus(S.posts).filter((p) => ['producao', 'ajuste', 'aguardando'].includes(p.status)).sort((a, b) => (a.d < b.d ? -1 : 1));
  const prox = segunda(somaDias(HOJE, 7));
  return `<form class="card form" data-f="rodada" style="margin-bottom:18px"><h2>Montar rodada de aprovação</h2><p class="hint" style="margin-top:-8px">Escolha os conteúdos que ${esc(c.nome)} vai aprovar de uma vez. Depois copie a mensagem pronta e mande no WhatsApp.</p>
  <div class="f2"><div class="field"><label for="rd-s">Semana</label><input id="rd-s" name="semana" class="inp" value="${esc(extensoSemana(prox))}" required></div><div class="field"><label for="rd-p">Prazo para responder</label><input id="rd-p" name="prazo" type="date" class="inp" value="${iso(somaDias(prox, -4))}" required></div></div>
  <div>${cand.length ? cand.map((p) => `<label class="qitem" style="grid-template-columns:auto minmax(0,1fr)"><input type="checkbox" name="pid" value="${p.id}" ${p.status !== 'producao' || (p.d >= iso(prox) && p.d <= iso(somaDias(prox, 6))) ? 'checked' : ''}><span><b>${esc(p.tema)}</b><br><span class="hint">${esc(p.tipo)} · ${DIAS[D(p.d).getDay()]}, ${dm(p.d)} · ${ST[p.status]?.[0] || ''}</span></span></label>`).join('') : '<p class="hint">Nenhum conteúdo em produção. Cadastre no calendário primeiro.</p>'}</div>
  <div><button class="btn pri" ${cand.length ? '' : 'disabled'}>Enviar para aprovação</button></div></form>`;
}
V.aprovacao = () => {
  const c = cli(), a = S.appr[c.id];
  const items = (a?.items || []).map((i) => ({ ...i, p: S.posts.find((p) => p.id === i.pid) })).filter((i) => i.p);
  if (!a || !items.length) return head('Aprovação de conteúdo', '') + (adm() ? montarRodada(c) : '<div class="empty">Nenhum conteúdo esperando sua aprovação agora. Avisamos quando chegar a próxima rodada.</div>');
  const done = items.filter((i) => i.dec && (i.dec === 'ok' || (i.nota || '').trim())).length; const dleft = a.prazo ? days(a.prazo, iso(HOJE)) : null;
  const top = a.sent ? `<div class="banner good"><span><b>Respostas enviadas em ${dm(a.sent)}.</b> ${items.filter((i) => i.dec === 'ok').length} aprovados, ${items.filter((i) => i.dec === 'ajuste').length} com ajuste. ${adm() ? '' : 'A Clean já foi avisada.'}</span></div>`
    : `<div class="banner"><span><b>${dleft == null ? 'Sem prazo definido.' : dleft < 0 ? 'O prazo já passou.' : dleft === 0 ? 'O prazo é hoje.' : dleft === 1 ? 'O prazo termina amanhã.' : `Faltam ${dleft} dias.`}</b> Marque cada conteúdo e envie as respostas de uma vez pelo WhatsApp.</span></div>`;
  return head('Aprovação de conteúdo', `Conteúdos da semana de ${esc(a.semana)}.`) + top + (adm() && a.sent ? montarRodada(c) : '') +
  items.map(({ pid, dec, nota, p }) => `<div class="ap"><div class="mock ${TIPO[p.tipo]}"><small>${esc(p.tipo)} · ${DIAS[D(p.d).getDay()]} ${dm(p.d)}</small><b>${esc(p.tipo === 'Reels' ? p.tema : String(p.copy || p.tema).split('\n')[0].replace(/^Capa: /, ''))}</b><small>Clean</small></div>
    <div><div class="row">${tpp(p.tipo)}<span class="pill">${DIAS[D(p.d).getDay()]}, ${dm(p.d)}</span>${byl(p.por)}</div><h3 style="font-size:20px;margin:8px 0 4px">${esc(p.tema)}</h3><pre>${esc(p.copy)}</pre>${p.legenda ? `<p class="hint" style="margin-bottom:0"><b>Legenda:</b> ${esc(p.legenda)}</p>` : ''}</div>
    <div class="apb">${a.sent ? `<span class="pill ${dec === 'ok' ? 's-ok' : dec === 'ajuste' ? 's-adj' : 's-wait'}">${dec === 'ok' ? 'Aprovado' : dec === 'ajuste' ? 'Ajuste pedido' : 'Sem resposta'}</span>${nota ? `<p class="hint" style="margin:0">"${esc(nota)}"</p>` : ''}`
    : `<button class="btn ok ${dec === 'ok' ? 'on' : ''}" data-a="dec" data-id="${pid}" data-v="ok">Aprovar</button><button class="btn adj ${dec === 'ajuste' ? 'on' : ''}" data-a="dec" data-id="${pid}" data-v="ajuste">Pedir ajuste</button>${dec === 'ajuste' ? `<textarea class="inp" data-nota="${pid}" placeholder="O que precisa mudar?" aria-label="Ajuste para ${esc(p.tema)}">${esc(nota)}</textarea>` : ''}`}</div></div>`).join('') +
  (!a.sent ? `<div class="sticky"><span class="row"><b>${done} de ${items.length} respondidos</b><span class="prog"><i style="width:${(done / items.length) * 100}%"></i></span></span><button class="btn pri" data-a="aprsend" ${done < items.length ? 'disabled' : ''}>Enviar respostas pelo WhatsApp</button></div>` : '') +
  (adm() && !a.sent ? `<div class="row" style="margin-top:18px"><button class="btn" data-a="aprcancel">Cancelar esta rodada</button></div>` : '');
};

// ----- Central Clean -----
function fileBox(meta, lbl, act, id) { return `<div class="file"><span>${meta ? `<b>${esc(meta.nome)}</b><br><span class="hint">${esc(meta.tam || '')}${meta.em ? ' · enviado em ' + dmy(meta.em) : ''}${meta.por ? ' por ' + esc(meta.por) : ''}</span>` : `<span class="hint">${lbl}</span>`}</span><span class="row">${meta ? `<button class="btn sm" data-a="fdl" data-k="${act}" data-id="${id}">Abrir PDF</button>` : ''}${adm() ? `<button class="btn sm ${meta ? '' : 'pri'}" data-a="fup" data-k="${act}" data-id="${id}">${meta ? 'Substituir' : 'Enviar PDF'}</button>` : ''}</span></div>`; }
const fbItem = (f, showCli) => `<div class="fbi"><div class="row sp"><b style="color:var(--head)">${showCli ? esc(S.clients.find((c) => c.id === f.cid)?.nome || '') + ' · ' : ''}${mesC(f.mes)}</b><span class="pill s-wait">Nota ${f.nota || '—'} de 5</span></div><q>${esc(f.texto)}</q><div class="row sp"><span class="pill ${f.aut ? 's-ok' : 's-adj'}">${f.aut ? 'Autorizou uso nas redes' : 'Não autorizou uso nas redes'}</span>${adm() && f.aut ? `<button class="btn sm" data-a="copy" data-v="${esc(f.texto)}">Copiar texto</button>` : `<span class="by">enviado em ${dm(f.em)}</span>`}</div></div>`;
V.central = () => {
  const c = cli(), sub = UI.sub.cen, p = payDue(c.id); const ps = S.pays.filter((x) => x.cid === c.id).sort((a, b) => (a.mes < b.mes ? 1 : -1));
  let ban = '';
  if (p && sub === 'pag') { const d = days(p.venc, iso(HOJE)); if (d <= 5) ban = `<div class="banner"><span><b>${d < 0 ? 'Pagamento em atraso' : `Seu pagamento vence ${d === 0 ? 'hoje' : 'em ' + d + ' dia' + (d > 1 ? 's' : '')}`}</b> · ${brl(p.valor)} com vencimento em ${dm(p.venc)}. ${adm() ? 'O cliente recebe este lembrete desde ' + dm(iso(somaDias(D(p.venc), -5))) + '.' : 'Depois de pagar, envie o comprovante pelo WhatsApp e a Clean dá baixa aqui.'}</span>${adm() ? `<span class="row"><button class="btn sm" data-a="copycob" data-id="${p.id}">Copiar lembrete de pagamento</button><button class="btn pri sm" data-a="baixa" data-id="${p.id}">Dar baixa</button></span>` : WPP ? `<a class="btn pri sm" href="${wa(`Olá! Segue o comprovante do pagamento de ${mesNome(p.mes)} (${c.nome}).`)}" target="_blank" rel="noopener">Enviar comprovante</a>` : ''}</div>`; }
  const tabs = `<div class="tabs">${[['pag', 'Pagamentos'], ['con', 'Contrato'], ['fb', 'Feedback'], ['dad', 'Dados de contato'], ['doc', 'Documentos']].map(([k, l]) => `<button class="${sub === k ? 'on' : ''}" data-a="sub" data-k="cen" data-v="${k}">${l}${k === 'fb' && !adm() && fbMissing(c.id) ? ' <span class="badge">1</span>' : ''}</button>`).join('')}</div>`;
  let body = '';
  if (sub === 'pag') {
    const bol = p && p.boleto;
    body = `<div class="g2" style="grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);margin-bottom:18px;align-items:start">
    <div class="pix"><h2>Pague com Pix</h2>${S.pix.chave ? `<span style="font-weight:600">Chave ${esc(S.pix.tipo)} · ${esc(S.pix.fav)}${S.pix.banco ? ' · ' + esc(S.pix.banco) : ''}</span><code>${esc(S.pix.chave)}</code><div class="row"><button class="btn pri" data-a="copy" data-v="${esc(S.pix.chave)}">Copiar chave Pix</button><span style="font-size:14px;font-weight:600">Valor: ${brl(p ? p.valor : c.valor)}</span></div>` : '<span style="font-weight:600">A chave Pix ainda vai ser cadastrada pela Clean.</span>'}</div>
    <div class="card"><h2>Prefere boleto?</h2>${p ? fileBox(bol, adm() ? 'Nenhum boleto anexado para ' + mesNome(p.mes) + '.' : 'A Clean ainda não anexou boleto para este mês. Peça pelo WhatsApp se preferir.', 'bol', p.id) : '<p class="hint">Nenhuma mensalidade em aberto.</p>'}</div></div>
    <div class="card"><div class="row sp" style="margin-bottom:8px"><h2 style="margin:0">Mensalidades</h2><span class="hint">Vencimento todo dia ${c.venc} · ${brl(c.valor)} por mês</span></div>${ps.length ? `<div class="tbl-w"><table class="mtable"><thead><tr><th>Mês</th><th>Vencimento</th><th class="n">Valor</th><th>Situação</th><th>Recibo</th>${adm() ? '<th></th>' : ''}</tr></thead><tbody>
    ${ps.map((x) => { const d = days(x.venc, iso(HOJE)); const st = x.pago ? `<span class="pill s-ok">Pago em ${dm(x.pagoEm)}</span>` : d < 0 ? '<span class="pill s-adj">Em atraso</span>' : d <= 5 ? '<span class="pill s-wait">Vence em breve</span>' : '<span class="pill">Em aberto</span>';
      return `<tr><td data-l="Mês" style="font-weight:600">${mesC(x.mes)}</td><td data-l="Vencimento">${dmy(x.venc)}</td><td data-l="Valor" class="n">${brl(x.valor)}</td><td data-l="Situação">${st}${x.pago && adm() && x.por ? `<br>${byl(x.por)}` : ''}</td><td data-l="Recibo">${x.recibo?.path ? `<button class="btn sm" data-a="fdl" data-k="rec" data-id="${x.id}">${esc(x.recibo.nome)}</button>` : x.recibo?.nome ? `<span class="pill">${esc(x.recibo.nome)}</span>` : '<span class="mut">—</span>'}</td>${adm() ? `<td data-l="">${x.pago ? `<button class="btn sm" data-a="estorno" data-id="${x.id}">Desfazer baixa</button>` : `<button class="btn sm pri" data-a="baixa" data-id="${x.id}">Dar baixa</button>`}</td>` : ''}</tr>`; }).join('')}</tbody></table></div>` : '<p class="hint">As mensalidades aparecem aqui todo mês.</p>'}</div>`;
  }
  if (sub === 'con') {
    const ct = S.contratos[c.id];
    body = `<div class="g2"><div class="card"><div class="row sp"><h2 style="margin:0">Contrato de prestação de serviços</h2>${ct ? '<span class="pill s-ok">Assinado via gov.br</span>' : '<span class="pill s-wait">Aguardando assinaturas</span>'}</div>
    <p class="hint">A assinatura é feita pelo gov.br por todas as partes. Depois de assinado, a Clean sobe aqui o PDF final.</p>
    ${fileBox(ct, 'Nenhum contrato assinado enviado ainda.', 'con', c.id)}
    <table style="margin-top:14px"><tbody><tr><td class="mut">Início</td><td style="font-weight:600">${c.inicio ? mesNome(c.inicio) : '—'}</td></tr><tr><td class="mut">Mensalidade</td><td style="font-weight:600">${brl(c.valor)}</td></tr><tr><td class="mut">Vencimento</td><td style="font-weight:600">todo dia ${c.venc}</td></tr><tr><td class="mut">Serviços</td><td style="font-weight:600">${esc(c.servicos || 'Gestão de Instagram')}${c.stories ? ', Laboratório de Stories' : ''}</td></tr></tbody></table></div>
    <div class="card cr"><h2>Combinados do dia a dia</h2><p style="margin-top:0">Aprovação dos conteúdos até o prazo de cada rodada. Ajustes pedidos depois do prazo podem mudar a data de postagem.</p><p>Captações são agendadas pela aba Agendamentos com pelo menos 3 dias de antecedência.</p><p style="margin-bottom:0">Métricas publicadas toda sexta.</p></div></div>`;
  }
  if (sub === 'fb') {
    const mine = S.fb.filter((f) => f.cid === c.id).sort((a, b) => (a.mes < b.mes ? 1 : -1)); const pm = prevMes();
    const form = !adm() ? (fbMissing(c.id) ? `<form class="card form" data-f="fb"><h2>Como foi ${mesNome(pm)} com a Clean?</h2><p class="hint" style="margin-top:-8px">Seu feedback mensal nos ajuda a melhorar. Só você e a equipe Clean veem.</p>
      <div><span class="lbl">De 1 a 5, quanto você está satisfeito?</span><div class="stars" style="margin-top:6px">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="${UI.sub.fbn === n ? 'on' : ''}" data-a="fbn" data-v="${n}" aria-label="Nota ${n}">${n}</button>`).join('')}</div></div>
      <div class="field"><label for="fb-t">Conte como foi: o que gostou e o que podemos melhorar</label><textarea id="fb-t" name="texto" class="inp" required style="min-height:120px"></textarea></div>
      <div class="field"><span class="lbl">Podemos usar este feedback nas redes sociais da Clean?</span><label class="radio"><input type="radio" name="aut" value="sim" required>Sim, autorizo o uso deste feedback nas redes sociais da Clean</label><label class="radio"><input type="radio" name="aut" value="nao" required>Não autorizo. Quero que fique só entre mim e a Clean</label></div>
      <div><button class="btn pri">Enviar feedback pelo WhatsApp</button></div></form>` : `<div class="banner good"><span><b>Obrigada pelo feedback!</b> O próximo fica disponível no começo do mês que vem.</span></div>`) : '';
    const formEq = adm() ? `<form class="card form" data-f="fbeq"><h2>Registrar feedback recebido</h2><p class="hint" style="margin-top:-8px">Quando ${esc(c.nome)} mandar a avaliação do mês (por WhatsApp, áudio, e-mail), guarde aqui. Use nas redes só os autorizados.</p>
      <div class="f2"><div class="field"><label for="fe-m">Mês avaliado</label><input id="fe-m" name="mes" type="month" class="inp" value="${pm}" required></div><div class="field"><label for="fe-n">Nota (1 a 5)</label><select id="fe-n" name="nota" class="inp"><option value="">Sem nota</option>${[5, 4, 3, 2, 1].map((n) => `<option>${n}</option>`).join('')}</select></div></div>
      <div class="field"><label for="fe-t">O que o cliente disse</label><textarea id="fe-t" name="texto" class="inp" required></textarea></div>
      <div class="field"><span class="lbl">Autorizou usar nas redes da Clean?</span><label class="radio"><input type="radio" name="aut" value="sim" required>Sim, autorizou</label><label class="radio"><input type="radio" name="aut" value="nao" required>Não autorizou ou não perguntamos</label></div>
      <div><button class="btn pri">Guardar feedback</button></div></form>` : '';
    body = `<div class="g2" style="align-items:start">${form || formEq}
    <div class="card"><h2>${adm() ? 'Recebidos' : 'Seus feedbacks anteriores'}</h2>${mine.length ? mine.map((f) => fbItem(f)).join('') : '<p class="hint">Nenhum feedback ainda.</p>'}</div></div>`;
  }
  if (sub === 'dad') body = `<div class="g2" style="align-items:start"><form class="card form" data-f="dados"><h2>${adm() ? 'Dados de contato do cliente' : 'Seus dados de contato'}</h2>
    <div class="field"><label for="dd-e">E-mail</label><input id="dd-e" name="email" type="email" class="inp" value="${esc(c.email || '')}"></div>
    <div class="field"><label for="dd-t">Telefone / WhatsApp</label><input id="dd-t" name="tel" class="inp" value="${esc(c.tel || '')}"></div>
    <div class="field"><label for="dd-l">Local de atendimento</label><textarea id="dd-l" name="local" class="inp" style="min-height:70px">${esc(c.local || '')}</textarea></div>
    <div><button class="btn pri">Enviar dados pelo WhatsApp</button></div></form>
    <div class="card cr"><h2>Fale com a Clean</h2><p style="margin:0 0 6px"><span class="mut">E-mail</span><br><b>${esc(S.clean.email || '—')}</b></p><p style="margin:0 0 6px"><span class="mut">Telefone</span><br><b>${esc(S.clean.tel || '—')}</b></p><p style="margin:0"><span class="mut">Atendimento</span><br><b>${esc(S.clean.local || '—')}</b></p></div></div>`;
  if (sub === 'doc') body = `<div class="card"><table class="mtable"><thead><tr><th>Documento</th><th>Data</th><th></th></tr></thead><tbody>
    <tr><td data-l="Documento">Contrato assinado (gov.br)</td><td data-l="Data">${S.contratos[c.id] ? dmy(S.contratos[c.id].em) : 'pendente'}</td><td><button class="btn sm" data-a="sub" data-k="cen" data-v="con">Abrir</button></td></tr>
    <tr><td data-l="Documento">Briefing</td><td data-l="Data">${S.brief[c.id]?.em ? dmy(S.brief[c.id].em) : 'pendente'}</td><td><button class="btn sm" data-a="tab" data-t="inicio">Abrir</button></td></tr>
    <tr><td data-l="Documento">Recibos de pagamento</td><td data-l="Data">${ps.filter((x) => x.pago).length} recibos</td><td><button class="btn sm" data-a="sub" data-k="cen" data-v="pag">Ver</button></td></tr></tbody></table></div>`;
  return head('Central Clean', 'Pagamentos, contrato, feedback e seus dados.') + ban + tabs + body;
};

// ----- Agenda -----
const OFFSET = '-03:00';
const inicioSlot = (data, hora) => new Date(`${data}T${hora}:00${OFFSET}`);
function ocupadoGoogle(data, hora, tipo) { const a = inicioSlot(data, hora), b = new Date(a.getTime() + (DURACAO[tipo] || 60) * 60000); return S.gbusy.some((g) => new Date(g.start) < b && new Date(g.end) > a); }
async function carregarAgenda() { S.gcfg = null; }
function slots(tipo) {
  const out = []; let d = somaDias(HOJE, 1); let n = 0;
  while (n < 10) { const wd = d.getDay(); const hrs = wd === 0 || wd === 6 ? [] : tipo === 'Reunião' ? ['10:00', '14:00', '16:30'] : wd === 2 || wd === 4 ? ['09:00', '14:00'] : []; if (hrs.length) { out.push({ data: iso(d), hrs: [...hrs] }); n++; } d = somaDias(d, 1); }
  S.extras.filter((x) => x.tipo === tipo && x.data > iso(HOJE)).forEach((x) => { let dd = out.find((o) => o.data === x.data); if (!dd) { dd = { data: x.data, hrs: [] }; out.push(dd); } if (!dd.hrs.includes(x.hora)) dd.hrs.push(x.hora); });
  out.forEach((o) => o.hrs.sort()); return out.sort((a, b) => (a.data < b.data ? -1 : 1));
}
V.agenda = () => {
  const c = cli(), t = UI.sub.ag; const my = S.bookings.filter((b) => adm() || b.cid === c.id).filter((b) => b.data >= iso(HOJE)).sort((a, b) => ((a.data + a.hora) < (b.data + b.hora) ? -1 : 1));
  const selo = S.gcfg === true ? '<span class="pill s-ok">Sincronizado com o Google Agenda</span>' : S.gcfg === false && adm() ? '<span class="pill s-wait">Google Agenda não conectado: só horários manuais</span>' : '';
  return head('Agendamentos', adm() ? 'Reuniões e captações da equipe: agende, bloqueie, libere, crie horário extra e remaneje.' : 'Escolha um horário livre e peça pelo WhatsApp. A Clean confirma.', selo) +
  `<div class="g2" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr);align-items:start"><div class="stack"><div class="card"><div class="pills" style="margin-bottom:14px">${[['Reunião', 'Reunião · 45 min'], ['Captação de Reels', 'Captação de Reels · 2 h']].map(([k, l]) => `<button class="${t === k ? 'on' : ''}" data-a="agt" data-v="${k}">${l}</button>`).join('')}</div>
  <div class="slots">${slots(t).map((s) => `<div class="day"><b>${DIAS[D(s.data).getDay()]}, ${dm(s.data)}</b>${s.hrs.map((h) => {
    const bk = S.bookings.find((b) => b.data === s.data && b.hora === h); const bl = S.blocks.find((b) => b.data === s.data && b.hora === h); const ex = S.extras.some((x) => x.tipo === t && x.data === s.data && x.hora === h);
    if (bk) { const mine = bk.cid === c.id; return adm() ? `<button class="slot mine" data-a="remanejar" data-id="${bk.id}" title="Remanejar">${h} · ${esc((S.clients.find((x) => x.id === bk.cid)?.nome || '').split(' ')[0])}</button>` : `<span class="slot ${mine ? 'mine' : 'busy'}">${h}${mine ? ' · seu' : ''}</span>`; }
    if (bl) return adm() ? `<button class="slot busy" data-a="unblock" data-id="${bl.id}" title="${esc(bl.orig)}">${h} · bloqueado</button>` : `<span class="slot busy" title="Ocupado">${h}</span>`;
    if (S.busy.some((b) => b.data === s.data && b.hora === h)) return `<span class="slot busy" title="Ocupado">${h}</span>`;
    if (ocupadoGoogle(s.data, h, t)) return `<span class="slot busy" title="Ocupado no Google Agenda">${h}${adm() ? ' · agenda' : ''}</span>`;
    return `<button class="slot ${ex ? 'extra' : ''}" data-a="book" data-d="${s.data}" data-h="${h}">${h}</button>`;
  }).join('')}</div>`).join('')}</div>
  ${adm() ? '<p class="hint" style="margin-bottom:0">Toque num horário livre para agendar ou bloquear, num bloqueado para liberar e num agendado para remanejar. Horários com borda tracejada foram criados à mão.</p>' : ''}</div>
  ${adm() ? `<form class="card form" data-f="extra"><h2>Criar horário extra</h2><div class="f3"><div class="field"><label for="ex-t">Tipo</label><select id="ex-t" name="tipo" class="inp"><option>Reunião</option><option${t !== 'Reunião' ? ' selected' : ''}>Captação de Reels</option></select></div><div class="field"><label for="ex-d">Data</label><input id="ex-d" type="date" name="data" class="inp" min="${iso(HOJE)}" required></div><div class="field"><label for="ex-h">Hora</label><input id="ex-h" type="time" name="hora" class="inp" required></div></div><div><button class="btn pri">Adicionar horário</button></div></form>` : ''}</div>
  <div class="card"><h2>${adm() ? 'Próximos agendamentos' : 'Seus agendamentos'}</h2>${my.length ? my.map((b) => `<div class="ck" style="flex-wrap:wrap"><span><b>${esc(b.tipo)}</b><br><span class="hint">${DIAS[D(b.data).getDay()]}, ${dm(b.data)} às ${b.hora}${adm() ? ' · ' + esc(S.clients.find((x) => x.id === b.cid)?.nome) : ''}</span>${b.por ? '<br>' + byl(b.por) : ''}</span><span class="row">${adm() ? `<button class="btn sm" data-a="remanejar" data-id="${b.id}">Remanejar</button>` : ''}<button class="btn sm" data-a="unbook" data-id="${b.id}">Cancelar</button></span></div>`).join('') : '<div class="empty">Nada agendado ainda.</div>'}
  ${adm() && S.blocks.filter((b) => b.data >= iso(HOJE)).length ? `<h3 style="margin-top:18px">Bloqueios</h3>${S.blocks.filter((b) => b.data >= iso(HOJE)).sort((a, b) => ((a.data + a.hora) < (b.data + b.hora) ? -1 : 1)).map((b) => `<div class="ck"><span>${DIAS[D(b.data).getDay()]}, ${dm(b.data)} às ${b.hora}<br><span class="hint">${esc(b.orig)}</span></span><button class="btn sm" data-a="unblock" data-id="${b.id}">Liberar</button></div>`).join('')}` : ''}</div></div>`;
};

// ----- Stories -----
V.stories = () => {
  const c = cli(), L = labOf(c.id);
  const tog = adm() ? `<label class="row card soft" style="padding:12px 16px;margin-bottom:18px"><span class="toggle"><input type="checkbox" data-c="stories" data-id="${c.id}" ${c.stories ? 'checked' : ''}><span></span></span><span><b>Serviço liberado para ${esc(c.nome)}</b><br><span class="hint">Só a equipe vê esta chave. Desligada, o cliente vê a aba bloqueada.</span></span></label>` : '';
  if (!c.stories && !adm()) return head('Laboratório de Stories', '') + `<div class="locked"><h2>Esta área faz parte do Laboratório de Stories</h2><p class="mut" style="max-width:46ch;margin:0;font-weight:500">Cronograma semanal de Stories, ideias visuais, formatos, banco de ganchos e CTAs prontos para usar. Fale com a Clean para incluir no seu plano.</p>${WPP ? `<a class="btn pri" href="${wa(`Olá! Quero saber mais sobre o Laboratório de Stories para ${c.nome}.`)}" target="_blank" rel="noopener">Quero liberar</a>` : ''}</div>`;
  const cps = (a) => `<div class="chips">${a.map((x) => `<button class="cp" data-a="copy" data-v="${esc(x)}" title="Copiar">${esc(x)}</button>`).join('')}</div>`;
  const cron = linhas(L.cron).map((l) => l.split('|').map((x) => x.trim()));
  const editor = adm() ? `<details class="card" style="margin-bottom:18px"><summary style="cursor:pointer;font-weight:800;color:var(--head)">Editar o conteúdo do Laboratório de ${esc(c.nome)}</summary><form class="form" data-f="lab" style="margin-top:14px">
    <div class="field"><label for="lb-c">Cronograma (uma linha por dia: Dia | Tema | Interação)</label><textarea id="lb-c" name="cron" class="inp" style="min-height:130px">${esc(L.cron)}</textarea></div>
    <div class="f2"><div class="field"><label for="lb-h">Ganchos (um por linha)</label><textarea id="lb-h" name="hooks" class="inp" style="min-height:130px">${esc(L.hooks)}</textarea></div><div class="field"><label for="lb-t">CTAs (um por linha)</label><textarea id="lb-t" name="ctas" class="inp" style="min-height:130px">${esc(L.ctas)}</textarea></div>
    <div class="field"><label for="lb-v">Ideias visuais (uma por linha)</label><textarea id="lb-v" name="vis" class="inp">${esc(L.vis)}</textarea></div><div class="field"><label for="lb-f">Formatos (um por linha)</label><textarea id="lb-f" name="fmt" class="inp">${esc(L.fmt)}</textarea></div></div>
    <div><button class="btn pri">Salvar Laboratório</button></div></form></details>` : '';
  return head('Laboratório de Stories', 'O plano de Stories da semana e o material para você gravar com segurança.') + tog + (!c.stories ? '<div class="banner info"><span>O cliente vê esta aba bloqueada. Abaixo, o conteúdo que ele verá quando vocês liberarem.</span></div>' : '') + editor +
  `<div class="card" style="margin-bottom:18px"><h2>Cronograma da semana</h2><div class="wk">${cron.map(([d, t, i]) => `<div><b>${esc(d)}</b>${esc(t || '')}${i ? `<br><span class="hint">${esc(i)}</span>` : ''}</div>`).join('')}</div></div>
  <div class="g2"><div class="card"><h2>Banco de ganchos</h2><p class="hint" style="margin-top:-6px">Toque para copiar.</p>${cps(linhas(L.hooks))}</div><div class="card"><h2>CTAs</h2><p class="hint" style="margin-top:-6px">Toque para copiar.</p>${cps(linhas(L.ctas))}</div>
  <div class="card"><h2>Ideias visuais</h2><ul style="margin:0;padding-left:20px">${linhas(L.vis).map((x) => `<li style="margin-bottom:6px">${esc(x)}</li>`).join('')}</ul></div><div class="card"><h2>Formatos</h2><div class="chips">${linhas(L.fmt).map((x) => `<span class="pill" style="font-size:14px;padding:6px 12px">${esc(x)}</span>`).join('')}</div></div></div>`;
};

// ----- Fique por dentro -----
V.fique = () => {
  if (!adm() && S.news[0] && S.lido[S.myCid]?.ed !== S.news[0].id) { S.lido[S.myCid] = { ...(S.lido[S.myCid] || {}), ed: S.news[0].id }; save(); setTimeout(() => { const n = notifs().length; $('#bellb').innerHTML = `Lembretes${n ? `<span class="badge">${n}</span>` : ''}`; const b = document.querySelector('[data-t="fique"] .badge'); b && b.remove(); }, 0); }
  return head('Fique por dentro', 'Toda semana: o que mudou no Instagram, no mercado e no que está em alta, e o que isso muda no seu negócio.') +
  (adm() ? `<details class="card" style="margin-bottom:18px"><summary style="cursor:pointer;font-weight:800;color:var(--head)">Publicar novidade na edição desta semana</summary><form class="form" data-f="news" style="margin-top:14px"><div class="f2"><div class="field"><label for="n-c">Categoria</label><select id="n-c" name="cat" class="inp"><option>Métricas</option><option>Em alta</option><option>Mercado</option><option>Notícias</option><option>E-book</option></select></div><div class="field"><label for="n-t">Título</label><input id="n-t" name="tit" class="inp" required></div></div><div class="field"><label for="n-x">Resumo</label><textarea id="n-x" name="txt" class="inp" required></textarea></div><div class="field"><label for="n-i">Como isso afeta o cliente</label><textarea id="n-i" name="imp" class="inp"></textarea></div><div class="field"><label for="n-l">Link (opcional, para e-book ou matéria)</label><input id="n-l" name="link" type="url" class="inp" placeholder="https://"></div><div><button class="btn pri">Publicar</button></div><p class="hint" style="margin:0">Quando a área do cliente estiver publicada, os clientes veem estas edições lá.</p></form></details>` : '') +
  (S.news.length ? S.news.filter((e) => (e.itens || []).length).map((e) => `<h2 style="font-size:20px;margin:22px 0 12px">Semana de ${dm(e.sem)}</h2><div class="news">${e.itens.map((n, k) => `<article class="nw"><span class="pill s-wait">${esc(n.cat)}</span><h3>${esc(n.tit)}</h3><p>${esc(n.txt)}</p>${n.imp ? `<div class="imp"><b>No seu negócio:</b> ${esc(n.imp)}</div>` : ''}${/^https:\/\//.test(n.link || '') ? `<a href="${esc(n.link)}" target="_blank" rel="noopener" style="color:var(--head);font-weight:700">Abrir</a>` : ''}<div class="row sp">${byl(n.por)}${adm() ? `<button class="btn sm" data-a="newsdel" data-id="${e.id}" data-i="${k}">Remover</button>` : ''}</div></article>`).join('')}</div>`).join('') : '<div class="empty">A primeira edição sai em breve.</div>');
};

// ----- Equipe: clientes -----
V.clientes = () => head('Clientes', 'Cadastro, contatos, serviços e feedbacks de cada cliente. Tudo o que a equipe faz fica registrado com o nome de quem fez.') +
  `${S.clients.length ? `<div class="card" style="margin-bottom:18px"><div class="tbl-w"><table class="mtable"><thead><tr><th>Cliente</th><th>Contato</th><th>Vencimento</th><th class="n">Mensalidade</th><th>Stories</th><th></th></tr></thead><tbody>
  ${S.clients.map((c) => `<tr><td data-l="Cliente"><b>${esc(c.nome)}</b><br><span class="hint">${esc(c.nicho || '')} · onboarding ${onbOf(c.id).filter(Boolean).length}/${ONB.length}</span></td><td data-l="Contato" style="font-size:14px">${esc(c.email || '—')}<br>${esc(c.tel || '')}<br><span class="hint">${esc(c.local || '')}</span></td><td data-l="Vencimento">dia ${c.venc}</td><td data-l="Mensalidade" class="n">${brl(c.valor)}</td>
  <td data-l="Stories"><span class="toggle"><input type="checkbox" aria-label="Laboratório de Stories para ${esc(c.nome)}" data-c="stories" data-id="${c.id}" ${c.stories ? 'checked' : ''}><span></span></span></td>
  <td data-l=""><span class="row"><button class="btn sm" data-a="cliedit" data-id="${c.id}">Editar</button><button class="btn sm" data-a="asview" data-id="${c.id}">Ver como o cliente verá</button></span></td></tr>`).join('')}</tbody></table></div></div>` : '<div class="banner info"><span><b>Comece cadastrando o primeiro cliente.</b></span></div>'}
  <div class="g2" style="align-items:start"><form class="card form" data-f="client"><h2>Cadastrar cliente novo</h2><p class="hint" style="margin-top:-8px">A mensalidade do mês é criada sozinha a partir do mês de início.</p>
  <div class="f2"><div class="field"><label for="c-n">Nome</label><input id="c-n" name="nome" class="inp" required></div><div class="field"><label for="c-i">Nicho</label><input id="c-i" name="nicho" class="inp"></div><div class="field"><label for="c-e">E-mail</label><input id="c-e" name="email" type="email" class="inp"></div><div class="field"><label for="c-t">Telefone</label><input id="c-t" name="tel" class="inp"></div><div class="field"><label for="c-l">Local de atendimento</label><input id="c-l" name="local" class="inp"></div><div class="field"><label for="c-s">Serviços contratados</label><input id="c-s" name="servicos" class="inp" placeholder="ex.: Gestão + Reels"></div><div class="field"><label for="c-v">Dia de vencimento</label><input id="c-v" name="venc" type="number" min="1" max="28" value="10" class="inp"></div><div class="field"><label for="c-m">Mensalidade (R$)</label><input id="c-m" name="valor" type="number" step="0.01" class="inp" required></div><div class="field"><label for="c-ini">Mês de início</label><input id="c-ini" name="inicio" type="month" class="inp" value="${iso(HOJE).slice(0, 7)}" required></div></div>
  <label class="row" style="font-weight:600"><span class="toggle"><input type="checkbox" name="stories"><span></span></span>Incluir Laboratório de Stories</label><div><button class="btn pri" ${BUSY.cli ? 'disabled' : ''}>${BUSY.cli ? 'Cadastrando…' : 'Cadastrar cliente'}</button></div></form>
  <div class="stack"><div class="card"><h2>Feedbacks dos clientes</h2>${S.fb.length ? S.fb.slice().sort((a, b) => (a.em < b.em ? 1 : -1)).map((f) => fbItem(f, 1)).join('') : '<p class="hint">Nenhum feedback ainda.</p>'}</div>
  <form class="card form" data-f="cleandados"><h2>Dados da Clean</h2><p class="hint" style="margin-top:-8px">Usados nos orçamentos em PDF e, depois, na área do cliente.</p><div class="field"><label for="cd-e">E-mail</label><input id="cd-e" name="email" class="inp" value="${esc(S.clean.email)}"></div><div class="field"><label for="cd-t">Telefone</label><input id="cd-t" name="tel" class="inp" value="${esc(S.clean.tel)}"></div><div class="field"><label for="cd-l">Local de atendimento</label><input id="cd-l" name="local" class="inp" value="${esc(S.clean.local)}"></div><div><button class="btn pri">Salvar</button></div></form>
  <div class="card soft"><h2>Quem usa esta página</h2>${TEAM.map((t) => `<div class="ck"><span><b>${esc(t)}</b>${t === S.user ? ' <span class="hint">(você)</span>' : ''}</span>${(S.membros || []).some((m) => m.data?.nome === t) ? '<span class="pill s-ok" style="margin-left:auto">ativo</span>' : '<span class="pill" style="margin-left:auto">ainda não entrou</span>'}</div>`).join('')}<p class="hint" style="margin-bottom:0">Para dar acesso, use o botão Compartilhar desta página e convide a pessoa como Editor. Quem não é Editor não vê nada aqui.</p></div></div></div></div>`;

const COLS = ['A fazer', 'Em produção', 'Revisão', 'Feito'];
V.demandas = () => {
  const cn = (id) => (id === 'clean' || !id ? 'Clean (perfil próprio)' : S.clients.find((c) => c.id === id)?.nome || '—');
  const seg = segunda(HOJE);
  return head('Demandas da semana', `Semana de ${extensoSemana(seg)}.`) + `<div class="kb">${COLS.map((t, ci) => { const ds = S.demands.filter((d) => d.col === ci).filter((d) => ci < 3 || (d.feitoEm || d.prazo) >= iso(somaDias(seg, -7))).sort((a, b) => (a.prazo < b.prazo ? -1 : 1)); return `<div class="col"><h3><span>${t}</span><span class="mut">${ds.length}</span></h3>${ds.map((d) => `<div class="tk"><b>${esc(d.t)}</b><span class="hint">${esc(cn(d.cid))}</span><div class="row sp"><span class="pill ${d.col < 3 && d.prazo < iso(HOJE) ? 's-adj' : d.col < 3 && d.prazo === iso(HOJE) ? 's-wait' : ''}">${esc(String(d.resp).split(' ')[0])} · ${dm(d.prazo)}</span><span class="row" style="gap:2px">${ci > 0 ? `<button data-a="mv" data-id="${d.id}" data-d="-1" aria-label="Voltar">←</button>` : ''}${ci < 3 ? `<button data-a="mv" data-id="${d.id}" data-d="1" aria-label="Avançar">→</button>` : `<button data-a="dmdel" data-id="${d.id}" aria-label="Remover">×</button>`}</span></div>${d.por ? `<span class="by">criada por <b>${esc(d.por)}</b></span>` : ''}</div>`).join('') || '<span class="hint">Nada aqui.</span>'}</div>`; }).join('')}</div>
  <form class="card form" data-f="dem" style="margin-top:18px"><h2>Nova demanda</h2><div class="f2"><div class="field"><label for="d-t">Tarefa</label><input id="d-t" name="t" class="inp" required></div><div class="field"><label for="d-c">Cliente</label><select id="d-c" name="cid" class="inp">${S.clients.map((c) => `<option value="${c.id}"${c.id === UI.cid ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}<option value="clean">Clean (perfil próprio)</option></select></div><div class="field"><label for="d-r">Responsável</label><select id="d-r" name="resp" class="inp">${TEAM.map((s) => `<option${s === S.user ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div><div class="field"><label for="d-p">Prazo</label><input id="d-p" name="prazo" type="date" class="inp" value="${iso(HOJE)}" required></div></div><div><button class="btn pri">Adicionar</button></div></form>`;
};

// ----- Orçamentos -----
const QD = () => UI.qd;
function qCalc() { const q = QD(); const it = S.prices.filter((p) => q.itens[p.id] > 0).map((p) => ({ ...p, q: +q.itens[p.id], t: p.preco * q.itens[p.id] })); const cap = it.filter((i) => /capta/i.test(i.un)).reduce((a, b) => a + b.q, 0); const dq = +q.dval > 0 ? Math.max(1, cap) : 0; const dt = dq * (+q.dval || 0); const sub = it.reduce((a, b) => a + b.t, 0) + dt; const dsc = (sub * (+q.desc || 0)) / 100; return { it, cap, dq, dt, sub, dsc, tot: sub - dsc }; }
function qNum() { const ano = HOJE.getFullYear(); const n = S.quotes.filter((x) => String(x.num).startsWith(ano + '-')).length + 1; return `${ano}-${String(n).padStart(3, '0')}`; }
function qPrev() {
  const el = $('#qprev'); if (!el) return; const q = QD(), { it, dq, dt, sub, dsc, tot } = qCalc(); const val = somaDias(HOJE, +q.val || 15);
  const P = (t) => esc(t).split(/\n+/).filter(Boolean).map((x) => `<p>${x}</p>`).join('');
  el.innerHTML = `<header><img src="icons/logo.png" alt="Clean"><span>Orçamento nº ${qNum()}</span></header><div class="db"><div class="row sp" style="align-items:flex-start"><span><span style="color:#5c4b40">Para</span><br><b>${esc(q.nome) || 'Nome do solicitante'}</b>${q.empresa ? '<br>' + esc(q.empresa) : ''}${q.contato ? '<br>' + esc(q.contato) : ''}</span><span style="text-align:right"><span style="color:#5c4b40">Emitido em</span> ${dmy(iso(HOJE))}<br><span style="color:#5c4b40">Válido até</span> ${dmy(iso(val))}<br><span style="color:#5c4b40">Feito por</span> ${esc(S.user)}</span></div>
  ${q.porque ? `<h4>Por que este escopo faz sentido</h4>${P(q.porque)}` : ''}${q.alcance ? `<h4>O que vamos alcançar</h4>${P(q.alcance)}` : ''}
  <table><thead><tr><th>Serviço</th><th class="n">Qtd</th><th class="n">Valor</th><th class="n">Total</th></tr></thead><tbody>${it.length ? it.map((i) => `<tr><td><b>${esc(i.nome)}</b><br><span style="color:#5c4b40">${esc(i.desc)}</span></td><td class="n">${i.q} ${esc(i.un)}</td><td class="n">${brl(i.preco)}</td><td class="n">${brl(i.t)}</td></tr>`).join('') : '<tr><td colspan="4" style="color:#5c4b40">Escolha os serviços ao lado.</td></tr>'}
  ${dq ? `<tr class="desl"><td><b>Deslocamento para captação</b><br><span style="color:#5c4b40">Taxa cobrada por captação presencial${q.dloc ? ' até ' + esc(q.dloc) : ''}. Não inclui serviços.</span></td><td class="n">${dq}×</td><td class="n">${brl(q.dval)}</td><td class="n">${brl(dt)}</td></tr>` : ''}</tbody></table>
  <div class="tot"><span>Subtotal ${brl(sub)}</span>${dsc ? `<span>Desconto (${q.desc}%) −${brl(dsc)}</span>` : ''}<b>${brl(tot)}</b></div>${q.obs ? `<p style="color:#5c4b40">${esc(q.obs)}</p>` : ''}</div>`;
  const tb = $('#qtot'); tb && (tb.textContent = brl(tot));
}
async function qAI() {
  const q = QD(), { it, dq, tot } = qCalc(); if (!it.length) { toast('Escolha pelo menos um serviço'); return; }
  BUSY.q = 1; render();
  const prompt = `Você é a Clean Marketing Digital, agência de social media no Brasil. Escreva em português do Brasil, tom próximo, confiante e sem exagero, para o cliente que pediu o orçamento.
Solicitante: ${q.nome || 'não informado'}${q.empresa ? ' (' + q.empresa + ')' : ''}.
O que a pessoa quer / contexto: ${q.obj || 'não informado'}.
Serviços do orçamento: ${it.map((i) => `${i.nome} (${i.desc}) x${i.q} ${i.un}`).join('; ')}.${dq ? ` Inclui deslocamento para ${dq} captação(ões).` : ''} Total: ${brl(tot)}.
Responda só com JSON: {"porque":"um parágrafo de 3 a 4 frases explicando por que esse conjunto de serviços faz sentido para esse negócio","alcance":"3 resultados esperados, um por linha, começando com um verbo, realistas e sem prometer números"}`;
  let r;
  try { r = await aiJSON(prompt); if (!r || typeof r.porque !== 'string') throw new Error('formato'); toast('Texto gerado pela IA. Ajuste antes de baixar.'); }
  catch (e) { r = { porque: `Pelo que você nos contou${q.obj ? ' (' + q.obj.trim().replace(/\.$/, '') + ')' : ''}, o ponto principal é ter constância e conteúdo que gere confiança. Por isso combinamos ${it.map((i) => i.nome.toLowerCase()).join(', ')}: assim seu perfil tem planejamento, produção e acompanhamento no mesmo lugar.`, alcance: 'Manter o perfil ativo com conteúdo planejado toda semana\nAumentar o alcance e o número de pessoas interessadas no seu serviço\nTransformar seguidores em contatos pelo link da bio' }; toast('A IA não respondeu (' + e.message + '). Gerei um rascunho para você ajustar.'); }
  q.porque = String(r.porque || ''); q.alcance = Array.isArray(r.alcance) ? r.alcance.join('\n') : String(r.alcance || ''); BUSY.q = 0; syncUI(); render();
}
V.orcamentos = () => {
  const q = QD(), { cap } = qCalc();
  return head('Orçamentos', 'Monte o orçamento, peça para a IA explicar o escopo, ajuste o texto e baixe o PDF pronto para enviar.') +
  `<div class="qgrid"><div class="stack"><div class="card form"><div class="row sp"><h2 style="margin:0">Novo orçamento</h2><button class="btn sm" data-a="qlimpar">Limpar</button></div>
    <div class="f2"><div class="field"><label for="q-n">Solicitante</label><input id="q-n" class="inp" data-q="nome" value="${esc(q.nome)}" placeholder="Nome de quem pediu"></div><div class="field"><label for="q-e">Empresa</label><input id="q-e" class="inp" data-q="empresa" value="${esc(q.empresa)}"></div></div>
    <div class="field"><label for="q-c">Contato</label><input id="q-c" class="inp" data-q="contato" value="${esc(q.contato)}" placeholder="WhatsApp ou e-mail"></div>
    <div class="field"><label for="q-ob">O que a pessoa quer</label><textarea id="q-ob" class="inp" data-q="obj" placeholder="ex.: clínica nova, quer mais agendamentos e ainda não tem fotos e vídeos">${esc(q.obj)}</textarea></div>
    <div><span class="lbl">Serviços</span>${S.prices.map((p) => `<div class="qitem"><input type="checkbox" id="qi-${p.id}" data-qi="${p.id}" ${q.itens[p.id] > 0 ? 'checked' : ''}><label for="qi-${p.id}"><b>${esc(p.nome)}</b> · ${brl(p.preco)}/${esc(p.un)}<br><span class="hint">${esc(p.desc)}</span></label><input class="inp" type="number" min="0" aria-label="Quantidade de ${esc(p.nome)}" data-qq="${p.id}" value="${q.itens[p.id] || 0}"></div>`).join('')}</div>
    <div class="card cr" style="padding:14px"><span class="lbl">Deslocamento para captação</span><div class="f2" style="margin-top:6px"><div class="field"><label for="q-dv">Valor por captação (R$)</label><input id="q-dv" type="number" min="0" step="0.01" class="inp" data-q="dval" value="${esc(q.dval)}"></div><div class="field"><label for="q-dl">Local da captação</label><input id="q-dl" class="inp" data-q="dloc" value="${esc(q.dloc)}" placeholder="ex.: Aquiraz"></div></div><p class="hint" style="margin:6px 0 0">Entra no orçamento como linha separada e destacada, multiplicada pelo número de captações (${cap}). Deixe 0 se não houver deslocamento.</p></div>
    <div class="f2"><div class="field"><label for="q-d">Desconto (%)</label><input id="q-d" type="number" min="0" max="100" class="inp" data-q="desc" value="${q.desc}"></div><div class="field"><label for="q-v">Validade (dias)</label><input id="q-v" type="number" min="1" class="inp" data-q="val" value="${q.val}"></div></div>
    <div class="field"><label for="q-o">Observações</label><textarea id="q-o" class="inp" data-q="obs">${esc(q.obs)}</textarea></div>
    <div class="aibox"><div class="row sp"><span><b style="color:var(--head)">Explicação do escopo</b><br><span class="hint">A IA explica por que esse escopo faz sentido e o que vocês vão alcançar. O texto entra no PDF.</span></span>${BUSY.q ? '<span class="thinking">Escrevendo…</span>' : `<button class="btn ai" data-a="qai">${q.porque ? 'Gerar de novo com IA' : 'Gerar com IA'}</button>`}</div>
      <div class="field"><label for="q-pq">Por que este escopo faz sentido</label><textarea id="q-pq" class="inp" data-q="porque" style="min-height:120px">${esc(q.porque)}</textarea></div>
      <div class="field"><label for="q-al">O que vamos alcançar (um por linha)</label><textarea id="q-al" class="inp" data-q="alcance">${esc(q.alcance)}</textarea></div></div>
    <div class="row sp"><b>Total: <span id="qtot"></span></b><span class="row"><button class="btn" data-a="qcopy">Copiar texto</button><button class="btn pri" data-a="qpdf">Baixar PDF</button></span></div></div>
    <div class="card"><h2>Tabela de valores</h2><div class="tbl-w"><table><thead><tr><th>Serviço</th><th class="n">Valor (R$)</th><th></th></tr></thead><tbody>${S.prices.map((p) => `<tr><td><b>${esc(p.nome)}</b><br><span class="hint">${esc(p.desc)} · por ${esc(p.un)}</span></td><td class="n"><input class="inp" type="number" step="0.01" style="width:120px;text-align:right" data-pp="${p.id}" value="${p.preco}" aria-label="Valor de ${esc(p.nome)}"></td><td><button class="btn sm" data-a="pdel" data-id="${p.id}" aria-label="Remover ${esc(p.nome)}">×</button></td></tr>`).join('')}</tbody></table></div>
    <form class="form" data-f="price" style="margin-top:14px;border-top:1px solid var(--line);padding-top:14px"><span class="lbl">Adicionar serviço novo</span><div class="f2"><div class="field"><label for="pn-n">Nome</label><input id="pn-n" name="nome" class="inp" required placeholder="ex.: Gestão de TikTok"></div><div class="field"><label for="pn-p">Valor (R$)</label><input id="pn-p" name="preco" type="number" step="0.01" min="0" class="inp" required></div><div class="field"><label for="pn-d">Descrição</label><input id="pn-d" name="desc" class="inp" placeholder="O que está incluído"></div><div class="field"><label for="pn-u">Cobrado por</label><select id="pn-u" name="un" class="inp"><option>mês</option><option>captação</option><option>projeto</option><option>sessão</option><option>unidade</option></select></div></div><div><button class="btn pri">Adicionar à tabela</button></div></form></div>
    <div class="card"><h2>Enviados</h2>${S.quotes.length ? S.quotes.slice().reverse().map((x) => `<div class="ck"><span><b>${esc(x.nome)}</b>${x.empresa ? ' · ' + esc(x.empresa) : ''}<br><span class="hint">nº ${esc(x.num)} · ${dm(x.em)}</span> ${byl(x.por)}</span><b style="margin-left:auto;white-space:nowrap">${brl(x.total)}</b></div>`).join('') : '<p class="hint">Nenhum orçamento ainda.</p>'}</div></div>
  <div class="doc" id="qprev" aria-label="Prévia do orçamento"></div></div>`;
};

// ----- Financeiro -----
function finM(m) { const rec = S.pays.filter((p) => p.mes === m && p.pago), pen = S.pays.filter((p) => p.mes === m && !p.pago); const R = rec.reduce((a, b) => a + Number(b.valor || 0), 0), C = S.fin.costs.filter((c) => c.mes === m).reduce((a, b) => a + Number(b.valor || 0), 0); const res = Math.max(0, ((R - C) * S.fin.reserva) / 100); return { rec, pen, R, P: pen.reduce((a, b) => a + Number(b.valor || 0), 0), C, res, dist: Math.max(0, R - C - res) }; }
V.financeiro = () => {
  const sub = UI.sub.fin; const tabs = `<div class="tabs">${[['res', 'Resumo do mês'], ['pg', 'Pix e boletos']].map(([k, l]) => `<button class="${sub === k ? 'on' : ''}" data-a="sub" data-k="fin" data-v="${k}">${l}</button>`).join('')}</div>`;
  const cn = (id) => S.clients.find((c) => c.id === id)?.nome || '—';
  if (sub === 'pg') {
    const open = S.pays.filter((p) => !p.pago).sort((a, b) => (a.venc < b.venc ? -1 : 1));
    return head('Financeiro da Clean', 'Dados que o cliente vê na hora de pagar.') + tabs + `<div class="g2" style="align-items:start"><form class="card form" data-f="pix"><h2>Chave Pix</h2><p class="hint" style="margin-top:-8px">O cliente vê esta chave em Central Clean e copia com um toque.</p>
    <div class="f2"><div class="field"><label for="px-t">Tipo de chave</label><select id="px-t" name="tipo" class="inp">${['CNPJ', 'CPF', 'E-mail', 'Telefone', 'Aleatória'].map((t) => `<option${t === S.pix.tipo ? ' selected' : ''}>${t}</option>`).join('')}</select></div><div class="field"><label for="px-c">Chave</label><input id="px-c" name="chave" class="inp" value="${esc(S.pix.chave)}" required></div><div class="field"><label for="px-f">Favorecido</label><input id="px-f" name="fav" class="inp" value="${esc(S.pix.fav)}"></div><div class="field"><label for="px-b">Banco</label><input id="px-b" name="banco" class="inp" value="${esc(S.pix.banco)}"></div></div><div><button class="btn pri">Salvar chave Pix</button></div></form>
    <div class="card"><h2>Boletos das mensalidades em aberto</h2><p class="hint" style="margin-top:-8px">Anexe o boleto para o cliente que preferir pagar assim. Ele abre em Central Clean.</p>${open.length ? open.map((p) => `<div style="margin-bottom:10px"><b>${esc(cn(p.cid))}</b> · ${mesC(p.mes)} · ${brl(p.valor)}${fileBox(p.boleto, 'Sem boleto anexado.', 'bol', p.id)}</div>`).join('') : '<p class="hint">Nenhuma mensalidade em aberto.</p>'}</div></div>`;
  }
  const ms = [...new Set([...S.pays.map((p) => p.mes), iso(HOJE).slice(0, 7)])].sort(); if (!ms.includes(UI.finMes)) UI.finMes = ms.at(-1);
  const m = UI.finMes, f = finM(m); const last = ms.slice(-6).map((x) => ({ m: x, ...finM(x) })); const mx = Math.max(1, ...last.map((x) => x.R + x.P)); const tp = S.fin.socias.reduce((a, b) => a + (+b.pct || 0), 0);
  return head('Financeiro da Clean', `Entradas de cada cliente e quanto vai para cada sócio em ${mesNome(m)}.`, `<select class="inp" style="width:auto" data-c="finMes" aria-label="Mês">${ms.slice().reverse().map((x) => `<option value="${x}"${x === m ? ' selected' : ''}>${mesNome(x)}</option>`).join('')}</select>`) + tabs +
  `<div class="fin"><div class="kpi"><span>Recebido</span><b>${brl(f.R)}</b><span class="mut" style="font-size:14px">${f.rec.length} pagamentos</span></div><div class="kpi"><span>A receber</span><b>${brl(f.P)}</b><span class="mut" style="font-size:14px">${f.pen.length} em aberto</span></div><div class="kpi"><span>Custos</span><b>${brl(f.C)}</b></div><div class="kpi"><span>Para dividir</span><b>${brl(f.dist)}</b><span class="mut" style="font-size:14px">após ${S.fin.reserva}% de caixa (${brl(f.res)})</span></div></div>
  <div class="g2" style="margin-bottom:18px"><div class="card"><h2>Quanto vai para cada um</h2><div class="split">${S.fin.socias.map((s, i) => `<div class="sr"><b>${esc(s.nome)}</b><span class="row" style="flex-wrap:nowrap"><input class="inp" type="number" min="0" max="100" data-sp="${i}" value="${s.pct}" style="width:76px" aria-label="Percentual de ${esc(s.nome)}"><span class="mut">%</span></span><b style="white-space:nowrap;color:var(--head)">${brl((f.dist * (+s.pct || 0)) / 100)}</b></div>`).join('')}
    <div class="sr"><span class="mut" style="font-weight:600">Caixa da agência</span><span class="row" style="flex-wrap:nowrap"><input class="inp" type="number" min="0" max="100" data-c="reserva" value="${S.fin.reserva}" style="width:76px" aria-label="Percentual de caixa"><span class="mut">%</span></span><b style="white-space:nowrap">${brl(f.res)}</b></div></div>${tp !== 100 ? `<p class="down">Os percentuais somam ${tp}%. Ajuste para 100%.</p>` : ''}</div>
    <div class="card"><h2>Entradas nos últimos meses</h2>${last.map((x) => `<div class="mbar"><span>${MES3[D(x.m + '-01').getMonth()]}</span><span class="bar"><i style="width:${(x.R / mx) * 100}%"></i></span><span class="v">${brl(x.R)}</span></div>`).join('')}</div></div>
  <div class="g2"><div class="card"><h2>Por cliente</h2>${[...f.rec, ...f.pen].length ? `<table class="mtable"><thead><tr><th>Cliente</th><th>Situação</th><th class="n">Valor</th></tr></thead><tbody>${[...f.rec, ...f.pen].map((p) => `<tr><td data-l="Cliente" style="font-weight:600">${esc(cn(p.cid))}</td><td data-l="Situação">${p.pago ? `<span class="pill s-ok">Recebido ${dm(p.pagoEm)}</span>${p.por ? '<br>' + byl(p.por) : ''}` : '<span class="pill s-wait">Aguardando</span>'}</td><td data-l="Valor" class="n">${brl(p.valor)}</td></tr>`).join('')}</tbody></table>` : '<p class="hint">Nenhuma mensalidade neste mês.</p>'}</div>
  <div class="card"><h2>Custos do mês</h2>${S.fin.costs.filter((c) => c.mes === m).map((c) => `<div class="ck"><span>${esc(c.desc)}<br>${byl(c.por)}</span><b style="margin-left:auto;white-space:nowrap">${brl(c.valor)}</b><button class="btn sm" data-a="costdel" data-id="${c.id}" aria-label="Remover custo">×</button></div>`).join('') || '<p class="hint">Nenhum custo lançado.</p>'}
    <form class="row" data-f="cost" style="margin-top:12px"><input class="inp" name="desc" placeholder="Descrição" required style="flex:2" aria-label="Descrição do custo"><input class="inp" name="valor" type="number" step="0.01" placeholder="R$" required style="flex:1;min-width:90px" aria-label="Valor"><button class="btn">Lançar</button></form></div></div>`;
};

V.historico = () => {
  const f = UI.sub.lg; const L = S.log.filter((l) => f === 'Todos' || l.quem === f);
  return head('Quem fez o quê', 'Tudo o que a equipe cria ou altera no portal fica registrado aqui com o nome de quem fez (últimas 300 ações).', `<div class="pills">${['Todos', ...TEAM].map((n) => `<button class="${f === n ? 'on' : ''}" data-a="lgf" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>`) +
  `<div class="card">${L.length ? L.map((l) => `<div class="log"><span class="mut" style="font-weight:600">${dm(l.q.slice(0, 10))} ${l.q.slice(11)}</span><b>${esc(l.quem)}</b><span>${esc(l.txt)}</span></div>`).join('') : '<div class="empty">Nenhuma ação registrada.</div>'}</div>`;
};

// ---------------------------------------------------------------------
// Janelas
// ---------------------------------------------------------------------
const arrOf = (src) => (src === 'clean' ? S.cposts : S.posts);
function openPost(id, src) {
  const p = arrOf(src).find((x) => x.id === id);
  if (!adm()) {
    if (!p) return; const r = S.reels.find((x) => x.post === p.id);
    modal(`<div class="row">${tpp(p.tipo)}${stp(p.status)}<span class="pill">${DIAS[D(p.d).getDay()]}, ${dm(p.d)}</span></div><h2>${esc(p.tema)}</h2>${byl(p.por)}<div><span class="lbl">${p.tipo === 'Carrossel' ? 'Copy dos slides' : p.tipo === 'Reels' ? 'Roteiro' : 'Conteúdo'}</span><pre>${esc(p.copy)}</pre></div>${p.legenda ? `<div><span class="lbl">Legenda</span><pre>${esc(p.legenda)}</pre></div>` : ''}<div class="row">${p.legenda ? `<button class="btn" data-a="copy" data-v="${esc(p.legenda)}">Copiar legenda</button>` : ''}${r ? `<button class="btn" data-a="gorot" data-id="${r.id}">Ver versões do roteiro</button>` : ''}<button class="btn pri" data-a="mclose">Fechar</button></div>`);
    return;
  }
  const x = p || { id: '', d: iso(HOJE), tipo: 'Carrossel', tema: '', status: 'producao', copy: '', legenda: '' };
  modal(`<h2>${p ? 'Editar conteúdo' : 'Novo conteúdo'}${src === 'clean' ? ' da Clean' : ' de ' + esc(cli().nome)}</h2>${p ? byl(p.por) : ''}<form class="form" data-f="post"><input type="hidden" name="id" value="${x.id}"><input type="hidden" name="src" value="${src}"><div class="f2"><div class="field"><label for="p-d">Data</label><input id="p-d" type="date" name="d" class="inp" value="${x.d}" required></div><div class="field"><label for="p-t">Formato</label><select id="p-t" name="tipo" class="inp">${Object.keys(TIPO).map((t) => `<option${t === x.tipo ? ' selected' : ''}>${t}</option>`).join('')}</select></div></div>
  <div class="field"><label for="p-m">Tema</label><input id="p-m" name="tema" class="inp" value="${esc(x.tema)}" required></div><div class="field"><label for="p-s">Situação</label><select id="p-s" name="status" class="inp">${Object.entries(ST).map(([k, v]) => `<option value="${k}"${k === x.status ? ' selected' : ''}>${v[0]}</option>`).join('')}</select></div>
  <div class="field"><label for="p-c">Copy do carrossel ou roteiro do Reels</label><textarea id="p-c" name="copy" class="inp" style="min-height:140px">${esc(x.copy)}</textarea></div><div class="field"><label for="p-l">Legenda</label><textarea id="p-l" name="legenda" class="inp">${esc(x.legenda)}</textarea></div>
  ${src !== 'clean' ? '<p class="hint" style="margin:0">Nos Reels, o roteiro vira a versão 1 em "Roteiros de Reels", onde o cliente pode sugerir ajustes.</p>' : ''}
  <div class="row"><button class="btn pri">Salvar</button><button class="btn" type="button" data-a="mclose">Cancelar</button>${p ? `<button class="btn" type="button" data-a="postdel" data-src="${src}" data-id="${p.id}" style="margin-left:auto">Excluir</button>` : ''}</div></form>`);
}

async function pdf() {
  const q = QD(), { it, dq, dt, sub, dsc, tot } = qCalc();
  if (!q.nome.trim()) { toast('Preencha o nome do solicitante'); return; } if (!it.length) { toast('Escolha pelo menos um serviço'); return; }
  const J = window.jspdf && window.jspdf.jsPDF; if (!J) { toast('O gerador de PDF não carregou. Use Copiar texto.'); return; }
  const val = somaDias(HOJE, +q.val || 15); const nq = qNum();
  const d = new J({ unit: 'mm', format: 'a4' }); const BR = [138, 80, 51], INK = [43, 26, 18], MU = [92, 75, 64], BL = [143, 167, 196]; let y;
  const np = (need) => { if (y + need > 275) { d.addPage(); y = 20; } };
  try { const img = await fetch('icons/logo.jpg').then((r) => r.blob()).then((b) => new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(b); })); d.addImage(img, 'JPEG', 16, 10, 50, 18.7); } catch (e) { d.setFont('helvetica', 'bold'); d.setFontSize(18); d.setTextColor(...BL); d.text('Clean Marketing Digital', 16, 20); }
  d.setFillColor(...BL); d.rect(0, 34, 210, 3, 'F');
  d.setFont('helvetica', 'bold'); d.setFontSize(11); d.setTextColor(...BR); d.text('Orçamento nº ' + nq, 194, 17, { align: 'right' }); d.setFont('helvetica', 'normal'); d.setFontSize(9); d.setTextColor(...MU); d.text(`Emitido em ${dmy(iso(HOJE))}  ·  válido até ${dmy(iso(val))}`, 194, 23, { align: 'right' }); d.text('Feito por ' + S.user, 194, 28, { align: 'right' });
  y = 48; d.setFontSize(9); d.setTextColor(...MU); d.text('PARA', 16, y); d.setTextColor(...INK); d.setFontSize(12); d.setFont('helvetica', 'bold'); d.text(q.nome, 16, y + 6); d.setFont('helvetica', 'normal'); d.setFontSize(10); [q.empresa, q.contato].filter(Boolean).forEach((t, i) => d.text(t, 16, y + 12 + i * 5)); y += 26;
  const sec = (t, body, bul) => { if (!String(body || '').trim()) return; np(20); d.setFont('helvetica', 'bold'); d.setFontSize(12); d.setTextColor(...BR); d.text(t, 16, y); y += 6; d.setFont('helvetica', 'normal'); d.setFontSize(10.5); d.setTextColor(...INK); body.split(/\n+/).filter((s) => s.trim()).forEach((par) => { const l = d.splitTextToSize((bul ? '•  ' : '') + par.trim(), 178); np(l.length * 5 + 2); d.text(l, 16, y); y += l.length * 5 + 2; }); y += 4; };
  sec('Por que este escopo faz sentido', q.porque); sec('O que vamos alcançar', q.alcance, 1);
  np(20); d.setFontSize(9); d.setTextColor(...MU); d.text('SERVIÇO', 16, y); d.text('QTD', 128, y, { align: 'right' }); d.text('VALOR', 160, y, { align: 'right' }); d.text('TOTAL', 194, y, { align: 'right' }); d.setDrawColor(213, 223, 235); d.line(16, y + 3, 194, y + 3); y += 10;
  const row = (n, ds, qt, u, t, hl) => { const l = d.splitTextToSize(ds || '', 100); np(10 + l.length * 4); if (hl) { d.setFillColor(246, 234, 215); d.rect(14, y - 5, 182, 9 + l.length * 4, 'F'); } d.setTextColor(...INK); d.setFont('helvetica', 'bold'); d.setFontSize(11); d.text(n, 16, y); d.setFont('helvetica', 'normal'); d.text(qt, 128, y, { align: 'right' }); d.text(u, 160, y, { align: 'right' }); d.text(t, 194, y, { align: 'right' }); d.setFontSize(9); d.setTextColor(...MU); d.text(l, 16, y + 5); y += 8 + l.length * 4; d.line(16, y - 2, 194, y - 2); y += 4; };
  it.forEach((i) => row(i.nome, i.desc, `${i.q} ${i.un}`, brl(i.preco), brl(i.t)));
  if (dq) row('Deslocamento para captação', `Taxa cobrada por captação presencial${q.dloc ? ' até ' + q.dloc : ''}. Não inclui serviços.`, dq + 'x', brl(q.dval), brl(dt), 1);
  np(30); y += 4; d.setFontSize(10); d.setTextColor(...MU); d.text('Subtotal  ' + brl(sub), 194, y, { align: 'right' }); if (dsc) { y += 6; d.text(`Desconto (${q.desc}%)  -${brl(dsc)}`, 194, y, { align: 'right' }); } y += 11; d.setFont('helvetica', 'bold'); d.setFontSize(18); d.setTextColor(...BR); d.text(brl(tot), 194, y, { align: 'right' });
  if (q.obs) { y += 14; np(14); d.setFont('helvetica', 'normal'); d.setFontSize(10); d.setTextColor(...MU); d.text(d.splitTextToSize(q.obs, 178), 16, y); }
  const pages = d.getNumberOfPages(); for (let i = 1; i <= pages; i++) { d.setPage(i); d.setFontSize(9); d.setTextColor(...MU); d.text(['Clean Marketing Digital', S.clean.email, S.clean.tel].filter(Boolean).join('  ·  '), 105, 288, { align: 'center' }); }
  const fnome = `Orcamento ${nq} ${q.nome}.pdf`.replace(/[^\p{L}\p{N} ._-]/gu, '');
  if (!(await baixarBlob(d.output('arraybuffer'), fnome, 'application/pdf'))) return;
  S.quotes.push({ id: uid(), num: nq, nome: q.nome, empresa: q.empresa, total: tot, em: iso(HOJE), por: S.user }); log(`Criou o orçamento ${nq} para ${q.nome}`); save(); render(); toast('PDF baixado');
}

// ---------------------------------------------------------------------
// Ações
// ---------------------------------------------------------------------
const curWeek = () => semanasCli().find((w) => w.id === UI.sub.wk) || semanasCli().at(-1);
const A = {
  tab: (t) => { UI.tab = t.dataset.t; $('#np').hidden = true; modal(''); syncUI(); render(); window.scrollTo(0, 0); },
  sub: (t) => { UI.sub[t.dataset.k] = t.dataset.v; UI.sub.edit = false; if (t.dataset.k === 'cen') UI.tab = 'central'; modal(''); syncUI(); render(); },
  gofb: () => { UI.tab = 'central'; UI.sub.cen = 'fb'; render(); window.scrollTo(0, 0); },
  instalar: async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; render(); },
  push: () => ativarPush(),
  bell: () => { const p = $('#np'); if (!p.hidden) { p.hidden = true; return; } const n = notifs(); p.innerHTML = `<h3>Lembretes</h3>${n.length ? n.map((x) => `<button class="ni ${x.al ? 'alert' : ''}" data-a="ngo" data-t="${x.t}" data-c="${x.cid || ''}" data-fb="${x.fb ? 1 : ''}"><b>${esc(x.b)}</b><span class="mut">${esc(x.s)}</span></button>`).join('') : '<p class="hint" style="padding:0 10px">Nenhum lembrete agora.</p>'}`; p.hidden = false; },
  ngo: (t) => { if (t.dataset.c) UI.cid = t.dataset.c; if (t.dataset.fb) UI.sub.cen = 'fb'; else if (t.dataset.t === 'central') UI.sub.cen = 'pag'; A.tab(t); },
  logout: () => {},
  mes: (t) => { const d = D(UI.mes + '-01'); d.setMonth(d.getMonth() + +t.dataset.d); UI.mes = iso(d).slice(0, 7); render(); },
  post: (t) => openPost(t.dataset.id, t.dataset.src || 'cli'),
  postdel: (t) => { const src = t.dataset.src; const a = arrOf(src); const p = a.find((x) => x.id === t.dataset.id); if (src === 'clean') S.cposts = a.filter((x) => x.id !== p.id); else { S.posts = a.filter((x) => x.id !== p.id); S.reels = S.reels.filter((r) => r.post !== p.id); } log(`Excluiu o conteúdo "${p.tema}"${src === 'clean' ? ' do calendário da Clean' : ' de ' + cli().nome}`); modal(''); save(); render(); toast('Conteúdo excluído'); },
  mclose: () => modal(''),
  ovx: (t, e) => { if (e.target === t) modal(''); },
  gorot: (t) => { UI.tab = 'calendario'; UI.sub.cal = 'rot'; UI.sub.rid = t.dataset.id; UI.sub.ver = null; modal(''); render(); },
  rsel: (t) => { UI.sub.rid = t.dataset.id; UI.sub.ver = null; UI.sub.edit = false; render(); },
  rver: (t) => { UI.sub.ver = +t.dataset.i; render(); },
  redit: (t) => { UI.sub.edit = t.dataset.v === '1'; render(); },
  wk: (t) => { UI.sub.wk = t.dataset.id; render(); },
  wpadd: () => { const w = curWeek(); w.cont = w.cont || []; w.cont.push({ id: uid(), t: 'Novo post', tipo: 'Carrossel', alc: 0, salv: 0, comp: 0, clq: 0, f: '', why: '' }); save(); render(); },
  wpdel: (t) => { const w = curWeek(); w.cont.splice(+t.dataset.i, 1); save(); render(); },
  wpcal: () => { const w = curWeek(); w.cont = w.cont || []; const ex = new Set(w.cont.map((c) => c.t)); const ini = w.ini || iso(segunda(somaDias(HOJE, -7))); const fim = iso(somaDias(D(ini), 6)); const add = meus(S.posts).filter((p) => p.d >= ini && p.d <= fim && !ex.has(p.tema)); add.forEach((p) => w.cont.push({ id: uid(), t: p.tema, tipo: p.tipo, alc: 0, salv: 0, comp: 0, clq: 0, f: '', why: '' })); save(); render(); toast(add.length ? `${add.length} posts adicionados. Preencha os números.` : 'Nenhum post novo do calendário nesta semana'); },
  analisar: (t) => analisar(t.dataset.id),
  wkpub: (t) => { const w = S.weeks.find((x) => x.id === t.dataset.id); w.pub = !w.pub; if (w.pub) w.por = S.user; log(`${w.pub ? 'Publicou' : 'Voltou para rascunho'} as métricas de ${w.label} (${cli().nome})`); save(); render(); toast(w.pub ? 'Semana marcada como pronta.' : 'Voltou para rascunho'); },
  wknew: () => { const W = semanasCli(); const last = W.at(-1); const ini = segunda(somaDias(HOJE, -7)); const w = { id: uid(), cid: cli().id, ini: iso(ini), label: rotuloSemana(ini), seg: last ? last.seg : 0, alc: 0, vis: 0, clq: 0, pub: false, por: S.user, leitura: '', cont: [] }; S.weeks.push(w); UI.sub.wk = w.id; log(`Criou a semana de métricas ${w.label} (${cli().nome})`); save(); render(); },
  wkdel: (t) => { const w = S.weeks.find((x) => x.id === t.dataset.id); modal(`<h2>Excluir a semana ${esc(w.label)}?</h2><p style="margin:0">As métricas e a análise desta semana serão apagadas.</p><div class="row"><button class="btn pri" data-a="wkdelok" data-id="${w.id}">Excluir</button><button class="btn" data-a="mclose">Cancelar</button></div>`); },
  wkdelok: (t) => { const w = S.weeks.find((x) => x.id === t.dataset.id); S.weeks = S.weeks.filter((x) => x.id !== w.id); UI.sub.wk = null; log(`Excluiu a semana de métricas ${w.label} (${cli().nome})`); modal(''); save(); render(); },
  idf: (t) => { UI.sub.idf = t.dataset.v; render(); },
  ideadel: (t) => { const i = S.ideas.find((x) => x.id === t.dataset.id); S.ideas = S.ideas.filter((x) => x.id !== t.dataset.id); log(`Removeu a ideia "${i.titulo}"`); save(); render(); },
  dec: (t) => { const a = S.appr[cli().id], i = a.items.find((x) => x.pid === t.dataset.id); i.dec = i.dec === t.dataset.v ? null : t.dataset.v; if (i.dec !== 'ajuste') i.nota = ''; save(); render(); const ta = document.querySelector(`[data-nota="${t.dataset.id}"]`); ta && ta.focus(); },
  copyappr: async () => {
    const c = cli(), a = S.appr[c.id]; const items = (a?.items || []).map((i) => S.posts.find((p) => p.id === i.pid)).filter(Boolean);
    const txt = `Olá, ${c.nome}! Seguem os conteúdos da semana de ${a.semana} para aprovação${a.prazo ? ` até ${DIAS[D(a.prazo).getDay()]}, ${dm(a.prazo)}` : ''}:\n\n${items.map((p, i) => `${i + 1}. ${p.tipo} · ${DIAS[D(p.d).getDay()]}, ${dm(p.d)}\n${p.tema}\n${p.copy || ''}${p.legenda ? `\nLegenda: ${p.legenda}` : ''}`).join('\n\n')}\n\nResponda com APROVADO ou com o ajuste de cada número. Obrigada!`;
    try { await navigator.clipboard.writeText(txt); toast('Mensagem copiada. É só colar no WhatsApp.'); } catch (e) { toast('Não foi possível copiar'); }
  },
  aprsend: async (t) => {
    { const a0 = S.appr[cli().id];
    const linhasA = a0.items.map((i, k) => { const p = S.posts.find((x) => x.id === i.pid); return `${k + 1}. ${p ? p.tema : ''}: ${i.dec === 'ok' ? 'APROVADO' : 'AJUSTE: ' + (i.nota || '')}`; });
    enviarWA('Enviar respostas da aprovação', `Olá, Clean! Respostas da aprovação da semana de ${a0.semana} (${cli().nome}):\n\n${linhasA.join('\n')}`);
    return; }
    t.disabled = true; const cid = cli().id; const a = S.appr[cid]; a.sent = iso(HOJE);
    a.items.forEach((i) => { const p = S.posts.find((x) => x.id === i.pid); if (p) p.status = i.dec === 'ok' ? 'aprovado' : 'ajuste'; });
    log(`Registrou as respostas de aprovação de ${cli().nome}`); save(); render(); toast('Respostas registradas');
  },
  copycob: async (t) => {
    const p = S.pays.find((x) => x.id === t.dataset.id), c = S.clients.find((x) => x.id === p.cid);
    const txt = `Olá, ${c.nome}! Passando para lembrar que a mensalidade de ${mesNome(p.mes)} (${brl(p.valor)}) vence em ${dmy(p.venc)}.${S.pix.chave ? `\n\nPix (${S.pix.tipo}): ${S.pix.chave}\nFavorecido: ${S.pix.fav}` : ''}\n\nDepois é só mandar o comprovante aqui. Obrigada!`;
    try { await navigator.clipboard.writeText(txt); toast('Lembrete copiado. É só colar no WhatsApp.'); } catch (e) { toast('Não foi possível copiar'); }
  },
  copymet: async () => {
    const W = visW(), i = W.findIndex((w) => w.id === UI.sub.wk), w = W[i] || W.at(-1), pw = W[i - 1]; if (!w) return;
    const best = (w.cont || []).find((x) => x.f === 'best'), worst = (w.cont || []).find((x) => x.f === 'worst');
    const txt = `Métricas da semana ${w.label} · ${cli().nome}\n\nSeguidores: ${num(w.seg)}${pw ? ` (${w.seg - pw.seg >= 0 ? '+' : ''}${num(w.seg - pw.seg)})` : ''}\nAlcance: ${num(w.alc)}${pw && pw.alc ? ` (${w.alc >= pw.alc ? '+' : ''}${pct(((w.alc - pw.alc) / pw.alc) * 100)})` : ''}\nCliques no link: ${num(w.clq)} · taxa de clique ${pct(ctr(w))}\n\n${w.leitura || ''}${best ? `\n\nMelhor da semana: ${best.t}\n${best.why || ''}` : ''}${worst ? `\n\nAbaixo do esperado: ${worst.t}\n${worst.why || ''}` : ''}`;
    try { await navigator.clipboard.writeText(txt); toast('Relatório copiado. É só colar no WhatsApp.'); } catch (e) { toast('Não foi possível copiar'); }
  },
  aprcancel: () => { const c = cli(); const a = S.appr[c.id]; (a.items || []).forEach((i) => { const p = S.posts.find((x) => x.id === i.pid); if (p && p.status === 'aguardando') p.status = 'producao'; }); S.appr[c.id] = { semana: '', prazo: '', items: [], sent: null }; log(`Cancelou a rodada de aprovação de ${c.nome}`); save(); render(); },
  baixa: (t) => { const p = S.pays.find((x) => x.id === t.dataset.id); modal(`<h2>Dar baixa no pagamento</h2><p class="mut" style="margin:0;font-weight:600">${esc(S.clients.find((c) => c.id === p.cid)?.nome)} · ${mesNome(p.mes)} · ${brl(p.valor)}</p><form class="form" data-f="baixa"><input type="hidden" name="id" value="${p.id}"><div class="field"><label for="bx-d">Data do pagamento</label><input id="bx-d" type="date" name="d" class="inp" value="${iso(HOJE)}" required></div><div class="field"><label for="bx-f">Recibo ou comprovante (opcional)</label><input id="bx-f" type="file" name="f" class="inp" accept="image/*,.pdf"></div><p class="by">A baixa fica registrada no nome de <b>${esc(S.user)}</b>.</p><div class="row"><button class="btn pri">Confirmar baixa</button><button class="btn" type="button" data-a="mclose">Cancelar</button></div></form>`); },
  estorno: (t) => { const p = S.pays.find((x) => x.id === t.dataset.id); p.pago = false; p.pagoEm = ''; p.recibo = ''; p.por = ''; log(`Desfez a baixa de ${mesNome(p.mes)} de ${S.clients.find((c) => c.id === p.cid)?.nome}`); save(); render(); },
  fup: (t) => {
    const k = t.dataset.k, id = t.dataset.id;
    if (k === 'con') pickFile('.pdf,application/pdf', `${id}/contrato`, (m) => { m.em = iso(HOJE); m.por = S.user; S.contratos[id] = m; log(`Enviou o contrato assinado de ${S.clients.find((c) => c.id === id)?.nome}`); save(); render(); toast('Contrato enviado'); });
    else { const p = S.pays.find((x) => x.id === id); pickFile('.pdf,application/pdf,image/*', `${p.cid}/boleto`, (m) => { m.em = iso(HOJE); m.por = S.user; p.boleto = m; log(`Anexou boleto de ${mesNome(p.mes)} para ${S.clients.find((c) => c.id === p.cid)?.nome}`); save(); render(); toast('Boleto anexado'); }); }
  },
  fdl: (t) => { const k = t.dataset.k, id = t.dataset.id; abrirArquivo(k === 'con' ? S.contratos[id] : k === 'rec' ? S.pays.find((x) => x.id === id)?.recibo : S.pays.find((x) => x.id === id)?.boleto); },
  fbn: (t) => { UI.sub.fbn = +t.dataset.v; document.querySelectorAll('.stars button').forEach((b) => b.classList.toggle('on', +b.dataset.v === UI.sub.fbn)); },
  agt: (t) => { UI.sub.ag = t.dataset.v; render(); },
  book: (t) => { const dd = t.dataset.d, h = t.dataset.h; modal(adm() ? `<h2>${DIAS[D(dd).getDay()]}, ${dmy(dd)} às ${h}</h2><p style="margin:0">${esc(UI.sub.ag)} · horário livre</p><div class="field"><label for="bk-c">Agendar para</label><select id="bk-c" class="inp">${S.clients.map((c) => `<option value="${c.id}"${c.id === UI.cid ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></div><div class="row"><button class="btn pri" data-a="bookok" data-d="${dd}" data-h="${h}">Agendar</button><button class="btn" data-a="block" data-d="${dd}" data-h="${h}">Bloquear este horário</button><button class="btn" data-a="mclose">Voltar</button></div>`
    : `<h2>Pedir ${esc(UI.sub.ag.toLowerCase())}</h2><p style="margin:0">${DIAS[D(dd).getDay()]}, ${dmy(dd)} às ${h}. A Clean confirma pelo WhatsApp.</p><div class="row"><button class="btn pri" data-a="bookok" data-d="${dd}" data-h="${h}">Pedir pelo WhatsApp</button><button class="btn" data-a="mclose">Voltar</button></div>`); },
  bookok: async (t) => { enviarWA('Pedir horário', `Olá, Clean! Quero agendar ${UI.sub.ag.toLowerCase()} em ${DIAS[D(t.dataset.d).getDay()]}, ${dmy(t.dataset.d)} às ${t.dataset.h} (${cli().nome}). Pode confirmar?`); return;
    t.disabled = true; const sel = $('#bk-c'); const cid = sel ? sel.value : cli().id;
    const b = { id: uid(), cid, tipo: UI.sub.ag, data: t.dataset.d, hora: t.dataset.h, por: me() };
    if (S.bookings.some((x) => x.data === b.data && x.hora === b.hora)) { toast('Este horário acabou de ser reservado.'); modal(''); return; }
    S.bookings.push(b);
    if (b.tipo === 'Reunião' && S.role === 'admin') { const o = S.onb[cid] || [0, 0, 0, 0, 0]; o[3] = 1; S.onb[cid] = o; }
    log(`Agendou ${b.tipo.toLowerCase()} para ${S.clients.find((c) => c.id === cid)?.nome} em ${dm(b.data)} às ${b.hora}`); modal(''); save(); render();
    toast('Agendado. Lembre de colocar no Google Agenda.');
  },
  block: (t) => { S.blocks.push({ id: uid(), data: t.dataset.d, hora: t.dataset.h, orig: 'Bloqueio manual · ' + S.user }); log(`Bloqueou ${dm(t.dataset.d)} às ${t.dataset.h} na agenda`); modal(''); save(); render(); },
  unblock: (t) => { const b = S.blocks.find((x) => x.id === t.dataset.id); S.blocks = S.blocks.filter((x) => x.id !== b.id); log(`Liberou ${dm(b.data)} às ${b.hora} na agenda`); save(); render(); toast('Horário liberado'); },
  remanejar: (t) => { const b = S.bookings.find((x) => x.id === t.dataset.id); modal(`<h2>Remanejar agendamento</h2><p style="margin:0">${esc(S.clients.find((c) => c.id === b.cid)?.nome)} · hoje marcado para ${DIAS[D(b.data).getDay()]}, ${dm(b.data)} às ${b.hora}</p><form class="form" data-f="reman"><input type="hidden" name="id" value="${b.id}"><div class="f2"><div class="field"><label for="rm-d">Nova data</label><input id="rm-d" type="date" name="data" class="inp" value="${b.data}" required></div><div class="field"><label for="rm-h">Novo horário</label><input id="rm-h" type="time" name="hora" class="inp" value="${b.hora}" required></div><div class="field"><label for="rm-t">Tipo</label><select id="rm-t" name="tipo" class="inp">${['Reunião', 'Captação de Reels'].map((x) => `<option${x === b.tipo ? ' selected' : ''}>${x}</option>`).join('')}</select></div><div class="field"><label for="rm-c">Cliente</label><select id="rm-c" name="cid" class="inp">${S.clients.map((c) => `<option value="${c.id}"${c.id === b.cid ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></div></div><p class="hint" style="margin:0">Avise o cliente pelo WhatsApp e atualize o Google Agenda.</p><div class="row"><button class="btn pri">Salvar mudança</button><button class="btn" type="button" data-a="mclose">Cancelar</button></div></form>`); },
  unbook: (t) => { const b = S.bookings.find((x) => x.id === t.dataset.id); modal(`<h2>Cancelar ${esc(b.tipo.toLowerCase())}?</h2><p style="margin:0">${DIAS[D(b.data).getDay()]}, ${dm(b.data)} às ${b.hora}${adm() ? ' · ' + esc(S.clients.find((c) => c.id === b.cid)?.nome) : ''}</p><div class="row"><button class="btn pri" data-a="unbookok" data-id="${b.id}">Pedir cancelamento</button><button class="btn" data-a="mclose">Voltar</button></div>`); },
  unbookok: async (t) => { const b0 = S.bookings.find((x) => x.id === t.dataset.id); enviarWA('Pedir cancelamento', `Olá, Clean! Preciso cancelar ${b0.tipo.toLowerCase()} de ${DIAS[D(b0.data).getDay()]}, ${dmy(b0.data)} às ${b0.hora} (${cli().nome}).`); return; const b = S.bookings.find((x) => x.id === t.dataset.id); S.bookings = S.bookings.filter((x) => x.id !== b.id); log(`Cancelou ${b.tipo.toLowerCase()} de ${S.clients.find((c) => c.id === b.cid)?.nome} em ${dm(b.data)}`); modal(''); save(); render(); toast('Agendamento cancelado'); },
  copy: async (t) => { try { await navigator.clipboard.writeText(t.dataset.v); toast('Copiado'); } catch (e) { toast('Não foi possível copiar'); } },
  onb: (t) => { const cid = cli().id; const o = [...(S.onb[cid] || [0, 0, 0, 0, 0])]; o[+t.dataset.i] = o[+t.dataset.i] ? 0 : 1; S.onb[cid] = o; log(`${o[+t.dataset.i] ? 'Marcou' : 'Desmarcou'} "${ONB[+t.dataset.i]}" no onboarding de ${cli().nome}`); save(); render(); },
  asview: (t) => { UI.cid = t.dataset.id; S.preview = true; UI.tab = 'inicio'; render(); },
  unpreview: () => { S.preview = false; UI.tab = 'clientes'; render(); },
  newkey: (t) => { const c = S.clients.find((x) => x.id === t.dataset.id); modal(`<h2>${c.key ? 'Gerar nova chave' : 'Gerar chave'} para ${esc(c.nome)}?</h2><p style="margin:0">${c.key ? 'A chave atual para de funcionar na hora e o cliente precisa entrar de novo com a nova.' : 'O cliente usa esta chave para entrar no portal.'}</p><div class="row"><button class="btn pri" data-a="newkeyok" data-id="${c.id}">Gerar</button><button class="btn" data-a="mclose">Voltar</button></div>`); },
  newkeyok: async (t) => { t.disabled = true; const c = S.clients.find((x) => x.id === t.dataset.id); try { await flush(); const r = await fn('acesso', { acao: c.key ? 'nova_chave' : 'criar_cliente', client_id: c.id }); c.key = r.chave; adotar(c.id); log(`Gerou chave de acesso para ${c.nome}`); save(); render(); mostrarChave(c.nome, r.chave); } catch (e) { toast(e.message); modal(''); } },
  teamkey: (t) => modal(`<h2>Gerar nova chave para ${esc(t.dataset.v)}?</h2><p style="margin:0">A chave atual para de funcionar. Anote a nova antes de fechar esta janela.</p><div class="row"><button class="btn pri" data-a="teamkeyok" data-v="${esc(t.dataset.v)}">Gerar</button><button class="btn" data-a="mclose">Voltar</button></div>`),
  teamkeyok: async (t) => { t.disabled = true; try { const r = await fn('acesso', { acao: 'nova_chave_equipe', nome: t.dataset.v }); log(`Gerou nova chave de acesso para ${t.dataset.v}`); save(); mostrarChave(t.dataset.v, r.chave); } catch (e) { toast(e.message); modal(''); } },
  cliedit: (t) => { const c = S.clients.find((x) => x.id === t.dataset.id); modal(`<h2>Editar ${esc(c.nome)}</h2><form class="form" data-f="cliedit"><input type="hidden" name="id" value="${c.id}"><div class="f2"><div class="field"><label for="ce-n">Nome</label><input id="ce-n" name="nome" class="inp" value="${esc(c.nome)}" required></div><div class="field"><label for="ce-i">Nicho</label><input id="ce-i" name="nicho" class="inp" value="${esc(c.nicho || '')}"></div><div class="field"><label for="ce-e">E-mail</label><input id="ce-e" name="email" class="inp" value="${esc(c.email || '')}"></div><div class="field"><label for="ce-t">Telefone</label><input id="ce-t" name="tel" class="inp" value="${esc(c.tel || '')}"></div><div class="field"><label for="ce-v">Dia de vencimento</label><input id="ce-v" name="venc" type="number" min="1" max="28" class="inp" value="${c.venc}"></div><div class="field"><label for="ce-m">Mensalidade (R$)</label><input id="ce-m" name="valor" type="number" step="0.01" class="inp" value="${c.valor}"></div><div class="field"><label for="ce-s">Serviços contratados</label><input id="ce-s" name="servicos" class="inp" value="${esc(c.servicos || '')}"></div><div class="field"><label for="ce-a">Situação</label><select id="ce-a" name="ativo" class="inp"><option value="1"${c.ativo !== false ? ' selected' : ''}>Ativo</option><option value="0"${c.ativo === false ? ' selected' : ''}>Pausado (sem lembretes e sem mensalidade)</option></select></div></div><div class="field"><label for="ce-l">Local de atendimento</label><input id="ce-l" name="local" class="inp" value="${esc(c.local || '')}"></div><p class="hint" style="margin:0">Mudanças na mensalidade e no vencimento valem a partir da próxima mensalidade gerada.</p><div class="row"><button class="btn pri">Salvar</button><button class="btn" type="button" data-a="mclose">Cancelar</button><button class="btn" type="button" data-a="clidel" data-id="${c.id}" style="margin-left:auto">Excluir cliente</button></div></form>`); },
  clidel: (t) => { const c = S.clients.find((x) => x.id === t.dataset.id); modal(`<h2>Excluir ${esc(c.nome)}?</h2><p style="margin:0">Isso apaga o acesso do cliente e todos os dados dele no portal (calendário, métricas, pagamentos, feedbacks). Não dá para desfazer. Se ele só vai dar uma pausa, prefira marcar como "Pausado".</p><div class="field"><label for="del-c">Para confirmar, digite o nome do cliente</label><input id="del-c" class="inp" autocomplete="off"></div><div class="row"><button class="btn adj on" data-a="clidelok" data-id="${c.id}">Excluir para sempre</button><button class="btn" data-a="mclose">Voltar</button></div>`); },
  clidelok: (t) => {
    const c = S.clients.find((x) => x.id === t.dataset.id); if (($('#del-c')?.value || '').trim() !== c.nome) { toast('Digite o nome exatamente igual para confirmar.'); return; }
    for (const arr of ['pays', 'posts', 'reels', 'weeks', 'ideas', 'fb', 'bookings']) S[arr] = S[arr].filter((x) => x.cid !== c.id);
    S.demands = S.demands.filter((x) => x.cid !== c.id);
    for (const m of ['onb', 'brief', 'appr', 'contratos', 'lido', 'lab']) delete S[m][c.id];
    S.clients = S.clients.filter((x) => x.id !== c.id); UI.cid = S.clients[0]?.id || null;
    log(`Excluiu o cliente ${c.nome}`); modal(''); save(); render(); toast('Cliente excluído');
  },
  mv: (t) => { const d = S.demands.find((x) => x.id === t.dataset.id); d.col = Math.min(3, Math.max(0, d.col + +t.dataset.d)); if (d.col === 3) d.feitoEm = iso(HOJE); log(`Moveu "${d.t}" para ${COLS[d.col]}`); save(); render(); },
  dmdel: (t) => { S.demands = S.demands.filter((x) => x.id !== t.dataset.id); save(); render(); },
  qpdf: () => pdf(),
  qai: () => qAI(),
  qlimpar: () => { UI.qd = qdPadrao(); syncUI(); render(); },
  pdel: (t) => { const p = S.prices.find((x) => x.id === t.dataset.id); modal(`<h2>Remover "${esc(p.nome)}" da tabela?</h2><div class="row"><button class="btn pri" data-a="pdelok" data-id="${p.id}">Remover</button><button class="btn" data-a="mclose">Voltar</button></div>`); },
  pdelok: (t) => { const p = S.prices.find((x) => x.id === t.dataset.id); S.prices = S.prices.filter((x) => x.id !== p.id); delete UI.qd.itens[p.id]; log(`Removeu o serviço "${p.nome}" da tabela`); modal(''); save(); render(); },
  qcopy: async () => { const q = QD(), { it, dq, dt, sub, dsc, tot } = qCalc(); const txt = `Orçamento Clean Marketing Digital nº ${qNum()}\nPara: ${q.nome}${q.empresa ? ' (' + q.empresa + ')' : ''}\n\n${q.porque ? 'Por que este escopo faz sentido\n' + q.porque + '\n\n' : ''}${q.alcance ? 'O que vamos alcançar\n' + linhas(q.alcance).map((x) => '• ' + x).join('\n') + '\n\n' : ''}${it.map((i) => `• ${i.nome}: ${i.q} ${i.un} x ${brl(i.preco)} = ${brl(i.t)}`).join('\n')}${dq ? `\n• Deslocamento para captação${q.dloc ? ' (' + q.dloc + ')' : ''}: ${dq}x ${brl(q.dval)} = ${brl(dt)}` : ''}\n\nSubtotal: ${brl(sub)}${dsc ? `\nDesconto: −${brl(dsc)}` : ''}\nTotal: ${brl(tot)}\n\n${q.obs}`; try { await navigator.clipboard.writeText(txt); toast('Texto do orçamento copiado'); } catch (e) { toast('Não foi possível copiar'); } },
  costdel: (t) => { S.fin.costs = S.fin.costs.filter((c) => c.id !== t.dataset.id); save(); render(); },
  newsdel: (t) => { const e = S.news.find((x) => x.id === t.dataset.id); e.itens.splice(+t.dataset.i, 1); log('Removeu uma novidade do Fique por dentro'); save(); render(); },
  lgf: (t) => { UI.sub.lg = t.dataset.v; render(); },
};
function mostrarChave(nome, chave) {
  modal(`<h2>Chave de acesso</h2><p style="margin:0">Envie esta chave para <b>${esc(nome)}</b> entrar no portal${S.clients.some((c) => c.nome === nome) ? '' : ''}:</p><code style="font:800 26px Montserrat,sans-serif;color:var(--head);background:var(--cream);padding:12px 16px;border-radius:12px;text-align:center;overflow-wrap:anywhere">${esc(chave)}</code><div class="row"><button class="btn pri" data-a="copy" data-v="${esc(chave)}">Copiar chave</button>${WPP ? '' : ''}<button class="btn" data-a="mclose">Fechar</button></div>`);
}

document.addEventListener('click', (e) => { const t = e.target.closest('[data-a]'); if (!t) { if (!e.target.closest('#np,#bellb')) $('#np').hidden = true; return; } if (t.tagName === 'A') return; const f = A[t.dataset.a]; if (f) { if (t.dataset.a !== 'ovx') e.preventDefault(); f(t, e); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { modal(''); $('#np').hidden = true; } });
const fd = (f) => Object.fromEntries(new FormData(f));
const F = {
  quem: (f) => {},
  brief: (f) => { const b0 = fd(f); const rot = { negocio: 'Sobre o negócio', publico: 'Cliente ideal', dif: 'Diferenciais', tom: 'Tom de voz', refs: 'Referências', evitar: 'O que não quero ver', obj: 'Objetivo no Instagram' }; enviarWA('Enviar briefing', `Olá, Clean! Segue meu briefing (${cli().nome}):\n\n${Object.entries(rot).map(([k, l]) => `${l}: ${b0[k] || '-'}`).join('\n\n')}`); return; const b = fd(f); b.em = iso(HOJE); b.por = me(); S.brief[cli().id] = b; log(`Editou o briefing de ${cli().nome}`); save(); render(); toast('Briefing salvo'); },
  post: (f) => {
    const x = fd(f); const src = x.src; delete x.src; const a = arrOf(src); let p;
    if (x.id) { p = a.find((q) => q.id === x.id); Object.assign(p, x); log(`Editou o conteúdo "${x.tema}"${src === 'clean' ? ' do calendário da Clean' : ' de ' + cli().nome}`); }
    else { p = { ...x, id: uid(), por: S.user }; if (src !== 'clean') p.cid = cli().id; a.push(p); log(`Cadastrou o conteúdo "${x.tema}"${src === 'clean' ? ' no calendário da Clean' : ' para ' + cli().nome}`); }
    if (src !== 'clean' && p.tipo === 'Reels' && String(p.copy || '').trim()) {
      let r = S.reels.find((q) => q.post === p.id);
      if (!r) { r = { id: uid(), cid: p.cid, titulo: p.tema, post: p.id, vers: [] }; S.reels.push(r); }
      r.titulo = p.tema;
      if (!r.vers.length || r.vers.at(-1).txt.trim() !== String(p.copy).trim()) r.vers.push({ v: r.vers.length + 1, autor: S.user, em: iso(HOJE), nota: r.vers.length ? 'Atualizado pela agência' : 'Primeira versão', txt: p.copy });
    }
    UI.mes = x.d.slice(0, 7); modal(''); save(); render(); toast('Conteúdo salvo no calendário');
  },
  rver: (f) => {
    { const x0 = fd(f), r0 = S.reels.find((y) => y.id === (UI.sub.rid || meus(S.reels)[0]?.id)) || meus(S.reels)[0]; enviarWA('Enviar ajuste do roteiro', `Olá, Clean! Sugestão de ajuste no roteiro "${r0?.titulo || ''}" (${cli().nome}):\n\n${x0.txt}${x0.nota ? '\n\nO que mudei: ' + x0.nota : ''}`); UI.sub.edit = false; return; }
    const x = fd(f), r = S.reels.find((y) => y.id === (UI.sub.rid || meus(S.reels)[0]?.id)) || meus(S.reels)[0]; if (!r) return;
    if (x.txt.trim() === (r.vers.at(-1)?.txt || '').trim()) { toast('Nada mudou no roteiro'); return; }
    r.vers.push({ v: r.vers.length + 1, autor: me(), em: iso(HOJE), nota: x.nota, txt: x.txt });
    if (S.role === 'admin') { const p = S.posts.find((q) => q.id === r.post); if (p) p.copy = x.txt; }
    log(`Criou a versão ${r.vers.length} do roteiro "${r.titulo}"`); UI.sub.edit = false; UI.sub.ver = null; save(); render(); toast(`Versão ${r.vers.length} criada`);
  },
  idea: (f) => { const x0 = fd(f); enviarWA('Enviar ideia', `Olá, Clean! Tive uma ideia de conteúdo (${cli().nome}):\n\n${x0.titulo}${x0.nota ? '\n' + x0.nota : ''}${x0.link ? '\nReferência: ' + x0.link : ''}\nFormato: ${x0.tag}`); f.reset(); return; const x = fd(f); S.ideas.unshift({ id: uid(), cid: cli().id, titulo: x.titulo, nota: x.nota, link: x.link, tag: x.tag, autor: me(), em: iso(HOJE) }); log(`Adicionou a ideia "${x.titulo}"`); save(); render(); toast('Ideia guardada'); },
  baixa: (f) => {
    const x = fd(f), p = S.pays.find((y) => y.id === x.id);
    const fim = (rec) => { p.pago = true; p.pagoEm = x.d; p.recibo = rec || ''; p.por = S.user; log(`Deu baixa no pagamento de ${mesNome(p.mes)} de ${S.clients.find((c) => c.id === p.cid)?.nome}`); modal(''); save(); render(); toast('Pagamento baixado'); };
    const arq = f.querySelector('input[type=file]').files[0];
    if (!arq) return fim('');
    subir(arq).then((m) => fim(m || ''));
  },
  news: (f) => {
    const x = fd(f); x.por = S.user; const seg = iso(segunda(HOJE));
    if (!S.news[0] || S.news[0].sem !== seg) S.news.unshift({ id: uid(), sem: seg, itens: [] });
    S.news[0].itens.unshift(x); log(`Publicou "${x.tit}" no Fique por dentro`); save(); render(); toast('Publicado no Fique por dentro');
  },
  client: async (f) => {
    const x = fd(f); const id = uid(); const nome = x.nome.trim(); const venc = Math.min(28, Math.max(1, +x.venc || 10)); const inicio = x.inicio || iso(HOJE).slice(0, 7);
    BUSY.cli = 1; render();
    const c = { id, nome, nicho: x.nicho || '', venc, valor: +x.valor || 0, stories: !!x.stories, inicio, servicos: x.servicos || '', ativo: true, email: x.email || '', tel: x.tel || '', local: x.local || '' };
    S.clients.push(c);
    const mes = iso(HOJE).slice(0, 7);
    if (inicio <= mes) S.pays.push({ id: uid(), _chave: `pay:${id}:${mes}`, cid: id, mes, venc: `${mes}-${p2(venc)}`, valor: c.valor, pago: false, pagoEm: '', recibo: '', boleto: null });
    S.onb[id] = [0, 0, 0, 0, 0];
    log(`Cadastrou o cliente ${nome}`);
    UI.cid = id; BUSY.cli = 0; save(); render(); toast('Cliente cadastrado');
  },
  cliedit: (f) => {
    const x = fd(f), c = S.clients.find((y) => y.id === x.id); const nomeAntes = c.nome;
    Object.assign(c, { nome: x.nome, nicho: x.nicho, email: x.email, tel: x.tel, local: x.local, servicos: x.servicos, ativo: x.ativo !== '0', venc: Math.min(28, Math.max(1, +x.venc || c.venc)), valor: +x.valor || c.valor });
    log(`Editou os dados de ${c.nome}`); modal(''); save(); render(); toast('Dados salvos');
  },
  dados: (f) => { const x0 = fd(f); enviarWA('Atualizar meus dados', `Olá, Clean! Meus dados de contato atualizados (${cli().nome}):\nE-mail: ${x0.email || '-'}\nTelefone: ${x0.tel || '-'}\nLocal de atendimento: ${x0.local || '-'}`); return; const x = fd(f), c = cli(); Object.assign(c, { email: x.email, tel: x.tel, local: x.local }); log(`Atualizou os dados de contato de ${c.nome}`); save(); render(); toast('Dados salvos'); },
  cleandados: (f) => { Object.assign(S.clean, fd(f)); log('Atualizou os dados de contato da Clean'); save(); render(); toast('Dados da Clean salvos'); },
  fb: (f) => { const x = fd(f); if (!UI.sub.fbn) { toast('Escolha uma nota de 1 a 5'); return; } if (!x.aut) { toast('Marque se autoriza ou não o uso nas redes'); return; } enviarWA('Enviar feedback', `Olá, Clean! Meu feedback de ${mesNome(prevMes())} (${cli().nome}):\n\nNota: ${UI.sub.fbn} de 5\n${x.texto}\n\n${x.aut === 'sim' ? 'Autorizo o uso deste feedback nas redes sociais da Clean.' : 'Não autorizo o uso deste feedback nas redes sociais.'}`); return; S.fb.push({ id: uid(), cid: cli().id, mes: prevMes(), nota: UI.sub.fbn, texto: x.texto, aut: x.aut === 'sim', em: iso(HOJE) }); UI.sub.fbn = 0; save(); render(); toast('Feedback enviado. Obrigada!'); },
  fbeq: (f) => { const x = fd(f); S.fb.push({ id: uid(), cid: cli().id, mes: x.mes, nota: x.nota ? +x.nota : null, texto: x.texto, aut: x.aut === 'sim', em: iso(HOJE), por: S.user }); log(`Registrou o feedback de ${mesNome(x.mes)} de ${cli().nome}`); save(); render(); toast('Feedback guardado'); },
  extra: (f) => { const x = fd(f); S.extras.push({ id: uid(), ...x, por: S.user }); UI.sub.ag = x.tipo; log(`Criou horário extra de ${x.tipo.toLowerCase()} em ${dm(x.data)} às ${x.hora}`); save(); render(); toast('Horário extra criado'); },
  reman: async (f) => {
    const x = fd(f), b = S.bookings.find((y) => y.id === x.id); const old = `${dm(b.data)} ${b.hora}`;
    Object.assign(b, { data: x.data, hora: x.hora, tipo: x.tipo, cid: x.cid, por: S.user });
    log(`Remanejou ${b.tipo.toLowerCase()} de ${S.clients.find((c) => c.id === b.cid)?.nome}: ${old} para ${dm(b.data)} ${b.hora}`); modal(''); save(); render();
    toast('Agendamento remanejado. Avise o cliente e atualize o Google Agenda.');
  },
  dem: (f) => { const x = fd(f); S.demands.push({ id: uid(), ...x, cid: x.cid === 'clean' ? null : x.cid, col: 0, por: S.user }); log(`Criou a demanda "${x.t}"`); save(); render(); },
  price: (f) => { const x = fd(f); S.prices.push({ id: uid(), nome: x.nome, desc: x.desc || '', preco: +x.preco || 0, un: x.un }); log(`Adicionou o serviço "${x.nome}" à tabela de valores`); save(); render(); toast('Serviço adicionado'); },
  pix: (f) => { Object.assign(S.pix, fd(f)); log('Atualizou a chave Pix'); save(); render(); toast('Chave Pix salva'); },
  cost: (f) => { const x = fd(f); S.fin.costs.push({ id: uid(), mes: UI.finMes, desc: x.desc, valor: +x.valor, por: S.user }); log(`Lançou o custo "${x.desc}" (${brl(x.valor)})`); save(); render(); },
  lab: (f) => { const x = fd(f); S.lab[cli().id] = x; log(`Atualizou o Laboratório de Stories de ${cli().nome}`); save(); render(); toast('Laboratório salvo'); },
  rodada: (f) => {
    const x = fd(f); const pids = [...f.querySelectorAll('input[name=pid]:checked')].map((i) => i.value); if (!pids.length) { toast('Escolha pelo menos um conteúdo'); return; }
    const c = cli(); S.appr[c.id] = { semana: x.semana, prazo: x.prazo, items: pids.map((pid) => ({ pid, dec: null, nota: '' })), sent: null };
    pids.forEach((pid) => { const p = S.posts.find((q) => q.id === pid); if (p) p.status = 'aguardando'; });
    log(`Enviou ${pids.length} conteúdos para aprovação de ${c.nome}`); save(); render(); toast('Rodada enviada. O cliente recebe o lembrete.');
  },
};
document.addEventListener('submit', (e) => { const f = e.target.closest('[data-f]'); if (!f) return; e.preventDefault(); F[f.dataset.f] && F[f.dataset.f](f); });
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.nota) { const a = S.appr[cli().id]; const i = a.items.find((x) => x.pid === t.dataset.nota); i.nota = t.value; save(); const done = a.items.filter((i) => i.dec === 'ok' || (i.dec === 'ajuste' && (i.nota || '').trim())).length; const b = $('[data-a="aprsend"]'); if (b) { b.disabled = done < a.items.length; b.parentElement.querySelector('b').textContent = `${done} de ${a.items.length} respondidos`; b.parentElement.querySelector('.prog i').style.width = (done / a.items.length) * 100 + '%'; } }
  if (t.dataset.q) { UI.qd[t.dataset.q] = t.value; syncUI(); qPrev(); }
  if (t.dataset.qq) { UI.qd.itens[t.dataset.qq] = Math.max(0, +t.value || 0); const c = $('#qi-' + t.dataset.qq); c && (c.checked = UI.qd.itens[t.dataset.qq] > 0); syncUI(); qPrev(); }
  if (t.dataset.pp) { S.prices.find((p) => p.id === t.dataset.pp).preco = +t.value || 0; save(); qPrev(); }
  if (t.dataset.wm) { const w = curWeek(); w[t.dataset.wm] = t.type === 'number' ? +t.value || 0 : t.value; save(); }
  if (t.dataset.wp != null && t.dataset.wp !== '') { const w = curWeek(), x = w.cont[+t.dataset.wp]; if (x) x[t.dataset.k] = t.type === 'number' ? +t.value || 0 : t.value; save(); }
  if (t.dataset.why) { const w = curWeek(), x = w.cont.find((c) => c.id === t.dataset.why); if (x) x.why = t.value; save(); }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.c === 'cid') { UI.cid = t.value; UI.sub.wk = null; UI.sub.rid = null; render(); }
  if (t.dataset.c === 'stories') { const c = S.clients.find((x) => x.id === t.dataset.id); c.stories = t.checked; log(`${t.checked ? 'Liberou' : 'Bloqueou'} o Laboratório de Stories de ${c.nome}`); save(); render(); toast(t.checked ? 'Laboratório de Stories liberado' : 'Laboratório de Stories bloqueado'); }
  if (t.dataset.c === 'finMes') { UI.finMes = t.value; render(); }
  if (t.dataset.c === 'reserva') { S.fin.reserva = Math.min(100, Math.max(0, +t.value || 0)); save(); render(); }
  if (t.dataset.sp != null && t.dataset.sp !== '') { S.fin.socias[+t.dataset.sp].pct = Math.max(0, +t.value || 0); save(); render(); }
  if ((t.dataset.wm && t.tagName !== 'TEXTAREA') || (t.dataset.wp != null && t.dataset.wp !== '')) { const fid = t.id; render(); if (fid) { const n = document.getElementById(fid); n && n.focus(); } }
  if (t.dataset.qi) { UI.qd.itens[t.dataset.qi] = t.checked ? Math.max(1, UI.qd.itens[t.dataset.qi] || 0) : 0; syncUI(); render(); }
});
window.addEventListener('beforeunload', (e) => { if (syncTimer || syncando) { sincronizar(); e.preventDefault(); e.returnValue = ''; } });

// ---------------------------------------------------------------------
// Início
// ---------------------------------------------------------------------
async function iniciar() {
  S = montar(DADOS.docs);
  S.role = 'cliente'; S.user = ''; S.myCid = DADOS.cid; S.busy = DADOS.ocupados || []; S.gcfg = null;
  UI.cid = DADOS.cid;
  if (!NAV_C.some(([t]) => t === UI.tab)) UI.tab = 'inicio';
  render();
  const at = document.getElementById('atual'); if (at) at.textContent = 'Atualizado em ' + DADOS.atualizado;
  try { DL = window.claude ? await window.claude.use('downloads') : null; } catch (e) { DL = null; }
}
iniciar();
}
