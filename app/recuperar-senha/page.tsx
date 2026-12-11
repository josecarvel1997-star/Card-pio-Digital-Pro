import Link from 'next/link';
import { requestPasswordReset } from '@/app/actions';

export default async function RecoverPasswordPage({ searchParams }: { searchParams: Promise<{ erro?: string; enviado?: string }> }) {
  const query = await searchParams;
  return <main className="auth-page"><Link className="auth-brand" href="/"><span className="brand-mark">✳</span><span>cardápio<span className="accent">.</span><small>ELEVO DIGITAL</small></span></Link><section className="auth-card"><span className="auth-kicker">RECUPERAÇÃO DE ACESSO</span><h1>Esqueceu sua senha?</h1><p>Informe o e-mail da conta. Enviaremos um link para criar uma nova senha.</p>{query.enviado === '1' && <div className="auth-success">Se esse e-mail estiver cadastrado, você receberá as instruções para redefinir a senha.</div>}{query.erro && <div className="auth-error">{query.erro}</div>}<form action={requestPasswordReset}><label>E-mail<input name="email" type="email" autoComplete="email" required /></label><button className="primary-button auth-submit">Enviar link de recuperação</button></form><div className="auth-footer"><Link href="/entrar">Voltar para entrar</Link></div></section><p className="auth-disclosure">O link é enviado pelo serviço de autenticação do sistema.</p></main>;
}
