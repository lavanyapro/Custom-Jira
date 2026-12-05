/**
 * Realistic demo data for a ~55-person neonatal medical-technology company:
 * 5 teams, 7 Jira projects, three closed sprints + one active sprint per team,
 * a backlog, releases and regulatory milestones.
 *
 * Deterministic for a given day (seeded PRNG) so screenshots and reviews are
 * stable, and all dates are relative to `now` so the data always looks current.
 * Names are invented.
 */
import type { DashboardSnapshot, Issue, IssueType, Priority, Project, Release, Sprint, StatusCategory, Team } from '../types.ts';

const DAY = 86_400_000;

interface TeamSeed {
  team: Team;
  projects: { key: string; name: string }[];
  people: string[];
  sprintPrefix: string;
  /** Typical committed points per sprint. */
  capacity: number;
  stories: string[];
  bugs: string[];
  tasks: string[];
}

const SEEDS: TeamSeed[] = [
  {
    team: { id: 'firmware', name: 'Firmware', projectKeys: ['FWINC', 'FWMON'] },
    projects: [
      { key: 'FWINC', name: 'NeoTherm Incubator Firmware' },
      { key: 'FWMON', name: 'VitalSense Monitor Firmware' },
    ],
    people: ['Priya Raman', 'Marcus Lindqvist', 'Elena Sokolova', 'Tom Okafor', 'Hiro Tanaka', 'Grace Mbeki', 'Luis Ortega'],
    sprintPrefix: 'FW',
    capacity: 42,
    stories: [
      'Closed-loop skin-temperature control with adaptive PID tuning',
      'Humidity setpoint ramp profile for extremely-low-birth-weight mode',
      'Dual-sensor air temperature cross-check and fault annunciation',
      'Bootloader signed-image verification (secure boot)',
      'SpO₂ alarm escalation tiers per IEC 60601-1-8',
      'Heart-rate trend buffer for 24 h review',
      'Battery-backup transition under 50 ms on mains loss',
      'Over-the-air update rollback on failed self-test',
      'Kangaroo-care mode with relaxed alarm thresholds',
      'Watchdog supervision for heater control task',
      'CAN bus diagnostic counters exposed to service menu',
      'Event log export over USB with checksum',
    ],
    bugs: [
      'Heater duty cycle overshoots after door-open recovery',
      'Intermittent sensor-disconnect alarm on cold start',
      'Alarm silence timer resets on screen rotation',
      'RTC drift of ~4 s/day on Rev C boards',
      'SpO₂ waveform freezes after probe re-attach',
      'Humidity reading NaN when reservoir empty',
    ],
    tasks: [
      'Static analysis (MISRA C) findings triage',
      'Unit-test coverage for thermal control module',
      'Update SOUP list for RTOS 10.5',
      'Hardware-in-the-loop rig calibration',
      'Code review checklist update for IEC 62304 class C',
    ],
  },
  {
    team: { id: 'hardware', name: 'Hardware', projectKeys: ['HWSEN'] },
    projects: [{ key: 'HWSEN', name: 'Sensor & Hardware Platform' }],
    people: ['Anika Patel', 'Jonas Becker', 'Fatima Al-Sayed', 'Ben Carter', 'Mei Chen', 'Oliver Grant'],
    sprintPrefix: 'HW',
    capacity: 30,
    stories: [
      'Rev D sensor board layout with isolated ground plane',
      'Low-noise front end for neonatal ECG electrodes',
      'Skin-temperature probe connector keyed redesign',
      'Heater element thermal fuse placement study',
      'EMC pre-compliance fixes for radiated emissions',
      'Silicone probe overmould for reduced skin pressure',
      'Power-supply hold-up capacitor sizing',
      'Fan acoustic noise reduction below 45 dBA',
    ],
    bugs: [
      'ESD failure on USB service port at ±8 kV',
      'Thermistor tolerance stack-up out of spec at 37 °C',
      'Hood hinge micro-switch bounce',
      'Display backlight flicker at low PWM',
    ],
    tasks: [
      'DVT build: order 20 units from CM',
      'BOM cost review for Rev D',
      'Update DFMEA for heater assembly',
      'Supplier qualification: probe cable vendor',
    ],
  },
  {
    team: { id: 'clinical', name: 'Clinical Software', projectKeys: ['CSW', 'EHR'] },
    projects: [
      { key: 'CSW', name: 'NICU Clinical Dashboard' },
      { key: 'EHR', name: 'EHR / HL7 FHIR Integration' },
    ],
    people: ['Rachel Kim', 'Samuel Adeyemi', 'Lena Fischer', 'Diego Ramirez', 'Aisha Rahman', 'Noah Bennett', 'Ingrid Holm', 'Kofi Mensah'],
    sprintPrefix: 'CS',
    capacity: 48,
    stories: [
      'Central station view for up to 24 incubators',
      'Alarm history timeline with acknowledgement audit trail',
      'FHIR Observation export for temperature and SpO₂',
      'HL7 v2 ADT feed for admit/transfer/discharge',
      'Role-based access for charge nurse vs. bedside nurse',
      'Shift handover summary report (PDF)',
      'Trend overlays for weight and feeding',
      'SSO via hospital SAML IdP',
      'Configurable alarm limit presets per gestational age',
      'Patient context banner with two-identifier check',
      'Downtime mode with local caching',
    ],
    bugs: [
      'Timezone offset wrong on DST boundary in trend chart',
      'ADT merge message creates duplicate patient',
      'Session timeout does not clear PHI from cache',
      'Export truncates notes over 2,000 chars',
      'Central station tile shows stale bed after transfer',
    ],
    tasks: [
      'Penetration test remediation plan',
      'Upgrade API gateway TLS configuration',
      'Load test: 50 concurrent central stations',
      'Threat model update for FHIR endpoints',
    ],
  },
  {
    team: { id: 'qareg', name: 'QA / Regulatory', projectKeys: ['QREG'] },
    projects: [{ key: 'QREG', name: 'Quality & Regulatory' }],
    people: ['Margaret O’Neill', 'Arjun Mehta', 'Claire Dubois', 'Yusuf Kaya', 'Hannah Lee'],
    sprintPrefix: 'QR',
    capacity: 26,
    stories: [
      '510(k) predicate comparison table – NeoTherm 4.x',
      'Software verification protocol: thermal control',
      'Usability validation study protocol (IEC 62366)',
      'Risk management file update (ISO 14971)',
      'Traceability matrix: requirements → tests',
      'Cybersecurity documentation per FDA premarket guidance',
      'Biocompatibility rationale for probe overmould',
    ],
    bugs: [
      'Verification test VT-118 fails intermittently on HIL rig',
      'Traceability gaps for SpO₂ alarm requirements',
      'CAPA-221: labeling inconsistency on IFU',
    ],
    tasks: [
      'Internal audit: design controls (ISO 13485 §7.3)',
      'Complaint trend review – Q4',
      'Update DHF index',
      'Supplier audit report – PCB assembler',
      'Training records review',
    ],
  },
  {
    team: { id: 'mobile', name: 'Mobile App', projectKeys: ['MOB'] },
    projects: [{ key: 'MOB', name: 'Parent Connect Mobile App' }],
    people: ['Zoe Martin', 'Ethan Brooks', 'Sofia Rossi', 'Kenji Sato', 'Amara Nwosu', 'Lucas Silva'],
    sprintPrefix: 'MOB',
    capacity: 36,
    stories: [
      'Secure photo sharing from NICU to parents',
      'Daily care summary push notification',
      'Bilingual onboarding (EN/ES)',
      'Visiting-hours and unit info screen',
      'Accessibility: Dynamic Type and VoiceOver labels',
      'Biometric unlock with session timeout',
      'Feeding diary sync with clinical dashboard',
      'In-app consent capture with e-signature',
    ],
    bugs: [
      'Android 15: notification channel not created on upgrade',
      'Photo upload stalls on hospital guest Wi-Fi',
      'Crash on iPad split view in settings',
      'Wrong baby shown after switching linked profiles',
    ],
    tasks: [
      'App Store privacy nutrition label update',
      'Upgrade React Native to latest LTS',
      'Crash-free sessions dashboard in observability tool',
    ],
  },
];

// ---------------------------------------------------------------- PRNG ----

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;
const pick = <T,>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
const between = (rng: Rng, min: number, max: number) => min + rng() * (max - min);
function weighted<T>(rng: Rng, entries: readonly (readonly [T, number])[]): T {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [value, w] of entries) {
    if ((r -= w) <= 0) return value;
  }
  return entries[entries.length - 1][0];
}

const PRIORITIES = [
  ['Highest', 6],
  ['High', 22],
  ['Medium', 50],
  ['Low', 17],
  ['Lowest', 5],
] as const satisfies readonly (readonly [Priority, number])[];

const ACTIVE_STATUS = [
  ['todo', 18],
  ['inprogress', 22],
  ['review', 13],
  ['blocked', 6],
  ['done', 41],
] as const satisfies readonly (readonly [StatusCategory, number])[];

const STATUS_NAME: Record<StatusCategory, string[]> = {
  todo: ['To Do', 'Selected for Development'],
  inprogress: ['In Progress'],
  review: ['In Review', 'In QA', 'Verification'],
  blocked: ['Blocked'],
  done: ['Done'],
};

const POINTS = [1, 2, 3, 3, 5, 5, 8] as const;

// ------------------------------------------------------------ generator ---

export function generateMockSnapshot(now: Date = new Date()): DashboardSnapshot {
  const dayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const rng = mulberry32(dayStart / DAY);
  const t = now.getTime();
  const iso = (ms: number) => new Date(Math.min(ms, t)).toISOString();

  const teams: Team[] = [];
  const projects: Project[] = [];
  const sprints: Sprint[] = [];
  const issues: Issue[] = [];
  const counters = new Map<string, number>();
  const nextKey = (projectKey: string) => {
    const n = (counters.get(projectKey) ?? 100 + Math.floor(rng() * 300)) + 1;
    counters.set(projectKey, n);
    return `${projectKey}-${n}`;
  };

  // Every team runs 2-week sprints; stagger start days a little per team.
  SEEDS.forEach((seed, teamIndex) => {
    teams.push(seed.team);
    for (const p of seed.projects) projects.push({ ...p, teamId: seed.team.id });

    const activeStart = t - (6 + teamIndex * 1.5) * DAY;
    const sprintNo = 38 + teamIndex * 3;
    const teamSprints: Sprint[] = [];
    for (let s = -3; s <= 1; s++) {
      const start = activeStart + s * 14 * DAY;
      teamSprints.push({
        id: `${seed.team.id}-${sprintNo + s}`,
        name: `${seed.sprintPrefix} Sprint ${sprintNo + s}`,
        state: s < 0 ? 'closed' : s === 0 ? 'active' : 'future',
        startDate: new Date(start).toISOString(),
        endDate: new Date(start + 14 * DAY).toISOString(),
        teamId: seed.team.id,
      });
    }
    sprints.push(...teamSprints);

    const makeIssue = (sprint: Sprint | null, category: StatusCategory): Issue => {
      const type: IssueType = weighted(rng, [
        ['Story', 55],
        ['Bug', 22],
        ['Task', 23],
      ] as const);
      const summary = pick(rng, type === 'Story' ? seed.stories : type === 'Bug' ? seed.bugs : seed.tasks);
      const project = pick(rng, seed.projects);
      const priority: Priority = type === 'Bug' ? weighted(rng, [['Highest', 14], ['High', 36], ['Medium', 40], ['Low', 10]] as const) : weighted(rng, PRIORITIES);
      const points = type === 'Task' && rng() < 0.3 ? null : pick(rng, POINTS);

      const sStart = sprint?.startDate ? Date.parse(sprint.startDate) : t - between(rng, 10, 60) * DAY;
      const sEnd = sprint?.endDate ? Date.parse(sprint.endDate) : t;
      const created = sStart - between(rng, 2, 30) * DAY;

      let inProgressAt: number | null = null;
      let resolvedAt: number | null = null;
      let statusChangedAt = created;

      if (category === 'done') {
        const windowEnd = Math.min(sEnd, t);
        inProgressAt = between(rng, sStart, sStart + (windowEnd - sStart) * 0.6);
        resolvedAt = Math.min(windowEnd - between(rng, 0, 0.5) * DAY, inProgressAt + between(rng, 0.6, 9) * DAY);
        resolvedAt = Math.max(resolvedAt, inProgressAt + 0.3 * DAY);
        statusChangedAt = resolvedAt;
      } else if (category !== 'todo') {
        // Skew a share of in-flight work to look stuck so the aging table has content.
        const ageDays = rng() < 0.2 ? between(rng, 5.5, 13) : between(rng, 0.2, 4.5);
        statusChangedAt = Math.max(t - ageDays * DAY, created + DAY);
        inProgressAt = Math.max(created + 0.5 * DAY, statusChangedAt - between(rng, 0, 3) * DAY);
      }

      return {
        key: nextKey(project.key),
        summary,
        type,
        status: pick(rng, STATUS_NAME[category]),
        statusCategory: category,
        priority,
        assignee: category === 'todo' && rng() < 0.35 ? null : pick(rng, seed.people),
        teamId: seed.team.id,
        projectKey: project.key,
        storyPoints: points,
        sprintIds: sprint ? [sprint.id] : [],
        flagged: category !== 'done' && (category === 'blocked' ? rng() < 0.6 : rng() < 0.04),
        created: iso(created),
        updated: iso(Math.max(statusChangedAt, t - between(rng, 0, 3) * DAY)),
        statusChangedAt: iso(statusChangedAt),
        inProgressAt: inProgressAt ? iso(inProgressAt) : null,
        resolvedAt: resolvedAt ? iso(resolvedAt) : null,
        labels: rng() < 0.3 ? [pick(rng, ['iec-62304', 'risk-control', 'cybersecurity', 'usability', 'customer-reported'])] : [],
      };
    };

    // Closed sprints: most committed work done, some carried over (still open, now in backlog/next).
    for (const sprint of teamSprints.filter((s) => s.state === 'closed')) {
      let committed = 0;
      const target = seed.capacity * between(rng, 0.85, 1.1);
      while (committed < target) {
        const done = rng() < 0.92;
        const issue = makeIssue(sprint, done ? 'done' : 'todo');
        if (!done) {
          // Carry-over: also belongs to the active sprint now.
          issue.sprintIds.push(teamSprints[3].id);
          issue.statusCategory = 'inprogress';
          issue.status = 'In Progress';
          issue.inProgressAt = new Date(Date.parse(sprint.startDate!) + 3 * DAY).toISOString();
          issue.statusChangedAt = issue.inProgressAt;
        }
        committed += issue.storyPoints ?? 1;
        issues.push(issue);
      }
    }

    // Active sprint.
    const active = teamSprints[3];
    let committed = 0;
    const target = seed.capacity * between(rng, 0.9, 1.08);
    while (committed < target) {
      const issue = makeIssue(active, weighted(rng, ACTIVE_STATUS));
      committed += issue.storyPoints ?? 1;
      issues.push(issue);
    }

    // Next sprint (planned) + backlog.
    for (let i = 0; i < 6; i++) issues.push(makeIssue(teamSprints[4], 'todo'));
    for (let i = 0; i < 10 + Math.floor(rng() * 8); i++) issues.push(makeIssue(null, 'todo'));
    // Kanban-style work done outside sprints (support, quick fixes).
    for (let i = 0; i < 4; i++) issues.push(makeIssue(null, 'done'));
  });

  // Make sure there is at least one critical blocker so the alert styling is visible.
  const critical = issues.find((i) => i.statusCategory === 'blocked');
  if (critical) {
    critical.priority = 'Highest';
    critical.flagged = true;
  }

  return {
    schemaVersion: 1,
    source: 'mock',
    generatedAt: now.toISOString(),
    jiraBaseUrl: 'https://your-company.atlassian.net',
    staleDays: 5,
    teams,
    projects,
    sprints,
    issues,
    releases: mockReleases(t),
  };
}

function mockReleases(t: number): Release[] {
  const d = (days: number) => new Date(t + days * DAY).toISOString().slice(0, 10);
  const r = (
    id: string,
    name: string,
    projectKey: string,
    teamId: string,
    kind: Release['kind'],
    startIn: number,
    dueIn: number,
    total: number,
    done: number,
    description?: string,
  ): Release => ({
    id,
    name,
    projectKey,
    teamId,
    kind,
    startDate: d(startIn),
    releaseDate: d(dueIn),
    released: done >= total && dueIn <= 0,
    totalIssues: total,
    doneIssues: done,
    description,
  });
  return [
    r('rel-mob-193', 'Parent Connect 1.9.3', 'MOB', 'mobile', 'release', -30, -6, 22, 22, 'Hotfix: notification channels on Android 15'),
    r('rel-fwmon-281', 'VitalSense FW 2.8.1', 'FWMON', 'firmware', 'release', -40, 10, 26, 22, 'SpO₂ alarm escalation fix'),
    r('rel-csw-31', 'NICU Dashboard 3.1', 'CSW', 'clinical', 'release', -35, 17, 58, 37),
    r('rel-fwinc-42', 'NeoTherm FW 4.2', 'FWINC', 'firmware', 'release', -60, 24, 71, 51, 'Adaptive skin-temperature control'),
    r('rel-qreg-iec', 'IEC 62304 Surveillance Audit', 'QREG', 'qareg', 'regulatory', -45, 31, 40, 28, 'Notified-body audit of software lifecycle'),
    r('rel-hw-dvt', 'Sensor Board Rev D – DVT', 'HWSEN', 'hardware', 'milestone', -50, 38, 44, 18, 'Design verification build'),
    r('rel-mob-20', 'Parent Connect 2.0', 'MOB', 'mobile', 'release', -28, 45, 64, 37),
    r('rel-ehr-fhir', 'HL7 FHIR Interface v1.0', 'EHR', 'clinical', 'release', -20, 52, 49, 20),
    r('rel-qreg-510k', 'FDA 510(k) Submission – NeoTherm 4.x', 'QREG', 'qareg', 'regulatory', -90, 75, 83, 38, 'Premarket notification package'),
  ];
}
