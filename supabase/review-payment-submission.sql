-- Applied to Supabase project aixydlwwmmcsvfiuqfvs.
-- Review a tenant payment submission atomically. The caller must be an admin.
create or replace function public.review_raf_payment_submission(
  p_submission_id uuid,
  p_decision text,
  p_paid_on date default current_date,
  p_note text default null
)
returns table(
  submission_id uuid,
  payment_id uuid,
  charge_id uuid,
  amount_cents integer,
  remaining_cents integer,
  status text
)
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_submission public.raf_payment_submissions%rowtype;
  v_charge public.raf_charges%rowtype;
  v_confirmed bigint;
  v_payment_id uuid;
begin
  p_decision := lower(trim(p_decision));

  if not private.is_raf_admin() then
    raise exception using errcode = '42501', message = 'Apenas administradores podem revisar comprovantes.';
  end if;

  if p_decision not in ('accept', 'reject') then
    raise exception using errcode = '22023', message = 'Decisão de revisão inválida.';
  end if;

  select s.* into v_submission
    from public.raf_payment_submissions s
   where s.id = p_submission_id
     and s.workspace_id = '00000000-0000-0000-0000-000000000001'::uuid
     and s.status = 'pending'
   for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Comprovante inexistente ou já revisado.';
  end if;

  select c.* into v_charge
    from public.raf_charges c
   where c.id = v_submission.charge_id
     and c.workspace_id = v_submission.workspace_id
   for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Cobrança do comprovante não encontrada.';
  end if;

  select coalesce(sum(p.amount_cents), 0)::bigint into v_confirmed
    from public.raf_payments p
   where p.charge_id = v_charge.id
     and p.voided_at is null;

  if p_decision = 'accept' then
    if p_paid_on is null or p_paid_on > current_date then
      raise exception using errcode = '22023', message = 'A data efetiva não pode ser futura.';
    end if;

    if v_submission.amount_cents > (v_charge.amount_cents - v_confirmed) then
      raise exception using errcode = '22003', message = 'O comprovante excede o saldo aberto da cobrança.';
    end if;

    insert into public.raf_payments(
      workspace_id, charge_id, external_id, amount_cents, paid_on,
      created_by, confirmed_by, confirmed_at
    )
    values (
      v_submission.workspace_id, v_charge.id,
      'submission-' || v_submission.id::text,
      v_submission.amount_cents, p_paid_on,
      (select auth.uid()), (select auth.uid()), now()
    )
    returning id into v_payment_id;

    update public.raf_payment_submissions
       set status = 'accepted',
           reviewed_by = (select auth.uid()),
           reviewed_at = now(),
           review_note = p_note
     where id = v_submission.id;

    insert into public.raf_audit_log(
      workspace_id, actor_id, action, entity, entity_id, details
    )
    values (
      v_submission.workspace_id, (select auth.uid()),
      'payment_submission.accepted', 'payment_submission', v_submission.id,
      jsonb_build_object(
        'payment_id', v_payment_id,
        'charge_id', v_charge.id,
        'amount_cents', v_submission.amount_cents,
        'paid_on', p_paid_on
      )
    );
  else
    update public.raf_payment_submissions
       set status = 'rejected',
           reviewed_by = (select auth.uid()),
           reviewed_at = now(),
           review_note = p_note
     where id = v_submission.id;

    insert into public.raf_audit_log(
      workspace_id, actor_id, action, entity, entity_id, details
    )
    values (
      v_submission.workspace_id, (select auth.uid()),
      'payment_submission.rejected', 'payment_submission', v_submission.id,
      jsonb_build_object(
        'charge_id', v_charge.id,
        'amount_cents', v_submission.amount_cents
      )
    );
  end if;

  return query
  select
    v_submission.id,
    v_payment_id,
    v_charge.id,
    v_submission.amount_cents,
    case
      when p_decision = 'accept'
        then (v_charge.amount_cents - v_confirmed - v_submission.amount_cents)::integer
      else (v_charge.amount_cents - v_confirmed)::integer
    end,
    p_decision;
end;
$$;

revoke all on function public.review_raf_payment_submission(uuid, text, date, text) from public, anon;
grant execute on function public.review_raf_payment_submission(uuid, text, date, text) to authenticated;
