# Cardápio Digital Pro

Plataforma multiestabelecimento reutilizável da Elevo Digital. Cada restaurante cadastra sua própria conta, cria um estabelecimento e administra catálogo, categorias, imagens e cardápio público. O isolamento dos dados entre estabelecimentos é aplicado pelo PostgreSQL com Row Level Security (RLS).

O repositório contém o aplicativo funcional em Next.js e uma apresentação visual estática para divulgação. `index.html`, `menu-demo.html` e `painel-demo.html` são protótipos promocionais; as telas e dados ilustrativos deles não representam operações persistidas. O aplicativo funcional começa na página inicial Next.js e precisa de um projeto Supabase configurado.

## Executar localmente

Requer Node.js 22+, pnpm e dependências instaladas. Duplique `.env.example` como `.env.local` e preencha a URL, a chave pública do projeto Supabase e a URL pública da aplicação. Em seguida:

```sh
pnpm install
pnpm dev
```

Abra <http://localhost:3100>.

## Preparar Supabase

1. Crie um projeto Supabase para desenvolvimento.
2. Copie a Project URL e a chave pública/anon para `.env.local`. Nunca use a service-role key no navegador nem a envie ao Git.
3. Execute `supabase/migrations/202610260001_initial_multitenant_catalog.sql` no SQL Editor do projeto.
4. A migração cria os perfis estruturais, estabelecimentos, membros, categorias, produtos, políticas RLS e o bucket público `product-images` com escrita protegida.
5. Em Authentication → URL Configuration, defina o Site URL e adicione `http://localhost:3100/auth/callback` às URLs de redirecionamento. Em produção, adicione o domínio definitivo.
6. Cadastre uma conta em `/cadastro`, confirme o e-mail se a confirmação estiver habilitada e entre em `/entrar`.
7. Crie cada estabelecimento no painel. Cada membro autenticado só administra estabelecimentos associados à sua conta; identificadores públicos têm unicidade global.

## Fluxos incluídos

- Cadastro e login por e-mail/senha, encerramento de sessão e confirmação de e-mail.
- Criação de estabelecimentos com associação transacional do primeiro usuário como owner.
- Painel com alternância entre estabelecimentos associados à conta.
- CRUD básico de produtos, edição de dados do estabelecimento e categorização por nome.
- Upload, substituição e remoção de JPEG, PNG e WebP até 5 MB. A ação no servidor verifica magic bytes, e Storage verifica associação via RLS.
- Cardápio público `/menu/[slug]`, com metadados próprios, imagens, categorias e preços atuais.
- Valores monetários em `numeric(10,2)` no PostgreSQL.

## Ainda não implementado

Pedidos, carrinho/checkout, confirmação pelo WhatsApp, QR Code, horário de funcionamento, variações e adicionais, plano/cobrança, convite de equipe e exclusão LGPD. Não anunciar esses recursos até serem implementados e verificados. O cardápio público só exibe a vitrine; ainda não recebe pedido.

## Verificações

```sh
pnpm typecheck
pnpm build
```

O banco e o fluxo de autenticação precisam ser verificados em um projeto Supabase de desenvolvimento com credenciais próprias. A chave pública é segura para uso no cliente somente em conjunto com as políticas RLS da migração.

## Evolução do produto

A implantação comercial e a sequência de módulos planejados estão em [ROADMAP.md](ROADMAP.md). Os recursos descritos como futuros não estão disponíveis no sistema atual.

## Prévia navegável dos módulos

Abra `index.html` e escolha uma área na seção “Conheça as áreas do sistema”. As páginas `pdv-demo.html`, `cozinha-demo.html`, `pedido-opcoes-demo.html`, `mesas-demo.html`, `relatorios-demo.html` e `equipamentos-demo.html` são protótipos locais com interações de demonstração. Elas não persistem dados nem acionam hardware; o aplicativo Next.js mantém seu fluxo real de cadastro, produtos, imagens e cardápio.

As prévias também incluem `cadastros-demo.html` (clientes, estoque e fornecedores) e `financeiro-demo.html` (contas a pagar e a receber). São interfaces demonstrativas; não salvam lançamentos.
