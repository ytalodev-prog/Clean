-- PORTAL CLEAN · envio diário dos lembretes (todo dia às 9h de Brasília)
-- Antes de rodar, troque os 3 valores marcados abaixo:
--   SEU-PROJETO   → o começo da sua Project URL (ex.: abcdxyz)
--   SEU_SETUP_TOKEN → o mesmo código que você cadastrou no segredo SETUP_TOKEN
--   SUA_CHAVE_ANON → a chave "anon public" do projeto
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('lembretes-diarios') where exists (select 1 from cron.job where jobname = 'lembretes-diarios');

select cron.schedule(
  'lembretes-diarios',
  '0 12 * * *',
  $$
  select net.http_post(
    url := 'https://SEU-PROJETO.supabase.co/functions/v1/lembretes',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron', 'SEU_SETUP_TOKEN',
      'Authorization', 'Bearer SUA_CHAVE_ANON'
    ),
    body := '{}'::jsonb
  );
  $$
);
