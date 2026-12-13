-- Mobile Stock & Profit/Loss ERP Schema for Supabase PostgreSQL
create extension if not exists "pgcrypto";

create type partner_name as enum ('BILAL', 'USAMA', 'RANA');
create type batch_status as enum ('ONGOING', 'CLOSED');
create type item_status as enum ('AVAILABLE', 'PARTIAL_PAID', 'SOLD');

create table if not exists public.batches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status batch_status not null default 'ONGOING',
  rollover_unsold_count integer not null default 0,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches(id) on delete cascade,
  origin_batch_id uuid references public.batches(id),
  model_name text not null,
  imei_1 text,
  imei_2 text,
  notes text,
  buying_price bigint not null check (buying_price >= 0),
  status item_status not null default 'AVAILABLE',
  created_at timestamptz not null default now()
);

create index if not exists idx_inventory_batch_status on public.inventory_items(batch_id, status);

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null unique references public.inventory_items(id) on delete cascade,
  batch_id uuid not null references public.batches(id) on delete restrict,
  sold_by partner_name not null,
  customer_note text,
  agreed_price bigint not null check (agreed_price >= 0),
  total_paid bigint not null check (total_paid >= 0 and total_paid <= agreed_price),
  is_fully_paid boolean generated always as (total_paid = agreed_price) stored,
  sold_at timestamptz not null default now()
);

create table if not exists public.sale_payments (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  amount bigint not null check (amount > 0),
  recorded_by partner_name not null,
  note text,
  paid_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  amount bigint not null check (amount > 0),
  recorded_by text not null,
  note text,
  incurred_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor partner_name not null,
  action text not null,
  details text not null,
  created_at timestamptz not null default now()
);

create or replace function public.sync_sale_payment()
returns trigger as $$
declare
  v_total bigint;
  v_agreed bigint;
  v_item_id uuid;
begin
  select coalesce(sum(amount), 0) into v_total
  from public.sale_payments
  where sale_id = new.sale_id;

  update public.sales
  set total_paid = v_total
  where id = new.sale_id
  returning agreed_price, item_id into v_agreed, v_item_id;

  update public.inventory_items
  set status = case when v_total >= v_agreed then 'SOLD'::item_status else 'PARTIAL_PAID'::item_status end
  where id = v_item_id;

  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_sync_sale_payment on public.sale_payments;
create trigger trg_sync_sale_payment
after insert or update on public.sale_payments
for each row execute function public.sync_sale_payment();

create or replace function public.record_sale(
  p_item_id uuid,
  p_sold_by partner_name,
  p_agreed_price bigint,
  p_initial_paid bigint,
  p_customer_note text default null
) returns uuid as $$
declare
  v_batch_id uuid;
  v_status item_status;
  v_sale_id uuid;
begin
  select batch_id, status into v_batch_id, v_status
  from public.inventory_items
  where id = p_item_id
  for update;

  if not found then
    raise exception 'MODEL_NOT_FOUND';
  end if;

  if v_status <> 'AVAILABLE' then
    raise exception 'ITEM_ALREADY_SOLD_OR_LOCKED';
  end if;

  if p_initial_paid < 0 or p_initial_paid > p_agreed_price then
    raise exception 'INVALID_PAYMENT_AMOUNT';
  end if;

  insert into public.sales (item_id, batch_id, sold_by, agreed_price, total_paid, customer_note)
  values (p_item_id, v_batch_id, p_sold_by, p_agreed_price, p_initial_paid, p_customer_note)
  returning id into v_sale_id;

  if p_initial_paid > 0 then
    insert into public.sale_payments (sale_id, amount, recorded_by, note)
    values (v_sale_id, p_initial_paid, p_sold_by, 'Initial sale payment');
  else
    update public.inventory_items set status = 'PARTIAL_PAID' where id = p_item_id;
  end if;

  return v_sale_id;
end;
$$ language plpgsql security definer;

alter table public.batches enable row level security;
alter table public.inventory_items enable row level security;
alter table public.sales enable row level security;
alter table public.sale_payments enable row level security;
alter table public.expenses enable row level security;
alter table public.audit_logs enable row level security;
