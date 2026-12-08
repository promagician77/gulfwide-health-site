import { runPolicies, ASSUMPTIONS, POLICIES } from '../engine/sim.mjs';

const [D, RECORDS] = await Promise.all([fetch('data/health.json').then((r) => r.json()), fetch('data/records.json').then((r) => r.json())]);

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k !== null && k !== undefined && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return el;
}
const NS = 'http://www.w3.org/2000/svg';
function s(tag, attrs, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v);
  for (const k of kids.flat(Infinity)) if (k !== null && k !== undefined && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return el;
}
const pc = (x) => `${Math.round(x * 100)}%`;
const one = (x) => x.toFixed(1);
const live = (m) => { document.getElementById('live').textContent = m; };
const table = (heads, rows, caption) => h('table', {}, h('caption', { class: 'sr' }, caption), h('thead', {}, h('tr', {}, heads.map((x) => (typeof x === 'string' ? h('th', { scope: 'col' }, x) : h('th', { scope: 'col', class: x.class }, x.t))))), h('tbody', {}, rows));
const region = (label, child) => h('div', { class: 'scrollx', tabindex: '0', role: 'region', 'aria-label': label }, child);
const STYLE = { none: { color: 'var(--c1)', dash: '2 4' }, perrow: { color: 'var(--c2)', dash: '8 4' }, digest: { color: 'var(--c3)', dash: null }, escalate: { color: 'var(--c4)', dash: '12 3 2 3' } };
const M = D.main;
const date = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const swatch = (id, w = 26) => s('svg', { width: w, height: 10, viewBox: `0 0 ${w} 10`, 'aria-hidden': 'true' }, s('line', { x1: 1, y1: 5, x2: w - 1, y2: 5, stroke: STYLE[id].color, 'stroke-width': 3, 'stroke-dasharray': STYLE[id].dash, 'stroke-linecap': 'round' }));

document.getElementById('lede').textContent = `Twelve weeks after handoff, the Gulfwide Dashboard is only as good as five node leads keeping their sheets current. A seeded simulation runs the same fictional program, ${RECORDS.length} projects from ${date(D.goLive)}, under four reminder designs, ${200} times each. The real world keeps moving: stages advance, projects run into trouble, new projects arrive with typos.`;

// ---------- tooltip ----------
const tip = document.getElementById('tip');
function showTip(nodes, x, y) {
  tip.replaceChildren(...nodes); tip.hidden = false;
  const r = tip.getBoundingClientRect();
  let left = x + 14, top = y + 14;
  if (left + r.width > innerWidth - 8) left = x - r.width - 14;
  if (top + r.height > innerHeight - 8) top = y - r.height - 14;
  tip.style.left = Math.max(8, left) + 'px'; tip.style.top = Math.max(8, top) + 'px';
}
const hideTip = () => { tip.hidden = true; };

// ---------- line chart ----------
const SHORT = { none: 'None', perrow: 'Per-row', digest: 'Digest', escalate: 'Follow-up' };
const compactMQ = matchMedia('(max-width: 639px)');
function lineChart({ title, sub, key, fmt, tickFmt, yMax = 1, yTicks = [0, 0.25, 0.5, 0.75, 1], data = M, label }) {
  const compact = compactMQ.matches;
  tickFmt = tickFmt || fmt;
  const W = compact ? 360 : 760, H = compact ? 250 : 300, L = compact ? 34 : 44, R = compact ? 96 : 150, T = 12, B = 34;
  const iw = W - L - R, ih = H - T - B;
  const weeks = data.none.weekly.length;
  yTicks = [...yTicks];
  const step = yTicks[1] - yTicks[0];
  const all = POLICIES.flatMap((p) => data[p.id].weekly.map((wk) => wk[key]));
  while (Math.min(...all) < yTicks[0] - 1e-9) yTicks.unshift(+(yTicks[0] - step).toFixed(6));
  while (Math.max(...all) > yTicks[yTicks.length - 1] + 1e-9) yTicks.push(+(yTicks[yTicks.length - 1] + step).toFixed(6));
  const yMin = yTicks[0]; yMax = yTicks[yTicks.length - 1];
  const x = (w) => L + (iw * w) / (weeks - 1);
  const y = (v) => T + ih - (ih * (v - yMin)) / (yMax - yMin);
  const svg = s('svg', { class: 'plot', viewBox: `0 0 ${W} ${H}`, role: 'img', tabindex: '0', 'aria-label': `${title}. Use left and right arrow keys to read each week.` });
  const half = iw / (weeks - 1) / 2;
  for (const hw of D.holidayWeeks) { const x0 = Math.max(L, x(hw) - half), x1 = Math.min(L + iw, x(hw) + half); svg.append(s('rect', { class: 'holiday', x: x0, y: T, width: x1 - x0, height: ih })); }
  const g = s('g', { class: 'grid' });
  for (const t of yTicks) g.append(s('line', { x1: L, x2: L + iw, y1: y(t), y2: y(t) }));
  svg.append(g);
  const ax = s('g', { class: 'axis' });
  for (const t of yTicks) ax.append(s('text', { x: L - 6, y: y(t) + 4, 'text-anchor': 'end' }, tickFmt(t)));
  const xt = compact ? [0, 3, 6, 9, 11] : [...Array(weeks).keys()];
  for (const w of xt) if (w < weeks) ax.append(s('text', { x: x(w), y: T + ih + 16, 'text-anchor': 'middle' }, `W${w + 1}`));
  ax.append(s('text', { x: x(0) - 4, y: T + ih + 30, 'text-anchor': 'start' }, date(data.none.weekly[0].monday)));
  ax.append(s('line', { x1: L, x2: L + iw, y1: T + ih, y2: T + ih }));
  svg.append(ax);
  for (const p of POLICIES) {
    const pts = data[p.id].weekly.map((wk, i) => `${x(i)},${y(wk[key])}`).join(' ');
    svg.append(s('polyline', { points: pts, fill: 'none', stroke: STYLE[p.id].color, 'stroke-width': 2.4, 'stroke-dasharray': STYLE[p.id].dash, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
  }
  const ends = POLICIES.map((p) => { const v = data[p.id].weekly[weeks - 1][key]; return { id: p.id, name: compact ? SHORT[p.id] : p.name, v, y: y(v) }; });
  ends.sort((a, b) => a.y - b.y);
  const GAP = 15;
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < GAP) ends[i].y = ends[i - 1].y + GAP;
  for (let i = ends.length - 1; i >= 0; i--) ends[i].y = Math.min(ends[i].y, i === ends.length - 1 ? T + ih - 2 : ends[i + 1].y - GAP);
  for (const e of ends) svg.append(s('text', { class: 'dlabel', x: L + iw + 8, y: e.y + 4 }, `${e.name} ${fmt(e.v)}`));
  const cross = s('line', { class: 'cross', x1: 0, x2: 0, y1: T, y2: T + ih, visibility: 'hidden' });
  svg.append(cross);
  const dots = POLICIES.map((p) => { const c = s('circle', { r: 4.5, fill: STYLE[p.id].color, stroke: 'var(--panel)', 'stroke-width': 1.5, visibility: 'hidden' }); svg.append(c); return c; });
  let cur = null;
  const show = (w, cx, cy) => {
    cur = w;
    cross.setAttribute('x1', x(w)); cross.setAttribute('x2', x(w)); cross.setAttribute('visibility', 'visible');
    POLICIES.forEach((p, i) => { dots[i].setAttribute('cx', x(w)); dots[i].setAttribute('cy', y(data[p.id].weekly[w][key])); dots[i].setAttribute('visibility', 'visible'); });
    const wk = data.none.weekly[w];
    const nodes = [h('strong', {}, `Week ${w + 1}, from ${date(wk.monday)}${D.holidayWeeks.includes(w) ? ' (holiday week)' : ''}`), ...POLICIES.map((p) => h('div', { class: 'row' }, swatch(p.id, 18), `${p.name}: ${fmt(data[p.id].weekly[w][key])}`))];
    if (cx !== undefined) showTip(nodes, cx, cy);
    else { const r = svg.getBoundingClientRect(); showTip(nodes, r.left + (r.width * x(w)) / W, r.top + 20); }
  };
  const hit = s('rect', { x: L, y: T, width: iw, height: ih, fill: 'transparent' });
  hit.addEventListener('pointermove', (e) => { const r = svg.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; show(Math.max(0, Math.min(weeks - 1, Math.round(((px - L) / iw) * (weeks - 1)))), e.clientX, e.clientY); });
  const leave = () => { cross.setAttribute('visibility', 'hidden'); dots.forEach((d) => d.setAttribute('visibility', 'hidden')); hideTip(); };
  hit.addEventListener('pointerleave', leave);
  svg.append(hit);
  svg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show(cur === null ? 0 : Math.max(0, Math.min(weeks - 1, cur + (e.key === 'ArrowRight' ? 1 : -1)))); }
    if (e.key === 'Escape') leave();
  });
  svg.addEventListener('blur', leave);
  const tbl = h('div', { hidden: true }, region(`${title}, table`, table(['Week', ...POLICIES.map((p) => ({ t: p.name, class: 'num' }))], data.none.weekly.map((wk, i) => h('tr', {}, h('th', { scope: 'row' }, `W${i + 1} (${date(wk.monday)})`), POLICIES.map((p) => h('td', { class: 'num' }, fmt(data[p.id].weekly[i][key]))))), title)));
  const btn = h('button', { class: 'seg', type: 'button', 'aria-expanded': 'false', onclick: () => { const showT = tbl.hidden; tbl.hidden = !showT; svg.hidden = showT; btn.setAttribute('aria-expanded', String(showT)); btn.textContent = showT ? 'Show as chart' : 'Show as table'; } }, 'Show as table');
  return h('div', { class: 'chart', 'data-chart': label || key },
    h('h3', {}, title), sub ? h('p', { class: 'sub' }, sub) : null,
    h('ul', { class: 'legend', 'aria-label': 'Reminder designs' }, POLICIES.map((p) => h('li', {}, swatch(p.id), p.name)), h('li', {}, h('span', { class: 'sw-h', 'aria-hidden': 'true' }, s('svg', { width: 16, height: 12 }, s('rect', { width: 16, height: 12, class: 'holiday' }))), 'holiday weeks')),
    svg, tbl, h('div', { class: 'btnrow' }, btn));
}

// ---------- tabs ----------
const tabs = [...document.querySelectorAll('[role="tab"]')];
function select(tab, focus = true) {
  for (const t of tabs) { const on = t === tab; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; document.getElementById(t.getAttribute('aria-controls')).hidden = !on; }
  if (focus) tab.focus(); history.replaceState(null, '', '#' + tab.id.slice(2)); hideTip();
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => select(t));
  t.addEventListener('keydown', (e) => { const j = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key]; if (j !== undefined) { e.preventDefault(); select(tabs[j]); } });
});

// ---------- Reminder designs ----------
function designCards(data = M) {
  return h('div', { class: 'designs' }, POLICIES.map((p) => h('div', { class: `design${p.id === 'digest' ? ' pick' : ''}` },
    h('div', { class: 'key' }, swatch(p.id), p.name),
    h('p', { class: 't' }, p.text),
    h('dl', {},
      h('dt', {}, pc(data[p.id].final.accuracy)), h('dd', {}, 'rows match the real project'),
      h('dt', {}, pc(data[p.id].final.fresh)), h('dd', {}, 'reviewed in the last 60 days'),
      h('dt', {}, one(data[p.id].final.errors)), h('dd', {}, 'open data-check problems'),
      h('dt', {}, one(data[p.id].emailsPerLeadPerWeek)), h('dd', {}, 'emails per lead per week')))));
}
function renderDesigns() {
  const p = document.getElementById('p-designs');
  const F = D.formulas.totals;
  p.replaceChildren(
    h('h2', {}, 'Four ways to keep five sheets current'),
    h('p', { class: 'intro' }, `At go-live on ${date(D.goLive)}, ${F.reviewDueGoLive} of ${RECORDS.length} rows are already due for review and ${F.dataCheckGoLive} fail the data check. Cards show week-12 averages over 200 seeded runs each. The two digest designs finish within a point of each other; the follow-up adds about ${one(M.escalate.weekly.reduce((a, w) => a + w.followUps, 0) / M.escalate.weekly.length)} emails a week for the program manager. I would build the Monday digest first and switch on the follow-up for any node that falls behind.`),
    designCards(),
    lineChart({ title: 'Rows that match the real project', sub: 'Stage and Health in the sheet equal the project\'s real stage and health. The dashboard can only be as right as this.', key: 'accuracy', fmt: pc, yMax: 1, yTicks: [0.6, 0.7, 0.8, 0.9, 1], label: 'accuracy' }),
    lineChart({ title: 'Rows reviewed in the last 60 days', sub: 'What the Review Due column measures, and what the dashboard can show every week.', key: 'fresh', fmt: pc, label: 'fresh' }),
    lineChart({ title: 'Open data-check problems', sub: 'Rows with no coordinates, a point outside the node, missing footage, more money secured than the cost, or dates in the wrong order.', key: 'errors', fmt: (v) => one(v), tickFmt: (v) => String(Math.round(v)), yMax: 40, yTicks: [0, 10, 20, 30, 40], label: 'errors' }),
  );
}

// ---------- Inbox load ----------
function renderInbox() {
  const p = document.getElementById('p-inbox');
  const maxE = Math.ceil(Math.max(...POLICIES.map((x) => M[x.id].peakEmails)) / 5) * 5;
  p.replaceChildren(
    h('h2', {}, 'What each design asks of a node lead'),
    h('p', { class: 'intro' }, `Per-row alerts send ${one(M.perrow.peakEmails)} emails per lead in week 1, because every row already overdue at go-live alerts at once, and ${one(M.perrow.emailsPerLeadPerWeek)} a week on average. The digest sends one email a week, and only when something is listed. Fatigue is modeled: each extra alert in the same week lowers the chance any one of them gets acted on.`),
    lineChart({ title: 'Emails per node lead per week', key: 'emailsPerLead', fmt: (v) => one(v), tickFmt: (v) => String(Math.round(v)), yMax: maxE, yTicks: [0, maxE / 4, maxE / 2, (3 * maxE) / 4, maxE], label: 'emails' }),
    h('p', { class: 'note' }, `Median days for a real change in stage or health to reach the sheet: ${POLICIES.map((x) => `${x.name} ${M[x.id].medianLatency}`).join(', ')}.`),
  );
}

// ---------- Does it hold ----------
function renderHold() {
  const p = document.getElementById('p-hold');
  const G = D.grid;
  const blocks = [0.4, 0.6, 0.8].map((resp) => {
    const rows = [0, 0.15, 0.3].map((fat) => h('tr', {}, h('th', { scope: 'row' }, `fatigue ${fat}`), [8, 12, 20].map((cap) => {
      const g = G.find((x) => x.response === resp && x.fatigue === fat && x.capacity === cap);
      return h('td', { class: `win-${g.best}` }, h('strong', {}, SHORT[g.best]), h('div', { class: 'note' }, `${Math.round(g.finals.digest * 100)} vs ${Math.round(g.finals.perrow * 100)}`));
    })));
    return h('div', {}, h('h4', {}, `Leads act on ${Math.round(resp * 100)}% of reminders`), region(`Leads act on ${Math.round(resp * 100)}% of reminders`, table(['', ...[8, 12, 20].map((c) => ({ t: `${c} rows`, class: 'num' }))], rows, `Most accurate design when leads act on ${Math.round(resp * 100)}% of reminders`)));
  });
  const digestWins = G.filter((g) => g.best === 'digest' || g.best === 'escalate').length;
  const fu = G.filter((g) => g.best === 'escalate').length;
  const gapMax = Math.max(...G.map((g) => Math.abs(g.finals.escalate - g.finals.digest))) * 100;
  const leadMin = Math.min(...G.map((g) => g.finals.digest - g.finals.perrow)) * 100;
  p.replaceChildren(
    h('h2', {}, 'Does the ranking hold if my assumptions are wrong?'),
    h('p', { class: 'intro' }, `The three assumptions that matter most are varied: how often a lead acts on a reminder, how fast alerts wear thin, and how many rows a lead works through in one sitting. 27 combinations, 60 seeded runs per design in each. A digest design is the most accurate in ${digestWins} of 27, and the plain Monday digest beats per-row alerts in ${G.filter((g) => g.digestBeatsPerRow).length} of 27, by at least ${leadMin.toFixed(1)} points.`),
    h('div', { class: 'holdgrid' }, blocks),
    h('p', { class: 'note' }, `Each cell: the most accurate design at week 12, then the Monday digest's accuracy against per-row alerts', in percent. Columns: rows a lead works through per sitting. The follow-up variant tops ${fu} of 27 cells and the plain digest the rest; the two are never more than ${gapMax.toFixed(1)} points apart.`),
  );
}

// ---------- Node scorecards ----------
function renderNodes() {
  const p = document.getElementById('p-nodes');
  const run = M.digest.medianRun;
  const cards = D.nodes.map((n) => {
    const f = D.formulas[n.code].fields;
    const series = run.map((w) => w.byNode[n.code].score);
    const W = 200, H = 60;
    const lo = Math.min(40, ...series), xx = (i) => 4 + ((W - 8) * i) / (series.length - 1), yy = (v) => H - 4 - ((H - 8) * (v - lo)) / (100 - lo);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${n.name} health score by week under the Monday digest: from ${series[0]} to ${series[series.length - 1]}` },
      s('line', { x1: 4, x2: W - 4, y1: yy(80), y2: yy(80), stroke: 'var(--rule-strong)', 'stroke-dasharray': '3 3' }),
      s('polyline', { points: series.map((v, i) => `${xx(i)},${yy(v)}`).join(' '), fill: 'none', stroke: 'var(--c3)', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }),
      s('circle', { cx: xx(series.length - 1), cy: yy(series[series.length - 1]), r: 3.5, fill: 'var(--c3)' }));
    return h('div', { class: 'nodecard' },
      h('h4', {}, n.name), h('div', { class: 'big' }, f['Health score']), h('div', { class: 'lbl' }, `health score at go-live: ${f['Projects']} projects, ${f['Review due']} due for review, ${f['Data check']} failing the data check`),
      svg, h('div', { class: 'lbl' }, `Week 12 under the digest: ${series[series.length - 1]} (dashed line: 80)`));
  });
  p.replaceChildren(
    h('h2', {}, 'One score per node, on the dashboard'),
    h('p', { class: 'intro' }, 'Accuracy cannot be measured from inside Smartsheet, so the dashboard shows what can: the share of rows reviewed in 60 days and the share passing the data check, averaged into one score per node. The sparklines follow the median of 200 runs under the Monday digest.'),
    h('div', { class: 'nodes' }, cards),
  );
}

// ---------- Formulas ----------
function renderFormulas() {
  const p = document.getElementById('p-formulas');
  const F = D.formulaText;
  p.replaceChildren(
    h('h2', {}, 'The formulas behind it'),
    h('p', { class: 'intro' }, `Two helper columns on every node sheet, and four summary fields. Evaluated row by row on the go-live sheets with a small evaluator written for this page, they agree with the simulation's own checks on all ${D.formulas.totals.rows} rows.`),
    h('h3', {}, 'Review Due (checkbox column formula)'), h('code', { class: 'formula' }, F.reviewDue),
    h('h3', {}, 'Data Check (checkbox column formula, Panhandle)'), h('code', { class: 'formula' }, F.dataCheck.PAN),
    h('p', { class: 'note' }, 'Each node sheet uses its own latitude and longitude limits.'),
    h('h3', {}, 'Summary fields'),
    region('Summary fields', table(['Field', 'Formula', ...D.nodes.map((n) => ({ t: n.name, class: 'num' }))], F.summary.map((f) => h('tr', {}, h('th', { scope: 'row' }, f.name), h('td', {}, h('code', {}, f.formula)), D.nodes.map((n) => h('td', { class: 'num' }, D.formulas[n.code].fields[f.name])))), 'Summary fields at go-live')),
    h('h3', {}, 'The Monday digest, as a workflow'),
    h('p', {}, 'Trigger: run on a schedule, every Monday at 8:00. Condition: Review Due is checked, or Data Check is checked. Action: alert the Node Lead, with the matching rows included. Same workflow on all five node sheets.'),
  );
}

// ---------- Try it ----------
const TRY = { ...ASSUMPTIONS };
function renderTry() {
  const p = document.getElementById('p-try');
  const knobs = [
    ['response', 'Leads act on a reminder', 0.2, 1, 0.05, (v) => pc(v)],
    ['fatigue', 'Fatigue per extra alert in a week', 0, 0.5, 0.05, (v) => v.toFixed(2)],
    ['capacity', 'Rows a lead works through per digest', 4, 30, 1, (v) => String(v)],
    ['spontaneous', 'Chance a stale row is fixed unprompted, per week', 0, 0.4, 0.02, (v) => pc(v)],
  ];
  const vals = TRY;
  const inputs = knobs.map(([k, label, min, max, step, fmt]) => {
    const out = h('output', { id: `o-${k}` }, fmt(vals[k]));
    const inp = h('input', { type: 'range', id: `k-${k}`, min, max, step, value: vals[k] });
    inp.addEventListener('input', () => { vals[k] = Number(inp.value); out.textContent = fmt(vals[k]); });
    return h('label', {}, label, out, inp);
  });
  const result = h('div', { id: 'try-out' });
  const run = () => {
    const t0 = performance.now();
    const res = runPolicies(RECORDS, { runs: 40, seed: 777, assumptions: vals });
    result.replaceChildren(designCards(res), lineChart({ title: 'Rows that match the real project, with your assumptions', key: 'accuracy', fmt: pc, yMax: 1, yTicks: [0.6, 0.7, 0.8, 0.9, 1], data: res, label: 'try' }));
    live(`Ran 160 simulations in ${Math.round(performance.now() - t0)} milliseconds`);
  };
  const fixed = Object.entries(ASSUMPTIONS).filter(([k]) => !knobs.some((x) => x[0] === k));
  p.replaceChildren(
    h('h2', {}, 'Try your own assumptions'),
    h('p', { class: 'intro' }, 'The same simulation code runs in your browser: 40 seeded runs per design with the values you set.'),
    h('div', { class: 'sliders' }, inputs),
    h('div', { class: 'btnrow' }, h('button', { class: 'seg primary', type: 'button', id: 'try-run', onclick: run }, 'Run the simulation')),
    result,
    h('h3', {}, 'Every assumption'),
    region('Assumptions', table(['Assumption', { t: 'Value', class: 'num' }], [
      ...knobs.map(([k, label, , , , fmt]) => h('tr', {}, h('td', {}, label), h('td', { class: 'num' }, fmt(ASSUMPTIONS[k])))),
      ...fixed.map(([k, v]) => h('tr', {}, h('td', {}, { stampOnEdit: 'Chance an unprompted edit also sets Last Reviewed', holiday: 'Response multiplier in the two holiday weeks', followUpBoost: 'Extra chance to act after a program-manager follow-up', newPerNodeWeek: 'New projects per node per week', newWithError: 'Chance a new row fails the data check', fixOnReview: 'Chance a review also fixes a data-check problem' }[k] || k), h('td', { class: 'num' }, String(v)))),
      h('tr', {}, h('td', {}, 'Weekly chance a project moves to its next stage'), h('td', { class: 'num' }, '2% to 3.5%')),
      h('tr', {}, h('td', {}, 'Weekly chance an on-track project needs attention'), h('td', { class: 'num' }, '2%')),
    ], 'Assumptions')),
  );
  run();
}

// ---------- Measured ----------
function renderMeasured() {
  const p = document.getElementById('p-measured');
  const qa = D.qa, G = D.grid;
  p.replaceChildren(
    h('h2', {}, 'Measured, and not measured'),
    h('h3', {}, 'Measured'),
    h('ul', {},
      h('li', {}, `200 seeded runs per design, 12 weeks from ${date(D.goLive)}: rows matching the real project at week 12, ${POLICIES.map((x) => `${x.name} ${pc(M[x.id].final.accuracy)}`).join(', ')}.`),
      h('li', {}, `Rows reviewed in 60 days at week 12: ${POLICIES.map((x) => `${x.name} ${pc(M[x.id].final.fresh)}`).join(', ')}. Open data-check problems: ${POLICIES.map((x) => `${x.name} ${one(M[x.id].final.errors)}`).join(', ')}.`),
      h('li', {}, `Emails per lead per week: per-row alerts ${one(M.perrow.emailsPerLeadPerWeek)} (${one(M.perrow.peakEmails)} in week 1); Monday digest ${one(M.digest.emailsPerLeadPerWeek)}.`),
      h('li', {}, `27 assumption sets: a digest design is most accurate in ${G.filter((g) => g.best === 'digest' || g.best === 'escalate').length} of 27 and beats per-row alerts in ${G.filter((g) => g.digestBeatsPerRow).length} of 27.`),
      h('li', {}, `Formulas: Review Due and Data Check agree with the engine on all ${D.formulas.totals.rows} go-live rows; on Dec 7 the Review Due count is ${D.formulas.totals.reviewDueDec7}, the same as the dashboard sample.`),
      h('li', {}, `Tests: ${D.tests.passed} of ${D.tests.total} checks.${qa ? ` Browser: ${qa.checksPassed} of ${qa.checksTotal}; axe ${qa.axe}: ${qa.violations} violations in ${qa.views} views.` : ''}`)),
    h('h3', {}, 'Not measured'),
    h('ul', {},
      h('li', {}, 'How real node leads behave. Every behavioral number is an assumption, listed on the Try it tab. The absolute percentages depend on them; the ranking held across the 27 sets tried.'),
      h('li', {}, 'Smartsheet itself: the formulas ran in a small evaluator written for this page, and the workflows are a spec to build and test in a copy of one node sheet.')),
    h('h3', {}, 'Tests'),
    region('Test suites', table(['Suite', { t: 'Checks', class: 'num' }], D.tests.suites.map((x) => h('tr', {}, h('td', {}, x.suite), h('td', { class: 'num' }, `${x.passed} of ${x.total}`))), 'Test suites')),
  );
}

const renderAll = () => { renderDesigns(); renderInbox(); renderHold(); renderNodes(); renderFormulas(); renderTry(); renderMeasured(); };
renderAll();
compactMQ.addEventListener('change', () => { hideTip(); renderAll(); });
const start = document.getElementById('t-' + (location.hash || '').slice(1));
if (start) select(start, false);
document.documentElement.dataset.ready = '1';
