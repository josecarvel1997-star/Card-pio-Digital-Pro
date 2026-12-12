import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { EstablishmentForm } from '@/app/painel/establishment-form';
import { getPublicPlanCatalog } from '@/lib/plans/public';

export default async function NewEstablishmentPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const query = await searchParams;
  const supabase = await createClient().catch(() => null);
  if (!supabase) return <main className="setup-card"><h1>Supabase não configurado</h1></main>;
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect('/entrar');
  const { data: memberships, error } = await supabase.from('establishment_members')
    .select('establishment_id,role')
    .eq('user_id', data.claims.sub);
  if (error) return <main className="setup-card"><h1>Não foi possível carregar suas unidades</h1><p>Atualize a página. Se o problema continuar, verifique a migração de planos no Supabase.</p></main>;
  if (!(memberships?.length)) redirect('/painel');
  if (!memberships.some((membership: any) => membership.role === 'owner')) return <main className="setup-card"><span className="eyebrow">PERMISSÃO DA CONTA</span><h1>Peça ao proprietário para adicionar a unidade</h1><p>Somente o proprietário pode cadastrar outros estabelecimentos na conta.</p><Link href="/painel">Voltar ao painel</Link></main>;
  const { data: currentPlans } = await supabase.from('establishment_plans')
    .select('plan_code,status,price,billing_period')
    .in('establishment_id', memberships.map((membership: any) => membership.establishment_id));
  const existingUnits = memberships?.length ?? 0;
  const { data: accountPlan } = await supabase.from('account_plan_entitlements')
    .select('plan_code,status,billing_period,current_period_end,cancel_at_period_end,grandfathered,unit_limit')
    .eq('owner_id', data.claims.sub).maybeSingle();
  const plans = await getPublicPlanCatalog();
  return <main className="auth-page"><header className="dashboard-top"><Link className="auth-brand" href="/painel">← Voltar ao painel</Link></header><section className="setup-card first-store"><span className="eyebrow">NOVA UNIDADE · UNIDADE {existingUnits + 1}</span><h1>Adicione outro estabelecimento</h1><p>Uma conta Cardápio inclui uma unidade. Uma conta Rede inclui até três. Os limites são validados pelo banco e os contratos atuais continuam preservados.</p><EstablishmentForm error={query.erro} existingUnits={existingUnits} currentPlans={currentPlans || undefined} accountPlan={accountPlan ?? undefined} plans={plans}/></section></main>;
}
