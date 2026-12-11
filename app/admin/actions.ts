'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export async function adminUpdateEstablishmentProfile(formData: FormData) {
  const establishmentId = String(formData.get('establishment_id') ?? '');
  const name = String(formData.get('name') ?? '').trim();
  const kind = String(formData.get('kind') ?? '').trim();
  const phone = String(formData.get('phone') ?? '').trim();
  const tagline = String(formData.get('tagline') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim();
  const city = String(formData.get('city') ?? '').trim();
  const address = String(formData.get('address') ?? '').trim();
  const openingHours = String(formData.get('opening_hours') ?? '').trim();
  const invalid = `/admin/estabelecimentos/${encodeURIComponent(establishmentId)}?erro=campos`;

  if (!/^[\da-f-]{36}$/i.test(establishmentId) || !name || name.length > 120 || kind.length > 60 || phone.length > 24 || tagline.length > 120 || description.length > 500 || city.length > 100 || address.length > 180 || openingHours.length > 180) redirect(invalid);
  const supabase = await createClient().catch(() => null);
  if (!supabase) redirect('/admin?erro=salvar');
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect('/entrar');
  const { data: isAdmin, error: accessError } = await supabase.rpc('is_platform_admin');
  if (accessError || !isAdmin) redirect('/painel');

  const { error } = await supabase.rpc('admin_update_establishment_profile', {
    p_establishment_id: establishmentId, p_name: name, p_kind: kind, p_phone: phone,
    p_tagline: tagline, p_description: description, p_city: city, p_address: address,
    p_opening_hours: openingHours,
  });
  if (error) redirect(`/admin/estabelecimentos/${encodeURIComponent(establishmentId)}?erro=salvar`);
  revalidatePath('/admin');
  revalidatePath(`/menu`);
  redirect('/admin?atualizado=1');
}
