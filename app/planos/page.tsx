import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, Layers3, Sparkles, Store, Wrench } from 'lucide-react';

const plans = [
  {
    name: 'Cardápio',
    price: 'R$ 69,90',
    suffix: 'pagamento único · 1 unidade',
    description: 'Sua vitrine digital sempre atualizada, simples de administrar e fácil de compartilhar.',
    items: ['Produtos, categorias e fotos', 'Descrições e preços', 'Link público do estabelecimento', 'Gestão independente por unidade'],
    note: 'Acesso inicial do Cardápio Digital Pro, sem mensalidade.',
    featured: false,
  },
  {
    name: 'Operação',
    price: 'R$ 89,90',
    suffix: '/ unidade / mês',
    description: 'Para organizar atendimento e pedidos em um só fluxo.',
    items: ['Tudo do Cardápio', 'Pedidos e observações', 'Fila de preparo para cozinha', 'PDV, mesas e comandas'],
    note: 'Organize pedidos, preparo e atendimento em cada unidade.',
    featured: true,
  },
  {
    name: 'Gestão',
    price: 'R$ 149,90',
    suffix: '/ unidade / mês',
    description: 'Mais controle da rotina, dos custos e dos resultados do negócio.',
    items: ['Tudo do Operação', 'Estoque e fornecedores', 'Cadastro de clientes', 'Contas e relatórios financeiros'],
    note: 'Acompanhe os dados e a rotina administrativa do negócio.',
    featured: false,
  },
];

export const metadata = {
  title: 'Planos | Cardápio Digital Pro',
  description: 'Conheça os planos do Cardápio Digital Pro por estabelecimento e veja como expandir sua operação.',
};

export default function PlansPage() {
  return <main className="plans-page">
    <header className="plans-header">
      <Link className="auth-brand" href="/"><span className="brand-mark">✳</span><span>cardápio<span className="accent">.</span><small>ELEVO DIGITAL</small></span></Link>
      <nav><Link href="/">Início</Link><Link href="/entrar">Entrar</Link><Link className="plans-login" href="/cadastro">Criar acesso <ArrowRight size={14}/></Link></nav>
    </header>

    <section className="plans-hero">
      <span className="plans-eyebrow"><Sparkles size={14}/> PLANOS PARA CADA MOMENTO DO SEU NEGÓCIO</span>
      <h1>Comece com o essencial.<br/><em>Amplie quando precisar.</em></h1>
      <p>Uma plataforma para vários estabelecimentos. Escolha os recursos para cada unidade e evolua sua operação no seu ritmo.</p>
      <div className="plans-promise"><Check size={16}/><span><b>Planos por unidade.</b> Reúna os estabelecimentos do mesmo proprietário em uma única conta e escolha o plano de cada operação.</span></div><p className="plans-timing">O Cardápio é pagamento único. Operação, Gestão e Rede são cobrados mensalmente por unidade.</p>
    </section>

    <section className="ml-access">
      <div className="ml-icon"><Store size={19}/></div>
      <div><span className="plans-label">JÁ TEM ACESSO INICIAL?</span><h2>Seu acesso inicial está a um passo.</h2><p>Sua compra inicial de R$ 69,90 dá acesso à configuração do cardápio para uma unidade. Crie sua conta, cadastre uma unidade e organize produtos, categorias, fotos, descrições e preços.</p></div>
      <Link className="plans-primary" href="/cadastro">Criar meu acesso <ArrowRight size={15}/></Link>
    </section>

    <section className="plans-section" id="planos">
      <div className="plans-section-title"><div><span className="plans-label">ESCOLHA COMO CRESCER</span><h2>Pagamento único e planos mensais</h2><p>Comece apresentando seu cardápio e escolha os recursos para organizar atendimento e gestão de cada unidade.</p></div><span className="per-unit"><Layers3 size={15}/> Multiestabelecimento</span></div>
      <div className="plans-grid">
        {plans.map((plan) => <article className={`plan-card${plan.featured ? ' plan-featured' : ''}`} key={plan.name}>
          {plan.featured && <div className="plan-ribbon">MAIS ESCOLHIDO</div>}
          <span className="plan-name">{plan.name}</span>
          <p className="plan-description">{plan.description}</p>
          <div className="plan-price"><strong>{plan.price}</strong><span>{plan.suffix}</span></div>
          <div className="plan-divider"/>
          <span className="plan-includes">O que está incluído</span>
          <ul>{plan.items.map((item) => <li key={item}><Check size={14}/>{item}</li>)}</ul>
          <p className="plan-note">{plan.note}</p>
        </article>)}
      </div>
      <div className="network-card"><div className="network-icon"><Store size={20}/></div><div className="network-copy"><span className="plans-label">PARA QUEM OPERA EM MAIS DE UM ENDEREÇO</span><h3>Rede</h3><p>Gestão centralizada de várias unidades. A cobrança acompanha a quantidade de estabelecimentos ativos.</p></div><div className="network-price"><strong>R$ 249,90</strong><span>/ mês · por unidade ativa</span><small>Valor total = unidades ativas × R$ 249,90</small></div></div>
    </section>

    <section className="assisted-card"><div className="assisted-icon"><Wrench size={19}/></div><div><span className="plans-label">PREFERE COMEÇAR COM AJUDA?</span><h2>Implantação assistida opcional</h2><p>A equipe Elevo pode ajudar a organizar o cadastro inicial do cardápio. O serviço é contratado separadamente; o valor depende da quantidade de produtos e do trabalho necessário.</p></div><span className="assisted-tag">OPCIONAL</span></section>

    <section className="plans-faq"><h2>Feito para acompanhar sua operação</h2><div className="plans-faq-grid"><article><b>Vários estabelecimentos</b><p>Administre lojas diferentes pela mesma conta, mantendo cada cardápio separado.</p></article><article><b>Recursos para cada rotina</b><p>Combine atendimento, cozinha, mesas, estoque e gestão conforme as necessidades de cada unidade.</p></article><article><b>Equipamentos da sua operação</b><p>Conheça as opções para trabalhar com impressoras térmicas, balanças e leitores de código de barras.</p></article></div></section>
    <footer className="plans-footer"><Link href="/">✳ Cardápio Digital Pro</Link><span>Uma plataforma da Elevo Digital</span><Link href="/entrar"><ArrowLeft size={13}/> Acessar minha conta</Link></footer>
  </main>;
}
