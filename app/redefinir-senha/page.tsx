import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { updatePassword } from '@/app/actions';

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const query = await searchParams;
  const supabase = await createClient().catch(() => null);
  if (!supabase) return <main className="setup-card"><h1>Supabase não configurado</h1></main>;
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect('/entrar?erro=Abra+o+link+de+recuperação+recebido+por+e-mail.');
  return <main className="auth-page"><Link className="auth-brand" href="/"><span className="brand-mark">✳</span><span>cardápio<span className="accent">.</span><small>ELEVO DIGITAL</small></span></Link><section className="auth-card"><span className="auth-kicker">SEGURANÇA DA CONTA</span><h1>Crie uma nova senha</h1><p>Escolha uma senha com pelo menos 10 caracteres.</p>{query.erro && <div className="auth-error">{query.erro}</div>}<form action={updatePassword}><label>Nova senha<input name="password" type="password" autoComplete="new-password" minLength={10} required /></label><label>Confirme a nova senha<input name="confirmation" type="password" autoComplete="new-password" minLength={10} required /></label><button className="primary-button auth-submit">Atualizar senha</button></form></section></main>;
}
