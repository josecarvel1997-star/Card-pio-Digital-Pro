import type { PlanFeature, PlanCode } from '@/lib/plans';
import { createClient } from '@/lib/supabase/server';

export async function checkEstablishmentFeature(establishmentId: string, feature: PlanFeature) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('can_use_establishment_feature', {
    p_establishment_id: establishmentId,
    p_feature: feature,
  });
  if (error) return { allowed: false, requiredPlan: 'cardapio' as const, error: true };
  const row = Array.isArray(data) ? data[0] : data;
  return {
    allowed: Boolean(row?.allowed),
    requiredPlan: (row?.required_plan || 'cardapio') as PlanCode,
    error: false,
  };
}
