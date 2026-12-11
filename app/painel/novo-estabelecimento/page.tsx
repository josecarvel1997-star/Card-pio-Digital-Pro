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
  return <main className="auth-page"><header className="dashboard-top"><Link className="auth-brand" href="/painel">← Voltar ao painel</Link></header><section className="setup-card first-store"><span className="eyebrow">NOVA UNIDADE</span><h1>Adicione outro estabelecimento</h1><p>Uma única conta pode administrar várias unidades. Cada uma terá endereço, produtos e dados próprios.</p><EstablishmentForm error={query.erro}/></section></main>;
}
