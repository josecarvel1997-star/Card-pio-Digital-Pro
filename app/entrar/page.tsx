import Link from 'next/link';
import { signIn } from '@/app/actions';

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ erro?: string; cadastro?: string }> }) {
  const query = await searchParams;
  return <main className="auth-page"><Link className="auth-brand" href="/"><span className="brand-mark">✳</span><span>cardápio<span className="accent">.</span><small>ELEVO DIGITAL</small></span></Link><section className="auth-card"><span className="auth-kicker">ÁREA DO ESTABELECIMENTO</span><h1>Acesse seu cardápio</h1><p>Entre para administrar produtos e informações do seu negócio.</p>{query.cadastro === 'confirmar' && <div className="auth-success">Conta criada. Confira seu e-mail para confirmar o cadastro e depois entre.</div>}{query.erro && <div className="auth-error">{query.erro}</div>}<form action={signIn}><label>E-mail<input name="email" type="email" autoComplete="email" required /></label><label>Senha<input name="password" type="password" autoComplete="current-password" required /></label><button className="primary-button auth-submit">Entrar</button></form><div className="auth-footer">Ainda não tem uma conta? <Link href="/cadastro">Criar conta</Link></div></section><p className="auth-disclosure">Acesso seguro com Supabase Auth. Configure seu projeto Supabase para ativar o login.</p></main>;
}
