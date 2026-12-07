-- RAF Imóveis — estorno transacional de uma baixa confirmada.
-- O registro permanece no histórico; apenas fica marcado como voided.
create or replace function public.void_raf_payment(
  p_payment_id uuid,
  p_reason text
)
returns table(
  payment_id uuid,
  charge_id uuid,
  amount_cents integer,
  voided_at timestamptz,
  remaining_cents integer
)
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_payment public.raf_payments%rowtype;
  v_charge public.raf_charges%rowtype;
  v_confirmed bigint;
  v_reason text;
  v_voided_at timestamptz := now();
begin
  if not private.is_raf_admin() then
    raise exception using errcode = '42501', message = 'Apenas administradores podem estornar baixas.';
  end if;

  v_reason := btrim(coalesce(p_reason, ''));
  if length(v_reason) < 3 or length(v_reason) > 500 then
    raise exception using errcode = '22023', message = 'Informe um motivo de estorno entre 3 e 500 caracteres.';
  end if;

  select p.* into v_payment
    from public.raf_payments p
   where p.id = p_payment_id
     and p.workspace_id = '00000000-0000-0000-0000-000000000001'::uuid
   for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Baixa não encontrada.';
  end if;

  if v_payment.voided_at is not null then
    raise exception using errcode = 'P0002', message = 'Esta baixa já foi estornada.';
  end if;

  select c.* into v_charge
    from public.raf_charges c
   where c.id = v_payment.charge_id
     and c.workspace_id = v_payment.workspace_id
   for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Cobrança da baixa não encontrada.';
  end if;

  select coalesce(sum(p.amount_cents) filter (where p.voided_at is null), 0)::bigint
    into v_confirmed
    from public.raf_payments p
   where p.charge_id = v_charge.id
     and p.workspace_id = v_payment.workspace_id;

  update public.raf_payments
     set voided_at = v_voided_at,
         voided_by = (select auth.uid()),
         void_reason = v_reason
   where id = v_payment.id
     and voided_at is null;

  if not found then
    raise exception using errcode = 'P0002', message = 'Esta baixa já foi estornada em outra sessão.';
  end if;

  insert into public.raf_audit_log(
    workspace_id, actor_id, action, entity, entity_id, details
  )
  values (
    v_payment.workspace_id, (select auth.uid()),
    'payment.voided', 'payment', v_payment.id,
    jsonb_build_object(
      'charge_id', v_payment.charge_id,
      'amount_cents', v_payment.amount_cents,
      'reason', v_reason,
      'paid_on', v_payment.paid_on,
      'voided_at', v_voided_at
    )
  );

  return query
  select
    v_payment.id,
    v_payment.charge_id,
    v_payment.amount_cents,
    v_voided_at,
    greatest(
      0,
      v_charge.amount_cents - (v_confirmed - v_payment.amount_cents)
    )::integer;
end;
$$;

revoke all on function public.void_raf_payment(uuid, text) from public, anon;
grant execute on function public.void_raf_payment(uuid, text) to authenticated;
