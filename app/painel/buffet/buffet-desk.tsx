'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Barcode, Check, CircleAlert, CircleCheck, CircleDollarSign, CircleHelp, LoaderCircle, Plug, Scale, Search, Settings2, X } from 'lucide-react';

type Entry = { id: string; weight_grams: number; price_per_kg?: number; amount: number; created_at: string; product_name?: string };
type Tab = { id: string; barcode: string; customer_label: string; total: number; created_at: string; service_tab_entries?: Entry[] };
type WeightedProduct = { id: string; name: string; price: number | string };
type SerialPort = { open: (options: { baudRate: number; dataBits: number; stopBits: number; parity: string }) => Promise<void>; setSignals?: (signals: { requestToSend?: boolean; dataTerminalReady?: boolean }) => Promise<void>; readable: ReadableStream<Uint8Array> | null; writable: WritableStream<Uint8Array> | null; close: () => Promise<void> };
type SerialNavigator = Navigator & { serial?: { requestPort: () => Promise<SerialPort> } };

function readWeightKg(text: string) {
  const clean = text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean || /(?:^|\b)(?:US|UNST|INST|MOTION|ERROR|ERR|OL|UNDER|OVER)(?:\b|$)/i.test(clean)) return null;
  const matches = [...clean.matchAll(/(?:^|[^\d])([+-]?(?:\d+[.,]\d+|\d{3,6}))(?:\s*(?:kg|kgs))?(?=$|[^\d])/gi)];
  const token = matches.at(-1)?.[1];
  if (!token || token.startsWith('-')) return null;
  const numeric = token.replace(',', '.');
  const value = /[.,]/.test(numeric) ? Number(numeric) : Number(numeric) / 1000;
  return Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
}

function displaySerialBytes(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => {
    if (byte === 0x0d) return '␍';
    if (byte === 0x0a) return '␊';
    if (byte === 0x02) return '␂';
    if (byte === 0x03) return '␃';
    if (byte >= 0x20 && byte <= 0x7e) return String.fromCharCode(byte);
    return `·${byte.toString(16).padStart(2, '0')}`;
  }).join('').slice(-160);
}

function parseStableSystelFrame(bytes: number[]) {
  // Protocol B (Clipse/Croma) has no STX/ETX delimiters: weight + e/i + XOR.
  if (bytes.length < 7 || bytes.length > 9) return null;
  const payload = bytes.slice(0, -1);
  const checksum = payload.reduce((result, byte) => result ^ byte, 0);
  if (bytes.at(-1) !== checksum) return null;
  const text = new TextDecoder().decode(new Uint8Array(payload));
  const match = text.match(/^(-?\d{3,6}(?:[.,]\d{1,3})?)([ei])$/i);
  if (!match || match[2].toLowerCase() !== 'e') return null;
  return readWeightKg(match[1]);
}

export function BuffetDesk({ establishmentId, establishmentName, initialPrice, weightedProducts, initialTabs, loadError }: { establishmentId: string; establishmentName: string; initialPrice: number | null; weightedProducts: WeightedProduct[]; initialTabs: Tab[]; loadError?: string }) {
  const [products, setProducts] = useState(weightedProducts);
  const [price, setPrice] = useState(String(weightedProducts[0]?.price ?? initialPrice ?? '').replace('.', ','));
  const [priceSaved, setPriceSaved] = useState(Boolean(weightedProducts[0]?.price || initialPrice));
  const [saving, setSaving] = useState(false);
  const [tabs, setTabs] = useState(initialTabs);
  const [tabSearch, setTabSearch] = useState('');
  const [weightedProductId, setWeightedProductId] = useState(weightedProducts[0]?.id ?? '');
  const [lastClosedTab, setLastClosedTab] = useState<Tab | null>(null);
  const [closingTabId, setClosingTabId] = useState<string | null>(null);
  const [weight, setWeight] = useState('');
  const [barcode, setBarcode] = useState('');
  const [customer, setCustomer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(loadError ?? '');
  const [success, setSuccess] = useState('');
  const [serialState, setSerialState] = useState<'unsupported' | 'disconnected' | 'connected'>('disconnected');
  const [hasSerialData, setHasSerialData] = useState(false);
  const [hasScaleReading, setHasScaleReading] = useState(false);
  const [baudRate, setBaudRate] = useState<9600 | 4800 | 2400>(9600);
  const [lastRawData, setLastRawData] = useState('');
  const barcodeRef = useRef<HTMLInputElement>(null);
  const closeButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  const weightRef = useRef<HTMLInputElement>(null);
  const portRef = useRef<SerialPort | null>(null);
  const readerRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const pollBusyRef = useRef(false);
  const noResponseTimerRef = useRef<number | null>(null);
  const packetGapTimerRef = useRef<number | null>(null);
  const scaleRepeatLockRef = useRef<{ weightGrams: number; locked: boolean }>({ weightGrams: 0, locked: false });
  const weightSourceRef = useRef<'scale' | 'manual'>('manual');
  const priceNumber = Number(price.replace(',', '.'));
  const selectedWeightedProduct = products.find((product) => product.id === weightedProductId) ?? null;
  const activePriceNumber = selectedWeightedProduct && priceSaved ? Number(selectedWeightedProduct.price) : priceNumber;
  const kg = Number(weight.replace(',', '.'));
  const estimate = Number.isFinite(activePriceNumber) && Number.isFinite(kg) ? kg * activePriceNumber : 0;

  useEffect(() => { if (!(navigator as SerialNavigator).serial) setSerialState('unsupported'); }, []);
  useEffect(() => () => { if (pollTimerRef.current !== null) window.clearInterval(pollTimerRef.current); if (noResponseTimerRef.current !== null) window.clearTimeout(noResponseTimerRef.current); if (packetGapTimerRef.current !== null) window.clearTimeout(packetGapTimerRef.current); void readerRef.current?.cancel().catch(() => {}); void portRef.current?.close().catch(() => {}); }, []);

  const savePrice = async () => {
    setError(''); setSuccess('');
    if (!Number.isFinite(priceNumber) || priceNumber <= 0) { setError('Informe um preço por quilo válido.'); return; }
    setSaving(true);
    try {
      const response = await fetch('/api/buffet/config', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ establishmentId, pricePerKg: priceNumber, ...(selectedWeightedProduct ? { productId: selectedWeightedProduct.id } : {}) }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Não foi possível salvar o preço.');
      setPriceSaved(true); setSuccess('Preço do quilo salvo.');
      if (selectedWeightedProduct) setProducts((current) => current.map((product) => product.id === selectedWeightedProduct.id ? { ...product, price: priceNumber } : product));
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível salvar o preço.'); }
    finally { setSaving(false); }
  };

  const connectScale = async () => {
    setError(''); setSuccess('');
    const serial = (navigator as SerialNavigator).serial;
    if (!serial) { setError('Para conectar a balança, use Chrome ou Edge em um computador. O cabo ou adaptador USB da balança também precisa estar instalado e reconhecido pelo computador.'); return; }
    try {
      const port = await serial.requestPort();
      await port.open({ baudRate, dataBits: 8, stopBits: 1, parity: 'none' });
      // Systel's RS-232 wiring uses the modem-control lines; keep the
      // transmitter enabled on common USB/serial adapters while polling.
      await port.setSignals?.({ requestToSend: true, dataTerminalReady: true }).catch(() => {});
      if (!port.readable || !port.writable) throw new Error('Esta conexão não permite ler e consultar a balança. Confira o cabo ou adaptador e tente novamente.');
      portRef.current = port; setHasScaleReading(false); setHasSerialData(false); setLastRawData(''); setSerialState('connected');
      setSuccess('Conexão aberta. Aguardando leitura da balança…');
      noResponseTimerRef.current = window.setTimeout(() => {
        setError('A porta abriu, mas a balança não respondeu. Confira o cabo serial e a configuração da balança; use a mesma velocidade nos dois lados.');
      }, 5000);
      const reader = port.readable.getReader(); readerRef.current = reader;
      let bytes: number[] = [];
      let requestIndex = 0;
      const requests = [new Uint8Array([0x05]), new Uint8Array([0x07, 0x07]), new Uint8Array([0x07])];
      const requestStableWeight = async () => {
        if (pollBusyRef.current || !port.writable) return;
        pollBusyRef.current = true;
        let writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
        try {
          writer = port.writable.getWriter();
          // Clipse protocol varies by generation/configuration. Cycle through
          // the documented stable-weight and live-weight requests.
          await writer.write(requests[requestIndex % requests.length]);
          requestIndex += 1;
        } catch (requestError) {
          console.debug('[buffet-scale] falha ao solicitar peso', requestError);
        } finally {
          writer?.releaseLock();
          pollBusyRef.current = false;
        }
      };
      void requestStableWeight();
      pollTimerRef.current = window.setInterval(() => { void requestStableWeight(); }, 500);
      while (true) {
        const { value, done } = await reader.read(); if (done) break;
        if (!value) continue;
        console.debug('[buffet-scale] dados brutos:', displaySerialBytes(value));
        if (noResponseTimerRef.current !== null) { window.clearTimeout(noResponseTimerRef.current); noResponseTimerRef.current = null; }
        setHasSerialData(true);
        setLastRawData((current) => (current + displaySerialBytes(value)).slice(-160));
        bytes.push(...value);
        if (packetGapTimerRef.current !== null) window.clearTimeout(packetGapTimerRef.current);
        packetGapTimerRef.current = window.setTimeout(() => {
          packetGapTimerRef.current = null;
          const candidate = parseStableSystelFrame(bytes);
          if (candidate !== null) {
            applyScaleWeight(candidate);
            bytes = [];
          } else if (bytes.length > 0 && !bytes.includes(0x02) && !bytes.includes(0x03) && !bytes.includes(0x0d) && !bytes.includes(0x0a)) {
            console.debug('[buffet-scale] quadro serial sem delimitador não reconhecido:', displaySerialBytes(new Uint8Array(bytes)));
          }
        }, 25);
        while (bytes.length) {
          const start = bytes.indexOf(0x02);
          if (start >= 0) {
            if (start > 0) bytes.splice(0, start);
            const frameEnd = bytes.indexOf(0x03, 1);
            if (frameEnd < 0 || bytes.length <= frameEnd + 1) break;
            const frame = bytes.splice(0, frameEnd + 2);
            const payloadBytes = frame.slice(1, -2);
            const expectedChecksum = frame.slice(0, -1).reduce((result, byte) => result ^ byte, 0);
            const receivedChecksum = frame.at(-1);
            if (receivedChecksum !== expectedChecksum) {
              console.debug('[buffet-scale] quadro serial com checksum inválido', displaySerialBytes(new Uint8Array(frame)));
              continue;
            }
            const payload = new TextDecoder().decode(new Uint8Array(payloadBytes));
            const candidate = readWeightKg(payload);
            if (candidate !== null) applyScaleWeight(candidate);
            if (packetGapTimerRef.current !== null) { window.clearTimeout(packetGapTimerRef.current); packetGapTimerRef.current = null; }
            continue;
          }
          const delimiter = bytes.findIndex((byte) => byte === 0x0d || byte === 0x0a || byte === 0x03);
          if (delimiter >= 0) {
            const rawPacket = bytes.splice(0, delimiter + 1);
            const stableCandidate = parseStableSystelFrame(rawPacket);
            const hasStabilityFlag = rawPacket.some((byte) => byte === 0x65 || byte === 0x69);
            if (stableCandidate !== null) applyScaleWeight(stableCandidate);
            else if (!hasStabilityFlag) {
              const packet = rawPacket.filter((byte) => byte >= 0x20 && byte <= 0x7e);
              const payload = new TextDecoder().decode(new Uint8Array(packet));
              const candidate = readWeightKg(payload);
              if (candidate !== null) applyScaleWeight(candidate);
            }
            while (bytes[0] === 0x0d || bytes[0] === 0x0a) bytes.shift();
            if (packetGapTimerRef.current !== null) { window.clearTimeout(packetGapTimerRef.current); packetGapTimerRef.current = null; }
            continue;
          }
          if (bytes.length > 128) bytes = bytes.slice(-64);
          break;
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'NotFoundError') setError('Nenhum dispositivo apareceu para conectar. Confira se a balança ou o adaptador USB está conectado e reconhecido pelo computador; depois tente novamente.');
      else if (err instanceof Error && err.name !== 'NotReadableError') setError('Não foi possível conectar à balança. Confira se o cabo ou adaptador está conectado, se outro programa não está usando a porta e tente novamente.');
      else if (err instanceof Error) setError('A porta da balança está ocupada. Feche outros programas que possam estar usando a conexão e tente novamente.');
      if (pollTimerRef.current !== null) { window.clearInterval(pollTimerRef.current); pollTimerRef.current = null; }
      if (noResponseTimerRef.current !== null) { window.clearTimeout(noResponseTimerRef.current); noResponseTimerRef.current = null; }
      await readerRef.current?.cancel().catch(() => {}); readerRef.current = null;
      if (portRef.current) await portRef.current.close().catch(() => {});
      portRef.current = null; readerRef.current = null; setSerialState('disconnected');
    }
  };

  const applyScaleWeight = (candidate: number) => {
    setHasScaleReading(true);
    weightSourceRef.current = 'scale';
    setSuccess('Leitura recebida da balança. Confira o peso no visor antes de registrar.');
    const grams = Math.round(candidate * 1000);
    if (grams === 0) {
      scaleRepeatLockRef.current = { weightGrams: 0, locked: false };
      setWeight('');
    } else {
      if (scaleRepeatLockRef.current.weightGrams !== grams) scaleRepeatLockRef.current.locked = false;
      scaleRepeatLockRef.current.weightGrams = grams;
      setWeight(candidate.toFixed(3).replace('.', ','));
    }
  };

  const disconnectScale = async () => {
    if (pollTimerRef.current !== null) { window.clearInterval(pollTimerRef.current); pollTimerRef.current = null; }
    if (noResponseTimerRef.current !== null) { window.clearTimeout(noResponseTimerRef.current); noResponseTimerRef.current = null; }
    if (packetGapTimerRef.current !== null) { window.clearTimeout(packetGapTimerRef.current); packetGapTimerRef.current = null; }
    await readerRef.current?.cancel().catch(() => {}); readerRef.current = null;
    await portRef.current?.close().catch(() => {}); portRef.current = null; setHasScaleReading(false); setSerialState('disconnected');
  };

  const submitWeighing = useCallback(async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setSuccess('');
    if (!priceSaved || !Number.isFinite(activePriceNumber) || activePriceNumber <= 0) { setError('Informe e salve o preço do quilo antes de registrar a pesagem.'); barcodeRef.current?.focus(); return; }
    const weightKg = Number(weight.replace(',', '.'));
    const weightGrams = Math.round(weightKg * 1000);
    if (!Number.isFinite(weightKg) || weightGrams < 1 || weightGrams > 100000) { setError('Digite o peso em kg ou confira se a balança mostra um valor acima de zero.'); barcodeRef.current?.focus(); return; }
    if (weightSourceRef.current === 'scale' && scaleRepeatLockRef.current.locked && scaleRepeatLockRef.current.weightGrams === weightGrams) { setError('O prato ainda está sobre a balança. Retire-o e aguarde o visor voltar a zero antes de registrar outra pesagem.'); barcodeRef.current?.focus(); return; }
    const code = barcode.trim(); if (!code) { setError('Digite ou leia o código da comanda.'); barcodeRef.current?.focus(); return; }
    setBusy(true);
    try {
      const response = await fetch('/api/buffet/entries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ establishmentId, barcode: code, weightGrams, customer, ...(selectedWeightedProduct ? { productId: selectedWeightedProduct.id } : {}) }) });
      const body = await response.json(); if (!response.ok) throw new Error(body.error || 'Não foi possível registrar a pesagem. Tente novamente.');
      const saved = body.entry as { tab_id: string; entry_id: string; entry_amount: number; tab_total: number } | undefined;
      if (!saved?.tab_id || !saved.entry_id) throw new Error('A pesagem não foi confirmada. Tente novamente.');
      const amount = Number(saved.entry_amount);
      if (weightSourceRef.current === 'scale') scaleRepeatLockRef.current.locked = true;
      setSuccess(`Pesagem registrada na comanda ${code}: R$ ${amount.toFixed(2).replace('.', ',')}.`);
      setTabs((current) => {
        const existing = current.find((tab) => tab.id === saved.tab_id);
        const item = { id: saved.entry_id, weight_grams: weightGrams, price_per_kg: activePriceNumber, amount: Number(saved.entry_amount), created_at: new Date().toISOString(), product_name: selectedWeightedProduct?.name ?? 'Buffet por quilo' };
        if (existing) return current.map((tab) => tab.id === saved.tab_id ? { ...tab, total: Number(saved.tab_total), service_tab_entries: [item, ...(tab.service_tab_entries ?? [])] } : tab);
        return [{ id: saved.tab_id, barcode: code, customer_label: customer, total: Number(saved.tab_total), created_at: new Date().toISOString(), service_tab_entries: [item] }, ...current];
      });
      setBarcode(''); setCustomer(''); setWeight('');
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível registrar a pesagem. Tente novamente.'); }
    finally { setBusy(false); requestAnimationFrame(() => barcodeRef.current?.focus()); }
  }, [barcode, customer, establishmentId, activePriceNumber, priceSaved, selectedWeightedProduct, weight]);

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
  const visibleTabs = tabs.filter((tab) => `${tab.barcode} ${tab.customer_label}`.toLocaleLowerCase('pt-BR').includes(tabSearch.trim().toLocaleLowerCase('pt-BR')));

  return <section className="buffet-content">
    <div className="buffet-intro"><span className="eyebrow">{establishmentName.toLocaleUpperCase('pt-BR')}</span><h1>Pesagem e comandas</h1><p>Confira o peso e informe o código da comanda para registrar o valor.</p></div>
    {error && <div className="buffet-alert error"><CircleAlert size={17}/>{error}<button aria-label="Fechar aviso" onClick={() => setError('')}><X size={15}/></button></div>}
    {success && <div className="buffet-alert success"><CircleCheck size={17}/>{success}{lastClosedTab && <button className="buffet-print-action" onClick={printReceipt}><Barcode size={14}/> Imprimir novamente</button>}<button aria-label="Fechar aviso" onClick={() => setSuccess('')}><X size={15}/></button></div>}

    <div className="buffet-layout">
      <div className="buffet-main-column">
        <section className="buffet-card buffet-price-card"><div className="buffet-card-title"><span><CircleDollarSign size={18}/></span><div><h2>Preço do buffet</h2><p>Usado para calcular o valor de cada prato.</p></div></div>
          {products.length > 0 ? <label className="buffet-product-select">Produto por peso<select value={weightedProductId} onChange={(event) => { const id = event.target.value; const product = products.find((item) => item.id === id); setWeightedProductId(id); if (product) { setPrice(String(product.price).replace('.', ',')); setPriceSaved(true); } else { setPrice(String(initialPrice ?? '').replace('.', ',')); setPriceSaved(Boolean(initialPrice)); } requestAnimationFrame(() => barcodeRef.current?.focus()); }}><option value="">Usar preço geral do buffet</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name} · R$ {Number(product.price).toFixed(2).replace('.', ',')}/kg</option>)}</select></label> : <p className="buffet-no-weighted-products">Cadastre um produto marcado como vendido por peso no painel para selecioná-lo aqui. <Link href={`/painel?estabelecimento=${establishmentId}#novo-produto`}>Cadastrar produto</Link></p>}
          <div className="buffet-price-input"><label htmlFor="buffet-price">Preço por quilo (R$)</label><div><span>R$</span><input id="buffet-price" inputMode="decimal" placeholder="Ex.: 79,90" value={price} onChange={(e) => { setPrice(e.target.value); setPriceSaved(false); }}/></div></div>
          <button className="buffet-secondary" onClick={savePrice} disabled={saving}>{saving ? <LoaderCircle className="ai-spinner" size={15}/> : <Check size={15}/>} Salvar preço</button>
        </section>

        <section className="buffet-card buffet-scale-card"><div className="buffet-card-title"><span><Scale size={18}/></span><div><h2>Balança</h2><p>{serialState === 'connected' ? hasScaleReading ? 'Leitura recebida. Confira se o peso corresponde ao visor.' : hasSerialData ? 'A balança respondeu, mas o peso não foi reconhecido. Confira os dados recebidos na ajuda.' : 'Porta aberta. Aguardando resposta da balança…' : serialState === 'unsupported' ? 'Para conectar, abra esta tela no Chrome ou Edge em um computador.' : 'Conecte a balança para preencher o peso automaticamente.'}</p></div></div>
          <div className={`buffet-scale-readout ${weight ? 'has-weight' : ''}`}><small>PESO DO PRATO</small><strong>{weight || '0,000'} <span>kg</span></strong><label htmlFor="buffet-weight">Você também pode digitar o peso em kg</label><input ref={weightRef} id="buffet-weight" inputMode="decimal" placeholder="0,000" value={weight} onChange={(e) => { weightSourceRef.current = 'manual'; setWeight(e.target.value); }}/></div>
          <div className="buffet-scale-actions">{serialState === 'connected' ? <button className="buffet-secondary" onClick={disconnectScale}><Plug size={15}/> Desconectar balança</button> : <button className="buffet-connect" onClick={connectScale}><Plug size={15}/> Conectar balança</button>}</div>
          <details className="buffet-help"><summary><CircleHelp size={15}/> Configurações de conexão / Ajuda</summary><p>Na Systel Clipse 15 BAT, confira no menu da balança a opção de comunicação em Configuração → Impressão (Prt-1 ou Prt-2, conforme a versão) e a porta serial em 9600 bps, 8 bits, sem paridade e 1 bit de parada. O sistema tenta automaticamente os pedidos de leitura usados pelas versões Clipse. “Porta aberta” só confirma a conexão com o computador; confira se o peso desta tela acompanha o visor antes de registrar. Se não houver sinal recebido, verifique se o adaptador aparece no computador e se o cabo é serial RS-232 compatível com a pinagem Systel.</p><div className="buffet-connection-settings"><label htmlFor="buffet-baud-rate">Velocidade de leitura</label><select id="buffet-baud-rate" value={baudRate} onChange={(event) => setBaudRate(Number(event.target.value) as 9600 | 4800 | 2400)} disabled={serialState === 'connected'}><option value={9600}>9600 bps (padrão)</option><option value={4800}>4800 bps</option><option value={2400}>2400 bps</option></select><span>Último sinal recebido da balança</span><code className="buffet-raw-data">{lastRawData || 'Ainda não recebemos dados da balança.'}</code></div></details>
        </section>

        <section className="buffet-card buffet-entry-card"><div className="buffet-card-title"><span><Barcode size={18}/></span><div><h2>Registrar pesagem</h2><p>Digite ou leia o código da comanda. O valor será calculado pelo peso e pelo preço do quilo.</p></div></div>
          <form onSubmit={submitWeighing} className="buffet-entry-form">{products.length > 0 && <label>Produto pesado<select value={weightedProductId} onChange={(event) => { const id = event.target.value; const product = products.find((item) => item.id === id); setWeightedProductId(id); if (product) { setPrice(String(product.price).replace('.', ',')); setPriceSaved(true); } else { setPrice(String(initialPrice ?? '').replace('.', ',')); setPriceSaved(Boolean(initialPrice)); } requestAnimationFrame(() => barcodeRef.current?.focus()); }}><option value="">Selecione o produto por peso</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name} · R$ {Number(product.price).toFixed(2).replace('.', ',')}/kg</option>)}</select></label>}<label>Código da comanda<input ref={barcodeRef} autoFocus autoComplete="off" value={barcode} onChange={(e) => setBarcode(e.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); if (!busy) event.currentTarget.form?.requestSubmit(); } }} placeholder="Digite ou leia o código"/></label><label>Identificação (opcional)<input value={customer} maxLength={100} onChange={(e) => setCustomer(e.target.value)} placeholder="Ex.: Mesa 4"/></label>
            <div className="buffet-calc"><span>{weight ? `${kg.toFixed(3).replace('.', ',')} kg × R$ ${Number.isFinite(activePriceNumber) ? activePriceNumber.toFixed(2).replace('.', ',') : '0,00'}` : 'O valor será calculado com o peso do prato'}{selectedWeightedProduct ? ` · ${selectedWeightedProduct.name}` : ''}</span><strong>R$ {estimate.toFixed(2).replace('.', ',')}</strong></div>
            <button type="submit" className="buffet-connect" disabled={busy}>{busy ? <><LoaderCircle className="ai-spinner" size={16}/> Registrando...</> : <><Barcode size={16}/> Registrar pesagem na comanda</>}</button>
          </form>
        </section>
      </div>

      <aside className="buffet-card buffet-tabs-card"><div className="buffet-card-title"><span><Barcode size={18}/></span><div><h2>Comandas abertas</h2><p>{tabs.length} em atendimento</p></div></div>
        {tabs.length > 0 && <label className="buffet-tab-search"><Search size={15}/><input aria-label="Buscar ou bipar uma comanda aberta" autoComplete="off" value={tabSearch} onChange={(event) => setTabSearch(event.target.value)} onKeyDown={(event) => { if (event.key !== 'Enter') return; event.preventDefault(); const value = tabSearch.trim().toLocaleLowerCase('pt-BR'); const exact = tabs.find((tab) => tab.barcode.toLocaleLowerCase('pt-BR') === value); if (exact) requestAnimationFrame(() => closeButtonRefs.current.get(exact.id)?.focus()); }} placeholder="Buscar ou bipar comanda"/>{tabSearch && <button type="button" aria-label="Limpar busca" onClick={() => setTabSearch('')}><X size={14}/></button>}</label>}
        {!tabs.length ? <div className="buffet-empty"><div><Barcode size={21}/></div><strong>Nenhuma comanda aberta</strong><p>Digite ou leia um código e registre a primeira pesagem.</p></div> : visibleTabs.length === 0 ? <div className="buffet-empty buffet-search-empty"><strong>Nenhuma comanda encontrada</strong><p>Confira o código ou o nome informado.</p></div> : <div className="buffet-tab-list">{visibleTabs.map((tab) => <article className="buffet-tab" key={tab.id}><div className="buffet-tab-heading"><div><strong>Comanda {tab.barcode}</strong>{tab.customer_label && <span>{tab.customer_label}</span>}</div><strong>R$ {Number(tab.total).toFixed(2).replace('.', ',')}</strong></div><div className="buffet-tab-lines">{(tab.service_tab_entries ?? []).map((entry) => <span key={entry.id}>{entry.product_name ? `${entry.product_name} · ` : ''}{(entry.weight_grams / 1000).toFixed(3).replace('.', ',')} kg <b>·</b> R$ {Number(entry.amount).toFixed(2).replace('.', ',')}</span>)}</div><button ref={(node) => { if (node) closeButtonRefs.current.set(tab.id, node); else closeButtonRefs.current.delete(tab.id); }} onClick={() => closeTab(tab)} disabled={closingTabId === tab.id}>{closingTabId === tab.id ? <LoaderCircle className="ai-spinner" size={14}/> : <Check size={14}/>} {closingTabId === tab.id ? 'Encerrando...' : 'Encerrar comanda'}</button></article>)}</div>}
      </aside>
    </div>
    <p className="buffet-footnote"><Settings2 size={13}/> Cada pesagem registrada soma o valor à comanda. Ao encerrar, confira o total com o cliente no caixa.</p>
    {lastClosedTab && <section className="buffet-print-receipt" aria-label="Comprovante da comanda">
      <header><strong>{establishmentName}</strong><span>Comprovante de consumo</span></header>
      <div className="buffet-print-meta"><span>Comanda: {lastClosedTab.barcode}</span>{lastClosedTab.customer_label && <span>Identificação: {lastClosedTab.customer_label}</span>}<span>Data: {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date())}</span></div>
      <table><thead><tr><th>Pesagem</th><th>Produto</th><th>Peso</th><th>Preço/kg</th><th>Valor</th></tr></thead><tbody>{(lastClosedTab.service_tab_entries ?? []).map((entry) => <tr key={entry.id}><td>{new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(entry.created_at))}</td><td>{entry.product_name ?? 'Buffet por quilo'}</td><td>{(entry.weight_grams / 1000).toFixed(3).replace('.', ',')} kg</td><td>{entry.price_per_kg == null ? '—' : `R$ ${Number(entry.price_per_kg).toFixed(2).replace('.', ',')}`}</td><td>R$ {Number(entry.amount).toFixed(2).replace('.', ',')}</td></tr>)}</tbody></table>
      <strong className="buffet-print-total">Total: R$ {Number(lastClosedTab.total).toFixed(2).replace('.', ',')}</strong>
      <footer>Obrigado pela preferência!</footer>
    </section>}
  </section>;
}
