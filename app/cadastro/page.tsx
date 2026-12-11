import Link from 'next/link';
import { signUp } from '@/app/actions';
import { PasswordField } from '@/app/auth/password-field';

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const query = await searchParams;
  return <main className="auth-page"><Link className="auth-brand" href="/"><span className="brand-mark">✳</span><span>Cardápio Digital Pro</span></Link><section className="auth-card"><span className="auth-kicker">ACESSO DO PROPRIETÁRIO</span><h1>Crie sua conta</h1><p>Com um único acesso, você pode cadastrar e alternar entre vários estabelecimentos.</p>{query.erro && <div className="auth-error">{query.erro}</div>}<form action={signUp}><label>Seu nome<input name="name" autoComplete="name" required minLength={2} maxLength={100} /></label><label>E-mail<input name="email" type="email" autoComplete="email" required /></label><label>Senha<PasswordField name="password" autoComplete="new-password" required minLength={10}/><small>Use pelo menos 10 caracteres.</small></label><button className="primary-button auth-submit">Criar conta</button></form><div className="auth-footer">Já tem conta? <Link href="/entrar">Entrar</Link></div></section><p className="auth-disclosure">Após o cadastro, confirme seu e-mail para ativar o acesso.</p></main>;
}
