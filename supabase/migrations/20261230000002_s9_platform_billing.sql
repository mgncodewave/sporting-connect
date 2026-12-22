-- Sprint S9 — Facturation de la plateforme : facture calculée côté serveur, paiement enregistré une seule fois.
-- L'appel à l'agrégateur Mobile Money reste côté serveur ; seul le webhook signé (clé secrète) enregistre un paiement.

create sequence private.platform_invoice_seq;

alter table public.platform_invoices
  add column plan_id uuid references public.plans (id),
  add column billing_cycle text check (billing_cycle in ('monthly', 'yearly'));
create index platform_invoices_plan_idx on public.platform_invoices (plan_id);
create unique index platform_invoices_one_open_uq on public.platform_invoices (organization_id) where status = 'open';

-- Demande de changement de formule : le prix vient de la base, jamais du client. Une seule facture ouverte.
create function public.request_plan_change(p_org uuid, p_plan uuid, p_cycle text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_user(); pl public.plans; sub uuid; amt numeric; v_id uuid;
begin
  if not private.has_permission(p_org, 'organization.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_cycle not in ('monthly', 'yearly') then raise exception 'invalid cycle' using errcode = '22023'; end if;
  select * into pl from public.plans where id = p_plan and is_public;
  amt := case p_cycle when 'monthly' then pl.price_monthly else pl.price_yearly end;
  if pl.id is null or amt is null or amt <= 0 or pl.currency_code is null then
    raise exception 'price not set' using errcode = '22023';
  end if;
  select id into sub from public.subscriptions where organization_id = p_org and status <> 'canceled';
  update public.platform_invoices set status = 'void' where organization_id = p_org and status = 'open';
  insert into public.platform_invoices (organization_id, subscription_id, number, amount, currency_code, issued_on,
    due_on, plan_id, billing_cycle)
  values (p_org, sub, 'SC-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('private.platform_invoice_seq')::text, 6, '0'),
    amt, pl.currency_code, current_date, current_date + 7, pl.id, p_cycle)
  returning id into v_id;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (p_org, uid, 'billing.invoice_issued', 'platform_invoice', v_id);
  return v_id;
end;
$$;

-- Webhook de l'agrégateur (clé secrète uniquement) : idempotent par (moyen, référence), montant exact exigé.
create function public.record_platform_payment(p_invoice uuid, p_method text, p_provider_ref text, p_amount numeric)
returns text
language plpgsql security definer set search_path = '' as $$
declare inv public.platform_invoices;
begin
  if p_provider_ref is null or btrim(p_provider_ref) = '' then
    raise exception 'missing reference' using errcode = '22023';
  end if;
  if exists (select 1 from public.platform_payments where method = p_method and provider_ref = p_provider_ref) then
    return 'duplicate';
  end if;
  select * into inv from public.platform_invoices where id = p_invoice for update;
  if inv.id is null or inv.status <> 'open' then return 'ignored'; end if;
  if p_amount <> inv.amount then raise exception 'amount mismatch' using errcode = '22023'; end if;

  insert into public.platform_payments (organization_id, invoice_id, method, provider_ref, amount)
  values (inv.organization_id, inv.id, p_method, p_provider_ref, p_amount);
  update public.platform_invoices set status = 'paid' where id = inv.id;
  update public.subscriptions set status = 'canceled', canceled_at = now()
  where organization_id = inv.organization_id and status <> 'canceled';
  insert into public.subscriptions (organization_id, plan_id, billing_cycle, renews_at)
  values (inv.organization_id, inv.plan_id, inv.billing_cycle,
    now() + case inv.billing_cycle when 'yearly' then interval '1 year' else interval '1 month' end);
  insert into public.audit_logs (organization_id, action, entity_type, entity_id, metadata)
  values (inv.organization_id, 'billing.payment_received', 'platform_invoice', inv.id,
    jsonb_build_object('method', p_method));
  return 'paid';
end;
$$;

revoke all on function public.request_plan_change(uuid, uuid, text),
  public.record_platform_payment(uuid, text, text, numeric) from public, anon, authenticated;
grant execute on function public.request_plan_change(uuid, uuid, text) to authenticated;
grant execute on function public.record_platform_payment(uuid, text, text, numeric) to service_role;
