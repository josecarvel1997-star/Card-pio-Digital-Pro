export type PlanCode = 'cardapio' | 'operacao' | 'gestao' | 'rede';
export type PlanFeature = 'catalog' | 'buffet' | 'orders' | 'pos' | 'tables' | 'kitchen' | 'delivery' | 'inventory' | 'customers' | 'suppliers' | 'finance' | 'reports' | 'network_view';

export const PLAN_CATALOG: Record<PlanCode, {
  name: string;
  price: number;
  billingPeriod: 'once' | 'monthly';
  unitLimit: number;
  availableForSale: boolean;
  features: PlanFeature[];
}> = {
  cardapio: { name: 'Cardápio', price: 69.9, billingPeriod: 'once', unitLimit: 1, availableForSale: true, features: ['catalog', 'buffet'] },
  operacao: { name: 'Operação', price: 89.9, billingPeriod: 'monthly', unitLimit: 1, availableForSale: false, features: ['catalog', 'buffet', 'orders', 'pos', 'tables', 'kitchen', 'delivery'] },
  gestao: { name: 'Gestão', price: 149.9, billingPeriod: 'monthly', unitLimit: 1, availableForSale: false, features: ['catalog', 'buffet', 'orders', 'pos', 'tables', 'kitchen', 'delivery', 'inventory', 'customers', 'suppliers', 'finance', 'reports'] },
  rede: { name: 'Rede', price: 249.9, billingPeriod: 'monthly', unitLimit: 3, availableForSale: false, features: ['catalog', 'buffet', 'orders', 'pos', 'tables', 'kitchen', 'delivery', 'inventory', 'customers', 'suppliers', 'finance', 'reports', 'network_view'] },
};

export const FEATURE_LABELS: Record<PlanFeature, string> = {
  catalog: 'Produtos, categorias, fotos, preços e link do cardápio',
  buffet: 'Pesagem e comandas com balança e leitor',
  orders: 'Pedidos', pos: 'PDV', tables: 'Mesas', kitchen: 'Cozinha', delivery: 'Delivery',
  inventory: 'Estoque', customers: 'Clientes', suppliers: 'Fornecedores', finance: 'Financeiro', reports: 'Relatórios', network_view: 'Visão conjunta das unidades',
};

// Only features listed here are currently available in the product.
export const AVAILABLE_FEATURES = new Set<PlanFeature>(['catalog', 'buffet']);
export const PLAN_CODES = Object.keys(PLAN_CATALOG) as PlanCode[];
export const planCodeFrom = (value: unknown): PlanCode | null => typeof value === 'string' && PLAN_CODES.includes(value as PlanCode) ? value as PlanCode : null;
