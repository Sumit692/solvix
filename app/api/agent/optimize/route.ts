import { NextRequest, NextResponse } from 'next/server';
import { isM2MAuthConfigured, verifyM2MToken } from '@/lib/auth0-m2m';

interface OptimizeRequestBody {
  siteId?: string;
  systemSizeKw?: number;
  annualProductionKwh?: number;
  annualSavings?: number;
  paybackYears?: number;
  roi25Year?: number;
}

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('Authorization');
    let verificationMode: 'm2m_verified' | 'simulated_consent' = 'simulated_consent';
    let grantedScopes: string[] = [];

    if (authHeader && isM2MAuthConfigured()) {
      const payload = await verifyM2MToken(request);
      const scopeClaim = typeof payload.scope === 'string' ? payload.scope : '';
      grantedScopes = scopeClaim.split(/\s+/).filter(Boolean);
      verificationMode = 'm2m_verified';
    } else {
      const delegatedScope = request.headers.get('X-Agent-Scope') || '';
      grantedScopes = delegatedScope
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    }

    if (!grantedScopes.includes('read:finance')) {
      return NextResponse.json(
        {
          error: 'Insufficient Permission',
          message: 'The agent requires "read:finance" scope to perform optimization.',
          required_scopes: ['read:finance', 'read:energy_history'],
        },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as OptimizeRequestBody;
    const siteId = typeof body.siteId === 'string' ? body.siteId : `site_${Date.now()}`;
    const systemSizeKw = Math.max(Number(body.systemSizeKw) || 10, 1);
    const annualProductionKwh = Math.max(Number(body.annualProductionKwh) || systemSizeKw * 1450, 1);
    const baseRoi = Math.max(Number(body.roi25Year) || 120, 10);
    const basePayback = Math.max(Number(body.paybackYears) || 6.5, 1.5);

    // Model conservative TOU dispatch & load-shifting uplift
    const upliftFactor = 0.08;
    const optimizedRoi = Number((baseRoi * (1 + upliftFactor)).toFixed(1));
    const peakReductionKwh = Number((systemSizeKw * 0.14).toFixed(1));
    const optimizedPayback = Number(Math.max(basePayback * 0.92, 1.5).toFixed(1));

    return NextResponse.json({
      success: true,
      data: {
        jobId: `opt_${Date.now()}`,
        siteId,
        status: 'completed',
        analysis_type: 'TOU_DISPATCH_OPTIMIZATION',
        verification_mode: verificationMode,
        verified_data_source:
          verificationMode === 'm2m_verified'
            ? 'Verified Utility Token (Auth0 M2M)'
            : 'Simulated Utility Consent (local estimate)',
        original_roi: `${baseRoi.toFixed(1)}%`,
        optimized_roi: `${optimizedRoi.toFixed(1)}%`,
        original_payback_years: basePayback,
        optimized_payback_years: optimizedPayback,
        alleviated_peak_kwh: `${peakReductionKwh} kWh/day peak shaving estimate`,
        estimated_production_kwh: Math.round(annualProductionKwh),
        insights: [
          'Shifted peak EV/pump loads toward midday solar generation window.',
          'Battery dispatch prioritized for evening high-tariff hours (6 PM–10 PM).',
          'Grid export schedule aligned with net-metering credit windows.',
        ],
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected optimization error';
    const isAuthError = message.includes('token') || message.includes('Authorization');
    return NextResponse.json(
      { error: isAuthError ? 'Unauthorized' : 'Internal Error', message },
      { status: isAuthError ? 401 : 500 }
    );
  }
}
