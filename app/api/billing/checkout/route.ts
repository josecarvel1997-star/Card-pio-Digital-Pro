import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';

export const runtime = 'nodejs';

const planNames: Record<string, string> = {
  operacao: 'Operação',
  gestao: 'Gestão',
  rede: 'Rede',
};

export async function POST(request: Request) {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token || !process.env.MERCADOPAGO_WEBHOOK_SECRET || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return Response.json({ error: 'O pagamento online ainda está sendo configurado. Fale com nossa equipe para concluir a ativação.' }, { status: 503 });
  }

  const supabase = await createClient().catch(() => null);
  if (!supabase) return Response.json({ error: 'Não foi possível validar seu acesso.' }, { status: 503 });
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return Response.json({ error: 'Entre na sua conta para continuar.' }, { status: 401 });

  let body: { establishmentId?: string };
  try { body = await request.json(); } catch { return Response.json({ error: 'Solicitação inválida.' }, { status: 400 }); }
  const establishmentId = String(body.establishmentId || '');
  if (!/^[\da-f-]{36}$/i.test(establishmentId)) return Response.json({ error: 'Estabelecimento inválido.' }, { status: 400 });

  const { data: membership } = await supabase.from('establishment_members')
    .select('establishment_id,role,establishments(name)')
    .eq('establishment_id', establishmentId).eq('user_id', auth.claims.sub).maybeSingle();
  if (!membership || membership.role !== 'owner') return Response.json({ error: 'Somente o proprietário pode contratar ou alterar o plano.' }, { status: 403 });

  const { data: plan } = await supabase.from('establishment_plans')
    .select('plan_code,status,billing_period,price').eq('establishment_id', establishmentId).maybeSingle();
  if (!plan || (plan.billing_period === 'monthly' ? !planNames[plan.plan_code] : plan.plan_code !== 'cardapio')) {
    return Response.json({ error: 'Este estabelecimento não tem um plano disponível para contratação.' }, { status: 400 });
  }

  const service = createServiceClient();
  const { data: catalogPlan } = await service.from('plan_catalog').select('available_for_sale').eq('plan_code', plan.plan_code).maybeSingle();
  const { data: previous } = await service.from('billing_records')
    .select('provider_resource_id,provider_type,checkout_url,status,plan_code,billing_period,amount').eq('establishment_id', establishmentId).maybeSingle();
  if (previous?.status === 'authorized' || previous?.status === 'approved') {
    return Response.json({ error: 'Este plano já foi confirmado.' }, { status: 409 });
  }
  if (plan.status === 'active' && !previous) {
    return Response.json({ error: 'Este plano já está ativo.' }, { status: 409 });
  }
  if (previous?.status === 'pending' && previous.checkout_url && previous.plan_code === plan.plan_code && previous.billing_period === plan.billing_period && Number(previous.amount) === Number(plan.price)) {
    return Response.json({ initPoint: previous.checkout_url });
  }
  const restartingExistingSubscription = previous?.provider_type === 'subscription'
    && previous.plan_code === plan.plan_code && previous.billing_period === 'monthly'
    && ['cancelled','paused','rejected'].includes(previous.status);
  const planAvailable = catalogPlan?.available_for_sale ?? plan.plan_code === 'cardapio';
  if (!planAvailable && !restartingExistingSubscription) {
    return Response.json({ error: 'Este plano está em desenvolvimento e ainda não pode ser contratado. Seus planos atuais continuam ativos.' }, { status: 409 });
  }

  const establishment = Array.isArray(membership.establishments) ? membership.establishments[0] : membership.establishments;
  const origin = (process.env.NEXT_PUBLIC_SITE_URL || 'https://cardapiodigitalpro.pro').replace(/\/+$/, '');
  const email = typeof auth.claims.email === 'string' ? auth.claims.email : undefined;
  const recurring = plan.billing_period === 'monthly';
  if (recurring && !email) return Response.json({ error: 'Sua conta precisa ter um e-mail confirmado para iniciar a cobrança mensal.' }, { status: 400 });
  const reason = `${planNames[plan.plan_code] || 'Cardápio'} · ${establishment?.name || 'Cardápio Digital Pro'}`.slice(0, 60);
  const response = await fetch(recurring ? 'https://api.mercadopago.com/preapproval' : 'https://api.mercadopago.com/checkout/preferences', {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(recurring ? {
      reason,
      external_reference: establishmentId,
      payer_email: email,
      back_url: `${origin}/painel/assinatura?estabelecimento=${establishmentId}&retorno=1`,
      status: 'pending',
      auto_recurring: { frequency: 1, frequency_type: 'months', transaction_amount: Number(plan.price), currency_id: 'BRL' },
    } : {
      items: [{ id: establishmentId, title: 'Acesso inicial · Cardápio Digital Pro', description: 'Cardápio digital, pesagem e comandas', quantity: 1, currency_id: 'BRL', unit_price: Number(plan.price) }],
      external_reference: establishmentId,
      payer: email ? { email } : undefined,
      back_urls: { success: `${origin}/painel/assinatura?estabelecimento=${establishmentId}&retorno=1`, pending: `${origin}/painel/assinatura?estabelecimento=${establishmentId}&retorno=1`, failure: `${origin}/painel/assinatura?estabelecimento=${establishmentId}&retorno=1` },
      auto_return: 'approved',
      notification_url: `${origin}/api/billing/webhook`,
      metadata: { establishment_id: establishmentId, plan_code: plan.plan_code },
    }),
    cache: 'no-store',
  });
  const subscription = await response.json().catch(() => null);
  const providerId = recurring ? subscription?.id : subscription?.id;
  const checkoutUrl = recurring ? subscription?.init_point : subscription?.init_point;
  if (!response.ok || !providerId || !checkoutUrl) {
    console.error('Mercado Pago checkout creation failed:', response.status, subscription?.message || subscription?.error || 'unknown error');
    return Response.json({ error: 'Não foi possível iniciar a assinatura agora. Tente novamente ou fale com nossa equipe.' }, { status: 502 });
  }

  const { error: saveError } = await service.from('billing_records').upsert({
    establishment_id: establishmentId,
    provider_resource_id: String(providerId),
    provider_type: recurring ? 'subscription' : 'payment',
    checkout_url: String(checkoutUrl),
    status: String(subscription.status || 'pending'),
    plan_code: plan.plan_code,
    billing_period: plan.billing_period,
    amount: Number(plan.price),
    payer_email: email || null,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'establishment_id' });
  if (saveError) {
    console.error('Could not save Mercado Pago billing reference:', saveError.message);
    return Response.json({ error: 'O pagamento foi iniciado, mas não conseguimos registrar a assinatura. Fale com nossa equipe antes de tentar novamente.' }, { status: 500 });
  }
  return Response.json({ initPoint: checkoutUrl });
}
