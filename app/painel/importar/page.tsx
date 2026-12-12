import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ImportMenuAI } from '@/app/painel/import-menu-ai';
import { checkEstablishmentFeature } from '@/lib/plans/access';
import { PLAN_CATALOG } from '@/lib/plans';

export const dynamic = 'force-dynamic';

export default async function ImportMenuPage({ searchParams }: { searchParams: Promise<{ estabelecimento?: string }> }) {
  const query = await searchParams;
  const supabase = await createClient().catch(() => null);
  if (!supabase) return <main className="setup-card"><h1>Não foi possível conectar ao sistema</h1><Link href="/painel">Voltar ao painel</Link></main>;
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) redirect('/entrar');
  const { data: memberships, error } = await supabase.from('establishment_members')
    .select('establishment_id,establishments(id,name)').eq('user_id', userId);
  if (error) return <main className="setup-card"><h1>Não foi possível carregar seus estabelecimentos</h1><p>Volte ao painel e tente novamente.</p><Link href="/painel">Voltar ao painel</Link></main>;
  const membership = query.estabelecimento
    ? memberships?.find((row: any) => row.establishment_id === query.estabelecimento)
    : memberships?.[0];
  const establishment = Array.isArray(membership?.establishments) ? membership.establishments[0] : membership?.establishments;
  if (!membership || !establishment) notFound();
  const permission = await checkEstablishmentFeature(establishment.id, 'catalog');
  if (!permission.allowed) return <main className="setup-card plan-locked"><span className="eyebrow">PLANO {PLAN_CATALOG[permission.requiredPlan].name.toLocaleUpperCase('pt-BR')}</span><h1>Importação do cardápio</h1><p>Para importar e cadastrar produtos, é necessário ter o plano ativo. Seus dados existentes continuam guardados.</p><Link className="primary-button" href={`/painel/assinatura?estabelecimento=${establishment.id}`}>Ver opção para ativar</Link><Link href={`/painel?estabelecimento=${establishment.id}`}>Voltar ao painel</Link></main>;
  return <main className="dashboard-page ai-import-page">
    <header className="dashboard-top ai-import-top"><Link className="auth-brand" href="/painel"><span className="brand-mark">✳</span><span>Cardápio Digital Pro</span></Link><span>{establishment.name}</span></header>
    <ImportMenuAI establishmentId={establishment.id} establishmentName={establishment.name}/>
  </main>;
}
