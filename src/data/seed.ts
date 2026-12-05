/**
 * Demo workspace for a neonatal medical-technology company: 5 teams,
 * 7 projects, sprints, releases, ~300 issues and some comments.
 * Names are invented. Dates are relative to `now` so the data looks current.
 */
import type { Comment, Issue, IssueType, Member, Priority, Project, Release, Sprint, Status, Team, Workspace } from '../types.ts';

const DAY = 86_400_000;

interface TeamSeed {
  team: Team;
  projects: { key: string; name: string; components: string[] }[];
  people: string[];
  title: string;
  capacity: number;
  stories: string[];
  bugs: string[];
  tasks: string[];
  epics: string[];
}

const SEEDS: TeamSeed[] = [
  {
    team: { id: 'team-firmware', name: 'Firmware', color: '#0d9488' },
    projects: [
      { key: 'FWINC', name: 'NeoTherm Incubator Firmware', components: ['Thermal control', 'Alarms', 'Bootloader', 'Power'] },
      { key: 'FWMON', name: 'VitalSense Monitor Firmware', components: ['SpO₂', 'ECG', 'Display', 'Data logging'] },
    ],
    people: ['Priya Raman', 'Marcus Lindqvist', 'Elena Sokolova', 'Tom Okafor', 'Hiro Tanaka', 'Grace Mbeki', 'Luis Ortega'],
    title: 'Firmware Engineer',
    capacity: 30,
    epics: ['Adaptive thermal control', 'Alarm system rework (IEC 60601-1-8)', 'Secure boot & OTA'],
    stories: [
      'Closed-loop skin-temperature control with adaptive PID tuning',
      'Humidity setpoint ramp profile for extremely-low-birth-weight mode',
      'Dual-sensor air temperature cross-check and fault annunciation',
      'Bootloader signed-image verification',
      'SpO₂ alarm escalation tiers',
      'Heart-rate trend buffer for 24 h review',
      'Battery-backup transition under 50 ms on mains loss',
      'Over-the-air update rollback on failed self-test',
      'Kangaroo-care mode with relaxed alarm thresholds',
      'Watchdog supervision for heater control task',
    ],
    bugs: [
      'Heater duty cycle overshoots after door-open recovery',
      'Intermittent sensor-disconnect alarm on cold start',
      'Alarm silence timer resets on screen rotation',
      'RTC drift of ~4 s/day on Rev C boards',
      'SpO₂ waveform freezes after probe re-attach',
    ],
    tasks: ['Static analysis (MISRA C) findings triage', 'Unit-test coverage for thermal control module', 'Update SOUP list for RTOS 10.5', 'Hardware-in-the-loop rig calibration'],
  },
  {
    team: { id: 'team-hardware', name: 'Hardware', color: '#2563eb' },
    projects: [{ key: 'HWSEN', name: 'Sensor & Hardware Platform', components: ['Sensor board', 'Probes', 'Enclosure', 'EMC'] }],
    people: ['Anika Patel', 'Jonas Becker', 'Fatima Al-Sayed', 'Ben Carter', 'Mei Chen', 'Oliver Grant'],
    title: 'Hardware Engineer',
    capacity: 30,
    epics: ['Sensor board Rev D', 'Probe redesign'],
    stories: [
      'Rev D sensor board layout with isolated ground plane',
      'Low-noise front end for neonatal ECG electrodes',
      'Skin-temperature probe connector keyed redesign',
      'EMC pre-compliance fixes for radiated emissions',
      'Silicone probe overmould for reduced skin pressure',
      'Fan acoustic noise reduction below 45 dBA',
    ],
    bugs: ['ESD failure on USB service port at ±8 kV', 'Thermistor tolerance stack-up out of spec at 37 °C', 'Display backlight flicker at low PWM'],
    tasks: ['DVT build: order 20 units from CM', 'BOM cost review for Rev D', 'Update DFMEA for heater assembly', 'Supplier qualification: probe cable vendor'],
  },
  {
    team: { id: 'team-clinical', name: 'Clinical Software', color: '#7c3aed' },
    projects: [
      { key: 'CSW', name: 'NICU Clinical Dashboard', components: ['Central station', 'Alarms', 'Reports', 'Auth'] },
      { key: 'EHR', name: 'EHR / HL7 FHIR Integration', components: ['FHIR', 'HL7 v2', 'Interface engine'] },
    ],
    people: ['Rachel Kim', 'Samuel Adeyemi', 'Lena Fischer', 'Diego Ramirez', 'Aisha Rahman', 'Noah Bennett', 'Ingrid Holm', 'Kofi Mensah'],
    title: 'Software Engineer',
    capacity: 28,
    epics: ['Central station v3', 'FHIR interface v1'],
    stories: [
      'Central station view for up to 24 incubators',
      'Alarm history timeline with acknowledgement audit trail',
      'FHIR Observation export for temperature and SpO₂',
      'HL7 v2 ADT feed for admit/transfer/discharge',
      'Role-based access for charge nurse vs. bedside nurse',
      'Shift handover summary report (PDF)',
      'SSO via hospital SAML IdP',
      'Configurable alarm limit presets per gestational age',
    ],
    bugs: [
      'Timezone offset wrong on DST boundary in trend chart',
      'ADT merge message creates duplicate patient',
      'Session timeout does not clear cached data',
      'Central station tile shows stale bed after transfer',
    ],
    tasks: ['Penetration test remediation plan', 'Load test: 50 concurrent central stations', 'Threat model update for FHIR endpoints'],
  },
  {
    team: { id: 'team-qareg', name: 'QA / Regulatory', color: '#c2410c' },
    projects: [{ key: 'QREG', name: 'Quality & Regulatory', components: ['Verification', 'Risk management', 'Submissions', 'CAPA'] }],
    people: ['Margaret O’Neill', 'Arjun Mehta', 'Claire Dubois', 'Yusuf Kaya', 'Hannah Lee'],
    title: 'QA / RA Specialist',
    capacity: 26,
    epics: ['510(k) – NeoTherm 4.x', 'IEC 62304 audit readiness'],
    stories: [
      '510(k) predicate comparison table – NeoTherm 4.x',
      'Software verification protocol: thermal control',
      'Usability validation study protocol (IEC 62366)',
      'Risk management file update (ISO 14971)',
      'Traceability matrix: requirements → tests',
      'Cybersecurity documentation for premarket submission',
    ],
    bugs: ['Verification test VT-118 fails intermittently on HIL rig', 'Traceability gaps for SpO₂ alarm requirements', 'CAPA-221: labeling inconsistency on IFU'],
    tasks: ['Internal audit: design controls (ISO 13485 §7.3)', 'Complaint trend review – Q4', 'Update DHF index', 'Training records review'],
  },
  {
    team: { id: 'team-mobile', name: 'Mobile App', color: '#db2777' },
    projects: [{ key: 'MOB', name: 'Parent Connect Mobile App', components: ['iOS', 'Android', 'Backend', 'Notifications'] }],
    people: ['Zoe Martin', 'Ethan Brooks', 'Sofia Rossi', 'Kenji Sato', 'Amara Nwosu', 'Lucas Silva'],
    title: 'Mobile Engineer',
    capacity: 34,
    epics: ['Parent Connect 2.0'],
    stories: [
      'Secure photo sharing from NICU to parents',
      'Daily care summary push notification',
      'Bilingual onboarding (EN/ES)',
      'Accessibility: Dynamic Type and VoiceOver labels',
      'Biometric unlock with session timeout',
      'In-app consent capture with e-signature',
    ],
    bugs: ['Android 15: notification channel not created on upgrade', 'Photo upload stalls on hospital guest Wi-Fi', 'Crash on iPad split view in settings'],
    tasks: ['App Store privacy label update', 'Upgrade React Native to latest LTS', 'Crash-free sessions dashboard'],
  },
];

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
  for (const [v, w] of entries) if ((r -= w) <= 0) return v;
  return entries[entries.length - 1][0];
}
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');

const DESCRIPTIONS = [
  'Acceptance criteria:\n- Behaviour verified on the HIL rig\n- Unit tests added\n- Risk control traced in the risk file',
  'Context: raised during the last design review.\n\nDefinition of done: code reviewed, verified, documented in the DHF.',
  'Steps:\n1. Reproduce on the bench unit\n2. Capture logs\n3. Attach analysis to this ticket',
  '',
];

export function generateSeed(now: Date = new Date()): Workspace {
  const rng = mulberry32(20261205);
  const t = now.getTime();
  const iso = (ms: number) => new Date(Math.min(ms, t)).toISOString();
  const date = (ms: number) => new Date(ms).toISOString().slice(0, 10);

  const teams: Team[] = [];
  const members: Member[] = [];
  const projects: Project[] = [];
  const sprints: Sprint[] = [];
  const releases: Release[] = [];
  const issues: Issue[] = [];
  const comments: Comment[] = [];
  let rank = 1000;
  let idSeq = 1;
  const nextId = (p: string) => `${p}-${(idSeq++).toString(36)}`;

  SEEDS.forEach((seed, teamIndex) => {
    teams.push(seed.team);
    const people = seed.people.map((name, i) => {
      const m: Member = { id: `m-${seed.team.id.slice(5)}-${i}`, name, email: `${slug(name)}@example.com`, teamId: seed.team.id, title: i === 0 ? `${seed.title} (Lead)` : seed.title };
      members.push(m);
      return m;
    });

    seed.projects.forEach((p, pIndex) => {
      const project: Project = { id: `p-${p.key.toLowerCase()}`, key: p.key, name: p.name, teamId: seed.team.id, leadId: people[0].id, description: '', components: p.components, nextNumber: 1 };
      projects.push(project);
      const key = () => `${project.key}-${project.nextNumber++}`;

      const activeStart = t - (5 + ((teamIndex + pIndex) % 4) * 2) * DAY;
      const no = 30 + teamIndex * 3 + pIndex;
      const ps: Sprint[] = [-3, -2, -1, 0, 1].map((s) => {
        const start = activeStart + s * 14 * DAY;
        return {
          id: `s-${project.key.toLowerCase()}-${no + s}`,
          projectId: project.id,
          name: `${project.key} Sprint ${no + s}`,
          goal: s === 0 ? 'Close out verification findings and finish committed stories' : '',
          state: s < 0 ? 'closed' : s === 0 ? 'active' : 'future',
          startDate: s <= 0 ? new Date(start).toISOString() : null,
          endDate: s <= 0 ? new Date(start + 14 * DAY).toISOString() : null,
          completedAt: s < 0 ? new Date(start + 14 * DAY).toISOString() : null,
        };
      });
      sprints.push(...ps);

      const epics: Issue[] = seed.epics.filter((_, i) => i % seed.projects.length === pIndex).map((summary) => ({
        ...base(),
        id: nextId('i'),
        key: key(),
        type: 'Epic' as IssueType,
        summary,
        status: 'inprogress' as Status,
        priority: 'High' as Priority,
        assigneeId: people[0].id,
        storyPoints: null,
        createdAt: iso(t - 80 * DAY),
        statusChangedAt: iso(t - 60 * DAY),
        inProgressAt: iso(t - 60 * DAY),
      }));
      issues.push(...epics);

      function base(): Issue {
        return {
          id: '',
          key: '',
          projectId: project.id,
          type: 'Story',
          summary: '',
          description: '',
          status: 'todo',
          resolution: null,
          priority: 'Medium',
          assigneeId: null,
          reporterId: pick(rng, people).id,
          teamId: seed.team.id,
          labels: [],
          components: [],
          storyPoints: null,
          sprintId: null,
          pastSprintIds: [],
          fixVersionId: null,
          parentId: null,
          dueDate: null,
          startDate: null,
          originalEstimateHours: null,
          environment: '',
          flagged: false,
          rank: rank++,
          createdAt: iso(t),
          updatedAt: iso(t),
          statusChangedAt: iso(t),
          inProgressAt: null,
          resolvedAt: null,
        };
      }

      const make = (sprint: Sprint | null, status: Status): Issue => {
        const type: IssueType = weighted(rng, [['Story', 55], ['Bug', 22], ['Task', 23]] as const);
        const priority: Priority =
          type === 'Bug' ? weighted(rng, [['Highest', 14], ['High', 36], ['Medium', 40], ['Low', 10]] as const) : weighted(rng, [['Highest', 5], ['High', 22], ['Medium', 52], ['Low', 16], ['Lowest', 5]] as const);
        const sStart = sprint?.startDate ? Date.parse(sprint.startDate) : t - between(rng, 10, 60) * DAY;
        const sEnd = sprint?.endDate ? Date.parse(sprint.endDate) : t;
        const created = sStart - between(rng, 2, 30) * DAY;
        let inProgressAt: number | null = null;
        let resolvedAt: number | null = null;
        let changed = created;
        if (status === 'done') {
          const end = Math.min(sEnd, t);
          inProgressAt = between(rng, sStart, sStart + (end - sStart) * 0.6);
          resolvedAt = Math.max(inProgressAt + 0.3 * DAY, Math.min(end - between(rng, 0, 0.5) * DAY, inProgressAt + between(rng, 0.6, 9) * DAY));
          changed = resolvedAt;
        } else if (status !== 'todo') {
          const age = rng() < 0.2 ? between(rng, 5.5, 13) : between(rng, 0.2, 4.5);
          changed = Math.max(t - age * DAY, created + DAY);
          inProgressAt = Math.max(created + 0.5 * DAY, changed - between(rng, 0, 3) * DAY);
        }
        const epic = epics.length && rng() < 0.6 ? pick(rng, epics) : null;
        return {
          ...base(),
          id: nextId('i'),
          key: key(),
          type,
          summary: pick(rng, type === 'Story' ? seed.stories : type === 'Bug' ? seed.bugs : seed.tasks),
          description: pick(rng, DESCRIPTIONS),
          status,
          resolution: status === 'done' ? 'Done' : null,
          priority,
          assigneeId: status === 'todo' && rng() < 0.35 ? null : pick(rng, people).id,
          labels: rng() < 0.35 ? [pick(rng, ['iec-62304', 'risk-control', 'cybersecurity', 'usability', 'customer-reported'])] : [],
          components: rng() < 0.7 ? [pick(rng, p.components)] : [],
          storyPoints: type === 'Task' && rng() < 0.3 ? null : pick(rng, [1, 2, 3, 3, 5, 5, 8]),
          sprintId: sprint?.id ?? null,
          parentId: epic?.id ?? null,
          dueDate: rng() < 0.25 ? date(t + between(rng, -3, 30) * DAY) : null,
          originalEstimateHours: rng() < 0.4 ? pick(rng, [2, 4, 8, 16, 24]) : null,
          environment: type === 'Bug' ? pick(rng, ['Bench unit Rev C, FW 4.1.2', 'Staging, Chrome 131', 'Pixel 8, Android 15', 'HIL rig #2']) : '',
          flagged: status !== 'done' && (status === 'blocked' ? rng() < 0.6 : rng() < 0.04),
          createdAt: iso(created),
          updatedAt: iso(Math.max(changed, t - between(rng, 0, 3) * DAY)),
          statusChangedAt: iso(changed),
          inProgressAt: inProgressAt ? iso(inProgressAt) : null,
          resolvedAt: resolvedAt ? iso(resolvedAt) : null,
        };
      };

      const capacity = seed.capacity;
      for (const sprint of ps.filter((s) => s.state === 'closed')) {
        let pts = 0;
        while (pts < capacity * between(rng, 0.85, 1.1)) {
          const done = rng() < 0.92;
          const issue = make(sprint, done ? 'done' : 'inprogress');
          if (!done) {
            issue.pastSprintIds = [sprint.id];
            issue.sprintId = ps[3].id;
          }
          pts += issue.storyPoints ?? 1;
          issues.push(issue);
        }
      }
      let pts = 0;
      while (pts < capacity * between(rng, 0.9, 1.08)) {
        const issue = make(ps[3], weighted(rng, [['todo', 18], ['inprogress', 22], ['review', 13], ['blocked', 6], ['done', 41]] as const));
        pts += issue.storyPoints ?? 1;
        issues.push(issue);
      }
      for (let i = 0; i < 4; i++) issues.push(make(ps[4], 'todo'));
      for (let i = 0; i < 6 + Math.floor(rng() * 5); i++) issues.push(make(null, 'todo'));
    });
  });

  // Releases & regulatory milestones, linked to issues via fix version.
  const rel = (projectKey: string, name: string, kind: Release['kind'], startIn: number, dueIn: number, description = ''): Release => ({
    id: `r-${slug(name).replace(/\./g, '-')}`,
    projectId: `p-${projectKey.toLowerCase()}`,
    name,
    kind,
    description,
    startDate: date(t + startIn * DAY),
    releaseDate: date(t + dueIn * DAY),
    released: dueIn < 0,
  });
  releases.push(
    rel('MOB', 'Parent Connect 1.9.3', 'release', -30, -6, 'Hotfix: notification channels on Android 15'),
    rel('FWMON', 'VitalSense FW 2.8.1', 'release', -40, 10, 'SpO₂ alarm escalation fix'),
    rel('CSW', 'NICU Dashboard 3.1', 'release', -35, 17),
    rel('FWINC', 'NeoTherm FW 4.2', 'release', -60, 24, 'Adaptive skin-temperature control'),
    rel('QREG', 'IEC 62304 Surveillance Audit', 'regulatory', -45, 31, 'Notified-body audit of software lifecycle'),
    rel('HWSEN', 'Sensor Board Rev D – DVT', 'milestone', -50, 38, 'Design verification build'),
    rel('MOB', 'Parent Connect 2.0', 'release', -28, 45),
    rel('EHR', 'HL7 FHIR Interface v1.0', 'release', -20, 52),
    rel('QREG', 'FDA 510(k) Submission – NeoTherm 4.x', 'regulatory', -90, 75, 'Premarket notification package'),
  );
  for (const issue of issues) {
    if (issue.type === 'Epic') continue;
    const candidates = releases.filter((r) => r.projectId === issue.projectId);
    if (!candidates.length) continue;
    const r = candidates[issue.status === 'done' ? 0 : Math.floor(rng() * candidates.length)];
    if (r.released && issue.status !== 'done') continue;
    if (rng() < 0.75) issue.fixVersionId = r.id;
  }

  // Ensure one visible critical blocker.
  const blocked = issues.find((i) => i.status === 'blocked');
  if (blocked) Object.assign(blocked, { priority: 'Highest', flagged: true });

  // A few comments on in-flight work.
  const lines = [
    'Waiting on the bench unit to come back from calibration.',
    'Reviewed — two small comments on the PR, otherwise good to go.',
    'Linked the verification record in the DHF.',
    'Can we pair on this tomorrow morning?',
    'Root cause confirmed; fix in progress.',
  ];
  for (const issue of issues.filter((i) => i.status !== 'todo' && i.type !== 'Epic').slice(0, 60)) {
    if (rng() < 0.5) continue;
    const teamPeople = members.filter((m) => m.teamId === issue.teamId);
    comments.push({ id: nextId('c'), issueId: issue.id, authorId: pick(rng, teamPeople).id, body: pick(rng, lines), createdAt: iso(Date.parse(issue.statusChangedAt) + between(rng, 0.1, 1) * DAY) });
  }

  return { teams, members, projects, sprints, releases, issues, comments, history: [] };
}
