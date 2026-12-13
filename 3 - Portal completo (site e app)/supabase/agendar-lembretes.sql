-- PORTAL CLEAN · envio diário dos lembretes (todo dia às 9h de Brasília)
-- Antes de rodar, troque os 2 valores marcados abaixo:
--   SUA-URL-RENDER → URL pública do serviço Node.js no Render
--   SEU_CRON_TOKEN → o mesmo CRON_TOKEN configurado no Render
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('lembretes-diarios') where exists (select 1 from cron.job where jobname = 'lembretes-diarios');

select cron.schedule(
  'lembretes-diarios',
  '0 12 * * *',
  $$
  select net.http_post(
    url := 'https://SUA-URL-RENDER/api/lembretes',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron', 'SEU_CRON_TOKEN'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $$
);
