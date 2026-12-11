-- Repair deployments where the establishments table shipped without its plan relation.
-- Seed the one-time Cardápio plan for existing units and expose only to members.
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
drop policy if exists "members read establishment plan" on public.establishment_plans;
create policy "members read establishment plan" on public.establishment_plans
  for select to authenticated using (public.is_establishment_member(establishment_id));
grant select on public.establishment_plans to authenticated;
grant all on public.establishment_plans to service_role;

notify pgrst, 'reload schema';
