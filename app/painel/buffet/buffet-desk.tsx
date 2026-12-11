'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Barcode, Check, CircleAlert, CircleCheck, CircleDollarSign, CircleHelp, LoaderCircle, Plug, Scale, Settings2, X } from 'lucide-react';

type Entry = { id: string; weight_grams: number; price_per_kg?: number; amount: number; created_at: string };
type Tab = { id: string; barcode: string; customer_label: string; total: number; created_at: string; service_tab_entries?: Entry[] };
type SerialPort = { open: (options: { baudRate: number; dataBits: number; stopBits: number; parity: string }) => Promise<void>; readable: ReadableStream<Uint8Array> | null; close: () => Promise<void> };
type SerialNavigator = Navigator & { serial?: { requestPort: () => Promise<SerialPort> } };

function readWeightKg(text: string) {
  const clean = text.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  const match = clean.match(/(?:^|[^\d])(\d{1,3}[.,]\d{1,3}|\d{4,6})(?:\s*(?:kg|KG))?(?=$|[^\d])/i);
  if (!match) return null;
  const token = match[1];
  const value = /^\d+$/.test(token) ? Number(token) / 1000 : Number(token.replace(',', '.'));
  return Number.isFinite(value) && value > 0 && value <= 100 ? value : null;
}

export function BuffetDesk({ establishmentId, establishmentName, initialPrice, initialTabs, loadError }: { establishmentId: string; establishmentName: string; initialPrice: number | null; initialTabs: Tab[]; loadError?: string }) {
  const [price, setPrice] = useState(initialPrice ? String(initialPrice).replace('.', ',') : '');
  const [priceSaved, setPriceSaved] = useState(Boolean(initialPrice));
  const [saving, setSaving] = useState(false);
  const [tabs, setTabs] = useState(initialTabs);
  const [lastClosedTab, setLastClosedTab] = useState<Tab | null>(null);
  const [closingTabId, setClosingTabId] = useState<string | null>(null);
  const [weight, setWeight] = useState('');
  const [barcode, setBarcode] = useState('');
  const [customer, setCustomer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(loadError ?? '');
  const [success, setSuccess] = useState('');
  const [serialState, setSerialState] = useState<'unsupported' | 'disconnected' | 'connected'>('disconnected');
  const [baudRate, setBaudRate] = useState<9600 | 4800 | 2400>(9600);
  const [lastRawData, setLastRawData] = useState('');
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
      await port.open({ baudRate, dataBits: 8, stopBits: 1, parity: 'none' });
      if (!port.readable) throw new Error('Não recebemos dados da balança. Confira a conexão e tente novamente.');
      portRef.current = port; setSerialState('connected');
      setSuccess('Balança conectada. Confira se o peso na tela corresponde ao visor antes de iniciar.');
      const reader = port.readable.getReader(); readerRef.current = reader;
      const decoder = new TextDecoder(); let buffer = '';
      while (true) {
        const { value, done } = await reader.read(); if (done) break;
        if (!value) continue;
        const chunk = decoder.decode(value, { stream: true });
        setLastRawData(chunk.replace(/[\u0000-\u001f\u007f]/g, (char) => char === '\r' ? '␍' : char === '\n' ? '␊' : char === '\u0002' ? '␂' : char === '\u0003' ? '␃' : '·').slice(-120));
        buffer += chunk;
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
      if (err instanceof Error && err.name !== 'NotFoundError') setError('Não foi possível conectar à balança. Confira o cabo e tente novamente.');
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
    if (!priceSaved || !Number.isFinite(priceNumber) || priceNumber <= 0) { setError('Informe e salve o preço do quilo antes de registrar a pesagem.'); barcodeRef.current?.focus(); return; }
    const weightKg = Number(weight.replace(',', '.'));
    const weightGrams = Math.round(weightKg * 1000);
    if (!Number.isFinite(weightKg) || weightGrams < 1 || weightGrams > 100000) { setError('Digite o peso em kg ou confira se a balança mostra um valor acima de zero.'); barcodeRef.current?.focus(); return; }
    const code = barcode.trim(); if (!code) { setError('Digite ou leia o código da comanda.'); barcodeRef.current?.focus(); return; }
    setBusy(true);
    try {
      const response = await fetch('/api/buffet/entries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ establishmentId, barcode: code, weightGrams, customer }) });
      const body = await response.json(); if (!response.ok) throw new Error(body.error || 'Não foi possível registrar a pesagem. Tente novamente.');
      const saved = body.entry as { tab_id: string; entry_id: string; entry_amount: number; tab_total: number } | undefined;
      if (!saved?.tab_id || !saved.entry_id) throw new Error('A pesagem não foi confirmada. Tente novamente.');
      const amount = Number(saved.entry_amount);
      setSuccess(`Pesagem registrada na comanda ${code}: R$ ${amount.toFixed(2).replace('.', ',')}.`);
      setTabs((current) => {
        const existing = current.find((tab) => tab.id === saved.tab_id);
        const item = { id: saved.entry_id, weight_grams: weightGrams, amount: Number(saved.entry_amount), created_at: new Date().toISOString() };
        if (existing) return current.map((tab) => tab.id === saved.tab_id ? { ...tab, total: Number(saved.tab_total), service_tab_entries: [item, ...(tab.service_tab_entries ?? [])] } : tab);
        return [{ id: saved.tab_id, barcode: code, customer_label: customer, total: Number(saved.tab_total), created_at: new Date().toISOString(), service_tab_entries: [item] }, ...current];
      });
      setBarcode(''); setCustomer(''); setWeight('');
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível registrar a pesagem. Tente novamente.'); }
    finally { setBusy(false); requestAnimationFrame(() => barcodeRef.current?.focus()); }
  }, [barcode, customer, establishmentId, priceNumber, priceSaved, weight]);

  const closeTab = async (tab: Tab) => {
    setError(''); setSuccess('');
    if (!window.confirm(`Encerrar a comanda ${tab.barcode} no total de R$ ${Number(tab.total).toFixed(2).replace('.', ',')}? Depois de encerrar, ela sairá das comandas abertas e você poderá imprimir o comprovante.`)) return;
    setClosingTabId(tab.id);
    try {
      const response = await fetch('/api/buffet/close', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ establishmentId, tabId: tab.id }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Não foi possível fechar a comanda.');
      setTabs((current) => current.filter((row) => row.id !== tab.id));
      setLastClosedTab(tab);
      setSuccess(`Comanda ${tab.barcode} encerrada. O comprovante está pronto para imprimir.`);
      requestAnimationFrame(() => barcodeRef.current?.focus());
      window.setTimeout(() => window.print(), 250);
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível fechar a comanda.'); }
    finally { setClosingTabId(null); }
  };

  const printReceipt = () => { if (lastClosedTab) window.print(); };

  return <section className="buffet-content">
    <div className="buffet-intro"><span className="eyebrow">{establishmentName.toLocaleUpperCase('pt-BR')}</span><h1>Pesagem e comandas</h1><p>Confira o peso e informe o código da comanda para registrar o valor.</p></div>
    {error && <div className="buffet-alert error"><CircleAlert size={17}/>{error}<button aria-label="Fechar aviso" onClick={() => setError('')}><X size={15}/></button></div>}
    {success && <div className="buffet-alert success"><CircleCheck size={17}/>{success}{lastClosedTab && <button className="buffet-print-action" onClick={printReceipt}><Barcode size={14}/> Imprimir novamente</button>}<button aria-label="Fechar aviso" onClick={() => setSuccess('')}><X size={15}/></button></div>}

    <div className="buffet-layout">
      <div className="buffet-main-column">
        <section className="buffet-card buffet-price-card"><div className="buffet-card-title"><span><CircleDollarSign size={18}/></span><div><h2>Preço do buffet</h2><p>Usado para calcular o valor de cada prato.</p></div></div>
          <div className="buffet-price-input"><label htmlFor="buffet-price">Preço por quilo (R$)</label><div><span>R$</span><input id="buffet-price" inputMode="decimal" placeholder="Ex.: 79,90" value={price} onChange={(e) => { setPrice(e.target.value); setPriceSaved(false); }}/></div></div>
          <button className="buffet-secondary" onClick={savePrice} disabled={saving}>{saving ? <LoaderCircle className="ai-spinner" size={15}/> : <Check size={15}/>} Salvar preço</button>
        </section>

        <section className="buffet-card buffet-scale-card"><div className="buffet-card-title"><span><Scale size={18}/></span><div><h2>Balança</h2><p>{serialState === 'connected' ? 'Conectada. Confira o peso antes de registrar.' : serialState === 'unsupported' ? 'Para conectar, abra esta tela no Chrome ou Edge em um computador.' : 'Conecte a balança para preencher o peso automaticamente.'}</p></div></div>
          <div className={`buffet-scale-readout ${weight ? 'has-weight' : ''}`}><small>PESO DO PRATO</small><strong>{weight || '0,000'} <span>kg</span></strong><label htmlFor="buffet-weight">Você também pode digitar o peso em kg</label><input ref={weightRef} id="buffet-weight" inputMode="decimal" placeholder="0,000" value={weight} onChange={(e) => setWeight(e.target.value)}/></div>
          <div className="buffet-scale-actions">{serialState === 'connected' ? <button className="buffet-secondary" onClick={disconnectScale}><Plug size={15}/> Desconectar balança</button> : <button className="buffet-connect" onClick={connectScale}><Plug size={15}/> Conectar balança</button>}</div>
          <details className="buffet-help"><summary><CircleHelp size={15}/> Configurações de conexão / Ajuda</summary><p>Conecte a balança ao computador com o cabo fornecido pelo fabricante. Se a conexão não funcionar, confira o cabo e tente outra velocidade de leitura. Antes de atender, compare o peso mostrado aqui com o visor da balança.</p><div className="buffet-connection-settings"><label htmlFor="buffet-baud-rate">Velocidade de leitura</label><select id="buffet-baud-rate" value={baudRate} onChange={(event) => setBaudRate(Number(event.target.value) as 9600 | 4800 | 2400)} disabled={serialState === 'connected'}><option value={9600}>9600 bps (padrão)</option><option value={4800}>4800 bps</option><option value={2400}>2400 bps</option></select><span>Último sinal recebido da balança</span><code className="buffet-raw-data">{lastRawData || 'Ainda não recebemos dados da balança.'}</code></div></details>
        </section>

        <section className="buffet-card buffet-entry-card"><div className="buffet-card-title"><span><Barcode size={18}/></span><div><h2>Registrar pesagem</h2><p>Digite ou leia o código da comanda. O valor será calculado pelo peso e pelo preço do quilo.</p></div></div>
          <form onSubmit={submitWeighing} className="buffet-entry-form"><label>Código da comanda<input ref={barcodeRef} autoFocus autoComplete="off" value={barcode} onChange={(e) => setBarcode(e.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); if (!busy) event.currentTarget.form?.requestSubmit(); } }} placeholder="Digite ou leia o código"/></label><label>Identificação (opcional)<input value={customer} maxLength={100} onChange={(e) => setCustomer(e.target.value)} placeholder="Ex.: Mesa 4"/></label>
            <div className="buffet-calc"><span>{weight ? `${kg.toFixed(3).replace('.', ',')} kg × R$ ${Number.isFinite(priceNumber) ? priceNumber.toFixed(2).replace('.', ',') : '0,00'}` : 'O valor será calculado com o peso do prato'}</span><strong>R$ {estimate.toFixed(2).replace('.', ',')}</strong></div>
            <button type="submit" className="buffet-connect" disabled={busy}>{busy ? <><LoaderCircle className="ai-spinner" size={16}/> Registrando...</> : <><Barcode size={16}/> Registrar pesagem na comanda</>}</button>
          </form>
        </section>
      </div>

      <aside className="buffet-card buffet-tabs-card"><div className="buffet-card-title"><span><Barcode size={18}/></span><div><h2>Comandas abertas</h2><p>{tabs.length} em atendimento</p></div></div>
        {!tabs.length ? <div className="buffet-empty"><div><Barcode size={21}/></div><strong>Nenhuma comanda aberta</strong><p>Digite ou leia um código e registre a primeira pesagem.</p></div> : <div className="buffet-tab-list">{tabs.map((tab) => <article className="buffet-tab" key={tab.id}><div className="buffet-tab-heading"><div><strong>Comanda {tab.barcode}</strong>{tab.customer_label && <span>{tab.customer_label}</span>}</div><strong>R$ {Number(tab.total).toFixed(2).replace('.', ',')}</strong></div><div className="buffet-tab-lines">{(tab.service_tab_entries ?? []).map((entry) => <span key={entry.id}>{(entry.weight_grams / 1000).toFixed(3).replace('.', ',')} kg <b>·</b> R$ {Number(entry.amount).toFixed(2).replace('.', ',')}</span>)}</div><button onClick={() => closeTab(tab)} disabled={closingTabId === tab.id}>{closingTabId === tab.id ? <LoaderCircle className="ai-spinner" size={14}/> : <Check size={14}/>} {closingTabId === tab.id ? 'Encerrando...' : 'Encerrar comanda'}</button></article>)}</div>}
      </aside>
    </div>
    <p className="buffet-footnote"><Settings2 size={13}/> Cada pesagem registrada soma o valor à comanda. Ao encerrar, confira o total com o cliente no caixa.</p>
    {lastClosedTab && <section className="buffet-print-receipt" aria-label="Comprovante da comanda">
      <header><strong>{establishmentName}</strong><span>Comprovante de consumo</span></header>
      <div className="buffet-print-meta"><span>Comanda: {lastClosedTab.barcode}</span>{lastClosedTab.customer_label && <span>Identificação: {lastClosedTab.customer_label}</span>}<span>Data: {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date())}</span></div>
      <table><thead><tr><th>Pesagem</th><th>Peso</th><th>Preço/kg</th><th>Valor</th></tr></thead><tbody>{(lastClosedTab.service_tab_entries ?? []).map((entry) => <tr key={entry.id}><td>{new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(entry.created_at))}</td><td>{(entry.weight_grams / 1000).toFixed(3).replace('.', ',')} kg</td><td>{entry.price_per_kg == null ? '—' : `R$ ${Number(entry.price_per_kg).toFixed(2).replace('.', ',')}`}</td><td>R$ {Number(entry.amount).toFixed(2).replace('.', ',')}</td></tr>)}</tbody></table>
      <strong className="buffet-print-total">Total: R$ {Number(lastClosedTab.total).toFixed(2).replace('.', ',')}</strong>
      <footer>Obrigado pela preferência!</footer>
    </section>}
  </section>;
}
