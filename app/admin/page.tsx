import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Building2, ExternalLink, Mail, MessageCircle, Search, Users, WalletCards } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { ShareMenu } from '@/app/components/share-menu';

type CustomerRow = {
  account_id: string;
  account_name: string | null;
  account_email: string | null;
  account_created_at: string;
  establishment_id: string | null;
  establishment_name: string | null;
  establishment_slug: string | null;
  establishment_kind: string | null;
  establishment_phone: string | null;
  establishment_created_at: string | null;
  plan_code: string | null;
  plan_status: string | null;
  billing_period: string | null;
  plan_price: number | null;
};

const planLabels: Record<string, string> = {
  cardapio: 'Cardápio', operacao: 'Operação', gestao: 'Gestão', rede: 'Rede',
};
const statusLabels: Record<string, string> = {
  active: 'Ativo', pending: 'Pendente', suspended: 'Suspenso',
};
const money = (value: number | null) => value == null ? '—' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
const date = (value: string | null) => value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(new Date(value)) : '—';

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ q?: string; atualizado?: string; erro?: string }> }) {
  const { q = '', atualizado, erro: pageError } = await searchParams;
  const search = q.trim().slice(0, 120);
  const supabase = await createClient().catch(() => null);
  if (!supabase) return <main className="admin-gate"><h1>Central administrativa</h1><p>O serviço de dados não está configurado.</p></main>;

  const { data: claimsData } = await supabase.auth.getClaims();
  if (!claimsData?.claims) redirect('/entrar');
  const { data: isAdmin, error: accessError } = await supabase.rpc('is_platform_admin');
  if (accessError || !isAdmin) redirect('/painel');

  const { data, error } = await supabase.rpc('admin_list_customers', { p_search: search });
  const rows = (data ?? []) as CustomerRow[];
  const customers = new Map<string, { row: CustomerRow; establishments: CustomerRow[] }>();
  for (const row of rows) {
    const current = customers.get(row.account_id) ?? { row, establishments: [] };
    if (row.establishment_id) current.establishments.push(row);
    customers.set(row.account_id, current);
  }
  const establishmentRows = rows.filter((row) => row.establishment_id);
  const pendingCount = establishmentRows.filter((row) => row.plan_status === 'pending').length;
  const activeCount = establishmentRows.filter((row) => row.plan_status === 'active').length;

  return <main className="admin-center">
    <header className="admin-center-header">
      <Link href="/painel" className="admin-center-brand"><span className="brand-mark">✳</span><span>Cardápio Digital Pro<small> CENTRAL ADMINISTRATIVA</small></span></Link>
      <div className="admin-center-account"><span>Acesso restrito ao administrador</span><Link href="/painel">Voltar ao sistema</Link></div>
    </header>
    <section className="admin-center-main">
      <div className="admin-center-heading"><div><span className="eyebrow">VISÃO GERAL DA PLATAFORMA</span><h1>Clientes e estabelecimentos</h1><p>Acompanhe contas, unidades, planos e dados de contato em um só lugar.</p></div><span className="admin-live"><i/> Dados atualizados</span></div>
      {atualizado && <div className="admin-notice"><span>✓</span> Perfil do estabelecimento atualizado.</div>}
      {pageError && <div className="admin-error">Não foi possível completar essa ação agora. Atualize a página e tente novamente.</div>}
      {error && <div className="admin-error">Não foi possível carregar os clientes. Confira se a migração da central administrativa foi aplicada ao Supabase.</div>}
      <div className="admin-metrics">
        <article><span className="admin-metric-icon"><Users size={18}/></span><small>Contas cadastradas</small><strong>{customers.size}</strong><span>Proprietários com acesso</span></article>
        <article><span className="admin-metric-icon"><Building2 size={18}/></span><small>Estabelecimentos</small><strong>{establishmentRows.length}</strong><span>Unidades cadastradas</span></article>
        <article><span className="admin-metric-icon"><WalletCards size={18}/></span><small>Planos ativos</small><strong>{activeCount}</strong><span>{pendingCount} aguardando ativação</span></article>
      </div>
      <section className="admin-customer-panel">
        <div className="admin-customer-top"><div><h2>Base de clientes</h2><p>{customers.size} contas encontradas{search ? ` para “${search}”` : ''}</p></div>
          <form className="admin-search" action="/admin"><Search size={17}/><input name="q" defaultValue={search} placeholder="Buscar por cliente, e-mail, unidade ou WhatsApp"/><button type="submit">Buscar</button>{search&&<Link href="/admin">Limpar</Link>}</form>
        </div>
        {customers.size === 0 && !error ? <div className="admin-empty"><Users size={24}/><strong>Nenhum cliente encontrado</strong><span>As novas contas aparecerão aqui.</span></div> : <div className="admin-customer-list">
          {[...customers.values()].map(({ row: customer, establishments }) => <article className="admin-customer" key={customer.account_id}>
            <div className="admin-customer-person"><span className="admin-avatar">{(customer.account_name || customer.account_email || 'C').slice(0, 1).toUpperCase()}</span><div><strong>{customer.account_name || 'Cliente'}</strong><span><Mail size={13}/>{customer.account_email || 'E-mail não informado'}</span><small>Conta criada em {date(customer.account_created_at)}</small><div className="admin-contact-actions">{customer.account_email && <a href={brandedEmail(customer.account_email, customer.account_name || 'cliente')}><Mail size={13}/> E-mail</a>}<a href={supportWhatsApp(customer.account_name || 'cliente')} target="_blank" rel="noopener noreferrer"><MessageCircle size={13}/> Suporte</a></div></div></div>
            <div className="admin-units">{establishments.length === 0 ? <div className="admin-no-unit">Ainda não cadastrou um estabelecimento</div> : establishments.map((unit) => <div className="admin-unit" key={unit.establishment_id}>
              <div><span className="admin-unit-icon"><Building2 size={16}/></span><div><strong>{unit.establishment_name}</strong><small>{unit.establishment_kind || 'Estabelecimento'} · criado em {date(unit.establishment_created_at)}</small>{unit.establishment_phone && <small>WhatsApp: {unit.establishment_phone}</small>}</div></div>
              <div className="admin-unit-plan"><span className={`admin-status ${unit.plan_status || 'unknown'}`}>{statusLabels[unit.plan_status || ''] || 'Sem plano'}</span><strong>{planLabels[unit.plan_code || ''] || '—'}</strong><small>{money(unit.plan_price)}{unit.billing_period === 'monthly' ? ' / mês' : unit.billing_period === 'once' ? ' · único' : ''}</small></div>
              <div className="admin-unit-actions"><Link className="admin-edit-link" href={`/admin/estabelecimentos/${unit.establishment_id}`}>Editar perfil</Link>{customer.account_email && <a className="admin-icon-action" href={brandedEmail(customer.account_email, customer.account_name || 'cliente', unit.establishment_name || 'estabelecimento')} aria-label={`Enviar e-mail sobre ${unit.establishment_name}`} title="E-mail com assinatura da marca"><Mail size={14}/></a>}<a className="admin-icon-action" href={supportWhatsApp(customer.account_name || 'cliente', unit.establishment_name || 'estabelecimento')} target="_blank" rel="noopener noreferrer" aria-label={`Abrir suporte para ${unit.establishment_name}`} title="Conversar com o cliente pelo WhatsApp"><MessageCircle size={14}/></a>{unit.establishment_slug && <ShareMenu slug={unit.establishment_slug} establishmentName={unit.establishment_name || 'este estabelecimento'} className="admin-share-menu"/>}{unit.establishment_slug && <Link className="admin-menu-link" href={`/menu/${unit.establishment_slug}`} target="_blank" aria-label={`Abrir cardápio de ${unit.establishment_name}`}><ExternalLink size={15}/></Link>}</div>
            </div>)}</div>
          </article>)}
        </div>}
      </section>
      <p className="admin-center-foot">Os dados desta central são privados e visíveis apenas para a conta administradora.</p>
    </section>
  </main>;
}

function brandedEmail(address: string, customerName: string, establishmentName?: string) {
  const subject = establishmentName ? `Suporte do Cardápio Digital Pro — ${establishmentName}` : 'Suporte do Cardápio Digital Pro';
  const topic = establishmentName ? `sobre o estabelecimento ${establishmentName}` : 'sobre sua conta';
  const body = `Olá, ${customerName}!\n\nEstou entrando em contato para ajudar você ${topic}. Conte comigo para orientar nos próximos passos.\n\nAtenciosamente,\nEquipe Cardápio Digital Pro\nElevo Digital\ncardapiodigitalpro.pro`;
  return `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function supportWhatsApp(customerName: string, establishmentName?: string) {
  const topic = establishmentName ? `sobre o estabelecimento ${establishmentName}` : 'sobre minha conta';
  const message = `Olá! Aqui é do Cardápio Digital Pro. Quero falar com ${customerName} ${topic} e oferecer suporte.`;
  return `https://wa.me/5511959130463?text=${encodeURIComponent(message)}`;
}
