import { createClient } from '@/lib/supabase/server';
import { PLAN_CATALOG, PLAN_CODES, type PlanCode, type PlanFeature, FEATURE_LABELS, AVAILABLE_FEATURES } from '@/lib/plans';

export type PublicFeature = { feature_code: PlanFeature; label: string; available: boolean };
export type PublicPlan = { plan_code: PlanCode; display_name: string; price: number; billing_period: 'once' | 'monthly'; unit_limit: number; available_for_sale: boolean; features: PublicFeature[] };

export async function getPublicPlanCatalog(): Promise<PublicPlan[]> {
  try {
    const supabase = await createClient();
    const [plans, entitlements, features] = await Promise.all([
      supabase.from('plan_catalog').select('plan_code,display_name,price,billing_period,unit_limit,available_for_sale').order('sort_order'),
      supabase.from('plan_feature_entitlements').select('plan_code,feature_code'),
      supabase.from('plan_features').select('feature_code,label,available'),
    ]);
    if (!plans.error && !entitlements.error && !features.error && plans.data?.length === PLAN_CODES.length) {
      const featureByCode = new Map((features.data ?? []).map((feature) => [feature.feature_code, feature]));
      return plans.data.map((plan) => ({ ...plan, features: (entitlements.data ?? []).filter((entry) => entry.plan_code === plan.plan_code)
        .map((entry) => featureByCode.get(entry.feature_code)).filter(Boolean) })) as PublicPlan[];
    }
  } catch { /* The public pages still render while a database migration is pending. */ }
  return PLAN_CODES.map((code) => ({
    plan_code: code, display_name: PLAN_CATALOG[code].name, price: PLAN_CATALOG[code].price,
    billing_period: PLAN_CATALOG[code].billingPeriod, unit_limit: PLAN_CATALOG[code].unitLimit,
    available_for_sale: PLAN_CATALOG[code].availableForSale,
    features: PLAN_CATALOG[code].features.map((feature_code) => ({ feature_code, label: FEATURE_LABELS[feature_code], available: AVAILABLE_FEATURES.has(feature_code) })),
  }));
}
