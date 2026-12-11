import { createEstablishment } from '@/app/actions';

export function EstablishmentForm({ error, initial = false }: { error?: string; initial?: boolean }) {
  return <>
    {error && <div className="auth-error">{error}</div>}
    <form className="product-form store-form" action={createEstablishment}>
      {initial ? <input type="hidden" name="plan_code" value="cardapio"/> : <label>Plano para esta unidade<select name="plan_code" defaultValue="cardapio"><option value="cardapio">Cardápio · R$ 69,90 pagamento único</option><option value="operacao">Operação · R$ 89,90 por unidade/mês</option><option value="gestao">Gestão · R$ 149,90 por unidade/mês</option><option value="rede">Rede · R$ 249,90 por unidade/mês</option></select><small>A escolha fica vinculada somente a esta unidade.</small></label>}
      <label>Nome do estabelecimento<input required name="name" minLength={2} maxLength={100} placeholder="Ex.: Bistrô da Praça" autoFocus/></label>
      <label>Tipo de negócio<select name="kind">{['Restaurante','Lanchonete','Hamburgueria','Pizzaria','Marmitaria','Cafeteria','Padaria','Bar','Outro'].map((type)=><option key={type}>{type}</option>)}</select></label>
      <details className="optional-store-fields"><summary>Adicionar WhatsApp e descrição (opcional)</summary>
        <label>WhatsApp<input name="phone" inputMode="tel" maxLength={24} placeholder="5511999999999"/></label>
        <label>Descrição<input name="description" maxLength={500} placeholder="Apresente seu negócio"/></label>
      </details>
      <p className="store-slug-hint">O endereço público do cardápio será criado automaticamente. Você pode alterá-lo depois.{!initial && ' O novo plano fica pendente de ativação até a confirmação do pagamento.'}</p>
      <button className="primary-button">{initial ? 'Criar primeiro estabelecimento' : 'Continuar com este plano'}</button>
    </form>
  </>;
}
