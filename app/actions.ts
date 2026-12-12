'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { checkEstablishmentFeature } from '@/lib/plans/access';

const slugify = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fail = (message: string): never => redirect(`/entrar?erro=${encodeURIComponent(message)}`);
const failAt = (path: string, message: string): never => redirect(path + (path.includes('?') ? '&' : '?') + 'erro=' + encodeURIComponent(message));
function publicSiteUrl() {
  if (process.env.NODE_ENV === 'production') return 'https://cardapiodigitalpro.pro';
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '');
  return configured || 'http://localhost:3100';
}
function confirmationEmailError(error: { code?: string; message?: string }) {
  if (error.code === 'email_address_not_authorized') {
    return 'O envio de confirmação para novos endereços ainda não está habilitado. Estamos configurando o serviço de e-mail. Tente novamente mais tarde.';
  }
  if (error.code === 'over_email_send_rate_limit' || error.code === 'over_request_rate_limit') {
    return 'O limite temporário de e-mails foi atingido. Aguarde um pouco antes de tentar novamente.';
  }
  if (error.message?.toLowerCase().includes('redirect') && error.message.toLowerCase().includes('not allowed')) {
    return 'O endereço de confirmação não está autorizado. Tente novamente mais tarde.';
  }
  return 'Não foi possível enviar a confirmação agora. Confira os dados e tente novamente mais tarde.';
}

export async function signIn(formData: FormData) {
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');
  if (!email || !password) fail('Informe e-mail e senha.');
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) fail('Não foi possível entrar. Confira seus dados e tente novamente.');
  redirect('/painel');
}

export async function signUp(formData: FormData) {
  const fullName = String(formData.get('name') || '').trim();
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');
  if (fullName.length < 2 || !email.includes('@') || password.length < 10) fail('Informe nome, e-mail válido e senha com pelo menos 10 caracteres.');
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName }, emailRedirectTo: `${publicSiteUrl()}/auth/callback` } });
  if (error) fail(error.message.toLowerCase().includes('already registered') ? 'Este e-mail já está cadastrado.' : confirmationEmailError(error));
  redirect('/entrar?cadastro=confirmar');
}

export async function resendConfirmation(formData: FormData) {
  const email = String(formData.get('email') || '').trim().toLowerCase();
  if (!email || !email.includes('@')) failAt('/entrar?reenviar=1', 'Informe um e-mail válido.');
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${publicSiteUrl()}/auth/callback` } });
  if (error) failAt('/entrar?reenviar=1', confirmationEmailError(error));
  redirect('/entrar?reenviado=1');
}

export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get('email') || '').trim().toLowerCase();
  if (!email || !email.includes('@')) failAt('/recuperar-senha', 'Informe um e-mail válido.');
  const supabase = await createClient();
  const redirectTo = `${publicSiteUrl()}/auth/callback?next=${encodeURIComponent('/redefinir-senha')}`;
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) failAt('/recuperar-senha', 'Não foi possível enviar o link agora. Confira a configuração de e-mail e tente novamente.');
  redirect('/recuperar-senha?enviado=1');
}

export async function updatePassword(formData: FormData) {
  const password = String(formData.get('password') || '');
  const confirmation = String(formData.get('confirmation') || '');
  if (password.length < 10) failAt('/redefinir-senha', 'A senha precisa ter pelo menos 10 caracteres.');
  if (password !== confirmation) failAt('/redefinir-senha', 'As senhas não conferem.');
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect('/entrar?erro=Solicite+um+novo+link+de+recuperação.');
  const { error } = await supabase.auth.updateUser({ password });
  if (error) failAt('/redefinir-senha', 'Não foi possível atualizar a senha. Solicite um novo link.');
  redirect('/entrar?senha=atualizada');
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/entrar');
}

export async function createEstablishment(formData: FormData) {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims) redirect('/entrar');
  const name = String(formData.get('name') || '').trim();
  let slug = slugify(name).slice(0, 50).replace(/-+$/g, '');
  const kind = String(formData.get('kind') || 'Restaurante');
  const planCode = String(formData.get('plan_code') || 'cardapio');
  const phone = String(formData.get('phone') || '').trim();
  const description = String(formData.get('description') || '').trim();
  const tagline = String(formData.get('tagline') || '').trim();
  const city = String(formData.get('city') || '').trim();
  const address = String(formData.get('address') || '').trim();
  const openingHours = String(formData.get('opening_hours') || '').trim();
  const destination = formData.get('initial_setup') === 'true' ? '/painel' : '/painel/novo-estabelecimento';
  if (!['cardapio', 'operacao', 'gestao', 'rede'].includes(planCode)) failAt(destination, 'Escolha um dos planos disponíveis para esta unidade.');
  if (name.length < 2 || name.length > 100) failAt(destination, 'Informe o nome do estabelecimento (2 a 100 caracteres).');
  if (city.length < 2) failAt(destination, 'Informe a cidade do estabelecimento para completar o perfil.');
  const phoneDigits = phone.replace(/\D/g, '');
  if (phoneDigits.length < 10 || phoneDigits.length > 13) failAt(destination, 'Informe um WhatsApp válido com DDD para receber contatos pelo cardápio.');
  if (!kind) failAt(destination, 'Escolha o tipo de negócio.');
  if (phone.length > 24 || description.length > 500 || tagline.length > 120 || city.length > 100 || address.length > 180 || openingHours.length > 180) failAt(destination, 'Confira os dados do perfil público.');
  if (slug.length < 3) slug = `loja-${crypto.randomUUID().slice(0, 5)}`;
  let { data: createdId, error } = await supabase.rpc('create_establishment', { p_name: name, p_slug: slug, p_kind: kind, p_phone: phone, p_description: description, p_plan_code: planCode });
  if (error?.code === '23505') {
    slug = `${slug.slice(0, 43).replace(/-+$/g, '')}-${crypto.randomUUID().slice(0, 6)}`;
    ({ data: createdId, error } = await supabase.rpc('create_establishment', { p_name: name, p_slug: slug, p_kind: kind, p_phone: phone, p_description: description, p_plan_code: planCode }));
  }
  if (error) failAt(destination,
    error.code === '23505' ? 'Não foi possível gerar um endereço único. Tente novamente.' :
    error.message.includes('initial_plan_must_be_cardapio') ? 'A primeira unidade deve começar pelo plano Cardápio.' :
    error.message.includes('establishment_owner_required') ? 'Somente o proprietário da conta pode adicionar outra unidade.' :
    error.message.includes('network_plan_requires_multiple_units') ? 'O plano Rede é para contas com mais de uma unidade.' :
    error.message.includes('account_unit_limit_reached') ? 'O limite de unidades deste plano foi atingido. Seus estabelecimentos atuais continuam ativos.' :
    error.message.includes('account_plan_period_ended') ? 'A assinatura expirou. Renove o plano antes de adicionar uma unidade.' :
    error.message.includes('account_plan_cancel_scheduled') ? 'A assinatura tem cancelamento agendado. Não é possível adicionar unidades nesse período.' :
    error.message.includes('plan_not_available') ? 'Este plano está em desenvolvimento e ainda não pode ser contratado.' :
    error.message.includes('account_plan_required') ? 'Esta unidade está incluída no plano Rede ativo da conta.' :
    'Não foi possível cadastrar a unidade. Confira os dados e se a migração de planos está aplicada no Supabase.');
  const establishmentId = typeof createdId === 'string' ? createdId : Array.isArray(createdId) ? createdId[0]?.id : createdId?.id;
  if (establishmentId) {
    const profile = { tagline, city, address, opening_hours: openingHours };
    const logoFile = formData.get('logo');
    const coverFile = formData.get('cover');
    const uploadAsset = async (file: FormDataEntryValue | null, kindName: 'logo' | 'cover') => {
      if (!(file instanceof File) || !file.size) return null;
      if (file.size > 5 * 1024 * 1024) failAt(destination, 'Cada imagem pode ter no máximo 5 MB.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const ext = detectImage(bytes);
      if (!ext) failAt(destination, 'Use imagens JPEG, PNG ou WebP para o perfil.');
      const path = `${establishmentId}/${kindName}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('establishment-assets').upload(path, bytes, { contentType: ext === 'jpg' ? 'image/jpeg' : `image/${ext}`, upsert: true });
      if (uploadError) failAt(destination, 'Não foi possível enviar as imagens do perfil. Confira a migração do Storage e tente novamente.');
      return path;
    };
    const logo_path = await uploadAsset(logoFile, 'logo');
    const cover_path = await uploadAsset(coverFile, 'cover');
    const { error: profileError } = await supabase.from('establishments').update({ ...profile, ...(logo_path ? { logo_path } : {}), ...(cover_path ? { cover_path } : {}) }).eq('id', establishmentId);
    if (profileError) failAt(destination, 'O estabelecimento foi criado, mas não foi possível salvar o perfil. Recarregue e edite os dados em Configurar.');
  }
  revalidatePath('/painel');
  const { data: createdPlan } = establishmentId
    ? await supabase.from('establishment_plans').select('status').eq('establishment_id', establishmentId).maybeSingle()
    : { data: null };
  if (establishmentId && createdPlan?.status === 'active') redirect(`/painel?estabelecimento=${encodeURIComponent(establishmentId)}`);
  redirect(establishmentId ? `/painel/assinatura?estabelecimento=${encodeURIComponent(establishmentId)}` : '/painel');
}

function detectImage(bytes: Uint8Array): 'jpg' | 'png' | 'webp' | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png';
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'webp';
  return null;
}

export async function addProduct(formData: FormData) {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims) redirect('/entrar');
  const establishmentId = String(formData.get('establishment_id') || '');
  const productFail = (message: string): never => failAt('/painel?estabelecimento=' + encodeURIComponent(establishmentId), message);
  const name = String(formData.get('name') || '').trim();
  const categoryName = String(formData.get('category') || '').trim();
  const description = String(formData.get('description') || '').trim();
  const priceText = String(formData.get('price') || '').replace(',', '.');
  const price = Number(priceText);
  const isWeighted = formData.get('is_weighted') === 'on';
  if (!/^[\da-f-]{36}$/i.test(establishmentId) || name.length < 1 || name.length > 120 || !Number.isFinite(price) || price <= 0 || price > 99999999) productFail('Confira os dados e o preço do produto.');

  const { data: membership } = await supabase.from('establishment_members').select('establishment_id').eq('establishment_id', establishmentId).eq('user_id', claims.sub).maybeSingle();
  if (!membership) productFail('Você não tem acesso a este estabelecimento.');
  const permission = await checkEstablishmentFeature(establishmentId, 'catalog');
  if (!permission.allowed) productFail(`Este recurso exige o plano ${permission.requiredPlan}. Consulte as opções para reativar o acesso.`);

  let categoryId: string | null = null;
  if (categoryName) {
    const { data: category, error: categoryError } = await supabase.from('categories').upsert({ establishment_id: establishmentId, name: categoryName.slice(0, 70) }, { onConflict: 'establishment_id,name' }).select('id').single();
    if (categoryError || !category) productFail('Não foi possível salvar a categoria.');
    categoryId = category!.id;
  }

  const photo = formData.get('image');
  let imagePath: string | null = null;
  if (photo instanceof File && photo.size > 0) {
    if (photo.size > 5 * 1024 * 1024) productFail('A foto deve ter no máximo 5 MB.');
    const bytes = new Uint8Array(await photo.arrayBuffer());
    const ext = detectImage(bytes);
    if (!ext) productFail('Envie uma imagem JPEG, PNG ou WebP válida.');
    const productId = crypto.randomUUID();
    imagePath = `${establishmentId}/${productId}.${ext}`;
    const { error: uploadError } = await supabase.storage.from('product-images').upload(imagePath, bytes, { contentType: ext === 'jpg' ? 'image/jpeg' : `image/${ext}`, upsert: false });
    if (uploadError) productFail('Não foi possível enviar a imagem. Confira a configuração do Storage e tente novamente.');
    const { error: insertError } = await supabase.from('products').insert({ id: productId, establishment_id: establishmentId, category_id: categoryId, name, description, price: price.toFixed(2), image_path: imagePath, is_available: formData.get('is_available') === 'on', is_weighted: isWeighted });
    if (insertError) {
      await supabase.storage.from('product-images').remove([imagePath]);
      productFail('Não foi possível salvar o produto.');
    }
  } else {
    const { error } = await supabase.from('products').insert({ establishment_id: establishmentId, category_id: categoryId, name, description, price: price.toFixed(2), is_available: formData.get('is_available') === 'on', is_weighted: isWeighted });
    if (error) productFail('Não foi possível salvar o produto.');
  }
  revalidatePath('/painel');
  revalidatePath('/menu/[slug]', 'page');
}

export async function deleteProduct(formData: FormData) {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims) redirect('/entrar');
  const productFail = (message: string): never => failAt('/painel?estabelecimento=' + encodeURIComponent(String(formData.get('establishment_id') || '')), message);
  const establishmentId = String(formData.get('establishment_id') || '');
  const productId = String(formData.get('product_id') || '');
  if (!/^[\da-f-]{36}$/i.test(establishmentId) || !/^[\da-f-]{36}$/i.test(productId)) productFail('Produto inválido.');
  const { data: product } = await supabase.from('products').select('id,image_path').eq('id', productId).eq('establishment_id', establishmentId).maybeSingle();
  if (!product) productFail('Produto não encontrado ou sem permissão.');
  const permission = await checkEstablishmentFeature(establishmentId, 'catalog');
  if (!permission.allowed) productFail(`Este recurso exige o plano ${permission.requiredPlan}. Consulte as opções para reativar o acesso.`);
  const { error } = await supabase.from('products').delete().eq('id', productId).eq('establishment_id', establishmentId);
  if (error) productFail('Não foi possível excluir o produto.');
  if (product!.image_path) await supabase.storage.from('product-images').remove([product!.image_path]);
  revalidatePath('/painel');
  revalidatePath('/menu/[slug]', 'page');
}

export async function updateEstablishment(formData: FormData) {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims) redirect('/entrar');
  const settingFail = (message: string): never => failAt('/painel/estabelecimento?estabelecimento=' + encodeURIComponent(String(formData.get('establishment_id') || '')), message);
  const id = String(formData.get('establishment_id') || '');
  const name = String(formData.get('name') || '').trim();
  const slug = slugify(String(formData.get('slug') || name));
  const kind = String(formData.get('kind') || '').trim();
  const phone = String(formData.get('phone') || '').trim();
  const description = String(formData.get('description') || '').trim();
  const tagline = String(formData.get('tagline') || '').trim();
  const city = String(formData.get('city') || '').trim();
  const address = String(formData.get('address') || '').trim();
  const openingHours = String(formData.get('opening_hours') || '').trim();
  if (!/^[\da-f-]{36}$/i.test(id) || name.length < 2 || slug.length < 3 || slug.length > 50) settingFail('Confira o nome e o endereço do cardápio.');
  if (city.length < 2) settingFail('Informe a cidade para que o perfil do estabelecimento fique completo.');
  const phoneDigits = phone.replace(/\D/g, '');
  if (phoneDigits.length < 10 || phoneDigits.length > 13) settingFail('Informe um WhatsApp válido com DDD para receber contatos pelo cardápio.');
  if (!kind) settingFail('Escolha o tipo de negócio.');
  if (tagline.length > 120 || city.length > 100 || address.length > 180 || openingHours.length > 180 || description.length > 500 || phone.length > 24) settingFail('Confira os limites dos dados do perfil.');
  const uploadAsset = async (entry: FormDataEntryValue | null, type: 'logo' | 'cover') => {
    if (!(entry instanceof File) || !entry.size) return undefined;
    if (entry.size > 5 * 1024 * 1024) settingFail('Cada imagem pode ter no máximo 5 MB.');
    const bytes = new Uint8Array(await entry.arrayBuffer());
    const ext = detectImage(bytes);
    if (!ext) settingFail('Use imagens JPEG, PNG ou WebP.');
    const path = `${id}/${type}.${ext}`;
    const { error } = await supabase.storage.from('establishment-assets').upload(path, bytes, { contentType: ext === 'jpg' ? 'image/jpeg' : `image/${ext}`, upsert: true });
    if (error) settingFail('Não foi possível enviar a imagem. Confira o Storage do perfil e tente novamente.');
    return path;
  };
  const logo_path = await uploadAsset(formData.get('logo'), 'logo');
  const cover_path = await uploadAsset(formData.get('cover'), 'cover');
  const { error } = await supabase.from('establishments').update({ name, slug, kind, phone, description, tagline, city, address, opening_hours: openingHours, ...(logo_path ? { logo_path } : {}), ...(cover_path ? { cover_path } : {}) }).eq('id', id);
  if (error) settingFail(error.code === '23505' ? 'Esse endereço já está em uso por outro estabelecimento.' : 'Não foi possível atualizar os dados.');
  revalidatePath('/painel');
  revalidatePath('/menu/[slug]', 'page');
}

export async function updateProduct(formData: FormData) {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims) redirect('/entrar');
  const productFail = (message: string): never => failAt('/painel/produtos/' + encodeURIComponent(String(formData.get('product_id') || '')) + '?estabelecimento=' + encodeURIComponent(String(formData.get('establishment_id') || '')), message);
  const establishmentId = String(formData.get('establishment_id') || '');
  const productId = String(formData.get('product_id') || '');
  const name = String(formData.get('name') || '').trim();
  const description = String(formData.get('description') || '').trim();
  const price = Number(String(formData.get('price') || '').replace(',', '.'));
  if (!/^[\da-f-]{36}$/i.test(establishmentId) || !/^[\da-f-]{36}$/i.test(productId) || name.length < 1 || name.length > 120 || !Number.isFinite(price) || price <= 0 || price > 99999999) productFail('Confira os dados e o preço do produto.');
  const { data: old } = await supabase.from('products').select('id,image_path').eq('id', productId).eq('establishment_id', establishmentId).maybeSingle();
  if (!old) productFail('Produto não encontrado ou sem permissão.');
  const permission = await checkEstablishmentFeature(establishmentId, 'catalog');
  if (!permission.allowed) productFail(`Este recurso exige o plano ${permission.requiredPlan}. Consulte as opções para reativar o acesso.`);
  const photo = formData.get('image');
  let newPath = old!.image_path;
  let uploadedPath: string | null = null;
  if (photo instanceof File && photo.size > 0) {
    if (photo.size > 5 * 1024 * 1024) productFail('A foto deve ter no máximo 5 MB.');
    const bytes = new Uint8Array(await photo.arrayBuffer());
    const ext = detectImage(bytes);
    if (!ext) productFail('Envie uma imagem JPEG, PNG ou WebP válida.');
    uploadedPath = `${establishmentId}/${productId}-${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage.from('product-images').upload(uploadedPath, bytes, { contentType: ext === 'jpg' ? 'image/jpeg' : `image/${ext}`, upsert: false });
    if (uploadError) productFail('Não foi possível enviar a imagem. Tente novamente.');
    newPath = uploadedPath;
  } else if (formData.get('remove_image') === 'on') newPath = null;
  const { error } = await supabase.from('products').update({ name, description, price: price.toFixed(2), image_path: newPath, is_available: formData.get('is_available') === 'on', is_weighted: formData.get('is_weighted') === 'on' }).eq('id', productId).eq('establishment_id', establishmentId);
  if (error) {
    if (uploadedPath) await supabase.storage.from('product-images').remove([uploadedPath]);
    productFail('Não foi possível atualizar o produto.');
  }
  if (old!.image_path && old!.image_path !== newPath) await supabase.storage.from('product-images').remove([old!.image_path]);
  revalidatePath('/painel');
  revalidatePath('/menu/[slug]', 'page');
}




