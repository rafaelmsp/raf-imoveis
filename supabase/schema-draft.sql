-- RAF Imóveis: proposta inicial de schema. NÃO aplicada.
-- Revisar e testar em projeto dedicado antes de produção.
begin;
create table public.properties (
 id uuid primary key default gen_random_uuid(),
 name text not null check (length(trim(name))>0),
 created_at timestamptz not null default now()
);
create table public.memberships (
 property_id uuid not null references public.properties(id),
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role in ('admin','viewer')),
 primary key(property_id,user_id)
);
create table public.apartments (
 id uuid primary key default gen_random_uuid(),
 property_id uuid not null references public.properties(id),
 unit text not null, occupied boolean not null default false,
 rent numeric(14,2) not null default 0 check(rent>=0),
 due_day int check(due_day between 1 and 31),
 unique(property_id,unit), unique(property_id,id)
);
create table public.entries (
 id uuid primary key default gen_random_uuid(),
 property_id uuid not null references public.properties(id),
 apartment_id uuid,
 kind text not null check(kind in ('income','expense')),
 category text not null, description text not null,
 competence date not null check(extract(day from competence)=1),
 due_date date not null,
 amount numeric(14,2) not null check(amount>0),
 created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 cancelled_at timestamptz,
 foreign key(property_id,apartment_id) references public.apartments(property_id,id),
 unique(property_id,id)
);
create unique index entries_monthly_rent_unique on public.entries(property_id,apartment_id,competence) where category='rent' and kind='income' and cancelled_at is null;
create table public.settlements (
 id uuid primary key default gen_random_uuid(),
 property_id uuid not null,
 entry_id uuid not null,
 amount numeric(14,2) not null check(amount>0),
 paid_on date not null,
 created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 foreign key(property_id,entry_id) references public.entries(property_id,id)
);
create index entries_month_idx on public.entries(property_id,competence);
create index settlements_entry_idx on public.settlements(property_id,entry_id);
create table public.rafael_statements (
 id uuid primary key default gen_random_uuid(),
 property_id uuid not null references public.properties(id),
 competence date not null check(extract(day from competence)=1),
 notes text not null default '',
 unique(property_id,competence), unique(property_id,id)
);
create table public.rafael_statement_items (
 id uuid primary key default gen_random_uuid(),
 property_id uuid not null,
 statement_id uuid not null,
 entry_id uuid,
 kind text not null check(kind in ('expense','funding','advance','reimbursement')),
 description text not null,
 amount numeric(14,2) not null check(amount>0),
 movement_date date not null,
 foreign key(property_id,statement_id) references public.rafael_statements(property_id,id),
 foreign key(property_id,entry_id) references public.entries(property_id,id),
 check(kind<>'expense' or entry_id is not null),
 unique(property_id,entry_id)
);
alter table public.memberships enable row level security;
revoke all on public.memberships from anon,authenticated;
grant select on public.memberships to authenticated;
create policy own_membership on public.memberships for select to authenticated using(user_id=(select auth.uid()));
-- Cada tabela consulta apenas o próprio vínculo do usuário, sem recursão.
do $$
declare t text; col text;
begin
 foreach t in array array['properties','apartments','entries','settlements','rafael_statements','rafael_statement_items'] loop
 col := case when t='properties' then 'id' else 'property_id' end;
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon,authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy member_read on public.%I for select to authenticated using (exists(select 1 from public.memberships m where m.property_id=%I.%I and m.user_id=(select auth.uid())))',t,t,col);
 end loop;
end $$;
-- Inicialmente nenhum usuário web pode gravar. As operações de escrita serão
-- liberadas apenas após implementação de RPCs transacionais, limites de pagamentos,
-- fechamento, auditoria, validação de administrador e testes RLS.
commit;
