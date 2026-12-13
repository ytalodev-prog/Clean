-- =====================================================================
-- PORTAL CLEAN · banco de dados
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em "Run".
-- Pode rodar de novo sem problema: ele não apaga dados.
-- =====================================================================

create extension if not exists pgcrypto;

-- Quem é cada acesso (equipe ou cliente) -------------------------------
create table if not exists public.perfis (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  papel     text not null check (papel in ('equipe','cliente')),
  client_id uuid,
  nome      text not null,
  criado_em timestamptz not null default now()
);

-- Todos os dados do portal ficam em "docs" -----------------------------
-- kind      = tipo do registro (post, pay, week, idea...)
-- client_id = cliente dono do registro (vazio = registro geral da Clean)
-- chave     = identificador fixo para registros únicos (ex.: brief:<cliente>)
create table if not exists public.docs (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null,
  client_id  uuid,
  chave      text unique,
  data       jsonb not null default '{}'::jsonb,
  por        text,
  criado_por uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists docs_kind_idx   on public.docs(kind);
create index if not exists docs_client_idx on public.docs(client_id);

-- Segredos do servidor (chaves de notificação). Ninguém lê pelo site. --
create table if not exists public.segredos (
  nome  text primary key,
  valor text not null
);

-- Funções auxiliares ----------------------------------------------------
create or replace function public.e_equipe() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where user_id = auth.uid() and papel = 'equipe')
$$;

create or replace function public.meu_cliente() returns uuid
language sql stable security definer set search_path = public as $$
  select client_id from public.perfis where user_id = auth.uid() and papel = 'cliente'
$$;

create or replace function public.meu_nome() returns text
language sql stable security definer set search_path = public as $$
  select nome from public.perfis where user_id = auth.uid()
$$;

-- Registra quem fez e quando ------------------------------------------
create or replace function public.docs_carimbo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is not null then
    new.por := coalesce(public.meu_nome(), new.por);
  end if;
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
    new.criado_por := old.criado_por;
    -- ninguém troca o tipo ou o cliente de um registro existente
    if not public.e_equipe() and (new.kind <> old.kind or new.client_id is distinct from old.client_id) then
      raise exception 'Alteração não permitida';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists docs_carimbo on public.docs;
create trigger docs_carimbo before insert or update on public.docs
for each row execute function public.docs_carimbo();

-- Impede agendamentos em horários sobrepostos --------------------------
create or replace function public.agenda_sem_conflito() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  novo_inicio timestamp;
  nova_duracao interval;
begin
  if new.kind <> 'booking' then return new; end if;
  if coalesce(new.data->>'data', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     or coalesce(new.data->>'hora', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    raise exception 'Data ou horário do agendamento inválido.';
  end if;

  novo_inicio := (new.data->>'data')::date + (new.data->>'hora')::time;
  nova_duracao := case new.data->>'tipo'
    when 'Reunião' then interval '45 minutes'
    when 'Captação de Reels' then interval '120 minutes'
    else interval '60 minutes'
  end;
  if novo_inicio < date_trunc('minute', now() at time zone 'America/Sao_Paulo') then
    raise exception 'Não é possível agendar em um horário passado.';
  end if;

  perform pg_advisory_xact_lock(hashtext('portal_clean_booking'), 0);
  if exists (
    select 1 from public.docs d
    where d.kind = 'booking' and d.id <> new.id
      and tsrange(
        (d.data->>'data')::date + (d.data->>'hora')::time,
        (d.data->>'data')::date + (d.data->>'hora')::time +
          case d.data->>'tipo'
            when 'Reunião' then interval '45 minutes'
            when 'Captação de Reels' then interval '120 minutes'
            else interval '60 minutes'
          end,
        '[)'
      ) && tsrange(novo_inicio, novo_inicio + nova_duracao, '[)')
  ) then
    raise exception 'Este horário conflita com outro agendamento. Escolha outro.';
  end if;
  return new;
end $$;
drop trigger if exists agenda_sem_conflito on public.docs;
create trigger agenda_sem_conflito before insert or update on public.docs
for each row when (new.kind = 'booking') execute function public.agenda_sem_conflito();

-- Segurança: o que cada um pode ver e mudar ----------------------------
alter table public.perfis   enable row level security;
alter table public.docs     enable row level security;
alter table public.segredos enable row level security; -- sem políticas = só o servidor

drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated
  using (user_id = auth.uid() or public.e_equipe());

drop policy if exists docs_ler on public.docs;
create policy docs_ler on public.docs for select to authenticated using (
  public.e_equipe()
  or (
    client_id = public.meu_cliente()
    and kind = any (array['client','contato','brief','onb','post','reel','week','idea','appr','pay','contrato','fb','booking','lido','push','lab'])
    and (kind <> 'week' or (data->>'pub') = 'true')
  )
  or (client_id is null and kind = any (array['news','pix','clean','block','extra']))
);

drop policy if exists docs_criar on public.docs;
create policy docs_criar on public.docs for insert to authenticated with check (
  public.e_equipe()
  or (client_id = public.meu_cliente()
      and kind = any (array['contato','brief','idea','appr','reel','fb','booking','lido','push']))
);

drop policy if exists docs_mudar on public.docs;
create policy docs_mudar on public.docs for update to authenticated
  using (
    public.e_equipe()
    or (client_id = public.meu_cliente() and kind = any (array['contato','brief','appr','reel','lido','push']))
  )
  with check (
    public.e_equipe()
    or (client_id = public.meu_cliente() and kind = any (array['contato','brief','appr','reel','lido','push']))
  );

drop policy if exists docs_apagar on public.docs;
create policy docs_apagar on public.docs for delete to authenticated using (
  public.e_equipe()
  or (client_id = public.meu_cliente() and kind = any (array['booking','push']))
);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.docs to authenticated;
grant select on public.perfis to authenticated;
revoke all on public.segredos from anon, authenticated;

-- Ações especiais --------------------------------------------------------

-- Cliente envia as respostas da aprovação: atualiza a situação dos posts
create or replace function public.enviar_aprovacao(p_client uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a jsonb; it jsonb;
begin
  if not (public.e_equipe() or public.meu_cliente() = p_client) then
    raise exception 'Sem permissão';
  end if;
  select data into a from public.docs where chave = 'appr:' || p_client;
  if a is null then return; end if;
  for it in select * from jsonb_array_elements(coalesce(a->'items','[]'::jsonb)) loop
    if it->>'dec' in ('ok','ajuste') then
      update public.docs
         set data = jsonb_set(data, '{status}', to_jsonb(case when it->>'dec' = 'ok' then 'aprovado' else 'ajuste' end))
       where kind = 'post' and client_id = p_client and id::text = it->>'pid';
    end if;
  end loop;
  update public.docs set data = data || jsonb_build_object('sent', to_char(now() at time zone 'America/Sao_Paulo','YYYY-MM-DD'))
   where chave = 'appr:' || p_client and (data->>'sent') is null;
end $$;

-- Horários já reservados (sem mostrar de quem são)
create or replace function public.horarios_ocupados() returns table(data text, hora text)
language sql stable security definer set search_path = public as $$
  select d.data->>'data', d.data->>'hora' from public.docs d
  where d.kind = 'booking' and d.data->>'data' >= to_char(now() at time zone 'America/Sao_Paulo','YYYY-MM-DD')
$$;

-- Chave pública das notificações (a privada fica guardada no servidor)
create or replace function public.vapid_publica() returns text
language sql stable security definer set search_path = public as $$
  select valor from public.segredos where nome = 'vapid_publica'
$$;

grant execute on function public.e_equipe(), public.meu_cliente(), public.meu_nome(),
  public.enviar_aprovacao(uuid), public.horarios_ocupados(), public.vapid_publica() to authenticated;
grant execute on function public.vapid_publica() to anon;

-- Arquivos (contratos e boletos) ---------------------------------------
insert into storage.buckets (id, name, public)
values ('arquivos', 'arquivos', false)
on conflict (id) do nothing;

drop policy if exists arquivos_ler on storage.objects;
create policy arquivos_ler on storage.objects for select to authenticated using (
  bucket_id = 'arquivos'
  and (public.e_equipe() or (storage.foldername(name))[1] = public.meu_cliente()::text)
);
drop policy if exists arquivos_enviar on storage.objects;
create policy arquivos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'arquivos' and public.e_equipe());
drop policy if exists arquivos_mudar on storage.objects;
create policy arquivos_mudar on storage.objects for update to authenticated
  using (bucket_id = 'arquivos' and public.e_equipe());
drop policy if exists arquivos_apagar on storage.objects;
create policy arquivos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'arquivos' and public.e_equipe());

-- Atualização ao vivo (quando alguém muda algo, os outros veem) ----------
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when others then null;
end $$;

-- Dados iniciais (só entram se ainda não existirem) --------------------
insert into public.docs (kind, chave, data) values
  ('pix',   'pix',   '{"tipo":"CNPJ","chave":"","fav":"Clean Marketing Digital","banco":""}'),
  ('clean', 'clean', '{"email":"","tel":"","local":""}'),
  ('fin',   'fin',   '{"reserva":10,"socias":[{"nome":"Rhuan Ferreira","pct":50},{"nome":"Yasmin Gregorio","pct":50}]}'),
  ('price', 'price:s1', '{"nome":"Gestão de Instagram","desc":"12 posts por mês, legendas e calendário","preco":1500,"un":"mês"}'),
  ('price', 'price:s2', '{"nome":"Gestão + Reels","desc":"8 posts e 4 Reels por mês","preco":2200,"un":"mês"}'),
  ('price', 'price:s3', '{"nome":"Laboratório de Stories","desc":"Cronograma, ganchos e CTAs semanais","preco":600,"un":"mês"}'),
  ('price', 'price:s4', '{"nome":"Captação de Reels","desc":"Diária de 2 horas com roteiro","preco":450,"un":"captação"}'),
  ('price', 'price:s5', '{"nome":"Identidade visual do feed","desc":"Paleta, fontes e modelos de post","preco":900,"un":"projeto"}'),
  ('price', 'price:s6', '{"nome":"Consultoria de perfil","desc":"1h30 de análise com plano de ação","preco":350,"un":"sessão"}')
on conflict (chave) do nothing;
