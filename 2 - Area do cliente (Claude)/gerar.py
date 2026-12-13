import json, sys, datetime
# uso: python3 gerar.py docs.json <client_id> saida.html [mapa_assets.json]
docs_raw = json.load(open(sys.argv[1]))
cid = sys.argv[2]; out = sys.argv[3]
amap = json.load(open(sys.argv[4])) if len(sys.argv) > 4 else {}
CLI = {'client','contato','brief','onb','post','reel','week','idea','appr','pay','contrato','fb','booking','lab'}
GLOB = {'news','pix','clean','block','extra'}
hoje = (datetime.datetime.utcnow() - datetime.timedelta(hours=3))
hj = hoje.strftime('%Y-%m-%d')
docs, ocup, assets = [], [], []
cliente = None
def troca(meta):
    if isinstance(meta, dict) and meta.get('asset'):
        a = meta['asset']; assets.append(a)
        if a in amap: meta['asset'] = amap[a]
for r in docs_raw:
    d = r.get('data', r)
    k, c = d.get('kind'), d.get('client_id')
    if k == 'booking' and c != cid:
        dd = d.get('data', {})
        if dd.get('data', '') >= hj: ocup.append({'data': dd.get('data'), 'hora': dd.get('hora')})
        continue
    if k in GLOB and not c: pass
    elif k in CLI and c == cid: pass
    else: continue
    d = json.loads(json.dumps(d))
    body = d.get('data', {})
    if k == 'client': body.pop('key', None); cliente = body
    if k == 'week' and not body.get('pub'): continue
    if k == 'contrato': troca(body)
    if k == 'pay': troca(body.get('boleto')); troca(body.get('recibo'))
    if k == 'block' and body.get('data', '') < hj: continue
    docs.append({'id': d.get('id') or r.get('id'), 'kind': k, 'client_id': c, 'chave': d.get('chave'), 'data': body, 'por': d.get('por'), 'created_at': d.get('created_at', '')})
if not cliente: sys.exit('cliente não encontrado: ' + cid)
if not cliente.get('stories'): docs = [x for x in docs if x['kind'] != 'lab']
docs.sort(key=lambda x: x.get('created_at') or '')
dados = {'cid': cid, 'atualizado': hoje.strftime('%d/%m/%Y às %H:%M'), 'docs': docs, 'ocupados': ocup}
js = json.dumps(dados, ensure_ascii=False).replace('<', '\\u003c')
h = open('/home/claude/portal-cliente/index.tpl.html').read().replace('__DADOS__', js).replace('__TITULO__', 'Clean · ' + cliente.get('nome', 'Cliente').replace('<', ''))
open(out, 'w').write(h)
json.dump(sorted(set(assets)), open(out + '.assets.json', 'w'))
print('ok', cliente.get('nome'), len(docs), 'docs', len(set(assets)), 'arquivos')
