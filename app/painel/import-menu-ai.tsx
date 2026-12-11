'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, FileSpreadsheet, FileText, Image, LoaderCircle, Plus, Sparkles, Trash2, Upload, WandSparkles } from 'lucide-react';

type MenuItem = {
  name: string;
  category: string;
  description: string;
  price: number | null;
  confidence: 'alta' | 'media' | 'baixa';
  review_note: string;
  selected: boolean;
  available: boolean;
  priceText: string;
};

const maxFileSize = 4 * 1024 * 1024;
const accepted = '.jpg,.jpeg,.png,.webp,.pdf,.csv,.tsv,.xls,.xlsx';

export function ImportMenuAI({ establishmentId, establishmentName }: { establishmentId: string; establishmentName: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [phase, setPhase] = useState<'upload' | 'review' | 'success'>('upload');
  const [busy, setBusy] = useState<'analyze' | 'save' | null>(null);
  const [error, setError] = useState('');
  const [importedCount, setImportedCount] = useState(0);
  const selectedCount = useMemo(() => items.filter((item) => item.selected).length, [items]);
  const hasInvalidSelectedItem = items.some((item) => item.selected && (!item.name.trim() || !Number.isFinite(Number(item.priceText.replace(',', '.'))) || Number(item.priceText.replace(',', '.')) <= 0));

  async function analyze() {
    if (!file) { setError('Escolha uma foto, PDF ou planilha para continuar.'); return; }
    setBusy('analyze'); setError(''); setItems([]);
    const form = new FormData();
    form.set('file', file);
    form.set('establishment_id', establishmentId);
    try {
      const response = await fetch('/api/menu-import', { method: 'POST', body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível ler esse arquivo.');
      const extracted = (data.items as Omit<MenuItem, 'selected' | 'available' | 'priceText'>[]).map((item) => ({
        ...item,
        priceText: item.price === null ? '' : String(item.price).replace('.', ','),
        selected: true,
        available: true,
      }));
      if (!extracted.length) throw new Error('Não encontramos produtos nesse arquivo. Tente outra imagem ou planilha.');
      setItems(extracted);
      setPhase('review');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível ler esse arquivo. Tente novamente.');
    } finally { setBusy(null); }
  }

  async function confirmImport() {
    const selected = items.filter((item) => item.selected);
    if (!selected.length || hasInvalidSelectedItem) {
      setError('Confira o nome e o preço dos produtos selecionados antes de importar.');
      return;
    }
    setBusy('save'); setError('');
    try {
      const response = await fetch('/api/menu-import/confirm', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ establishmentId, items: selected.map((item) => ({ ...item, price: Number(item.priceText.replace(',', '.')) })) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível importar os produtos.');
      setImportedCount(data.imported);
      setPhase('success');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível importar os produtos. Tente novamente.');
    } finally { setBusy(null); }
  }

  function chooseFile(next: File | undefined) {
    setError('');
    if (!next) return;
    if (next.size > maxFileSize) { setFile(null); setError('O arquivo deve ter até 4 MB. Se necessário, compacte ou exporte uma versão menor.'); return; }
    setFile(next); setItems([]); setPhase('upload');
  }

  if (phase === 'success') return <section className="ai-import-success" aria-live="polite">
    <span><CheckCircle2 size={28}/></span><h2>Cardápio organizado!</h2>
    <p>{importedCount} {importedCount === 1 ? 'produto foi adicionado' : 'produtos foram adicionados'} ao cardápio de <b>{establishmentName}</b>.</p>
    <Link className="primary-button" href={`/painel?estabelecimento=${establishmentId}`}>Ver produtos no painel <ArrowLeft size={15}/></Link>
  </section>;

  return <div className="ai-import-flow">
    <header className="ai-import-heading"><Link href={`/painel?estabelecimento=${establishmentId}#novo-produto`}><ArrowLeft size={16}/> Voltar ao cadastro de produtos</Link><span className="ai-import-badge"><Sparkles size={13}/> IMPORTAÇÃO ASSISTIDA</span><h1>Importar cardápio com IA</h1><p>Envie o cardápio que você já usa. A IA organiza os produtos para você revisar antes de publicar.</p></header>

    <ol className="ai-import-steps" aria-label="Etapas da importação">
      <li className={phase === 'upload' ? 'active' : 'done'}><span>1</span><b>Enviar arquivo</b></li><li className={phase === 'review' ? 'active' : phase === 'upload' ? '' : 'done'}><span>2</span><b>Revisar produtos</b></li><li><span>3</span><b>Confirmar</b></li>
    </ol>

    {phase === 'upload' ? <section className="ai-import-upload">
      <button type="button" className={`ai-dropzone${file ? ' has-file' : ''}`} onClick={() => inputRef.current?.click()}>
        <span className="ai-upload-icon"><Upload size={23}/></span>
        <strong>{file ? file.name : 'Escolha um arquivo do seu cardápio'}</strong>
        <small>{file ? `${(file.size / 1024 / 1024).toFixed(1)} MB · Clique para trocar` : 'Foto, PDF ou planilha Excel/CSV · até 4 MB'}</small>
        <span className="ai-dropzone-button">{file ? 'Trocar arquivo' : 'Selecionar arquivo'}</span>
      </button>
      <input ref={inputRef} type="file" accept={accepted} className="ai-file-input" onChange={(event) => chooseFile(event.target.files?.[0])}/>
      <div className="ai-file-types"><span><Image size={16}/> Foto</span><span><FileText size={16}/> PDF</span><span><FileSpreadsheet size={16}/> Excel ou CSV</span></div>
      <div className="ai-import-notice"><WandSparkles size={17}/><p>A IA identifica nomes, categorias, descrições e preços. <b>Você confere tudo e confirma antes de adicionar ao cardápio.</b></p></div>
      <p className="ai-import-privacy">O arquivo será enviado ao serviço de IA configurado para análise. Os produtos só serão salvos após sua confirmação; a leitura pode consumir créditos de IA.</p>
      {error && <p className="ai-import-error" role="alert"><AlertCircle size={16}/>{error}</p>}
      <button className="primary-button ai-import-primary" type="button" disabled={!file || busy !== null} onClick={analyze}>{busy === 'analyze' ? <><LoaderCircle size={16} className="ai-spinner"/> Lendo seu cardápio…</> : <><Sparkles size={16}/> Analisar cardápio</>}</button>
    </section> : <section className="ai-review-section">
      <div className="ai-review-header"><div><span className="ai-import-badge"><CheckCircle2 size={13}/> PRÉVIA PARA REVISÃO</span><h2>{items.length} {items.length === 1 ? 'produto encontrado' : 'produtos encontrados'}</h2><p>Corrija nomes, preços e categorias. Só os itens marcados serão importados.</p></div><button className="outline-button" type="button" onClick={() => { setPhase('upload'); setItems([]); setError(''); }}>Trocar arquivo</button></div>
      <div className="ai-review-list">{items.map((item, index) => <article className={`ai-review-item${item.confidence === 'baixa' || !item.priceText ? ' needs-attention' : ''}`} key={`${index}-${item.name}`}>
        <label className="ai-item-select" aria-label={`Importar ${item.name}`}><input type="checkbox" checked={item.selected} onChange={(event) => setItems((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, selected: event.target.checked } : row))}/></label>
        <div className="ai-item-fields">
          <label>Nome<input value={item.name} maxLength={120} onChange={(event) => setItems((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, name: event.target.value } : row))}/></label>
          <div><label>Categoria<input value={item.category} maxLength={70} placeholder="Sem categoria" onChange={(event) => setItems((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, category: event.target.value } : row))}/></label><label>Preço (R$)<input value={item.priceText} inputMode="decimal" placeholder="Confira o preço" onChange={(event) => setItems((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, priceText: event.target.value } : row))}/></label></div>
          <label>Descrição<input value={item.description} maxLength={1000} placeholder="Descrição opcional" onChange={(event) => setItems((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, description: event.target.value } : row))}/></label>
          {(item.review_note || item.confidence === 'baixa' || !item.priceText) && <small className="ai-review-warning"><AlertCircle size={13}/>{item.review_note || (item.priceText ? 'Confira os dados deste produto.' : 'O preço não ficou claro. Informe o valor antes de importar.')}</small>}
        </div>
        <button className="ai-item-remove" type="button" title="Remover produto da importação" aria-label={`Remover ${item.name}`} onClick={() => setItems((current) => current.filter((_, rowIndex) => rowIndex !== index))}><Trash2 size={16}/></button>
      </article>)}</div>
      <div className="ai-review-footer"><button type="button" className="ai-add-row" onClick={() => setItems((current) => [...current, { name: '', category: '', description: '', price: null, priceText: '', confidence: 'alta', review_note: '', selected: true, available: true }])}><Plus size={15}/> Adicionar produto manualmente</button><span>{selectedCount} selecionados para importar</span></div>
      {error && <p className="ai-import-error" role="alert"><AlertCircle size={16}/>{error}</p>}
      <div className="ai-review-actions"><button className="outline-button" type="button" disabled={busy !== null} onClick={() => { setPhase('upload'); setItems([]); setError(''); }}>Voltar</button><button className="primary-button" type="button" disabled={busy !== null || selectedCount === 0 || hasInvalidSelectedItem} onClick={confirmImport}>{busy === 'save' ? <><LoaderCircle size={16} className="ai-spinner"/> Salvando produtos…</> : <><CheckCircle2 size={16}/> Confirmar e importar {selectedCount} {selectedCount === 1 ? 'produto' : 'produtos'}</>}</button></div>
      <p className="ai-import-privacy">Os produtos selecionados serão adicionados como disponíveis no cardápio.</p>
    </section>}
  </div>;
}
