create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  created_at timestamptz not null default now()
);

create table public.establishments (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 50),
  kind text not null default 'Restaurante',
  description text not null default '' check (char_length(description) <= 500),
  phone text not null default '' check (char_length(phone) <= 24),
  logo_path text,
  cover_path text,
  is_active boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, slug)
);

create table public.establishment_members (
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','editor')),
  created_at timestamptz not null default now(),
  primary key (establishment_id, user_id)
);
create index establishment_members_user_idx on public.establishment_members(user_id, establishment_id);

create or replace function public.is_establishment_member(target uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.establishment_members m where m.establishment_id = target and m.user_id = (select auth.uid()))
$$;

create or replace function public.can_manage_establishment(target uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.establishment_members m where m.establishment_id = target and m.user_id = (select auth.uid()) and m.role in ('owner','admin','editor'))
$$;

create or replace function public.create_establishment(p_name text, p_slug text, p_kind text default 'Restaurante', p_phone text default '', p_description text default '')
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if char_length(trim(p_name)) not between 2 and 100 then raise exception 'invalid_name'; end if;
  if p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_slug) not between 3 and 50 then raise exception 'invalid_slug'; end if;
  insert into public.establishments(name,slug,kind,phone,description,created_by)
  values(trim(p_name),p_slug,coalesce(nullif(trim(p_kind),''),'Restaurante'),coalesce(trim(p_phone),''),coalesce(trim(p_description),''),auth.uid()) returning id into new_id;
  insert into public.establishment_members(establishment_id,user_id,role) values(new_id,auth.uid(),'owner');
  return new_id;
end $$;
revoke all on function public.create_establishment(text,text,text,text,text) from public;
grant execute on function public.create_establishment(text,text,text,text,text) to authenticated;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 70),
  description text not null default '' check (char_length(description) <= 250),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, establishment_id),
  unique (establishment_id, name)
);
create index categories_public_order_idx on public.categories(establishment_id, is_active, sort_order);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  category_id uuid,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  price numeric(10,2) not null check (price > 0),
  promotional_price numeric(10,2) check (promotional_price is null or (promotional_price > 0 and promotional_price < price)),
  image_path text,
  is_available boolean not null default true,
  is_featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (category_id, establishment_id) references public.categories(id, establishment_id) on delete set null (category_id)
);
create index products_public_order_idx on public.products(establishment_id, category_id, is_available, sort_order);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$ begin new.updated_at = now(); return new; end $$;
create trigger establishments_touch_updated_at before update on public.establishments for each row execute function public.touch_updated_at();
create trigger products_touch_updated_at before update on public.products for each row execute function public.touch_updated_at();

alter table public.profiles enable row level security;
alter table public.establishments enable row level security;
alter table public.establishment_members enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;

create policy "profile owner reads profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profile owner updates profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "member reads establishment" on public.establishments for select to authenticated using (public.is_establishment_member(id));
create policy "public reads active establishment by slug" on public.establishments for select to anon, authenticated using (is_active);
create policy "admins update establishment" on public.establishments for update to authenticated using (public.can_manage_establishment(id)) with check (public.can_manage_establishment(id));
create policy "members read memberships" on public.establishment_members for select to authenticated using (public.is_establishment_member(establishment_id));
create policy "public reads active categories" on public.categories for select to anon, authenticated using (is_active and exists(select 1 from public.establishments e where e.id = establishment_id and e.is_active));
create policy "members manage categories" on public.categories for all to authenticated using (public.can_manage_establishment(establishment_id)) with check (public.can_manage_establishment(establishment_id));
create policy "public reads available products" on public.products for select to anon, authenticated using (is_available and exists(select 1 from public.establishments e where e.id = establishment_id and e.is_active));
create policy "members manage products" on public.products for all to authenticated using (public.can_manage_establishment(establishment_id)) with check (public.can_manage_establishment(establishment_id));

grant select, update on public.profiles to authenticated;
grant select, update on public.establishments to authenticated;
grant select on public.establishment_members to authenticated;
grant select, insert, update, delete on public.categories, public.products to authenticated;
grant select on public.establishments, public.categories, public.products to anon;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
create policy "public reads product images" on storage.objects for select to anon, authenticated using (bucket_id='product-images');
create policy "members upload images under their establishment" on storage.objects for insert to authenticated with check (
  bucket_id='product-images' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and public.can_manage_establishment(((storage.foldername(name))[1])::uuid)
);
create policy "members update images under their establishment" on storage.objects for update to authenticated using (
  bucket_id='product-images' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and public.can_manage_establishment(((storage.foldername(name))[1])::uuid)
) with check (
  bucket_id='product-images' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and public.can_manage_establishment(((storage.foldername(name))[1])::uuid)
);
create policy "members delete images under their establishment" on storage.objects for delete to authenticated using (
  bucket_id='product-images' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and public.can_manage_establishment(((storage.foldername(name))[1])::uuid)
);
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, full_name)
  values(new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), ''))
  on conflict (id) do update set full_name = excluded.full_name;
  return new;
end $$;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.handle_new_user();
