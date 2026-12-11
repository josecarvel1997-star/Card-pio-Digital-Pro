-- Private owner area for viewing Cardápio Digital Pro accounts and establishments.
create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from public, anon, authenticated;
grant select on public.platform_admins to service_role;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.platform_admins a where a.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated;

create or replace function public.admin_list_customers(p_search text default '')
returns table (
  account_id uuid,
  account_name text,
  account_email text,
  account_created_at timestamptz,
  establishment_id uuid,
  establishment_name text,
  establishment_slug text,
  establishment_kind text,
  establishment_phone text,
  establishment_created_at timestamptz,
  plan_code text,
  plan_status text,
  billing_period text,
  plan_price numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'platform_admin_required' using errcode = '42501';
  end if;

  return query
  select
    u.id,
    coalesce(nullif(p.full_name, ''), u.email),
    u.email,
    u.created_at,
    e.id,
    e.name,
    e.slug,
    e.kind,
    e.phone,
    e.created_at,
    ep.plan_code,
    ep.status,
    ep.billing_period,
    ep.price
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.establishment_members em on em.user_id = u.id and em.role = 'owner'
  left join public.establishments e on e.id = em.establishment_id
  left join public.establishment_plans ep on ep.establishment_id = e.id
  where coalesce(p_search, '') = ''
    or u.email ilike '%' || p_search || '%'
    or coalesce(p.full_name, '') ilike '%' || p_search || '%'
    or coalesce(e.name, '') ilike '%' || p_search || '%'
    or coalesce(e.phone, '') ilike '%' || p_search || '%'
  order by u.created_at desc, e.created_at desc nulls last;
end;
$$;

revoke all on function public.admin_list_customers(text) from public, anon;
grant execute on function public.admin_list_customers(text) to authenticated;

notify pgrst, 'reload schema';
