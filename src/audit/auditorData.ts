import type {
  AuditDataset,
  AuditFinding,
  BaselineDiffSummary,
  ControlMapping,
} from './types';

const OWASP_CITE =
  'OWASP Top 10 for Agentic Applications for 2026 (published 9 December 2025)';
const NIST_CITE = 'NIST NCCoE AI Agent Identity Concept Paper (Feb 2026)';
const CE_CITE =
  'NCSC Requirements for IT Infrastructure v3.3 / IASME Danzell (effective 27 April 2026)';

function owasp(control_id: string, control_name: string): ControlMapping {
  return {
    framework: 'OWASP Top 10 for Agentic Applications for 2026',
    control_id,
    control_name,
    citation: OWASP_CITE,
  };
}

function nist(control_name: string): ControlMapping {
  return {
    framework: 'NIST NCCoE Software and AI Agent Identity and Authorization',
    control_id: 'Thematic Capability Area',
    control_name,
    citation: NIST_CITE,
  };
}

function cyberEssentials(control_name: string): ControlMapping {
  return {
    framework: 'UK Cyber Essentials',
    control_id: 'Technical Control',
    control_name,
    citation: CE_CITE,
  };
}

const DEMO_FINDINGS: AuditFinding[] = [
  {
    finding_id: 'FND-NHI-001-b0b07f905f1f',
    rule_id: 'NHI-001',
    remediation_id: 'REM-001',
    pack: 'nhi',
    severity: 'CRITICAL',
    category: 'Agent & Delegation Escalation',
    title: 'Transitive / Inherited High-Privilege Escalation Chain',
    subject_id: '40000000-0000-4000-8000-000000000001',
    subject_name: 'Invoice Triage Copilot Blueprint',
    subject_type: 'AgentBlueprint',
    summary:
      'Invoice Triage Copilot Blueprint (Unverified) can reach Tier 0 permission(s) [Mail.ReadWrite, RoleManagement.ReadWrite.Directory] via a 2-hop transitive delegation chain, enabling inherited privilege escalation.',
    plain_english_risk:
      'Because this unverified AI agent delegates through Parent Automation Hub SP, a prompt injection in an incoming invoice can abuse inherited directory-admin and mailbox write rights.',
    plain_english_fix:
      'Break the delegation link to the shared automation hub and give the invoice copilot its own narrowly scoped, mailbox-restricted permission.',
    attack_path: [
      'Invoice Triage Copilot Blueprint',
      'Parent Automation Hub SP',
      'Microsoft Graph (Mail.ReadWrite, RoleManagement.ReadWrite.Directory)',
    ],
    evidence: {
      bridge_principal_ids: ['20000000-0000-4000-8000-000000000002'],
      entry_trust_tier: 'Unverified',
      hop_count: 2,
      reached_permissions: ['Mail.ReadWrite', 'RoleManagement.ReadWrite.Directory'],
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      owasp('ASI08', 'Cascading Failures'),
      nist('Scoped Authorization & Delegation'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-NHI-001-5718698cd5c4',
    rule_id: 'NHI-001',
    remediation_id: 'REM-001',
    pack: 'nhi',
    severity: 'CRITICAL',
    category: 'Agent & Delegation Escalation',
    title: 'Transitive / Inherited High-Privilege Escalation Chain',
    subject_id: '40000000-0000-4000-8000-000000000002',
    subject_name: 'Autonomous Procurement Agent',
    subject_type: 'AgentBlueprint',
    summary:
      'Autonomous Procurement Agent (Unverified) can reach Tier 0 permission(s) [Mail.ReadWrite, RoleManagement.ReadWrite.Directory] via a 3-hop transitive delegation chain, enabling inherited privilege escalation.',
    plain_english_risk:
      'This autonomous agent inherits rights two steps up the chain, letting a compromised supplier message silently escalate to tenant-wide role management.',
    plain_english_fix:
      'Decouple the procurement agent from the invoice blueprint and strip Tier 0 permissions from the parent automation hub.',
    attack_path: [
      'Autonomous Procurement Agent',
      'Invoice Triage Copilot Blueprint',
      'Parent Automation Hub SP',
      'Microsoft Graph (Mail.ReadWrite, RoleManagement.ReadWrite.Directory)',
    ],
    evidence: {
      bridge_principal_ids: [
        '20000000-0000-4000-8000-000000000002',
        '40000000-0000-4000-8000-000000000001',
      ],
      entry_trust_tier: 'Unverified',
      hop_count: 3,
      reached_permissions: ['Mail.ReadWrite', 'RoleManagement.ReadWrite.Directory'],
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      owasp('ASI08', 'Cascading Failures'),
      nist('Scoped Authorization & Delegation'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-NHI-002-af7b512b66fd',
    rule_id: 'NHI-002',
    remediation_id: 'REM-002',
    pack: 'nhi',
    severity: 'CRITICAL',
    category: 'Privilege & OAuth Consent',
    title: 'Unverified Publisher with Tenant-Wide Sensitive OAuth Consent',
    subject_id: '20000000-0000-4000-8000-000000000003',
    subject_name: 'Cymru Cloud Widgets Connector',
    subject_type: 'ServicePrincipal',
    summary:
      'Unverified principal Cymru Cloud Widgets Connector holds tenant-wide (AllPrincipals) OAuth2 consent for sensitive scope(s): Directory.Read.All, Files.Read.All, Mail.ReadWrite.',
    plain_english_risk:
      'An external unverified connector can read all SharePoint files and read or edit mail across every employee account without per-user approval.',
    plain_english_fix:
      'Revoke the AllPrincipals OAuth2 grant immediately, verify the publisher out of band, and re-consent only to named pilot users with minimal scopes.',
    attack_path: [
      'Cymru Cloud Widgets Connector',
      'Microsoft Graph [AllPrincipals] (Directory.Read.All, Files.Read.All, Mail.ReadWrite)',
    ],
    evidence: {
      app_owner_organization_id: '99999999-8888-4777-8666-555555555555',
      client_id: '20000000-0000-4000-8000-000000000003',
      grant_id: '50000000-0000-4000-8000-000000000001',
      grant_ids: ['50000000-0000-4000-8000-000000000001'],
      matched_scopes: ['Directory.Read.All', 'Files.Read.All', 'Mail.ReadWrite'],
      resource_id: '20000000-0000-4000-8000-000000000001',
    },
    control_mappings: [
      owasp('ASI04', 'Agentic Supply Chain Vulnerabilities'),
      owasp('ASI03', 'Identity and Privilege Abuse'),
      nist('Scoped Authorization & Delegation'),
      cyberEssentials('User access control'),
      cyberEssentials('Secure configuration'),
    ],
  },
  {
    finding_id: 'FND-NHI-002-b9a689a59a84',
    rule_id: 'NHI-002',
    remediation_id: 'REM-002',
    pack: 'nhi',
    severity: 'CRITICAL',
    category: 'Privilege & OAuth Consent',
    title: 'Unverified Publisher with Tenant-Wide Sensitive OAuth Consent',
    subject_id: '40000000-0000-4000-8000-000000000003',
    subject_name: 'Shadow Support Triage Agent',
    subject_type: 'AgentBlueprint',
    summary:
      'Unverified principal Shadow Support Triage Agent holds tenant-wide (AllPrincipals) OAuth2 consent for sensitive scope(s): Files.Read.All, Mail.Read.',
    plain_english_risk:
      'A shadow AI triage agent was granted access to every mailbox and file library in the company without publisher verification or security sign-off.',
    plain_english_fix:
      'Revoke the tenant-wide OAuth2 grant and disable the unapproved shadow agent until IT governance approves a scoped replacement.',
    attack_path: [
      'Shadow Support Triage Agent',
      'Microsoft Graph [AllPrincipals] (Files.Read.All, Mail.Read)',
    ],
    evidence: {
      app_owner_organization_id: null,
      client_id: '40000000-0000-4000-8000-000000000003',
      grant_id: '50000000-0000-4000-8000-000000000002',
      grant_ids: ['50000000-0000-4000-8000-000000000002'],
      matched_scopes: ['Files.Read.All', 'Mail.Read'],
      resource_id: '20000000-0000-4000-8000-000000000001',
    },
    control_mappings: [
      owasp('ASI04', 'Agentic Supply Chain Vulnerabilities'),
      owasp('ASI03', 'Identity and Privilege Abuse'),
      nist('Scoped Authorization & Delegation'),
      cyberEssentials('User access control'),
      cyberEssentials('Secure configuration'),
    ],
  },
  {
    finding_id: 'FND-NHI-003-d9aa6dce7c38',
    rule_id: 'NHI-003',
    remediation_id: 'REM-003',
    pack: 'nhi',
    severity: 'CRITICAL',
    category: 'Privilege & OAuth Consent',
    title: 'Direct Over-Privileged Application Permission on NHI',
    subject_id: '20000000-0000-4000-8000-000000000002',
    subject_name: 'Parent Automation Hub SP',
    subject_type: 'ServicePrincipal',
    summary:
      'Parent Automation Hub SP holds direct Tier 0 application permission(s): Mail.ReadWrite, RoleManagement.ReadWrite.Directory.',
    plain_english_risk:
      'Any script or child agent running through this hub can promote itself to Global Administrator or silently read and send company email without a signed-in user.',
    plain_english_fix:
      'Remove RoleManagement.ReadWrite.Directory and Mail.ReadWrite from the shared hub, and split automation workloads into isolated least-privilege identities.',
    attack_path: [
      'Parent Automation Hub SP',
      'Microsoft Graph (Mail.ReadWrite, RoleManagement.ReadWrite.Directory)',
    ],
    evidence: {
      assignment_ids: [
        '60000000-0000-4000-8000-000000000002',
        '60000000-0000-4000-8000-000000000001',
      ],
      resource_id: '20000000-0000-4000-8000-000000000001',
      tier0_roles: ['Mail.ReadWrite', 'RoleManagement.ReadWrite.Directory'],
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      owasp('ASI02', 'Tool Misuse and Exploitation'),
      nist('Scoped Authorization & Delegation'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-NHI-003-305ca9dc66e2',
    rule_id: 'NHI-003',
    remediation_id: 'REM-003',
    pack: 'nhi',
    severity: 'CRITICAL',
    category: 'Privilege & OAuth Consent',
    title: 'Direct Over-Privileged Application Permission on NHI',
    subject_id: '20000000-0000-4000-8000-000000000004',
    subject_name: 'Legacy ERP Directory Sync',
    subject_type: 'ServicePrincipal',
    summary:
      'Legacy ERP Directory Sync holds direct Tier 0 application permission(s): Directory.ReadWrite.All.',
    plain_english_risk:
      'An ageing ERP connector can rewrite users, groups, and directory configuration across the whole tenant if its static secret is leaked.',
    plain_english_fix:
      'Remove Directory.ReadWrite.All and replace it with read-only or narrowly scoped attribute permissions.',
    attack_path: [
      'Legacy ERP Directory Sync',
      'Microsoft Graph (Directory.ReadWrite.All)',
    ],
    evidence: {
      assignment_ids: ['60000000-0000-4000-8000-000000000003'],
      resource_id: '20000000-0000-4000-8000-000000000001',
      tier0_roles: ['Directory.ReadWrite.All'],
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      owasp('ASI02', 'Tool Misuse and Exploitation'),
      nist('Scoped Authorization & Delegation'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-CA-001-332614bcbcd4',
    rule_id: 'CA-001',
    remediation_id: 'REM-CA-001',
    pack: 'ca',
    severity: 'CRITICAL',
    category: 'Conditional Access & Auth Hygiene',
    title: 'Legacy Authentication Not Blocked or Missing Baseline MFA Policy',
    subject_id: '11111111-2222-4333-8444-555555555555',
    subject_name: 'Severn Valley Logistics Ltd',
    subject_type: 'ConditionalAccessPolicy',
    summary:
      'Tenant Severn Valley Logistics Ltd has Conditional Access baseline coverage gap(s): no enabled Conditional Access policy blocks legacy authentication protocols (exchangeActiveSync and other).',
    plain_english_risk:
      'Attackers can password-spray legacy protocols like IMAP, POP, or Basic Auth to bypass MFA completely.',
    plain_english_fix:
      'Deploy a Conditional Access policy blocking legacy authentication in report-only mode with break-glass exclusions, verify logs, then enforce.',
    attack_path: [],
    evidence: {
      baseline_mfa_enforced: true,
      enabled_policies: 1,
      gaps: [
        'no enabled Conditional Access policy blocks legacy authentication protocols (exchangeActiveSync and other)',
      ],
      legacy_auth_blocked: false,
      security_defaults_enabled: false,
      total_policies: 2,
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      nist('Authentication & Credential Hygiene'),
      cyberEssentials('User access control'),
      cyberEssentials('Secure configuration'),
    ],
  },
  {
    finding_id: 'FND-GRP-001-531913b47cee',
    rule_id: 'GRP-001',
    remediation_id: 'REM-GRP-001',
    pack: 'groups',
    severity: 'CRITICAL',
    category: 'Groups & Hybrid Governance',
    title: 'Nested Group Privilege Escalation',
    subject_id: '10000000-0000-4000-8000-000000000008',
    subject_name: 'External Freight Contractor',
    subject_type: 'HumanUser',
    summary:
      'External Freight Contractor (Guest) inherits privileged entitlement(s) [Application Administrator] across 2 nested security group hops, obscuring effective administrative access.',
    plain_english_risk:
      'An external guest contractor quietly holds Entra Application Administrator powers via nested IT support groups, allowing them to add secrets to privileged apps.',
    plain_english_fix:
      'Remove SG-Hybrid-IT-Support from SG-Role-AppAdmins and restrict privileged role groups to verified internal staff behind PIM.',
    attack_path: [
      'External Freight Contractor',
      'SG-Hybrid-IT-Support',
      'SG-Role-AppAdmins',
      'Entra Directory Role (Application Administrator)',
    ],
    evidence: {
      group_hops: 2,
      hop_count: 3,
      nested_group_ids: [
        '50000000-0000-4000-8000-000000000001',
        '50000000-0000-4000-8000-000000000002',
      ],
      principal_subtype: 'Guest',
      reached_privileges: ['Application Administrator'],
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      owasp('ASI08', 'Cascading Failures'),
      nist('Scoped Authorization & Delegation'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-PIM-001-a9c89755e664',
    rule_id: 'PIM-001',
    remediation_id: 'REM-PIM-001',
    pack: 'pim',
    severity: 'CRITICAL',
    category: 'Privileged Access & PIM',
    title: 'Standing Permanent Active Privileged Directory Role Assignment',
    subject_id: '10000000-0000-4000-8000-000000000001',
    subject_name: 'Operations Global Admin',
    subject_type: 'HumanUser',
    summary:
      'Operations Global Admin holds permanent standing active assignment(s) to privileged role(s) [Global Administrator] instead of just-in-time PIM eligibility.',
    plain_english_risk:
      'Permanent Global Administrator rights mean a stolen session cookie gives an attacker immediate full tenant control without an activation challenge.',
    plain_english_fix:
      'Convert the standing role to time-bound PIM eligibility requiring phishing-resistant MFA, justification, and peer approval.',
    attack_path: [
      'Operations Global Admin',
      'Entra Directory Role (Global Administrator)',
    ],
    evidence: {
      assignment_ids: ['ra-0001'],
      assignment_kind: 'active',
      is_break_glass: false,
      role_definition_ids: ['62e90394-69f5-4237-9190-012177145e10'],
      standing_roles: ['Global Administrator'],
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      nist('Scoped Authorization & Delegation'),
      nist('Auditability & Human Oversight'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-PIM-001-4acf8a61943d',
    rule_id: 'PIM-001',
    remediation_id: 'REM-PIM-001',
    pack: 'pim',
    severity: 'CRITICAL',
    category: 'Privileged Access & PIM',
    title: 'Standing Permanent Active Privileged Directory Role Assignment',
    subject_id: '10000000-0000-4000-8000-000000000009',
    subject_name: 'Application Platform Admin',
    subject_type: 'HumanUser',
    summary:
      'Application Platform Admin holds permanent standing active assignment(s) to privileged role(s) [Application Administrator] instead of just-in-time PIM eligibility.',
    plain_english_risk:
      'Always-on Application Administrator access lets a compromised workstation mint credentials on any enterprise app or AI agent.',
    plain_english_fix:
      'Replace the permanent assignment with just-in-time PIM eligibility capped at 4 hours.',
    attack_path: [
      'Application Platform Admin',
      'Entra Directory Role (Application Administrator)',
    ],
    evidence: {
      assignment_ids: ['ra-0002'],
      assignment_kind: 'active',
      is_break_glass: false,
      role_definition_ids: ['9b895d92-2cd3-44c7-9d02-a6ac2d5ea5c3'],
      standing_roles: ['Application Administrator'],
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      nist('Scoped Authorization & Delegation'),
      nist('Auditability & Human Oversight'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-PIM-003-7e9339bf37b7',
    rule_id: 'PIM-003',
    remediation_id: 'REM-PIM-003',
    pack: 'pim',
    severity: 'CRITICAL',
    category: 'Privileged Access & PIM',
    title: 'Global Administrator Count Out of Bounds or Break-Glass Hygiene Failure',
    subject_id: '10000000-0000-4000-8000-000000000006',
    subject_name: 'Emergency Break-Glass 01',
    subject_type: 'HumanUser',
    summary:
      'Break-glass emergency account Emergency Break-Glass 01 (breakglass.01@severnvalleylogistics.example) has hygiene failure(s): break-glass account is on-premises synced instead of cloud-only; break-glass account lacks phishing-resistant MFA (FIDO2, passkey, or certificate).',
    plain_english_risk:
      'An AD-synced break-glass account relying on SMS can be hijacked from on-premises AD or SIM-swap attacks, or fail during an on-prem outage.',
    plain_english_fix:
      'Replace with two cloud-only break-glass accounts protected by hardware FIDO2 security keys stored in separate tamper-evident safes.',
    attack_path: [],
    evidence: {
      account_enabled: true,
      check_type: 'break_glass_hygiene',
      fido2_registered: false,
      issues: [
        'break-glass account is on-premises synced instead of cloud-only',
        'break-glass account lacks phishing-resistant MFA (FIDO2, passkey, or certificate)',
      ],
      methods_registered: ['sms'],
      on_premises_sync_enabled: true,
      user_principal_name: 'breakglass.01@severnvalleylogistics.example',
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      owasp('ASI08', 'Cascading Failures'),
      nist('Auditability & Human Oversight'),
      cyberEssentials('User access control'),
      cyberEssentials('Secure configuration'),
    ],
  },
  {
    finding_id: 'FND-NHI-004-69520464656a',
    rule_id: 'NHI-004',
    remediation_id: 'REM-004',
    pack: 'nhi',
    severity: 'HIGH',
    category: 'Lifecycle & Ownership',
    title: 'Orphaned High-Privilege Non-Human Identity',
    subject_id: '20000000-0000-4000-8000-000000000004',
    subject_name: 'Legacy ERP Directory Sync',
    subject_type: 'ServicePrincipal',
    summary:
      'Legacy ERP Directory Sync holds sensitive permission(s) [Directory.ReadWrite.All] but all listed owners are disabled.',
    plain_english_risk:
      'Nobody active in the company receives rotation reminders or access review prompts for this highly privileged integration.',
    plain_english_fix:
      'Assign an active human owner, remove the disabled leaver account, and schedule a formal retirement review.',
    attack_path: [],
    evidence: {
      disabled_owner_ids: ['10000000-0000-4000-8000-000000000005'],
      listed_owner_ids: ['10000000-0000-4000-8000-000000000005'],
      privileged_permissions: ['Directory.ReadWrite.All'],
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      owasp('ASI10', 'Rogue Agents'),
      nist('Agent Identification & Lifecycle'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-NHI-004-f9b2ad573790',
    rule_id: 'NHI-004',
    remediation_id: 'REM-004',
    pack: 'nhi',
    severity: 'HIGH',
    category: 'Lifecycle & Ownership',
    title: 'Orphaned High-Privilege Non-Human Identity',
    subject_id: '30000000-0000-4000-8000-000000000001',
    subject_name: 'Data Warehouse Pipeline MI',
    subject_type: 'ManagedIdentity',
    summary:
      'Data Warehouse Pipeline MI holds sensitive permission(s) [Application.ReadWrite.All] but no active human owners are assigned.',
    plain_english_risk:
      'This Azure Managed Identity can modify any Entra app registration, yet no active steward is accountable for its lifecycle.',
    plain_english_fix:
      'Assign a named platform owner and include the managed identity in quarterly privileged access reviews.',
    attack_path: [],
    evidence: {
      disabled_owner_ids: [],
      listed_owner_ids: [],
      privileged_permissions: ['Application.ReadWrite.All'],
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      owasp('ASI10', 'Rogue Agents'),
      nist('Agent Identification & Lifecycle'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-NHI-005-874b29bd6cd9',
    rule_id: 'NHI-005',
    remediation_id: 'REM-005',
    pack: 'nhi',
    severity: 'HIGH',
    category: 'Agent & Delegation Escalation',
    title: 'Autonomous AI Agent Without Human Sponsor or Owner',
    subject_id: '40000000-0000-4000-8000-000000000002',
    subject_name: 'Autonomous Procurement Agent',
    subject_type: 'AgentBlueprint',
    summary:
      'Autonomous AI agent Autonomous Procurement Agent (bp-procure-002) executes without an active human sponsor or active human owner.',
    plain_english_risk:
      'An autonomous purchasing agent acts in the tenant with no accountable human sponsor to approve changes, receive alerts, or hit a kill switch.',
    plain_english_fix:
      'Assign an active human sponsor and technical owner before permitting autonomous execution.',
    attack_path: [],
    evidence: {
      active_owners: [],
      active_sponsors: [],
      autonomous_execution: true,
      blueprint_id: 'bp-procure-002',
    },
    control_mappings: [
      owasp('ASI09', 'Human-Agent Trust Exploitation'),
      owasp('ASI10', 'Rogue Agents'),
      nist('Auditability & Human Oversight'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-NHI-006-f1d1de174894',
    rule_id: 'NHI-006',
    remediation_id: 'REM-006',
    pack: 'nhi',
    severity: 'HIGH',
    category: 'Agent & Delegation Escalation',
    title: 'Multi-Hop Agent Blueprint Delegation Sprawl',
    subject_id: '40000000-0000-4000-8000-000000000002',
    subject_name: 'Autonomous Procurement Agent',
    subject_type: 'AgentBlueprint',
    summary:
      'Autonomous Procurement Agent delegates across 2 hops (Autonomous Procurement Agent -> Invoice Triage Copilot Blueprint -> Parent Automation Hub SP), obscuring consent and accountability boundaries.',
    plain_english_risk:
      'Multi-hop agent chaining hides who actually initiated an action and makes incident containment far slower.',
    plain_english_fix:
      'Flatten agent delegation to a single explicit identity boundary with dedicated audit logging.',
    attack_path: [
      'Autonomous Procurement Agent',
      'Invoice Triage Copilot Blueprint',
      'Parent Automation Hub SP',
    ],
    evidence: {
      delegation_chain: [
        '40000000-0000-4000-8000-000000000002',
        '40000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000002',
      ],
      delegation_depth: 2,
      terminal_principal_id: '20000000-0000-4000-8000-000000000002',
    },
    control_mappings: [
      owasp('ASI08', 'Cascading Failures'),
      owasp('ASI07', 'Insecure Inter-Agent Communication'),
      nist('Scoped Authorization & Delegation'),
      nist('Auditability & Human Oversight'),
      cyberEssentials('Secure configuration'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-NHI-007-e7ac390c47ef',
    rule_id: 'NHI-007',
    remediation_id: 'REM-007',
    pack: 'nhi',
    severity: 'HIGH',
    category: 'Privilege & OAuth Consent',
    title: 'Managed Identity with Excessive Entra / Graph Privileges',
    subject_id: '30000000-0000-4000-8000-000000000001',
    subject_name: 'Data Warehouse Pipeline MI',
    subject_type: 'ManagedIdentity',
    summary:
      'UserAssigned managed identity Data Warehouse Pipeline MI holds Tier 0 Microsoft Graph role(s): Application.ReadWrite.All.',
    plain_english_risk:
      'If any data pipeline job is compromised, its managed identity can add backdoor secrets to other tenant applications.',
    plain_english_fix:
      'Revoke Application.ReadWrite.All from the data pipeline managed identity and restrict it to Azure data-plane storage roles only.',
    attack_path: [
      'Data Warehouse Pipeline MI',
      'Microsoft Graph (Application.ReadWrite.All)',
    ],
    evidence: {
      assignment_ids: ['60000000-0000-4000-8000-000000000005'],
      azure_resource_id:
        '/subscriptions/00000000-0000-4000-8000-000000000101/resourceGroups/rg-svl-data-uk/providers/Microsoft.ManagedIdentity/userAssignedIdentities/mi-dwh-pipeline',
      identity_type: 'UserAssigned',
      tier0_roles: ['Application.ReadWrite.All'],
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      owasp('ASI02', 'Tool Misuse and Exploitation'),
      nist('Scoped Authorization & Delegation'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-CA-002-d0c69c1cd555',
    rule_id: 'CA-002',
    remediation_id: 'REM-CA-002',
    pack: 'ca',
    severity: 'HIGH',
    category: 'Conditional Access & Auth Hygiene',
    title: 'Privileged Users Relying on Phishable MFA',
    subject_id: '10000000-0000-4000-8000-000000000006',
    subject_name: 'Emergency Break-Glass 01',
    subject_type: 'HumanUser',
    summary:
      "Privileged user Emergency Break-Glass 01 (breakglass.01@severnvalleylogistics.example) uses phishable default method 'sms', failing UK Cyber Essentials v3.3 phishing-resistant access expectations.",
    plain_english_risk:
      'SMS codes are vulnerable to adversary-in-the-middle phishing kits and SIM swapping.',
    plain_english_fix:
      'Enrol hardware FIDO2 keys and enforce a Phishing-Resistant MFA Conditional Access policy for all privileged roles.',
    attack_path: [],
    evidence: {
      default_method: 'sms',
      has_phishing_resistant_mfa: false,
      methods_registered: ['sms'],
      phishable_methods: ['sms'],
      user_principal_name: 'breakglass.01@severnvalleylogistics.example',
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      nist('Authentication & Credential Hygiene'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-CA-002-723e2882fb70',
    rule_id: 'CA-002',
    remediation_id: 'REM-CA-002',
    pack: 'ca',
    severity: 'HIGH',
    category: 'Conditional Access & Auth Hygiene',
    title: 'Privileged Users Relying on Phishable MFA',
    subject_id: '10000000-0000-4000-8000-000000000007',
    subject_name: 'Cloud Platform Admin',
    subject_type: 'HumanUser',
    summary:
      "Privileged user Cloud Platform Admin (admin.cloud@severnvalleylogistics.example) uses phishable default method 'sms', failing UK Cyber Essentials v3.3 phishing-resistant access expectations.",
    plain_english_risk:
      'An attacker using a reverse-proxy phishing page can capture the password and SMS code to hijack Cloud Platform Admin.',
    plain_english_fix:
      'Register passkeys or FIDO2 security keys for Cloud Platform Admin and require phishing-resistant authentication strength.',
    attack_path: [],
    evidence: {
      default_method: 'sms',
      has_phishing_resistant_mfa: false,
      methods_registered: ['sms', 'microsoftAuthenticatorPush'],
      phishable_methods: ['sms'],
      user_principal_name: 'admin.cloud@severnvalleylogistics.example',
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      nist('Authentication & Credential Hygiene'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-CA-002-0ccd87c75919',
    rule_id: 'CA-002',
    remediation_id: 'REM-CA-002',
    pack: 'ca',
    severity: 'HIGH',
    category: 'Conditional Access & Auth Hygiene',
    title: 'Privileged Users Relying on Phishable MFA',
    subject_id: '10000000-0000-4000-8000-000000000009',
    subject_name: 'Application Platform Admin',
    subject_type: 'HumanUser',
    summary:
      "Privileged user Application Platform Admin (admin.apps@severnvalleylogistics.example) uses phishable default method 'sms', failing UK Cyber Essentials v3.3 phishing-resistant access expectations.",
    plain_english_risk:
      'SMS and voice callbacks are easily intercepted or socially engineered on a high-privilege application admin account.',
    plain_english_fix:
      'Move Application Platform Admin to FIDO2 or Windows Hello for Business and disable SMS/voice sign-in methods.',
    attack_path: [],
    evidence: {
      default_method: 'sms',
      has_phishing_resistant_mfa: false,
      methods_registered: ['sms', 'voice'],
      phishable_methods: ['sms', 'voice'],
      user_principal_name: 'admin.apps@severnvalleylogistics.example',
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      nist('Authentication & Credential Hygiene'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-CA-003-72c91e5b8857',
    rule_id: 'CA-003',
    remediation_id: 'REM-CA-003',
    pack: 'ca',
    severity: 'HIGH',
    category: 'Conditional Access & Auth Hygiene',
    title: 'Missing Workload Identity Conditional Access or Overbroad Policy Exclusions',
    subject_id: '11111111-2222-4333-8444-555555555555',
    subject_name: 'Severn Valley Logistics Ltd (Workload Identities)',
    subject_type: 'ConditionalAccessPolicy',
    summary:
      '3 high-privilege workload identity principal(s) (Parent Automation Hub SP, Cymru Cloud Widgets Connector, Legacy ERP Directory Sync) lack enabled Workload Identity Conditional Access protection.',
    plain_english_risk:
      'If a workload client secret leaks, an attacker can authenticate from any IP address in the world with zero network restriction.',
    plain_english_fix:
      'Create a Workload Identity Conditional Access policy restricting high-privilege service principals to trusted egress locations.',
    attack_path: [],
    evidence: {
      check_type: 'missing_workload_identity_ca',
      enabled_workload_ca_policies: 0,
      uncovered_service_principal_ids: [
        '20000000-0000-4000-8000-000000000002',
        '20000000-0000-4000-8000-000000000003',
        '20000000-0000-4000-8000-000000000004',
      ],
      uncovered_service_principal_names: [
        'Parent Automation Hub SP',
        'Cymru Cloud Widgets Connector',
        'Legacy ERP Directory Sync',
      ],
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      owasp('ASI02', 'Tool Misuse and Exploitation'),
      nist('Scoped Authorization & Delegation'),
      nist('Authentication & Credential Hygiene'),
      cyberEssentials('User access control'),
      cyberEssentials('Secure configuration'),
    ],
  },
  {
    finding_id: 'FND-CA-003-3904718cf747',
    rule_id: 'CA-003',
    remediation_id: 'REM-CA-003',
    pack: 'ca',
    severity: 'HIGH',
    category: 'Conditional Access & Auth Hygiene',
    title: 'Missing Workload Identity Conditional Access or Overbroad Policy Exclusions',
    subject_id: '60000000-0000-4000-8000-000000000002',
    subject_name: 'CA-Baseline-MFA-All-Users',
    subject_type: 'ConditionalAccessPolicy',
    summary:
      "Conditional Access policy 'CA-Baseline-MFA-All-Users' has overbroad exclusion(s): excludes 1 security group(s); excludes external/guest users.",
    plain_english_risk:
      'Excluding an entire support group and all guest users creates a wide MFA bypass hole for contractors and support staff.',
    plain_english_fix:
      'Limit Conditional Access exclusions strictly to verified cloud-only break-glass emergency accounts.',
    attack_path: [],
    evidence: {
      check_type: 'overbroad_ca_exclusions',
      excluded_groups: ['50000000-0000-4000-8000-000000000001'],
      excludes_guests: true,
      non_break_glass_excluded_users: [],
      policy_id: '60000000-0000-4000-8000-000000000002',
      policy_state: 'enabled',
      reasons: ['excludes 1 security group(s)', 'excludes external/guest users'],
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      owasp('ASI02', 'Tool Misuse and Exploitation'),
      nist('Scoped Authorization & Delegation'),
      nist('Authentication & Credential Hygiene'),
      cyberEssentials('User access control'),
      cyberEssentials('Secure configuration'),
    ],
  },
  {
    finding_id: 'FND-GRP-002-46c29fc84cc9',
    rule_id: 'GRP-002',
    remediation_id: 'REM-GRP-002',
    pack: 'groups',
    severity: 'HIGH',
    category: 'Groups & Hybrid Governance',
    title: 'Hybrid On-Premises Synced AD Group Holding Cloud Privileges',
    subject_id: '50000000-0000-4000-8000-000000000001',
    subject_name: 'SG-Hybrid-IT-Support',
    subject_type: 'SecurityGroup',
    summary:
      'On-premises synced Active Directory group SG-Hybrid-IT-Support holds cloud privileged entitlement(s) [Application Administrator] via nested group membership, creating an on-premises AD to Entra ID Tier-0 escalation bridge.',
    plain_english_risk:
      'Anyone who gains write rights to an on-premises AD group can silently add themselves into cloud Application Administrator.',
    plain_english_fix:
      'Migrate cloud role entitlements to a cloud-native, role-assignable Entra security group governed by PIM for Groups.',
    attack_path: [
      'SG-Hybrid-IT-Support',
      'SG-Role-AppAdmins',
      'Entra Directory Role (Application Administrator)',
    ],
    evidence: {
      assigned_app_ids: [],
      assigned_roles: [],
      member_count: 1,
      on_premises_sam_account_name: 'AD-SVL-IT-Support',
      on_premises_sync_enabled: true,
      reached_privileges: ['Application Administrator'],
      via_nesting: true,
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      owasp('ASI04', 'Agentic Supply Chain Vulnerabilities'),
      nist('Scoped Authorization & Delegation'),
      cyberEssentials('User access control'),
      cyberEssentials('Secure configuration'),
    ],
  },
  {
    finding_id: 'FND-GRP-004-61a29bc44376',
    rule_id: 'GRP-004',
    remediation_id: 'REM-GRP-004',
    pack: 'groups',
    severity: 'HIGH',
    category: 'Groups & Hybrid Governance',
    title: 'Overly Broad or Risky Dynamic Privileged Group Rule',
    subject_id: '50000000-0000-4000-8000-000000000003',
    subject_name: 'SG-Dyn-Finance-ERP-Access',
    subject_type: 'SecurityGroup',
    summary:
      "Dynamic privileged security group SG-Dyn-Finance-ERP-Access uses a risky membership rule: membership rule processing state is 'Paused' instead of 'On'; broad -contains or -startsWith match on userPrincipalName or mail; missing user.userType -eq 'Member' filter, allowing B2B guests to qualify.",
    plain_english_risk:
      'A guest invited with "finance" in their email could qualify automatically for ERP access, while paused processing prevents leavers from being removed.',
    plain_english_fix:
      "Tighten the rule to require (user.userType -eq 'Member') and an authoritative HR department attribute, then resume rule processing.",
    attack_path: [],
    evidence: {
      assigned_app_ids: ['20000000-0000-4000-8000-000000000004'],
      assigned_roles: [],
      membership_rule: "(user.userPrincipalName -contains 'finance')",
      membership_rule_processing_state: 'Paused',
      on_premises_sync_enabled: false,
      risk_reasons: [
        "membership rule processing state is 'Paused' instead of 'On'",
        'broad -contains or -startsWith match on userPrincipalName or mail',
        "missing user.userType -eq 'Member' filter, allowing B2B guests to qualify",
      ],
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      owasp('ASI08', 'Cascading Failures'),
      nist('Scoped Authorization & Delegation'),
      cyberEssentials('Secure configuration'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-PIM-002-fbe2b3ff9abe',
    rule_id: 'PIM-002',
    remediation_id: 'REM-PIM-002',
    pack: 'pim',
    severity: 'HIGH',
    category: 'Privileged Access & PIM',
    title: 'Weak PIM Role Activation Policy',
    subject_id: '62e90394-69f5-4237-9190-012177145e10',
    subject_name: 'Global Administrator',
    subject_type: 'DirectoryRole',
    summary:
      'PIM activation policy for Global Administrator is weakened: activation does not require phishing-resistant MFA or an authentication context; Tier-0 role activation lacks a peer approval gate; maximum activation duration (12h) exceeds the 8-hour benchmark.',
    plain_english_risk:
      'Long 12-hour self-approved Global Administrator activations widen the blast window if an eligible admin account is compromised.',
    plain_english_fix:
      'Cap activation at 4 hours, require phishing-resistant MFA and ticket justification, and add a peer approval stage.',
    attack_path: [],
    evidence: {
      max_activation_duration_hours: 12,
      requires_approval: false,
      requires_auth_context: false,
      requires_mfa: true,
      requires_phishing_resistant_mfa: false,
      role_definition_id: '62e90394-69f5-4237-9190-012177145e10',
      role_name: 'Global Administrator',
      weaknesses: [
        'activation does not require phishing-resistant MFA or an authentication context',
        'Tier-0 role activation lacks a peer approval gate',
        'maximum activation duration (12h) exceeds the 8-hour benchmark',
      ],
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      nist('Authentication & Credential Hygiene'),
      nist('Auditability & Human Oversight'),
      cyberEssentials('User access control'),
      cyberEssentials('Secure configuration'),
    ],
  },
  {
    finding_id: 'FND-PIM-003-6f6617789cee',
    rule_id: 'PIM-003',
    remediation_id: 'REM-PIM-003',
    pack: 'pim',
    severity: 'HIGH',
    category: 'Privileged Access & PIM',
    title: 'Global Administrator Count Out of Bounds or Break-Glass Hygiene Failure',
    subject_id: 'role::Global Administrator',
    subject_name: 'Global Administrator Role',
    subject_type: 'DirectoryRole',
    summary:
      'Global Administrator count is outside safe bounds: 5 Global Administrators assigned across active and eligible roles (exceeds benchmark of 2 to 4).',
    plain_english_risk:
      'Too many Global Administrators increase the likelihood that at least one account is phished or misconfigured.',
    plain_english_fix:
      'Trim Global Administrator assignments down to between 2 and 4 accounts and assign narrower built-in roles for daily tasks.',
    attack_path: [],
    evidence: {
      benchmark_max: 4,
      benchmark_min: 2,
      check_type: 'global_admin_count',
      global_admin_count: 5,
      global_admin_principal_ids: [
        '10000000-0000-4000-8000-000000000001',
        '10000000-0000-4000-8000-000000000002',
        '10000000-0000-4000-8000-000000000003',
        '10000000-0000-4000-8000-000000000006',
        '10000000-0000-4000-8000-000000000007',
      ],
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      owasp('ASI08', 'Cascading Failures'),
      nist('Auditability & Human Oversight'),
      cyberEssentials('User access control'),
      cyberEssentials('Secure configuration'),
    ],
  },
  {
    finding_id: 'FND-NHI-008-283056799833',
    rule_id: 'NHI-008',
    remediation_id: 'REM-008',
    pack: 'nhi',
    severity: 'MEDIUM',
    category: 'Credential Hygiene',
    title: 'Long-Lived Active Client Secret or Certificate',
    subject_id: '20000000-0000-4000-8000-000000000004',
    subject_name: 'Legacy ERP Directory Sync',
    subject_type: 'ServicePrincipal',
    summary:
      'Legacy ERP Directory Sync has 1 active credential(s) exceeding rotation thresholds (max lifetime 1095 days, max age 744 days).',
    plain_english_risk:
      'A 3-year static secret that has sat unrotated for over 2 years creates a persistent, quiet takeover risk if copied into old scripts or logs.',
    plain_english_fix:
      'Stage a short-lived replacement (90 days max) or migrate to workload identity federation, validate cutover, then remove the old secret.',
    attack_path: [],
    evidence: {
      credential_ids: ['70000000-0000-4000-8000-000000000002'],
      credential_types: ['Secret'],
      max_age_days: 744,
      max_lifetime_days: 1095,
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      nist('Authentication & Credential Hygiene'),
      cyberEssentials('Secure configuration'),
    ],
  },
  {
    finding_id: 'FND-NHI-008-e5483e25b332',
    rule_id: 'NHI-008',
    remediation_id: 'REM-008',
    pack: 'nhi',
    severity: 'MEDIUM',
    category: 'Credential Hygiene',
    title: 'Long-Lived Active Client Secret or Certificate',
    subject_id: '40000000-0000-4000-8000-000000000002',
    subject_name: 'Autonomous Procurement Agent',
    subject_type: 'AgentBlueprint',
    summary:
      'Autonomous Procurement Agent has 1 active credential(s) exceeding rotation thresholds (max lifetime 730 days, max age 530 days).',
    plain_english_risk:
      'A 2-year static client secret on an autonomous AI agent extends the exposure window if environment variables or CI logs are compromised.',
    plain_english_fix:
      'Move the agent to federated identity credentials or a 90-day Key Vault rotated secret.',
    attack_path: [],
    evidence: {
      credential_ids: ['70000000-0000-4000-8000-000000000022'],
      credential_types: ['Secret'],
      max_age_days: 530,
      max_lifetime_days: 730,
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      nist('Authentication & Credential Hygiene'),
      cyberEssentials('Secure configuration'),
    ],
  },
  {
    finding_id: 'FND-GRP-003-07564be11aa7',
    rule_id: 'GRP-003',
    remediation_id: 'REM-GRP-003',
    pack: 'groups',
    severity: 'MEDIUM',
    category: 'Groups & Hybrid Governance',
    title: 'Ownerless or Stale Privileged Security Group',
    subject_id: '50000000-0000-4000-8000-000000000002',
    subject_name: 'SG-Role-AppAdmins',
    subject_type: 'SecurityGroup',
    summary:
      'Privileged security group SG-Role-AppAdmins has governance gaps: all listed owners are disabled; inactive for 155 days (>= 90-day threshold).',
    plain_english_risk:
      'Nobody active is reviewing membership of a group that grants Application Administrator privileges.',
    plain_english_fix:
      'Assign an active IAM owner, purge disabled owners, and run an immediate membership review.',
    attack_path: [],
    evidence: {
      assigned_app_ids: [],
      assigned_roles: ['Application Administrator'],
      days_stale: 155,
      disabled_owner_ids: ['10000000-0000-4000-8000-000000000005'],
      is_ownerless: true,
      is_role_assignable: true,
      is_stale: true,
      listed_owner_ids: ['10000000-0000-4000-8000-000000000005'],
      on_premises_sam_account_name: null,
      on_premises_sync_enabled: false,
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      owasp('ASI10', 'Rogue Agents'),
      nist('Auditability & Human Oversight'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-NHI-009-7aa212f2efdf',
    rule_id: 'NHI-009',
    remediation_id: 'REM-009',
    pack: 'nhi',
    severity: 'MEDIUM',
    category: 'Credential Hygiene',
    title: 'Expired Credential Retained on Active NHI',
    subject_id: '20000000-0000-4000-8000-000000000004',
    subject_name: 'Legacy ERP Directory Sync',
    subject_type: 'ServicePrincipal',
    summary:
      'Legacy ERP Directory Sync retains 1 expired credential(s), indicating incomplete secret rotation hygiene.',
    plain_english_risk:
      'Leftover expired keys clutter incident response and signal that automated secret cleanup is missing.',
    plain_english_fix:
      'Purge the expired credential and log its Key ID in the change record.',
    attack_path: [],
    evidence: {
      earliest_expiry_utc: '2026-02-01T00:00:00Z',
      expired_credential_ids: ['70000000-0000-4000-8000-000000000001'],
    },
    control_mappings: [
      owasp('ASI03', 'Identity and Privilege Abuse'),
      nist('Authentication & Credential Hygiene'),
      cyberEssentials('Secure configuration'),
    ],
  },
  {
    finding_id: 'FND-NHI-010-709ae1bdb85c',
    rule_id: 'NHI-010',
    remediation_id: 'REM-010',
    pack: 'nhi',
    severity: 'MEDIUM',
    category: 'Lifecycle & Ownership',
    title: 'Stale / Inactive NHI with Active Credentials & Permissions',
    subject_id: '20000000-0000-4000-8000-000000000004',
    subject_name: 'Legacy ERP Directory Sync',
    subject_type: 'ServicePrincipal',
    summary:
      'Legacy ERP Directory Sync has been inactive for 226 days while retaining 1 active credential(s) and 1 active permission record(s).',
    plain_english_risk:
      'Dormant non-human identities are prime targets for stealthy persistence because nobody notices unexpected sign-ins.',
    plain_english_fix:
      'Confirm with the business owner whether this sync is retired, then disable the service principal and revoke its credentials.',
    attack_path: [],
    evidence: {
      active_credential_count: 1,
      days_inactive: 226,
      last_sign_in_date_time: '2025-11-01T00:00:00Z',
      permission_count: 1,
    },
    control_mappings: [
      owasp('ASI10', 'Rogue Agents'),
      owasp('ASI03', 'Identity and Privilege Abuse'),
      nist('Agent Identification & Lifecycle'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-NHI-010-ce607c002209',
    rule_id: 'NHI-010',
    remediation_id: 'REM-010',
    pack: 'nhi',
    severity: 'MEDIUM',
    category: 'Lifecycle & Ownership',
    title: 'Stale / Inactive NHI with Active Credentials & Permissions',
    subject_id: '40000000-0000-4000-8000-000000000003',
    subject_name: 'Shadow Support Triage Agent',
    subject_type: 'AgentBlueprint',
    summary:
      'Shadow Support Triage Agent has been inactive for 156 days while retaining 1 active credential(s) and 1 active permission record(s).',
    plain_english_risk:
      'An abandoned pilot AI agent still holds active tokens and broad mailbox/file permissions.',
    plain_english_fix:
      'Disable the inactive agent service principal and remove its OAuth2 consent grant.',
    attack_path: [],
    evidence: {
      active_credential_count: 1,
      days_inactive: 156,
      last_sign_in_date_time: '2026-01-10T00:00:00Z',
      permission_count: 1,
    },
    control_mappings: [
      owasp('ASI10', 'Rogue Agents'),
      owasp('ASI03', 'Identity and Privilege Abuse'),
      nist('Agent Identification & Lifecycle'),
      cyberEssentials('User access control'),
    ],
  },
  {
    finding_id: 'FND-NHI-011-da4b7c39021f',
    rule_id: 'NHI-011',
    remediation_id: 'REM-011',
    pack: 'nhi',
    severity: 'MEDIUM',
    category: 'Privilege & OAuth Consent',
    title: 'Multi-Tenant Unverified Application with Sensitive Scopes',
    subject_id: '20000000-0000-4000-8000-000000000003',
    subject_name: 'Cymru Cloud Widgets Connector',
    subject_type: 'ServicePrincipal',
    summary:
      'Multi-tenant unverified application Cymru Cloud Widgets Connector (AzureADMultipleOrgs) holds sensitive permission(s): Directory.Read.All, Files.Read.All, Mail.ReadWrite.',
    plain_english_risk:
      'External multi-tenant apps without Microsoft Partner publisher verification are a common supply-chain and consent-phishing vector.',
    plain_english_fix:
      'Enforce AppRoleAssignmentRequired so only explicitly assigned users can sign in, and require publisher verification for third-party integrations.',
    attack_path: [],
    evidence: {
      app_owner_organization_id: '99999999-8888-4777-8666-555555555555',
      matched_permissions: ['Directory.Read.All', 'Files.Read.All', 'Mail.ReadWrite'],
      sign_in_audience: 'AzureADMultipleOrgs',
    },
    control_mappings: [
      owasp('ASI04', 'Agentic Supply Chain Vulnerabilities'),
      nist('Agent Identification & Lifecycle'),
      nist('Scoped Authorization & Delegation'),
      cyberEssentials('Secure configuration'),
    ],
  },
  {
    finding_id: 'FND-NHI-012-652ad665b18a',
    rule_id: 'NHI-012',
    remediation_id: 'REM-012',
    pack: 'nhi',
    severity: 'LOW',
    category: 'Credential Hygiene',
    title: 'Active Credential Expiring Within 30 Days',
    subject_id: '20000000-0000-4000-8000-000000000003',
    subject_name: 'Cymru Cloud Widgets Connector',
    subject_type: 'ServicePrincipal',
    summary:
      'Cymru Cloud Widgets Connector has 1 credential(s) expiring within 30 days (minimum 20 days remaining).',
    plain_english_risk:
      'Unexpected secret expiry often leads to rushed, unreviewed emergency credentials with overly long lifetimes.',
    plain_english_fix:
      'Stage an overlap credential in Key Vault ahead of expiry (or confirm decommissioning) under normal change control.',
    attack_path: [],
    evidence: {
      expiring_credential_ids: ['70000000-0000-4000-8000-000000000011'],
      expiry_dates_utc: ['2026-07-05T00:00:00Z'],
      min_days_remaining: 20,
    },
    control_mappings: [
      owasp('ASI08', 'Cascading Failures'),
      nist('Authentication & Credential Hygiene'),
      cyberEssentials('Secure configuration'),
    ],
  },
];

export const SEVERN_VALLEY_AUDIT_DATASET: AuditDataset = {
  schema_version: '2.0.0',
  tool_version: '2.0.0',
  source_mode: 'demo',
  tenant_id: '11111111-2222-4333-8444-555555555555',
  tenant_display_name: 'Severn Valley Logistics Ltd',
  primary_domain: 'severnvalleylogistics.example',
  as_of_date: '2026-06-15T00:00:00Z',
  risk_score: 97,
  grade: 'F',
  posture_rating: 'Critical Risk',
  recommended_action_window:
    'Urgent containment; break transitive escalation chains and lock down privileged access immediately.',
  v1_nhi_score: 98,
  rules_evaluated: 22,
  rules_total: 22,
  standards_note:
    'Framework alignment reflects verified published titles for OWASP Top 10 for Agentic Applications for 2026 (published 9 December 2025) and UK Cyber Essentials (NCSC Requirements for IT Infrastructure v3.3 and IASME Danzell question set, effective 27 April 2026). NIST NCCoE findings map strictly to the four thematic capability areas in the NIST NCCoE AI Agent Identity Concept Paper (Feb 2026).',
  inventory: {
    users: 9,
    service_principals: 5,
    managed_identities: 2,
    agent_blueprints: 4,
    oauth2_permission_grants: 3,
    app_role_assignments: 5,
    groups: 4,
    role_assignments: 6,
    conditional_access_policies: 2,
    auth_methods: 5,
  },
  pack_scores: [
    {
      pack_id: 'nhi',
      pack_name: 'AI & Non-Human Identities',
      score: 98,
      grade: 'F',
      weight_pct: 35,
      finding_count: 18,
      rules_evaluated: 12,
      total_rules: 12,
      severity_counts: { CRITICAL: 6, HIGH: 5, MEDIUM: 6, LOW: 1 },
    },
    {
      pack_id: 'groups',
      pack_name: 'AD & Entra Groups',
      score: 86,
      grade: 'F',
      weight_pct: 15,
      finding_count: 4,
      rules_evaluated: 4,
      total_rules: 4,
      severity_counts: { CRITICAL: 1, HIGH: 2, MEDIUM: 1, LOW: 0 },
    },
    {
      pack_id: 'pim',
      pack_name: 'Privileged Identity Management (PIM)',
      score: 100,
      grade: 'F',
      weight_pct: 25,
      finding_count: 5,
      rules_evaluated: 3,
      total_rules: 3,
      severity_counts: { CRITICAL: 3, HIGH: 2, MEDIUM: 0, LOW: 0 },
    },
    {
      pack_id: 'ca',
      pack_name: 'Conditional Access & Auth Hygiene',
      score: 98,
      grade: 'F',
      weight_pct: 25,
      finding_count: 6,
      rules_evaluated: 3,
      total_rules: 3,
      severity_counts: { CRITICAL: 1, HIGH: 5, MEDIUM: 0, LOW: 0 },
    },
  ],
  findings: DEMO_FINDINGS,
};

export const SEVERN_VALLEY_BASELINE_DIFF: BaselineDiffSummary = {
  baseline_as_of: '2026-06-15T00:00:00Z',
  current_as_of: '2026-06-29T00:00:00Z',
  baseline_score: 97,
  baseline_grade: 'F',
  current_score: 3,
  current_grade: 'A',
  score_delta: -94,
  baseline_findings: 33,
  current_findings: 3,
  remediated_count: 31,
  newly_introduced_count: 1,
  persistent_count: 2,
  pack_deltas: [
    {
      pack_id: 'nhi',
      pack_name: 'AI & Non-Human Identities',
      weight_pct: 35,
      baseline_score: 98,
      baseline_grade: 'F',
      current_score: 9,
      current_grade: 'A',
      baseline_findings: 18,
      current_findings: 3,
      delta_points: -89,
    },
    {
      pack_id: 'groups',
      pack_name: 'AD & Entra Groups',
      weight_pct: 15,
      baseline_score: 86,
      baseline_grade: 'F',
      current_score: 0,
      current_grade: 'A',
      baseline_findings: 4,
      current_findings: 0,
      delta_points: -86,
    },
    {
      pack_id: 'pim',
      pack_name: 'Privileged Identity Management (PIM)',
      weight_pct: 25,
      baseline_score: 100,
      baseline_grade: 'F',
      current_score: 0,
      current_grade: 'A',
      baseline_findings: 5,
      current_findings: 0,
      delta_points: -100,
    },
    {
      pack_id: 'ca',
      pack_name: 'Conditional Access & Auth Hygiene',
      weight_pct: 25,
      baseline_score: 98,
      baseline_grade: 'F',
      current_score: 0,
      current_grade: 'A',
      baseline_findings: 6,
      current_findings: 0,
      delta_points: -98,
    },
  ],
  newly_introduced: [
    {
      severity: 'MEDIUM',
      rule_id: 'NHI-008',
      subject_name: 'Warehouse Dispatch Reporting SP',
      subject_type: 'ServicePrincipal',
      finding_id: 'FND-NHI-008-6e0920042a1b',
      summary:
        'Warehouse Dispatch Reporting SP has 1 active credential(s) exceeding rotation thresholds (max lifetime 731 days, max age 9 days).',
    },
  ],
  persistent: [
    {
      severity: 'MEDIUM',
      rule_id: 'NHI-010',
      subject_name: 'Shadow Support Triage Agent',
      subject_type: 'AgentBlueprint',
      finding_id: 'FND-NHI-010-ce607c002209',
      summary:
        'Shadow Support Triage Agent has been inactive for 170 days while retaining 1 active credential(s) and 1 active permission record(s).',
    },
    {
      severity: 'LOW',
      rule_id: 'NHI-012',
      subject_name: 'Cymru Cloud Widgets Connector',
      subject_type: 'ServicePrincipal',
      finding_id: 'FND-NHI-012-652ad665b18a',
      summary:
        'Cymru Cloud Widgets Connector has 1 credential(s) expiring within 30 days (minimum 6 days remaining).',
    },
  ],
};
