-- Add the Giving category (donations, charity, places of worship).
-- Only widens the allowed values; existing rows are untouched.

alter table public.transactions drop constraint transactions_category_check;
alter table public.transactions add constraint transactions_category_check
  check (category in (
    'Groceries', 'Dining', 'Transport', 'Entertainment', 'Subscriptions',
    'Shopping', 'Health', 'Travel', 'Utilities', 'Giving', 'Income', 'Other'));

alter table public.corrections drop constraint corrections_category_check;
alter table public.corrections add constraint corrections_category_check
  check (category in (
    'Groceries', 'Dining', 'Transport', 'Entertainment', 'Subscriptions',
    'Shopping', 'Health', 'Travel', 'Utilities', 'Giving', 'Income', 'Other'));

alter table public.budgets drop constraint budgets_category_check;
alter table public.budgets add constraint budgets_category_check
  check (category in (
    'Groceries', 'Dining', 'Transport', 'Entertainment', 'Subscriptions',
    'Shopping', 'Health', 'Travel', 'Utilities', 'Giving', 'Income', 'Other'));
