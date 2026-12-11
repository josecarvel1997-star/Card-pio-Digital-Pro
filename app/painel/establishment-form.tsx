'use client';

import { useMemo, useState } from 'react';
import { createEstablishment } from '@/app/actions';

type PlanCode = 'cardapio' | 'operacao' | 'gestao' | 'rede';
type PlanRow = { plan_code: PlanCode; status: 'active' | 'pending' | 'suspended'; price: number | string; billing_period: 'once' | 'monthly' };
const planOptions: { code: PlanCode; name: string; price: number; billing: string; description: string; modules: string[] }[] = [
  { code: 'cardapio', name: 'Cardápio', price: 69.9, billing: 'pagamento único', description: 'Para publicar a vitrine digital de uma unidade.', modules: ['Produtos, categorias, fotos e preços', 'Link público do cardápio'] },
  { code: 'operacao', name: 'Operação', price: 89.9, billing: 'por unidade / mês', description: 'Para uma unidade com atendimento e pedidos.', modules: ['Inclui Cardápio', 'PDV, pedidos, cozinha, mesas e delivery (em implantação)'] },
  { code: 'gestao', name: 'Gestão', price: 149.9, billing: 'por unidade / mês', description: 'Para ampliar o controle administrativo da unidade.', modules: ['Inclui Operação', 'Estoque, clientes, fornecedores e financeiro (em implantação)'] },
  { code: 'rede', name: 'Rede', price: 249.9, billing: 'por unidade ativa / mês', description: 'Para administrar uma operação com várias unidades.', modules: ['Inclui Gestão', 'Visão centralizada da rede (em implantação)'] },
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
    <form className="product-form store-form" action={createEstablishment}>
      {initial && <input type="hidden" name="initial_setup" value="true"/>}
      {initial ? <input type="hidden" name="plan_code" value="cardapio"/> : <>
        <section className="unit-plan-context" aria-label="Resumo da conta">
          <strong>{existingUnits} {existingUnits === 1 ? 'unidade cadastrada' : 'unidades cadastradas'}</strong>
          <span>Plano recomendado com base nas unidades ativas: <b>{planOptions.find((plan) => plan.code === recommended)?.name}</b>. Você pode escolher outro plano para esta unidade.</span>
          {(activeMonthly > 0 || pendingMonthly > 0) && <span>Planos ativos: {money(activeMonthly)}{pendingMonthly > 0 ? ` · pendentes de confirmação: ${money(pendingMonthly)}` : ''}</span>}
        </section>
        <fieldset className="unit-plan-options">
          <legend>Escolha o plano desta unidade</legend>
          {planOptions.map((plan) => <label className={`unit-plan-option${selected === plan.code ? ' selected' : ''}`} key={plan.code}>
            <input type="radio" name="plan_code" value={plan.code} checked={selected === plan.code} onChange={() => setSelected(plan.code)}/>
            <span className="unit-plan-option-main"><b>{plan.name}</b><small>{plan.description}</small><small>{plan.modules.join(' · ')}</small></span>
            <span className="unit-plan-option-price"><b>{money(plan.price)}</b><small>{plan.billing}</small></span>
          </label>)}
        </fieldset>
        <section className="unit-plan-summary" aria-live="polite">
          <strong>Resumo para esta unidade</strong>
          <span>{selected === 'cardapio' ? `${money(option.price)} em pagamento único` : `${money(option.price)} por mês para esta unidade`}</span>
          <small>Estimativa mensal após confirmar as unidades pendentes: {money(estimatedMonthly)}. Considera planos ativos, pendentes e esta nova unidade. A escolha não troca os planos anteriores.</small>
        </section>
      </>}
      <label>Nome do estabelecimento<input required name="name" minLength={2} maxLength={100} placeholder="Ex.: Bistrô da Praça" autoFocus/></label>
      <label>Tipo de negócio<select name="kind">{['Restaurante','Lanchonete','Hamburgueria','Pizzaria','Marmitaria','Cafeteria','Padaria','Bar','Cantina','Confeitaria','Rotisserie','Sorveteria','Food Truck','Loja de açaí','Loja de conveniência','Outro'].map((type)=><option key={type}>{type}</option>)}</select></label>
      <details className="optional-store-fields"><summary>Adicionar WhatsApp e descrição (opcional)</summary>
        <label>WhatsApp<input name="phone" inputMode="tel" maxLength={24} placeholder="5511999999999"/></label>
        <label>Descrição<input name="description" maxLength={500} placeholder="Apresente seu negócio"/></label>
      </details>
      <p className="store-slug-hint">O endereço público do cardápio será criado automaticamente. Você poderá alterá-lo depois. {initial ? 'O primeiro estabelecimento começa pelo Cardápio: pagamento único de R$ 69,90.' : 'Ao continuar, a nova unidade e o plano serão registrados como pendentes. Não há cobrança automática; a ativação ocorre após confirmar o pagamento.'}</p>
      <button className="primary-button">{initial ? 'Criar primeiro estabelecimento' : `Solicitar ${option.name} para esta unidade`}</button>
    </form>
  </>;
}
