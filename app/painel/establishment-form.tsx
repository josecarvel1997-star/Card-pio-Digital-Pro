'use client';

import { useState } from 'react';
import { createEstablishment } from '@/app/actions';
import { FEATURE_LABELS, PLAN_CATALOG, PLAN_CODES, type PlanCode } from '@/lib/plans';
import type { PublicPlan } from '@/lib/plans/public';

type PlanRow = { plan_code: PlanCode; status: 'active' | 'pending' | 'suspended'; price: number | string; billing_period: 'once' | 'monthly' };
type AccountPlanRow = { plan_code: PlanCode; status: 'active' | 'pending' | 'suspended'; billing_period: 'once' | 'monthly'; current_period_end: string | null; cancel_at_period_end: boolean; grandfathered: boolean; unit_limit: number };
const descriptions: Record<PlanCode, string> = {
  cardapio: 'Para publicar o cardápio e organizar pesagens no atendimento.',
  operacao: 'Atendimento e pedidos; os módulos estão em desenvolvimento.',
  gestao: 'Gestão do negócio; os módulos estão em desenvolvimento.',
  rede: 'Até três unidades; a visão conjunta está em desenvolvimento.',
};
const fallbackPlanOptions = PLAN_CODES.map((code) => ({ code, ...PLAN_CATALOG[code], modules: PLAN_CATALOG[code].features.map((feature) => FEATURE_LABELS[feature]) }));
const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function EstablishmentForm({ error, initial = false, existingUnits = 0, currentPlans = [], accountPlan, plans: publicPlans }: { error?: string; initial?: boolean; existingUnits?: number; currentPlans?: PlanRow[]; accountPlan?: AccountPlanRow; plans?: PublicPlan[] }) {
  const planOptions = publicPlans?.map((plan) => ({
    code: plan.plan_code, name: plan.display_name, price: Number(plan.price), billingPeriod: plan.billing_period,
    unitLimit: plan.unit_limit, availableForSale: plan.available_for_sale,
    modules: plan.features.map((feature) => feature.label),
  })) ?? fallbackPlanOptions;
  const networkPlanActive = currentPlans.some((plan) => plan.plan_code === 'rede' && plan.status === 'active');
  const periodCurrent = !accountPlan?.current_period_end || new Date(accountPlan.current_period_end).getTime() > Date.now();
  const hasActiveNetwork = networkPlanActive && (!accountPlan || (accountPlan.plan_code === 'rede' && accountPlan.status === 'active' && periodCurrent && !accountPlan.cancel_at_period_end));
  const recommended: PlanCode = hasActiveNetwork ? 'rede' : 'cardapio';
  const [selected, setSelected] = useState<PlanCode>(initial ? 'cardapio' : recommended);
  const option = planOptions.find((plan) => plan.code === selected)!;
  const networkLimit = planOptions.find((plan) => plan.code === 'rede')?.unitLimit ?? PLAN_CATALOG.rede.unitLimit;
  const canCreate = existingUnits === 0 || (hasActiveNetwork && existingUnits < networkLimit);

  return <>
    {error && <div className="auth-error">{error}</div>}
    <form className="product-form store-form" action={createEstablishment} encType="multipart/form-data">
      {initial && <input type="hidden" name="initial_setup" value="true"/>}
      <p className="required-legend"><span aria-hidden="true">*</span> Preencha os campos marcados para criar um perfil completo.</p>
      {initial ? <input type="hidden" name="plan_code" value="cardapio"/> : <>
        <section className="unit-plan-context" aria-label="Resumo da conta">
          <strong>{existingUnits} {existingUnits === 1 ? 'unidade cadastrada' : 'unidades cadastradas'}</strong>
          <span>{hasActiveNetwork ? 'Sua assinatura Rede permite adicionar unidades até o limite de três, sem criar outra cobrança.' : 'Uma conta Cardápio inclui uma unidade. As unidades e os valores já contratados por clientes atuais serão preservados.'}</span>
          {!hasActiveNetwork && <span>Os planos mensais e os módulos de Operação e Gestão estão em desenvolvimento e ainda não podem ser contratados.</span>}
        </section>
        <fieldset className="unit-plan-options">
          <legend>Escolha o plano deste estabelecimento</legend>
          {planOptions.map((plan) => {
            const allowed = (plan.code === 'cardapio' && existingUnits === 0) || (plan.code === 'rede' && hasActiveNetwork && existingUnits < networkLimit);
            return <label className={`unit-plan-option${selected === plan.code ? ' selected' : ''}${!allowed ? ' disabled' : ''}`} key={plan.code}>
            <input type="radio" name="plan_code" value={plan.code} checked={selected === plan.code} disabled={!allowed} onChange={() => setSelected(plan.code)}/>
            <span className="unit-plan-option-main"><b>{plan.name}{plan.code === 'operacao' ? ' · Recomendado' : ''}</b><small>{descriptions[plan.code]}</small><small>{plan.modules.join(' · ')}</small></span>
            <span className="unit-plan-option-price"><b>{hasActiveNetwork && plan.code === 'rede' ? 'Incluída' : money(plan.price)}</b><small>{hasActiveNetwork && plan.code === 'rede' ? `no plano Rede · até ${plan.unitLimit} unidades` : plan.billingPeriod === 'once' ? 'pagamento único · 1 unidade' : plan.availableForSale ? 'por mês' : 'em desenvolvimento'}</small></span>
          </label>;
          })}
        </fieldset>
        <section className="unit-plan-summary" aria-live="polite">
          <strong>Resumo da sua escolha</strong>
          <span>{hasActiveNetwork && selected === 'rede' ? `Unidade incluída no plano Rede · até ${networkLimit} unidades` : `${money(option.price)} em pagamento único`}</span>
          <small>{hasActiveNetwork && selected === 'rede' ? 'Sua assinatura atual cobre esta unidade. O limite é validado novamente no servidor ao salvar.' : 'Uma conta Cardápio pode ter uma unidade. Os contratos e valores de unidades atuais não serão alterados.'}</small>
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
      <p className="store-slug-hint">O endereço público do cardápio será criado automaticamente. Você poderá alterá-lo depois. {initial ? 'O primeiro estabelecimento começa pelo Cardápio: pagamento único de R$ 69,90, com pesagem e comandas incluídas.' : 'Sua conta só pode adicionar outra unidade se tiver o plano Rede ativo. A ativação de novas contratações depende da confirmação do pagamento.'}</p>
      <button className="primary-button" disabled={!canCreate}>{initial ? 'Criar primeiro estabelecimento' : hasActiveNetwork ? `Adicionar unidade ${existingUnits + 1} de ${networkLimit}` : 'Limite de unidades atingido'}</button>
    </form>
  </>;
}
