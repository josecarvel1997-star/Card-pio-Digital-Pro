'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

export function CopyMenuLink({ slug, className = '' }: { slug: string; className?: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/menu/${slug}`);
      setStatus('copied');
      window.setTimeout(() => setStatus('idle'), 2200);
    } catch {
      setStatus('failed');
      window.setTimeout(() => setStatus('idle'), 2800);
    }
  };
  return <button className={`copy-menu-link ${className}`} type="button" onClick={copy} aria-live="polite">
    {status === 'copied' ? <Check size={14}/> : <Copy size={14}/>} {status === 'copied' ? 'Link copiado' : status === 'failed' ? 'Não foi possível copiar' : 'Copiar link do cardápio'}
  </button>;
}
