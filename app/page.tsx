import Link from 'next/link';
import { ArrowDown, ArrowRight, Check, CircleDollarSign, ClipboardList, CookingPot, Gauge, Layers3, LayoutDashboard, MessageCircle, ShoppingBasket, Smartphone, Store, UtensilsCrossed } from 'lucide-react';

const areas = [
  { title: 'Cardápio digital', icon: UtensilsCrossed, summary: 'Apresente seus produtos com uma vitrine profissional para cada estabelecimento.', features: ['Cadastre produtos, categorias, fotos e preços', 'Compartilhe uma página própria para cada unidade', 'Mantenha as informações organizadas por negócio'] },
  { title: 'PDV e atendimento', icon: ShoppingBasket, summary: 'Tenha os recursos para organizar o atendimento no balcão, nas mesas e nos pedidos.', features: ['Vendas no PDV e formas de pagamento', 'Mesas, comandas e atendimento de garçons', 'Pedidos com adicionais e observações'] },
  { title: 'Cozinha e delivery', icon: CookingPot, summary: 'Conduza os pedidos do atendimento ao preparo e à entrega com mais clareza.', features: ['Pedidos organizados para a cozinha', 'Acompanhamento das etapas de preparo', 'Fluxo para retirada e delivery'] },
  { title: 'Gestão do negócio', icon: LayoutDashboard, summary: 'Centralize informações importantes para acompanhar a rotina e os resultados.', features: ['Estoque e fornecedores', 'Clientes e controle financeiro', 'Relatórios de vendas e desempenho'] },
  { title: 'Equipamentos', icon: Gauge, summary: 'Planeje uma operação integrada aos equipamentos usados no seu estabelecimento.', features: ['Impressoras térmicas de 58 mm e 80 mm', 'Balanças e leitores de código de barras', 'Organização por setores de impressão'] },
  { title: 'Várias unidades', icon: Layers3, summary: 'Administre mais de um estabelecimento usando uma única conta.', features: ['Acesse cada unidade pela mesma conta', 'Organize cardápios e configurações por local', 'Escolha o plano adequado para cada unidade'] },
];

const planNames = [
  { name: 'Cardápio', price: 'R$ 69,90', unit: 'pagamento único · 1 unidade', label: 'Comece com sua vitrine digital' },
  { name: 'Operação', price: 'R$ 89,90', unit: 'por unidade / mês', label: 'Atendimento e pedidos' },
  { name: 'Gestão', price: 'R$ 149,90', unit: 'por unidade / mês', label: 'Controle da rotina e resultados' },
  { name: 'Rede', price: 'R$ 249,90', unit: 'por unidade ativa / mês', label: 'Expansão multiestabelecimento' },
];

export default function Home() {
  return <main className="marketing">
    <header className="marketing-header">
      <Link className="auth-brand" href="/"><span className="brand-mark">✳</span><span>cardápio<span className="accent">.</span><small>ELEVO DIGITAL</small></span></Link>
      <nav><a href="#plataforma">Plataforma</a><a href="#como-funciona">Como funciona</a><Link href="/planos">Planos</Link><Link href="/entrar">Entrar</Link></nav>
      <Link href="/cadastro" className="primary-button">Criar meu acesso <ArrowRight size={15}/></Link>
    </header>

    <section className="marketing-hero">
      <div className="marketing-copy">
        <span className="eyebrow"><span/> TECNOLOGIA PARA NEGÓCIOS DE ALIMENTAÇÃO</span>
        <h1>Mais organização<br/><em>para o seu negócio.</em></h1>
        <p>Cuide do cardápio, dos pedidos e da gestão do seu restaurante em um só lugar. Apresente seus produtos com uma página própria e organize cada estabelecimento pela mesma conta.</p>
        <div className="marketing-actions"><Link className="primary-button" href="/cadastro">Criar meu acesso <ArrowRight size={16}/></Link><Link href="/planos" className="plain-link">Ver planos e valores</Link></div>
        <div className="feature-points"><span><Check size={14}/> Cardápio digital por unidade</span><span><Check size={14}/> Uma conta para vários estabelecimentos</span></div>
      </div>
      <div className="marketing-art">
        <div className="art-halo"/>
        <div className="art-console"><div className="console-top"><div className="console-brand"><span className="brand-mark">✳</span><b>Cardápio Digital Pro</b></div><span className="console-status"><i/> SUA OPERAÇÃO</span></div>
          <div className="console-welcome"><small>EXEMPLO · VISÃO MULTIUNIDADE</small><b>Seu negócio em um só lugar.</b><span>Escolha uma unidade para continuar.</span></div>
          <div className="console-units"><div><span className="unit-badge">UC</span><span><b>Unidade Centro</b><small>Cardápio e dados próprios</small></span><ArrowRight size={14}/></div><div><span className="unit-badge second">UN</span><span><b>Unidade Norte</b><small>Outra unidade da mesma conta</small></span><ArrowRight size={14}/></div></div>
          <div className="console-modules"><span><UtensilsCrossed size={15}/> Cardápio</span><span><ShoppingBasket size={15}/> Operação</span><span><LayoutDashboard size={15}/> Gestão</span></div>
        </div>
        <div className="art-float"><Layers3 size={16}/> Uma conta. Várias unidades. Dados separados.</div>
      </div>
    </section>

    <section className="benefit-strip"><span>FEITO PARA</span><b>Restaurantes</b><i>✳</i><b>Lanchonetes</b><i>✳</i><b>Pizzarias</b><i>✳</i><b>Padarias</b><i>✳</i><b>Cafeterias</b><i>✳</i><b>Bares e muito mais</b></section>

    <section className="marketing-features full-platform" id="plataforma">
      <div className="platform-heading"><span className="eyebrow">FEITO PARA A ROTINA DO SEU ESTABELECIMENTO</span><h2>Do cardápio à gestão, no mesmo sistema.</h2><p>Encontre em um só lugar as ferramentas para apresentar seu negócio, organizar o atendimento e acompanhar a operação.</p></div>
      <div className="platform-grid">{areas.map((area) => {const Icon=area.icon;return <article className="platform-card" key={area.title}>
        <div className="platform-card-top"><span className="platform-icon"><Icon size={20}/></span></div>
        <h3>{area.title}</h3><p>{area.summary}</p><ul>{area.features.map((feature)=><li key={feature}><Check size={13}/>{feature}</li>)}</ul>
      </article>})}</div>
    </section>

    <section className="platform-flow" id="como-funciona"><div className="flow-heading"><span className="eyebrow">SUA ROTINA, MAIS ORGANIZADA</span><h2>Comece em poucos passos.</h2></div>
      <div className="flow-steps"><article><span>01</span><Smartphone size={22}/><h3>Crie sua conta</h3><p>Acesse seu espaço de trabalho com seu e-mail e senha.</p></article><ArrowDown className="flow-arrow" size={17}/><article><span>02</span><Store size={22}/><h3>Cadastre seu estabelecimento</h3><p>Informe os dados do negócio e organize o ambiente da sua unidade.</p></article><ArrowDown className="flow-arrow" size={17}/><article><span>03</span><ClipboardList size={22}/><h3>Monte seu cardápio</h3><p>Inclua produtos, fotos, categorias e preços. Depois, compartilhe sua página.</p></article></div>
    </section>

    <section className="home-plans" id="planos"><div className="home-plans-heading"><div><span className="eyebrow">PLANOS POR UNIDADE</span><h2>Comece no tamanho certo.</h2><p>A primeira unidade começa pelo Cardápio. Nas próximas, escolha o nível adequado para cada operação.</p></div><Link className="plain-link" href="/planos">Comparar planos <ArrowRight size={14}/></Link></div>
      <div className="home-plan-grid">{planNames.map((plan,index)=><article key={plan.name} className={index===1?'home-plan-featured':''}><span>{plan.name}</span><strong>{plan.price}</strong><small>{plan.unit}</small><p>{plan.label}</p></article>)}</div>
      <div className="home-plan-note"><CircleDollarSign size={16}/><span><b>Sem confundir as unidades.</b> Planos mensais são cobrados por unidade; o plano Rede informa o valor de cada unidade ativa.</span></div>
    </section>

    <section className="marketing-cta"><div><small>ELEVO DIGITAL · CARDÁPIO DIGITAL PRO</small><h2>Deixe seu negócio pronto para ser encontrado.</h2><p>Crie sua conta, apresente seu cardápio e organize seus estabelecimentos em um só lugar.</p></div><Link href="/cadastro" className="button-light">Começar agora <ArrowRight size={16}/></Link></section>
    <footer className="marketing-footer"><Link className="auth-brand" href="/"><span className="brand-mark">✳</span><span>cardápio<span className="accent">.</span><small>ELEVO DIGITAL</small></span></Link><span>Cardápio Digital Pro · Uma plataforma da Elevo Digital</span><Link href="/planos">Conhecer planos</Link></footer>
    <a className="home-whatsapp" href="https://wa.me/5511959130463?text=Ol%C3%A1%2C%20quero%20conhecer%20o%20Card%C3%A1pio%20Digital%20Pro." target="_blank" rel="noopener noreferrer" aria-label="Fale com a gente pelo WhatsApp">
      <MessageCircle size={21} aria-hidden="true"/><span>Fale com a gente</span>
    </a>
  </main>;
}
