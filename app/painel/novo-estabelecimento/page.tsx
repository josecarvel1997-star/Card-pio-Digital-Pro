import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { EstablishmentForm } from '@/app/painel/establishment-form';

export default async function NewEstablishmentPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const query = await searchParams;
  const supabase = await createClient().catch(() => null);
  if (!supabase) return <main className="setup-card"><h1>Supabase não configurado</h1></main>;
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect('/entrar');
  const { data: memberships, error } = await supabase.from('establishment_members')
    .select('establishment_id,role,establishments(establishment_plans(plan_code,status,price,billing_period))')
    .eq('user_id', data.claims.sub);
  if (error) return <main className="setup-card"><h1>Não foi possível carregar suas unidades</h1><p>Atualize a página. Se o problema continuar, verifique a migração de planos no Supabase.</p></main>;
  if (!(memberships?.length)) redirect('/painel');
  if (!memberships.some((membership: any) => membership.role === 'owner')) return <main className="setup-card"><span className="eyebrow">PERMISSÃO DA CONTA</span><h1>Peça ao proprietário para adicionar a unidade</h1><p>Somente o proprietário pode cadastrar outros estabelecimentos na conta.</p><Link href="/painel">Voltar ao painel</Link></main>;
  const currentPlans = (memberships ?? []).flatMap((membership: any) => {
    const establishment = Array.isArray(membership.establishments) ? membership.establishments[0] : membership.establishments;
    const plan = Array.isArray(establishment?.establishment_plans) ? establishment.establishment_plans[0] : establishment?.establishment_plans;
    return plan ? [plan] : [];
  });
  const existingUnits = memberships?.length ?? 0;
  return <main className="auth-page"><header className="dashboard-top"><Link className="auth-brand" href="/painel">← Voltar ao painel</Link></header><section className="setup-card first-store"><span className="eyebrow">NOVA UNIDADE · UNIDADE {existingUnits + 1}</span><h1>Adicione outro estabelecimento</h1><p>Uma conta administra várias unidades. Cada estabelecimento tem cardápio e plano próprios; a escolha desta tela não altera os planos atuais.</p><EstablishmentForm error={query.erro} existingUnits={existingUnits} currentPlans={currentPlans}/></section></main>;
}
