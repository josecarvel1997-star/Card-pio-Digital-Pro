import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, CreditCard, ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { SubscriptionCheckoutButton } from './subscription-checkout-button';

const names: Record<string, string> = { cardapio: 'Cardápio', operacao: 'Operação', gestao: 'Gestão', rede: 'Rede' };
const money = (value: number | string) => Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default async function SubscriptionPage({ searchParams }: { searchParams: Promise<{ estabelecimento?: string; retorno?: string }> }) {
  const query = await searchParams;
  const supabase = await createClient().catch(() => null);
  if (!supabase) return <main className="setup-card"><h1>Não foi possível abrir a contratação</h1></main>;
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect('/entrar');
  const { data: memberRows } = await supabase.from('establishment_members')
    .select('establishment_id,role,establishments(name)').eq('user_id', auth.claims.sub);
  const membership = memberRows?.find((row: any) => row.establishment_id === query.estabelecimento && row.role === 'owner');
  if (!membership) redirect('/painel');
  const { data: plan } = await supabase.from('establishment_plans').select('plan_code,status,billing_period,price')
    .eq('establishment_id', membership.establishment_id).maybeSingle();
  if (!plan || !names[plan.plan_code]) redirect('/painel');
  const establishment = Array.isArray(membership.establishments) ? membership.establishments[0] : membership.establishments;
  const { data: accountPlan } = await supabase.from('account_plan_entitlements')
    .select('plan_code,status,billing_period,current_period_end,cancel_at_period_end,has_cardapio,cardapio_establishment_id,grandfathered')
    .eq('owner_id', auth.claims.sub).maybeSingle();
  const { data: catalogPermission } = await supabase.rpc('can_use_establishment_feature', { p_establishment_id: membership.establishment_id, p_feature: 'catalog' });
  const catalogRow = Array.isArray(catalogPermission) ? catalogPermission[0] : catalogPermission;
  const monthlyPeriodValid = !accountPlan || accountPlan.grandfathered
    ? !accountPlan?.current_period_end || new Date(accountPlan.current_period_end).getTime() > Date.now()
    : accountPlan.status === 'active' && (!accountPlan.current_period_end || new Date(accountPlan.current_period_end).getTime() > Date.now());
  const activeNow = plan.status === 'active' && (plan.billing_period === 'once' || Boolean(catalogRow?.allowed && monthlyPeriodValid));
  const cardapioFallback = Boolean(accountPlan?.has_cardapio && accountPlan.cardapio_establishment_id === membership.establishment_id && catalogRow?.allowed && !monthlyPeriodValid);
  const configured = Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN && process.env.MERCADOPAGO_WEBHOOK_SECRET && process.env.SUPABASE_SERVICE_ROLE_KEY);

  return <main className="auth-page"><header className="dashboard-top"><Link className="auth-brand" href={`/painel?estabelecimento=${membership.establishment_id}`}><ArrowLeft size={16}/> Voltar ao painel</Link></header>
    <section className="setup-card first-store subscription-card"><span className="eyebrow">PLANO DA CONTA</span><h1>{plan.billing_period === 'once' ? 'Conclua o pagamento do seu cardápio' : activeNow && accountPlan?.cancel_at_period_end ? `Seu plano ${names[plan.plan_code]} continua ativo` : activeNow ? `Plano ${names[plan.plan_code]} ativo` : cardapioFallback ? 'Seu Cardápio continua ativo' : `Ative o plano ${names[plan.plan_code]}`}</h1>
      <p>{establishment?.name || 'Seu estabelecimento'} · {plan.billing_period === 'once' ? 'pagamento único' : 'cobrança mensal recorrente'}.</p>
      <div className="unit-plan-summary"><strong>{money(plan.price)} {plan.billing_period === 'once' ? 'em pagamento único' : 'por mês'}</strong><small>{plan.plan_code === 'cardapio' ? 'Inclui cardápio digital, cadastro de produtos, pesagem e comandas.' : 'O Mercado Pago apresenta as formas de pagamento disponíveis e confirma a assinatura.'} O acesso é liberado após a confirmação.</small></div>
      {accountPlan?.cancel_at_period_end && accountPlan.current_period_end && <div className="unit-plan-context">O plano continua ativo até {new Intl.DateTimeFormat('pt-BR',{dateStyle:'medium'}).format(new Date(accountPlan.current_period_end))} e depois será encerrado.</div>}
      {cardapioFallback && <div className="unit-plan-context">O período pago terminou. Os dados continuam guardados e o Cardápio permanece disponível para este estabelecimento.</div>}
      {query.retorno && <div className="unit-plan-context" role="status">Retorno recebido. A confirmação do pagamento pode levar alguns instantes; atualize o painel em seguida.</div>}
      {activeNow ? <div className="unit-plan-context"><ShieldCheck size={18}/> Este plano já está ativo.</div> : configured
        ? <SubscriptionCheckoutButton establishmentId={membership.establishment_id}/>
        : <div className="auth-error">O pagamento online ainda está sendo configurado. Seu plano permanece pendente até a ativação do Mercado Pago.</div>}
      <p className="store-slug-hint"><CreditCard size={14}/> Pagamento processado com segurança pelo Mercado Pago.</p>
    </section></main>;
}
