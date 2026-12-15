import Link from 'next/link';
import { ArrowRight, Check, CircleHelp, Layers3, MapPin, Menu, MessageCircle, Search, Share2, Smartphone, Sparkles, Scale, Store, UtensilsCrossed } from 'lucide-react';

const areas = [
  { title: 'Seu cardápio online', icon: UtensilsCrossed, summary: 'Uma página bonita e organizada para seus clientes conhecerem o que você oferece.', features: ['Produtos, categorias, fotos e preços', 'Uma página pública para cada estabelecimento', 'Atualizações direto pelo painel'] },
  { title: 'Importação assistida por IA', icon: Sparkles, summary: 'Aproveite fotos, PDFs ou planilhas para adiantar o cadastro do catálogo.', features: ['A IA sugere nomes, descrições e preços', 'Revise tudo antes de salvar', 'Menos digitação para colocar o cardápio em ordem'] },
  { title: 'Compartilhamento fácil', icon: Share2, summary: 'Envie seu cardápio digital para os clientes e facilite o acesso à sua vitrine.', features: ['Compartilhe pelo WhatsApp ou outros apps', 'Link próprio por estabelecimento', 'QR Code para abrir o cardápio'] },
  { title: 'Mais de um estabelecimento', icon: Layers3, summary: 'Organize diferentes unidades na mesma conta, com os dados separados por local.', features: ['Alterne entre os perfis da conta', 'Mantenha catálogo e endereço de cada unidade', 'Compartilhe o link certo de cada local'] },
  { title: 'Pesagem e comandas', icon: Scale, summary: 'Registre o peso, calcule o valor por quilo e acompanhe as comandas abertas.', features: ['Digite o peso ou tente a leitura serial compatível', 'Lance várias pesagens na mesma comanda', 'Confira o comprovante ao encerrar'] },
  { title: 'Acesso simples', icon: Smartphone, summary: 'Administre seu catálogo online pelo navegador do computador ou celular.', features: ['Sem instalar programa no computador', 'Acesso com sua conta', 'Cada estabelecimento fica no seu espaço'] },
];

const planNames = [
  { name: 'Cardápio', price: 'R$ 69,90', unit: 'pagamento único', label: 'Comece com sua vitrine digital' },
  { name: 'Operação', price: 'R$ 89,90', unit: 'por mês', label: 'Em planejamento' },
  { name: 'Gestão', price: 'R$ 149,90', unit: 'por mês', label: 'Em planejamento' },
  { name: 'Rede', price: 'R$ 249,90', unit: 'por mês', label: 'Em planejamento' },
];

export default function Home() {
  return <main className="marketing">
    <header className="marketing-header">
      <Link className="auth-brand" href="/"><span className="brand-mark">✳</span><span>Cardápio Digital Pro</span></Link>
      <nav><a href="#plataforma">Recursos</a><a href="#como-funciona">Como funciona</a><Link href="/planos">Planos</Link><a href="#duvidas">Dúvidas</a></nav>
      <details className="marketing-mobile-menu"><summary><Menu size={16}/> Menu</summary><div><a href="#plataforma">Recursos</a><a href="#como-funciona">Como funciona</a><a href="#planos">Planos</a><a href="#duvidas">Dúvidas</a><Link href="/entrar">Entrar na conta</Link></div></details>
      <div className="marketing-header-actions"><a className="header-whatsapp" href="https://wa.me/5511959130463?text=Ol%C3%A1%2C%20quero%20saber%20mais%20sobre%20o%20Card%C3%A1pio%20Digital%20Pro." target="_blank" rel="noopener noreferrer"><MessageCircle size={15}/> Falar no WhatsApp</a><Link href="/cadastro" className="primary-button">Criar meu cardápio <ArrowRight size={15}/></Link></div>
    </header>

    <section className="marketing-hero">
      <div className="marketing-copy">
        <span className="eyebrow"><span/> PARA RESTAURANTES, BARES, CAFÉS E MAIS</span>
        <h1>Seu cardápio digital no ar, <em>pronto para compartilhar.</em></h1>
        <p>Cadastre produtos, fotos, categorias e preços em uma página própria para cada estabelecimento. Compartilhe o link com seus clientes e mantenha o cardápio atualizado pelo painel.</p>
        <div className="marketing-actions"><Link className="primary-button" href="/cadastro">Criar meu cardápio <ArrowRight size={16}/></Link><Link href="/planos" className="secondary-button">Ver planos</Link></div>
        <div className="feature-points"><span><Check size={14}/> Link individual por estabelecimento</span><span><Check size={14}/> Compartilhe pelo WhatsApp ou QR Code</span></div>
      </div>
      <div className="marketing-art">
        <div className="art-halo"/>
        <div className="menu-phone" aria-label="Prévia de cardápio digital no celular">
          <div className="menu-phone-notch"><span/></div>
          <div className="menu-phone-screen">
            <div className="menu-phone-top"><span className="restaurant-mark">CA</span><span className="restaurant-heading"><b>Casa Amora</b><small><MapPin size={10}/> São Paulo · 2,4 km</small></span><Search size={17}/></div>
            <div className="restaurant-cover"><img src="https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=900&q=85" alt="Prévia ilustrativa de restaurante"/><span>PRÉVIA ILUSTRATIVA</span></div>
            <div className="restaurant-meta"><span>RESTAURANTE</span><b>Sabores que dão vontade de voltar.</b><small><i/> Aberto hoje · até 22h</small></div>
            <div className="menu-categories"><span className="active">Destaques</span><span>Lanches</span><span>Bebidas</span><span>Doces</span></div>
            <div className="menu-preview-heading"><b>Mais pedidos</b><span>Ver todos</span></div>
            <article className="menu-product"><img src="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=500&q=80" alt="Hambúrguer artesanal"/><div><span>DESTAQUE DA CASA</span><b>Smash da Casa</b><small>Pão brioche, queijo e molho especial</small><strong>R$ 32,90</strong></div><span className="menu-product-tag">Ver detalhes</span></article>
            <article className="menu-product compact"><img src="https://images.unsplash.com/photo-1571407970349-bc81e7e96d47?auto=format&fit=crop&w=300&q=75" alt="Pizza artesanal"/><div><b>Pizza Margherita</b><small>Tomate, queijo e manjericão</small><strong>R$ 48,00</strong></div><span className="menu-product-tag">Ver detalhes</span></article>
            <div className="menu-phone-bottom"><span>Veja o cardápio completo</span><ArrowRight size={15}/></div>
          </div>
        </div>
        <div className="art-label art-label-top"><span className="art-label-icon"><UtensilsCrossed size={16}/></span><span><b>Seu cardápio digital</b><small>Fotos, preços e categorias no lugar</small></span></div>
        <div className="art-label art-label-bottom"><span className="art-label-icon green"><Share2 size={16}/></span><span><b>Pronto para compartilhar</b><small>Link e QR Code do estabelecimento</small></span></div>
      </div>
    </section>

    <section className="benefit-strip"><span>UM CARDÁPIO PARA</span><b>Restaurantes</b><i>✳</i><b>Lanchonetes</b><i>✳</i><b>Pizzarias</b><i>✳</i><b>Padarias</b><i>✳</i><b>Cafeterias</b><i>✳</i><b>Bares e muito mais</b></section>

    <section className="marketing-features full-platform" id="plataforma">
      <div className="platform-heading"><span className="eyebrow">RECURSOS DISPONÍVEIS</span><h2>O essencial para apresentar e organizar seu cardápio.</h2><p>Comece pela vitrine digital e use as ferramentas de cadastro e atendimento que já estão disponíveis na plataforma.</p></div>
      <div className="platform-grid">{areas.map((area) => {const Icon=area.icon;return <article className="platform-card" key={area.title}>
        <div className="platform-card-top"><span className="platform-icon"><Icon size={20}/></span></div>
        <h3>{area.title}</h3><p>{area.summary}</p><ul>{area.features.map((feature)=><li key={feature}><Check size={13}/>{feature}</li>)}</ul>
      </article>})}</div>
    </section>

    <section className="platform-flow" id="como-funciona"><div className="flow-heading"><span className="eyebrow">É SIMPLES COMEÇAR</span><h2>Seu cardápio em três passos.</h2><p>Você monta a vitrine e decide o que compartilhar com seus clientes.</p></div>
      <div className="flow-steps"><article><span>01</span><Smartphone size={22}/><h3>Crie seu acesso</h3><p>Entre na plataforma pelo navegador e abra sua conta.</p></article><article><span>02</span><Store size={22}/><h3>Cadastre seu negócio</h3><p>Informe os dados do estabelecimento que vai aparecer no cardápio.</p></article><article><span>03</span><Share2 size={22}/><h3>Publique e compartilhe</h3><p>Inclua produtos, fotos e preços, depois envie o link ou QR Code.</p></article></div>
    </section>

    <section className="home-plans" id="planos"><div className="home-plans-heading"><div><span className="eyebrow">PLANOS PARA CADA FASE DO NEGÓCIO</span><h2>Comece no tamanho certo.</h2><p>O plano Cardápio está disponível. Os planos mensais estão em planejamento e serão liberados quando seus recursos estiverem prontos.</p></div><Link className="plain-link" href="/planos">Comparar planos <ArrowRight size={14}/></Link></div>
      <div className="home-plan-grid">{planNames.map((plan,index)=><article key={plan.name} className={index===1?'home-plan-featured':''}>{index===1&&<span className="home-plan-tag">Recomendado</span>}<span>{plan.name}</span><strong>{plan.price}</strong><small>{plan.unit}</small><p>{plan.label}</p></article>)}</div>
    </section>

    <section className="home-faq" id="duvidas"><div><span className="eyebrow"><CircleHelp size={14}/> DÚVIDAS RÁPIDAS</span><h2>Antes de começar.</h2></div><div className="home-faq-list"><details><summary>Meu cliente precisa instalar um aplicativo?</summary><p>Não. O cliente abre o link do cardápio no navegador do celular.</p></details><details><summary>O cardápio já recebe pedidos e pagamentos online?</summary><p>Hoje, o cardápio apresenta os produtos, fotos, categorias e preços. Pedido online e pagamento pelo cardápio ainda não estão disponíveis.</p></details><details><summary>Posso importar os produtos com IA?</summary><p>Sim. Envie uma foto, PDF ou planilha, revise as informações sugeridas e confirme o cadastro.</p></details><details><summary>A balança vai funcionar automaticamente?</summary><p>A pesagem manual e as comandas estão disponíveis. A leitura automática depende do modelo, do cabo e da configuração da balança e deve ser conferida no equipamento.</p></details></div></section>

    <section className="marketing-cta"><div><small>ELEVO DIGITAL · CARDÁPIO DIGITAL PRO</small><h2>Coloque seu cardápio no ar.</h2><p>Cadastre seu estabelecimento, organize seus produtos e compartilhe sua página com os clientes.</p></div><Link href="/cadastro" className="button-light">Criar meu cardápio <ArrowRight size={16}/></Link></section>
    <footer className="marketing-footer"><Link className="auth-brand" href="/"><span className="brand-mark">✳</span><span>Cardápio Digital Pro</span></Link><span>Uma plataforma da Elevo Digital</span><Link href="/planos">Conhecer planos</Link></footer>
    <a className="home-whatsapp" href="https://wa.me/5511959130463?text=Ol%C3%A1%2C%20quero%20conhecer%20o%20Card%C3%A1pio%20Digital%20Pro." target="_blank" rel="noopener noreferrer" aria-label="Fale com a gente pelo WhatsApp">
      <MessageCircle size={21} aria-hidden="true"/><span>Fale com a gente</span>
    </a>
  </main>;
}
