# Portal Clean

Área do cliente e da equipe da Clean Marketing Digital, com app instalável pelo navegador.

## O que tem nesta pasta

| Pasta / arquivo | Para que serve |
|---|---|
| `web/` | O site e o app. É esta pasta que vai para a hospedagem (Netlify). |
| `web/config.js` | Onde você cola a Project URL e a chave anon do Supabase, e o WhatsApp da Clean. |
| `web/setup.html` | Página usada uma única vez para criar as chaves da Agência, do Rhuan e da Yasmin. |
| `supabase/schema.sql` | Banco de dados e regras de segurança. Cole no SQL Editor do Supabase. |
| `supabase/functions/` | As 4 funções do servidor: `acesso`, `ia`, `agenda`, `lembretes`. |
| `supabase/agendar-lembretes.sql` | Liga o envio diário dos lembretes (9h). |

## Segredos das funções (Supabase → Edge Functions → Secrets)

| Nome | Obrigatório | O que é |
|---|---|---|
| `SETUP_TOKEN` | Sim | Um código que vocês inventam (ex.: uma frase longa). Usado na configuração inicial e nos lembretes. |
| `ANTHROPIC_API_KEY` | Para a IA | Chave da API do Claude (console.anthropic.com). |
| `GOOGLE_SERVICE_ACCOUNT` | Para o Google Agenda | O conteúdo inteiro do arquivo JSON da conta de serviço. |
| `GOOGLE_CALENDAR_ID` | Para o Google Agenda | O ID da agenda da Clean (ex.: contato@gmail.com). |
| `RESEND_API_KEY` | Opcional | Para mandar os lembretes também por e-mail (resend.com). |
| `EMAIL_REMETENTE` | Opcional | Ex.: `Clean <portal@seudominio.com.br>` (domínio verificado no Resend). |
| `SITE_URL` | Opcional | Endereço do portal, vai no e-mail de lembrete. |

O passo a passo completo está no guia enviado junto.

## Como funciona o login

Cada pessoa entra só com a chave de acesso (ex.: `CLINI-AB12-CD34`). Por trás, a chave é o usuário e a senha de uma conta no Supabase Auth. A chave de um cliente é criada quando ele é cadastrado e pode ser trocada em "Clientes e acessos". As chaves da equipe são criadas no `setup.html` e trocadas na mesma tela.

## Segurança

As regras ficam no banco (Row Level Security): cada cliente só lê os próprios dados, não vê dados da equipe (financeiro, orçamentos, demandas, calendário da Clean) e só pode alterar o que é dele (briefing, contato, aprovação, ideias, feedback, agendamentos). Arquivos (contratos e boletos) ficam num bucket privado, abertos por link temporário.
