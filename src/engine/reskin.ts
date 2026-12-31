import {
  CarryOverFlagMeta,
  CompanyPack,
  CompanyPackId,
  Evidence,
  FocusAreaDefinition,
  Identity,
  Mission,
  Policy,
  PolicyDecisionArea,
  Request,
  ScopeExplanation,
} from '../data/types';

export interface ReplacementRule {
  pattern: RegExp;
  replacement: string;
}

export interface CompanyReskinOptions {
  leadHelperFullName?: string;
  leadHelperFirstName?: string;
  leadHelperRole?: string;
}

function getCarryOverPercent(company: CompanyPack): number {
  return Math.round((company.carryOverMultiplier - 1) * 100);
}

/**
 * Ordered, deterministic replacement rules per company pack.
 * Severn Valley Logistics is the canonical base copy (identity transform).
 * Taff Vale Housing, North Quay Payments, and Cambrian Water share this framework.
 */
function buildRulesForCompany(
  company: CompanyPack,
  options: CompanyReskinOptions = {}
): ReplacementRule[] {
  if (company.id === 'severn-valley-logistics') {
    return [];
  }

  const carryPct = `${getCarryOverPercent(company)}%`;
  const primary = company.team[0];
  const helperFull = options.leadHelperFullName || primary?.name || 'Security Analyst';
  const helperFirst = options.leadHelperFirstName || helperFull.split(' ')[0];
  const helperRole = options.leadHelperRole || primary?.role || 'Security Analyst';

  const domain = company.reskin.domain || 'company.example';
  const hq = company.reskin.hq || 'Main HQ';
  const shortCode = company.reskin.companyShort || 'ORG';

  const sharedTeamAndBrandRules: ReplacementRule[] = [
    // Exact company name variants
    { pattern: /Severn Valley Logistics Ltd/g, replacement: company.name },
    { pattern: /Severn Valley Logistics'/g, replacement: `${company.name}'s` },
    { pattern: /Severn Valley Logistics/g, replacement: company.name },
    { pattern: /Severn Valley/g, replacement: company.reskin.opsTag || company.name },
    { pattern: /svl\.example/gi, replacement: domain },
    { pattern: /\bSVL-/g, replacement: `${shortCode}-` },
    { pattern: /\bSVL\b/g, replacement: shortCode },

    // Team helper name & role
    { pattern: /\bSam Patel's\b/g, replacement: `${helperFull}'s` },
    { pattern: /\bSam Patel\b/g, replacement: helperFull },
    { pattern: /\bSam's\b/g, replacement: `${helperFirst}'s` },
    { pattern: /\bSam\b/g, replacement: helperFirst },
    { pattern: /IT Support \(Helpdesk Cover\)/g, replacement: helperRole },
    { pattern: /^IT Support$/g, replacement: helperRole },

    // Carry-over risk multiplier copy
    { pattern: /Risk costs rise by 25%\./g, replacement: `Risk costs rise by ${carryPct}.` },
    { pattern: /cost 25% more risk/g, replacement: `cost ${carryPct} more risk` },
    { pattern: /25% riskier/g, replacement: `${carryPct} riskier` },
  ];

  const sectorRulesByCompany: Record<Exclude<CompanyPackId, 'severn-valley-logistics'>, ReplacementRule[]> = {
    'taff-vale-housing': [
      // Regional city lists & specific multi-word locations FIRST (prevents duplicate Cardiff)
      { pattern: /Bristol, Cardiff, Gloucester, Exeter/g, replacement: 'Cardiff, Pontypridd, Merthyr, Bridgend' },
      { pattern: /Bristol and Cardiff depots/g, replacement: 'Cardiff and Pontypridd estate offices' },
      { pattern: /Bristol & Cardiff depots/g, replacement: 'Cardiff & Pontypridd estate offices' },
      { pattern: /Bristol & Cardiff Depots/g, replacement: 'Cardiff & Pontypridd Estate Offices' },
      { pattern: /Bristol\/Cardiff depot/g, replacement: 'Cardiff/Pontypridd estate' },
      { pattern: /Cardiff Depot/g, replacement: 'Pontypridd Estate Office' },
      { pattern: /Cardiff depot/g, replacement: 'Pontypridd estate office' },
      { pattern: /Cardiff Wi-Fi/g, replacement: 'Pontypridd estate Wi-Fi' },
      { pattern: /Bristol Depot/g, replacement: 'Cardiff Estate Office' },
      { pattern: /Bristol HQ/g, replacement: hq },
      { pattern: /Bristol office/g, replacement: 'Cardiff office' },
      { pattern: /Bristol warehouse/g, replacement: 'Cardiff repairs store' },
      { pattern: /Bristol Dispatch/g, replacement: 'Cardiff Repairs Desk' },
      { pattern: /Bristol Finance/g, replacement: 'Cardiff Finance' },
      { pattern: /Bristol IT desk/g, replacement: 'Cardiff IT desk' },
      { pattern: /Bristol billing/g, replacement: 'Cardiff rent billing' },
      { pattern: /\bBristol\b/g, replacement: 'Cardiff' },
      { pattern: /\bGloucester\b/g, replacement: 'Merthyr' },
      { pattern: /\bExeter\b/g, replacement: 'Bridgend' },
      { pattern: /M4 & M5 delivery corridors/g, replacement: 'South Wales Valleys estate routes' },

      // Suppliers & external domains
      { pattern: /Midland Freight Supply/g, replacement: 'Valleys Heating & Repairs Ltd' },
      { pattern: /midland-freight-supply\.example/gi, replacement: 'valleys-heating-repairs.example' },
      { pattern: /Haulage Express/g, replacement: 'Cymru Roofing & Maintenance' },
      { pattern: /haulage-expres-uk\.example/gi, replacement: 'cymru-roofing-uk.example' },

      // Logistics & freight vocabulary -> Housing association & repairs vocabulary
      { pattern: /Warehouse Stock Bot/g, replacement: 'Repairs Stock Bot' },
      { pattern: /Warehouse Stock/g, replacement: 'Repairs Stock' },
      { pattern: /Warehouse Ops/g, replacement: 'Repairs & Estates' },
      { pattern: /Shared Warehouse Tablets/g, replacement: 'Shared Estate Repairs Tablets' },
      { pattern: /\bWarehouse\b/g, replacement: 'Repairs Store' },
      { pattern: /\bwarehouse\b/g, replacement: 'repairs store' },

      { pattern: /Dispatch Rota Bot/g, replacement: 'Repairs Rota Bot' },
      { pattern: /Dispatch Coordinator/g, replacement: 'Repairs Coordinator' },
      { pattern: /Dispatch staff/g, replacement: 'Repairs Desk staff' },
      { pattern: /Finance to Dispatch/g, replacement: 'Finance to Repairs Desk' },
      { pattern: /freight dispatches/g, replacement: 'housing repairs' },
      { pattern: /dispatch servers/g, replacement: 'housing repairs servers' },
      { pattern: /dispatch systems/g, replacement: 'housing repairs systems' },
      { pattern: /dispatch calls/g, replacement: 'repairs desk calls' },
      { pattern: /dispatch queue/g, replacement: 'repairs queue' },
      { pattern: /dispatch tools/g, replacement: 'housing repairs tools' },
      { pattern: /dispatch week/g, replacement: 'repairs week' },
      { pattern: /afternoon dispatches/g, replacement: 'afternoon repairs triage' },
      { pattern: /afternoon dispatch/g, replacement: 'afternoon repairs triage' },
      { pattern: /\bDispatch\b/g, replacement: 'Repairs Desk' },
      { pattern: /\bdispatch\b/g, replacement: 'repairs' },

      { pattern: /Delivery Drivers/g, replacement: 'Field Repairs Engineers' },
      { pattern: /Delivery Driver/g, replacement: 'Field Repairs Engineer' },
      { pattern: /delivery drivers/g, replacement: 'field repairs engineers' },
      { pattern: /delivery driver/g, replacement: 'field repairs engineer' },
      { pattern: /Drivers Without Work Phones/g, replacement: 'Field Staff Without Work Phones' },
      { pattern: /\bDriver\b/g, replacement: 'Field Engineer' },
      { pattern: /\bDrivers\b/g, replacement: 'Field Engineers' },
      { pattern: /\bdriver's\b/g, replacement: 'field engineer\'s' },
      { pattern: /\bdrivers\b/g, replacement: 'field engineers' },
      { pattern: /\bdriver\b/g, replacement: 'field engineer' },

      { pattern: /Depot Team Lead/g, replacement: 'Estate Team Lead' },
      { pattern: /Depot Manager/g, replacement: 'Estate Manager' },
      { pattern: /Depot to Sales/g, replacement: 'Estates to Lettings' },
      { pattern: /regional depots/g, replacement: 'regional estate offices' },
      { pattern: /all four depots/g, replacement: 'all four estate offices' },
      { pattern: /four depots/g, replacement: 'four estate offices' },
      { pattern: /4 depots/g, replacement: '4 estate offices' },
      { pattern: /depot finance bots/g, replacement: 'estate finance bots' },
      { pattern: /\bDepots\b/g, replacement: 'Estate Offices' },
      { pattern: /\bDepot\b/g, replacement: 'Estate Office' },
      { pattern: /\bdepots\b/g, replacement: 'estate offices' },
      { pattern: /\bdepot\b/g, replacement: 'estate office' },

      { pattern: /freight-billing/g, replacement: 'rent-billing' },
      { pattern: /freight billing/g, replacement: 'rent and repairs billing' },
      { pattern: /freight payments/g, replacement: 'repairs contractor payments' },
      { pattern: /freight delivery/g, replacement: 'scheduled heating repair' },
      { pattern: /freight deliveries/g, replacement: 'scheduled home repairs' },
      { pattern: /freight invoices/g, replacement: 'housing contractor invoices' },
      { pattern: /freight and customer database/g, replacement: 'housing and tenant database' },
      { pattern: /Freight/g, replacement: 'Housing Repairs' },
      { pattern: /\bfreight\b/g, replacement: 'housing repairs' },

      { pattern: /pallet wrap or labels/g, replacement: 'boiler parts or safety tags' },
      { pattern: /pallet order/g, replacement: 'repairs parts order' },
      { pattern: /\bpallets\b/g, replacement: 'repairs parts' },
      { pattern: /\bpallet\b/g, replacement: 'parts' },

      { pattern: /parcel loading/g, replacement: 'repairs van loading' },
      { pattern: /parcel scanning/g, replacement: 'repairs job logging' },
      { pattern: /parcel scans/g, replacement: 'repairs job updates' },
      { pattern: /parcel labels/g, replacement: 'repairs job sheets' },
      { pattern: /\bparcels\b/g, replacement: 'repairs jobs' },
      { pattern: /\bparcel\b/g, replacement: 'repair job' },

      { pattern: /delivery manifests/g, replacement: 'repairs job sheets' },
      { pattern: /delivery lists/g, replacement: 'repairs job lists' },
      { pattern: /delivery list/g, replacement: 'repairs job list' },
      { pattern: /delivery check/g, replacement: 'repairs check' },
      { pattern: /delivery delays/g, replacement: 'repairs delays' },
      { pattern: /everyday deliveries/g, replacement: 'everyday tenant services' },
      { pattern: /morning deliveries/g, replacement: 'morning tenant visits' },
      { pattern: /real deliveries/g, replacement: 'scheduled repairs' },
      { pattern: /\bdeliveries\b/g, replacement: 'repairs visits' },
      { pattern: /\bdelivery\b/g, replacement: 'repairs' },

      { pattern: /Commercial Sales/g, replacement: 'Tenant Lettings' },
      { pattern: /\bSales\b/g, replacement: 'Lettings' },
      { pattern: /cyber insurer/g, replacement: 'UK GDPR auditor' },
      { pattern: /company's insurer/g, replacement: 'board and UK GDPR auditors' },
      { pattern: /\binsurer\b/g, replacement: 'auditor' },

      // Staff counts (120 -> 600, 135 -> 640, 112/120 -> 552/600, final 8 -> final 48)
      { pattern: /\b112 of 120\b/g, replacement: '552 of 600' },
      { pattern: /\b112\/120\b/g, replacement: '552/600' },
      { pattern: /\b112 enrolled\b/g, replacement: '552 enrolled' },
      { pattern: /for the 112\b/g, replacement: 'for the 552' },
      { pattern: /final 8\b/g, replacement: 'final 48' },
      { pattern: /remaining 8\b/g, replacement: 'remaining 48' },
      { pattern: /\b8 remaining\b/g, replacement: '48 remaining' },
      { pattern: /\b8 staff still\b/g, replacement: '48 staff still' },
      { pattern: /\b8 have not\b/g, replacement: '48 have not' },
      { pattern: /\blast 8\b/g, replacement: 'last 48' },
      { pattern: /\bEight unprotected\b/g, replacement: 'Forty-eight unprotected' },
      { pattern: /\bEight staff\b/g, replacement: 'Forty-eight staff' },
      { pattern: /\b120 staff\b/g, replacement: '600 staff' },
      { pattern: /\b120 accounts\b/g, replacement: '600 accounts' },
      { pattern: /all 120\b/g, replacement: 'all 600' },
      { pattern: /All 120\b/g, replacement: 'All 600' },
      { pattern: /all 135\b/g, replacement: 'all 640' },
      { pattern: /All 135\b/g, replacement: 'All 640' },
      { pattern: /\b135 staff\b/g, replacement: '640 staff' },
      { pattern: /\b135 accounts\b/g, replacement: '640 accounts' },
    ],

    // Starter profiles ready for Checkpoints 3 and 4
    'north-quay-payments': [
      { pattern: /Bristol, Cardiff, Gloucester, Exeter/g, replacement: 'Leeds, Manchester, London, Edinburgh' },
      { pattern: /Bristol HQ/g, replacement: hq },
      { pattern: /Bristol/g, replacement: 'Leeds' },
      { pattern: /Midland Freight Supply/g, replacement: 'Pennine Clearing Partners' },
      { pattern: /midland-freight-supply\.example/gi, replacement: 'pennine-clearing.example' },
      { pattern: /\b120 staff\b/g, replacement: '1,500 staff' },
      { pattern: /\b120 accounts\b/g, replacement: '1,500 accounts' },
    ],

    'cambrian-water': [
      { pattern: /Bristol, Cardiff, Gloucester, Exeter/g, replacement: 'Swansea, Cardiff, Aberystwyth, Wrexham' },
      { pattern: /Bristol HQ/g, replacement: hq },
      { pattern: /Bristol/g, replacement: 'Swansea' },
      { pattern: /Midland Freight Supply/g, replacement: 'Cymru Pump & Telemetry Ltd' },
      { pattern: /midland-freight-supply\.example/gi, replacement: 'cymru-pump-telemetry.example' },
      { pattern: /\b120 staff\b/g, replacement: '2,500 staff' },
      { pattern: /\b120 accounts\b/g, replacement: '2,500 accounts' },
    ],
  };

  return [
    ...sharedTeamAndBrandRules,
    ...(sectorRulesByCompany[company.id] || []),
  ];
}

const RULES_CACHE = new Map<string, ReplacementRule[]>();

function getRulesForCompany(
  company: CompanyPack,
  options: CompanyReskinOptions = {}
): ReplacementRule[] {
  if (company.id === 'severn-valley-logistics') {
    return [];
  }
  const cacheKey = `${company.id}|${options.leadHelperFullName || ''}|${options.leadHelperFirstName || ''}|${options.leadHelperRole || ''}`;
  const cached = RULES_CACHE.get(cacheKey);
  if (cached) return cached;
  const built = buildRulesForCompany(company, options);
  RULES_CACHE.set(cacheKey, built);
  return built;
}

export function reskinText(
  text: string,
  company: CompanyPack,
  options?: CompanyReskinOptions
): string {
  if (!text || company.id === 'severn-valley-logistics') {
    return text;
  }
  const rules = getRulesForCompany(company, options);
  let result = text;
  for (const rule of rules) {
    result = result.replace(rule.pattern, rule.replacement);
  }
  return result;
}

function getHelperOptionsForMission(
  missionId: number,
  company: CompanyPack
): CompanyReskinOptions | undefined {
  if (company.id === 'severn-valley-logistics') return undefined;
  // For multi-member teams, helpdesk-focused missions (Mission 3 / id 4) use the 2nd team member (e.g. Nadia Khan)
  if (missionId === 4 && company.team.length >= 2) {
    const helpdesk = company.team[1];
    return {
      leadHelperFullName: helpdesk.name,
      leadHelperFirstName: helpdesk.name.split(' ')[0],
      leadHelperRole: `${helpdesk.role} (${helpdesk.department})`,
    };
  }
  const primary = company.team[0];
  if (primary) {
    return {
      leadHelperFullName: primary.name,
      leadHelperFirstName: primary.name.split(' ')[0],
      leadHelperRole: primary.role,
    };
  }
  return undefined;
}

const MISSION_CACHE = new Map<string, Mission>();
const REQUEST_CACHE = new Map<string, Request>();
const EVIDENCE_CACHE = new Map<string, Evidence>();

export function reskinMission(mission: Mission, company: CompanyPack): Mission {
  if (company.id === 'severn-valley-logistics') return mission;
  const key = `${company.id}:${mission.id}`;
  const cached = MISSION_CACHE.get(key);
  if (cached) return cached;
  const opts = getHelperOptionsForMission(mission.id, company);
  const reskinned: Mission = {
    ...mission,
    title: reskinText(mission.title, company, opts),
    shortTitle: reskinText(mission.shortTitle, company, opts),
    compactTitle: reskinText(mission.compactTitle, company, opts),
    threatLabel: reskinText(mission.threatLabel, company, opts),
    stakes: reskinText(mission.stakes, company, opts),
    boardExpects: reskinText(mission.boardExpects, company, opts),
    briefing: reskinText(mission.briefing, company, opts),
    closing: reskinText(mission.closing, company, opts),
  };
  MISSION_CACHE.set(key, reskinned);
  return reskinned;
}

export function reskinRequest(request: Request, company: CompanyPack): Request {
  if (company.id === 'severn-valley-logistics') return request;
  const key = `${company.id}:${request.id}`;
  const cached = REQUEST_CACHE.get(key);
  if (cached) return cached;
  const opts = getHelperOptionsForMission(request.missionId, company);
  const t = (s: string) => reskinText(s, company, opts);

  const reskinned: Request = {
    ...request,
    scenarioLabel: t(request.scenarioLabel),
    summary: t(request.summary),
    plainSummary: {
      who: t(request.plainSummary.who),
      wants: t(request.plainSummary.wants),
      risk: t(request.plainSummary.risk),
    },
    stakes: t(request.stakes),
    reason: t(request.reason),
    sentry: {
      ...request.sentry,
      text: t(request.sentry.text),
    },
    options: request.options.map((opt) => ({
      ...opt,
      label: opt.label ? t(opt.label) : undefined,
      leadFraming: opt.leadFraming ? t(opt.leadFraming) : undefined,
      outcome: t(opt.outcome),
      reasonOptions: opt.reasonOptions.map(t),
    })),
    explanation: t(request.explanation),
    escalation: {
      ...request.escalation,
      raisedBy: t(request.escalation.raisedBy),
      raisedByRole: t(request.escalation.raisedByRole),
      teamProposal: t(request.escalation.teamProposal),
      affectedIdentities:
        request.escalation.affectedIdentities === 120
          ? company.staff
          : request.escalation.affectedIdentities === 135
            ? company.staff + 40
            : request.escalation.affectedIdentities,
      affectedLabel: t(request.escalation.affectedLabel),
      carryOverNote: request.escalation.carryOverNote
        ? t(request.escalation.carryOverNote)
        : undefined,
      signInTelemetry: request.escalation.signInTelemetry
        ? {
            sourceIp: t(request.escalation.signInTelemetry.sourceIp),
            location: t(request.escalation.signInTelemetry.location),
            mfaStatus: t(request.escalation.signInTelemetry.mfaStatus),
            riskSignal: t(request.escalation.signInTelemetry.riskSignal),
          }
        : undefined,
    },
  };
  REQUEST_CACHE.set(key, reskinned);
  return reskinned;
}

export function reskinEvidence(
  evidence: Evidence,
  company: CompanyPack,
  missionId?: number
): Evidence {
  if (company.id === 'severn-valley-logistics') return evidence;
  const key = `${company.id}:${evidence.id}:${missionId ?? ''}`;
  const cached = EVIDENCE_CACHE.get(key);
  if (cached) return cached;
  const opts = missionId !== undefined ? getHelperOptionsForMission(missionId, company) : undefined;
  const t = (s: string) => reskinText(s, company, opts);

  let reskinned: Evidence;
  if (evidence.kind === 'form') {
    reskinned = {
      ...evidence,
      title: t(evidence.title),
      content: {
        owner: t(evidence.content.owner),
        purpose: t(evidence.content.purpose),
        deployment: t(evidence.content.deployment),
        notes: evidence.content.notes ? t(evidence.content.notes) : undefined,
      },
    };
  } else if (evidence.kind === 'ticket') {
    reskinned = {
      ...evidence,
      title: t(evidence.title),
      content: {
        from: t(evidence.content.from),
        subject: t(evidence.content.subject),
        body: t(evidence.content.body),
        hiddenInstruction: evidence.content.hiddenInstruction
          ? t(evidence.content.hiddenInstruction)
          : undefined,
      },
    };
  } else if (evidence.kind === 'call') {
    reskinned = {
      ...evidence,
      title: t(evidence.title),
      content: {
        caller: t(evidence.content.caller),
        channel: t(evidence.content.channel),
        transcript: t(evidence.content.transcript),
        calendarNote: t(evidence.content.calendarNote),
        accountStatus: t(evidence.content.accountStatus),
      },
    };
  } else {
    reskinned = {
      ...evidence,
      title: t(evidence.title),
      content: {
        ...evidence.content,
        subject: t(evidence.content.subject),
        actingFor: t(evidence.content.actingFor),
        audience: t(evidence.content.audience),
      },
    };
  }
  EVIDENCE_CACHE.set(key, reskinned);
  return reskinned;
}

export function reskinIdentity(identity: Identity, company: CompanyPack): Identity {
  if (company.id === 'severn-valley-logistics') return identity;
  return {
    ...identity,
    name: reskinText(identity.name, company),
  };
}

export function reskinPolicy(policy: Policy, company: CompanyPack): Policy {
  if (company.id === 'severn-valley-logistics') return policy;
  return {
    ...policy,
    plain: reskinText(policy.plain, company),
  };
}

export function reskinScopeExplanation(
  scope: ScopeExplanation,
  company: CompanyPack
): ScopeExplanation {
  if (company.id === 'severn-valley-logistics') return scope;
  return {
    ...scope,
    explanation: reskinText(scope.explanation, company),
    riskReason: reskinText(scope.riskReason, company),
  };
}

export function reskinPolicyArea(
  area: PolicyDecisionArea,
  company: CompanyPack
): PolicyDecisionArea {
  if (company.id === 'severn-valley-logistics') return area;
  const opts = getHelperOptionsForMission(area.targetMissionId, company);
  const t = (s: string) => reskinText(s, company, opts);

  const scaledIdentities =
    area.affectedIdentities === 120
      ? company.staff
      : area.affectedIdentities === 135
        ? company.staff + 40
        : area.affectedIdentities;

  return {
    ...area,
    title: t(area.title),
    summary: t(area.summary),
    affectedIdentities: scaledIdentities,
    affectedLabel: t(area.affectedLabel),
    options: area.options.map((opt) => ({
      ...opt,
      title: t(opt.title),
      ruleText: t(opt.ruleText),
      routineSummary: t(opt.routineSummary),
      escalationEffectNote: t(opt.escalationEffectNote),
    })),
  };
}

export function reskinFocusArea(
  focus: FocusAreaDefinition,
  company: CompanyPack,
  assignedMemberName?: string
): FocusAreaDefinition {
  if (company.id === 'severn-valley-logistics') return focus;
  const firstName = assignedMemberName
    ? assignedMemberName.split(' ')[0]
    : company.team[0]?.name.split(' ')[0] || 'your team';
  const opts: CompanyReskinOptions = {
    leadHelperFullName: assignedMemberName || company.team[0]?.name || 'your team',
    leadHelperFirstName: firstName,
  };
  const t = (s: string) => reskinText(s, company, opts);
  return {
    ...focus,
    label: t(focus.label),
    shortLabel: t(focus.shortLabel),
    description: t(focus.description),
    effectSummary: t(focus.effectSummary),
    earlyCheckNote: t(focus.earlyCheckNote),
  };
}

export function reskinCarryOverMeta(
  meta: CarryOverFlagMeta,
  company: CompanyPack
): CarryOverFlagMeta {
  if (company.id === 'severn-valley-logistics') return meta;
  return {
    ...meta,
    title: reskinText(meta.title, company),
    boardSummary: reskinText(meta.boardSummary, company),
    detail: reskinText(meta.detail, company),
  };
}
