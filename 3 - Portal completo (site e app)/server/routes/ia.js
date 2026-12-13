const { getProfile, json } = require('../common');

module.exports = async function ia({ req, res, body, admin }) {
  if (req.method !== 'POST') return json(res, { erro: 'Método não permitido.' }, 405);
  try {
    const auth = await getProfile(req, admin);
    if (auth.error) return json(res, { erro: auth.error.message }, auth.error.status);
    if (auth.profile?.papel !== 'equipe') {
      return json(res, { erro: 'Só a equipe Clean usa a IA.' }, 403);
    }

    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) return json(res, { erro: 'IA não configurada', codigo: 'sem_chave' }, 503);
    const prompt = body.prompt;
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 60_000) {
      return json(res, { erro: 'Pedido inválido.' }, 400);
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
        max_tokens: 1500,
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const result = await response.json();
    if (!response.ok) {
      return json(res, { erro: result?.error?.message || 'A IA não respondeu.', codigo: 'api' }, 502);
    }
    const text = (result.content || [])
      .filter((item) => item.type === 'text')
      .map((item) => item.text)
      .join('');
    return json(res, { text });
  } catch (error) {
    console.error('Erro na rota ia:', error);
    return json(res, { erro: `Erro no servidor: ${error.message || String(error)}` }, 500);
  }
};
