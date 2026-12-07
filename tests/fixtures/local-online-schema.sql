-- Local-only schema for the mobile acceptance job.
-- This file is copied into a temporary Supabase project by CI and is never used
-- by the production project or the GitHub Pages deployment.
create extension if not exists pgcrypto;
create schema if not exists private;

create table public.raf_workspaces (
  id uuid primary key,
  name text not null,
  created_at timestamptz not null default now()
);

create table public.raf_properties (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.raf_workspaces(id),
  external_id text,
  unit text not null,
  occupancy text not null default 'unknown',
  rent_cents integer not null default 0,
  due_day integer,
  tenant_name text,
  tenant_document text,
  tenant_phone text,
  tenant_email text,
  lease_start date,
  lease_end date,
  deposit_cents integer not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, external_id)
);

create table public.raf_contracts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.raf_workspaces(id),
  property_id uuid not null references public.raf_properties(id),
  external_id text,
  tenant_user_id uuid not null references auth.users(id),
  tenant_name text not null default '',
  tenant_email text,
  start_date date,
  end_date date,
  deposit_cents integer not null default 0,
  notes text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, external_id)
);

create table public.raf_memberships (
  workspace_id uuid not null references public.raf_workspaces(id),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','tenant')),
  contract_id uuid references public.raf_contracts(id),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table public.raf_charges (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.raf_workspaces(id),
  contract_id uuid references public.raf_contracts(id),
  property_id uuid references public.raf_properties(id),
  external_id text,
  category text not null check (category in ('rent','income','expense')),
  competence date not null,
  due_date date not null,
  description text not null,
  amount_cents integer not null check (amount_cents > 0),
  created_by uuid references auth.users(id),
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, external_id)
);

create table public.raf_payments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.raf_workspaces(id),
  charge_id uuid not null references public.raf_charges(id),
  external_id text,
  amount_cents integer not null check (amount_cents > 0),
  paid_on date not null,
  created_by uuid references auth.users(id),
  confirmed_by uuid references auth.users(id),
  confirmed_at timestamptz,
  voided_at timestamptz,
  voided_by uuid references auth.users(id),
  void_reason text,
  created_at timestamptz not null default now(),
  unique (workspace_id, external_id)
);

create table public.raf_payment_submissions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.raf_workspaces(id),
  charge_id uuid not null references public.raf_charges(id),
  submitted_by uuid not null references auth.users(id),
  amount_cents integer not null check (amount_cents > 0),
  attachment_path text,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text
);

create table public.raf_attachments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.raf_workspaces(id),
  contract_id uuid references public.raf_contracts(id),
  charge_id uuid references public.raf_charges(id),
  external_id text,
  storage_path text not null,
  original_name text not null,
  mime_type text not null,
  size_bytes integer not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (workspace_id, external_id)
);

create table public.raf_pix_config (
  workspace_id uuid primary key references public.raf_workspaces(id),
  mode text not null check (mode in ('demo','real')),
  key_type text not null,
  pix_key text not null,
  beneficiary_name text not null,
  city text not null,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table public.raf_import_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.raf_workspaces(id),
  source text not null,
  source_fingerprint text not null,
  status text not null,
  counts jsonb not null default '{}'::jsonb,
  started_by uuid references auth.users(id),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (workspace_id, source, source_fingerprint)
);

create table public.raf_audit_log (
  id bigint generated by default as identity primary key,
  workspace_id uuid not null references public.raf_workspaces(id),
  actor_id uuid references auth.users(id),
  action text not null,
  entity text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index raf_contracts_property_idx on public.raf_contracts(workspace_id, property_id);
create index raf_charges_contract_idx on public.raf_charges(workspace_id, contract_id);
create index raf_payments_charge_idx on public.raf_payments(workspace_id, charge_id);
create index raf_submissions_charge_idx on public.raf_payment_submissions(workspace_id, charge_id);
create index raf_submissions_user_idx on public.raf_payment_submissions(workspace_id, submitted_by);

create or replace function private.is_raf_admin()
returns boolean
language sql stable security definer
set search_path = public, pg_catalog
as $$
  select exists (
    select 1 from public.raf_memberships m
    where m.workspace_id = '00000000-0000-0000-0000-000000000001'::uuid
      and m.user_id = auth.uid()
      and m.role = 'admin'
  );
$$;

create or replace function private.is_raf_tenant_for(p_contract_id uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_catalog
as $$
  select exists (
    select 1 from public.raf_memberships m
    where m.workspace_id = '00000000-0000-0000-0000-000000000001'::uuid
      and m.user_id = auth.uid()
      and m.role = 'tenant'
      and m.contract_id = p_contract_id
  );
$$;

grant usage on schema public, private to anon, authenticated;
grant execute on function private.is_raf_admin() to anon, authenticated;
grant execute on function private.is_raf_tenant_for(uuid) to anon, authenticated;

alter table public.raf_workspaces enable row level security;
alter table public.raf_properties enable row level security;
alter table public.raf_contracts enable row level security;
alter table public.raf_memberships enable row level security;
alter table public.raf_charges enable row level security;
alter table public.raf_payments enable row level security;
alter table public.raf_payment_submissions enable row level security;
alter table public.raf_attachments enable row level security;
alter table public.raf_pix_config enable row level security;
alter table public.raf_import_runs enable row level security;
alter table public.raf_audit_log enable row level security;

grant select on all tables in schema public to authenticated;

create policy raf_workspace_admin on public.raf_workspaces
  for all to authenticated using (private.is_raf_admin()) with check (private.is_raf_admin());

create policy raf_properties_admin on public.raf_properties
  for all to authenticated using (private.is_raf_admin()) with check (private.is_raf_admin());
create policy raf_properties_tenant_read on public.raf_properties
  for select to authenticated using (
    exists (
      select 1 from public.raf_contracts c
      where c.property_id = raf_properties.id
        and private.is_raf_tenant_for(c.id)
    )
  );

create policy raf_contracts_admin on public.raf_contracts
  for all to authenticated using (private.is_raf_admin()) with check (private.is_raf_admin());
create policy raf_contracts_tenant_read on public.raf_contracts
  for select to authenticated using (private.is_raf_tenant_for(id));

create policy raf_memberships_admin on public.raf_memberships
  for all to authenticated using (private.is_raf_admin()) with check (private.is_raf_admin());
create policy raf_memberships_self_read on public.raf_memberships
  for select to authenticated using (user_id = auth.uid() or private.is_raf_admin());

create policy raf_charges_admin on public.raf_charges
  for all to authenticated using (private.is_raf_admin()) with check (private.is_raf_admin());
create policy raf_charges_tenant_read on public.raf_charges
  for select to authenticated using (contract_id is not null and private.is_raf_tenant_for(contract_id));

create policy raf_payments_admin on public.raf_payments
  for all to authenticated using (private.is_raf_admin()) with check (private.is_raf_admin());
create policy raf_payments_tenant_read on public.raf_payments
  for select to authenticated using (
    exists (
      select 1 from public.raf_charges c
      where c.id = raf_payments.charge_id
        and c.contract_id is not null
        and private.is_raf_tenant_for(c.contract_id)
    )
  );

create policy raf_submissions_admin on public.raf_payment_submissions
  for all to authenticated using (private.is_raf_admin()) with check (private.is_raf_admin());
create policy raf_submissions_tenant_read on public.raf_payment_submissions
  for select to authenticated using (
    submitted_by = auth.uid()
    and exists (
      select 1 from public.raf_charges c
      where c.id = raf_payment_submissions.charge_id
        and c.contract_id is not null
        and private.is_raf_tenant_for(c.contract_id)
    )
  );
create policy raf_submissions_tenant_insert on public.raf_payment_submissions
  for insert to authenticated with check (
    submitted_by = auth.uid()
    and exists (
      select 1 from public.raf_charges c
      where c.id = raf_payment_submissions.charge_id
        and c.contract_id is not null
        and private.is_raf_tenant_for(c.contract_id)
    )
  );

create policy raf_attachments_admin on public.raf_attachments
  for all to authenticated using (private.is_raf_admin()) with check (private.is_raf_admin());
create policy raf_attachments_tenant_read on public.raf_attachments
  for select to authenticated using (
    (contract_id is not null and private.is_raf_tenant_for(contract_id))
    or exists (
      select 1 from public.raf_charges c
      where c.id = raf_attachments.charge_id
        and c.contract_id is not null
        and private.is_raf_tenant_for(c.contract_id)
    )
  );

create policy raf_pix_admin on public.raf_pix_config
  for all to authenticated using (private.is_raf_admin()) with check (private.is_raf_admin());
create policy raf_pix_tenant_read on public.raf_pix_config
  for select to authenticated using (
    exists (
      select 1 from public.raf_memberships m
      where m.workspace_id = raf_pix_config.workspace_id
        and m.user_id = auth.uid()
        and m.role = 'tenant'
    )
  );

create policy raf_import_admin on public.raf_import_runs
  for all to authenticated using (private.is_raf_admin()) with check (private.is_raf_admin());

create policy raf_audit_admin_read on public.raf_audit_log
  for select to authenticated using (private.is_raf_admin());
create policy raf_audit_admin_insert on public.raf_audit_log
  for insert to authenticated with check (private.is_raf_admin() and actor_id = auth.uid());


-- RPCs abaixo existem apenas no Supabase descartável do aceite. Elas reproduzem
-- a confirmação administrativa e o estorno usados pela interface, sem tocar no
-- projeto remoto.
create or replace function public.review_raf_payment_submission(
  p_submission_id uuid,
  p_decision text,
  p_paid_on date default null,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_catalog
as $$
declare
  submission_row public.raf_payment_submissions;
  charge_row public.raf_charges;
  payment_row public.raf_payments;
  paid_total integer;
begin
  if not private.is_raf_admin() then
    raise exception 'not authorized';
  end if;

  select * into submission_row
    from public.raf_payment_submissions
   where id = p_submission_id
   for update;

  if not found then
    raise exception 'submission not found';
  end if;

  if p_decision = 'reject' then
    update public.raf_payment_submissions
       set status = 'rejected',
           reviewed_by = auth.uid(),
           reviewed_at = now(),
           review_note = nullif(trim(coalesce(p_note, '')), '')
     where id = submission_row.id;
    return jsonb_build_object('status', 'rejected', 'submission_id', submission_row.id);
  end if;

  if p_decision <> 'accept' then
    raise exception 'invalid decision';
  end if;

  if p_paid_on is null then
    raise exception 'paid date required';
  end if;

  select * into charge_row
    from public.raf_charges
   where id = submission_row.charge_id
   for update;

  if not found then
    raise exception 'charge not found';
  end if;

  select coalesce(sum(amount_cents), 0) into paid_total
    from public.raf_payments
   where charge_id = charge_row.id
     and voided_at is null;

  if paid_total + submission_row.amount_cents > charge_row.amount_cents then
    raise exception 'payment exceeds charge balance';
  end if;

  select * into payment_row
    from public.raf_payments
   where workspace_id = submission_row.workspace_id
     and external_id = 'submission-' || submission_row.id
   limit 1;

  if payment_row.id is null then
    insert into public.raf_payments (
      workspace_id, charge_id, external_id, amount_cents, paid_on,
      created_by, confirmed_by, confirmed_at
    ) values (
      submission_row.workspace_id, submission_row.charge_id,
      'submission-' || submission_row.id, submission_row.amount_cents,
      p_paid_on, auth.uid(), auth.uid(), now()
    )
    returning * into payment_row;
  end if;

  update public.raf_payment_submissions
     set status = 'accepted',
         reviewed_by = auth.uid(),
         reviewed_at = now(),
         review_note = nullif(trim(coalesce(p_note, '')), '')
   where id = submission_row.id;

  return jsonb_build_object(
    'status', 'accepted',
    'submission_id', submission_row.id,
    'payment_id', payment_row.id
  );
end;
$$;

create or replace function public.void_raf_payment(
  p_payment_id uuid,
  p_reason text
)
returns setof public.raf_payments
language plpgsql
security definer
set search_path = public, private, pg_catalog
as $$
declare
  payment_row public.raf_payments;
begin
  if not private.is_raf_admin() then
    raise exception 'not authorized';
  end if;

  if length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'void reason required';
  end if;

  select * into payment_row
    from public.raf_payments
   where id = p_payment_id
   for update;

  if not found then
    raise exception 'payment not found';
  end if;

  if payment_row.voided_at is not null then
    raise exception 'payment already voided';
  end if;

  update public.raf_payments
     set voided_at = now(),
         voided_by = auth.uid(),
         void_reason = trim(p_reason)
   where id = payment_row.id
   returning * into payment_row;

  return next payment_row;
end;
$$;

grant execute on function public.review_raf_payment_submission(uuid, text, date, text) to authenticated;
grant execute on function public.void_raf_payment(uuid, text) to authenticated;
