import type { Metadata } from 'next';
import './styles.css';
export const metadata: Metadata = { title: 'Cardápio Digital Pro | Elevo Digital', description: 'Crie e compartilhe o cardápio digital do seu estabelecimento.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="pt-BR"><body>{children}</body></html>; }
