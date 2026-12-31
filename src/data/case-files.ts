import { CaseFile, CaseFileId } from './types';

export const CASE_FILES: CaseFile[] = [
  {
    id: 'mgm-2023',
    code: 'CF-01',
    title: 'MGM Resorts - Helpdesk Impersonation',
    organisation: 'MGM Resorts International',
    dateLabel: 'September 2023',
    threatActor: 'Scattered Spider (UNC3944)',
    attackTheme: 'Helpdesk Social Engineering & MFA Reset',
    summary:
      'Public reporting linked the September 2023 MGM Resorts disruption to social engineering against the IT helpdesk, where attackers impersonated an employee to obtain an authentication reset and gain privileged access.',
    linkedMission: {
      planNumber: 3,
      playableMissionId: 4,
      missionTitle: 'The Helpdesk Call',
      connectionNote:
        'Mission 3 puts you on the receiving end of high-pressure helpdesk reset calls (with a 2027 AI voice-clone twist) where calling back on a known company number stops account takeover.',
    },
    verifiedFacts: [
      'Ars Technica reported in September 2023 that a phone call to the IT helpdesk was likely all it took to gain initial access to MGM Resorts, disrupting hotel, casino, and payment operations.',
      'CISA and the FBI (Joint Advisory AA23-320A) reported that Scattered Spider actors research target staff on social media and public directories, then make fraudulent phone calls to employees and IT helpdesks to impersonate them.',
      'By persuading helpdesk staff to reset passwords or enrol a new multi-factor authentication (MFA) device, attackers obtain valid credentials and bypass standard sign-in controls.',
    ],
    attackPattern: [
      {
        step: 1,
        stage: 'Initial Reconnaissance',
        detail:
          'Attackers research target employees on social media and public profiles to learn names, job roles, and reporting lines.',
      },
      {
        step: 2,
        stage: 'Helpdesk Social Engineering Call',
        detail:
          'An attacker rings the IT helpdesk pretending to be the employee, creating urgency to rush normal identity checks.',
      },
      {
        step: 3,
        stage: 'Identity & MFA Reset',
        detail:
          'The helpdesk resets the password or enrols an attacker-controlled MFA device without out-of-band verification.',
      },
      {
        step: 4,
        stage: 'Lateral Movement & Disruption',
        detail:
          'Using the hijacked identity, the attackers escalate privileges across identity and cloud systems and disrupt business operations.',
      },
    ],
    defensiveTakeaways: [
      {
        practice: 'Out-of-band callback verification',
        gameMapping:
          'Never treat a rushed voice or familiar details as proof of identity. Hold the reset and ring the employee back on a verified number already saved on file (Mission 3: Hold & Call Back; Helpdesk Callback Kit).',
        controlIds: ['helpdesk-verification'],
      },
      {
        practice: 'Manager sign-off for high-access resets',
        gameMapping:
          'Require a second check with a known line manager or live video ID confirmation before resetting MFA or passwords on senior or admin accounts.',
        controlIds: ['helpdesk-verification', 'identity-threat-detection'],
      },
      {
        practice: 'Phishing-resistant MFA (passkeys)',
        gameMapping:
          'Protect admin and senior accounts with hardware-bound passkeys and watch for anomalous login locations so stolen or reset codes cannot be abused silently (Device Login Keys and Sign-In Threat Alerts).',
        controlIds: ['passkeys-admins', 'identity-threat-detection'],
      },
    ],
    sources: [
      {
        title: 'A phone call to helpdesk was likely all it took to hack MGM',
        publisher: 'Ars Technica',
        publishedDate: 'September 2023',
        url: 'https://arstechnica.com/security/2023/09/a-phone-call-to-helpdesk-was-likely-all-it-took-to-hack-mgm/',
      },
      {
        title: 'Joint Cybersecurity Advisory AA23-320A: Scattered Spider',
        publisher: 'CISA & FBI',
        publishedDate: 'November 2023',
        url: 'https://www.cisa.gov/news-events/cybersecurity-advisories/aa23-320a',
      },
      {
        title: 'Mitigating malware and ransomware attacks',
        publisher: 'UK NCSC',
        publishedDate: 'Public guidance',
        url: 'https://www.ncsc.gov.uk/guidance/mitigating-malware-and-ransomware-attacks',
      },
    ],
  },
  {
    id: 'midnight-blizzard-2024',
    code: 'CF-02',
    title: 'Microsoft - Legacy Test Tenant & Rogue OAuth App',
    organisation: 'Microsoft Corporation',
    dateLabel: 'January 2024',
    threatActor: 'Midnight Blizzard (Nobelium / APT29)',
    attackTheme: 'Password Spray & Malicious OAuth Applications',
    summary:
      'Microsoft disclosed that Midnight Blizzard password-sprayed a legacy non-production test tenant account without MFA, pivoted through an over-privileged test OAuth app, and accessed corporate Exchange Online mailboxes.',
    linkedMission: {
      planNumber: 5,
      playableMissionId: 5,
      missionTitle: 'Rogue OAuth App',
      connectionNote:
        'Mission 5 (in North Quay Payments and Cambrian Water) recreates this exact attack chain: a non-MFA legacy test account, a rogue OAuth client secret, and tenant-wide Exchange mailbox permissions.',
    },
    verifiedFacts: [
      'Microsoft reported on 19 January 2024 that Midnight Blizzard used a password spray attack to compromise a legacy non-production test tenant account that did not have multi-factor authentication (MFA) enabled.',
      'From that test account, the attackers identified and compromised a legacy test OAuth application that held elevated access into Microsoft\'s corporate environment.',
      'The attackers created additional malicious OAuth applications, granted them the Exchange Online full_access_as_app role, and used those app tokens to access corporate email accounts, including senior leadership and cybersecurity and legal staff.',
    ],
    attackPattern: [
      {
        step: 1,
        stage: 'Password Spray on Non-MFA Test Account',
        detail:
          'Attackers run low-volume password spraying against an overlooked legacy non-production test tenant account lacking MFA.',
      },
      {
        step: 2,
        stage: 'Legacy OAuth App Compromise',
        detail:
          'Using the test account, attackers locate and take over an old test OAuth application that retains elevated corporate permissions.',
      },
      {
        step: 3,
        stage: 'Malicious OAuth App Creation & Consent',
        detail:
          'Attackers register additional malicious OAuth apps and grant them broad app-only permissions such as full_access_as_app.',
      },
      {
        step: 4,
        stage: 'Exchange Online Mailbox Access',
        detail:
          'The malicious OAuth apps authenticate with app-only tokens, bypassing human MFA to read targeted corporate and security mailboxes.',
      },
    ],
    defensiveTakeaways: [
      {
        practice: 'Enforce MFA and Conditional Access on test tenants',
        gameMapping:
          'Every account, including legacy, QA, and sandbox test accounts, must sit behind MFA and Conditional Access so forgotten test logins cannot become backdoors (Mission 5: Revoke Secret, Disable & Enforce MFA).',
        controlIds: ['identity-threat-detection', 'passkeys-admins'],
      },
      {
        practice: 'Audit and remove stale OAuth apps and secrets',
        gameMapping:
          'Inventory enterprise apps regularly, disable unowned legacy apps, and revoke rogue client secrets and active tokens immediately rather than only resetting a user password (Leaked Password Scanner and Auto Access Checks).',
        controlIds: ['secrets-scanning', 'access-review-automation'],
      },
      {
        practice: 'Least-privilege app permissions and admin consent',
        gameMapping:
          'Block unverified user self-consent, avoid tenant-wide full_access_as_app, and lock mailbox apps strictly to named mailboxes (Mission 5 OAuth governance standard; AI Helper Guardrails).',
        controlIds: ['agent-permission-guardrails'],
      },
    ],
    sources: [
      {
        title: 'Microsoft Actions Following Attack by Nation State Actor Midnight Blizzard',
        publisher: 'Microsoft Security Response Center (MSRC)',
        publishedDate: '19 January 2024',
        url: 'https://msrc.microsoft.com/blog/2024/01/microsoft-actions-following-attack-by-nation-state-actor-midnight-blizzard/',
      },
      {
        title: 'Midnight Blizzard: Guidance for Responders on Nation-State Attack',
        publisher: 'Microsoft Security Blog',
        publishedDate: '25 January 2024',
        url: 'https://www.microsoft.com/en-us/security/blog/2024/01/25/midnight-blizzard-guidance-for-responders-on-nation-state-attack/',
      },
      {
        title: 'NIST SP 800-207: Zero Trust Architecture',
        publisher: 'NIST',
        publishedDate: 'August 2020',
        url: 'https://csrc.nist.gov/pubs/sp/800/207/final',
      },
    ],
  },
  {
    id: 'snowflake-unc5537-2024',
    code: 'CF-03',
    title: 'Snowflake Customer Accounts - Stolen Credentials Without MFA',
    organisation: 'Multiple Snowflake Customer Organisations',
    dateLabel: 'June 2024',
    threatActor: 'UNC5537',
    attackTheme: 'Stolen Single-Factor Credentials & Missing IP Allowlists',
    summary:
      'Mandiant reported that UNC5537 targeted multiple organisations\' Snowflake customer instances using stolen single-factor credentials harvested primarily by infostealer malware, where neither MFA nor network allowlists were enforced.',
    linkedMission: {
      planNumber: 11,
      playableMissionId: 11,
      missionTitle: 'Leaked Service Account Secrets',
      connectionNote:
        'Mission 11 (in North Quay Payments and Cambrian Water) models this data-warehouse threat: exposed static keys replayed from unfamiliar overseas IPs with no MFA or network allowlist.',
    },
    verifiedFacts: [
      'In June 2024, Mandiant reported that UNC5537 accessed multiple organisations\' Snowflake customer instances using valid stolen customer credentials rather than exploiting a vulnerability in the Snowflake platform.',
      'Mandiant observed that the credentials were primarily stolen by infostealer malware on infected contractor and employee devices, with many exposed credentials left unrotated for extended periods.',
      'Every impacted customer account investigated by Mandiant did not have multi-factor authentication (MFA) enabled and did not enforce network allowlists restricting sign-ins to approved IP addresses.',
    ],
    attackPattern: [
      {
        step: 1,
        stage: 'Infostealer & Exposed Credentials',
        detail:
          'Attackers collect stolen customer usernames and static passwords from infostealer logs or exposed tickets and code repositories.',
      },
      {
        step: 2,
        stage: 'Single-Factor Sign-In Without IP Allowlist',
        detail:
          'Attackers sign into cloud data-warehouse accounts from external servers where MFA is switched off and no IP allowlist blocks unfamiliar addresses.',
      },
      {
        step: 3,
        stage: 'Bulk Data Querying & Exfiltration',
        detail:
          'Using valid single-factor access, attackers run automated discovery queries and bulk-export sensitive customer tables for extortion.',
      },
    ],
    defensiveTakeaways: [
      {
        practice: 'Enforce MFA on every human account',
        gameMapping:
          'Require phishing-resistant MFA on every interactive cloud and warehouse account so a stolen password alone can never grant sign-in (Device Login Keys (Passkeys)).',
        controlIds: ['passkeys-admins'],
      },
      {
        practice: 'Move service accounts to managed identities and rotate leaked keys immediately',
        gameMapping:
          'Replace long-lived static service-account passwords with short-lived tokens or managed identities, and revoke exposed secrets on the spot rather than waiting for a release window (Mission 11; Leaked Password Scanner).',
        controlIds: ['secrets-scanning'],
      },
      {
        practice: 'Enforce network IP allowlists and threat monitoring',
        gameMapping:
          'Lock automated warehouse logins strictly to approved corporate IP ranges and watch for bulk metadata discovery or overseas sign-ins (Sign-In Threat Alerts).',
        controlIds: ['identity-threat-detection'],
      },
    ],
    sources: [
      {
        title: 'UNC5537 Targets Snowflake Customer Instances for Data Theft and Extortion',
        publisher: 'Mandiant / Google Cloud Blog',
        publishedDate: 'June 2024',
        url: 'https://cloud.google.com/blog/topics/threat-intelligence/unc5537-snowflake-data-theft-extortion',
      },
      {
        title: 'Multi-factor authentication for online services',
        publisher: 'UK NCSC',
        publishedDate: 'Public guidance',
        url: 'https://www.ncsc.gov.uk/guidance/multi-factor-authentication-online-services',
      },
    ],
  },
];

export function getCaseFileById(id: CaseFileId): CaseFile | undefined {
  return CASE_FILES.find((cf) => cf.id === id);
}

export function getCaseFileForMission(playableMissionId: number): CaseFile | undefined {
  return CASE_FILES.find((cf) => cf.linkedMission.playableMissionId === playableMissionId);
}

export function getCaseFileForPlanNumber(planNumber: number): CaseFile | undefined {
  return CASE_FILES.find((cf) => cf.linkedMission.planNumber === planNumber);
}
