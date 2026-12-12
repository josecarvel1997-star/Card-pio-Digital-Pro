import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { checkEstablishmentFeature } from '@/lib/plans/access';

export async function PATCH(request: Request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (origin && host) { try { if (new URL(origin).host !== host) return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 }); } catch { return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 }); } }
  let body: { establishmentId?: unknown; pricePerKg?: unknown; productId?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Confira o valor informado.' }, { status: 400 }); }
  const id = typeof body.establishmentId === 'string' ? body.establishmentId : '';
  const productId = typeof body.productId === 'string' ? body.productId : '';
  const price = Number(body.pricePerKg);
  if (!/^[\da-f-]{36}$/i.test(id) || !Number.isFinite(price) || price <= 0 || price > 999999) return NextResponse.json({ error: 'Informe um preço por quilo válido.' }, { status: 400 });
  const supabase = await createClient().catch(() => null);
  if (!supabase) return NextResponse.json({ error: 'Não foi possível conectar ao sistema.' }, { status: 503 });
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return NextResponse.json({ error: 'Sua sessão terminou.' }, { status: 401 });
  const { data: membership } = await supabase.from('establishment_members').select('establishment_id')
    .eq('establishment_id', id).eq('user_id', userId).maybeSingle();
  if (!membership) return NextResponse.json({ error: 'Você não tem acesso a este estabelecimento.' }, { status: 403 });
  const feature = await checkEstablishmentFeature(id, 'buffet');
  if (!feature.allowed) return NextResponse.json({ error: 'Este recurso precisa de um plano ativo.', requiredPlan: feature.requiredPlan }, { status: 402 });
  if (productId) {
    const { data: product } = await supabase.from('products').select('id').eq('id', productId).eq('establishment_id', id).eq('is_weighted', true).maybeSingle();
    if (!product) return NextResponse.json({ error: 'Esse produto não está marcado como vendido por peso neste estabelecimento.' }, { status: 404 });
  }
  const { error } = productId
    ? await supabase.from('products').update({ price }).eq('id', productId).eq('establishment_id', id).eq('is_weighted', true)
    : await supabase.from('establishments').update({ buffet_price_per_kg: price }).eq('id', id);
  if (error) return NextResponse.json({ error: 'Não foi possível salvar o preço. Confira a migração do módulo.' }, { status: 500 });
  return NextResponse.json({ saved: true });
}
