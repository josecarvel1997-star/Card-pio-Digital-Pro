# Roteiro técnico de evolução

## Estratégia

O Cardápio Digital Pro será vendido inicialmente pelo Mercado Livre. As campanhas e os anúncios serão preparados separadamente no Claude. O sistema começa com a base de cardápio multiestabelecimento e ganha módulos funcionais em etapas, priorizados pela procura dos clientes e entregues somente depois de implementados e verificados.

Não criar botões, rotas vazias ou tabelas especulativas para aparentar recursos prontos. Cada fase deve acrescentar fluxos completos, migrations compatíveis e testes antes de ser anunciada.

## Base existente

- Aplicação Next.js com TypeScript.
- Supabase Auth e sessão para rotas administrativas.
- PostgreSQL com isolamento por estabelecimento e RLS.
- Cadastros de estabelecimentos, membros, categorias e produtos.
- Upload de fotos JPEG, PNG e WebP no Storage com validação no servidor e regras de acesso.
- Cardápio público por identificador do estabelecimento.

A base permite que vários estabelecimentos usem a mesma aplicação. Para iniciar vendas com clientes reais ainda é necessário configurar um projeto Supabase de produção, publicar a aplicação e validar autenticação, uploads e políticas com contas de teste independentes.

## Fases sugeridas

### 0. Preparar a operação comercial

- Publicar a aplicação e configurar domínio, variáveis de ambiente, URLs de autenticação e Storage.
- Fazer teste de isolamento entre dois estabelecimentos no Supabase de produção de teste.
- Definir o processo de entrega após a confirmação de compra no Mercado Livre. Inicialmente pode ser manual por e-mail; não existe integração automática com o Mercado Livre.

### 1. Pedidos e complementos

- Criar pedidos e itens com snapshots imutáveis de nomes e preços.
- Implementar opções, adicionais, observações e regras para pizza meio a meio.
- Calcular total, disponibilidade e preços no servidor.
- Criar carrinho e finalizar pedido sem exigir conta do consumidor.
- Registrar o estado da tentativa de encaminhamento ao WhatsApp sem afirmar que o estabelecimento recebeu o pedido.

### 2. Painel operacional e cozinha

- Acompanhar pedidos por estado com histórico de alterações e proteção contra duplicações.
- Exibir uma fila de cozinha adequada para celular e tablet.
- Implementar impressão somente após escolher e validar a conexão e os modelos de impressora compatíveis.

### 3. PDV, mesas e comandas

- Registrar vendas no balcão, operador, itens, pagamentos e cancelamentos auditáveis.
- Adicionar mesas e comandas sobre as mesmas entidades de pedidos e pagamentos.
- Tratar pagamentos parciais, divisão de conta e fechamento com operações transacionais.

### 4. Caixa e financeiro

- Registrar entradas e saídas ligadas à origem, sem contabilizar duas vezes vendas ou recebimentos.
- Implementar contas a pagar, contas a receber, pagamentos parciais e histórico.
- Produzir relatórios diário, semanal e mensal com período e origem explícitos.
- Calcular custo e margem somente quando o estabelecimento informar os custos necessários.

### 5. Equipamentos e expansão

- Avaliar leitores de código de barras, balanças e integração com impressoras térmicas.
- Testar os modelos e os caminhos de conexão (web, rede local ou serviço auxiliar) antes de anunciar compatibilidade.
- Confirmar separadamente impressão em 58 mm e 80 mm.
- Expandir para pequeno varejo e lojas de conveniência depois de o PDV, estoque e leitura de códigos estarem disponíveis.

## Regras comuns a todas as fases

- Toda tabela operacional inclui referência ao estabelecimento e política RLS.
- Preços, permissões, estado e saldo são validados no servidor.
- Operações financeiras preservam o histórico e evitam duplicação por repetição de requisição.
- Migrations são aditivas e versionadas; mudanças destrutivas exigem plano de migração e proteção dos dados.
- Cada módulo inclui estados vazios, erros, acessibilidade e layout responsivo.
- Cada fase é testada com dois estabelecimentos para confirmar o isolamento.
- Equipamentos, integrações, prazos e resultados só são anunciados depois de prova verificável.
