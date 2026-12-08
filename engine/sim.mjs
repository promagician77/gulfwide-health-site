// Twelve weeks after handoff: how well four reminder designs keep five node sheets matching the
// real state of the projects. A seeded simulation; every behavioural number below is an assumption,
// listed in ASSUMPTIONS and shown on the page, and the sensitivity grid varies the three that matter most.
import { makeRng, addDays, daysBetween } from './rng.mjs';
import { NODES, STAGES, nodeByName } from './standard.mjs';
import { classifyLocation } from './geo.mjs';

export const GO_LIVE = '2026-12-21';
export const WEEKS = 12;
export const HOLIDAY_WEEKS = [0, 1]; // weeks starting Dec 21 and Dec 28

export const POLICIES = [
  { id: 'none', name: 'Dashboard only', short: 'No reminders', text: 'No automation. Node leads update rows when they happen to work on them.' },
  { id: 'perrow', name: 'Per-row alerts', short: 'One alert per row', text: 'One alert email for each row when it is 60 days past its Last Reviewed date. Rows already overdue at go-live alert in week 1.' },
  { id: 'digest', name: 'Monday digest', short: 'One email per lead', text: 'Every Monday each node lead gets one email listing their rows that are due for review or fail the data check.' },
  { id: 'escalate', name: 'Digest + follow-up', short: 'Digest, then the program manager', text: 'The Monday digest, and when a lead misses two digests in a row with rows still listed, the program manager follows up.' },
];

export const ASSUMPTIONS = {
  response: 0.6,      // chance a lead acts on a reminder in a normal week
  fatigue: 0.15,      // each extra alert in the same week lowers the chance per alert: p / (1 + fatigue x (alerts - 1))
  capacity: 12,       // rows a lead works through when acting on a digest
  spontaneous: 0.12,  // chance per week a lead updates an out-of-date row without any reminder
  stampOnEdit: 0.5,   // chance a spontaneous edit also sets Last Reviewed
  holiday: 0.4,       // response multiplier in the two holiday weeks
  followUpBoost: 0.3, // extra chance to act the week after a program-manager follow-up
  newPerNodeWeek: 0.35, // new projects per node per week (Poisson)
  newWithError: 0.3,  // chance a new row is entered with a data-check problem
  fixOnReview: 0.9,   // chance a review also fixes the row's data-check problem
};
const STAGE_STEP = { Concept: 0.02, 'Design and permitting': 0.025, Funded: 0.035, Construction: 0.03, Complete: 0 };

// The Data check rule: what the "Data Check" helper column flags.
export function dataCheck(r) {
  const node = nodeByName[r.node];
  const loc = classifyLocation(r.lat, r.lon, node);
  if (loc.status !== 'ok') return 'location';
  if ((r.type === 'Living shoreline' || r.type === 'Oyster reef') && (r.shoreline === null || r.shoreline === undefined)) return 'footage';
  if (typeof r.secured === 'number' && r.secured > (typeof r.cost === 'number' ? r.cost : 0)) return 'money';
  if (r.start && r.end && r.end < r.start) return 'dates';
  return null;
}
export const reviewDue = (r, today) => !r.reviewed || daysBetween(r.reviewed, today) > 60;

function poisson(rng, lambda) { let k = 0, p = Math.exp(-lambda), s = p; const u = rng.next(); while (u > s) { k++; p *= lambda / k; s += p; } return k; }

// records: standardized rows at go-live ({id,node,type,stage,health,secured,cost,lat,lon,reviewed,...}).
export function simulate(records, policyId, seed, A = ASSUMPTIONS) {
  const rng = makeRng(seed);
  const rows = records.map((r) => ({
    id: r.id, node: r.node, type: r.type,
    trueStage: r.stage, trueHealth: r.health, sheetStage: r.stage, sheetHealth: r.health,
    reviewed: r.reviewed, error: dataCheck(r), changedAt: null,
  }));
  const leads = Object.fromEntries(NODES.map((n) => [n.name, { missed: 0, followUp: false }]));
  const weeks = [];
  const latencies = [];
  let nextNew = 1;
  for (let w = 0; w < WEEKS; w++) {
    const monday = addDays(GO_LIVE, w * 7);
    const sunday = addDays(monday, 6);
    const factor = HOLIDAY_WEEKS.includes(w) ? A.holiday : 1;
    const day = () => addDays(monday, rng.int(0, 4));
    const review = (r) => {
      if (r.trueStage !== r.sheetStage || r.trueHealth !== r.sheetHealth) { if (r.changedAt) latencies.push(daysBetween(r.changedAt, monday) + 2); r.changedAt = null; }
      r.sheetStage = r.trueStage; r.sheetHealth = r.trueHealth; r.reviewed = day();
      if (r.error && rng.next() < A.fixOnReview) r.error = null;
    };
    // 1. the real world moves
    for (const r of rows) {
      let changed = false;
      if (rng.next() < STAGE_STEP[r.trueStage]) { r.trueStage = STAGES[STAGES.indexOf(r.trueStage) + 1]; changed = true; if (r.trueStage === 'Complete') r.trueHealth = 'On track'; }
      if (r.trueStage !== 'Complete') {
        const x = rng.next();
        if (r.trueHealth === 'On track' && x < 0.02) { r.trueHealth = 'Needs attention'; changed = true; }
        else if (r.trueHealth === 'Needs attention' && x < 0.08) { r.trueHealth = 'On track'; changed = true; }
        else if (r.trueHealth === 'Needs attention' && x < 0.105) { r.trueHealth = 'Stalled'; changed = true; }
        else if (r.trueHealth === 'Stalled' && x < 0.04) { r.trueHealth = 'Needs attention'; changed = true; }
      }
      if (changed && !r.changedAt && (r.trueStage !== r.sheetStage || r.trueHealth !== r.sheetHealth)) r.changedAt = day();
    }
    // 2. new projects, typed in by the lead, sometimes with a data-check problem
    for (const n of NODES) {
      const k = poisson(rng, A.newPerNodeWeek);
      for (let i = 0; i < k; i++) {
        rows.push({ id: `NEW-${nextNew++}`, node: n.name, type: 'Living shoreline', trueStage: 'Concept', trueHealth: 'On track', sheetStage: 'Concept', sheetHealth: 'On track', reviewed: day(), error: rng.next() < A.newWithError ? rng.pick(['location', 'location', 'footage', 'money', 'dates']) : null, changedAt: null });
      }
    }
    // 3. updates nobody asked for
    for (const r of rows) {
      const stale = r.trueStage !== r.sheetStage || r.trueHealth !== r.sheetHealth;
      if (stale && rng.next() < A.spontaneous * factor) {
        if (r.changedAt) latencies.push(daysBetween(r.changedAt, monday) + 3);
        r.changedAt = null; r.sheetStage = r.trueStage; r.sheetHealth = r.trueHealth;
        if (rng.next() < A.stampOnEdit) r.reviewed = day();
      }
    }
    // 4. the reminder design
    let emails = 0, followUps = 0;
    if (policyId === 'perrow') {
      for (const n of NODES) {
        const mine = rows.filter((r) => r.node === n.name);
        const alerts = mine.filter((r) => {
          const due = r.reviewed ? addDays(r.reviewed, 60) : null;
          if (!due) return w === 0;
          return (due >= monday && due <= sunday) || (w === 0 && due < monday);
        });
        emails += alerts.length;
        const p = (A.response * factor) / (1 + A.fatigue * Math.max(0, alerts.length - 1));
        for (const r of alerts) if (rng.next() < p) review(r);
      }
    } else if (policyId === 'digest' || policyId === 'escalate') {
      for (const n of NODES) {
        const mine = rows.filter((r) => r.node === n.name);
        const listed = mine.filter((r) => reviewDue(r, monday) || r.error);
        if (!listed.length) { leads[n.name].missed = 0; continue; }
        emails += 1;
        let p = A.response * factor;
        if (leads[n.name].followUp) { p = Math.min(1, p + A.followUpBoost); leads[n.name].followUp = false; }
        if (rng.next() < p) {
          leads[n.name].missed = 0;
          listed.sort((a, b) => (b.error ? 1 : 0) - (a.error ? 1 : 0) || String(a.reviewed || '').localeCompare(String(b.reviewed || '')));
          for (const r of listed.slice(0, A.capacity)) review(r);
        } else {
          leads[n.name].missed += 1;
          if (policyId === 'escalate' && leads[n.name].missed >= 2) { leads[n.name].followUp = true; leads[n.name].missed = 0; followUps++; }
        }
      }
    }
    // 5. measure at the end of the week
    const total = rows.length;
    const accurate = rows.filter((r) => r.trueStage === r.sheetStage && r.trueHealth === r.sheetHealth).length;
    const fresh = rows.filter((r) => !reviewDue(r, sunday)).length;
    const errors = rows.filter((r) => r.error).length;
    const byNode = Object.fromEntries(NODES.map((n) => {
      const m = rows.filter((r) => r.node === n.name);
      const due = m.filter((r) => reviewDue(r, sunday)).length, err = m.filter((r) => r.error).length;
      return [n.code, { projects: m.length, due, errors: err, score: healthScore(m.length, due, err) }];
    }));
    weeks.push({ week: w + 1, monday, accuracy: accurate / total, fresh: fresh / total, errors, emailsPerLead: emails / NODES.length, followUps, projects: total, byNode });
  }
  latencies.sort((a, b) => a - b);
  return { weeks, medianLatency: latencies.length ? latencies[Math.floor(latencies.length / 2)] : null, stillStale: rows.filter((r) => r.trueStage !== r.sheetStage || r.trueHealth !== r.sheetHealth).length };
}

// The node health score the dashboard shows: the mean of "reviewed in 60 days" and "passes the data check".
export function healthScore(projects, due, errors) {
  if (!projects) return 100;
  return Math.round(100 * (1 - (due + errors) / (2 * projects)));
}

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))]; };

// Many seeds per policy: weekly mean and 10th-90th percentile band.
export function runPolicies(records, { runs = 200, seed = 1000, assumptions = ASSUMPTIONS } = {}) {
  const out = {};
  for (const [pi, pol] of POLICIES.entries()) {
    const sims = [];
    for (let i = 0; i < runs; i++) sims.push(simulate(records, pol.id, seed + i * 7919 + pi, assumptions));
    const weekly = [];
    for (let w = 0; w < WEEKS; w++) {
      const col = (k) => sims.map((s) => s.weeks[w][k]);
      weekly.push({
        week: w + 1, monday: sims[0].weeks[w].monday,
        accuracy: mean(col('accuracy')), accuracyLo: pct(col('accuracy'), 0.1), accuracyHi: pct(col('accuracy'), 0.9),
        fresh: mean(col('fresh')), freshLo: pct(col('fresh'), 0.1), freshHi: pct(col('fresh'), 0.9),
        errors: mean(col('errors')), emailsPerLead: mean(col('emailsPerLead')), followUps: mean(col('followUps')),
      });
    }
    const last = sims.map((s) => s.weeks[WEEKS - 1]);
    // the median run by final accuracy, for the node scorecards
    const order = sims.map((s, i) => [s.weeks[WEEKS - 1].accuracy, i]).sort((a, b) => a[0] - b[0]);
    const median = sims[order[Math.floor(order.length / 2)][1]];
    out[pol.id] = {
      weekly,
      final: { accuracy: mean(last.map((x) => x.accuracy)), fresh: mean(last.map((x) => x.fresh)), errors: mean(last.map((x) => x.errors)) },
      emailsPerLeadPerWeek: mean(weekly.map((x) => x.emailsPerLead)),
      peakEmails: Math.max(...weekly.map((x) => x.emailsPerLead)),
      medianLatency: pct(sims.map((s) => s.medianLatency).filter((x) => x !== null), 0.5),
      medianRun: median.weeks.map((x) => ({ week: x.week, byNode: x.byNode })),
    };
  }
  return out;
}

// Does the ranking hold when the three main assumptions change?
export function sensitivity(records, { runs = 60, seed = 5000 } = {}) {
  const grid = [];
  for (const response of [0.4, 0.6, 0.8]) for (const fatigue of [0, 0.15, 0.3]) for (const capacity of [8, 12, 20]) {
    const A = { ...ASSUMPTIONS, response, fatigue, capacity };
    const res = runPolicies(records, { runs, seed, assumptions: A });
    const finals = Object.fromEntries(POLICIES.map((p) => [p.id, res[p.id].final.accuracy]));
    const emails = Object.fromEntries(POLICIES.map((p) => [p.id, res[p.id].emailsPerLeadPerWeek]));
    const best = POLICIES.map((p) => p.id).sort((a, b) => finals[b] - finals[a])[0];
    grid.push({ response, fatigue, capacity, finals, emails, best, digestBeatsPerRow: finals.digest > finals.perrow, digestBeatsNone: finals.digest > finals.none });
  }
  return grid;
}
