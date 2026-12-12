import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { checkEstablishmentFeature } from '@/lib/plans/access';

const json = (error: string, status: number) => NextResponse.json({ error }, { status });
function allowedOrigin(request: Request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!origin || !host) return true;
  try { return new URL(origin).host === host; } catch { return false; }
}

export async function POST(request: Request) {
  if (!allowedOrigin(request)) return json('Origem inválida.', 403);
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json('Confira os dados e tente novamente.', 400); }
  const establishmentId = typeof body.establishmentId === 'string' ? body.establishmentId : '';
  const productId = typeof body.productId === 'string' ? body.productId : null;
  const barcode = typeof body.barcode === 'string' ? body.barcode.trim() : '';
  const customer = typeof body.customer === 'string' ? body.customer.trim().slice(0, 100) : '';
  const grams = Number(body.weightGrams);
  if (!/^[\da-f-]{36}$/i.test(establishmentId) || !barcode || barcode.length > 80 || !Number.isInteger(grams) || grams < 1 || grams > 100000) {
    return json('Informe o código da comanda e o peso em gramas.', 400);
  }
  const supabase = await createClient().catch(() => null);
  if (!supabase) return json('Não foi possível conectar ao sistema.', 503);
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return json('Sua sessão terminou. Entre novamente.', 401);
  const { data: membership } = await supabase.from('establishment_members').select('establishment_id')
    .eq('establishment_id', establishmentId).eq('user_id', userId).maybeSingle();
  if (!membership) return json('Você não tem acesso a este estabelecimento.', 403);
  const feature = await checkEstablishmentFeature(establishmentId, 'buffet');
  if (!feature.allowed) return NextResponse.json({ error: 'Este recurso precisa de um plano ativo.', requiredPlan: feature.requiredPlan }, { status: 402 });
  const { data: product } = productId ? await supabase.from('products').select('id,name,price,is_weighted,is_available')
    .eq('id', productId).eq('establishment_id', establishmentId).maybeSingle() : { data: null };
  if (productId && (!product || !product.is_weighted || !product.is_available)) return json('Escolha um produto por peso disponível neste estabelecimento.', 400);
  const { data: establishment } = product ? { data: null } : await supabase.from('establishments').select('buffet_price_per_kg')
    .eq('id', establishmentId).maybeSingle();
  const price = Number(product?.price ?? establishment?.buffet_price_per_kg);
  if (!Number.isFinite(price) || price <= 0) return json('Defina o preço do quilo antes de lançar pesagens.', 409);
  const { data, error } = await supabase.rpc('record_buffet_weighing', {
    p_establishment_id: establishmentId, p_barcode: barcode,
    p_weight_grams: grams, p_price_per_kg: price, p_customer_label: customer,
    p_product_id: product?.id ?? null, p_product_name: product?.name ?? 'Buffet por quilo',
  });
  if (error) {
    console.error('Buffet weighing failed:', error.code || 'unknown');
    return json(error.message.includes('invalid_weight') ? 'Confira o peso informado e tente novamente.' : 'Não foi possível registrar esta pesagem. Tente novamente ou fale com o suporte.', 500);
  }
  revalidatePath('/painel/buffet');
  const entry = Array.isArray(data) ? data[0] : data;
  if (!entry?.tab_id || !entry?.entry_id) return json('Não foi possível confirmar o registro. Tente novamente.', 500);
  return NextResponse.json({ entry, product: product ? { id: product.id, name: product.name, price: Number(product.price) } : null });
}
