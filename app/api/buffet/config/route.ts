import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function PATCH(request: Request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (origin && host) { try { if (new URL(origin).host !== host) return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 }); } catch { return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 }); } }
  let body: { establishmentId?: unknown; pricePerKg?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Confira o valor informado.' }, { status: 400 }); }
  const id = typeof body.establishmentId === 'string' ? body.establishmentId : '';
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
  const { error } = await supabase.from('establishments').update({ buffet_price_per_kg: price }).eq('id', id);
  if (error) return NextResponse.json({ error: 'Não foi possível salvar o preço. Confira a migração do módulo.' }, { status: 500 });
  return NextResponse.json({ saved: true });
}
