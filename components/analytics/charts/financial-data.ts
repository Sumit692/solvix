import type { Plan } from '@/types/plan';

export interface CostBreakdownData {
  name: string;
  value: number;
  color: string;
}

export interface CashFlowData {
  year: number;
  cumulative: number;
  annual: number;
  breakeven: boolean;
}

export interface IncentiveData {
  name: string;
  amount: number;
  description: string;
  type: 'federal' | 'state' | 'utility' | 'other';
}

export interface EquipmentLineItem {
  id: string;
  category: 'solar' | 'wind' | 'storage' | 'bos' | 'installation';
  name: string;
  model: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

const COST_COLORS = {
  equipment: '#3b82f6',
  installation: '#22c55e',
  permits: '#f59e0b',
  electrical: '#8b5cf6',
  contingency: '#6b7280',
};

export function generateCostBreakdownData(plan: Plan | null): CostBreakdownData[] {
  const totalCost = plan?.financials?.totalCost ?? 0;

  return [
    { name: 'Equipment', value: Math.round(totalCost * 0.55), color: COST_COLORS.equipment },
    { name: 'Installation', value: Math.round(totalCost * 0.25), color: COST_COLORS.installation },
    { name: 'Electrical', value: Math.round(totalCost * 0.1), color: COST_COLORS.electrical },
    { name: 'Permits & Fees', value: Math.round(totalCost * 0.05), color: COST_COLORS.permits },
    { name: 'Contingency', value: Math.round(totalCost * 0.05), color: COST_COLORS.contingency },
  ];
}

export function generateCashFlowData(plan: Plan | null): CashFlowData[] {
  const netCost = plan?.financials?.netCostAfterIncentives ?? 0;
  const annualSavings = plan?.financials?.annualSavings ?? 0;

  const data: CashFlowData[] = [];

  for (let year = 0; year <= 25; year++) {
    const degradation = 1 - year * 0.005;
    const adjustedSavings = year === 0 ? 0 : annualSavings * degradation;
    const previousCumulative = year === 0 ? -netCost : data[year - 1].cumulative;
    const cumulative = previousCumulative + adjustedSavings;

    data.push({
      year,
      cumulative: Math.round(cumulative),
      annual: Math.round(adjustedSavings),
      breakeven: year > 0 && data[year - 1].cumulative < 0 && cumulative >= 0,
    });
  }

  return data;
}

export function generateIncentivesData(plan: Plan | null): IncentiveData[] {
  const existing = plan?.financials?.incentives ?? [];
  if (existing.length > 0) {
    return existing.map((inc) => {
      const lower = inc.name.toLowerCase();
      const type: IncentiveData['type'] =
        lower.includes('state')
          ? 'state'
          : lower.includes('utility') || lower.includes('rebate')
            ? 'utility'
            : lower.includes('central') ||
                lower.includes('mnre') ||
                lower.includes('surya') ||
                lower.includes('federal') ||
                lower.includes('itc')
              ? 'federal'
              : 'other';

      return {
        name: inc.name,
        amount: Math.round(inc.amount),
        description: inc.description,
        type,
      };
    });
  }

  const totalCost = plan?.financials?.totalCost ?? 0;
  if (totalCost <= 0) return [];

  const diff = Math.max(totalCost - (plan?.financials?.netCostAfterIncentives ?? totalCost), 0);
  if (diff <= 0) return [];

  return [
    {
      name: 'Estimated Capital Subsidy',
      amount: Math.round(diff),
      description: 'PM-Surya Ghar / renewable energy incentive estimate',
      type: 'federal',
    },
  ];
}

export function generateEquipmentData(plan: Plan | null): EquipmentLineItem[] {
  const systemSize = Math.max(plan?.analysis?.systemSizeKw ?? 0, 0);
  const technologies = plan?.constraints?.technical?.technologies ?? ['solar'];
  const totalCost = Math.max(plan?.financials?.totalCost ?? 0, 0);

  if (totalCost <= 0 || systemSize <= 0) return [];

  const hasWind = technologies.includes('wind');
  const hasStorage = technologies.includes('storage');

  // Allocate shares summing to 100% of totalCost (consistent INR pricing)
  const installationShare = 0.18;
  const bosShare = 0.09;
  const permitsShare = 0.03;
  const windShare = hasWind ? 0.14 : 0;
  const storageShare = hasStorage ? 0.18 : 0;
  const solarShare = 1 - installationShare - bosShare - permitsShare - windShare - storageShare;

  const items: EquipmentLineItem[] = [];

  if (solarShare > 0) {
    const panelCount = Math.max(1, Math.ceil(systemSize / 0.44));
    const panelBudget = Math.round(totalCost * solarShare * 0.62);
    const inverterCount = Math.max(1, Math.ceil(systemSize / 12));
    const inverterBudget = Math.round(totalCost * solarShare * 0.2);
    const rackingBudget = Math.round(totalCost * solarShare * 0.18);

    items.push({
      id: 'solar-panels',
      category: 'solar',
      name: 'Solar Panels (440W Mono PERC)',
      model: 'High-efficiency Bifacial',
      quantity: panelCount,
      unitPrice: Math.round(panelBudget / panelCount),
      totalPrice: panelBudget,
    });
    items.push({
      id: 'inverters',
      category: 'solar',
      name: 'String Inverters',
      model: 'Grid-tied MPPT Inverter',
      quantity: inverterCount,
      unitPrice: Math.round(inverterBudget / inverterCount),
      totalPrice: inverterBudget,
    });
    items.push({
      id: 'racking',
      category: 'solar',
      name: 'Mounting & Structure',
      model: 'Hot-dip Galvanized Ground Mount',
      quantity: 1,
      unitPrice: rackingBudget,
      totalPrice: rackingBudget,
    });
  }

  if (hasWind) {
    const turbineCount = Math.max(1, Math.floor(systemSize / 30));
    const windBudget = Math.round(totalCost * windShare);
    items.push({
      id: 'wind-turbine',
      category: 'wind',
      name: 'Small Wind Turbine & Tower',
      model: 'Hybrid Micro-Wind System',
      quantity: turbineCount,
      unitPrice: Math.round(windBudget / turbineCount),
      totalPrice: windBudget,
    });
  }

  if (hasStorage) {
    const batteryCount = Math.max(1, Math.ceil(systemSize / 15));
    const storageBudget = Math.round(totalCost * storageShare);
    items.push({
      id: 'battery',
      category: 'storage',
      name: 'LFP Battery Storage Bank',
      model: 'Modular Energy Storage',
      quantity: batteryCount,
      unitPrice: Math.round(storageBudget / batteryCount),
      totalPrice: storageBudget,
    });
  }

  const bosBudget = Math.round(totalCost * bosShare);
  items.push({
    id: 'electrical-bos',
    category: 'bos',
    name: 'Electrical BOS & Metering',
    model: 'DC/AC cabling, protection, net meter',
    quantity: 1,
    unitPrice: bosBudget,
    totalPrice: bosBudget,
  });

  const installBudget = Math.round(totalCost * installationShare);
  items.push({
    id: 'installation-labor',
    category: 'installation',
    name: 'Installation & Commissioning',
    model: 'Certified EPC team',
    quantity: 1,
    unitPrice: installBudget,
    totalPrice: installBudget,
  });

  const permitsBudget = Math.round(totalCost * permitsShare);
  items.push({
    id: 'permits',
    category: 'installation',
    name: 'Permits & Grid Approvals',
    model: 'DISCOM net-metering & inspections',
    quantity: 1,
    unitPrice: permitsBudget,
    totalPrice: permitsBudget,
  });

  return items;
}
