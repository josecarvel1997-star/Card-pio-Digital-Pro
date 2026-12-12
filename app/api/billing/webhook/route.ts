import { createHmac, timingSafeEqual } from 'node:crypto';
import { createServiceClient } from '@/lib/supabase/service';

export const runtime = 'nodejs';

function hasValidSignature(signature: string, requestId: string, dataId: string, secret: string) {
  const values = Object.fromEntries(signature.split(',').map((part) => {
    const separator = part.indexOf('=');
    return separator < 0 ? ['', ''] : [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
  }));
  if (!values.ts || !values.v1) return false;
  const manifest = [
    dataId ? `id:${dataId.toLowerCase()}` : '',
    requestId ? `request-id:${requestId}` : '',
    values.ts ? `ts:${values.ts}` : '',
  ].filter(Boolean).join(';') + ';';
  const expected = createHmac('sha256', secret).update(manifest).digest();
  let received: Buffer;
  try { received = Buffer.from(values.v1, 'hex'); } catch { return false; }
  return received.length === expected.length && timingSafeEqual(received, expected);
}

function addOneMonth(value: string | null | undefined) {
  const date = value ? new Date(value) : new Date();
  if (!Number.isFinite(date.getTime())) return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  date.setMonth(date.getMonth() + 1);
  return date.toISOString();
}

export async function POST(request: Request) {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!secret || !token || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return Response.json({ error: 'Webhook is not configured.' }, { status: 503 });
  }

  const url = new URL(request.url);
  const payload = await request.json().catch(() => ({}));
  const dataId = String(url.searchParams.get('data.id') || payload?.data?.id || '');
  const signature = request.headers.get('x-signature') || '';
  const requestId = request.headers.get('x-request-id') || '';
  if (!dataId || !hasValidSignature(signature, requestId, dataId, secret)) {
    return Response.json({ error: 'Invalid notification signature.' }, { status: 401 });
  }
  // Production plans must never be activated by a sandbox payment notification.
  if (process.env.NODE_ENV === 'production' && payload?.live_mode !== true) {
    return Response.json({ received: true });
  }

  const eventType = String(url.searchParams.get('type') || payload?.type || payload?.action || '');
  const service = createServiceClient();
  if (eventType.includes('subscription_preapproval')) {
    const mpResponse = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(dataId)}`, {
      headers: { Authorization: `Bearer ${token}` }, cache: 'no-store',
    });
    const remote = await mpResponse.json().catch(() => null);
    if (!mpResponse.ok || !remote?.id) return Response.json({ error: 'Could not confirm subscription status.' }, { status: 502 });
    const { data: current } = await service.from('billing_records')
      .select('establishment_id,provider_resource_id,provider_type,amount,plan_code,billing_period,current_period_end').eq('provider_resource_id', String(remote.id)).maybeSingle();
    if (!current || current.provider_type !== 'subscription' || String(remote.external_reference) !== current.establishment_id || remote.auto_recurring?.currency_id !== 'BRL' || Number(remote.auto_recurring?.transaction_amount) !== Number(current.amount)) return Response.json({ received: true });

    const providerStatus = String(remote.status || 'pending');
    const { error: billingError } = await service.from('billing_records').update({ status: providerStatus, updated_at: new Date().toISOString() })
      .eq('establishment_id', current.establishment_id).eq('provider_resource_id', String(remote.id));
    if (billingError) return Response.json({ error: 'Could not save subscription status.' }, { status: 500 });
    // `authorized` means the recurring agreement is active, but not that a charge
    // was paid. The plan is activated by the verified authorized-payment event.
    if (providerStatus === 'paused' || providerStatus === 'cancelled') {
      const endDate = current.current_period_end || remote.auto_recurring?.end_date || remote.next_payment_date || (remote.summarized?.last_charged_date ? addOneMonth(remote.summarized.last_charged_date) : null);
      const { data: owner } = await service.from('establishment_members').select('user_id').eq('establishment_id', current.establishment_id).eq('role', 'owner').limit(1).maybeSingle();
      if (owner?.user_id) {
        const expired = Boolean(endDate && new Date(endDate).getTime() <= Date.now());
        const { error } = await service.from('account_plan_entitlements').update({
          cancel_at_period_end: !expired, current_period_end: endDate,
          status: expired ? 'suspended' : 'active', grace_until: null, updated_at: new Date().toISOString(),
        }).eq('owner_id', owner.user_id);
        if (error) return Response.json({ error: 'Could not schedule plan cancellation.' }, { status: 500 });
        await service.from('account_plan_audit').insert({ owner_id: owner.user_id, establishment_id: current.establishment_id, action: 'subscription_cancelled', old_plan_code: current.plan_code, new_plan_code: current.plan_code, source: 'mercadopago', details: { period_end: endDate } });
      }
    }
    return Response.json({ received: true });
  }

  if (eventType.includes('subscription_authorized_payment')) {
    const chargeResponse = await fetch(`https://api.mercadopago.com/authorized_payments/${encodeURIComponent(dataId)}`, {
      headers: { Authorization: `Bearer ${token}` }, cache: 'no-store',
    });
    const charge = await chargeResponse.json().catch(() => null);
    if (!chargeResponse.ok || !charge?.id || !charge?.preapproval_id) return Response.json({ error: 'Could not confirm subscription charge.' }, { status: 502 });

    const { data: current } = await service.from('billing_records')
      .select('establishment_id,provider_resource_id,provider_type,amount,plan_code,billing_period,current_period_end')
      .eq('provider_resource_id', String(charge.preapproval_id)).maybeSingle();
    if (!current || current.provider_type !== 'subscription' || current.billing_period !== 'monthly' || current.plan_code === 'cardapio') {
      return Response.json({ received: true });
    }

    const paymentId = String(charge.payment?.id || '');
    if (!paymentId) return Response.json({ received: true });
    const paymentResponse = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${token}` }, cache: 'no-store',
    });
    const payment = await paymentResponse.json().catch(() => null);
    if (!paymentResponse.ok || !payment?.id) return Response.json({ error: 'Could not confirm subscription payment.' }, { status: 502 });

    if (String(payment.id) === paymentId && payment.currency_id === 'BRL' && Number(payment.transaction_amount) === Number(current.amount)) {
      const now = new Date().toISOString();
      const { data: owner } = await service.from('establishment_members').select('user_id').eq('establishment_id', current.establishment_id).eq('role', 'owner').limit(1).maybeSingle();
      if (payment.status === 'approved') {
        const unitLimit = current.plan_code === 'rede' ? 3 : 1;
        const periodEnd = addOneMonth(payment.date_approved || now);
        const { error: billingError } = await service.from('billing_records').update({ status: 'approved', current_period_end: periodEnd, updated_at: now }).eq('provider_resource_id', String(charge.preapproval_id));
        if (billingError) return Response.json({ error: 'Could not save subscription period.' }, { status: 500 });
        const { error } = await service.from('establishment_plans').update({ status: 'active', activated_at: now, updated_at: now }).eq('establishment_id', current.establishment_id);
        if (error) return Response.json({ error: 'Could not activate establishment plan.' }, { status: 500 });
        if (owner?.user_id) {
          const { data: existing } = await service.from('account_plan_entitlements').select('has_cardapio,cardapio_establishment_id').eq('owner_id', owner.user_id).maybeSingle();
          const { data: ownerUnits } = await service.from('establishment_members').select('establishment_id').eq('user_id', owner.user_id).eq('role', 'owner');
          const unitIds = (ownerUnits ?? []).map((unit) => unit.establishment_id);
          const { data: cardapioPayment } = unitIds.length ? await service.from('billing_records').select('establishment_id')
            .in('establishment_id', unitIds).eq('plan_code', 'cardapio').eq('status', 'approved').limit(1).maybeSingle() : { data: null };
          const { error: entitlementError } = await service.from('account_plan_entitlements').upsert({
            owner_id: owner.user_id, plan_code: current.plan_code, status: 'active', billing_period: 'monthly', price: Number(current.amount), unit_limit: unitLimit,
            activated_at: now, current_period_end: periodEnd, grace_until: null, cancel_at_period_end: false, grandfathered: false,
            activation_source: 'mercadopago', has_cardapio: existing?.has_cardapio ?? Boolean(cardapioPayment), cardapio_establishment_id: existing?.cardapio_establishment_id ?? cardapioPayment?.establishment_id ?? null,
            pending_plan_code: null, pending_establishment_id: null, updated_at: now,
          }, { onConflict: 'owner_id' });
          if (entitlementError) return Response.json({ error: 'Could not activate account plan.' }, { status: 500 });
          await service.from('account_plan_audit').insert({ owner_id: owner.user_id, establishment_id: current.establishment_id, action: 'subscription_payment_approved', old_plan_code: null, new_plan_code: current.plan_code, source: 'mercadopago', details: { payment_id: paymentId, period_end: periodEnd } });
        }
      } else {
        const { error: billingError } = await service.from('billing_records').update({ status: String(payment.status || 'pending'), updated_at: now }).eq('provider_resource_id', String(charge.preapproval_id));
        if (billingError) return Response.json({ error: 'Could not save subscription payment status.' }, { status: 500 });
        if (owner?.user_id && ['rejected','cancelled'].includes(String(payment.status))) {
          const { data: existing } = await service.from('account_plan_entitlements').select('grace_until,plan_code').eq('owner_id', owner.user_id).maybeSingle();
          const graceUntil = existing?.grace_until || new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
          const { error } = await service.from('account_plan_entitlements').update({ grace_until: graceUntil, updated_at: now }).eq('owner_id', owner.user_id);
          if (error) return Response.json({ error: 'Could not start payment grace period.' }, { status: 500 });
          await service.from('account_plan_audit').insert({ owner_id: owner.user_id, establishment_id: current.establishment_id, action: 'payment_grace_started', old_plan_code: existing?.plan_code || current.plan_code, new_plan_code: existing?.plan_code || current.plan_code, source: 'mercadopago', details: { grace_until: graceUntil } });
        }
      }
    }
    return Response.json({ received: true });
  }

  if (!eventType.includes('payment')) return Response.json({ received: true });
  const paymentResponse = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(dataId)}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
  const payment = await paymentResponse.json().catch(() => null);
  if (!paymentResponse.ok || !payment?.id) return Response.json({ error: 'Could not confirm payment.' }, { status: 502 });
  const establishmentId = String(payment.external_reference || payment.metadata?.establishment_id || '');
  if (!/^[\da-f-]{36}$/i.test(establishmentId)) return Response.json({ received: true });
  const { data: current } = await service.from('billing_records').select('plan_code,billing_period,amount,provider_type').eq('establishment_id', establishmentId).maybeSingle();
  if (!current || current.provider_type !== 'payment' || current.plan_code !== 'cardapio' || current.billing_period !== 'once') return Response.json({ received: true });
  if (payment.currency_id !== 'BRL' || Number(payment.transaction_amount) !== Number(current.amount)) return Response.json({ received: true });

  const now = new Date().toISOString();
  const { error: billingError } = await service.from('billing_records')
    .update({ status: String(payment.status || 'pending'), updated_at: now }).eq('establishment_id', establishmentId);
  if (billingError) return Response.json({ error: 'Could not save payment status.' }, { status: 500 });

  if (payment.status === 'approved') {
    const { error } = await service.from('establishment_plans')
      .update({ status: 'active', activated_at: now, updated_at: now }).eq('establishment_id', establishmentId);
    if (error) return Response.json({ error: 'Could not activate establishment plan.' }, { status: 500 });
    const { data: owner } = await service.from('establishment_members').select('user_id').eq('establishment_id', establishmentId).eq('role', 'owner').limit(1).maybeSingle();
    if (owner?.user_id) {
      const { data: existing } = await service.from('account_plan_entitlements').select('plan_code,status,billing_period').eq('owner_id', owner.user_id).maybeSingle();
      const keepCurrentPaidSubscription = existing && existing.plan_code !== 'cardapio' && existing.billing_period === 'monthly' && existing.status === 'active';
      const { error: entitlementError } = await service.from('account_plan_entitlements').upsert({
        owner_id: owner.user_id,
        ...(keepCurrentPaidSubscription ? {} : { plan_code: 'cardapio', status: 'active', billing_period: 'once', price: 69.9, unit_limit: 1, activated_at: now, grandfathered: false, activation_source: 'mercadopago' }),
        has_cardapio: true, cardapio_establishment_id: establishmentId, grace_until: null, updated_at: now,
      }, { onConflict: 'owner_id' });
      if (entitlementError) return Response.json({ error: 'Could not save Cardápio entitlement.' }, { status: 500 });
      await service.from('account_plan_audit').insert({ owner_id: owner.user_id, establishment_id: establishmentId, action: 'cardapio_payment_approved', old_plan_code: existing?.plan_code || null, new_plan_code: keepCurrentPaidSubscription ? existing.plan_code : 'cardapio', source: 'mercadopago', details: { payment_id: String(payment.id) } });
    }
  } else if (['refunded', 'charged_back', 'cancelled'].includes(String(payment.status))) {
    const { error } = await service.from('establishment_plans')
      .update({ status: 'suspended', updated_at: now }).eq('establishment_id', establishmentId);
    if (error) return Response.json({ error: 'Could not suspend establishment plan.' }, { status: 500 });
    const { error: entitlementError } = await service.from('account_plan_entitlements').update({ has_cardapio: false, cardapio_establishment_id: null, updated_at: now }).eq('cardapio_establishment_id', establishmentId);
    if (entitlementError) return Response.json({ error: 'Could not update Cardápio entitlement.' }, { status: 500 });
  }
  return Response.json({ received: true });
}
