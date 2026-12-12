'use client';

import { useMemo, useState } from 'react';
import { createEstablishment } from '@/app/actions';

type PlanCode = 'cardapio' | 'operacao' | 'gestao' | 'rede';
type PlanRow = { plan_code: PlanCode; status: 'active' | 'pending' | 'suspended'; price: number | string; billing_period: 'once' | 'monthly' };
const planOptions: { code: PlanCode; name: string; price: number; billing: string; description: string; modules: string[] }[] = [
  { code: 'cardapio', name: 'Cardápio', price: 69.9, billing: 'pagamento único', description: 'Para publicar o cardápio e organizar pesagens no atendimento.', modules: ['Produtos, categorias, fotos e preços', 'Pesagem e comandas com balança e leitor', 'Link público do cardápio'] },
  { code: 'operacao', name: 'Operação', price: 89.9, billing: 'por mês', description: 'Para organizar o atendimento e os pedidos.', modules: ['Tudo do Cardápio', 'Pedidos, preparo e atendimento'] },
  { code: 'gestao', name: 'Gestão', price: 149.9, billing: 'por mês', description: 'Para acompanhar a rotina e os resultados do negócio.', modules: ['Tudo de Operação', 'Estoque, clientes, fornecedores e contas'] },
  { code: 'rede', name: 'Rede', price: 249.9, billing: 'por mês', description: 'Para acompanhar todos os seus estabelecimentos em conjunto.', modules: ['Tudo de Gestão', 'Visão conjunta dos estabelecimentos'] },
];
const rank: Record<PlanCode, number> = { cardapio: 0, operacao: 1, gestao: 2, rede: 3 };
const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function EstablishmentForm({ error, initial = false, existingUnits = 0, currentPlans = [] }: { error?: string; initial?: boolean; existingUnits?: number; currentPlans?: PlanRow[] }) {
  const recommended = useMemo<PlanCode>(() => {
    const active = currentPlans.filter((plan) => plan.status === 'active');
    if (!active.length) return 'operacao';
    return active.reduce<PlanCode>((best, plan) => rank[plan.plan_code] > rank[best] ? plan.plan_code : best, 'cardapio');
  }, [currentPlans]);
  const [selected, setSelected] = useState<PlanCode>(initial ? 'cardapio' : recommended);
  const option = planOptions.find((plan) => plan.code === selected)!;
  const activeMonthly = currentPlans.filter((plan) => plan.status === 'active' && plan.billing_period === 'monthly').reduce((sum, plan) => sum + Number(plan.price), 0);
  const pendingMonthly = currentPlans.filter((plan) => plan.status === 'pending' && plan.billing_period === 'monthly').reduce((sum, plan) => sum + Number(plan.price), 0);
  const selectedMonthly = selected === 'cardapio' ? 0 : option.price;
  const estimatedMonthly = activeMonthly + pendingMonthly + selectedMonthly;

  return <>
    {error && <div className="auth-error">{error}</div>}
    <form className="product-form store-form" action={createEstablishment} encType="multipart/form-data">
      {initial && <input type="hidden" name="initial_setup" value="true"/>}
      <p className="required-legend"><span aria-hidden="true">*</span> Preencha os campos marcados para criar um perfil completo.</p>
      {initial ? <input type="hidden" name="plan_code" value="cardapio"/> : <>
        <section className="unit-plan-context" aria-label="Resumo da conta">
          <strong>{existingUnits} {existingUnits === 1 ? 'unidade cadastrada' : 'unidades cadastradas'}</strong>
          <span>Cada estabelecimento tem um plano próprio. Com base na sua conta, sugerimos <b>{planOptions.find((plan) => plan.code === recommended)?.name}</b>; você pode escolher outra opção.</span>
          {(activeMonthly > 0 || pendingMonthly > 0) && <span>Mensalidade atual da conta: {money(activeMonthly)}{pendingMonthly > 0 ? ` · mais ${money(pendingMonthly)} aguardando confirmação` : ''}</span>}
        </section>
        <fieldset className="unit-plan-options">
          <legend>Escolha o plano deste estabelecimento</legend>
          {planOptions.map((plan) => <label className={`unit-plan-option${selected === plan.code ? ' selected' : ''}`} key={plan.code}>
            <input type="radio" name="plan_code" value={plan.code} checked={selected === plan.code} onChange={() => setSelected(plan.code)}/>
            <span className="unit-plan-option-main"><b>{plan.name}</b><small>{plan.description}</small><small>{plan.modules.join(' · ')}</small></span>
            <span className="unit-plan-option-price"><b>{money(plan.price)}</b><small>{plan.billing}</small></span>
          </label>)}
        </fieldset>
        <section className="unit-plan-summary" aria-live="polite">
          <strong>Resumo da sua escolha</strong>
          <span>{selected === 'cardapio' ? `${money(option.price)} em pagamento único` : `${money(option.price)} por mês`}</span>
          <small>{selected === 'cardapio' ? 'Pagamento único deste estabelecimento; não altera as mensalidades dos demais.' : `Com esta escolha, a mensalidade estimada da conta será ${money(estimatedMonthly)}. O valor soma os planos mensais de cada estabelecimento ativo e os que aguardam confirmação.`}</small>
        </section>
      </>}
      <section className="profile-form-section"><div><span className="eyebrow">01 · APRESENTAÇÃO</span><h2>Como seus clientes vão conhecer o negócio</h2><p>Nome, tipo de negócio, WhatsApp e cidade criam um perfil claro. Você pode adicionar fotos e outros detalhes depois.</p></div>
        <label><span>Nome do estabelecimento <i className="required-mark" aria-hidden="true">*</i></span><input required name="name" minLength={2} maxLength={100} placeholder="Ex.: Bistrô da Praça" autoFocus/><small>Use o nome que seus clientes reconhecem.</small></label>
        <label><span>Tipo de negócio <i className="required-mark" aria-hidden="true">*</i></span><select name="kind" required>{['Restaurante','Lanchonete','Hamburgueria','Pizzaria','Marmitaria','Cafeteria','Padaria','Bar','Cantina','Confeitaria','Rotisserie','Sorveteria','Food Truck','Loja de açaí','Loja de conveniência','Outro'].map((type)=><option key={type}>{type}</option>)}</select><small>Escolha a categoria que melhor descreve seu estabelecimento.</small></label>
        <label>Frase de destaque (opcional)<input name="tagline" maxLength={120} placeholder="Ex.: Sabores que dão vontade de voltar"/></label>
        <label>Sobre o estabelecimento<textarea name="description" maxLength={500} placeholder="Conte o que torna seu negócio especial" rows={3}/></label>
      </section>
      <section className="profile-form-section"><div><span className="eyebrow">02 · IDENTIDADE VISUAL</span><h2>Deixe o cardápio com a cara da sua marca</h2><p>Imagens JPEG, PNG ou WebP de até 5 MB cada. Você pode adicionar ou trocar depois.</p></div>
        <div className="form-line"><label>Logo ou foto de perfil<input type="file" name="logo" accept="image/jpeg,image/png,image/webp"/></label><label>Foto de capa<input type="file" name="cover" accept="image/jpeg,image/png,image/webp"/></label></div>
      </section>
      <section className="profile-form-section"><div><span className="eyebrow">03 · LOCALIZAÇÃO E CONTATO</span><h2>Facilite o contato com o estabelecimento</h2></div>
        <label><span>WhatsApp do estabelecimento <i className="required-mark" aria-hidden="true">*</i></span><input required name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={24} placeholder="Ex.: (11) 95913-0463"/><small>Inclua o DDD. Esse é o número que receberá os contatos pelo cardápio.</small></label>
        <div className="form-line"><label><span>Cidade <i className="required-mark" aria-hidden="true">*</i></span><input required name="city" minLength={2} maxLength={100} autoComplete="address-level2" placeholder="Ex.: São Paulo"/><small>Ajuda seus clientes a encontrar e identificar o negócio.</small></label><label>Endereço (opcional)<input name="address" maxLength={180} autoComplete="street-address" placeholder="Rua, número e bairro"/></label></div>
        <label>Horário de atendimento<input name="opening_hours" list="business-hours-suggestions" maxLength={180} placeholder="Selecione uma sugestão ou digite"/><datalist id="business-hours-suggestions"><option value="Todos os dias, das 11h às 22h"/><option value="Segunda a sexta, das 9h às 18h"/><option value="Segunda a sábado, das 9h às 18h"/><option value="Terça a domingo, das 18h às 23h"/><option value="Segunda a sábado, das 18h às 23h"/><option value="Sábado e domingo, das 10h às 22h"/></datalist><small>Escolha um exemplo ou informe os dias e horários do seu estabelecimento.</small></label>
      </section>
      <p className="store-slug-hint">O endereço público do cardápio será criado automaticamente. Você poderá alterá-lo depois. {initial ? 'O primeiro estabelecimento começa pelo Cardápio: pagamento único de R$ 69,90, com pesagem e comandas incluídas.' : 'Ao continuar, a nova unidade e o plano ficam pendentes. Você poderá concluir o pagamento online; a ativação acontece após a confirmação.'}</p>
      <button className="primary-button">{initial ? 'Criar primeiro estabelecimento' : `Solicitar ${option.name} para esta unidade`}</button>
    </form>
  </>;
}
