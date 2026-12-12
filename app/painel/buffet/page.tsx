import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, Scale } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { checkEstablishmentFeature } from '@/lib/plans/access';
import { PLAN_CATALOG } from '@/lib/plans';
import { BuffetDesk } from '@/app/painel/buffet/buffet-desk';

export const dynamic = 'force-dynamic';

export default async function BuffetPage({ searchParams }: { searchParams: Promise<{ estabelecimento?: string }> }) {
  const query = await searchParams;
  const supabase = await createClient().catch(() => null);
  if (!supabase) return <main className="setup-card"><h1>Não foi possível conectar</h1><p>Tente novamente mais tarde.</p></main>;
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) redirect('/entrar');
  const { data: memberships, error } = await supabase.from('establishment_members')
    .select('establishment_id,establishments(id,name,buffet_price_per_kg)').eq('user_id', userId);
  if (error) return <main className="setup-card"><h1>Não foi possível abrir as comandas</h1><p>Atualize a página. Se o problema continuar, fale com o suporte.</p></main>;
  const selected = query.estabelecimento
    ? (memberships ?? []).find((row: any) => row.establishment_id === query.estabelecimento)
    : memberships?.[0];
  const establishment = Array.isArray((selected as any)?.establishments) ? (selected as any).establishments[0] : (selected as any)?.establishments;
  if (!establishment) redirect('/painel');
  const entitlement = await checkEstablishmentFeature(establishment.id, 'buffet');
  if (!entitlement.allowed) return <main className="setup-card plan-locked"><span className="eyebrow">RECURSO DO PLANO {PLAN_CATALOG[entitlement.requiredPlan].name.toLocaleUpperCase('pt-BR')}</span><h1>Pesagem e comandas</h1><p>Este recurso precisa de um plano ativo. Seus produtos e comandas permanecem salvos.</p><Link className="primary-button" href={`/painel/assinatura?estabelecimento=${encodeURIComponent(establishment.id)}`}>Ver opções para ativar</Link><Link href={`/painel?estabelecimento=${encodeURIComponent(establishment.id)}`}>Voltar ao painel</Link></main>;
  const { data: weightedProducts, error: productsError } = await supabase.from('products')
    .select('id,name,price').eq('establishment_id', establishment.id).eq('is_weighted', true).eq('is_available', true).order('name');
  const { data: tabs, error: tabsError } = await supabase.from('service_tabs')
    .select('id,barcode,customer_label,total,created_at,status,service_tab_entries(id,product_name,weight_grams,price_per_kg,amount,created_at)')
    .eq('establishment_id', establishment.id).eq('status', 'open').order('created_at', { ascending: false }).limit(50);
  return <main className="buffet-page">
    <header className="buffet-top">
      <Link className="buffet-brand" href="/"><span className="brand-mark">✳</span><span>Cardápio Digital Pro</span></Link>
      <nav className="buffet-top-nav" aria-label="Navegação do estabelecimento">
        <Link href={`/painel?estabelecimento=${establishment.id}`}><ArrowLeft size={15}/> Voltar ao painel</Link>
        <span><Scale size={16}/> Pesagem e comandas</span>
      </nav>
      <span className="buffet-current-store">{establishment.name}</span>
    </header>
    <BuffetDesk establishmentId={establishment.id} establishmentName={establishment.name} initialPrice={establishment.buffet_price_per_kg ? Number(establishment.buffet_price_per_kg) : null} weightedProducts={productsError ? [] : weightedProducts ?? []} initialTabs={tabs ?? []} loadError={tabsError ? 'Não foi possível carregar as comandas agora. Atualize a página e tente novamente.' : undefined}/>
  </main>;
}
