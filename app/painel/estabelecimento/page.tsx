import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { updateEstablishment } from '@/app/actions';

export const dynamic = 'force-dynamic';

export default async function EstablishmentSettings({ searchParams }: { searchParams: Promise<{ estabelecimento?: string; erro?: string }> }) {
  const q = await searchParams;
  const supabase = await createClient().catch(() => null);
  if (!supabase) return <main className="setup-card"><h1>Supabase não configurado</h1><Link href="/">Voltar</Link></main>;
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims) redirect('/entrar');
  const { data: rows } = await supabase.from('establishment_members').select('establishment_id,establishments(*)').eq('user_id', claims.sub);
  const row = rows?.find((x: any) => x.establishment_id === q.estabelecimento) ?? rows?.[0];
  if (!row) notFound();
  const business = Array.isArray(row.establishments) ? row.establishments[0] : row.establishments;
  if (!business) notFound();
  const url = (path?: string | null) => path ? supabase.storage.from('establishment-assets').getPublicUrl(path).data.publicUrl : null;
  return <main className="dashboard-page"><header className="dashboard-top"><Link className="auth-brand" href={`/painel?estabelecimento=${business.id}`}>← Painel</Link><b>{business.name}</b></header><section className="setup-card first-store profile-settings"><span className="eyebrow">PERFIL PÚBLICO</span><h1>Configure a página do estabelecimento</h1><p>Monte uma apresentação completa, com a identidade do negócio, informações úteis e contato direto com o WhatsApp cadastrado nesta unidade.</p>{q.erro && <div className="auth-error">{q.erro}</div>}
    <form className="product-form store-form" action={updateEstablishment} encType="multipart/form-data"><input type="hidden" name="establishment_id" value={business.id}/>
      <section className="profile-form-section"><div><span className="eyebrow">01 · APRESENTAÇÃO</span><h2>Identifique seu estabelecimento</h2></div><label>Nome comercial (obrigatório)<input required name="name" minLength={2} maxLength={100} defaultValue={business.name}/></label><div className="form-line"><label>Endereço do cardápio (obrigatório)<input required name="slug" minLength={3} maxLength={50} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={business.slug}/></label><label>Tipo de negócio (obrigatório)<select required name="kind" defaultValue={business.kind}>{['Restaurante','Lanchonete','Hamburgueria','Pizzaria','Marmitaria','Cafeteria','Padaria','Bar','Cantina','Confeitaria','Rotisserie','Sorveteria','Food Truck','Loja de açaí','Loja de conveniência','Outro'].map((type)=><option key={type}>{type}</option>)}</select></label></div><label>Frase de destaque<input name="tagline" maxLength={120} defaultValue={business.tagline ?? ''} placeholder="Ex.: Sabores que dão vontade de voltar"/></label><label>Sobre o estabelecimento<textarea name="description" maxLength={500} rows={4} defaultValue={business.description ?? ''} placeholder="Conte o que torna seu negócio especial"/></label></section>
      <section className="profile-form-section"><div><span className="eyebrow">02 · IDENTIDADE VISUAL</span><h2>Logo e foto de capa</h2><p>JPEG, PNG ou WebP de até 5 MB. Selecione uma nova imagem para substituir.</p></div><div className="profile-preview-grid">{business.logo_path && <figure><img src={url(business.logo_path) ?? ''} alt="Logo atual"/><figcaption>Logo atual</figcaption></figure>}{business.cover_path && <figure className="cover-preview"><img src={url(business.cover_path) ?? ''} alt="Capa atual"/><figcaption>Capa atual</figcaption></figure>}</div><div className="form-line"><label>Logo ou foto de perfil<input type="file" name="logo" accept="image/jpeg,image/png,image/webp"/></label><label>Foto de capa<input type="file" name="cover" accept="image/jpeg,image/png,image/webp"/></label></div></section>
      <section className="profile-form-section"><div><span className="eyebrow">03 · LOCALIZAÇÃO E CONTATO</span><h2>Ajude o cliente a encontrar e contatar você</h2></div><label>WhatsApp do estabelecimento (obrigatório)<input required name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={24} defaultValue={business.phone ?? ''} placeholder="Ex.: (11) 95913-0463"/><small>Inclua o DDD. O botão do cardápio direciona o cliente a este número.</small></label><div className="form-line"><label>Cidade (obrigatória)<input required name="city" minLength={2} maxLength={100} autoComplete="address-level2" defaultValue={business.city ?? ''} placeholder="Ex.: São Paulo"/></label><label>Endereço<input name="address" maxLength={180} defaultValue={business.address ?? ''} placeholder="Rua, número e bairro"/></label></div><label>Horário de atendimento<input name="opening_hours" maxLength={180} defaultValue={business.opening_hours ?? ''} placeholder="Ex.: Ter a dom · 18h às 23h"/></label></section>
      <button className="primary-button">Salvar perfil público</button><Link className="outline-button" href={`/menu/${business.slug}`} target="_blank">Pré-visualizar cardápio ↗</Link>
    </form></section></main>;
}
