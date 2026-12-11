import Link from 'next/link';
import { ArrowDown, ArrowRight, Check, CircleDollarSign, ClipboardList, CookingPot, Gauge, Layers3, LayoutDashboard, ShoppingBasket, Smartphone, Store, UtensilsCrossed } from 'lucide-react';

const areas = [
  { title: 'Cardápio digital', status: 'Disponível agora', live: true, icon: UtensilsCrossed, summary: 'Monte uma vitrine profissional para cada estabelecimento, com catálogo próprio e link público.', features: ['Produtos, categorias, fotos e preços', 'Página pública por estabelecimento', 'Dados independentes por unidade'] },
  { title: 'PDV e atendimento', status: 'Em implantação', live: false, icon: ShoppingBasket, summary: 'Centralize o atendimento no balcão, nas mesas e nos pedidos para retirada ou delivery.', features: ['PDV e formas de pagamento', 'Mesas, comandas e garçons', 'Pedidos e observações'] },
  { title: 'Cozinha e delivery', status: 'Em implantação', live: false, icon: CookingPot, summary: 'Acompanhe o pedido entre atendimento, preparo e entrega.', features: ['Fila de preparo por setor', 'Etapas do pedido', 'Impressão de pedidos'] },
  { title: 'Gestão do negócio', status: 'Em implantação', live: false, icon: LayoutDashboard, summary: 'Organize a rotina e acompanhe os números de cada unidade.', features: ['Estoque e fornecedores', 'Clientes e contas', 'Relatórios de vendas e financeiro'] },
  { title: 'Dispositivos e integrações', status: 'Compatibilidade por modelo', live: false, icon: Gauge, summary: 'Prepare a operação para trabalhar com os equipamentos usados no seu estabelecimento.', features: ['Impressoras térmicas 58 mm e 80 mm', 'Balanças e leitores de código de barras', 'Conexões e setores de impressão'] },
  { title: 'Multiestabelecimento', status: 'Disponível agora', live: true, icon: Layers3, summary: 'Uma conta para administrar vários negócios, com configurações e cardápios separados.', features: ['Alternância entre unidades', 'Plano e situação por unidade', 'Expansão sem criar outra conta'] },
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
        <h1>Seu restaurante,<br/><em>no ritmo do seu negócio.</em></h1>
        <p>Cardápio, atendimento e gestão em uma plataforma que acompanha cada unidade. Comece com sua vitrine digital e expanda a operação pela mesma conta.</p>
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
      <div className="platform-heading"><span className="eyebrow">UMA PLATAFORMA PARA A OPERAÇÃO INTEIRA</span><h2>Conheça o Cardápio Digital Pro</h2><p>Veja as áreas do sistema e escolha o que faz sentido para cada unidade.</p></div>
      <div className="platform-grid">{areas.map((area) => {const Icon=area.icon;return <article className={`platform-card${area.live?' platform-live':''}`} key={area.title}>
        <div className="platform-card-top"><span className="platform-icon"><Icon size={18}/></span><span className={`platform-status${area.live?' is-live':''}`}><i/>{area.status}</span></div>
        <h3>{area.title}</h3><p>{area.summary}</p><ul>{area.features.map((feature)=><li key={feature}><Check size={13}/>{feature}</li>)}</ul>
      </article>})}</div>
      <p className="platform-availability"><Check size={14}/> Hoje, o cadastro, o multiestabelecimento, o catálogo e o cardápio público estão disponíveis. As demais áreas aparecem na visão completa do produto e serão liberadas quando estiverem prontas para uso.</p>
    </section>

    <section className="platform-flow" id="como-funciona"><div className="flow-heading"><span className="eyebrow">COMECE SIMPLES. CRESÇA COM CONTROLE.</span><h2>Seu próximo passo cabe na sua operação.</h2></div>
      <div className="flow-steps"><article><span>01</span><Smartphone size={20}/><h3>Crie seu acesso</h3><p>Use um e-mail e senha para entrar no painel.</p></article><ArrowDown className="flow-arrow" size={17}/><article><span>02</span><Store size={20}/><h3>Cadastre a unidade</h3><p>Informe o nome e o segmento. O sistema prepara o espaço do estabelecimento.</p></article><ArrowDown className="flow-arrow" size={17}/><article><span>03</span><ClipboardList size={20}/><h3>Publique o cardápio</h3><p>Adicione produtos, fotos, categorias e preços e compartilhe o link.</p></article></div>
    </section>

    <section className="home-plans" id="planos"><div className="home-plans-heading"><div><span className="eyebrow">PLANOS POR UNIDADE</span><h2>Comece no tamanho certo.</h2><p>A primeira unidade começa pelo Cardápio. Nas próximas, escolha o nível adequado para cada operação.</p></div><Link className="plain-link" href="/planos">Comparar planos <ArrowRight size={14}/></Link></div>
      <div className="home-plan-grid">{planNames.map((plan,index)=><article key={plan.name} className={index===1?'home-plan-featured':''}><span>{plan.name}</span><strong>{plan.price}</strong><small>{plan.unit}</small><p>{plan.label}</p></article>)}</div>
      <div className="home-plan-note"><CircleDollarSign size={16}/><span><b>Sem confundir as unidades.</b> Planos mensais são cobrados por unidade; o plano Rede informa o valor de cada unidade ativa.</span></div>
    </section>

    <section className="marketing-cta"><div><small>ELEVO DIGITAL · CARDÁPIO DIGITAL PRO</small><h2>Organize sua primeira unidade hoje.</h2><p>Crie sua conta e monte o espaço digital do seu negócio.</p></div><Link href="/cadastro" className="button-light">Criar meu acesso <ArrowRight size={16}/></Link></section>
    <footer className="marketing-footer"><Link className="auth-brand" href="/"><span className="brand-mark">✳</span><span>cardápio<span className="accent">.</span><small>ELEVO DIGITAL</small></span></Link><span>Cardápio Digital Pro · Uma plataforma da Elevo Digital</span><Link href="/planos">Conhecer planos</Link></footer>
  </main>;
}
