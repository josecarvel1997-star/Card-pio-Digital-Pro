create table if not exists public.establishment_plans (
  establishment_id uuid primary key references public.establishments(id) on delete cascade,
  plan_code text not null check (plan_code in ('cardapio','operacao','gestao','rede')),
  status text not null default 'active' check (status in ('active','pending','suspended')),
  billing_period text not null check (billing_period in ('once','monthly')),
  price numeric(10,2) not null check (price >= 0),
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint establishment_plans_period_matches_plan check (
    (plan_code = 'cardapio' and billing_period = 'once') or
    (plan_code <> 'cardapio' and billing_period = 'monthly')
  )
);

insert into public.establishment_plans(establishment_id, plan_code, status, billing_period, price, activated_at)
select e.id, 'cardapio', 'active', 'once', 69.90, now()
from public.establishments e
on conflict (establishment_id) do nothing;

alter table public.establishment_plans enable row level security;
create policy "members read establishment plan" on public.establishment_plans
  for select to authenticated using (public.is_establishment_member(establishment_id));
grant select on public.establishment_plans to authenticated;
grant all on public.establishment_plans to service_role;

drop function if exists public.create_establishment(text,text,text,text,text);
create function public.create_establishment(p_name text, p_slug text, p_kind text, p_phone text, p_description text, p_plan_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  new_id uuid;
  existing_units integer;
  assigned_status text;
  assigned_period text;
  assigned_price numeric(10,2);
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if char_length(trim(p_name)) not between 2 and 100 then raise exception 'invalid_name'; end if;
  if p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_slug) not between 3 and 50 then raise exception 'invalid_slug'; end if;
  if p_plan_code is null or p_plan_code not in ('cardapio','operacao','gestao','rede') then raise exception 'invalid_plan'; end if;

  select count(*)::integer into existing_units
  from public.establishment_members m
  where m.user_id = (select auth.uid());

  if existing_units = 0 and p_plan_code <> 'cardapio' then raise exception 'initial_plan_must_be_cardapio'; end if;

  assigned_period := case when p_plan_code = 'cardapio' then 'once' else 'monthly' end;
  assigned_price := case p_plan_code when 'cardapio' then 69.90 when 'operacao' then 89.90 when 'gestao' then 149.90 else 249.90 end;
  assigned_status := case when existing_units = 0 then 'active' else 'pending' end;

  insert into public.establishments(name,slug,kind,phone,description,created_by)
  values(trim(p_name),p_slug,coalesce(nullif(trim(p_kind),''),'Restaurante'),coalesce(trim(p_phone),''),coalesce(trim(p_description),''),(select auth.uid()))
  returning id into new_id;
  insert into public.establishment_members(establishment_id,user_id,role)
  values(new_id,(select auth.uid()),'owner');
  insert into public.establishment_plans(establishment_id,plan_code,status,billing_period,price,activated_at)
  values(new_id,p_plan_code,assigned_status,assigned_period,assigned_price,case when assigned_status = 'active' then now() else null end);
  return new_id;
end $$;

revoke all on function public.create_establishment(text,text,text,text,text,text) from public;
grant execute on function public.create_establishment(text,text,text,text,text,text) to authenticated;
