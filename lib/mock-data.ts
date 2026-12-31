import type { Plan } from '@/types/plan';

export const SAMPLE_PLANS: Plan[] = [
  {
    id: 'plan_sample_001',
    userId: 'user_demo_001',
    name: 'Kolar Solar Farm',
    status: 'complete',
    createdAt: new Date('2025-12-15'),
    updatedAt: new Date('2025-12-20'),
    area: {
      coordinates: [
        { lat: 13.1355, lng: 78.1285 },
        { lat: 13.1375, lng: 78.1285 },
        { lat: 13.1375, lng: 78.1305 },
        { lat: 13.1355, lng: 78.1305 },
      ],
      center: { lat: 13.1365, lng: 78.1295 },
      areaAcres: 11.9,
      address: 'Kolar District, Karnataka 563101, India',
    },
    constraints: {
      budget: {
        min: 150000,
        max: 450000,
        financing: 'loan',
        paybackPriority: 60,
      },
      energy: {
        primaryGoal: 'offset',
        targetProduction: 5500,
        gridConnection: 'connected',
      },
      land: {
        exclusionZones: [],
        existingStructures: ['barn', 'home', 'well'],
        currentUse: ['grazing', 'unused'],
      },
      technical: {
        technologies: ['solar', 'storage'],
        aestheticConcern: 30,
        maintenanceCapacity: 'mixed',
      },
      timeline: 'this-year',
    },
    analysis: {
      systemSizeKw: 45,
      annualProductionKwh: 67500,
      co2OffsetTons: 48.6,
      equipmentPlacements: [],
    },
    financials: {
      totalCost: 2790000,
      netCostAfterIncentives: 2040000,
      annualSavings: 513000,
      paybackYears: 4.0,
      roi25Year: 528.7,
      incentives: [
        {
          name: 'PM-Surya Ghar / MNRE Subsidy',
          amount: 697500,
          description: 'Estimated 25% central/state renewable capital subsidy',
        },
        {
          name: 'Storage Incentive',
          amount: 52500,
          description: 'Estimated battery storage rebate / depreciation benefit',
        },
      ],
    },
  },
  {
    id: 'plan_sample_002',
    userId: 'user_demo_001',
    name: 'Nashik Agri-Hybrid Estate',
    status: 'complete',
    createdAt: new Date('2026-01-05'),
    updatedAt: new Date('2026-01-10'),
    area: {
      coordinates: [
        { lat: 19.995, lng: 73.788 },
        { lat: 19.998, lng: 73.788 },
        { lat: 19.998, lng: 73.791 },
        { lat: 19.995, lng: 73.791 },
      ],
      center: { lat: 19.9965, lng: 73.7895 },
      areaAcres: 25.8,
      address: 'Niphad Taluka, Nashik, Maharashtra 422303, India',
    },
    constraints: {
      budget: {
        min: 200000,
        max: 500000,
        financing: 'cash',
        paybackPriority: 40,
      },
      energy: {
        primaryGoal: 'independence',
        gridConnection: 'hybrid',
      },
      land: {
        exclusionZones: [],
        existingStructures: ['home', 'barn', 'pond'],
        currentUse: ['active-farming'],
      },
      technical: {
        technologies: ['solar', 'wind', 'storage'],
        aestheticConcern: 20,
        maintenanceCapacity: 'diy',
      },
      timeline: 'asap',
    },
    analysis: {
      systemSizeKw: 85,
      annualProductionKwh: 132600,
      co2OffsetTons: 95.5,
      equipmentPlacements: [],
    },
    financials: {
      totalCost: 5980000,
      netCostAfterIncentives: 4390000,
      annualSavings: 1007760,
      paybackYears: 4.4,
      roi25Year: 473.9,
      incentives: [
        {
          name: 'PM-Surya Ghar / MNRE Subsidy',
          amount: 1495000,
          description: 'Estimated 25% central/state renewable capital subsidy',
        },
        {
          name: 'Storage Incentive',
          amount: 95000,
          description: 'Estimated battery storage rebate / depreciation benefit',
        },
      ],
    },
  },
  {
    id: 'plan_sample_003',
    userId: 'user_demo_001',
    name: 'Mysuru Green Acres',
    status: 'draft',
    createdAt: new Date('2026-01-20'),
    updatedAt: new Date('2026-01-20'),
    area: {
      coordinates: [
        { lat: 12.295, lng: 76.638 },
        { lat: 12.2965, lng: 76.638 },
        { lat: 12.2965, lng: 76.6395 },
        { lat: 12.295, lng: 76.6395 },
      ],
      center: { lat: 12.29575, lng: 76.63875 },
      areaAcres: 6.7,
      address: 'Hunsur Road, Mysuru, Karnataka 570017, India',
    },
  },
];

export function getSamplePlans(): Plan[] {
  return SAMPLE_PLANS.map((plan) => ({
    ...plan,
    createdAt: new Date(plan.createdAt),
    updatedAt: new Date(plan.updatedAt),
  }));
}
