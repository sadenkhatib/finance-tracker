-- Which pipeline layer chose each transaction's category, so we can measure
-- how much is handled for free versus sent to the LLM.
alter table public.transactions
  add column category_source text not null default 'default'
  check (category_source in ('correction', 'bank', 'keyword', 'sign', 'cache', 'llm', 'default', 'manual'));
