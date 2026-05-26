-- Quotation Analytics & Auto-Fill Dashboard schema
-- Run this in the Supabase SQL editor.

create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- PROJECTS
-- ---------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  project_name text not null,
  client_name text,
  quotation_date date,
  status text not null default 'pending' check (status in ('won','lost','pending')),
  total_quoted_amount numeric(14,2) default 0,
  total_cost_amount  numeric(14,2) default 0,
  competitor_amount  numeric(14,2),
  profit_loss numeric(14,2) generated always as (
    coalesce(total_quoted_amount,0) - coalesce(total_cost_amount,0)
  ) stored,
  margin_percent numeric(8,2) generated always as (
    case
      when coalesce(total_quoted_amount,0) = 0 then 0
      else round(
        ((coalesce(total_quoted_amount,0) - coalesce(total_cost_amount,0))
         / nullif(total_quoted_amount,0)) * 100, 2)
    end
  ) stored,
  notes text,
  source_file text,
  created_at timestamptz default now()
);

create index if not exists idx_projects_status on public.projects(status);
create index if not exists idx_projects_client on public.projects(client_name);
create index if not exists idx_projects_date   on public.projects(quotation_date);

-- ---------------------------------------------------------------------------
-- QUOTATION ITEMS
-- ---------------------------------------------------------------------------
create table if not exists public.quotation_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  item_description text not null,
  unit text,
  quantity numeric(14,4) default 0,
  supply_rate numeric(14,4) default 0,
  erection_rate numeric(14,4) default 0,
  total_rate numeric(14,4) generated always as (
    coalesce(supply_rate,0) + coalesce(erection_rate,0)
  ) stored,
  supply_amount numeric(16,2) generated always as (
    coalesce(supply_rate,0) * coalesce(quantity,0)
  ) stored,
  erection_amount numeric(16,2) generated always as (
    coalesce(erection_rate,0) * coalesce(quantity,0)
  ) stored,
  total_amount numeric(16,2) generated always as (
    (coalesce(supply_rate,0) + coalesce(erection_rate,0)) * coalesce(quantity,0)
  ) stored,
  item_category text,
  section_code text,
  sl_no text,
  created_at timestamptz default now()
);

create index if not exists idx_items_project on public.quotation_items(project_id);
create index if not exists idx_items_desc    on public.quotation_items using gin (item_description gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- RATE DATABASE
-- ---------------------------------------------------------------------------
create table if not exists public.rate_database (
  id uuid primary key default gen_random_uuid(),
  item_description text not null,
  normalized_item_description text not null unique,
  unit text,
  avg_supply_rate    numeric(14,4) default 0,
  avg_erection_rate  numeric(14,4) default 0,
  min_supply_rate    numeric(14,4) default 0,
  max_supply_rate    numeric(14,4) default 0,
  min_erection_rate  numeric(14,4) default 0,
  max_erection_rate  numeric(14,4) default 0,
  last_supply_rate   numeric(14,4) default 0,
  last_erection_rate numeric(14,4) default 0,
  usage_count integer default 0,
  last_used_date date,
  item_category text,
  last_project_id uuid references public.projects(id) on delete set null,
  updated_at timestamptz default now()
);

create index if not exists idx_rate_norm  on public.rate_database using gin (normalized_item_description gin_trgm_ops);
create index if not exists idx_rate_desc  on public.rate_database using gin (item_description gin_trgm_ops);
create index if not exists idx_rate_cat   on public.rate_database(item_category);

-- ---------------------------------------------------------------------------
-- RPC: fuzzy lookup against the rate database
-- ---------------------------------------------------------------------------
create or replace function public.match_rate(query_text text, threshold float default 0.2, max_results int default 3)
returns table (
  id uuid,
  item_description text,
  normalized_item_description text,
  unit text,
  avg_supply_rate numeric,
  avg_erection_rate numeric,
  min_supply_rate numeric,
  max_supply_rate numeric,
  last_supply_rate numeric,
  last_erection_rate numeric,
  usage_count int,
  last_used_date date,
  item_category text,
  last_project_id uuid,
  similarity_score real
) language sql stable as $$
  select r.id,
         r.item_description,
         r.normalized_item_description,
         r.unit,
         r.avg_supply_rate,
         r.avg_erection_rate,
         r.min_supply_rate,
         r.max_supply_rate,
         r.last_supply_rate,
         r.last_erection_rate,
         r.usage_count,
         r.last_used_date,
         r.item_category,
         r.last_project_id,
         similarity(r.normalized_item_description, query_text) as similarity_score
  from public.rate_database r
  where similarity(r.normalized_item_description, query_text) >= threshold
  order by similarity_score desc
  limit max_results;
$$;

-- Convenience aggregated view for analytics
create or replace view public.v_project_summary as
select
  p.id,
  p.project_name,
  p.client_name,
  p.quotation_date,
  p.status,
  p.total_quoted_amount,
  p.total_cost_amount,
  p.competitor_amount,
  p.profit_loss,
  p.margin_percent,
  date_trunc('month', p.quotation_date) as quotation_month
from public.projects p;
