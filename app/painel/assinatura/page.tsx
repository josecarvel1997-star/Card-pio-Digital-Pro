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
  const configured = Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN && process.env.MERCADOPAGO_WEBHOOK_SECRET && process.env.SUPABASE_SERVICE_ROLE_KEY);

  return <main className="auth-page"><header className="dashboard-top"><Link className="auth-brand" href={`/painel?estabelecimento=${membership.establishment_id}`}><ArrowLeft size={16}/> Voltar ao painel</Link></header>
    <section className="setup-card first-store subscription-card"><span className="eyebrow">PLANO DO ESTABELECIMENTO</span><h1>{plan.billing_period === 'once' ? 'Conclua o pagamento do seu cardápio' : `Ative o plano ${names[plan.plan_code]}`}</h1>
      <p>{establishment?.name || 'Seu estabelecimento'} · {plan.billing_period === 'once' ? 'pagamento único' : 'cobrança mensal recorrente'}.</p>
      <div className="unit-plan-summary"><strong>{money(plan.price)} {plan.billing_period === 'once' ? 'em pagamento único' : 'por mês'}</strong><small>{plan.plan_code === 'cardapio' ? 'Inclui cardápio digital, cadastro de produtos, pesagem e comandas.' : 'O Mercado Pago apresenta as formas de pagamento disponíveis e confirma a assinatura.'} O acesso é liberado após a confirmação.</small></div>
      {query.retorno && <div className="unit-plan-context" role="status">Retorno recebido. A confirmação do pagamento pode levar alguns instantes; atualize o painel em seguida.</div>}
      {plan.status === 'active' ? <div className="unit-plan-context"><ShieldCheck size={18}/> Este plano já está ativo.</div> : configured
        ? <SubscriptionCheckoutButton establishmentId={membership.establishment_id}/>
        : <div className="auth-error">O pagamento online ainda está sendo configurado. Seu plano permanece pendente até a ativação do Mercado Pago.</div>}
      <p className="store-slug-hint"><CreditCard size={14}/> Pagamento processado com segurança pelo Mercado Pago.</p>
    </section></main>;
}
