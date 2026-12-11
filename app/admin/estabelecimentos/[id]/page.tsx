import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, Building2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { adminUpdateEstablishmentProfile } from '@/app/admin/actions';

export const dynamic = 'force-dynamic';

type Profile = { establishment_id: string; name: string; slug: string; kind: string; phone: string; tagline: string; description: string; city: string; address: string; opening_hours: string };

export default async function AdminEstablishmentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { id } = await params;
  const { erro } = await searchParams;
  const supabase = await createClient().catch(() => null);
  if (!supabase) redirect('/admin?erro=salvar');
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect('/entrar');
  const { data: isAdmin, error: accessError } = await supabase.rpc('is_platform_admin');
  if (accessError || !isAdmin) redirect('/painel');
  const { data, error } = await supabase.rpc('admin_get_establishment_profile', { p_establishment_id: id });
  if (error) return <main className="admin-gate"><h1>Não foi possível abrir o perfil</h1><p>Atualize a página e tente novamente.</p><Link href="/admin">Voltar à central</Link></main>;
  const profile = (Array.isArray(data) ? data[0] : data) as Profile | null;
  if (!profile) notFound();

  return <main className="admin-center">
    <header className="admin-center-header"><Link href="/admin" className="admin-center-brand"><span className="brand-mark">✳</span><span>Cardápio Digital Pro<small>CENTRAL ADMINISTRATIVA</small></span></Link><Link className="admin-back-link" href="/admin"><ArrowLeft size={15}/> Voltar aos clientes</Link></header>
    <section className="admin-edit-main">
      <Link className="admin-edit-back" href="/admin"><ArrowLeft size={15}/> Base de clientes</Link>
      <div className="admin-edit-heading"><span className="admin-edit-icon"><Building2 size={20}/></span><div><span className="eyebrow">PERFIL DO ESTABELECIMENTO</span><h1>{profile.name}</h1><p>Atualize as informações que aparecem no cardápio público.</p></div></div>
      {erro === 'campos' && <div className="admin-error">Confira os campos e os limites indicados antes de salvar.</div>}
      {erro === 'salvar' && <div className="admin-error">Não foi possível salvar agora. Atualize a página e tente novamente.</div>}
      <form action={adminUpdateEstablishmentProfile} className="admin-edit-form">
        <input type="hidden" name="establishment_id" value={profile.establishment_id}/>
        <div className="admin-edit-section"><span className="eyebrow">APRESENTAÇÃO</span><h2>Como os clientes veem o negócio</h2>
          <label>Nome do estabelecimento<input name="name" required maxLength={120} defaultValue={profile.name}/></label>
          <div className="admin-edit-columns"><label>Tipo de negócio<input name="kind" maxLength={60} defaultValue={profile.kind} placeholder="Ex.: Restaurante"/></label><label>Frase de destaque<input name="tagline" maxLength={120} defaultValue={profile.tagline} placeholder="Ex.: Sabores que dão vontade de voltar"/></label></div>
          <label>Sobre o estabelecimento<textarea name="description" maxLength={500} rows={4} defaultValue={profile.description} placeholder="Conte o que torna este negócio especial"/></label>
        </div>
        <div className="admin-edit-section"><span className="eyebrow">CONTATO E LOCALIZAÇÃO</span><h2>Ajude o cliente a encontrar e contatar</h2>
          <label>WhatsApp<input name="phone" type="tel" maxLength={24} defaultValue={profile.phone} placeholder="Inclua o DDD"/></label>
          <div className="admin-edit-columns"><label>Cidade<input name="city" maxLength={100} defaultValue={profile.city} placeholder="Cidade"/></label><label>Endereço<input name="address" maxLength={180} defaultValue={profile.address} placeholder="Rua, número e bairro"/></label></div>
          <label>Horário de atendimento<input name="opening_hours" maxLength={180} defaultValue={profile.opening_hours} placeholder="Ex.: Terça a domingo, das 18h às 23h"/></label>
        </div>
        <div className="admin-edit-actions"><Link className="outline-button" href="/admin">Cancelar</Link><button className="primary-button" type="submit">Salvar perfil</button></div>
      </form>
    </section>
  </main>;
}
