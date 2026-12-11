create or replace function public.admin_get_establishment_profile(p_establishment_id uuid)
returns table (
  establishment_id uuid,
  name text,
  slug text,
  kind text,
  phone text,
  tagline text,
  description text,
  city text,
  address text,
  opening_hours text
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.name, e.slug, e.kind, e.phone, e.tagline, e.description,
         e.city, e.address, e.opening_hours
  from public.establishments e
  where public.is_platform_admin() and e.id = p_establishment_id;
$$;

revoke all on function public.admin_get_establishment_profile(uuid) from public, anon;
grant execute on function public.admin_get_establishment_profile(uuid) to authenticated;

create or replace function public.admin_update_establishment_profile(
  p_establishment_id uuid,
  p_name text,
  p_kind text,
  p_phone text,
  p_tagline text,
  p_description text,
  p_city text,
  p_address text,
  p_opening_hours text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_platform_admin() then
    raise exception 'admin_only';
  end if;
  if p_establishment_id is null
    or nullif(trim(p_name), '') is null or char_length(trim(p_name)) > 120
    or char_length(coalesce(p_kind, '')) > 60
    or char_length(coalesce(p_phone, '')) > 24
    or char_length(coalesce(p_tagline, '')) > 120
    or char_length(coalesce(p_description, '')) > 500
    or char_length(coalesce(p_city, '')) > 100
    or char_length(coalesce(p_address, '')) > 180
    or char_length(coalesce(p_opening_hours, '')) > 180 then
    raise exception 'invalid_profile';
  end if;

  update public.establishments e
  set name = trim(p_name),
      kind = coalesce(nullif(trim(p_kind), ''), 'Estabelecimento'),
      phone = coalesce(trim(p_phone), ''),
      tagline = coalesce(trim(p_tagline), ''),
      description = coalesce(trim(p_description), ''),
      city = coalesce(trim(p_city), ''),
      address = coalesce(trim(p_address), ''),
      opening_hours = coalesce(trim(p_opening_hours), '')
  where e.id = p_establishment_id;

  if not found then raise exception 'establishment_not_found'; end if;
end;
$$;

revoke all on function public.admin_update_establishment_profile(uuid,text,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.admin_update_establishment_profile(uuid,text,text,text,text,text,text,text,text) to authenticated;

notify pgrst, 'reload schema';
