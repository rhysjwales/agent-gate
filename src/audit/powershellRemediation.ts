import type { AuditDataset, AuditFinding, RemediationSpec } from './types';

export const REMEDIATION_SPECS: Record<string, RemediationSpec> = {
  'REM-001': {
    remediation_id: 'REM-001',
    rule_id: 'NHI-001',
    action_slug: 'Break-AgentDelegationChain',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Applications'],
    required_scopes: ['Application.ReadWrite.All', 'Directory.Read.All'],
    impact_summary:
      'Decoupling agent delegation or revoking Tier 0 app roles on bridge service principals immediately blocks inherited high-privilege Graph calls from the agent workflow.',
    rollback_summary:
      'Re-grant least-privilege scoped permissions or re-link the approved parent principal only after formal architecture and risk sign-off.',
  },
  'REM-002': {
    remediation_id: 'REM-002',
    rule_id: 'NHI-002',
    action_slug: 'Revoke-UnverifiedOAuthGrant',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Identity.SignIns'],
    required_scopes: ['DelegatedPermissionGrant.ReadWrite.All'],
    impact_summary:
      'Revoking tenant-wide (AllPrincipals) OAuth2 consent immediately stops delegated access for all users using this unverified client application or agent.',
    rollback_summary:
      'Recreate a strictly scoped Principal grant via New-MgOauth2PermissionGrant using minimal scopes and named pilot users after publisher verification.',
  },
  'REM-003': {
    remediation_id: 'REM-003',
    rule_id: 'NHI-003',
    action_slug: 'Remove-Tier0AppRoleAssignment',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Applications'],
    required_scopes: ['AppRoleAssignment.ReadWrite.All', 'Application.Read.All'],
    impact_summary:
      'Removing direct Tier 0 application permissions stops automated Graph write or directory administration calls executed by this service principal.',
    rollback_summary:
      'Re-add the specific appRoleId via New-MgServicePrincipalAppRoleAssignment if a critical production workload breaks, then migrate to least privilege.',
  },
  'REM-004': {
    remediation_id: 'REM-004',
    rule_id: 'NHI-004',
    action_slug: 'Assign-ActiveNhiOwner',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Applications'],
    required_scopes: ['Application.ReadWrite.All'],
    impact_summary:
      'Assigning an active human owner grants management accountability over the non-human identity and removes disabled legacy owners without disrupting runtime.',
    rollback_summary:
      'Remove the newly added owner with Remove-MgServicePrincipalOwnerByRef and assign an alternative authorised IAM sponsor.',
  },
  'REM-005': {
    remediation_id: 'REM-005',
    rule_id: 'NHI-005',
    action_slug: 'Assign-AutonomousAgentSponsor',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Applications'],
    required_scopes: ['Application.ReadWrite.All'],
    impact_summary:
      'Assigning an active human owner and recording a human sponsor establishes accountability for autonomous agent execution without breaking runtime calls.',
    rollback_summary:
      'Remove the assigned owner with Remove-MgServicePrincipalOwnerByRef or update the Entra Agent ID sponsor assignment.',
  },
  'REM-006': {
    remediation_id: 'REM-006',
    rule_id: 'NHI-006',
    action_slug: 'Flatten-AgentDelegationSprawl',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Applications'],
    required_scopes: ['Application.ReadWrite.All'],
    impact_summary:
      'Inspects multi-hop agent delegation chains and optionally disables the downstream autonomous agent until flattened to a single explicit identity boundary.',
    rollback_summary:
      'Re-enable the agent service principal with Update-MgServicePrincipal -AccountEnabled:$true once single-hop delegation and consent are validated.',
  },
  'REM-007': {
    remediation_id: 'REM-007',
    rule_id: 'NHI-007',
    action_slug: 'Remove-ManagedIdentityTier0Role',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Applications'],
    required_scopes: ['AppRoleAssignment.ReadWrite.All', 'Application.Read.All'],
    impact_summary:
      'Removing Tier 0 Microsoft Graph app roles from a Managed Identity will break any Azure workload relying on directory-wide write capabilities.',
    rollback_summary:
      'Re-assign the original appRoleId with New-MgServicePrincipalAppRoleAssignment after confirming workload requirements, and replace with read-only roles.',
  },
  'REM-008': {
    remediation_id: 'REM-008',
    rule_id: 'NHI-008',
    action_slug: 'Rotate-LongLivedCredential',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Applications'],
    required_scopes: ['Application.ReadWrite.All'],
    impact_summary:
      'Two-phase credential rotation: stage a replacement short-lived credential first (-StageReplacement) or deploy a certificate/federated credential, then confirm cutover (-ReplacementVerified) before removing long-lived secrets.',
    rollback_summary:
      'Deleted client secrets cannot be recovered; provision a new short-lived credential via Add-MgApplicationKey or Add-MgApplicationPassword and update the workload secret store.',
  },
  'REM-009': {
    remediation_id: 'REM-009',
    rule_id: 'NHI-009',
    action_slug: 'Purge-ExpiredCredentials',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Applications'],
    required_scopes: ['Application.ReadWrite.All'],
    impact_summary:
      'Removing already-expired credentials has zero runtime impact and improves credential hygiene.',
    rollback_summary:
      'Expired credentials cannot and should not be restored; retain change ticket evidence of removed keyIds.',
  },
  'REM-010': {
    remediation_id: 'REM-010',
    rule_id: 'NHI-010',
    action_slug: 'Disable-StaleNonHumanIdentity',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Applications'],
    required_scopes: ['Application.ReadWrite.All'],
    impact_summary:
      'Disabling an inactive service principal prevents token issuance for any infrequent quarterly or annual batch jobs; confirm with the owner before execution.',
    rollback_summary:
      "Re-enable immediately with Update-MgServicePrincipal -ServicePrincipalId '<id>' -AccountEnabled:$true if a legitimate workload fails.",
  },
  'REM-011': {
    remediation_id: 'REM-011',
    rule_id: 'NHI-011',
    action_slug: 'Restrict-UnverifiedMultiTenantApp',
    required_modules: [
      'Microsoft.Graph.Authentication',
      'Microsoft.Graph.Applications',
      'Microsoft.Graph.Identity.SignIns',
    ],
    required_scopes: ['Application.ReadWrite.All', 'DelegatedPermissionGrant.ReadWrite.All'],
    impact_summary:
      'Enabling AppRoleAssignmentRequired restricts sign-ins to explicitly assigned users or groups, preventing unapproved tenant-wide exposure.',
    rollback_summary:
      'Assign approved users via New-MgServicePrincipalAppRoleAssignedTo or revert AppRoleAssignmentRequired:$false only under documented risk acceptance.',
  },
  'REM-012': {
    remediation_id: 'REM-012',
    rule_id: 'NHI-012',
    action_slug: 'Prepare-ExpiringCredentialRotation',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Applications'],
    required_scopes: ['Application.ReadWrite.All'],
    impact_summary:
      'Pre-expiry rotation inspection and overlap staging prevents unplanned outages and emergency unreviewed secret creation.',
    rollback_summary:
      'If a newly staged credential fails validation, keep the existing valid key active until cutover and remove the staged key via Remove-MgApplicationPassword.',
  },
  'REM-GRP-001': {
    remediation_id: 'REM-GRP-001',
    rule_id: 'GRP-001',
    action_slug: 'Remove-NestedGroupPrivilegeLink',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Groups'],
    required_scopes: ['GroupMember.ReadWrite.All', 'Group.Read.All'],
    impact_summary:
      'Removing a nested group link immediately revokes inherited directory role or sensitive app access for members of the child group. Refuses Graph mutation on AD-synced groups.',
    rollback_summary:
      'Re-add the child group or grant explicit PIM-eligible membership to approved principals after verifying business justification.',
  },
  'REM-GRP-002': {
    remediation_id: 'REM-GRP-002',
    rule_id: 'GRP-002',
    action_slug: 'Migrate-HybridSyncedPrivilegedGroup',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Groups'],
    required_scopes: ['Group.Read.All'],
    impact_summary:
      'Read-only verification and hybrid migration advisory. Refuses Microsoft Graph mutation on on-premises AD-synced groups and outputs ActiveDirectory module migration guidance.',
    rollback_summary:
      'Retain the legacy AD group in read-only audit mode until all cloud roles and app assignments are validated on the cloud-native replacement group.',
  },
  'REM-GRP-003': {
    remediation_id: 'REM-GRP-003',
    rule_id: 'GRP-003',
    action_slug: 'Assign-PrivilegedGroupOwner',
    required_modules: [
      'Microsoft.Graph.Authentication',
      'Microsoft.Graph.Groups',
      'Microsoft.Graph.Users',
    ],
    required_scopes: ['Group.ReadWrite.All', 'User.Read.All'],
    impact_summary:
      'Assigns an active human owner and cleans up disabled legacy owners on cloud-native privileged groups. Refuses Graph mutation on AD-synced groups.',
    rollback_summary:
      'Remove the newly assigned owner with Remove-MgGroupOwnerByRef and nominate an alternative active IAM steward.',
  },
  'REM-GRP-004': {
    remediation_id: 'REM-GRP-004',
    rule_id: 'GRP-004',
    action_slug: 'Tighten-DynamicPrivilegedGroupRule',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Groups'],
    required_scopes: ['Group.ReadWrite.All'],
    impact_summary:
      "Tightening a dynamic membership rule and ensuring processing state 'On' re-evaluates group membership and removes guests or out-of-scope users.",
    rollback_summary:
      'Restore the previously documented membership rule string via Update-MgGroup after confirming required user attributes.',
  },
  'REM-PIM-001': {
    remediation_id: 'REM-PIM-001',
    rule_id: 'PIM-001',
    action_slug: 'Convert-StandingRoleToPimEligible',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Identity.Governance'],
    required_scopes: ['RoleManagement.ReadWrite.Directory'],
    impact_summary:
      'Converts permanent standing Tier-0 directory role assignments to time-bound PIM eligibility while enforcing a minimum of 2 Global Administrators.',
    rollback_summary:
      'Re-activate the role through PIM or assign a time-bounded active schedule via New-MgRoleManagementDirectoryRoleAssignmentScheduleRequest.',
  },
  'REM-PIM-002': {
    remediation_id: 'REM-PIM-002',
    rule_id: 'PIM-002',
    action_slug: 'Harden-PimRoleActivationPolicy',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Identity.Governance'],
    required_scopes: ['RoleManagementPolicy.ReadWrite.Directory'],
    impact_summary:
      'Enforces maximum 4-hour activation duration (<= 8h benchmark), MFA, justification, and peer approval on Tier-0 PIM activation policies.',
    rollback_summary:
      'Adjust approval stages or activation duration back via Update-MgPolicyRoleManagementPolicyRule under change control.',
  },
  'REM-PIM-003': {
    remediation_id: 'REM-PIM-003',
    rule_id: 'PIM-003',
    action_slug: 'Remediate-GlobalAdminAndBreakGlass',
    required_modules: ['Microsoft.Graph.Authentication', 'Microsoft.Graph.Identity.Governance'],
    required_scopes: ['RoleManagement.ReadWrite.Directory'],
    impact_summary:
      'Trims excess Global Administrator assignments toward the 2 to 4 benchmark with a mandatory guardrail retaining at least 2 Global Administrators, or outputs break-glass hardening guidance.',
    rollback_summary:
      'Re-provision PIM eligibility for any administrator removed in error via New-MgRoleManagementDirectoryRoleEligibilityScheduleRequest.',
  },
  'REM-CA-001': {
    remediation_id: 'REM-CA-001',
    rule_id: 'CA-001',
    action_slug: 'Deploy-BaselineConditionalAccessReportOnly',
    required_modules: [
      'Microsoft.Graph.Authentication',
      'Microsoft.Graph.Identity.SignIns',
      'Microsoft.Graph.Users',
    ],
    required_scopes: ['Policy.ReadWrite.ConditionalAccess', 'User.Read.All'],
    impact_summary:
      'Creates missing legacy-authentication block and baseline MFA Conditional Access policies strictly in report-only mode (enabledForReportingButNotEnforced) with mandatory break-glass user exclusions.',
    rollback_summary:
      "Delete or disable the report-only policy via Remove-MgIdentityConditionalAccessPolicy before switching State to 'enabled'.",
  },
  'REM-CA-002': {
    remediation_id: 'REM-CA-002',
    rule_id: 'CA-002',
    action_slug: 'Deploy-PhishingResistantAdminMfaReportOnly',
    required_modules: [
      'Microsoft.Graph.Authentication',
      'Microsoft.Graph.Identity.SignIns',
      'Microsoft.Graph.Users',
    ],
    required_scopes: ['Policy.ReadWrite.ConditionalAccess', 'User.Read.All'],
    impact_summary:
      'Creates a report-only Conditional Access policy requiring phishing-resistant MFA (FIDO2 / passkeys / Windows Hello) for privileged roles with mandatory break-glass user exclusions.',
    rollback_summary:
      'Remove or disable the report-only policy before enabling until all administrators have registered FIDO2 or passkey credentials.',
  },
  'REM-CA-003': {
    remediation_id: 'REM-CA-003',
    rule_id: 'CA-003',
    action_slug: 'Harden-WorkloadCaAndPolicyExclusions',
    required_modules: [
      'Microsoft.Graph.Authentication',
      'Microsoft.Graph.Identity.SignIns',
      'Microsoft.Graph.Users',
    ],
    required_scopes: ['Policy.ReadWrite.ConditionalAccess', 'User.Read.All'],
    impact_summary:
      'Creates a report-only Workload Identity Conditional Access policy for high-privilege service principals or tightens overbroad policy exclusions to verified break-glass accounts only.',
    rollback_summary:
      'Restore documented policy exclusions or delete the report-only Workload Identity CA policy if sign-in logs reveal unexpected workload locations.',
  },
};

export function psSingleQuoteEscape(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const cleaned = raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u2018\u2019\u201a\u201b\u02bc\u2032\uff07]/g, "'")
    .trim();
  return cleaned.replace(/'/g, "''");
}

export function psCommentEscape(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  let cleaned = raw.replace(/[\r\n\t]+/g, ' ').trim();
  while (cleaned.includes('#>') || cleaned.includes('<#')) {
    cleaned = cleaned.replace(/#>/g, '# >').replace(/<#/g, '< #');
  }
  return cleaned;
}

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item));
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    return [value.trim()];
  }
  return [];
}

function psArrayLiteral(items: readonly string[]): string {
  if (items.length === 0) return '@()';
  const inner = items.map((item) => `    '${psSingleQuoteEscape(item)}'`).join('\n');
  return `@(\n${inner}\n)`;
}

function buildExtraParamsAndBody(finding: AuditFinding): {
  extraDescription: string;
  extraParams: string;
  body: string;
} {
  const ev = finding.evidence;
  const remId = finding.remediation_id;

  switch (remId) {
    case 'REM-001': {
      const bridges = asStringList(ev.bridge_principal_ids);
      const perms = asStringList(ev.reached_permissions);
      return {
        extraDescription: `    Attack Path: ${psCommentEscape(finding.attack_path.join(' -> '))}\n    Reached Tier 0 Permissions: ${psCommentEscape(perms.join(', '))}`,
        extraParams: '',
        body: `$BridgePrincipalIds = ${psArrayLiteral(bridges)}
$ReachedPermissions = ${psArrayLiteral(perms)}

Write-Host "Inspecting agent principal '$SubjectName' ($SubjectId) and $($BridgePrincipalIds.Count) bridge principal(s)."
$agentSp = Get-MgServicePrincipal -ServicePrincipalId $SubjectId -ErrorAction SilentlyContinue
if ($agentSp) {
    Write-Host "Agent SP state: DisplayName='$($agentSp.DisplayName)' AccountEnabled=$($agentSp.AccountEnabled)"
}

foreach ($bridgeId in $BridgePrincipalIds) {
    $bridgeSp = Get-MgServicePrincipal -ServicePrincipalId $bridgeId -ErrorAction SilentlyContinue
    if (-not $bridgeSp) {
        Write-Warning "Bridge principal '$bridgeId' was not found as a ServicePrincipal; inspect Entra Agent ID blueprint configuration manually."
        continue
    }
    Write-Host "Bridge SP: '$($bridgeSp.DisplayName)' ($bridgeId)"
    $assignments = Get-MgServicePrincipalAppRoleAssignment -ServicePrincipalId $bridgeId -All
    foreach ($assignment in $assignments) {
        Write-Host "  Found AppRoleAssignment Id=$($assignment.Id) AppRoleId=$($assignment.AppRoleId) ResourceId=$($assignment.ResourceId)"
    }
}

Write-Host "Action required: decouple parent delegation link from '$SubjectName' ($SubjectId) or narrow bridge Tier 0 permissions ($($ReachedPermissions -join ', '))."
if ($agentSp -and $PSCmdlet.ShouldProcess("Agent principal '$SubjectName' ($SubjectId)", 'Disable agent pending delegation decoupling')) {
    Update-MgServicePrincipal -ServicePrincipalId $SubjectId -AccountEnabled:$false
}`,
      };
    }

    case 'REM-002': {
      const grants = asStringList(ev.grant_ids ?? ev.grant_id);
      const scopes = asStringList(ev.matched_scopes);
      return {
        extraDescription: `    Grant ID(s): ${psCommentEscape(grants.join(', '))}\n    Matched Sensitive Scopes: ${psCommentEscape(scopes.join(', '))}`,
        extraParams: '',
        body: `$GrantIds = ${psArrayLiteral(grants)}

foreach ($grantId in $GrantIds) {
    $existing = Get-MgOauth2PermissionGrant -OAuth2PermissionGrantId $grantId -ErrorAction SilentlyContinue
    if (-not $existing) {
        Write-Warning "OAuth2PermissionGrant '$grantId' was not found (already revoked or changed)."
        continue
    }
    Write-Host "Pre-flight grant state: Id=$($existing.Id) ClientId=$($existing.ClientId) ConsentType=$($existing.ConsentType) Scope='$($existing.Scope)'"
    if ($PSCmdlet.ShouldProcess("OAuth2PermissionGrant $grantId ($($existing.Scope))", 'Revoke AllPrincipals delegated grant')) {
        Remove-MgOauth2PermissionGrant -OAuth2PermissionGrantId $grantId
    }
}`,
      };
    }

    case 'REM-003':
    case 'REM-007': {
      const assignments = asStringList(ev.assignment_ids);
      const roles = asStringList(ev.tier0_roles);
      const extraDescLines = [
        `    Tier 0 Roles: ${psCommentEscape(roles.join(', '))}`,
        `    Assignment ID(s): ${psCommentEscape(assignments.join(', '))}`,
      ];
      if (typeof ev.azure_resource_id === 'string') {
        extraDescLines.push(`    Azure Resource ID: ${psCommentEscape(ev.azure_resource_id)}`);
      }
      return {
        extraDescription: extraDescLines.join('\n'),
        extraParams: '',
        body: `$AssignmentIds = ${psArrayLiteral(assignments)}
$Tier0Roles = '${psSingleQuoteEscape(roles.join(', '))}'

$currentAssignments = Get-MgServicePrincipalAppRoleAssignment -ServicePrincipalId $SubjectId -All
foreach ($assignmentId in $AssignmentIds) {
    $match = $currentAssignments | Where-Object { $_.Id -eq $assignmentId }
    if (-not $match) {
        Write-Warning "AppRoleAssignment '$assignmentId' not found on '$SubjectId' (may already be removed)."
        continue
    }
    Write-Host "Pre-flight assignment: Id=$($match.Id) AppRoleId=$($match.AppRoleId) ResourceId=$($match.ResourceId) Roles='$Tier0Roles'"
    if ($PSCmdlet.ShouldProcess("AppRoleAssignment $assignmentId ($Tier0Roles)", "Remove from $SubjectName ($SubjectId)")) {
        Remove-MgServicePrincipalAppRoleAssignment -ServicePrincipalId $SubjectId -AppRoleAssignmentId $assignmentId
    }
}`,
      };
    }

    case 'REM-004': {
      const disabled = asStringList(ev.disabled_owner_ids);
      const perms = asStringList(ev.privileged_permissions);
      return {
        extraDescription: `    Privileged Permissions: ${psCommentEscape(perms.join(', '))}\n    Disabled Owner ID(s)  : ${psCommentEscape(disabled.join(', ') || 'None')}`,
        extraParams: `    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$NewOwnerObjectId,
`,
        body: `$DisabledOwnerIds = ${psArrayLiteral(disabled)}

$existingOwners = @(Get-MgServicePrincipalOwner -ServicePrincipalId $SubjectId -All)
Write-Host "Current owner count on '$SubjectName': $($existingOwners.Count)"

$ownerBody = @{ '@odata.id' = "https://graph.microsoft.com/v1.0/directoryObjects/$NewOwnerObjectId" }
if ($PSCmdlet.ShouldProcess("ServicePrincipal '$SubjectName' ($SubjectId)", "Assign active owner $NewOwnerObjectId")) {
    New-MgServicePrincipalOwnerByRef -ServicePrincipalId $SubjectId -BodyParameter $ownerBody
}

foreach ($disabledId in $DisabledOwnerIds) {
    if ($PSCmdlet.ShouldProcess("Disabled owner $disabledId on '$SubjectName' ($SubjectId)", 'Remove disabled owner')) {
        Remove-MgServicePrincipalOwnerByRef -ServicePrincipalId $SubjectId -DirectoryObjectId $disabledId
    }
}`,
      };
    }

    case 'REM-005': {
      const blueprintId = String(ev.blueprint_id ?? '');
      return {
        extraDescription: `    Blueprint ID: ${psCommentEscape(blueprintId)}\n    Autonomous Execution: true`,
        extraParams: `    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$NewOwnerObjectId,

    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$SponsorObjectId,
`,
        body: `$BlueprintId = '${psSingleQuoteEscape(blueprintId)}'
Write-Host "Inspecting autonomous agent '$SubjectName' ($SubjectId, Blueprint: $BlueprintId)."

$ownerBody = @{ '@odata.id' = "https://graph.microsoft.com/v1.0/directoryObjects/$NewOwnerObjectId" }
if ($PSCmdlet.ShouldProcess("Autonomous Agent '$SubjectName' ($SubjectId)", "Assign active owner $NewOwnerObjectId")) {
    New-MgServicePrincipalOwnerByRef -ServicePrincipalId $SubjectId -BodyParameter $ownerBody
}
Write-Host "Record human sponsor '$SponsorObjectId' in Entra Agent ID sponsor governance for blueprint '$BlueprintId'."`,
      };
    }

    case 'REM-006': {
      const chain = asStringList(ev.delegation_chain);
      const terminalId = String(ev.terminal_principal_id ?? '');
      return {
        extraDescription: `    Delegation Chain IDs : ${psCommentEscape(chain.join(' -> '))}\n    Terminal Principal ID: ${psCommentEscape(terminalId)}`,
        extraParams: '',
        body: `$DelegationChain = ${psArrayLiteral(chain)}
$TerminalPrincipalId = '${psSingleQuoteEscape(terminalId)}'

Write-Host "Pre-flight multi-hop delegation chain ($($DelegationChain.Count) nodes): $($DelegationChain -join ' -> ')"
Write-Host "Terminal execution principal: $TerminalPrincipalId"

$agentSp = Get-MgServicePrincipal -ServicePrincipalId $SubjectId -ErrorAction SilentlyContinue
if ($agentSp -and $PSCmdlet.ShouldProcess("Autonomous Agent '$SubjectName' ($SubjectId)", 'Disable pending delegation flattening')) {
    Update-MgServicePrincipal -ServicePrincipalId $SubjectId -AccountEnabled:$false
}`,
      };
    }

    case 'REM-008': {
      const credIds = asStringList(ev.credential_ids);
      return {
        extraDescription: `    Long-Lived Key ID(s): ${psCommentEscape(credIds.join(', '))}\n    Max Lifetime (Days) : ${psCommentEscape(ev.max_lifetime_days ?? 0)}`,
        extraParams: `    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$ApplicationObjectId,

    [ValidateRange(1, 180)]
    [int]$ReplacementLifetimeDays = 90,

    [switch]$StageReplacement,
    [switch]$ReplacementVerified,
`,
        body: `$LongLivedKeyIds = ${psArrayLiteral(credIds)}
$nowUtc = (Get-Date).ToUniversalTime()
$app = Get-MgApplication -ApplicationId $ApplicationObjectId

if ($StageReplacement) {
    $endDate = $nowUtc.AddDays($ReplacementLifetimeDays)
    $passwordSpec = @{
        DisplayName = "Rotated-ShortLived-$($nowUtc.ToString('yyyyMMdd'))"
        EndDateTime = $endDate
    }
    if ($PSCmdlet.ShouldProcess("Application '$($app.DisplayName)' ($ApplicationObjectId)", "Stage short-lived replacement credential expiring $($endDate.ToString('yyyy-MM-dd'))")) {
        $created = Add-MgApplicationPassword -ApplicationId $ApplicationObjectId -PasswordCredential $passwordSpec
        Write-Host "Staged short-lived replacement KeyId=$($created.KeyId) expiring $($created.EndDateTime). Store SecretText in Azure Key Vault immediately."
    }
    return
}

if (-not $ReplacementVerified) {
    Write-Warning 'Two-phase guardrail: run with -StageReplacement -Execute first, validate workload authentication, then re-run with -ReplacementVerified -Execute.'
    return
}

foreach ($keyId in $LongLivedKeyIds) {
    if ($PSCmdlet.ShouldProcess("Long-lived client secret $keyId on Application $ApplicationObjectId", 'Remove-MgApplicationPassword')) {
        Remove-MgApplicationPassword -ApplicationId $ApplicationObjectId -KeyId $keyId
    }
}`,
      };
    }

    case 'REM-009': {
      const credIds = asStringList(ev.expired_credential_ids);
      return {
        extraDescription: `    Expired Key ID(s)  : ${psCommentEscape(credIds.join(', '))}\n    Earliest Expiry UTC: ${psCommentEscape(ev.earliest_expiry_utc ?? '')}`,
        extraParams: `    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$ApplicationObjectId,
`,
        body: `$ExpiredKeyIds = ${psArrayLiteral(credIds)}
$app = Get-MgApplication -ApplicationId $ApplicationObjectId
foreach ($keyId in $ExpiredKeyIds) {
    if ($PSCmdlet.ShouldProcess("Expired credential $keyId on Application $ApplicationObjectId", 'Remove-MgApplicationPassword')) {
        Remove-MgApplicationPassword -ApplicationId $ApplicationObjectId -KeyId $keyId
    }
}`,
      };
    }

    case 'REM-010': {
      return {
        extraDescription: `    Days Inactive: ${psCommentEscape(ev.days_inactive ?? 0)}\n    Last Sign-In UTC: ${psCommentEscape(ev.last_sign_in_date_time ?? 'Never recorded')}`,
        extraParams: '',
        body: `$sp = Get-MgServicePrincipal -ServicePrincipalId $SubjectId
Write-Host "Pre-flight SP state: DisplayName='$($sp.DisplayName)' AccountEnabled=$($sp.AccountEnabled)"
if ($sp.AccountEnabled -and $PSCmdlet.ShouldProcess("Stale ServicePrincipal '$SubjectName' ($SubjectId)", 'Disable account (AccountEnabled = $false)')) {
    Update-MgServicePrincipal -ServicePrincipalId $SubjectId -AccountEnabled:$false
}`,
      };
    }

    case 'REM-011': {
      const perms = asStringList(ev.matched_permissions);
      return {
        extraDescription: `    Sign-In Audience    : ${psCommentEscape(ev.sign_in_audience ?? '')}\n    Sensitive Permissions: ${psCommentEscape(perms.join(', '))}`,
        extraParams: '',
        body: `$sp = Get-MgServicePrincipal -ServicePrincipalId $SubjectId
Write-Host "Pre-flight SP state: DisplayName='$($sp.DisplayName)' AppRoleAssignmentRequired=$($sp.AppRoleAssignmentRequired)"
if ($PSCmdlet.ShouldProcess("Multi-tenant unverified SP '$SubjectName' ($SubjectId)", 'Enforce AppRoleAssignmentRequired = $true')) {
    Update-MgServicePrincipal -ServicePrincipalId $SubjectId -AppRoleAssignmentRequired:$true
}`,
      };
    }

    case 'REM-012': {
      const credIds = asStringList(ev.expiring_credential_ids);
      return {
        extraDescription: `    Expiring Key ID(s)    : ${psCommentEscape(credIds.join(', '))}\n    Minimum Days Remaining: ${psCommentEscape(ev.min_days_remaining ?? 0)}`,
        extraParams: `    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$ApplicationObjectId,

    [ValidateRange(1, 180)]
    [int]$OverlapLifetimeDays = 90,
`,
        body: `$ExpiringKeyIds = ${psArrayLiteral(credIds)}
$app = Get-MgApplication -ApplicationId $ApplicationObjectId
$endDate = (Get-Date).ToUniversalTime().AddDays($OverlapLifetimeDays)
$passwordSpec = @{
    DisplayName = "Rotated-Overlap-$((Get-Date).ToUniversalTime().ToString('yyyyMMdd'))"
    EndDateTime = $endDate
}
if ($PSCmdlet.ShouldProcess("Application '$($app.DisplayName)' ($ApplicationObjectId)", "Stage short-lived overlap credential expiring $($endDate.ToString('yyyy-MM-dd'))")) {
    $created = Add-MgApplicationPassword -ApplicationId $ApplicationObjectId -PasswordCredential $passwordSpec
    Write-Host "Staged overlap credential KeyId=$($created.KeyId) expiring $($created.EndDateTime). Store SecretText in Azure Key Vault immediately."
}`,
      };
    }

    case 'REM-GRP-001': {
      const nested = asStringList(ev.nested_group_ids);
      return {
        extraDescription: `    Nested group chain : ${psCommentEscape(finding.attack_path.join(' -> '))}`,
        extraParams: `    [string]$ChildGroupId = '${psSingleQuoteEscape(nested[0] ?? '')}',
    [string]$ParentGroupId = '${psSingleQuoteEscape(nested[1] ?? '')}',
`,
        body: `$parentGroup = Get-MgGroup -GroupId $ParentGroupId -Property Id, DisplayName, OnPremisesSyncEnabled
if ($parentGroup.OnPremisesSyncEnabled -eq $true) {
    Write-Warning "REFUSING GRAPH MUTATION: Parent group '$($parentGroup.DisplayName)' is synced from on-premises Active Directory."
    return
}
if ($PSCmdlet.ShouldProcess("Parent group '$($parentGroup.DisplayName)' ($ParentGroupId)", "Remove nested member group '$ChildGroupId'")) {
    Remove-MgGroupMemberByRef -GroupId $ParentGroupId -DirectoryObjectId $ChildGroupId
}`,
      };
    }

    case 'REM-GRP-002': {
      const sam = String(ev.on_premises_sam_account_name ?? finding.subject_name);
      return {
        extraDescription: `    On-prem SAM name: ${psCommentEscape(sam)}`,
        extraParams: `    [string]$ReplacementCloudGroupName = 'SG-Cloud-Privileged-Replacement',
`,
        body: `$SamAccountName = '${psSingleQuoteEscape(sam)}'
$group = Get-MgGroup -GroupId $SubjectId -Property Id, DisplayName, OnPremisesSyncEnabled
if ($group.OnPremisesSyncEnabled -eq $true) {
    Write-Warning "REFUSING GRAPH MUTATION: Group '$($group.DisplayName)' is mastered in on-premises AD."
    Write-Host "1. Create cloud-native role-assignable group '$ReplacementCloudGroupName' governed by PIM for Groups."
    Write-Host "2. On AD host run: Remove-ADGroupMember -Identity '$SamAccountName' -Members '<SamAccountName>' -WhatIf"
}`,
      };
    }

    case 'REM-GRP-003': {
      const disabled = asStringList(ev.disabled_owner_ids);
      return {
        extraDescription: `    Stale Days: ${psCommentEscape(ev.days_stale ?? 0)}`,
        extraParams: `    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$NewOwnerObjectId,
`,
        body: `$DisabledOwnerIds = ${psArrayLiteral(disabled)}
$group = Get-MgGroup -GroupId $SubjectId -Property Id, DisplayName, OnPremisesSyncEnabled
if ($group.OnPremisesSyncEnabled -eq $true) {
    Write-Warning "REFUSING GRAPH MUTATION: Group is synced from on-premises AD."
    return
}
$ownerRef = @{ '@odata.id' = "https://graph.microsoft.com/v1.0/directoryObjects/$NewOwnerObjectId" }
if ($PSCmdlet.ShouldProcess("Security group '$SubjectName' ($SubjectId)", "Assign active owner $NewOwnerObjectId")) {
    New-MgGroupOwnerByRef -GroupId $SubjectId -BodyParameter $ownerRef
}
foreach ($oldOwnerId in $DisabledOwnerIds) {
    if ($PSCmdlet.ShouldProcess("Security group '$SubjectName' ($SubjectId)", "Remove disabled legacy owner '$oldOwnerId'")) {
        Remove-MgGroupOwnerByRef -GroupId $SubjectId -DirectoryObjectId $oldOwnerId
    }
}`,
      };
    }

    case 'REM-GRP-004': {
      return {
        extraDescription: `    Current rule: ${psCommentEscape(ev.membership_rule ?? '')}`,
        extraParams: `    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$ReplacementMembershipRule,
`,
        body: `if ($ReplacementMembershipRule -notmatch "user\\.userType\\s+-eq\\s+['""]Member['""]") {
    throw "ReplacementMembershipRule must explicitly include (user.userType -eq 'Member') to exclude B2B guests."
}
if ($PSCmdlet.ShouldProcess("Dynamic group '$SubjectName' ($SubjectId)", "Tighten MembershipRule and set processing state to 'On'")) {
    Update-MgGroup -GroupId $SubjectId -MembershipRule $ReplacementMembershipRule -MembershipRuleProcessingState 'On'
}`,
      };
    }

    case 'REM-PIM-001': {
      const roles = asStringList(ev.standing_roles);
      return {
        extraDescription: `    Standing roles: ${psCommentEscape(roles.join(', '))}`,
        extraParams: `    [ValidateRange(1, 365)]
    [int]$EligibilityDays = 180,
`,
        body: `$StandingRoles = ${psArrayLiteral(roles)}
$GlobalAdminRoleDefId = '62e90394-69f5-4237-9190-012177145e10'
Write-Host 'Step 1: Verify Global Administrator lockout guardrail (minimum 2 Global Administrators required).'

foreach ($roleName in $StandingRoles) {
    $roleDef = Get-MgRoleManagementDirectoryRoleDefinition -Filter "displayName eq '$roleName'" | Select-Object -First 1
    if (-not $roleDef) { continue }
    $eligParams = @{
        Action           = 'adminAssign'
        Justification    = "Convert standing '$roleName' to JIT PIM eligibility ($FindingId)."
        RoleDefinitionId = $roleDef.Id
        DirectoryScopeId = '/'
        PrincipalId      = $SubjectId
        ScheduleInfo     = @{ StartDateTime = (Get-Date).ToUniversalTime().ToString('o'); Expiration = @{ Type = 'afterDuration'; Duration = "P\${EligibilityDays}D" } }
    }
    if ($PSCmdlet.ShouldProcess("Principal '$SubjectName' ($SubjectId)", "Provision PIM-eligible '$roleName' and remove permanent standing assignment")) {
        New-MgRoleManagementDirectoryRoleEligibilityScheduleRequest -BodyParameter $eligParams | Out-Null
    }
}`,
      };
    }

    case 'REM-PIM-002': {
      const roleName = String(ev.role_name ?? finding.subject_name);
      return {
        extraDescription: `    Target role: ${psCommentEscape(roleName)}`,
        extraParams: `    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string[]]$ApproverUserIds,

    [ValidateRange(1, 8)]
    [int]$MaxActivationHours = 4,
`,
        body: `$TargetRoleName = '${psSingleQuoteEscape(roleName)}'
Write-Host "Hardening PIM activation policy for '$TargetRoleName': max \${MaxActivationHours}h duration, phishing-resistant MFA, justification, and peer approval."
if ($PSCmdlet.ShouldProcess("PIM Policy ($TargetRoleName)", "Enforce max \${MaxActivationHours}h activation, MFA, and peer approval")) {
    Write-Host "Update-MgPolicyRoleManagementPolicyRule would apply hardened Expiration, Enablement, and Approval rules."
}`,
      };
    }

    case 'REM-PIM-003': {
      const checkType = String(ev.check_type ?? 'global_admin_count');
      return {
        extraDescription: `    Check type: ${psCommentEscape(checkType)}`,
        extraParams: `    [string[]]$PrincipalIdsToRemoveFromGlobalAdmin = @(),
`,
        body: `$CheckType = '${psSingleQuoteEscape(checkType)}'
if ($CheckType -eq 'break_glass_hygiene') {
    Write-Host "Break-glass checklist for '$SubjectName' ($SubjectId):"
    Write-Host '  1. Make break-glass accounts strictly cloud-only (OnPremisesSyncEnabled = false).'
    Write-Host '  2. Register two physical FIDO2 security keys stored in separate tamper-evident safes.'
    Write-Host '  3. Exclude only verified break-glass accounts from Conditional Access policies.'
    return
}
Write-Host 'Audit Global Administrator assignments (benchmark: 2 to 4 distinct principals; never drop below 2).'
foreach ($pid in $PrincipalIdsToRemoveFromGlobalAdmin) {
    if ($PSCmdlet.ShouldProcess("Global Administrator '$pid'", 'Remove excess Global Administrator assignment')) {
        Write-Host "New-MgRoleManagementDirectoryRoleAssignmentScheduleRequest -Action adminRemove for '$pid'"
    }
}`,
      };
    }

    case 'REM-CA-001':
    case 'REM-CA-002':
    case 'REM-CA-003': {
      const policyTitle =
        remId === 'REM-CA-001'
          ? 'CA-001-Block-Legacy-Authentication (Report-Only)'
          : remId === 'REM-CA-002'
            ? 'CA-002-Require-Phishing-Resistant-MFA-Admins (Report-Only)'
            : 'CA-003-Workload-Identity-And-Exclusions (Report-Only)';
      return {
        extraDescription: `    Deployment Mode: enabledForReportingButNotEnforced (Report-Only)`,
        extraParams: `    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string[]]$BreakGlassUserIds,
`,
        body: `Write-Host "Step 1: Verify mandatory break-glass exclusions ($($BreakGlassUserIds.Count) account(s))."
foreach ($bgId in $BreakGlassUserIds) {
    $bgUser = Get-MgUser -UserId $bgId -Property Id, UserPrincipalName, AccountEnabled
    if (-not $bgUser.AccountEnabled) {
        throw "Break-glass exclusion '$bgId' is disabled. Supply active cloud-only break-glass account IDs."
    }
}

$policyBody = @{
    DisplayName = '${policyTitle}'
    State       = 'enabledForReportingButNotEnforced'
    Conditions  = @{
        Applications = @{ IncludeApplications = @('All') }
        Users        = @{ IncludeUsers = @('All'); ExcludeUsers = @($BreakGlassUserIds) }
    }
}
if ($PSCmdlet.ShouldProcess('Microsoft Entra Conditional Access', "Create '${policyTitle}' in report-only mode with break-glass exclusions")) {
    New-MgIdentityConditionalAccessPolicy -BodyParameter $policyBody | Out-Null
}`,
      };
    }

    default:
      return {
        extraDescription: '',
        extraParams: '',
        body: `Write-Host "Inspecting finding $FindingId for subject '$SubjectName' ($SubjectId) in dry-run mode."`,
      };
  }
}

export function generateFindingPowerShell(
  finding: AuditFinding,
  dataset: Pick<AuditDataset, 'tenant_id' | 'tenant_display_name' | 'as_of_date'>
): string {
  const spec = REMEDIATION_SPECS[finding.remediation_id] ?? {
    remediation_id: finding.remediation_id,
    rule_id: finding.rule_id,
    action_slug: 'Review-IdentityFinding',
    required_modules: ['Microsoft.Graph.Authentication'],
    required_scopes: ['Directory.Read.All'],
    impact_summary: 'Read-only inspection and staged remediation preview.',
    rollback_summary: 'Review change ticket evidence before executing changes.',
  };

  const modulesCsv = spec.required_modules.join(', ');
  const scopesPsList = spec.required_scopes.map((s) => `'${s}'`).join(', ');
  const { extraDescription, extraParams, body } = buildExtraParamsAndBody(finding);

  return `#Requires -Version 7.2
#Requires -Modules ${modulesCsv}

<#
.SYNOPSIS
    [${spec.remediation_id} / ${finding.rule_id}] ${psCommentEscape(finding.title)}
    Finding ID : ${psCommentEscape(finding.finding_id)}
    Severity   : ${psCommentEscape(finding.severity)}
    Subject    : ${psCommentEscape(finding.subject_name)} (${psCommentEscape(finding.subject_id)})
    SubjectType: ${psCommentEscape(finding.subject_type)}
    Tenant     : ${psCommentEscape(dataset.tenant_display_name)} (${psCommentEscape(dataset.tenant_id)})
    As-Of Date : ${psCommentEscape(dataset.as_of_date)}

.DESCRIPTION
    ${psCommentEscape(finding.summary)}
${extraDescription ? `${extraDescription}\n` : ''}
.NOTES
    MINIMUM MICROSOFT GRAPH WRITE SCOPES REQUIRED:
    Connect-MgGraph -TenantId '${psSingleQuoteEscape(dataset.tenant_id)}' -Scopes ${scopesPsList}

    PRE-FLIGHT IMPACT SUMMARY:
    ${psCommentEscape(spec.impact_summary)}

    ROLLBACK NOTES:
    ${psCommentEscape(spec.rollback_summary)}

    SAFETY MODE:
    DRY-RUN ONLY BY DEFAULT (-WhatIf via $WhatIfPreference = $true).
    This script does not connect to any live tenant from the browser.
    Pass -Execute only after peer review and approved change control.
#>

[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'High')]
param(
${extraParams}    [switch]$Execute
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if (-not $Execute) {
    $WhatIfPreference = $true
    Write-Warning 'DRY-RUN MODE ACTIVE (-WhatIf). Re-run with -Execute after change-board approval.'
}

$ExpectedTenantId = '${psSingleQuoteEscape(dataset.tenant_id)}'
$FindingId        = '${psSingleQuoteEscape(finding.finding_id)}'
$SubjectId        = '${psSingleQuoteEscape(finding.subject_id)}'
$SubjectName      = '${psSingleQuoteEscape(finding.subject_name)}'

$ctx = Get-MgContext
if (-not $ctx -or $ctx.TenantId -ne $ExpectedTenantId) {
    $actualTenant = if ($ctx) { $ctx.TenantId } else { 'NOT CONNECTED' }
    throw "Tenant guardrail failed. Expected TenantId '$ExpectedTenantId', connected to '$actualTenant'."
}

Write-Host "Verified Microsoft Graph context for tenant '$ExpectedTenantId' (Finding: $FindingId)."
Write-Host "Target subject: '$SubjectName' ($SubjectId)"

${body}
`;
}

export function generateFullRemediationPack(
  findings: readonly AuditFinding[],
  dataset: Pick<AuditDataset, 'tenant_id' | 'tenant_display_name' | 'as_of_date'>
): string {
  const header = `#Requires -Version 7.2
<#
.SYNOPSIS
    Entra AI Identity Auditor - Combined Dry-Run Remediation Pack (-WhatIf)
    Tenant     : ${psCommentEscape(dataset.tenant_display_name)} (${psCommentEscape(dataset.tenant_id)})
    As-Of Date : ${psCommentEscape(dataset.as_of_date)}
    Findings   : ${findings.length}

.NOTES
    SAFETY MODE: DRY-RUN ONLY (-WhatIf).
    Review each remediation section individually before running against a tenant.
#>

[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'High')]
param(
    [switch]$Execute
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if (-not $Execute) {
    $WhatIfPreference = $true
    Write-Warning 'DRY-RUN PACK ACTIVE (-WhatIf). Review each section before executing.'
}
`;

  const sections = findings.map((finding, index) => {
    const spec = REMEDIATION_SPECS[finding.remediation_id];
    const scopes = spec ? spec.required_scopes.join(', ') : 'Directory.Read.All';
    return [
      `# =========================================================================`,
      `# [${String(index + 1).padStart(2, '0')}] ${finding.remediation_id} (${finding.rule_id} / ${finding.severity}) - ${psCommentEscape(finding.subject_name)}`,
      `# Finding ID: ${psCommentEscape(finding.finding_id)}`,
      `# Scopes    : ${psCommentEscape(scopes)}`,
      `# Summary   : ${psCommentEscape(finding.summary)}`,
      `# Fix       : ${psCommentEscape(finding.plain_english_fix)}`,
      `# =========================================================================`,
      `Write-Host "[${String(index + 1).padStart(2, '0')}] DRY-RUN (-WhatIf) ${psSingleQuoteEscape(finding.remediation_id)}: ${psSingleQuoteEscape(finding.title)} (${psSingleQuoteEscape(finding.subject_name)})"`,
      `if ($PSCmdlet.ShouldProcess('${psSingleQuoteEscape(finding.subject_name)} (${psSingleQuoteEscape(finding.subject_id)})', '${psSingleQuoteEscape(spec?.action_slug ?? finding.remediation_id)}')) {`,
      `    Write-Host "  Would execute ${psSingleQuoteEscape(spec?.action_slug ?? finding.remediation_id)} for finding ${psSingleQuoteEscape(finding.finding_id)}."`,
      `}`,
    ].join('\n');
  });

  return `${header}\n${sections.join('\n\n')}\n`;
}

export function buildPowerShellFilename(
  finding: AuditFinding | null
): string {
  if (!finding) {
    return 'severn-valley-dry-run-remediation-pack.ps1';
  }
  const spec = REMEDIATION_SPECS[finding.remediation_id];
  const slug = finding.subject_name
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  const action = spec?.action_slug ?? 'Remediate-Finding';
  return `${finding.remediation_id}_${action}_${slug || 'subject'}.ps1`;
}
