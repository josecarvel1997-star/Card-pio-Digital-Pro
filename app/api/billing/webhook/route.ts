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
      .select('establishment_id,provider_resource_id,provider_type,amount,plan_code,billing_period').eq('provider_resource_id', String(remote.id)).maybeSingle();
    if (!current || current.provider_type !== 'subscription' || String(remote.external_reference) !== current.establishment_id || remote.auto_recurring?.currency_id !== 'BRL' || Number(remote.auto_recurring?.transaction_amount) !== Number(current.amount)) return Response.json({ received: true });

    const providerStatus = String(remote.status || 'pending');
    const { error: billingError } = await service.from('billing_records').update({ status: providerStatus, updated_at: new Date().toISOString() })
      .eq('establishment_id', current.establishment_id).eq('provider_resource_id', String(remote.id));
    if (billingError) return Response.json({ error: 'Could not save subscription status.' }, { status: 500 });
    // `authorized` means the recurring agreement is active, but not that a charge
    // was paid. The plan is activated by the verified authorized-payment event.
    if (providerStatus === 'paused' || providerStatus === 'cancelled') {
      const { error } = await service.from('establishment_plans').update({ status: 'suspended', updated_at: new Date().toISOString() }).eq('establishment_id', current.establishment_id);
      if (error) return Response.json({ error: 'Could not pause establishment plan.' }, { status: 500 });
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
      .select('establishment_id,provider_resource_id,provider_type,amount,plan_code,billing_period')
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

    if (String(payment.id) === paymentId && payment.status === 'approved' && payment.currency_id === 'BRL' && Number(payment.transaction_amount) === Number(current.amount)) {
      const now = new Date().toISOString();
      const { error } = await service.from('establishment_plans')
        .update({ status: 'active', activated_at: now, updated_at: now }).eq('establishment_id', current.establishment_id);
      if (error) return Response.json({ error: 'Could not activate establishment plan.' }, { status: 500 });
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
  } else if (['refunded', 'charged_back', 'cancelled'].includes(String(payment.status))) {
    const { error } = await service.from('establishment_plans')
      .update({ status: 'suspended', updated_at: now }).eq('establishment_id', establishmentId);
    if (error) return Response.json({ error: 'Could not suspend establishment plan.' }, { status: 500 });
  }
  return Response.json({ received: true });
}
