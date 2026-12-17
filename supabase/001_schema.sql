-- JMF CAPITAL: esquema inicial. Ejecutar una sola vez en Supabase SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.organizations(id uuid primary key default gen_random_uuid(),name text not null,created_at timestamptz default now());
create table if not exists public.profiles(id uuid primary key references auth.users(id) on delete cascade,organization_id uuid references public.organizations(id),full_name text not null,role text not null check(role in ('owner','admin')),created_at timestamptz default now());
create or replace function public.my_org() returns uuid language sql stable security definer set search_path=public as $$ select organization_id from public.profiles where id=auth.uid() $$;
create or replace function public.my_role() returns text language sql stable security definer set search_path=public as $$ select role from public.profiles where id=auth.uid() $$;
create table if not exists public.clients(id uuid primary key default gen_random_uuid(),organization_id uuid not null default public.my_org(),full_name text not null,phone text,dni text,address text,notes text,created_at timestamptz default now());
create table if not exists public.loans(id uuid primary key default gen_random_uuid(),organization_id uuid not null default public.my_org(),client_id uuid not null references public.clients(id),code text,principal numeric(12,2) not null check(principal>0),interest_rate numeric(6,2) default 20,total_amount numeric(12,2) not null check(total_amount>0),installment_amount numeric(12,2),frequency text,start_date date,due_date date,status text not null default 'active',notes text,created_at timestamptz default now());
create table if not exists public.payments(id uuid primary key default gen_random_uuid(),organization_id uuid not null default public.my_org(),loan_id uuid not null references public.loans(id),amount numeric(12,2) not null check(amount>0),paid_at date default current_date,method text,notes text,created_at timestamptz default now());
create table if not exists public.juntas(id uuid primary key default gen_random_uuid(),organization_id uuid not null default public.my_org(),name text not null,contribution_amount numeric(12,2) not null,participant_count integer default 0,start_date date,status text default 'active',created_at timestamptz default now());
create table if not exists public.junta_participants(id uuid primary key default gen_random_uuid(),organization_id uuid not null default public.my_org(),junta_id uuid not null references public.juntas(id) on delete cascade,slot_number integer,full_name text not null,phone text,created_at timestamptz default now());
create table if not exists public.junta_contributions(id uuid primary key default gen_random_uuid(),organization_id uuid not null default public.my_org(),junta_id uuid not null references public.juntas(id),participant_id uuid references public.junta_participants(id),amount numeric(12,2) not null,paid_at date default current_date,round_number integer,created_at timestamptz default now());
create table if not exists public.panderos(id uuid primary key default gen_random_uuid(),organization_id uuid not null default public.my_org(),name text not null,contribution_amount numeric(12,2) not null,prize_amount numeric(12,2) not null,frequency text,status text default 'active',created_at timestamptz default now());
create table if not exists public.cash_movements(id uuid primary key default gen_random_uuid(),organization_id uuid not null default public.my_org(),movement_type text not null check(movement_type in ('income','expense','capital')),category text,description text not null,amount numeric(12,2) not null check(amount>0),movement_date date default current_date,account text default 'BIM',created_at timestamptz default now());
create table if not exists public.audit_log(id uuid primary key default gen_random_uuid(),organization_id uuid not null default public.my_org(),actor uuid default auth.uid(),action text not null,table_name text,record_id uuid,details jsonb,created_at timestamptz default now());
-- RLS: todos los datos quedan aislados por organización. El owner solo consulta; admin modifica.
do $$ declare t text; begin foreach t in array array['clients','loans','payments','juntas','junta_participants','junta_contributions','panderos','cash_movements','audit_log'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('drop policy if exists read_org on public.%I',t);
 execute format('create policy read_org on public.%I for select to authenticated using (organization_id=public.my_org())',t);
 execute format('drop policy if exists admin_insert on public.%I',t);
 execute format('create policy admin_insert on public.%I for insert to authenticated with check (organization_id=public.my_org() and public.my_role()=''admin'')',t);
 execute format('drop policy if exists admin_update on public.%I',t);
 execute format('create policy admin_update on public.%I for update to authenticated using (organization_id=public.my_org() and public.my_role()=''admin'') with check (organization_id=public.my_org() and public.my_role()=''admin'')',t);
 execute format('drop policy if exists admin_delete on public.%I',t);
 execute format('create policy admin_delete on public.%I for delete to authenticated using (organization_id=public.my_org() and public.my_role()=''admin'')',t);
 end loop; end $$;
alter table public.profiles enable row level security;
drop policy if exists profile_read_self on public.profiles;
create policy profile_read_self on public.profiles for select to authenticated using(id=auth.uid());
-- La creación de organizaciones/perfiles iniciales debe hacerse desde el panel SQL por el propietario del proyecto.
