'use client';

import { useState } from 'react';
import { ArrowRight, LoaderCircle } from 'lucide-react';

export function SubscriptionCheckoutButton({ establishmentId }: { establishmentId: string }) {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function beginCheckout() {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/billing/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ establishmentId }),
      });
      const result = await response.json();
      if (!response.ok || !result.initPoint) throw new Error(result.error || 'Não foi possível iniciar o pagamento.');
      window.location.assign(result.initPoint);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível iniciar o pagamento.');
      setLoading(false);
    }
  }
  return <div className="subscription-checkout-actions">
    <button className="primary-button" onClick={beginCheckout} disabled={loading}>{loading ? <><LoaderCircle size={16} className="spin"/> Abrindo Mercado Pago…</> : <>Continuar para pagamento <ArrowRight size={16}/></>}</button>
    {error && <p className="auth-error" role="alert">{error}</p>}
  </div>;
}
