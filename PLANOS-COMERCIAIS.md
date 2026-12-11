# Planos comerciais — Cardápio Digital Pro

## Modelo recomendado

- **Uma conta do proprietário pode administrar vários estabelecimentos.** Cada estabelecimento tem seus próprios dados e sua própria assinatura; isso mantém o produto multiestabelecimento e faz a receita crescer quando o cliente abre novas unidades.
- Cobrar mensalidade recorrente por unidade ativa. Oferecer desconto anual somente depois de validar suporte, disponibilidade e cancelamento.
- Fazer uma taxa opcional de implantação para quem quer que a Elevo cadastre o cardápio, importe fotos e configure a loja. O comprador que prefere fazer sozinho não paga implantação.
- Permitir upgrade/downgrade, cancelamento simples e exportação dos dados. O cliente deve continuar dono do catálogo e dos dados da própria operação.
- Não cobrar por recursos que ainda não funcionam. Um módulo só entra no checkout e é liberado depois de implementado, testado e suportado.

## Proposta de planos para lançamento

Valores abaixo são **hipóteses para validar**, não preços publicados nem assinaturas já implementadas. A referência consultada mostra ofertas brasileiras desde cerca de R$ 49,90/mês em um plano de entrada até R$ 89,90–R$ 279/mês em planos com mais operação e gestão; os escopos variam bastante entre fornecedores.

| Plano | Preço inicial sugerido | Público e limite sugerido | O que incluir quando pronto |
|---|---:|---|---|
| **Cardápio inicial** | **R$ 69,90 na compra pelo Mercado Livre** | Entrega inicial de uma unidade, conforme as condições anunciadas | Catálogo, categorias, fotos, link público e gestão básica. A compra já realizada deve ser honrada nos termos do anúncio. |
| **Operação** | **R$ 89,90** | Uma unidade com atendimento diário | Tudo do Cardápio inicial, pedidos registrados, adicionais/observações, fila da cozinha, WhatsApp preparado e PDV básico. Mesas e comandas entram após o fluxo de pedidos estar confiável. |
| **Gestão** | **R$ 149,90** | Operação que precisa controlar custos e rotina | Tudo do Operação, mais estoque, clientes, fornecedores, contas a pagar/receber e relatórios reais. Recursos financeiros precisam de histórico e auditoria antes de serem vendidos. |
| **Rede** | **R$ 249,90/mês por unidade ativa** | Proprietário com vários estabelecimentos | Gestão centralizada de várias unidades. O valor total mensal é o preço por unidade multiplicado pela quantidade de unidades ativas. |

### Adicionais futuros

- **Implantação assistida:** testar cobrança única de R$ 99–R$ 199 por unidade, incluindo cadastro inicial limitado e orientação. Definir escopo antes de anunciar.
- **Equipamentos:** cobrar a instalação/configuração assistida somente depois de validar modelo e conexão. A compatibilidade é por modelo; não prometer que qualquer impressora, balança ou leitor funciona.
- **Fiscal, marketplaces e automações externas:** avaliar separadamente, pois podem exigir homologação, terceiros, custos variáveis e suporte maior. Não incluir até haver integração real e termos claros.

## O que pode ser ativado hoje

O aplicativo atual tem a base de cadastro/login, criação de estabelecimentos, gestão básica de produtos/categorias/fotos e cardápio público. Para vender planos recorrentes além do acesso inicial ainda é preciso publicar e configurar produção, testar isolamento entre contas, cobrança/assinatura e suporte. QR Code, mesmo sendo simples de construir, ainda deve ser implementado e validado antes de entrar como benefício ativo.

PDV, pedidos/WhatsApp, cozinha, mesas/comandas, adicionais/pizza, estoque, clientes/fornecedores, financeiro/relatórios e integrações com equipamentos ainda não são módulos operacionais. As telas estáticas de apresentação não contam como recurso liberável.

## Liberação comercial por etapas

1. **Entrega inicial:** produção, cadastro/login, multiestabelecimento, catálogo, fotos e página pública. Oferecer planos recorrentes somente após validar o fluxo com duas contas/estabelecimentos separados.
2. **Pedidos:** salvar pedido e seus itens no servidor, validar preço e disponibilidade, receber no painel e testar o encaminhamento ao WhatsApp. Depois lançar Operação.
3. **Cozinha, PDV, mesas e comandas:** compartilhar a mesma fonte de pedidos e pagamentos para evitar duplicidade; registrar cancelamento e histórico.
4. **Estoque e cadastros:** começar com movimentações e fornecedores; ligar baixa de estoque aos itens vendidos só depois de validar receitas/unidades.
5. **Financeiro e relatórios:** registrar origem, vencimentos, pagamentos parciais e histórico; reconciliar com vendas para evitar contagem duplicada.
6. **Equipamentos e integrações externas:** adicionar conforme pedidos reais dos compradores, mantendo uma matriz de modelos testados, versões, sistemas operacionais e conexões.

Cada etapa só fica selecionável no checkout quando estiver disponível e tiver suporte definido. A conta pode mostrar os módulos planejados sem oferecer um botão de compra que prometa acesso imediato.

## Compra já realizada no Mercado Livre

Verificar o texto completo do anúncio, a conversa e as condições exibidas na compra. Honrar o que foi anunciado ao comprador; não transformar depois uma venda única em mensalidade obrigatória nem cobrar à parte por algo que foi prometido como incluso. Se algum recurso anunciado ainda não estiver pronto, falar com transparência, combinar a entrega e registrar o acordo dentro do canal da compra. Os novos planos recorrentes devem valer para novas adesões, a menos que o comprador aceite outra condição.

## Como transformar em negócio recorrente saudável

1. Começar com um nicho e uma promessa simples: colocar o cardápio do estabelecimento no ar e facilitar a atualização. Não tentar construir todos os módulos antes de entender as dúvidas dos primeiros clientes.
2. Fazer implantação opcional paga e suporte inicial organizado. Isso gera caixa para cobrir configuração e reduz abandono por dificuldade de começar.
3. Medir semanalmente: contas ativadas, tempo até publicar o primeiro cardápio, conversão para pago, receita recorrente mensal (MRR), cancelamentos, chamados por unidade e custo de suporte.
4. Priorizar o recurso solicitado por vários clientes pagantes e que reduza trabalho recorrente. Evitar integrações especiais de um único cliente sem cobrar implantação e manutenção.
5. Reservar parte da receita para hospedagem, banco, suporte, taxas do meio de pagamento, impostos, segurança, backups e desenvolvimento. Receita recorrente não é lucro até essas despesas serem descontadas.

## Caminho técnico necessário para cobrança e bloqueio por plano

- Criar tabelas de planos, assinaturas por estabelecimento, permissões de módulos, eventos de cobrança e histórico.
- Guardar o identificador de preço/plano no servidor; o navegador nunca deve poder conceder a si mesmo um módulo pago.
- Implementar checkout recorrente em um provedor escolhido, webhooks assinados, idempotência, falha/recuperação de pagamento e cancelamento.
- Validar permissão de módulo tanto na interface quanto em cada ação/API e política de dados; esconder um card visual sozinho não protege o recurso.
- Definir trial, carência, inadimplência, downgrade, reembolso, exportação e atendimento antes de ativar pagamentos reais.
- A conta do proprietário pode ter várias unidades; a assinatura e a cobrança devem deixar explícito quais unidades e módulos estão ativos.

**Bloqueio atual:** ainda não há provedor de cobrança escolhido nem tabelas/fluxo de assinatura no aplicativo. Portanto, esta especificação não cria cobranças nem libera módulos pagos ainda.
