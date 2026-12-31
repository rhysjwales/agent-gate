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
import { CAMBRIAN_EXTRA_REQUEST_IDS_BY_MISSION } from '../data/missions-cambrian-water';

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

    // Full reskin profile for North Quay Payments (Hard: FCA-regulated London / Cardiff fintech payments firm)
    'north-quay-payments': [
      // Remove Taff Vale Housing brand, domain, team, and carry-over strings (from Missions 8 & 10)
      { pattern: /Taff Vale Housing's/g, replacement: `${company.name}'s` },
      { pattern: /Taff Vale Housing/g, replacement: company.name },
      { pattern: /Taff Vale's/g, replacement: `${company.reskin.opsTag || company.name}'s` },
      { pattern: /Taff Vale/g, replacement: company.reskin.opsTag || company.name },
      { pattern: /tvh\.example/gi, replacement: domain },
      { pattern: /\bTVH-/g, replacement: `${shortCode}-` },
      { pattern: /\bTVH\b/g, replacement: shortCode },
      { pattern: /Risk costs rise by 35%\./g, replacement: `Risk costs rise by ${carryPct}.` },
      { pattern: /Owen Pritchard's/g, replacement: "Hannah Reid's" },
      { pattern: /Owen Pritchard/g, replacement: 'Hannah Reid' },
      { pattern: /\bOwen's\b/g, replacement: "Hannah's" },
      { pattern: /\bOwen\b/g, replacement: 'Hannah' },
      { pattern: /Nadia Khan's/g, replacement: "Dev Malik's" },
      { pattern: /Nadia Khan/g, replacement: 'Dev Malik' },
      { pattern: /\bNadia's\b/g, replacement: "Dev's" },
      { pattern: /\bNadia\b/g, replacement: 'Dev' },

      // Regional city lists & specific multi-word locations FIRST (London HQ + Cardiff Operations Centre)
      { pattern: /Bristol, Cardiff, Gloucester, Exeter/g, replacement: 'London, Cardiff, Manchester, Edinburgh' },
      { pattern: /Cardiff, Pontypridd, Merthyr, Bridgend/g, replacement: 'London, Cardiff, Manchester, Edinburgh' },
      { pattern: /Cardiff and Pontypridd/g, replacement: 'London and Cardiff' },
      { pattern: /Pontypridd and Merthyr/g, replacement: 'London and Cardiff' },
      { pattern: /Bristol and Cardiff depots/g, replacement: 'London and Cardiff clearing hubs' },
      { pattern: /Bristol & Cardiff depots/g, replacement: 'London & Cardiff clearing hubs' },
      { pattern: /Bristol & Cardiff Depots/g, replacement: 'London & Cardiff Clearing Hubs' },
      { pattern: /Bristol\/Cardiff depot/g, replacement: 'London/Cardiff clearing hub' },
      { pattern: /Cardiff HQ/g, replacement: hq },
      { pattern: /Cardiff office/g, replacement: 'London HQ office' },
      { pattern: /Cardiff Depot/g, replacement: 'Cardiff Hub' },
      { pattern: /Cardiff depot/g, replacement: 'Cardiff hub' },
      { pattern: /Cardiff Wi-Fi/g, replacement: 'Cardiff Hub Wi-Fi' },
      { pattern: /Bristol Depot/g, replacement: 'London Clearing Hub' },
      { pattern: /Bristol HQ/g, replacement: hq },
      { pattern: /Bristol office/g, replacement: 'London office' },
      { pattern: /Bristol warehouse/g, replacement: 'London clearing floor' },
      { pattern: /Bristol Dispatch/g, replacement: 'London Clearing Desk' },
      { pattern: /Bristol Finance/g, replacement: 'London Treasury' },
      { pattern: /Bristol IT desk/g, replacement: 'London IT desk' },
      { pattern: /Bristol billing/g, replacement: 'London settlement billing' },
      { pattern: /\bBristol\b/g, replacement: 'London' },
      { pattern: /\bGloucester\b/g, replacement: 'Manchester' },
      { pattern: /\bExeter\b/g, replacement: 'Edinburgh' },
      { pattern: /\bBath\b/g, replacement: 'Reading' },
      { pattern: /South Wales Valleys/g, replacement: 'London and Cardiff' },
      { pattern: /South Wales/g, replacement: 'London and Cardiff' },
      { pattern: /\bPontypridd\b/g, replacement: 'Cardiff' },
      { pattern: /\bMerthyr\b/g, replacement: 'Manchester' },
      { pattern: /\bBridgend\b/g, replacement: 'Edinburgh' },
      { pattern: /\bNewport\b/g, replacement: 'Cardiff' },
      { pattern: /M4 & M5 delivery corridors/g, replacement: 'UK merchant onboarding routes' },

      // Suppliers & external domains (both SVL & TVH vendors -> fintech payments partners)
      { pattern: /Midland Freight Supply/g, replacement: 'Pennine Clearing Partners' },
      { pattern: /midland-freight-supply\.example/gi, replacement: 'pennine-clearing.example' },
      { pattern: /Haulage Express/g, replacement: 'Sterling Settlement Tech' },
      { pattern: /haulage-expres-uk\.example/gi, replacement: 'sterling-settle-uk.example' },
      { pattern: /Cymru Gas Safety Ltd/g, replacement: 'Thames Clearing Telemetry Ltd' },
      { pattern: /Valley Electrical Compliance/g, replacement: 'Bishopsgate Payment Audit LLP' },
      { pattern: /Cardiff Bay Digital Agency/g, replacement: 'Quay Digital UX Studio' },
      { pattern: /Valleys Roofing Partners/g, replacement: 'Thames Gateway Integrators' },
      { pattern: /valleys-roofing-partners\.example/gi, replacement: 'thames-gateway-integrators.example' },

      // TVH housing & repairs vocabulary -> North Quay fintech payments & FCA resilience vocabulary
      { pattern: /housing association/gi, replacement: 'FCA-regulated payments firm' },
      { pattern: /housing associations/gi, replacement: 'regulated payments firms' },
      { pattern: /Housing Officers/g, replacement: 'Payments Officers' },
      { pattern: /Housing Officer/g, replacement: 'Payments Officer' },
      { pattern: /housing officers/g, replacement: 'payments officers' },
      { pattern: /housing officer/g, replacement: 'payments officer' },
      { pattern: /Repairs Coordinator/g, replacement: 'Settlement Coordinator' },
      { pattern: /repairs coordinator/g, replacement: 'settlement coordinator' },
      { pattern: /Rent & Arrears Officer/g, replacement: 'Treasury & Clearing Officer' },
      { pattern: /Rent & Arrears/g, replacement: 'Treasury & Clearing' },
      { pattern: /rent reconciliation/gi, replacement: 'settlement reconciliation' },
      { pattern: /rent officer/gi, replacement: 'treasury officer' },
      { pattern: /rent accounts/gi, replacement: 'merchant settlement accounts' },
      { pattern: /rent balances/gi, replacement: 'settlement balances' },
      { pattern: /rent mandates/gi, replacement: 'direct debit mandates' },
      { pattern: /rent records/gi, replacement: 'settlement records' },
      { pattern: /rent portal/gi, replacement: 'treasury clearing portal' },
      { pattern: /Estate Manager/g, replacement: 'Clearing Operations Lead' },
      { pattern: /estate managers/gi, replacement: 'clearing operations leads' },
      { pattern: /estate manager/gi, replacement: 'clearing operations lead' },
      { pattern: /estate offices/gi, replacement: 'regional payment hubs' },
      { pattern: /estate visits/gi, replacement: 'merchant onboarding reviews' },
      { pattern: /estate wiring safety audit/gi, replacement: 'PCI-DSS payment gateway audit' },
      { pattern: /estate wiring audit/gi, replacement: 'PCI-DSS payment gateway audit' },
      { pattern: /estate maintenance/gi, replacement: 'payment gateway maintenance' },
      { pattern: /estate team/gi, replacement: 'clearing operations team' },
      { pattern: /estate staff/gi, replacement: 'clearing operations staff' },
      { pattern: /every estate/gi, replacement: 'every regional hub' },
      { pattern: /Housing Register/g, replacement: 'Merchant Settlement Ledger' },
      { pattern: /housing register/g, replacement: 'merchant settlement ledger' },
      { pattern: /Housing Portal/g, replacement: 'Payment Clearing Portal' },
      { pattern: /housing portal/g, replacement: 'payment clearing portal' },
      { pattern: /housing systems/gi, replacement: 'core clearing systems' },
      { pattern: /housing and repairs staff/gi, replacement: 'payments and clearing staff' },
      { pattern: /housing staff/gi, replacement: 'payments staff' },
      { pattern: /community housing officers/gi, replacement: 'field merchant onboarding staff' },
      { pattern: /community housing/gi, replacement: 'merchant onboarding' },
      { pattern: /Tenant Contact Database/g, replacement: 'Cardholder Account Directory' },
      { pattern: /tenant contact database/g, replacement: 'cardholder account directory' },
      { pattern: /tenant personal data/gi, replacement: 'cardholder and payment data' },
      { pattern: /tenant personal records/gi, replacement: 'cardholder payment records' },
      { pattern: /tenant payment mandates/gi, replacement: 'merchant settlement mandates' },
      { pattern: /tenant payment records/gi, replacement: 'cardholder settlement records' },
      { pattern: /tenant repair bookings/gi, replacement: 'merchant settlement queues' },
      { pattern: /tenant safeguarding/gi, replacement: 'FCA resilience and compliance' },
      { pattern: /tenant databases/gi, replacement: 'cardholder settlement databases' },
      { pattern: /tenant database/gi, replacement: 'cardholder settlement database' },
      { pattern: /tenant records/gi, replacement: 'cardholder settlement records' },
      { pattern: /tenant registers/gi, replacement: 'cardholder settlement ledgers' },
      { pattern: /tenant register/gi, replacement: 'cardholder settlement ledger' },
      { pattern: /tenant data/gi, replacement: 'cardholder payment data' },
      { pattern: /tenant addresses/gi, replacement: 'cardholder payment details' },
      { pattern: /tenant homes/gi, replacement: 'merchant accounts' },
      { pattern: /tenant clinic/gi, replacement: 'settlement cut-off window' },
      { pattern: /tenant disruption/gi, replacement: 'merchant clearing disruption' },
      { pattern: /tenant accessibility/gi, replacement: 'merchant portal accessibility' },
      { pattern: /tenant forms/gi, replacement: 'merchant onboarding forms' },
      { pattern: /tenant visits/gi, replacement: 'merchant clearing checks' },
      { pattern: /vulnerable tenants/gi, replacement: 'key merchant clients' },
      { pattern: /visually impaired tenants/gi, replacement: 'visually impaired merchant users' },
      { pattern: /vulnerable-resident lists/gi, replacement: 'high-value merchant risk lists' },
      { pattern: /tenancy allocations/gi, replacement: 'merchant clearing limits' },
      { pattern: /residents'/gi, replacement: 'cardholders\'' },
      { pattern: /\btenants\b/gi, replacement: 'merchant clients' },
      { pattern: /safeguarding notes/gi, replacement: 'FCA compliance notes' },
      { pattern: /safeguarding files/gi, replacement: 'FCA compliance files' },
      { pattern: /safeguarding folders/gi, replacement: 'FCA compliance folders' },
      { pattern: /safeguarding/gi, replacement: 'FCA resilience' },
      { pattern: /Repairs Portal/g, replacement: 'Clearing Ops Portal' },
      { pattern: /repairs portal/g, replacement: 'clearing ops portal' },
      { pattern: /repairs form/gi, replacement: 'merchant settlement form' },
      { pattern: /boiler safety certificates/gi, replacement: 'gateway uptime certificates' },
      { pattern: /boiler safety checks/gi, replacement: 'gateway resilience checks' },
      { pattern: /boiler inspection contract/gi, replacement: 'payment gateway monitoring contract' },
      { pattern: /boiler inspection jobs/gi, replacement: 'gateway telemetry jobs' },
      { pattern: /boiler inspections/gi, replacement: 'gateway telemetry checks' },
      { pattern: /boiler repair bookings/gi, replacement: 'payment settlement exceptions' },
      { pattern: /boiler checks/gi, replacement: 'gateway checks' },
      { pattern: /boiler jobs/gi, replacement: 'gateway telemetry jobs' },
      { pattern: /boiler calls/gi, replacement: 'clearing exception calls' },
      { pattern: /boiler/gi, replacement: 'payment gateway' },
      { pattern: /gas safety certificates/gi, replacement: 'PCI gateway compliance certificates' },
      { pattern: /gas safety/gi, replacement: 'gateway compliance' },
      { pattern: /gas engineers/gi, replacement: 'telemetry engineers' },
      { pattern: /Electrical Safety Certificates/g, replacement: 'PCI Payment Audit Certificates' },
      { pattern: /electrical compliance auditors/gi, replacement: 'PCI payment compliance auditors' },
      { pattern: /electrical compliance auditor/gi, replacement: 'PCI payment compliance auditor' },
      { pattern: /electrical certificates/gi, replacement: 'PCI audit certificates' },
      { pattern: /electrical auditors/gi, replacement: 'PCI payment auditors' },
      { pattern: /electrical safety/gi, replacement: 'PCI payment compliance' },
      { pattern: /heating, electrical, roofing, and digital contractors/gi, replacement: 'telemetry, PCI audit, gateway, and UX contractors' },
      { pattern: /heating, electrical, grounds, and repairs contractors/gi, replacement: 'telemetry, PCI audit, network, and gateway contractors' },
      { pattern: /heating and roofing repairs/gi, replacement: 'gateway and clearing maintenance' },
      { pattern: /heating repairs during a cold snap/gi, replacement: 'urgent settlement exceptions during peak clearing' },
      { pattern: /winter heating calls/gi, replacement: 'urgent clearing exception calls' },
      { pattern: /heating bookings/gi, replacement: 'clearing exception fixes' },
      { pattern: /heating repairs/gi, replacement: 'clearing exception fixes' },
      { pattern: /storm-repairs contract/gi, replacement: 'peak-clearing gateway contract' },
      { pattern: /another storm hits next winter/gi, replacement: 'another peak clearing surge hits next quarter' },
      { pattern: /roofing contractor/gi, replacement: 'gateway integration contractor' },
      { pattern: /roofer's/gi, replacement: 'integrator\'s' },
      { pattern: /home repairs/gi, replacement: 'payment gateway fixes' },
      { pattern: /home visits/gi, replacement: 'on-site merchant reviews' },
      { pattern: /repairs and housing databases/gi, replacement: 'clearing and cardholder databases' },
      { pattern: /repairs and tenant contact systems/gi, replacement: 'clearing and merchant contact systems' },
      { pattern: /repairs engineers/gi, replacement: 'payment operations engineers' },
      { pattern: /repairs web form/gi, replacement: 'merchant settlement web form' },
      { pattern: /repairs contractors/gi, replacement: 'payment infrastructure contractors' },
      { pattern: /maintenance contractors/gi, replacement: 'payment infrastructure contractors' },
      { pattern: /maintenance contractor/gi, replacement: 'payment infrastructure contractor' },
      { pattern: /maintenance suppliers/gi, replacement: 'payment infrastructure suppliers' },
      { pattern: /maintenance firms/gi, replacement: 'payment infrastructure suppliers' },
      { pattern: /maintenance jobs/gi, replacement: 'clearing telemetry jobs' },
      { pattern: /repairs/gi, replacement: 'clearing operations' },
      { pattern: /repair/gi, replacement: 'clearing fix' },

      // SVL logistics & freight vocabulary -> North Quay fintech payments vocabulary
      { pattern: /Warehouse Stock Bot/g, replacement: 'Clearing Queue Bot' },
      { pattern: /Warehouse Stock/g, replacement: 'Clearing Queue' },
      { pattern: /Warehouse Ops/g, replacement: 'Clearing Ops' },
      { pattern: /Shared Warehouse Tablets/g, replacement: 'Shared Clearing Floor Terminals' },
      { pattern: /\bWarehouse\b/g, replacement: 'Clearing Ops' },
      { pattern: /\bwarehouse\b/g, replacement: 'clearing floor' },

      { pattern: /Dispatch Rota Bot/g, replacement: 'Settlement Rota Bot' },
      { pattern: /Dispatch Coordinator/g, replacement: 'Settlement Coordinator' },
      { pattern: /Dispatch staff/g, replacement: 'Settlement Ops staff' },
      { pattern: /Finance to Dispatch/g, replacement: 'Treasury to Settlement Ops' },
      { pattern: /freight dispatches/g, replacement: 'payment settlements' },
      { pattern: /dispatch servers/g, replacement: 'payment clearing servers' },
      { pattern: /dispatch systems/g, replacement: 'payment clearing systems' },
      { pattern: /dispatch calls/g, replacement: 'clearing desk calls' },
      { pattern: /dispatch queue/g, replacement: 'payment clearing queue' },
      { pattern: /dispatch tools/g, replacement: 'payment clearing tools' },
      { pattern: /dispatch rota/g, replacement: 'settlement shift rota' },
      { pattern: /dispatch desk/g, replacement: 'clearing desk' },
      { pattern: /dispatch terminal/g, replacement: 'clearing floor terminal' },
      { pattern: /dispatch week/g, replacement: 'settlement week' },
      { pattern: /afternoon dispatches/g, replacement: 'afternoon clearing cut-offs' },
      { pattern: /afternoon dispatch/g, replacement: 'afternoon clearing cut-off' },
      { pattern: /\bDispatch\b/g, replacement: 'Settlement Ops' },
      { pattern: /\bdispatch\b/g, replacement: 'payment clearing' },

      { pattern: /Delivery Drivers/g, replacement: 'Field Merchant Advisors' },
      { pattern: /Delivery Driver/g, replacement: 'Field Merchant Advisor' },
      { pattern: /delivery drivers/g, replacement: 'field merchant advisors' },
      { pattern: /delivery driver/g, replacement: 'field merchant advisor' },
      { pattern: /Drivers Without Work Phones/g, replacement: 'Field Advisors Without Work Phones' },
      { pattern: /driver payroll/gi, replacement: 'field advisor payroll' },
      { pattern: /driver accounts/gi, replacement: 'field advisor accounts' },
      { pattern: /driver logins/gi, replacement: 'field advisor logins' },
      { pattern: /Driver Portal/g, replacement: 'Merchant Onboarding Portal' },
      { pattern: /\bDrivers\b/g, replacement: 'Field Advisors' },
      { pattern: /\bDriver\b/g, replacement: 'Field Advisor' },
      { pattern: /\bdriver's\b/g, replacement: 'field advisor\'s' },
      { pattern: /\bdrivers\b/g, replacement: 'field advisors' },
      { pattern: /\bdriver\b/g, replacement: 'field advisor' },

      { pattern: /Depot Team Lead/g, replacement: 'Settlement Hub Lead' },
      { pattern: /Depot Manager/g, replacement: 'Hub Operations Manager' },
      { pattern: /depot managers/gi, replacement: 'hub operations managers' },
      { pattern: /Depot Operations/g, replacement: 'Clearing Hub Operations' },
      { pattern: /Depot to Sales/g, replacement: 'Clearing Hub to Merchant Sales' },
      { pattern: /regional depots/g, replacement: 'regional payment hubs' },
      { pattern: /all four depots/g, replacement: 'all four payment hubs' },
      { pattern: /four depots/g, replacement: 'four payment hubs' },
      { pattern: /4 depots/g, replacement: '4 payment hubs' },
      { pattern: /depot finance bots/g, replacement: 'hub treasury bots' },
      { pattern: /depot tablets/gi, replacement: 'clearing floor terminals' },
      { pattern: /depot devices/gi, replacement: 'clearing floor terminals' },
      { pattern: /depot accounts/gi, replacement: 'clearing hub accounts' },
      { pattern: /depot PCs/gi, replacement: 'clearing hub terminals' },
      { pattern: /depot script/gi, replacement: 'clearing hub script' },
      { pattern: /\bDepots\b/g, replacement: 'Payment Hubs' },
      { pattern: /\bDepot\b/g, replacement: 'Payment Hub' },
      { pattern: /\bdepots\b/g, replacement: 'payment hubs' },
      { pattern: /\bdepot\b/g, replacement: 'payment hub' },

      { pattern: /freight-billing/g, replacement: 'payment-settlement' },
      { pattern: /freight billing/g, replacement: 'payment settlement billing' },
      { pattern: /freight payments/g, replacement: 'merchant settlement payouts' },
      { pattern: /freight delivery/g, replacement: 'scheduled clearing batch' },
      { pattern: /freight deliveries/g, replacement: 'scheduled clearing runs' },
      { pattern: /freight invoices/g, replacement: 'merchant settlement invoices' },
      { pattern: /freight firm/gi, replacement: 'fintech payments firm' },
      { pattern: /freight domain/gi, replacement: 'clearing partner domain' },
      { pattern: /freight and customer database/g, replacement: 'cardholder and payment settlement database' },
      { pattern: /Freight/g, replacement: 'Payment Clearing' },
      { pattern: /\bfreight\b/g, replacement: 'payment clearing' },

      { pattern: /pallet wrap or labels/g, replacement: 'settlement batch buffers or clearing alerts' },
      { pattern: /pallet order/g, replacement: 'clearing batch order' },
      { pattern: /\bpallets\b/g, replacement: 'settlement batches' },
      { pattern: /\bpallet\b/g, replacement: 'settlement batch' },

      { pattern: /parcel loading/g, replacement: 'payment batch clearing' },
      { pattern: /parcel scanning/g, replacement: 'real-time payment clearing' },
      { pattern: /parcel scans/g, replacement: 'live payment settlements' },
      { pattern: /parcel labels/g, replacement: 'settlement confirmations' },
      { pattern: /\bparcels\b/g, replacement: 'payment batches' },
      { pattern: /\bparcel\b/g, replacement: 'payment batch' },

      { pattern: /delivery manifests/g, replacement: 'merchant settlement schedules' },
      { pattern: /delivery lists/g, replacement: 'daily clearing schedules' },
      { pattern: /delivery list/g, replacement: 'daily clearing schedule' },
      { pattern: /delivery check/g, replacement: 'settlement cut-off check' },
      { pattern: /delivery delays/g, replacement: 'clearing SLA delays' },
      { pattern: /everyday deliveries/g, replacement: 'important business services' },
      { pattern: /morning deliveries/g, replacement: 'morning clearing runs' },
      { pattern: /real deliveries/g, replacement: 'scheduled settlement payouts' },
      { pattern: /cancel deliveries/gi, replacement: 'pause merchant payouts' },
      { pattern: /\bdeliveries\b/g, replacement: 'settlement runs' },
      { pattern: /\bdelivery\b/g, replacement: 'settlement' },

      { pattern: /cyber insurer/g, replacement: 'FCA operational resilience reviewer' },
      { pattern: /company's insurer/g, replacement: 'board and FCA operational resilience reviewers' },
      { pattern: /\binsurers\b/g, replacement: 'FCA reviewers' },
      { pattern: /\binsurer\b/g, replacement: 'FCA reviewer' },

      // Staff counts (120 -> 1,200; 600 -> 1,200; 135 -> 1,240; 112/120 -> 1,104/1,200; final 8 -> final 96)
      { pattern: /\b112 of 120\b/g, replacement: '1,104 of 1,200' },
      { pattern: /\b112\/120\b/g, replacement: '1,104/1,200' },
      { pattern: /\b112 enrolled\b/g, replacement: '1,104 enrolled' },
      { pattern: /for the 112\b/g, replacement: 'for the 1,104' },
      { pattern: /final 8\b/g, replacement: 'final 96' },
      { pattern: /remaining 8\b/g, replacement: 'remaining 96' },
      { pattern: /\b8 remaining\b/g, replacement: '96 remaining' },
      { pattern: /\b8 staff still\b/g, replacement: '96 staff still' },
      { pattern: /\b8 have not\b/g, replacement: '96 have not' },
      { pattern: /\blast 8\b/g, replacement: 'last 96' },
      { pattern: /\bEight unprotected\b/g, replacement: 'Ninety-six unprotected' },
      { pattern: /\bEight staff\b/g, replacement: 'Ninety-six staff' },
      { pattern: /\b120 staff\b/g, replacement: '1,200 staff' },
      { pattern: /\b120 accounts\b/g, replacement: '1,200 accounts' },
      { pattern: /\b600 staff\b/g, replacement: '1,200 staff' },
      { pattern: /\b600 accounts\b/g, replacement: '1,200 accounts' },
      { pattern: /\b570 payments\b/g, replacement: '1,170 payments' },
      { pattern: /all 120\b/g, replacement: 'all 1,200' },
      { pattern: /All 120\b/g, replacement: 'All 1,200' },
      { pattern: /all 600\b/g, replacement: 'all 1,200' },
      { pattern: /All 600\b/g, replacement: 'All 1,200' },
      { pattern: /all 135\b/g, replacement: 'all 1,240' },
      { pattern: /All 135\b/g, replacement: 'All 1,240' },
      { pattern: /\b135 staff\b/g, replacement: '1,240 staff' },
      { pattern: /\b135 accounts\b/g, replacement: '1,240 accounts' },
      { pattern: /\b15 automated apps\b/g, replacement: '40 automated apps' },
      { pattern: /\b15 apps\b/g, replacement: '40 apps' },
    ],

    'cambrian-water': [
      // Remove Taff Vale Housing & North Quay Payments brand, domain, team, and carry-over strings
      { pattern: /Taff Vale Housing's/g, replacement: `${company.name}'s` },
      { pattern: /Taff Vale Housing/g, replacement: company.name },
      { pattern: /Taff Vale's/g, replacement: `${company.reskin.opsTag || company.name}'s` },
      { pattern: /Taff Vale/g, replacement: company.reskin.opsTag || company.name },
      { pattern: /tvh\.example/gi, replacement: domain },
      { pattern: /\bTVH-/g, replacement: `${shortCode}-` },
      { pattern: /\bTVH\b/g, replacement: shortCode },
      { pattern: /North Quay Payments's/g, replacement: `${company.name}'s` },
      { pattern: /North Quay Payments'/g, replacement: `${company.name}'s` },
      { pattern: /North Quay Payments/g, replacement: company.name },
      { pattern: /North Quay's/g, replacement: `${company.reskin.opsTag || company.name}'s` },
      { pattern: /North Quay/g, replacement: company.reskin.opsTag || company.name },
      { pattern: /nqp\.example/gi, replacement: domain },
      { pattern: /\bNQP-/g, replacement: `${shortCode}-` },
      { pattern: /\bNQP\b/g, replacement: shortCode },
      { pattern: /Risk costs rise by 35%\./g, replacement: `Risk costs rise by ${carryPct}.` },
      { pattern: /Risk costs rise by 50%\./g, replacement: `Risk costs rise by ${carryPct}.` },

      // Team members from TVH & NQP -> Cambrian Water 5-person team (Bethan, Tomos, Farah, Liam, Gareth)
      { pattern: /Owen Pritchard's/g, replacement: "Bethan Evans's" },
      { pattern: /Owen Pritchard/g, replacement: 'Bethan Evans' },
      { pattern: /\bOwen's\b/g, replacement: "Bethan's" },
      { pattern: /\bOwen\b/g, replacement: 'Bethan' },
      { pattern: /Nadia Khan's/g, replacement: "Tomos Lloyd's" },
      { pattern: /Nadia Khan/g, replacement: 'Tomos Lloyd' },
      { pattern: /\bNadia's\b/g, replacement: "Tomos's" },
      { pattern: /\bNadia\b/g, replacement: 'Tomos' },
      { pattern: /Hannah Reid's/g, replacement: "Bethan Evans's" },
      { pattern: /Hannah Reid/g, replacement: 'Bethan Evans' },
      { pattern: /\bHannah's\b/g, replacement: "Bethan's" },
      { pattern: /\bHannah\b/g, replacement: 'Bethan' },
      { pattern: /Dev Malik's/g, replacement: "Tomos Lloyd's" },
      { pattern: /Dev Malik/g, replacement: 'Tomos Lloyd' },
      { pattern: /\bDev's\b/g, replacement: "Tomos's" },
      { pattern: /Callum Ward's/g, replacement: "Farah Aziz's" },
      { pattern: /Callum Ward/g, replacement: 'Farah Aziz' },
      { pattern: /\bCallum's\b/g, replacement: "Farah's" },
      { pattern: /\bCallum\b/g, replacement: 'Farah' },
      { pattern: /Priya Nair's/g, replacement: "Liam O'Connor's" },
      { pattern: /Priya Nair/g, replacement: "Liam O'Connor" },
      { pattern: /\bPriya's\b/g, replacement: "Liam's" },
      { pattern: /\bPriya\b/g, replacement: 'Liam' },

      // Regional city lists & specific multi-word locations FIRST
      { pattern: /Bristol, Cardiff, Gloucester, Exeter/g, replacement: 'Swansea, Cardiff, Aberystwyth, Wrexham' },
      { pattern: /Cardiff, Pontypridd, Merthyr, Bridgend/g, replacement: 'Swansea, Cardiff, Aberystwyth, Wrexham' },
      { pattern: /London, Cardiff, Manchester, Edinburgh/g, replacement: 'Swansea, Cardiff, Aberystwyth, Wrexham' },
      { pattern: /London HQ and Cardiff Hub/g, replacement: 'Swansea Control Centre and Cardiff Treatment Hub' },
      { pattern: /London HQ \+ Cardiff Hub/g, replacement: 'Swansea Control Centre + Cardiff Treatment Hub' },
      { pattern: /London HQ & Cardiff QA/g, replacement: 'Swansea Control Centre & Cardiff OT QA' },
      { pattern: /London and Cardiff/g, replacement: 'Swansea and Cardiff' },
      { pattern: /London\/Cardiff/g, replacement: 'Swansea/Cardiff' },
      { pattern: /London HQ/g, replacement: hq },
      { pattern: /London subnet/g, replacement: 'Swansea Control Centre subnet' },
      { pattern: /\bLondon\b/g, replacement: 'Swansea' },
      { pattern: /Cardiff and Pontypridd/g, replacement: 'Swansea and Aberystwyth' },
      { pattern: /Pontypridd and Merthyr/g, replacement: 'Swansea and Wrexham' },
      { pattern: /Bristol and Cardiff depots/g, replacement: 'Swansea and Cardiff treatment plants' },
      { pattern: /Bristol & Cardiff depots/g, replacement: 'Swansea & Cardiff treatment plants' },
      { pattern: /Bristol & Cardiff Depots/g, replacement: 'Swansea & Cardiff Treatment Plants' },
      { pattern: /Bristol\/Cardiff depot/g, replacement: 'Swansea/Cardiff treatment plant' },
      { pattern: /Cardiff HQ/g, replacement: hq },
      { pattern: /Cardiff office/g, replacement: 'Swansea Control Centre office' },
      { pattern: /Cardiff Depot/g, replacement: 'Cardiff Treatment Works' },
      { pattern: /Cardiff depot/g, replacement: 'Cardiff treatment works' },
      { pattern: /Cardiff Wi-Fi/g, replacement: 'Cardiff Treatment Works Wi-Fi' },
      { pattern: /Cardiff Hub/g, replacement: 'Cardiff Treatment Hub' },
      { pattern: /Bristol Depot/g, replacement: 'Swansea Treatment Works' },
      { pattern: /Bristol HQ/g, replacement: hq },
      { pattern: /Bristol office/g, replacement: 'Swansea office' },
      { pattern: /Bristol warehouse/g, replacement: 'Swansea plant stores' },
      { pattern: /Bristol Dispatch/g, replacement: 'Swansea Control Desk' },
      { pattern: /Bristol Finance/g, replacement: 'Swansea Finance' },
      { pattern: /Bristol IT desk/g, replacement: 'Swansea IT & OT desk' },
      { pattern: /Bristol billing/g, replacement: 'Swansea customer billing' },
      { pattern: /\bBristol\b/g, replacement: 'Swansea' },
      { pattern: /\bGloucester\b/g, replacement: 'Aberystwyth' },
      { pattern: /\bExeter\b/g, replacement: 'Wrexham' },
      { pattern: /\bBath\b/g, replacement: 'Carmarthen' },
      { pattern: /\bPontypridd\b/g, replacement: 'Aberystwyth' },
      { pattern: /\bMerthyr\b/g, replacement: 'Wrexham' },
      { pattern: /\bBridgend\b/g, replacement: 'Carmarthen' },
      { pattern: /\bNewport\b/g, replacement: 'Wrexham' },
      { pattern: /South Wales Valleys/g, replacement: 'Welsh treatment plant network' },
      { pattern: /M4 & M5 delivery corridors/g, replacement: 'Welsh clean-water supply corridors' },

      // Suppliers & external domains (SVL, TVH, NQP vendors -> water utility & OT suppliers)
      { pattern: /Midland Freight Supply/g, replacement: 'Cymru Pump & Telemetry Ltd' },
      { pattern: /midland-freight-supply\.example/gi, replacement: 'cymru-pump-telemetry.example' },
      { pattern: /Haulage Express/g, replacement: 'Severn Filtration Engineering' },
      { pattern: /haulage-expres-uk\.example/gi, replacement: 'water-filter-uk.example' },
      { pattern: /Cymru Gas Safety Ltd/g, replacement: 'Cymru Valve & Dosing Ltd' },
      { pattern: /Valley Electrical Compliance/g, replacement: 'Dyfed SCADA Safety Audit LLP' },
      { pattern: /Cardiff Bay Digital Agency/g, replacement: 'Swansea Bay Customer Portal Studio' },
      { pattern: /Valleys Roofing Partners/g, replacement: 'Cambrian Reservoir Engineering' },
      { pattern: /valleys-roofing-partners\.example/gi, replacement: 'cambrian-reservoir-eng.example' },

      // NQP fintech / FCA vocabulary (from Missions 5 & 11) -> Cambrian Water OT / NIS Regulations 2018 vocabulary
      { pattern: /FCA operational resilience rules/gi, replacement: 'NIS Regulations 2018 essential-service duties' },
      { pattern: /FCA operational resilience/gi, replacement: 'NIS Regulations 2018 and NCSC CAF compliance' },
      { pattern: /FCA resilience/gi, replacement: 'NIS Regulations 2018 essential-service' },
      { pattern: /FCA reporting/gi, replacement: 'NIS & Drinking Water Inspectorate reporting' },
      { pattern: /FCA reviewers/gi, replacement: 'NIS Regulations 2018 and NCSC CAF assessors' },
      { pattern: /FCA payment-settlement/gi, replacement: 'OT SCADA water-telemetry' },
      { pattern: /FCA settlement reconciliation/gi, replacement: 'NIS essential-service telemetry reconciliation' },
      { pattern: /FCA audit/gi, replacement: 'NCSC CAF and NIS Regulations 2018 audit' },
      { pattern: /FCA deadlines/gi, replacement: 'NIS Regulations 2018 reporting deadlines' },
      { pattern: /fca-reporting/gi, replacement: 'nis-water-reporting' },
      { pattern: /\bFCA\b/g, replacement: 'NIS Regulations 2018' },
      { pattern: /fintech payments firm/gi, replacement: 'essential-service water utility' },
      { pattern: /fintech payment platforms/gi, replacement: 'water utility IT and OT platforms' },
      { pattern: /fintech partner launches/gi, replacement: 'water telemetry and billing launches' },
      { pattern: /payment clearing continuity/gi, replacement: 'treatment plant and water-supply continuity' },
      { pattern: /payment clearing impact tolerances/gi, replacement: 'NIS Regulations 2018 essential-service continuity' },
      { pattern: /payment clearing notifications/gi, replacement: 'water-quality and plant telemetry alerts' },
      { pattern: /payment clearing rails/gi, replacement: 'clean-water treatment and billing systems' },
      { pattern: /payment clearing/gi, replacement: 'water operations and billing' },
      { pattern: /payment-sandbox/gi, replacement: 'water-telemetry-sandbox' },
      { pattern: /Payment Sandbox/g, replacement: 'Telemetry Sandbox' },
      { pattern: /payment sandbox/gi, replacement: 'telemetry sandbox' },
      { pattern: /payment test tenant/gi, replacement: 'SCADA telemetry test tenant' },
      { pattern: /payment-warehouse/gi, replacement: 'SCADA water-historian' },
      { pattern: /payment-data warehouses/gi, replacement: 'SCADA historian and customer data warehouses' },
      { pattern: /payment settlement warehouse/gi, replacement: 'water-quality historian and customer warehouse' },
      { pattern: /payment settlement/gi, replacement: 'water operations and customer billing' },
      { pattern: /payment pipelines/gi, replacement: 'telemetry and billing pipelines' },
      { pattern: /payment rails/gi, replacement: 'treatment-plant telemetry feeds' },
      { pattern: /payment integrations/gi, replacement: 'telemetry and billing integrations' },
      { pattern: /payment releases/gi, replacement: 'telemetry and billing releases' },
      { pattern: /payment QA/gi, replacement: 'telemetry QA' },
      { pattern: /cardholder settlement rows/gi, replacement: 'customer billing and SCADA telemetry records' },
      { pattern: /cardholder settlement tables/gi, replacement: 'customer billing and SCADA telemetry tables' },
      { pattern: /cardholder settlement records/gi, replacement: 'customer billing and water-quality telemetry records' },
      { pattern: /cardholder settlement data/gi, replacement: 'customer billing and water-quality telemetry data' },
      { pattern: /cardholder settlement warehouse/gi, replacement: 'water-quality and customer billing warehouse' },
      { pattern: /cardholder settlement/gi, replacement: 'customer billing and water telemetry' },
      { pattern: /cardholder data/gi, replacement: 'customer and operational telemetry data' },
      { pattern: /cardholder/gi, replacement: 'customer and operational' },
      { pattern: /Settlement Reconciliation Sync App/g, replacement: 'Water Telemetry Sync App' },
      { pattern: /Settlement BI Export Account/g, replacement: 'Water Telemetry BI Export Account' },
      { pattern: /Settlement BI/g, replacement: 'Water Telemetry BI' },
      { pattern: /Clearing Warehouse ETL Account/g, replacement: 'Water Historian ETL Account' },
      { pattern: /Fraud Analytics Pipeline Account/g, replacement: 'Leakage & Water Analytics Pipeline Account' },
      { pattern: /Fraud sync/gi, replacement: 'Leakage telemetry sync' },
      { pattern: /fraud-warehouse/gi, replacement: 'telemetry-warehouse' },
      { pattern: /merchant settlement queries/gi, replacement: 'water customer and plant operations queries' },
      { pattern: /clearing partner/gi, replacement: 'water-telemetry partner' },
      { pattern: /clearing alerts/gi, replacement: 'treatment-plant telemetry alerts' },
      { pattern: /clearing IPs/gi, replacement: 'Swansea Control Centre IPs' },
      { pattern: /clearing IP/gi, replacement: 'Swansea Control Centre IP' },
      { pattern: /clearing ETL/gi, replacement: 'water-historian ETL' },
      { pattern: /clearing apps/gi, replacement: 'water operations apps' },
      { pattern: /settlement regression/gi, replacement: 'telemetry regression' },
      { pattern: /settlement smoke tests/gi, replacement: 'telemetry smoke tests' },
      { pattern: /settlement reconciliation/gi, replacement: 'water telemetry reconciliation' },
      { pattern: /settlement releases/gi, replacement: 'telemetry releases' },
      { pattern: /overnight settlement/gi, replacement: 'overnight telemetry and billing syncs' },
      { pattern: /overnight clearing/gi, replacement: 'overnight telemetry syncs' },
      { pattern: /important business services/gi, replacement: 'essential water services' },

      // TVH housing & repairs vocabulary (from Missions 8 & 10) -> Cambrian Water utility & treatment plant vocabulary
      { pattern: /UK GDPR auditors/gi, replacement: 'NIS Regulations 2018 and NCSC CAF auditors' },
      { pattern: /UK GDPR auditor/gi, replacement: 'NIS Regulations 2018 auditor' },
      { pattern: /housing association/gi, replacement: 'essential-service water utility' },
      { pattern: /housing associations/gi, replacement: 'essential-service water utilities' },
      { pattern: /Housing Officers/g, replacement: 'Water Network Officers' },
      { pattern: /Housing Officer/g, replacement: 'Water Network Officer' },
      { pattern: /housing officers/g, replacement: 'water network officers' },
      { pattern: /housing officer/g, replacement: 'water network officer' },
      { pattern: /Repairs Coordinator/g, replacement: 'Plant Maintenance Coordinator' },
      { pattern: /repairs coordinator/g, replacement: 'plant maintenance coordinator' },
      { pattern: /Rent & Arrears Officer/g, replacement: 'Water Billing & Metering Officer' },
      { pattern: /Rent & Arrears/g, replacement: 'Water Billing & Metering' },
      { pattern: /rent reconciliation/gi, replacement: 'water billing reconciliation' },
      { pattern: /rent officer/gi, replacement: 'billing officer' },
      { pattern: /rent accounts/gi, replacement: 'customer water billing accounts' },
      { pattern: /rent balances/gi, replacement: 'water billing balances' },
      { pattern: /rent mandates/gi, replacement: 'water direct debit mandates' },
      { pattern: /rent records/gi, replacement: 'water billing records' },
      { pattern: /rent portal/gi, replacement: 'customer billing portal' },
      { pattern: /Estate Manager/g, replacement: 'Treatment Plant Manager' },
      { pattern: /estate managers/gi, replacement: 'treatment plant managers' },
      { pattern: /estate manager/gi, replacement: 'treatment plant manager' },
      { pattern: /estate offices/gi, replacement: 'regional treatment hubs' },
      { pattern: /estate visits/gi, replacement: 'treatment-site inspections' },
      { pattern: /estate wiring safety audit/gi, replacement: 'SCADA electrical & OT safety audit' },
      { pattern: /estate wiring audit/gi, replacement: 'SCADA electrical & OT audit' },
      { pattern: /estate maintenance/gi, replacement: 'treatment plant maintenance' },
      { pattern: /estate team/gi, replacement: 'treatment plant operations team' },
      { pattern: /estate staff/gi, replacement: 'treatment plant staff' },
      { pattern: /every estate/gi, replacement: 'every treatment site' },
      { pattern: /Housing Register/g, replacement: 'Customer & Priority Services Register' },
      { pattern: /housing register/g, replacement: 'customer and priority services register' },
      { pattern: /Housing Portal/g, replacement: 'Water Operations Portal' },
      { pattern: /housing portal/g, replacement: 'water operations portal' },
      { pattern: /housing systems/gi, replacement: 'water billing and operations systems' },
      { pattern: /housing and repairs staff/gi, replacement: 'field network and treatment plant staff' },
      { pattern: /housing staff/gi, replacement: 'water operations staff' },
      { pattern: /community housing officers/gi, replacement: 'field water network engineers' },
      { pattern: /community housing/gi, replacement: 'field water network' },
      { pattern: /Tenant Contact Database/g, replacement: 'Customer Priority Services Database' },
      { pattern: /tenant contact database/g, replacement: 'customer priority services database' },
      { pattern: /tenant personal data/gi, replacement: 'customer and priority-services data' },
      { pattern: /tenant personal records/gi, replacement: 'customer and priority-services records' },
      { pattern: /tenant payment mandates/gi, replacement: 'customer water-billing mandates' },
      { pattern: /tenant payment records/gi, replacement: 'customer water-billing records' },
      { pattern: /tenant repair bookings/gi, replacement: 'burst-main and plant work orders' },
      { pattern: /tenant safeguarding/gi, replacement: 'essential-service continuity and priority customer care' },
      { pattern: /tenant databases/gi, replacement: 'customer billing and priority-services databases' },
      { pattern: /tenant database/gi, replacement: 'customer billing and priority-services database' },
      { pattern: /tenant records/gi, replacement: 'customer water-account records' },
      { pattern: /tenant registers/gi, replacement: 'priority-services customer registers' },
      { pattern: /tenant register/gi, replacement: 'priority-services customer register' },
      { pattern: /tenant data/gi, replacement: 'customer and OT operational data' },
      { pattern: /tenant addresses/gi, replacement: 'priority-services customer addresses' },
      { pattern: /tenant homes/gi, replacement: 'customer properties' },
      { pattern: /tenant clinic/gi, replacement: 'water-supply maintenance window' },
      { pattern: /tenant disruption/gi, replacement: 'water-supply disruption' },
      { pattern: /tenant accessibility/gi, replacement: 'customer portal accessibility' },
      { pattern: /tenant forms/gi, replacement: 'customer service forms' },
      { pattern: /tenant visits/gi, replacement: 'field water-meter visits' },
      { pattern: /vulnerable tenants/gi, replacement: 'priority-services water customers' },
      { pattern: /visually impaired tenants/gi, replacement: 'visually impaired water customers' },
      { pattern: /vulnerable-resident lists/gi, replacement: 'priority-services customer lists' },
      { pattern: /tenancy allocations/gi, replacement: 'supply-zone allocations' },
      { pattern: /residents'/gi, replacement: 'customers\'' },
      { pattern: /\btenants\b/gi, replacement: 'water customers' },
      { pattern: /safeguarding notes/gi, replacement: 'priority-services notes' },
      { pattern: /safeguarding files/gi, replacement: 'priority-services files' },
      { pattern: /safeguarding folders/gi, replacement: 'priority-services folders' },
      { pattern: /safeguarding/gi, replacement: 'essential-service priority care' },
      { pattern: /Repairs Portal/g, replacement: 'Plant Maintenance Portal' },
      { pattern: /repairs portal/g, replacement: 'plant maintenance portal' },
      { pattern: /repairs form/gi, replacement: 'leak-and-maintenance form' },
      { pattern: /boiler safety certificates/gi, replacement: 'pump and dosing safety certificates' },
      { pattern: /boiler safety checks/gi, replacement: 'pump and valve safety checks' },
      { pattern: /boiler inspection contract/gi, replacement: 'pump and valve maintenance contract' },
      { pattern: /boiler inspection jobs/gi, replacement: 'pump and valve inspection jobs' },
      { pattern: /boiler inspections/gi, replacement: 'pump and valve inspections' },
      { pattern: /boiler repair bookings/gi, replacement: 'treatment-plant pump work orders' },
      { pattern: /boiler checks/gi, replacement: 'pump safety checks' },
      { pattern: /boiler jobs/gi, replacement: 'pump maintenance jobs' },
      { pattern: /boiler calls/gi, replacement: 'urgent pump-fault calls' },
      { pattern: /boiler/gi, replacement: 'pumping station' },
      { pattern: /gas safety certificates/gi, replacement: 'water-dosing safety certificates' },
      { pattern: /gas safety/gi, replacement: 'dosing safety' },
      { pattern: /gas engineers/gi, replacement: 'valve and pump engineers' },
      { pattern: /Electrical Safety Certificates/g, replacement: 'SCADA & Plant Electrical Certificates' },
      { pattern: /electrical compliance auditors/gi, replacement: 'SCADA and plant safety auditors' },
      { pattern: /electrical compliance auditor/gi, replacement: 'SCADA and plant safety auditor' },
      { pattern: /electrical certificates/gi, replacement: 'SCADA safety certificates' },
      { pattern: /electrical auditors/gi, replacement: 'plant safety auditors' },
      { pattern: /electrical safety/gi, replacement: 'plant electrical & OT safety' },
      { pattern: /heating, electrical, roofing, and digital contractors/gi, replacement: 'pump, SCADA electrical, reservoir, and portal contractors' },
      { pattern: /heating, electrical, grounds, and repairs contractors/gi, replacement: 'pump, SCADA electrical, reservoir, and network contractors' },
      { pattern: /heating and roofing repairs/gi, replacement: 'pump and reservoir maintenance' },
      { pattern: /heating repairs during a cold snap/gi, replacement: 'burst-main repairs during a winter freeze' },
      { pattern: /winter heating calls/gi, replacement: 'winter burst-main calls' },
      { pattern: /heating bookings/gi, replacement: 'pumping-station repairs' },
      { pattern: /heating repairs/gi, replacement: 'pumping-station repairs' },
      { pattern: /storm-repairs contract/gi, replacement: 'storm-flood reservoir contract' },
      { pattern: /another storm hits next winter/gi, replacement: 'another heavy winter storm hits next year' },
      { pattern: /roofing contractor/gi, replacement: 'reservoir civil contractor' },
      { pattern: /roofer's/gi, replacement: 'contractor\'s' },
      { pattern: /home repairs/gi, replacement: 'water-network and plant repairs' },
      { pattern: /home visits/gi, replacement: 'field site visits' },
      { pattern: /repairs and housing databases/gi, replacement: 'plant maintenance and customer databases' },
      { pattern: /repairs and tenant contact systems/gi, replacement: 'plant maintenance and customer contact systems' },
      { pattern: /repairs engineers/gi, replacement: 'field water engineers' },
      { pattern: /repairs web form/gi, replacement: 'leak-reporting web form' },
      { pattern: /repairs contractors/gi, replacement: 'water-infrastructure contractors' },
      { pattern: /maintenance contractors/gi, replacement: 'water-plant contractors' },
      { pattern: /maintenance contractor/gi, replacement: 'water-plant contractor' },
      { pattern: /maintenance suppliers/gi, replacement: 'OT and plant suppliers' },
      { pattern: /maintenance firms/gi, replacement: 'OT and plant suppliers' },
      { pattern: /maintenance jobs/gi, replacement: 'plant maintenance jobs' },
      { pattern: /repairs/gi, replacement: 'plant maintenance' },
      { pattern: /repair/gi, replacement: 'plant fix' },

      // SVL logistics & freight vocabulary -> Cambrian Water utility & OT vocabulary
      { pattern: /Warehouse Stock Bot/g, replacement: 'Plant Spares Bot' },
      { pattern: /Warehouse Stock/g, replacement: 'Plant Spares' },
      { pattern: /Warehouse Ops/g, replacement: 'Treatment Plant Ops' },
      { pattern: /Shared Warehouse Tablets/g, replacement: 'Shared Treatment Plant Tablets' },
      { pattern: /\bWarehouse\b/g, replacement: 'Plant Stores' },
      { pattern: /\bwarehouse\b/g, replacement: 'plant stores' },

      { pattern: /Dispatch Rota Bot/g, replacement: 'Control Room Rota Bot' },
      { pattern: /Dispatch Coordinator/g, replacement: 'Control Room Coordinator' },
      { pattern: /Dispatch staff/g, replacement: 'Control Centre staff' },
      { pattern: /Finance to Dispatch/g, replacement: 'Finance to Control Operations' },
      { pattern: /freight dispatches/g, replacement: 'water-network work orders' },
      { pattern: /dispatch servers/g, replacement: 'control-centre scheduling servers' },
      { pattern: /dispatch systems/g, replacement: 'control-centre scheduling systems' },
      { pattern: /dispatch calls/g, replacement: 'control-desk calls' },
      { pattern: /dispatch queue/g, replacement: 'control-desk queue' },
      { pattern: /dispatch tools/g, replacement: 'water operations tools' },
      { pattern: /dispatch rota/g, replacement: 'control-room shift rota' },
      { pattern: /dispatch desk/g, replacement: 'control desk' },
      { pattern: /dispatch terminal/g, replacement: 'control-room terminal' },
      { pattern: /dispatch week/g, replacement: 'storm-response week' },
      { pattern: /afternoon dispatches/g, replacement: 'afternoon plant handovers' },
      { pattern: /afternoon dispatch/g, replacement: 'afternoon plant handover' },
      { pattern: /\bDispatch\b/g, replacement: 'Control Ops' },
      { pattern: /\bdispatch\b/g, replacement: 'control ops' },

      { pattern: /Delivery Drivers/g, replacement: 'Field Water Technicians' },
      { pattern: /Delivery Driver/g, replacement: 'Field Water Technician' },
      { pattern: /delivery drivers/g, replacement: 'field water technicians' },
      { pattern: /delivery driver/g, replacement: 'field water technician' },
      { pattern: /Drivers Without Work Phones/g, replacement: 'Field Technicians Without Work Phones' },
      { pattern: /driver payroll/gi, replacement: 'field technician payroll' },
      { pattern: /driver accounts/gi, replacement: 'field technician accounts' },
      { pattern: /driver logins/gi, replacement: 'field technician logins' },
      { pattern: /Driver Portal/g, replacement: 'Field Operations Portal' },
      { pattern: /\bDrivers\b/g, replacement: 'Field Technicians' },
      { pattern: /\bDriver\b/g, replacement: 'Field Technician' },
      { pattern: /\bdriver's\b/g, replacement: 'field technician\'s' },
      { pattern: /\bdrivers\b/g, replacement: 'field technicians' },
      { pattern: /\bdriver\b/g, replacement: 'field technician' },

      { pattern: /Depot Team Lead/g, replacement: 'Treatment Works Lead' },
      { pattern: /Depot Manager/g, replacement: 'Treatment Works Manager' },
      { pattern: /depot managers/gi, replacement: 'treatment works managers' },
      { pattern: /Depot Operations/g, replacement: 'Treatment Plant Operations' },
      { pattern: /Depot to Sales/g, replacement: 'Treatment Ops to Customer Services' },
      { pattern: /regional depots/g, replacement: 'regional treatment plants' },
      { pattern: /all four depots/g, replacement: 'all four regional hubs' },
      { pattern: /four depots/g, replacement: 'four regional hubs' },
      { pattern: /4 depots/g, replacement: '4 regional hubs' },
      { pattern: /depot finance bots/g, replacement: 'regional billing bots' },
      { pattern: /depot tablets/gi, replacement: 'treatment-plant tablets' },
      { pattern: /depot devices/gi, replacement: 'treatment-plant devices' },
      { pattern: /depot accounts/gi, replacement: 'treatment-site accounts' },
      { pattern: /depot PCs/gi, replacement: 'control-room PCs' },
      { pattern: /depot script/gi, replacement: 'plant-ops script' },
      { pattern: /\bDepots\b/g, replacement: 'Treatment Sites' },
      { pattern: /\bDepot\b/g, replacement: 'Treatment Site' },
      { pattern: /\bdepots\b/g, replacement: 'treatment sites' },
      { pattern: /\bdepot\b/g, replacement: 'treatment site' },

      { pattern: /freight-billing/g, replacement: 'water-billing' },
      { pattern: /freight billing/g, replacement: 'water customer billing' },
      { pattern: /freight payments/g, replacement: 'plant supplier payments' },
      { pattern: /freight delivery/g, replacement: 'scheduled chemical delivery' },
      { pattern: /freight deliveries/g, replacement: 'scheduled plant deliveries' },
      { pattern: /freight invoices/g, replacement: 'plant contractor invoices' },
      { pattern: /freight firm/gi, replacement: 'water utility' },
      { pattern: /freight domain/gi, replacement: 'pump supplier domain' },
      { pattern: /freight and customer database/g, replacement: 'water-network and customer database' },
      { pattern: /Freight/g, replacement: 'Water Operations' },
      { pattern: /\bfreight\b/g, replacement: 'water operations' },

      { pattern: /pallet wrap or labels/g, replacement: 'filter cartridges or dosing reagents' },
      { pattern: /pallet order/g, replacement: 'plant spares order' },
      { pattern: /\bpallets\b/g, replacement: 'filter spares' },
      { pattern: /\bpallet\b/g, replacement: 'spares' },

      { pattern: /parcel loading/g, replacement: 'water-sampling logging' },
      { pattern: /parcel scanning/g, replacement: 'meter and plant check logging' },
      { pattern: /parcel scans/g, replacement: 'live plant check logs' },
      { pattern: /parcel labels/g, replacement: 'water-sample labels' },
      { pattern: /\bparcels\b/g, replacement: 'water samples' },
      { pattern: /\bparcel\b/g, replacement: 'water sample' },

      { pattern: /delivery manifests/g, replacement: 'plant maintenance schedules' },
      { pattern: /delivery lists/g, replacement: 'daily sampling schedules' },
      { pattern: /delivery list/g, replacement: 'daily sampling schedule' },
      { pattern: /delivery check/g, replacement: 'supply-continuity check' },
      { pattern: /delivery delays/g, replacement: 'essential-service delays' },
      { pattern: /everyday deliveries/g, replacement: 'essential clean-water operations' },
      { pattern: /morning deliveries/g, replacement: 'morning plant checks' },
      { pattern: /real deliveries/g, replacement: 'scheduled plant operations' },
      { pattern: /cancel deliveries/gi, replacement: 'interrupt plant maintenance' },
      { pattern: /\bdeliveries\b/g, replacement: 'essential water services' },
      { pattern: /\bdelivery\b/g, replacement: 'water service' },

      { pattern: /Commercial Sales/g, replacement: 'Customer Services' },
      { pattern: /\bSales\b/g, replacement: 'Customer Services' },
      { pattern: /cyber insurer/g, replacement: 'NIS Regulations 2018 assessor' },
      { pattern: /company's insurer/g, replacement: 'board and NIS Regulations 2018 assessors' },
      { pattern: /\binsurers\b/g, replacement: 'NIS assessors' },
      { pattern: /\binsurer\b/g, replacement: 'NIS assessor' },

      // Staff counts (120 / 600 / 1,200 -> 2,500; 135 -> 2,540; 112/120 -> 2,340/2,500; final 8 -> final 160)
      { pattern: /\b112 of 120\b/g, replacement: '2,340 of 2,500' },
      { pattern: /\b112\/120\b/g, replacement: '2,340/2,500' },
      { pattern: /\b112 enrolled\b/g, replacement: '2,340 enrolled' },
      { pattern: /for the 112\b/g, replacement: 'for the 2,340' },
      { pattern: /final 8\b/g, replacement: 'final 160' },
      { pattern: /remaining 8\b/g, replacement: 'remaining 160' },
      { pattern: /\b8 remaining\b/g, replacement: '160 remaining' },
      { pattern: /\b8 staff still\b/g, replacement: '160 staff still' },
      { pattern: /\b8 have not\b/g, replacement: '160 have not' },
      { pattern: /\blast 8\b/g, replacement: 'last 160' },
      { pattern: /\bEight unprotected\b/g, replacement: 'One hundred and sixty unprotected' },
      { pattern: /\bEight staff\b/g, replacement: 'One hundred and sixty staff' },
      { pattern: /\b120 staff\b/g, replacement: '2,500 staff' },
      { pattern: /\b120 accounts\b/g, replacement: '2,500 accounts' },
      { pattern: /\b600 staff\b/g, replacement: '2,500 staff' },
      { pattern: /\b600 accounts\b/g, replacement: '2,500 accounts' },
      { pattern: /\b1,200 staff\b/g, replacement: '2,500 staff' },
      { pattern: /\b1,200 accounts\b/g, replacement: '2,500 accounts' },
      { pattern: /\b570 payments\b/g, replacement: '2,470 water-utility' },
      { pattern: /all 120\b/g, replacement: 'all 2,500' },
      { pattern: /All 120\b/g, replacement: 'All 2,500' },
      { pattern: /all 600\b/g, replacement: 'all 2,500' },
      { pattern: /All 600\b/g, replacement: 'All 2,500' },
      { pattern: /all 1,200\b/g, replacement: 'all 2,500' },
      { pattern: /All 1,200\b/g, replacement: 'All 2,500' },
      { pattern: /all 135\b/g, replacement: 'all 2,540' },
      { pattern: /All 135\b/g, replacement: 'All 2,540' },
      { pattern: /\b135 staff\b/g, replacement: '2,540 staff' },
      { pattern: /\b135 accounts\b/g, replacement: '2,540 accounts' },
      { pattern: /\b15 automated apps\b/g, replacement: '40 automated apps' },
      { pattern: /\b15 apps\b/g, replacement: '40 apps' },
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

  // 5-person team specialization (Cambrian Water: Bethan, Tomos, Farah, Liam, Gareth OT)
  if (company.team.length >= 5) {
    let memberIndex = 0;
    if (missionId === 2 || missionId === 5) {
      memberIndex = 3; // Threat Detection Lead (Liam O'Connor)
    } else if (missionId === 4 || missionId === 8 || missionId === 9) {
      memberIndex = 1; // Helpdesk Security Lead (Tomos Lloyd)
    } else if (missionId === 14 || missionId === 11) {
      memberIndex = 2; // Identity Engineer (Farah Aziz)
    } else if (missionId === 10 || missionId === 12) {
      memberIndex = 4; // OT Security Engineer (Gareth Pugh)
    } else {
      memberIndex = 0; // Senior IAM Analyst (Bethan Evans)
    }
    const chosen = company.team[memberIndex] || company.team[0];
    return {
      leadHelperFullName: chosen.name,
      leadHelperFirstName: chosen.name.split(' ')[0],
      leadHelperRole: chosen.role,
    };
  }

  // 4-person team specialization (e.g. North Quay Payments: Hannah, Dev, Callum, Priya)
  if (company.team.length >= 4) {
    let memberIndex = 0;
    if (missionId === 2 || missionId === 5) {
      memberIndex = 3; // Detection Analyst (Priya Nair)
    } else if (missionId === 4 || missionId === 8 || missionId === 9) {
      memberIndex = 1; // Service Desk Analyst (Dev Malik)
    } else if (missionId === 14 || missionId === 11 || missionId === 12) {
      memberIndex = 2; // Identity Engineer (Callum Ward)
    } else {
      memberIndex = 0; // Identity Analyst (Hannah Reid)
    }
    const chosen = company.team[memberIndex] || company.team[0];
    return {
      leadHelperFullName: chosen.name,
      leadHelperFirstName: chosen.name.split(' ')[0],
      leadHelperRole: chosen.role,
    };
  }

  // For 2-member teams, helpdesk-focused missions (Mission 3 / id 4) use the 2nd team member (e.g. Nadia Khan)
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
  const extraReqIds =
    company.id === 'cambrian-water' ? CAMBRIAN_EXTRA_REQUEST_IDS_BY_MISSION[mission.id] || [] : [];
  let briefing = reskinText(mission.briefing, company, opts);
  if (extraReqIds.length > 0) {
    briefing = briefing.replace(/\bfive\b/i, (m) => (m[0] === 'F' ? 'Six' : 'six'));
    briefing += ' Includes an extra Operational Technology (OT) & NIS Regulations 2018 escalation.';
  }
  const reskinned: Mission = {
    ...mission,
    title: reskinText(mission.title, company, opts),
    shortTitle: reskinText(mission.shortTitle, company, opts),
    compactTitle: reskinText(mission.compactTitle, company, opts),
    threatLabel: reskinText(mission.threatLabel, company, opts),
    stakes: reskinText(mission.stakes, company, opts),
    boardExpects: reskinText(mission.boardExpects, company, opts),
    briefing,
    closing: reskinText(mission.closing, company, opts),
    requestIds: extraReqIds.length > 0 ? [...mission.requestIds, ...extraReqIds] : mission.requestIds,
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
        request.escalation.affectedIdentities === 120 ||
        (request.escalation.affectedIdentities === 600 && company.id !== 'taff-vale-housing') ||
        (request.escalation.affectedIdentities === 1200 && company.id === 'cambrian-water')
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
    area.affectedIdentities === 120 ||
    (area.affectedIdentities === 600 && company.id !== 'taff-vale-housing') ||
    (area.affectedIdentities === 1200 && company.id === 'cambrian-water')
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
