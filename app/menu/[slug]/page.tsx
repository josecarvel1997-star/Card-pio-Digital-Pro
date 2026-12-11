import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowUpRight, ImagePlus, MapPin, Search, UtensilsCrossed } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';

type Props = { params: Promise<{ slug: string }> };
const money = (value: number | string) => Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

async function getMenu(slug: string) {
  try {
    const supabase = await createClient();
    const { data: establishment } = await supabase.from('establishments').select('id,name,slug,kind,description,phone,tagline,city,address,opening_hours,logo_path,cover_path').eq('slug', slug).eq('is_active', true).maybeSingle();
    if (!establishment) return null;
    const [{ data: categories }, { data: products }] = await Promise.all([
      supabase.from('categories').select('id,name,sort_order').eq('establishment_id', establishment.id).eq('is_active', true).order('sort_order'),
      supabase.from('products').select('id,category_id,name,description,price,promotional_price,image_path,is_available,is_featured,is_weighted,sort_order').eq('establishment_id', establishment.id).eq('is_available', true).order('sort_order'),
    ]);
    const paths = [...(products ?? []).map((p: any) => p.image_path).filter(Boolean), establishment.logo_path, establishment.cover_path].filter(Boolean) as string[];
    const urls = new Map(paths.map((path) => [path, supabase.storage.from(path === establishment.logo_path || path === establishment.cover_path ? 'establishment-assets' : 'product-images').getPublicUrl(path).data.publicUrl]));
    return { establishment, categories: categories ?? [], products: products ?? [], urls };
  } catch { return null; }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getMenu(slug);
  return data ? { title: `${data.establishment.name} | Cardápio Digital Pro`, description: data.establishment.tagline || data.establishment.description || `Confira o cardápio de ${data.establishment.name}.` } : { title: 'Cardápio não encontrado | Cardápio Digital Pro' };
}

export default async function PublicMenu({ params }: Props) {
  const { slug } = await params;
  const data = await getMenu(slug);
  if (!data) notFound();
  const { establishment: e, categories, products, urls } = data;
  const phone = String(e.phone ?? '').replace(/\D/g, '');
  const location = [e.address, e.city].filter(Boolean).join(', ');
  const mapsUrl = location ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}` : null;
  const grouped = categories.map((category: any) => ({ ...category, items: products.filter((p: any) => p.category_id === category.id) })).filter((category: any) => category.items.length);
  const uncategorized = products.filter((p: any) => !p.category_id);
  const groups = [...grouped, ...(uncategorized.length ? [{ id: 'outros', name: 'Outros', items: uncategorized }] : [])];
  return <main className="storefront">
    <header className="storefront-bar"><a href="/" className="storefront-brand"><span><UtensilsCrossed size={17}/></span>Cardápio Digital Pro</a><a href="#menu" aria-label="Ir para o cardápio"><Search size={19}/></a></header>
    <section className="storefront-cover" style={e.cover_path && urls.get(e.cover_path) ? { backgroundImage: `linear-gradient(0deg,#10130d99,transparent 60%),url("${urls.get(e.cover_path)}")` } : undefined}>
      {!e.cover_path && <div className="storefront-cover-placeholder"><UtensilsCrossed size={28}/></div>}
      <div className="storefront-cover-copy">{e.tagline && <span>{e.tagline}</span>}</div>
    </section>
    <section className="storefront-profile"><div className="storefront-logo">{e.logo_path && urls.get(e.logo_path) ? <img src={urls.get(e.logo_path)} alt={`Logo ${e.name}`}/> : <span>{e.name.slice(0, 2).toUpperCase()}</span>}</div><p className="storefront-kind">{e.kind}</p><h1>{e.name}</h1>{e.description && <p className="storefront-description">{e.description}</p>}<div className="storefront-meta">{location && <span><MapPin size={14}/>{location}</span>}{mapsUrl && <a className="storefront-map-link" href={mapsUrl} target="_blank" rel="noreferrer">Ver no mapa <ArrowUpRight size={13}/></a>}{e.opening_hours && <span>{e.opening_hours}</span>}</div></section>
    {groups.length > 0 && <nav className="storefront-categories" aria-label="Categorias do cardápio">{groups.map((category: any) => <a href={`#category-${category.id}`} key={category.id}>{category.name}</a>)}</nav>}
    <section className="storefront-menu" id="menu">{!products.length ? <div className="public-empty"><h2>Estamos preparando o cardápio</h2><p>Volte em breve para conhecer as opções deste estabelecimento.</p></div> : <>{groups.map((category: any) => <section className="storefront-category" id={`category-${category.id}`} key={category.id}><div className="storefront-category-heading"><h2>{category.name}</h2><span>{category.items.length} {category.items.length === 1 ? 'opção' : 'opções'}</span></div><div className="storefront-products">{category.items.map((p: any) => { const image = p.image_path ? urls.get(p.image_path) : null; return <article className="storefront-product" key={p.id}><div className="storefront-product-info"><h3>{p.name}</h3>{p.description && <p>{p.description}</p>}<strong>{p.promotional_price ? money(p.promotional_price) : money(p.price)}{p.is_weighted ? ' / kg' : ''}</strong>{p.promotional_price && <del>{money(p.price)}</del>}</div><div className="storefront-product-image">{image ? <img src={image} alt={p.name}/> : <ImagePlus size={22}/>}</div></article>; })}</div></section>)}</>}</section>
    {phone && <a className="storefront-whatsapp" href={`https://wa.me/${phone}?text=${encodeURIComponent(`Olá! Vi o cardápio de ${e.name} e gostaria de fazer um pedido.`)}`} target="_blank" rel="noreferrer">Chamar no WhatsApp <span>↗</span></a>}
    <footer className="storefront-footer">Cardápio Digital Pro · Elevo Digital</footer>
  </main>;
}
