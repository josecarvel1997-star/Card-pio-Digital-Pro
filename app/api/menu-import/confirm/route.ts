import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { checkEstablishmentFeature } from '@/lib/plans/access';

type ImportedItem = { name: unknown; category: unknown; description: unknown; price: unknown; selected: unknown; available: unknown };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

function hasAllowedOrigin(request: Request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!origin || !host) return true;
  try { return new URL(origin).host === host; }
  catch { return false; }
}

export async function POST(request: Request) {
  if (!hasAllowedOrigin(request)) return fail('Origem da solicitação inválida.', 403);
  if (Number(request.headers.get('content-length') || 0) > 512 * 1024) return fail('Revise a lista de produtos e tente novamente.', 413);
  let body: { establishmentId?: unknown; items?: unknown };
  try { body = await request.json(); }
  catch { return fail('Revise os produtos e tente novamente.', 400); }

  const establishmentId = typeof body.establishmentId === 'string' ? body.establishmentId : '';
  if (!/^[\da-f-]{36}$/i.test(establishmentId)) return fail('Selecione um estabelecimento válido.', 400);
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 100) return fail('Selecione ao menos um produto para importar.', 400);

  const selected = (body.items as ImportedItem[]).filter((item) => item?.selected === true);
  if (!selected.length) return fail('Marque ao menos um produto para importar.', 400);
  const products = selected.map((item) => {
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    const category = typeof item.category === 'string' ? item.category.trim().replace(/\s+/g, ' ').slice(0, 70) : '';
    const description = typeof item.description === 'string' ? item.description.trim().slice(0, 1000) : '';
    const priceText = typeof item.price === 'number' || typeof item.price === 'string' ? String(item.price).trim().replace(',', '.') : '';
    const price = Number(priceText);
    if (!name || name.length > 120 || !Number.isFinite(price) || price <= 0 || price > 99_999_999) return null;
    return { name, category, description, price: price.toFixed(2), is_available: item.available !== false };
  });
  if (products.some((item) => !item)) return fail('Confira os nomes e preços marcados antes de importar.', 400);
  const validProducts = products.filter((item): item is NonNullable<typeof item> => item !== null);

  const supabase = await createClient().catch(() => null);
  if (!supabase) return fail('Não foi possível conectar ao sistema. Atualize a página e tente novamente.', 503);
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return fail('Sua sessão terminou. Entre novamente para continuar.', 401);
  const { data: membership } = await supabase.from('establishment_members')
    .select('establishment_id').eq('establishment_id', establishmentId).eq('user_id', userId).maybeSingle();
  if (!membership) return fail('Você não tem acesso a este estabelecimento.', 403);
  const feature = await checkEstablishmentFeature(establishmentId, 'catalog');
  if (!feature.allowed) return NextResponse.json({ error: 'Este recurso precisa de um plano ativo.', requiredPlan: feature.requiredPlan }, { status: 402 });

  const categoryNames = [...new Map<string, string>(validProducts.filter((item) => Boolean(item.category))
    .map((item) => [item.category.toLocaleLowerCase('pt-BR'), item.category] as const)).values()];
  const categoryIds = new Map<string, string>();
  if (categoryNames.length) {
    const { data: currentCategories, error: readError } = await supabase.from('categories')
      .select('id,name').eq('establishment_id', establishmentId);
    if (readError) return fail('Não foi possível conferir as categorias deste cardápio.', 500);
    for (const category of currentCategories ?? []) categoryIds.set(category.name.toLocaleLowerCase('pt-BR'), category.id);
    const missing = categoryNames.filter((name) => !categoryIds.has(name.toLocaleLowerCase('pt-BR')));
    if (missing.length) {
      const { data: createdCategories, error: categoryError } = await supabase.from('categories')
        .upsert(missing.map((name) => ({ establishment_id: establishmentId, name })), { onConflict: 'establishment_id,name' })
        .select('id,name');
      if (categoryError) return fail('Não foi possível organizar as categorias. Tente novamente.', 500);
      for (const category of createdCategories ?? []) categoryIds.set(category.name.toLocaleLowerCase('pt-BR'), category.id);
    }
  }

  const rows = validProducts.map((item) => ({
    establishment_id: establishmentId,
    category_id: item.category ? categoryIds.get(item.category.toLocaleLowerCase('pt-BR')) ?? null : null,
    name: item.name,
    description: item.description,
    price: item.price,
    is_available: item.is_available,
  }));
  const { error: insertError } = await supabase.from('products').insert(rows);
  if (insertError) return fail('Não foi possível salvar os produtos. Nenhum item foi importado; tente novamente.', 500);

  revalidatePath('/painel');
  revalidatePath('/menu/[slug]', 'page');
  return NextResponse.json({ imported: rows.length });
}
