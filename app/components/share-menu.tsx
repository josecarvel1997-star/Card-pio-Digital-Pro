'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Check, Download, ExternalLink, MessageCircle, QrCode, Share2 } from 'lucide-react';
import QRCode from 'qrcode';

const publicOrigin = 'https://cardapiodigitalpro.pro';

export function ShareMenu({ slug, establishmentName, className = '' }: { slug: string; establishmentName: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [qrData, setQrData] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const url = `${publicOrigin}/menu/${slug}`;

  async function shareLink() {
    if (navigator.share) {
      try {
        await navigator.share({ title: `Cardápio de ${establishmentName}`, text: `Confira o cardápio de ${establishmentName}.`, url });
        setStatus('Cardápio compartilhado.');
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
        window.open(`https://wa.me/?text=${encodeURIComponent(`Confira o cardápio de ${establishmentName}: ${url}`)}`, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`Confira o cardápio de ${establishmentName}: ${url}`)}`, '_blank', 'noopener,noreferrer');
    setStatus('Seu WhatsApp foi aberto com o cardápio pronto para enviar.');
  }

  async function showQr() {
    try {
      const data = await QRCode.toDataURL(url, { width: 360, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#183326', light: '#FFFFFF' } });
      setQrData(data);
      setStatus('QR Code pronto para baixar, imprimir ou enviar.');
    } catch {
      setStatus('Não foi possível gerar o QR Code agora. Tente novamente.');
    }
  }

  function downloadQr() {
    if (!qrData) return;
    const anchor = document.createElement('a');
    anchor.href = qrData;
    anchor.download = `qr-cardapio-${slug}.png`;
    anchor.click();
  }

  return <div className={`share-menu ${className}`}>
    <button className="share-menu-trigger" type="button" aria-expanded={open} aria-haspopup="dialog" onClick={() => { setOpen((value) => !value); setStatus(''); }}>
      <Share2 size={15}/> Compartilhar cardápio
    </button>
    {open && <section className="share-menu-popover" role="dialog" aria-label={`Compartilhar cardápio de ${establishmentName}`}>
      <div className="share-menu-heading"><div><strong>Leve seu cardápio aos clientes</strong><span>Envie o link ou use o QR Code no balcão.</span></div><button type="button" className="share-menu-close" aria-label="Fechar opções de compartilhamento" onClick={() => setOpen(false)}>×</button></div>
      <div className="share-menu-options">
        <button type="button" onClick={shareLink}><Share2 size={15}/> Outras opções</button>
        <a href={`https://wa.me/?text=${encodeURIComponent(`Confira o cardápio de ${establishmentName}: ${url}`)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={15}/> Enviar pelo WhatsApp</a>
        <a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/> Abrir cardápio</a>
        <button type="button" onClick={qrData ? downloadQr : showQr}>{qrData ? <Download size={15}/> : <QrCode size={15}/>} {qrData ? 'Baixar QR Code' : 'Gerar QR Code'}</button>
      </div>
      {qrData && <div className="share-menu-qr"><Image src={qrData} alt={`QR Code do cardápio de ${establishmentName}`} width={180} height={180} unoptimized/><span>Aponte a câmera do celular para abrir o cardápio.</span></div>}
      {status && <p className="share-menu-status" role="status">{status.startsWith('Link copiado') || status.startsWith('Cardápio compartilhado') || status.startsWith('QR Code pronto') ? <Check size={14}/> : null}{status}</p>}
    </section>}
  </div>;
}
