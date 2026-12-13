# Portal Clean

Portal da área do cliente e da equipe da Clean Marketing Digital, com suporte a
instalação como aplicativo pelo navegador.

## Executar localmente

Na raiz do projeto, execute `npm start` e abra `http://localhost:3000`.
O servidor local usa apenas o Node.js e publica os arquivos de `web/`.
Configure `web/config.js` com a URL e a chave pública anon do Supabase para
habilitar o login. Sem essa configuração, o servidor ainda inicia, mas o login
e os dados do portal não ficam disponíveis.

## Arquivos

| Pasta / arquivo | Para que serve |
|---|---|
| `web/` | Site e app instalável; esta pasta é publicada no Netlify. |
| `web/config.js` | URL e chave anon do Supabase e telefone do WhatsApp da Clean. |
| `web/setup.html` | Configuração inicial dos acessos da equipe. |
| `supabase/schema.sql` | Banco de dados e regras de segurança; execute no SQL Editor do Supabase. |
| `supabase/functions/` | Funções de servidor `acesso`, `ia`, `agenda` e `lembretes`. |
| `supabase/agendar-lembretes.sql` | Agendamento diário dos lembretes. |

## Segredos das funções

Configure em Supabase → Edge Functions → Secrets:

| Nome | Uso |
|---|---|
| `SETUP_TOKEN` | Obrigatório para a configuração inicial e os lembretes. Escolha um valor forte. |
| `ANTHROPIC_API_KEY` | Opcional; habilita a IA (console.anthropic.com). |
| `GOOGLE_SERVICE_ACCOUNT` | Opcional; conteúdo JSON da conta de serviço do Google Agenda. |
| `GOOGLE_CALENDAR_ID` | Opcional; ID do calendário da Clean. |
| `RESEND_API_KEY` | Opcional; habilita lembretes por e-mail. |
| `EMAIL_REMETENTE` | Opcional; remetente em domínio verificado no Resend. |
| `SITE_URL` | Opcional; URL pública usada nos e-mails de lembrete. |

O login usa chaves criadas no portal; cada chave corresponde a uma conta do
Supabase Auth. A configuração inicial é feita uma única vez em `setup.html`.
O banco usa Row Level Security para restringir os dados de cada cliente.
