import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowUpRight, Check, ImagePlus, Plus, Scale, Sparkles, Store, UtensilsCrossed } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { ShareMenu } from '@/app/components/share-menu';
import { addProduct, signOut } from '@/app/actions';
import { DeleteProductForm } from '@/app/painel/delete-product-button';
import { EstablishmentForm } from '@/app/painel/establishment-form';
import { checkEstablishmentFeature } from '@/lib/plans/access';
import { PLAN_CATALOG } from '@/lib/plans';

export const dynamic = 'force-dynamic';
const money = (value: number | string) => Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const getEstablishment = (row: any) => Array.isArray(row.establishments) ? row.establishments[0] : row.establishments;

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ estabelecimento?: string; erro?: string }> }) {
  const query = await searchParams;
  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return <main className="setup-card config-required"><span className="eyebrow">CONFIGURAÇÃO NECESSÁRIA</span><h1>Conecte o Supabase</h1><p>Configure o banco para ativar o painel do seu estabelecimento.</p><Link className="primary-button" href="/">Voltar</Link></main>;
  }

  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims) redirect('/entrar');

  const { data: memberships, error } = await supabase.from('establishment_members')
    .select('establishment_id,role,establishments(id,name,slug,kind,description,phone,city,tagline,opening_hours)')
    .eq('user_id', claims.sub);
  if (error) return <main className="setup-card"><h1>Não foi possível abrir seu painel</h1><p>Atualize a página. Se o erro continuar, fale com a gente.</p></main>;

  const stores = [...new Map((memberships ?? []).map((row: any) => [row.establishment_id, row])).values()];
  if (!stores.length) return <main className="auth-page"><header className="dashboard-top"><Brand/><form action={signOut}><button className="outline-button">Sair</button></form></header><section className="setup-card first-store"><span className="eyebrow">PRIMEIRO ACESSO</span><h1>Vamos configurar seu negócio</h1><p>Informe os dados principais para montar o perfil e publicar seu cardápio.</p><p><Link href="/planos">Conheça os planos e opções para ampliar sua operação →</Link></p><EstablishmentForm error={query.erro} initial/></section></main>;

  const { data: isPlatformAdmin } = await supabase.rpc('is_platform_admin');
  const selected = query.estabelecimento
    ? stores.find((row: any) => row.establishment_id === query.estabelecimento)
    : stores[0];
  const establishment: any = getEstablishment(selected);
  if (!establishment) return <main className="setup-card"><h1>Estabelecimento indisponível</h1><p>Selecione um negócio ao qual sua conta tenha acesso.</p></main>;

  const { data: currentPlan } = await supabase.from('establishment_plans')
    .select('plan_code,status,billing_period,price').eq('establishment_id', establishment.id).maybeSingle();
  const catalogPermission = await checkEstablishmentFeature(establishment.id, 'catalog');

  const { data: products } = await supabase.from('products')
    .select('id,name,description,price,image_path,is_available,is_weighted,categories(name)')
    .eq('establishment_id', establishment.id).order('created_at', { ascending: false });
  const productRows = products ?? [];
  const urls = new Map<string, string>(productRows.filter((product: any) => product.image_path).map((product: any) => [product.image_path, supabase.storage.from('product-images').getPublicUrl(product.image_path).data.publicUrl]));
  const completeFields = [establishment.name, establishment.kind, establishment.phone, establishment.city].filter((value) => String(value ?? '').trim()).length;
  const repeatedNames = stores.some((row: any, index: number) => stores.slice(0, index).some((previous: any) => getEstablishment(previous)?.name?.trim().toLocaleLowerCase('pt-BR') === getEstablishment(row)?.name?.trim().toLocaleLowerCase('pt-BR')));
  const labels = stores.map((row: any, index: number) => {
    const business: any = getEstablishment(row);
    const base = business?.city ? `${business.name} · ${business.city}` : business?.name;
    const same = stores.slice(0, index + 1).filter((candidate: any) => {
      const item: any = getEstablishment(candidate);
      return (item?.city ? `${item.name} · ${item.city}` : item?.name) === base;
    }).length;
    const total = stores.filter((candidate: any) => {
      const item: any = getEstablishment(candidate);
      return (item?.city ? `${item.name} · ${item.city}` : item?.name) === base;
    }).length;
    return total > 1 ? `${base} · Local ${same}` : base;
  });
  return <main className="dashboard-page dashboard-modern">
    <header className="dashboard-top dashboard-modern-top">
      <Brand/>
      <nav className="dashboard-top-right" aria-label="Ações da conta">
        <span className="dashboard-account-name">{establishment.name}</span>
        {isPlatformAdmin && <Link className="outline-button" href="/admin">Central administrativa</Link>}
        <Link className="outline-button" href="/painel/novo-estabelecimento"><Plus size={14}/> Adicionar estabelecimento</Link>
        <Link className="outline-button" href="/planos">Planos</Link>
        <Link className="outline-button" href={`/painel/estabelecimento?estabelecimento=${establishment.id}`}>Configurar perfil</Link>
        <Link className="dashboard-menu-link" href={`/menu/${establishment.slug}`} target="_blank">Ver cardápio <ArrowUpRight size={14}/></Link>
        <form action={signOut}><button className="outline-button">Sair</button></form>
      </nav>
    </header>

    <section className="dashboard-content dashboard-modern-content">
      <div className="dashboard-welcome">
        <div><span className="eyebrow"><span/> PAINEL DO ESTABELECIMENTO</span><h1>Olá, {establishment.name}</h1><p>Acompanhe seu cardápio e mantenha as informações do negócio em dia.</p></div>
        <div className="dashboard-welcome-actions">{currentPlan?.status === 'pending' && <Link className="dashboard-add-product" href={`/painel/assinatura?estabelecimento=${establishment.id}`}><Plus size={16}/> Concluir pagamento</Link>}<Link className="dashboard-buffet-link" href={`/painel/buffet?estabelecimento=${establishment.id}`}><Scale size={16}/> Pesagem e comandas</Link>{catalogPermission.allowed ? <ShareMenu slug={establishment.slug} establishmentName={establishment.name} className="dashboard-share-menu"/> : <Link className="dashboard-share-menu" href={`/painel/assinatura?estabelecimento=${establishment.id}`}>Ativar Cardápio</Link>}{catalogPermission.allowed && <Link className="dashboard-add-product" href="#novo-produto"><Plus size={16}/> Cadastrar produto</Link>}</div>
      </div>

      <div className="dashboard-store-heading"><div><h2>Seus estabelecimentos</h2><p>Alterne entre os perfis da sua conta.</p></div><Link href="/painel/novo-estabelecimento"><Plus size={15}/> Adicionar outro</Link></div>
      <nav className="store-tabs store-tabs-modern" aria-label="Seus estabelecimentos">
        {stores.map((row: any, index: number) => { const business: any = getEstablishment(row); return business && <Link className={business.id === establishment.id ? 'selected' : ''} href={`/painel?estabelecimento=${business.id}`} key={business.id} title={labels[index]}><span className="store-tab-avatar">{business.name.slice(0, 1).toUpperCase()}</span>{labels[index]}</Link>; })}
      </nav>
      {repeatedNames && <div className="dashboard-duplicate-note"><Store size={16}/><span>Há cadastros com o mesmo nome nesta conta. Cada aba é um estabelecimento separado; a cidade e o indicador “Local” ajudam a diferenciá-los.</span></div>}
      {query.erro && <div className="auth-error">{query.erro}</div>}

      <div className="dashboard-metrics-modern">
        <article><span className="dashboard-metric-icon orange"><UtensilsCrossed size={17}/></span><small>Produtos cadastrados</small><strong>{productRows.length}</strong><p>Neste estabelecimento</p></article>
        <article><span className="dashboard-metric-icon green"><Check size={18}/></span><small>Visíveis no cardápio</small><strong>{productRows.filter((product: any) => product.is_available).length}</strong><p>Produtos disponíveis para seus clientes</p></article>
        <article className="profile-completion-card"><span className="dashboard-metric-icon green"><Store size={17}/></span><small>Perfil do estabelecimento</small><strong>{completeFields}/4</strong><p>{completeFields === 4 ? 'Informações principais preenchidas' : 'Complete os dados para apresentar melhor seu negócio'}</p><Link href={`/painel/estabelecimento?estabelecimento=${establishment.id}`}>{completeFields === 4 ? 'Revisar perfil' : 'Completar perfil'} <ArrowUpRight size={13}/></Link></article>
      </div>

      <div className="dashboard-columns dashboard-modern-columns">
        <section className="panel settings-panel dashboard-create-product" id="novo-produto">
          <div className="dashboard-panel-heading"><span className="eyebrow">SEU CARDÁPIO</span><h2>Cadastro de produtos</h2><p>Cadastre um item ou importe seu cardápio para revisar tudo em conjunto.</p></div>
          {!catalogPermission.allowed ? <div className="dashboard-plan-lock" role="status"><span>O cadastro de produtos requer o plano {PLAN_CATALOG[catalogPermission.requiredPlan].name}.</span><Link href={`/painel/assinatura?estabelecimento=${establishment.id}`}>Ver opção para ativar</Link></div> : <><nav className="product-entry-modes" aria-label="Escolha como adicionar produtos">
            <a className="selected" href="#cadastro-manual"><Plus size={15}/><span><strong>Cadastro manual</strong><small>Adicionar um produto</small></span></a>
            <Link href={`/painel/importar?estabelecimento=${establishment.id}`}><Sparkles size={16}/><span><strong>Importar com IA</strong><small>Enviar foto, PDF ou planilha</small></span><ArrowUpRight size={14}/></Link>
          </nav>
          <form className="product-form" id="cadastro-manual" action={addProduct} encType="multipart/form-data">
            <input type="hidden" name="establishment_id" value={establishment.id}/>
            <label>Nome do produto<input name="name" required minLength={1} maxLength={120} placeholder="Ex.: Hambúrguer da casa"/></label>
            <div className="form-line"><label>Categoria<input name="category" maxLength={70} placeholder="Ex.: Lanches"/></label><label>Preço (R$)<input name="price" type="number" min="0.01" max="99999999" step="0.01" required placeholder="0,00"/></label></div>
            <label className="availability"><input type="checkbox" name="is_weighted"/><span>Vendido por peso (preço por kg)<small>Ao marcar, o produto poderá ser selecionado na pesagem e lançado na comanda.</small></span></label>
            <label>Descrição (opcional)<textarea name="description" maxLength={1000} rows={3} placeholder="Conte os ingredientes ou o que torna este produto especial"/></label>
            <label className="product-photo-field">Foto do produto (opcional)<input className="file-input" type="file" name="image" accept="image/jpeg,image/png,image/webp"/><small>JPG, PNG ou WebP · até 5 MB.</small></label>
            <label className="availability"><input type="checkbox" name="is_available" defaultChecked/> Mostrar no cardápio</label>
            <button className="primary-button"><Plus size={15}/> Salvar produto</button>
          </form></>}
        </section>

        <section className="panel catalog-panel dashboard-products-panel">
          <div className="dashboard-panel-heading"><span className="eyebrow">ITENS PUBLICADOS</span><div className="dashboard-products-title"><h2>Produtos do cardápio</h2><span>{productRows.length}</span></div><p>Os produtos disponíveis aparecem na sua página pública.</p></div>
          {!productRows.length ? <div className="empty-catalog dashboard-empty"><div><ImagePlus size={22}/></div><h3>Seu cardápio começa aqui</h3><p>Cadastre seu primeiro produto e organize suas opções para os clientes.</p>{catalogPermission.allowed && <Link href="#novo-produto"><Plus size={14}/> Cadastrar primeiro produto</Link>}</div> : <div className="product-list dashboard-product-list">{productRows.map((product: any) => { const category = Array.isArray(product.categories) ? product.categories[0]?.name : product.categories?.name; const image = product.image_path ? urls.get(product.image_path) : null; return <article className="catalog-item" key={product.id}><div className="product-thumb">{image ? <img src={image} alt=""/> : <ImagePlus size={17}/>}</div><div className="catalog-info"><strong>{product.name}</strong><span>{category || 'Sem categoria'} · {product.is_weighted ? 'Por peso' : 'Preço fixo'} · {product.is_available ? 'Disponível' : 'Oculto'}</span>{product.description && <small>{product.description}</small>}</div><strong className="catalog-price">{money(product.price)}{product.is_weighted ? ' / kg' : ''}</strong>{catalogPermission.allowed && <><Link className="outline-button compact" href={`/painel/produtos/${product.id}?estabelecimento=${establishment.id}`}>Editar</Link><DeleteProductForm establishmentId={establishment.id} productId={product.id} name={product.name}/></>}</article>; })}</div>}
          {catalogPermission.allowed && <Link className="dashboard-view-menu" href={`/menu/${establishment.slug}`} target="_blank">Abrir página pública <ArrowUpRight size={15}/></Link>}
        </section>
      </div>
    </section>
  </main>;
}

function Brand() { return <Link className="auth-brand dashboard-brand" href="/"><span className="brand-mark">✳</span><span>Cardápio Digital Pro</span></Link>; }
