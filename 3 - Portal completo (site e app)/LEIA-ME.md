# Portal Clean

Portal da área do cliente e da equipe da Clean Marketing Digital. A aplicação
usa Node.js para a API e o servidor web; Supabase continua responsável pelo
Auth, banco de dados, Row Level Security e arquivos.

## Executar localmente

1. Instale o Node.js 22 ou mais recente.
2. Execute `npm install`.
3. Copie `.env.example` para `.env` e preencha as configurações obrigatórias.
4. Configure `web/config.js` com a URL e a chave anon public do Supabase.
   Deixe `API_URL` vazio para usar a mesma origem.
5. Execute `npm start` e abra `http://localhost:3000`.
6. Abra `http://localhost:3000/setup.html` uma única vez para criar os acessos
   da equipe.

O arquivo `.env` é apenas para desenvolvimento local e não deve ser publicado.

## Publicar na Vercel

Importe o repositório na Vercel e configure a **Root Directory** como
`3 - Portal completo (site e app)`. Selecione o preset **Other**. A configuração
em `vercel.json` publica `web/` como site e executa cada arquivo de `api/` como
uma função Node.js; não use `npm start` como comando de build.

Cadastre na Vercel as variáveis obrigatórias `SUPABASE_URL`,
`SUPABASE_SERVICE_ROLE_KEY`, `SETUP_TOKEN` e `CRON_TOKEN`. Adicione as variáveis
opcionais necessárias para Google Agenda, IA e e-mail, descritas abaixo.
Configure também `SITE_URL` com a URL pública do portal. Como site e API ficam
na mesma origem, mantenha `API_URL` vazio em `web/config.js`. Depois do primeiro
deploy, execute `https://SEU-DOMINIO/health` e confirme `{"ok":true}`.

Para executar localmente, use `npm start`; o projeto mantém `server.js` como
servidor de desenvolvimento. Na Vercel, as rotas são funções serverless e não
iniciam esse servidor persistente.

O arquivo `render.yaml` continua disponível caso prefira publicar o portal no
Render em vez da Vercel.

## Arquivos

| Pasta / arquivo | Para que serve |
|---|---|
| `web/` | Site e app instalável. |
| `api/` | Entradas serverless da Vercel para saúde, acesso, agenda, IA e lembretes. |
| `server/routes/` | Lógica compartilhada das rotas usada na Vercel e no servidor local. |
| `server.js` | Servidor HTTP do portal e da API. |
| `vercel.json` | Saída estática, duração e rota de saúde da Vercel. |
| `web/config.js` | URL da API, URL/chave pública Supabase e telefone do WhatsApp. |
| `web/setup.html` | Configuração inicial dos acessos da equipe. |
| `supabase/schema.sql` | Banco de dados, políticas RLS e validação de conflitos da agenda. |
| `supabase/agendar-lembretes.sql` | Agendamento diário da rota Node hospedada. |

As antigas Supabase Edge Functions não são usadas. Na Vercel, o backend roda
em funções Node.js serverless; o Supabase continua responsável pelo Auth,
banco, RLS e Storage.

## Variáveis de ambiente do servidor

| Nome | Uso |
|---|---|
| `SUPABASE_URL` | URL do projeto Supabase. |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave privada do backend; nunca coloque no front-end. |
| `SETUP_TOKEN` | Código forte para a configuração inicial. |
| `CRON_TOKEN` | Código forte enviado pelo agendamento diário. |
| `ALLOWED_ORIGIN` | Opcional; origem permitida quando o site e a API ficam em domínios diferentes. |
| `GOOGLE_SERVICE_ACCOUNT` | Opcional; JSON da conta de serviço do Google Agenda. |
| `GOOGLE_CALENDAR_ID` | Opcional; ID do calendário da Clean. |
| `ANTHROPIC_API_KEY` | Opcional; habilita a IA. |
| `ANTHROPIC_MODEL` | Opcional; modelo Anthropic usado pela IA. |
| `RESEND_API_KEY` | Opcional; habilita lembretes por e-mail. |
| `EMAIL_REMETENTE` | Opcional; remetente em domínio verificado no Resend. |
| `SITE_URL` | Opcional; URL pública usada nos e-mails e notificações. |

## Supabase

Execute `supabase/schema.sql` no SQL Editor do projeto. O banco mantém RLS para
restringir os dados dos clientes. Configure o job de lembretes executando
`supabase/agendar-lembretes.sql` depois de substituir a URL pública da Vercel e
o `CRON_TOKEN` configurado no projeto.
