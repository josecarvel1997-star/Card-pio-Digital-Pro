# Cardápio Digital Pro

Plataforma multiestabelecimento reutilizável da Elevo Digital. Cada restaurante cadastra sua própria conta, cria um estabelecimento e administra catálogo, categorias, imagens e cardápio público. O isolamento dos dados entre estabelecimentos é aplicado pelo PostgreSQL com Row Level Security (RLS).

O repositório contém o aplicativo funcional em Next.js e uma apresentação visual estática para divulgação. `index.html`, `menu-demo.html` e `painel-demo.html` são protótipos promocionais; as telas e dados ilustrativos deles não representam operações persistidas. O aplicativo funcional começa na página inicial Next.js e precisa de um projeto Supabase configurado.

O projeto Supabase separado do Cardápio Digital Pro está provisionado na região São Paulo. A migração inicial já foi aplicada nele. A configuração local usa `.env.local`, que é ignorado pelo Git; não publique esse arquivo.

## Executar localmente

Requer Node.js 22+, pnpm e dependências instaladas. Duplique `.env.example` como `.env.local` e preencha a URL, a chave pública do projeto Supabase e a URL pública da aplicação. Para usar **Importar cardápio com IA**, configure também `OPENAI_API_KEY` no ambiente do servidor; `OPENAI_MODEL` é opcional e usa `gpt-4.1-mini` por padrão. Nunca exponha essa chave com prefixo `NEXT_PUBLIC_`. Em seguida:

```sh
pnpm install
pnpm dev
```

Abra <http://localhost:3100>.

## Preparar Supabase

1. Para uma instalação nova, crie um projeto Supabase dedicado ao Cardápio Digital Pro.
2. Copie a Project URL e a chave pública/publishable para `.env.local`. Nunca use a service-role key no navegador nem a envie ao Git.
3. Execute as migrações SQL em ordem: `202610260001_initial_multitenant_catalog.sql`, `202612110001_establishment_plans.sql`, `202612110002_plan_unit_access.sql`, `202612110003_repair_establishment_plans.sql`, `202612110004_platform_admin_center.sql`, `202612110005_establishment_public_profiles.sql` e `202612110006_buffet_tabs.sql`.
4. As migrações criam perfis, estabelecimentos, membros, catálogo, políticas RLS, Storage, planos e permissões da conta administrativa. A migração 006 adiciona preço por quilo, comandas e lançamentos de pesagem isolados por estabelecimento.
5. Em Authentication → URL Configuration, defina o Site URL como `https://cardapiodigitalpro.pro` e permita `https://cardapiodigitalpro.pro/auth/callback`, `https://cardapiodigitalpro.pro/auth/callback?next=%2Fredefinir-senha` e, se necessário, a URL `www`. Em produção, configure um provedor SMTP próprio para envio confiável dos e-mails de autenticação.
6. Para aplicar o branding da confirmação no projeto Supabase hospedado, abra Authentication → Email Templates → Confirm signup, use o assunto `Confirme seu e-mail | Cardápio Digital Pro` e cole o HTML de `supabase/templates/confirmation.html`. O arquivo do repositório é o modelo pronto; projetos hospedados exigem salvar o template no painel ou pela Management API.
7. Cadastre uma conta em `/cadastro`, confirme o e-mail e entre em `/entrar`. Se o link expirou ou abriu um endereço incorreto, use “Reenviar” na tela de entrada para receber outro.
8. O primeiro estabelecimento recebe o plano Cardápio. Nas unidades adicionais, o formulário recomenda um plano com base nos planos ativos e apresenta a estimativa mensal da conta. Toda unidade adicional fica pendente e não aparece no cardápio público até a confirmação do pagamento; após receber o valor, altere `establishment_plans.status` para `active` no Supabase. A migração sincroniza a publicação automaticamente.
9. Cada membro autenticado só administra estabelecimentos associados à sua conta; identificadores públicos têm unicidade global.

## Fluxos incluídos

- Cadastro e login por e-mail/senha, encerramento de sessão, confirmação e reenvio de e-mail e recuperação de senha.
- Criação de estabelecimentos com associação transacional do primeiro usuário como owner; somente proprietários podem adicionar novas unidades.
- Painel com alternância entre estabelecimentos associados à mesma conta do proprietário.
- Plano e situação de cada unidade exibidos no painel; formulário recomenda opções, diferencia pagamento único e mensal e calcula o custo recorrente estimado da conta.
- CRUD básico de produtos, edição de dados do estabelecimento e categorização por nome.
- Importação assistida do cardápio em `/painel/importar`, com leitura de foto, PDF ou planilha, revisão dos dados extraídos e confirmação antes de gravar os produtos.
- Upload, substituição e remoção de JPEG, PNG e WebP até 5 MB. A ação no servidor verifica magic bytes, e Storage verifica associação via RLS.
- Cardápio público `/menu/[slug]`, com metadados próprios, imagens, categorias e preços atuais.
- Tela de buffet `/painel/buffet`: define o preço por quilo, recebe peso em kg por captura serial compatível ou entrada manual, lê código de comanda via leitor USB que funciona como teclado, registra lançamentos e permite fechar comandas.
- Importação de cardápio com IA em `/painel/importar`: para habilitar em produção, configure `OPENAI_API_KEY` nas variáveis do servidor e aplique as migrações do Supabase.
- Valores monetários em `numeric(10,2)` no PostgreSQL.

## Ainda não implementado

O cardápio público só exibe a vitrine; ainda não recebe pedidos de clientes. O módulo de buffet registra comandas e pesagens, mas não processa pagamentos. A captura serial depende da versão da balança e do formato que ela transmite; valide a leitura no equipamento do cliente antes de operar. A tela inicia em 9600 baud, 8 bits, sem paridade e 1 stop bit, e requer Chrome/Edge em computador, porta RS‑232 acessível (ou adaptador USB‑serial) e permissão do navegador. Também continuam fora do sistema: carrinho/checkout, pedido online, pagamentos integrados, QR Code e impressoras.

## Verificações

```sh
pnpm typecheck
pnpm build
```

O banco e o fluxo de autenticação precisam ser verificados em um projeto Supabase de desenvolvimento com credenciais próprias. A chave pública é segura para uso no cliente somente em conjunto com as políticas RLS da migração.

## Evolução do produto

A implantação comercial e a sequência de módulos planejados estão em [ROADMAP.md](ROADMAP.md). Os recursos descritos como futuros não estão disponíveis no sistema atual.

As hipóteses de planos, modelo por estabelecimento, sequência de liberação e requisitos para cobrança recorrente estão em [PLANOS-COMERCIAIS.md](PLANOS-COMERCIAIS.md). Valores são propostas para validação; o aplicativo ainda não processa assinaturas nem bloqueia módulos por plano.

## Prévia navegável dos módulos

Abra `index.html` e escolha uma área na seção “Conheça as áreas do sistema”. As páginas `pdv-demo.html`, `cozinha-demo.html`, `pedido-opcoes-demo.html`, `mesas-demo.html`, `relatorios-demo.html` e `equipamentos-demo.html` são protótipos locais com interações de demonstração. Elas não persistem dados nem acionam hardware; o aplicativo Next.js mantém seu fluxo real de cadastro, produtos, imagens e cardápio.

As prévias também incluem `cadastros-demo.html` (clientes, estoque e fornecedores) e `financeiro-demo.html` (contas a pagar e a receber). São interfaces demonstrativas; não salvam lançamentos.
