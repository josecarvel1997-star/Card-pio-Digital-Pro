import type { Metadata } from 'next';
import './styles.css';
import './product-home.css';
export const metadata: Metadata = { title: 'Cardápio Digital Pro | Gestão para restaurantes', description: 'Cardápio, operação e gestão em uma plataforma multiestabelecimento da Elevo Digital. Comece com uma unidade e expanda pela mesma conta.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="pt-BR"><body>{children}</body></html>; }
