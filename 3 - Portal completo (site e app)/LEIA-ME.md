# Portal Clean

Portal da área do cliente e da equipe da Clean Marketing Digital. A aplicação
usa Node.js para a API e o servidor web; Supabase continua responsável pelo
Auth, banco de dados, Row Level Security e arquivos.

## Executar localmente

1. Instale o Node.js 20 ou mais recente.
2. Execute `npm install`.
3. Copie `.env.example` para `.env` e preencha as configurações obrigatórias.
4. Configure `web/config.js` com a URL e a chave anon public do Supabase.
   Deixe `API_URL` vazio para usar a mesma origem.
5. Execute `npm start` e abra `http://localhost:3000`.
6. Abra `http://localhost:3000/setup.html` uma única vez para criar os acessos
   da equipe.

O arquivo `.env` é apenas para desenvolvimento local e não deve ser publicado.

## Publicar no Render

Crie o serviço web a partir deste projeto e use o `render.yaml` ou configure:

- **Build command:** `npm install`
- **Start command:** `npm start`
- **Health check path:** `/health`

Configure no Render as variáveis obrigatórias `SUPABASE_URL`,
`SUPABASE_SERVICE_ROLE_KEY`, `SETUP_TOKEN` e `CRON_TOKEN`. Adicione também as
opcionais necessárias para Google Agenda, IA, e-mail e notificações, descritas
abaixo.

O servidor Node também entrega o conteúdo de `web/`. Se o site continuar
hospedado separadamente no Netlify, defina `API_URL` em `web/config.js` para a
URL do serviço Render e configure `ALLOWED_ORIGIN` no Render para a origem do
site publicado.

## Arquivos

| Pasta / arquivo | Para que serve |
|---|---|
| `web/` | Site e app instalável. |
| `api/` | Rotas Node.js para acesso, agenda, IA e lembretes. |
| `server.js` | Servidor HTTP do portal e da API. |
| `web/config.js` | URL da API, URL/chave pública Supabase e telefone do WhatsApp. |
| `web/setup.html` | Configuração inicial dos acessos da equipe. |
| `supabase/schema.sql` | Banco de dados, políticas RLS e validação de conflitos da agenda. |
| `supabase/agendar-lembretes.sql` | Agendamento diário da rota Node no Render. |

As antigas Supabase Edge Functions não são usadas. O backend é executado pelo
Node.js no Render.

## Variáveis de ambiente do servidor

| Nome | Uso |
|---|---|
| `SUPABASE_URL` | URL do projeto Supabase. |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave privada do backend; nunca coloque no front-end. |
| `SETUP_TOKEN` | Código forte para a configuração inicial. |
| `CRON_TOKEN` | Código forte enviado pelo agendamento diário. |
| `ALLOWED_ORIGIN` | Opcional; origem do site quando hospedado separadamente. |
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
`supabase/agendar-lembretes.sql` depois de substituir a URL do Render e o
`CRON_TOKEN`.
