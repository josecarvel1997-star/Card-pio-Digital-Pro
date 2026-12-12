import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { checkEstablishmentFeature } from '@/lib/plans/access';

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (origin && host) { try { if (new URL(origin).host !== host) return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 }); } catch { return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 }); } }
  let body: { establishmentId?: unknown; tabId?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Confira a comanda.' }, { status: 400 }); }
  const establishmentId = typeof body.establishmentId === 'string' ? body.establishmentId : '';
  const tabId = typeof body.tabId === 'string' ? body.tabId : '';
  if (!/^[\da-f-]{36}$/i.test(establishmentId) || !/^[\da-f-]{36}$/i.test(tabId)) return NextResponse.json({ error: 'Comanda inválida.' }, { status: 400 });
  const supabase = await createClient().catch(() => null);
  if (!supabase) return NextResponse.json({ error: 'Não foi possível conectar ao sistema.' }, { status: 503 });
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return NextResponse.json({ error: 'Sua sessão terminou.' }, { status: 401 });
  const { data: membership } = await supabase.from('establishment_members').select('establishment_id').eq('establishment_id', establishmentId).eq('user_id', userId).maybeSingle();
  if (!membership) return NextResponse.json({ error: 'Você não tem acesso a este estabelecimento.' }, { status: 403 });
  const feature = await checkEstablishmentFeature(establishmentId, 'buffet');
  if (!feature.allowed) return NextResponse.json({ error: 'Este recurso precisa de um plano ativo.', requiredPlan: feature.requiredPlan }, { status: 402 });
  const { error } = await supabase.rpc('close_service_tab', { p_establishment_id: establishmentId, p_tab_id: tabId });
  if (error) return NextResponse.json({ error: 'Não foi possível fechar a comanda.' }, { status: 500 });
  revalidatePath('/painel/buffet');
  return NextResponse.json({ closed: true });
}
