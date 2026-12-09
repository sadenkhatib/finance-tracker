-- Clarity schema: per-user transactions, corrections and budgets,
-- plus a shared merchant → category cache for the categorisation pipeline.

create table public.transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date        date not null,
  description text not null,
  merchant    text not null,
  amount      numeric(12, 2) not null,
  currency    text not null default 'USD',
  category    text not null check (category in (
                'Groceries', 'Dining', 'Transport', 'Entertainment', 'Subscriptions',
                'Shopping', 'Health', 'Travel', 'Utilities', 'Income', 'Other')),
  corrected   boolean not null default false,
  source      text not null default 'upload' check (source in ('upload', 'manual')),
  hash        text not null,
  created_at  timestamptz not null default now(),
  unique (user_id, hash)
);

create index transactions_user_date_idx on public.transactions (user_id, date desc);
create index transactions_user_merchant_idx on public.transactions (user_id, lower(merchant));

create table public.corrections (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  merchant_key text not null,
  category     text not null check (category in (
                 'Groceries', 'Dining', 'Transport', 'Entertainment', 'Subscriptions',
                 'Shopping', 'Health', 'Travel', 'Utilities', 'Income', 'Other')),
  updated_at   timestamptz not null default now(),
  primary key (user_id, merchant_key)
);

create table public.budgets (
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category      text not null check (category in (
                  'Groceries', 'Dining', 'Transport', 'Entertainment', 'Subscriptions',
                  'Shopping', 'Health', 'Travel', 'Utilities', 'Income', 'Other')),
  monthly_limit numeric(12, 2) not null check (monthly_limit >= 0),
  updated_at    timestamptz not null default now(),
  primary key (user_id, category)
);

-- Shared across users: merchant strings only, never amounts or user data.
-- Readable by signed-in users; written only by the backend's service role.
create table public.merchant_cache (
  merchant_key text primary key,
  category     text not null,
  source       text not null,
  created_at   timestamptz not null default now()
);

alter table public.transactions   enable row level security;
alter table public.corrections    enable row level security;
alter table public.budgets        enable row level security;
alter table public.merchant_cache enable row level security;

-- Owner-only access. (select auth.uid()) is evaluated once per query, not per row.
create policy "own transactions" on public.transactions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own corrections" on public.corrections
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own budgets" on public.budgets
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "read merchant cache" on public.merchant_cache
  for select to authenticated
  using (true);
