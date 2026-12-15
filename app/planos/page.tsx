import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, Layers3, Sparkles, Store } from 'lucide-react';

const plans = [
  {
    name: 'Cardápio',
    price: 'R$ 69,90',
    suffix: 'pagamento único',
    description: 'Sua vitrine digital sempre atualizada, simples de administrar e fácil de compartilhar.',
    items: ['Produtos, categorias e fotos', 'Descrições e preços', 'Seu cardápio pronto para compartilhar', 'Implantação assistida para começar'],
    note: 'Acesso inicial do Cardápio Digital Pro, sem mensalidade.',
    featured: false,
  },
  {
    name: 'Operação',
    price: 'R$ 89,90',
    suffix: '/ mês',
    description: 'Próxima etapa: reunir ferramentas de atendimento e operação.',
    items: ['Planejado: pedidos e observações', 'Planejado: preparo e atendimento', 'Será liberado quando os recursos estiverem prontos'],
    note: 'Ainda não disponível para contratação.',
    featured: true,
  },
  {
    name: 'Gestão',
    price: 'R$ 149,90',
    suffix: '/ mês',
    description: 'Etapa futura: ferramentas para acompanhar a gestão do negócio.',
    items: ['Planejado: estoque, clientes e fornecedores', 'Planejado: financeiro e relatórios', 'Será liberado quando os recursos estiverem prontos'],
    note: 'Ainda não disponível para contratação.',
    featured: false,
  },
];

export const metadata = {
  title: 'Planos | Cardápio Digital Pro',
  description: 'Compare os planos mensais do Cardápio Digital Pro e escolha os recursos para a rotina do seu negócio.',
};

export default function PlansPage() {
  return <main className="plans-page">
    <header className="plans-header">
      <Link className="auth-brand" href="/"><span className="brand-mark">✳</span><span>Cardápio Digital Pro</span></Link>
      <nav><Link href="/">Início</Link><Link href="/entrar">Entrar</Link><Link className="plans-login" href="/cadastro">Criar acesso <ArrowRight size={14}/></Link></nav>
    </header>

    <section className="plans-hero">
      <span className="plans-eyebrow"><Sparkles size={14}/> PLANOS PARA CADA MOMENTO DO SEU NEGÓCIO</span>
      <h1>Comece com o essencial.<br/><em>Amplie quando precisar.</em></h1>
      <p>Organize seu cardápio, atenda seus clientes e acompanhe o negócio em um só lugar. Escolha o plano que combina com a sua rotina.</p>
      <div className="plans-promise"><Check size={16}/><span><b>Uma conta, vários estabelecimentos.</b> Organize os perfis na mesma conta e confira o valor final antes de confirmar qualquer plano.</span></div><p className="plans-timing">O plano Cardápio, por R$ 69,90 em pagamento único, está disponível. Operação, Gestão e Rede são planos futuros: seus recursos e assinaturas ainda estão em desenvolvimento e não podem ser contratados agora.</p>
    </section>

    <section className="ml-access">
      <div className="ml-icon"><Store size={19}/></div>
      <div><span className="plans-label">JÁ TEM O ACESSO INICIAL?</span><h2>Seu cardápio pode começar hoje.</h2><p>Crie sua conta, apresente seu estabelecimento e organize produtos, fotos, categorias e preços. Se precisar, você encontra orientação para dar os primeiros passos.</p></div>
      <Link className="plans-primary" href="/cadastro">Criar meu acesso <ArrowRight size={15}/></Link>
    </section>

    <section className="plans-section" id="planos">
      <div className="plans-section-title"><div><span className="plans-label">PLANOS PARA O SEU NEGÓCIO</span><h2>Um bom começo. Mais recursos quando precisar.</h2><p>O Cardápio pode ser contratado agora. Os demais planos estão apresentados como referência do que vem pela frente.</p></div><span className="per-unit"><Layers3 size={15}/> Uma conta, seus estabelecimentos</span></div>
      <div className="plans-grid">
        {plans.map((plan) => <article className={`plan-card${plan.featured ? ' plan-featured' : ''}`} key={plan.name}>
          {plan.featured && <div className="plan-ribbon">RECOMENDADO</div>}
          <span className="plan-name">{plan.name}</span>
          <p className="plan-description">{plan.description}</p>
          <div className="plan-price"><strong>{plan.price}</strong><span>{plan.suffix}</span></div>
          <div className="plan-divider"/>
          <span className="plan-includes">O que está incluído</span>
          <ul>{plan.items.map((item) => <li key={item}><Check size={14}/>{item}</li>)}</ul>
          <p className="plan-note">{plan.note}</p>
        </article>)}
      </div>
      <div className="network-card"><div className="network-icon"><Store size={20}/></div><div className="network-copy"><span className="plans-label">PLANO FUTURO · AINDA NÃO DISPONÍVEL</span><h3>Rede</h3><p>Planejado para reunir a visão dos estabelecimentos em uma conta quando os recursos estiverem prontos.</p></div><div className="network-price"><strong>R$ 249,90</strong><span>por mês · referência</span><small>Não disponível para contratação</small></div></div>
    </section>

    <section className="plans-faq"><h2>Um começo acompanhado de perto</h2><p className="plans-faq-intro">O plano Cardápio ajuda você a apresentar seu negócio online. Os recursos adicionais serão lançados por etapas.</p><div className="plans-faq-grid"><article><b>Seu negócio, na mesma conta</b><p>Organize os perfis dos estabelecimentos e mantenha as informações de cada um no lugar.</p></article><article><b>Ajuda para começar</b><p>Conte com orientação para apresentar seus produtos e colocar seu cardápio em ordem.</p></article><article><b>Mais recursos em breve</b><p>Pedidos, gestão e planos mensais serão anunciados quando estiverem prontos para uso.</p></article></div></section>
    <footer className="plans-footer"><Link href="/">✳ Cardápio Digital Pro</Link><span>Uma plataforma da Elevo Digital</span><Link href="/entrar"><ArrowLeft size={13}/> Acessar minha conta</Link></footer>
  </main>;
}
