'use client';
import { deleteProduct } from '@/app/actions';
export function DeleteProductForm({ establishmentId, productId, name }: { establishmentId: string; productId: string; name: string }) {
  return <form action={deleteProduct} onSubmit={(event) => { if (!window.confirm(`Excluir “${name}” do cardápio?`)) event.preventDefault(); }}>
    <input type="hidden" name="establishment_id" value={establishmentId}/>
    <input type="hidden" name="product_id" value={productId}/>
    <button className="outline-button compact" type="submit">Excluir</button>
  </form>;
}
