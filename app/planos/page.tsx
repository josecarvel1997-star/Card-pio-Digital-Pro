import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, Layers3, Sparkles, Store } from 'lucide-react';
import { getPublicPlanCatalog } from '@/lib/plans/public';

const planDescriptions = {
  cardapio: 'Publique seus produtos e compartilhe uma página própria para o estabelecimento.',
  operacao: 'Tudo do Cardápio, com os módulos de atendimento em desenvolvimento.',
  gestao: 'Tudo do Operação, com os módulos de gestão em desenvolvimento.',
  rede: 'Tudo do Gestão para até três unidades, com visão conjunta em desenvolvimento.',
} as const;

export const metadata = {
  title: 'Planos | Cardápio Digital Pro',
  description: 'Compare os planos mensais do Cardápio Digital Pro e escolha os recursos para a rotina do seu negócio.',
};

export default async function PlansPage() {
  const plans = await getPublicPlanCatalog();
  return <main className="plans-page">
    <header className="plans-header">
      <Link className="auth-brand" href="/"><span className="brand-mark">✳</span><span>Cardápio Digital Pro</span></Link>
      <nav><Link href="/">Início</Link><Link href="/entrar">Entrar</Link><Link className="plans-login" href="/cadastro">Criar acesso <ArrowRight size={14}/></Link></nav>
    </header>

    <section className="plans-hero">
      <span className="plans-eyebrow"><Sparkles size={14}/> PLANOS PARA CADA MOMENTO DO SEU NEGÓCIO</span>
      <h1>Seu cardápio digital no ar,<br/><em>pronto para compartilhar.</em></h1>
      <p>Comece com um pagamento único de R$ 69,90. Quando quiser organizar pedidos e gestão, escolha um plano mensal.</p>
      <div className="plans-hero-actions"><Link className="plans-primary" href="/cadastro">Criar meu cardápio <ArrowRight size={15}/></Link><Link className="plans-secondary" href="#planos">Ver planos</Link></div>
      <div className="plans-promise"><Check size={16}/><span><b>Uma conta para administrar seus estabelecimentos.</b> Cada plano informa com clareza quantas unidades inclui.</span></div><p className="plans-timing">Os módulos ainda em desenvolvimento serão liberados quando estiverem prontos e não são apresentados como recursos disponíveis.</p>
    </section>

    <section className="ml-access">
      <div className="ml-icon"><Store size={19}/></div>
      <div><span className="plans-label">JÁ TEM O ACESSO INICIAL?</span><h2>Seu cardápio pode começar hoje.</h2><p>Crie sua conta, apresente seu estabelecimento e organize produtos, fotos, categorias e preços. Se precisar, você encontra orientação para dar os primeiros passos.</p></div>
      <Link className="plans-primary" href="/cadastro">Criar meu cardápio <ArrowRight size={15}/></Link>
    </section>

    <section className="plans-section" id="planos">
      <div className="plans-section-title"><div><span className="plans-label">PLANOS PARA O SEU NEGÓCIO</span><h2>Um bom começo. Mais recursos quando precisar.</h2><p>Comece pelo cardápio e avance conforme os módulos forem sendo lançados.</p></div><span className="per-unit"><Layers3 size={15}/> Limites por conta</span></div>
      <div className="plans-grid">
        {plans.map((plan) => { const code = plan.plan_code; return <article className={`plan-card${code === 'operacao' ? ' plan-featured' : ''}`} key={code}>
          {code === 'operacao' && <div className="plan-ribbon">RECOMENDADO</div>}
          <span className="plan-name">{plan.display_name}</span>
          <p className="plan-description">{planDescriptions[code]}</p>
          <div className="plan-price"><strong>{plan.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong><span>{plan.billing_period === 'once' ? 'pagamento único' : '/ mês'}</span></div>
          <div className="plan-divider"/>
          <span className="plan-includes">Até {plan.unit_limit} {plan.unit_limit === 1 ? 'unidade' : 'unidades'}</span>
          <ul>{plan.features.map((feature) => <li key={feature.feature_code}><Check size={14}/><span>{feature.label}{!feature.available && <small className="plan-feature-status">Em desenvolvimento</small>}</span></li>)}</ul>
          {code !== 'cardapio' && <p className="plan-note">A assinatura e a liberação desses módulos serão oferecidas quando estiverem disponíveis.</p>}
        </article>; })}
      </div>
    </section>

    <section className="plans-faq"><h2>Um começo acompanhado de perto</h2><p className="plans-faq-intro">A orientação para organizar seu cardápio faz parte dos planos. Nossa equipe ajuda você a entender os primeiros passos e aproveitar os recursos escolhidos.</p><div className="plans-faq-grid"><article><b>Seu negócio, na mesma conta</b><p>Organize seus estabelecimentos e mantenha as informações de cada um no lugar.</p></article><article><b>Ajuda para começar</b><p>Conte com orientação para apresentar seus produtos e colocar seu cardápio em ordem.</p></article><article><b>Mais organização no dia a dia</b><p>Escolha recursos de atendimento e gestão para acompanhar a rotina do seu negócio.</p></article></div></section>
    <footer className="plans-footer"><Link href="/">✳ Cardápio Digital Pro</Link><span>Uma plataforma da Elevo Digital</span><Link href="/entrar"><ArrowLeft size={13}/> Acessar minha conta</Link></footer>
  </main>;
}
