'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Barcode, Check, CircleAlert, CircleCheck, CircleDollarSign, CircleHelp, LoaderCircle, Plug, Scale, Settings2, X } from 'lucide-react';

type Entry = { id: string; weight_grams: number; amount: number; created_at: string };
type Tab = { id: string; barcode: string; customer_label: string; total: number; created_at: string; service_tab_entries?: Entry[] };
type SerialPort = { open: (options: { baudRate: number; dataBits: number; stopBits: number; parity: string }) => Promise<void>; readable: ReadableStream<Uint8Array> | null; close: () => Promise<void> };
type SerialNavigator = Navigator & { serial?: { requestPort: () => Promise<SerialPort> } };

function readWeightKg(text: string) {
  const clean = text.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  const match = clean.match(/(?:^|\s)(\d{1,3}[.,]\d{1,3})(?:\s*(?:kg|KG))?(?:\s|$)/);
  if (!match) return null;
  const value = Number(match[1].replace(',', '.'));
  return Number.isFinite(value) && value > 0 && value <= 100 ? value : null;
}

export function BuffetDesk({ establishmentId, establishmentName, initialPrice, initialTabs, loadError }: { establishmentId: string; establishmentName: string; initialPrice: number | null; initialTabs: Tab[]; loadError?: string }) {
  const [price, setPrice] = useState(initialPrice ? String(initialPrice).replace('.', ',') : '');
  const [priceSaved, setPriceSaved] = useState(Boolean(initialPrice));
  const [saving, setSaving] = useState(false);
  const [tabs, setTabs] = useState(initialTabs);
  const [weight, setWeight] = useState('');
  const [barcode, setBarcode] = useState('');
  const [customer, setCustomer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(loadError ?? '');
  const [success, setSuccess] = useState('');
  const [serialState, setSerialState] = useState<'unsupported' | 'disconnected' | 'connected'>('disconnected');
  const barcodeRef = useRef<HTMLInputElement>(null);
  const weightRef = useRef<HTMLInputElement>(null);
  const portRef = useRef<SerialPort | null>(null);
  const readerRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);
  const priceNumber = Number(price.replace(',', '.'));
  const kg = Number(weight.replace(',', '.'));
  const estimate = Number.isFinite(priceNumber) && Number.isFinite(kg) ? kg * priceNumber : 0;

  useEffect(() => { if (!(navigator as SerialNavigator).serial) setSerialState('unsupported'); }, []);
  useEffect(() => () => { void readerRef.current?.cancel().catch(() => {}); void portRef.current?.close().catch(() => {}); }, []);

  const savePrice = async () => {
    setError(''); setSuccess('');
    if (!Number.isFinite(priceNumber) || priceNumber <= 0) { setError('Informe um preço por quilo válido.'); return; }
    setSaving(true);
    try {
      const response = await fetch('/api/buffet/config', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ establishmentId, pricePerKg: priceNumber }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Não foi possível salvar o preço.');
      setPriceSaved(true); setSuccess('Preço do quilo salvo.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível salvar o preço.'); }
    finally { setSaving(false); }
  };

  const connectScale = async () => {
    setError(''); setSuccess('');
    const serial = (navigator as SerialNavigator).serial;
    if (!serial) { setError('A conexão serial requer o Chrome ou Edge em computador, com a balança ligada por RS‑232 (ou adaptador USB‑serial).'); return; }
    try {
      const port = await serial.requestPort();
      await port.open({ baudRate: 9600, dataBits: 8, stopBits: 1, parity: 'none' });
      if (!port.readable) throw new Error('A porta não disponibilizou dados. Confira o cabo e a configuração da balança.');
      portRef.current = port; setSerialState('connected');
      setSuccess('Balança conectada a 9600, 8N1. Coloque um peso e confira se a leitura recebida corresponde ao visor antes de lançar comandas.');
      const reader = port.readable.getReader(); readerRef.current = reader;
      const decoder = new TextDecoder(); let buffer = '';
      while (true) {
        const { value, done } = await reader.read(); if (done) break;
        if (!value) continue;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split(/[\u0003\r\n]/);
        buffer = frames.pop() ?? '';
        for (const frame of frames) {
          const start = frame.lastIndexOf('\u0002');
          const payload = start >= 0 ? frame.slice(start + 1) : frame;
          const candidate = readWeightKg(payload);
          if (candidate !== null) setWeight(candidate.toFixed(3).replace('.', ','));
        }
        if (buffer.length > 512) buffer = buffer.slice(-256);
      }
    } catch (err) {
      if (err instanceof Error && err.name !== 'NotFoundError') setError(err.message || 'Não foi possível ler a porta serial.');
      if (portRef.current) await portRef.current.close().catch(() => {});
      portRef.current = null; readerRef.current = null; setSerialState('disconnected');
    }
  };

  const disconnectScale = async () => {
    await readerRef.current?.cancel().catch(() => {}); readerRef.current = null;
    await portRef.current?.close().catch(() => {}); portRef.current = null; setSerialState('disconnected');
  };

  const submitWeighing = useCallback(async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setSuccess('');
    if (!priceSaved) { setError('Salve o preço do quilo antes de registrar pesagens.'); return; }
    const weightKg = Number(weight.replace(',', '.'));
    const weightGrams = Math.round(weightKg * 1000);
    if (!Number.isFinite(weightGrams) || weightGrams < 1 || weightGrams > 100000) { setError('Informe ou capture um peso válido em kg.'); weightRef.current?.focus(); return; }
    const code = barcode.trim(); if (!code) { setError('Leia o código da comanda no leitor.'); barcodeRef.current?.focus(); return; }
    setBusy(true);
    try {
      const response = await fetch('/api/buffet/entries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ establishmentId, barcode: code, weightGrams, customer }) });
      const body = await response.json(); if (!response.ok) throw new Error(body.error || 'Não foi possível lançar a pesagem.');
      setSuccess(`Lançado na comanda ${code}: ${weightKg.toFixed(3).replace('.', ',')} kg · R$ ${estimate.toFixed(2).replace('.', ',')}.`);
      setTabs((current) => {
        const saved = body.entry as { tab_id: string; entry_id: string; entry_amount: number; tab_total: number } | undefined;
        if (!saved) return current;
        const existing = current.find((tab) => tab.id === saved.tab_id);
        const item = { id: saved.entry_id, weight_grams: weightGrams, amount: Number(saved.entry_amount), created_at: new Date().toISOString() };
        if (existing) return current.map((tab) => tab.id === saved.tab_id ? { ...tab, total: Number(saved.tab_total), service_tab_entries: [item, ...(tab.service_tab_entries ?? [])] } : tab);
        return [{ id: saved.tab_id, barcode: code, customer_label: customer, total: Number(saved.tab_total), created_at: new Date().toISOString(), service_tab_entries: [item] }, ...current];
      });
      setBarcode(''); setCustomer(''); barcodeRef.current?.focus();
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível lançar a pesagem.'); }
    finally { setBusy(false); }
  }, [barcode, customer, establishmentId, estimate, priceSaved, weight]);

  const closeTab = async (tab: Tab) => {
    setError(''); setSuccess('');
    const response = await fetch('/api/buffet/close', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ establishmentId, tabId: tab.id }) });
    const body = await response.json();
    if (!response.ok) { setError(body.error || 'Não foi possível fechar a comanda.'); return; }
    setTabs((current) => current.filter((row) => row.id !== tab.id)); setSuccess(`Comanda ${tab.barcode} fechada.`); barcodeRef.current?.focus();
  };

  return <section className="buffet-content">
    <div className="buffet-intro"><span className="eyebrow">{establishmentName.toLocaleUpperCase('pt-BR')}</span><h1>Pesagem e comandas</h1><p>Confira o peso, leia a comanda e lance o valor automaticamente.</p></div>
    {error && <div className="buffet-alert error"><CircleAlert size={17}/>{error}<button aria-label="Fechar aviso" onClick={() => setError('')}><X size={15}/></button></div>}
    {success && <div className="buffet-alert success"><CircleCheck size={17}/>{success}<button aria-label="Fechar aviso" onClick={() => setSuccess('')}><X size={15}/></button></div>}

    <div className="buffet-layout">
      <div className="buffet-main-column">
        <section className="buffet-card buffet-price-card"><div className="buffet-card-title"><span><CircleDollarSign size={18}/></span><div><h2>Preço do buffet</h2><p>Valor cobrado por quilo neste estabelecimento.</p></div></div>
          <div className="buffet-price-input"><label htmlFor="buffet-price">Preço por kg (R$)</label><div><span>R$</span><input id="buffet-price" inputMode="decimal" placeholder="Ex.: 79,90" value={price} onChange={(e) => { setPrice(e.target.value); setPriceSaved(false); }}/></div></div>
          <button className="buffet-secondary" onClick={savePrice} disabled={saving}>{saving ? <LoaderCircle className="ai-spinner" size={15}/> : <Check size={15}/>} Salvar preço</button>
        </section>

        <section className="buffet-card buffet-scale-card"><div className="buffet-card-title"><span><Scale size={18}/></span><div><h2>Balança Systel Clipse</h2><p>{serialState === 'connected' ? 'Conectada por porta serial' : serialState === 'unsupported' ? 'Use o Chrome ou Edge em um computador para conectar' : 'Conecte a balança ao computador por RS‑232 ou adaptador USB‑serial'}</p></div></div>
          <div className={`buffet-scale-readout ${weight ? 'has-weight' : ''}`}><small>PESO CAPTURADO</small><strong>{weight || '0,000'} <span>kg</span></strong><label htmlFor="buffet-weight">Se necessário, ajuste o peso manualmente (kg)</label><input ref={weightRef} id="buffet-weight" inputMode="decimal" placeholder="0,000" value={weight} onChange={(e) => setWeight(e.target.value)}/></div>
          <div className="buffet-scale-actions">{serialState === 'connected' ? <button className="buffet-secondary" onClick={disconnectScale}><Plug size={15}/> Desconectar</button> : <button className="buffet-connect" onClick={connectScale}><Plug size={15}/> Conectar balança</button>}<span>Comunicação serial: 9600 · 8N1</span></div>
          <details className="buffet-help"><summary><CircleHelp size={15}/> O que preciso para conectar?</summary><p>A foto indica uma balança Systel Clipse. O manual oficial descreve comunicação RS‑232 para algumas versões. Em computadores sem entrada serial, pode ser necessário um adaptador USB‑serial. Ao conectar, compare o peso mostrado aqui com o visor da balança antes de usar no atendimento. A captura depende do modelo e do formato de dados emitido por ela.</p></details>
        </section>

        <section className="buffet-card buffet-entry-card"><div className="buffet-card-title"><span><Barcode size={18}/></span><div><h2>Lançar na comanda</h2><p>O leitor de código conectado ao computador preenche o campo e envia Enter.</p></div></div>
          <form onSubmit={submitWeighing} className="buffet-entry-form"><label>Comanda / código de barras<input ref={barcodeRef} autoFocus autoComplete="off" value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="Aguardando leitura do código"/></label><label>Identificação do cliente (opcional)<input value={customer} maxLength={100} onChange={(e) => setCustomer(e.target.value)} placeholder="Ex.: Mesa 4"/></label>
            <div className="buffet-calc"><span>{weight ? `${kg.toFixed(3).replace('.', ',')} kg × R$ ${Number.isFinite(priceNumber) ? priceNumber.toFixed(2).replace('.', ',') : '0,00'}/kg` : 'O valor será calculado após a leitura do peso'}</span><strong>R$ {estimate.toFixed(2).replace('.', ',')}</strong></div>
            <button className="buffet-connect" disabled={busy || !priceSaved}>{busy ? <><LoaderCircle className="ai-spinner" size={16}/> Registrando...</> : <><Barcode size={16}/> Registrar pesagem na comanda</>}</button>
          </form>
        </section>
      </div>

      <aside className="buffet-card buffet-tabs-card"><div className="buffet-card-title"><span><Barcode size={18}/></span><div><h2>Comandas abertas</h2><p>{tabs.length} em atendimento</p></div></div>
        {!tabs.length ? <div className="buffet-empty"><div><Barcode size={21}/></div><strong>Nenhuma comanda aberta</strong><p>Leia um código e lance a primeira pesagem.</p></div> : <div className="buffet-tab-list">{tabs.map((tab) => <article className="buffet-tab" key={tab.id}><div className="buffet-tab-heading"><div><strong>Comanda {tab.barcode}</strong>{tab.customer_label && <span>{tab.customer_label}</span>}</div><strong>R$ {Number(tab.total).toFixed(2).replace('.', ',')}</strong></div><div className="buffet-tab-lines">{(tab.service_tab_entries ?? []).map((entry) => <span key={entry.id}>{(entry.weight_grams / 1000).toFixed(3).replace('.', ',')} kg <b>·</b> R$ {Number(entry.amount).toFixed(2).replace('.', ',')}</span>)}</div><button onClick={() => closeTab(tab)}><Check size={14}/> Fechar comanda</button></article>)}</div>}
      </aside>
    </div>
    <p className="buffet-footnote"><Settings2 size={13}/> A pesagem é registrada com o preço configurado e o peso lido ou informado. Fechar uma comanda encerra o atendimento neste módulo; o recebimento/pagamento ainda precisa ser confirmado no caixa do estabelecimento.</p>
  </section>;
}
