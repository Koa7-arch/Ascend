// ASCEND — generic (non-personal) starting data. Personal data is NEVER stored here;
// it comes from a private profile file the user imports locally.

export const APP_VERSION = '0.1.0';

export const DOMAINS = [
  { id: 'physique', order: 1, name: 'Physique', codename: 'Project ADDAM', icon: 'dumbbell', summary: 'Strength, muscle, nutrition, recovery and athletic performance.' },
  { id: 'mental', order: 2, name: 'Mental Development', codename: 'Mind', icon: 'brain', summary: 'Self-respect, grounded confidence, resilience, focus and decisiveness.' },
  { id: 'discipline', order: 3, name: 'Discipline', codename: 'Execution', icon: 'shield', summary: 'Habits, commitments, tasks, attention and accountability.' },
  { id: 'career', order: 4, name: 'Career', codename: 'Operator', icon: 'briefcase', summary: 'CDL, technical competence, equipment knowledge, hours and pay.' },
  { id: 'wealth', order: 5, name: 'Wealth', codename: 'Capital', icon: 'coins', summary: 'Accounts, cash flow, budgets, reserves and land acquisition.' },
  { id: 'intelligence', order: 6, name: 'Intelligence', codename: 'Academy', icon: 'atom', summary: 'Personal academy, knowledge vault and practical projects.' },
  { id: 'relationships', order: 7, name: 'Relationships', codename: 'Connection', icon: 'people', summary: 'Communication, listening, dependability and meaningful contact.' },
];
export const DOMAIN_MAP = Object.fromEntries(DOMAINS.map((d) => [d.id, d]));
export const domainName = (id) => DOMAIN_MAP[id]?.name || 'General';
export const DOMAIN_OPTIONS = [['', 'General / none'], ...DOMAINS.map((d) => [d.id, d.name])];

export const MODES = {
  job: { id: 'job', label: 'Job', long: 'Job Day', blurb: 'Safety, nutrition, hydration, sleep. Minimal but meaningful.' },
  yard: { id: 'yard', label: 'Yard', long: 'Yard Day', blurb: 'Predictable hours: training, CDL study, finances.' },
  off: { id: 'off', label: 'Off', long: 'Off Day', blurb: 'Deep work: full workout, lessons, projects, reviews.' },
  recovery: { id: 'recovery', label: 'Recovery', long: 'Recovery Day', blurb: 'Sleep, food, water, essentials. Not a failure.' },
};
export const MODE_OPTIONS = Object.values(MODES).map((m) => [m.id, m.long]);

export const DASHBOARD_CARDS = [
  ['objectives', "Today's objectives"], ['tasks', 'Priority tasks'], ['domains', 'Domains'], ['milestones', 'Upcoming milestones'],
  ['wealth', 'Financial progress'], ['physique', 'Physical progress'], ['learning', 'Learning'], ['week', 'This week'],
  ['accomplishments', 'Recent accomplishments'], ['journal', 'Journal'],
];

export const DEFAULT_SETTINGS = {
  id: 'app',
  theme: 'dark',
  accent: 'gold',
  weekStart: 1,            // 1 = Monday
  workweekStart: 1,        // configurable to match payroll
  defaultMode: 'yard',
  objectiveLimits: { job: 3, yard: 5, off: 7, recovery: 3 },
  pay: { regularRate: null, overtimeRate: null, overtimeThreshold: 40, paydays: [1, 15] },
  finance: { monthlyBudget: null, minimumReserve: null, landAllocated: null },
  nutrition: { calories: null, protein: null, allergies: [] },
  units: 'imperial',
  backupReminderDays: 7,
  lastBackupAt: null,
  gamification: false,
  dashboardCards: DASHBOARD_CARDS.map(([id]) => ({ id, visible: true })),
};

export const JOURNAL_CATEGORIES = [
  ['general', 'General'], ['daily', 'Daily reflection'], ['career', 'Career'], ['technical', 'Technical observation'],
  ['mental', 'Mental development'], ['relationships', 'Relationships'], ['financial', 'Financial reflection'], ['fitness', 'Fitness'],
  ['learning', 'Learning'], ['ideas', 'Ideas'], ['accomplishments', 'Accomplishments'], ['difficult', 'Difficult experiences'], ['philosophy', 'Personal philosophy'],
];

export const JOURNAL_TEMPLATES = {
  thought: { title: 'Thought record', category: 'mental', body: '**Situation:**\n\n**Initial thought:**\n\n**Emotional response:**\n\n**Available evidence:**\n\n**Alternative interpretation:**\n\n**What is within my control?**\n\n**Appropriate next action:**\n\n**Outcome:**\n' },
  decision: { title: 'Decision', category: 'mental', body: '**Problem statement:**\n\n**Options:**\n- \n\n**Benefits:**\n\n**Risks:**\n\n**Costs:**\n\n**Unknowns:**\n\n**Reversible?**\n\n**Deadline:**\n\n**Chosen action:**\n\n**Outcome (fill in later):**\n\n**Lessons learned:**\n' },
  communication: { title: 'Communication reflection', category: 'relationships', body: '**Situation:**\n\n**What I wanted to communicate:**\n\n**What I actually communicated:**\n\n**How they responded:**\n\n**What I understood:**\n\n**What I could improve:**\n\n**Follow-up:**\n' },
  equipment: { title: 'Equipment: ', category: 'technical', body: '1. **What is it?**\n\n2. **What does it do?**\n\n3. **How does it work?**\n\n4. **Major components:**\n\n5. **What can cause it to fail?**\n\n6. **How are problems safely identified?**\n\n7. **Governing procedures / manuals:**\n' },
};

/** Generic campaign used only when the user starts without a private profile. Editable. */
export function genericCampaign(today) {
  const y = Number(today.slice(0, 4));
  return {
    campaign: { id: 'camp-default', name: `Campaign ${y}`, designation: '', startDate: today, endDate: `${y}-12-31`, status: 'active', objectives: [] },
    phases: [{ id: 'phase-default-0', campaignId: 'camp-default', order: 0, name: 'Foundation', startDate: today, endDate: `${y}-12-31`, objectives: ['Establish baselines', 'Build routines'], review: '' }],
  };
}
