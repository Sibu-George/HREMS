/* ─────────────────────────────────────────────
   SMART RENEWABLE PLANNER  —  app.js
───────────────────────────────────────────── */

'use strict';

let _lineChart  = null;
let _donutChart = null;

/* ── SVG icons ── */
const ICONS = {
  solar: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="4.22" y1="4.22" x2="6.34" y2="6.34"/><line x1="17.66" y1="17.66" x2="19.78" y2="19.78"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/><line x1="4.22" y1="19.78" x2="6.34" y2="17.66"/><line x1="17.66" y1="6.34" x2="19.78" y2="4.22"/></svg>`,
  bolt:  `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  grid:  `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>`,
  battery:`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="16" height="10" rx="2"/><line x1="22" y1="11" x2="22" y2="13"/><line x1="6" y1="12" x2="12" y2="12"/></svg>`,
  wind:  `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/></svg>`,
};

/* ── Real-world panel prices per watt (India 2026, ₹/W incl. GST) ──
   Sources: Bluebird Solar, Loom Solar, industry benchmarks
   330W Poly:        ₹24/W  → ₹7,920  ≈ ₹8,000
   400W Mono-PERC:   ₹26/W  → ₹10,400 ≈ ₹10,500
   550W Mono-PERC Hi-MO: ₹27/W → ₹14,850 ≈ ₹15,000
   650W TOPCon Bifacial:  ₹31/W → ₹20,150 ≈ ₹20,500
   730W HJT Bifacial:     ₹35/W → ₹25,550 ≈ ₹25,500
── */
const PANEL_PRICE_PER_WATT = {
  330:  24,
  400:  26,
  550:  27,
  650:  31,
  730:  35,
};

/* ── Wind turbine catalogue (India 2026, realistic pricing) ──
   Based on: ₹75,000–₹1,00,000/kW rooftop; ₹70,000/kW small HAWT;
   VAWT urban rooftop premium; hybrid systems include controller.
── */
const WIND_TURBINES = [
  {
    id: 'vawt_1kw',
    name: 'VAWT — 1 kW',
    type: 'Vertical Axis',
    capacity_kw: 1,
    desc: 'Rooftop / urban · omnidirectional · silent operation',
    price_per_kw: 98000,   /* ₹98,000/kW installed */
    min_wind_ms: 2.5,
    best_for: 'Terraces, low-rise rooftops, tight spaces',
    note: 'Captures wind from any direction; ideal for turbulent urban airflow',
  },
  {
    id: 'hawt_3kw',
    name: 'HAWT — 3 kW',
    type: 'Horizontal Axis',
    capacity_kw: 3,
    desc: 'Pole-mounted · high efficiency · standard residential',
    price_per_kw: 85000,   /* ₹85,000/kW installed */
    min_wind_ms: 3.5,
    best_for: 'Open rooftops, building terraces, 4+ floors',
    note: 'Higher efficiency than VAWT; requires consistent wind direction',
  },
  {
    id: 'hawt_5kw',
    name: 'HAWT — 5 kW',
    type: 'Horizontal Axis',
    capacity_kw: 5,
    desc: 'Commercial-grade · grid-tied · IEC certified',
    price_per_kw: 82000,   /* ₹82,000/kW installed */
    min_wind_ms: 4.0,
    best_for: 'Commercial buildings, factories, 6+ floors',
    note: 'Best cost-per-kW ratio; suitable for consistent coastal or elevated sites',
  },
  {
    id: 'vawt_2kw_hybrid',
    name: 'VAWT — 2 kW Hybrid',
    type: 'Vertical Axis · Solar-Wind Hybrid',
    capacity_kw: 2,
    desc: 'Integrated solar-wind hybrid · smart controller',
    price_per_kw: 110000,  /* ₹1,10,000/kW — hybrid premium */
    min_wind_ms: 2.0,
    best_for: 'Rooftops seeking 24-hour generation diversity',
    note: 'Combined system with shared inverter; maximises generation during overcast periods',
  },
  {
    id: 'hawt_10kw',
    name: 'HAWT — 10 kW',
    type: 'Horizontal Axis',
    capacity_kw: 10,
    desc: 'Industrial-scale · standalone mast · 3-phase output',
    price_per_kw: 78000,   /* ₹78,000/kW installed */
    min_wind_ms: 4.5,
    best_for: 'Large commercial / industrial premises, open ground',
    note: 'Requires dedicated foundation and structural clearance; highest annual yield',
  },
];

/* ── Helpers ── */
function inr(n) { return '\u20B9' + Math.round(n).toLocaleString('en-IN'); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function staggerIn(selector) {
  document.querySelectorAll(selector).forEach((el, i) => {
    setTimeout(() => el.classList.add('in'), i * 80);
  });
}
function flashError() {
  const btn = document.getElementById('genBtn');
  btn.style.background = 'linear-gradient(135deg,#b83232,#c84820)';
  setTimeout(() => { btn.style.background = ''; }, 800);
}

/* ─────────────────────────────────────────────
   MAIN: generatePlan
───────────────────────────────────────────── */
async function generatePlan() {
  const city   = document.getElementById('city').value.trim();
  const demand = parseFloat(document.getElementById('demand').value);
  const tpct   = parseFloat(document.getElementById('target_pct').value);
  const roof   = parseFloat(document.getElementById('roof_area').value);
  const budget = parseFloat(document.getElementById('budget').value);
  const checkedPanel = document.querySelector('input[name="panel_rating"]:checked');
  const PANEL_W = checkedPanel ? parseInt(checkedPanel.value, 10) : 550;

  if (!city || isNaN(demand) || isNaN(tpct) || isNaN(roof) || isNaN(budget)
      || demand <= 0 || tpct <= 0 || tpct > 100 || roof <= 0 || budget <= 0) {
    flashError(); return;
  }

  const btn = document.getElementById('genBtn');
  const label = document.getElementById('btnLabel');
  const spinner = document.getElementById('spinner');
  btn.disabled = true;
  label.style.display = 'none';
  spinner.style.display = 'block';

  await sleep(1500);

  /* ── Computation ── */
  const annual_demand  = demand * 12;
  const needed_kwh     = annual_demand * (tpct / 100);
  const SUN_HOURS      = 5.5;
  const DERATE         = 0.80;
  const annual_per_kwp = SUN_HOURS * 365 * DERATE;

  /* ── Area-based panel fitting ──
     Rooftop: ~8 m² per kWp (panels at ~15° tilt, accounting for row spacing)
     Ground:  ~10 m² per kWp (wider row spacing + access paths)
  ── */
  const M2_PER_KWP_ROOF   = 8;
  const M2_PER_KWP_GROUND = 10;
  const KWP_PER_PANEL     = PANEL_W / 1000;

  const roof_max_kwp    = roof / M2_PER_KWP_ROOF;
  const ground_area_raw = parseFloat(document.getElementById('ground_area').value) || 0;
  const ground_max_kwp  = ground_area_raw > 0 ? ground_area_raw / M2_PER_KWP_GROUND : 0;

  /* Required total capacity */
  const capacity_kw_needed = Math.max(1, Math.ceil(needed_kwh / annual_per_kwp));

  /* Allocate: fill roof first, overflow to ground */
  const roof_kw   = Math.min(roof_max_kwp,   capacity_kw_needed);
  const ground_kw = ground_max_kwp > 0
    ? Math.min(ground_max_kwp, Math.max(0, capacity_kw_needed - roof_kw))
    : 0;
  const capacity_kw = roof_kw + ground_kw;

  const roof_panels   = Math.ceil(roof_kw   / KWP_PER_PANEL);
  const ground_panels = Math.ceil(ground_kw / KWP_PER_PANEL);
  const panels        = roof_panels + ground_panels;

  const roof_gen   = Math.round(roof_kw   * annual_per_kwp);
  const ground_gen = Math.round(ground_kw * annual_per_kwp);
  const annual_gen = roof_gen + ground_gen;

  const floors         = parseFloat(document.getElementById('floors').value) || 1;
  const wind_feas      = floors >= 4 ? 'Recommended' : 'Optional';
  const actual_pct     = Math.min(100, Math.round((annual_gen / annual_demand) * 100));

  const p_solar = actual_pct;
  const p_wind  = wind_feas === 'Recommended'
    ? Math.min(14, Math.round(actual_pct * 0.18))
    : Math.min(6,  Math.round(actual_pct * 0.06));
  const p_grid  = Math.max(0, 100 - p_solar - p_wind);

  /* ── Real panel cost: price_per_watt × wattage × panels ── */
  const ppw         = PANEL_PRICE_PER_WATT[PANEL_W] || 27;
  const cost_panels = Math.round(ppw * PANEL_W * panels);

  /* Inverter: ₹7,000–9,000/kW depending on panel tier */
  const inv_rate    = PANEL_W >= 650 ? 9000 : PANEL_W >= 550 ? 8000 : 7000;
  const cost_inv    = Math.round(capacity_kw * inv_rate);

  /* Mounting: heavier frames for bifacial/large panels */
  const mount_rate  = PANEL_W >= 650 ? 4200 : 3500;
  const cost_mount  = Math.round(capacity_kw * mount_rate);

  const cost_elec   = Math.round(capacity_kw * 2000);
  const cost_install= Math.round(capacity_kw * 3200);
  const cost_mon    = Math.min(90000, 65000 + Math.round(capacity_kw * 120));
  const total_cost  = cost_panels + cost_inv + cost_mount + cost_elec + cost_install + cost_mon;

  const TARIFF  = 8;
  const payback = (total_cost / (annual_gen * TARIFF)).toFixed(1);
  const in_budget = total_cost <= budget;

  btn.disabled = false;
  label.style.display = 'inline';
  spinner.style.display = 'none';

  renderRecommendation({
    capacity_kw, annual_gen, panels, panel_w: PANEL_W, wind_feas,
    roof_kw:     +roof_kw.toFixed(1),
    roof_panels,
    roof_gen,
    ground_kw:   +ground_kw.toFixed(1),
    ground_panels,
    ground_gen,
    has_ground:  ground_kw > 0,
  }, city);
  renderWindTurbines(wind_feas, capacity_kw);
  renderCharts(capacity_kw, annual_demand, p_solar, p_wind, p_grid, wind_feas);
  renderCosts({
    solar_panels: cost_panels, inverter: cost_inv,
    mounting_structure: cost_mount, electrical_components: cost_elec,
    installation: cost_install, monitoring_system: cost_mon,
    total_cost,
  }, budget, payback, in_budget);

  const results = document.getElementById('resultsArea');
  results.classList.add('visible');
  setTimeout(() => results.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
}

/* ── Panel option highlight ── */
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.panel-option').forEach(opt => {
    opt.addEventListener('click', () => {
      document.querySelectorAll('.panel-option').forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
    });
  });
});

/* ─────────────────────────────────────────────
   RENDER: Recommendation cards
───────────────────────────────────────────── */
function renderRecommendation(d, city) {
  document.getElementById('planTag').textContent = city + ' \u2014 Plan Generated';

  const CARD_BG = {
    '--gold':   'rgba(184,134,26,0.1)',
    '--blue':   'rgba(21,87,160,0.1)',
    '--slate':  'rgba(58,79,100,0.08)',
    '--teal':   'rgba(14,124,106,0.1)',
    '--steel':  'rgba(74,127,165,0.1)',
    '--orange': 'rgba(180,80,20,0.08)',
    '--moss':   'rgba(60,110,40,0.08)',
  };

  /* Main summary cards (always shown) */
  const mainCards = [
    { mod:'--gold',  icon:ICONS.solar,   iconColor:'var(--gold)',   value:d.capacity_kw,                        unit:'kW',        label:'Total Solar Capacity' },
    { mod:'--blue',  icon:ICONS.bolt,    iconColor:'var(--blue)',   value:d.annual_gen.toLocaleString('en-IN'), unit:'kWh / Year', label:'Annual Energy Generation' },
    { mod:'--slate', icon:ICONS.grid,    iconColor:'var(--coal-60)',value:d.panels,                             unit:'Panels',     label:'Total Panels Required' },
    { mod:'--teal',  icon:ICONS.battery, iconColor:'var(--teal)',   value:d.panel_w,                            unit:'W / Panel',  label:'Panel Rating' },
    { mod:'--steel', icon:ICONS.wind,    iconColor:'#4a7fa5',       value:d.wind_feas,                          unit:'',           label:'Wind Feasibility' },
  ];

  document.getElementById('recGrid').innerHTML = mainCards.map((c, i) => `
    <div class="rec-card rec-card${c.mod}" style="transition-delay:${i * 80}ms;">
      <div class="rec-card__icon" style="background:${CARD_BG[c.mod]};color:${c.iconColor};">${c.icon}</div>
      <div class="rec-card__value">${c.value}</div>
      <div class="rec-card__unit">${c.unit || '&nbsp;'}</div>
      <div class="rec-card__label">${c.label}</div>
    </div>`).join('');

  staggerIn('.rec-card');

  /* ── Area breakdown section ── */
  const breakdownEl = document.getElementById('areaBreakdown');

  const roofIcon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`;
  const groundIcon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>`;

  let html = `
    <div class="area-row area-row--roof">
      <div class="area-row__icon" style="color:#b8861a;">${roofIcon}</div>
      <div class="area-row__body">
        <div class="area-row__title">Rooftop Array</div>
        <div class="area-row__stats">
          <span class="area-stat"><strong>${d.roof_kw} kWp</strong> capacity</span>
          <span class="area-stat__divider"></span>
          <span class="area-stat"><strong>${d.roof_panels}</strong> panels</span>
          <span class="area-stat__divider"></span>
          <span class="area-stat"><strong>${d.roof_gen.toLocaleString('en-IN')} kWh</strong> / year</span>
        </div>
      </div>
      <div class="area-row__bar">
        <div class="area-row__bar-fill" style="width:${d.has_ground ? Math.round((d.roof_kw/d.capacity_kw)*100) : 100}%;background:linear-gradient(90deg,#b8861a,#d4a030);"></div>
      </div>
    </div>`;

  if (d.has_ground) {
    const gPct = Math.round((d.ground_kw / d.capacity_kw) * 100);
    html += `
    <div class="area-row area-row--ground">
      <div class="area-row__icon" style="color:#0e7c6a;">${groundIcon}</div>
      <div class="area-row__body">
        <div class="area-row__title">Ground-Mounted Array</div>
        <div class="area-row__stats">
          <span class="area-stat"><strong>${d.ground_kw} kWp</strong> capacity</span>
          <span class="area-stat__divider"></span>
          <span class="area-stat"><strong>${d.ground_panels}</strong> panels</span>
          <span class="area-stat__divider"></span>
          <span class="area-stat"><strong>${d.ground_gen.toLocaleString('en-IN')} kWh</strong> / year</span>
        </div>
      </div>
      <div class="area-row__bar">
        <div class="area-row__bar-fill" style="width:${gPct}%;background:linear-gradient(90deg,#0e7c6a,#14a88f);"></div>
      </div>
    </div>`;
  } else {
    html += `
    <div class="area-row area-row--na">
      <div class="area-row__icon" style="color:var(--coal-20);">${groundIcon}</div>
      <div class="area-row__body">
        <div class="area-row__title" style="color:var(--coal-20);">Ground-Mounted Array</div>
        <div class="area-row__stats"><span class="area-stat" style="color:var(--coal-20);">No ground area specified &mdash; enter an optional ground area to enable ground-mounted panels</span></div>
      </div>
    </div>`;
  }

  breakdownEl.innerHTML = html;
  breakdownEl.style.display = 'block';
}

/* ─────────────────────────────────────────────
   RENDER: Wind turbine recommendations
───────────────────────────────────────────── */
function renderWindTurbines(wind_feas, solar_cap_kw) {
  const section = document.getElementById('windSection');

  if (wind_feas !== 'Recommended') {
    section.style.display = 'none';
    return;
  }

  section.style.display = 'block';

  /* Suggest turbines whose capacity is roughly 15–30% of solar capacity */
  const target_kw = Math.max(1, Math.round(solar_cap_kw * 0.20));

  document.getElementById('windSubtitle').textContent =
    `Based on your building height, wind augmentation is viable. `
    + `A supplementary wind capacity of ~${target_kw}\u2013${target_kw * 2} kW is suggested alongside your solar array.`;

  document.getElementById('windGrid').innerHTML = WIND_TURBINES.map((t, i) => {
    const unit_cost = Math.round(t.price_per_kw * t.capacity_kw);
    /* Scale to target: how many units would cover ~target_kw */
    const units = Math.max(1, Math.round(target_kw / t.capacity_kw));
    const total  = unit_cost * units;

    return `
    <div class="wind-card" style="animation:fadeUp 0.45s ${i * 0.08}s ease both;">
      <div class="wind-card__header">
        <div class="wind-card__type-badge">${t.type}</div>
        <div class="wind-card__name">${t.name}</div>
        <div class="wind-card__desc">${t.desc}</div>
      </div>
      <div class="wind-card__body">
        <div class="wind-stat">
          <span class="wind-stat__label">Capacity</span>
          <span class="wind-stat__val">${t.capacity_kw} kW</span>
        </div>
        <div class="wind-stat">
          <span class="wind-stat__label">Min. Wind Speed</span>
          <span class="wind-stat__val">${t.min_wind_ms} m/s</span>
        </div>
        <div class="wind-stat">
          <span class="wind-stat__label">Cost / Unit</span>
          <span class="wind-stat__val">${inr(unit_cost)}</span>
        </div>
        <div class="wind-stat">
          <span class="wind-stat__label">Units for ~${target_kw} kW</span>
          <span class="wind-stat__val">${units} unit${units > 1 ? 's' : ''} &mdash; ${inr(total)}</span>
        </div>
      </div>
      <div class="wind-card__footer">
        <div class="wind-card__best-for"><strong>Best for:</strong> ${t.best_for}</div>
        <div class="wind-card__note">${t.note}</div>
      </div>
    </div>`;
  }).join('');
}

/* ─────────────────────────────────────────────
   RENDER: Charts
───────────────────────────────────────────── */
function renderCharts(cap, annual_demand, ps, pw, pg, wind_feas) {
  const HOURS = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2,'0')}:00`);

  const solarData = HOURS.map((_, h) => {
    if (h < 6 || h > 19) return 0;
    const x = (h - 12.5) / 3.8;
    return +(Math.max(0, cap * Math.exp(-x * x) * 0.9)).toFixed(2);
  });

  const windBase = wind_feas === 'Recommended' ? 0.26 : 0.09;
  const windData = HOURS.map((_, h) =>
    +(cap * windBase * (0.6 + 0.4 * Math.sin(h * 0.6 + 1.2))).toFixed(2));

  const avg = annual_demand / 365 / 24;
  const loadData = HOURS.map((_, h) => {
    let f = 0.58;
    if (h >= 6 && h <= 9)   f = 0.78 + (h - 6) * 0.04;
    if (h >= 10 && h <= 15) f = 0.74;
    if (h >= 16 && h <= 21) f = 0.90 + (h === 19 || h === 20 ? 0.08 : 0);
    if (h >= 22 || h <= 4)  f = 0.40;
    return +(avg * f).toFixed(2);
  });

  if (_lineChart) _lineChart.destroy();
  _lineChart = new Chart(document.getElementById('lineChart').getContext('2d'), {
    type: 'line',
    data: { labels: HOURS, datasets: [
      { label:'Solar Generation', data:solarData, borderColor:'#b8861a', backgroundColor:'rgba(184,134,26,0.07)', borderWidth:2, tension:0.42, pointRadius:0, fill:true },
      { label:'Wind Generation',  data:windData,  borderColor:'#1557a0', backgroundColor:'rgba(21,87,160,0.05)',   borderWidth:2, tension:0.42, pointRadius:0, fill:true },
      { label:'Load Demand',      data:loadData,  borderColor:'#b83232', borderDash:[5,4], borderWidth:2, tension:0.42, pointRadius:0, fill:false },
    ]},
    options: {
      responsive:true, maintainAspectRatio:false,
      interaction:{ mode:'index', intersect:false },
      plugins:{ legend:{ display:false }, tooltip:{
        backgroundColor:'#0c1520',
        titleFont:{ family:'DM Sans', size:12, weight:'600' },
        bodyFont:{ family:'DM Sans', size:12 },
        padding:12, cornerRadius:8,
        callbacks:{ label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.y.toFixed(1)} kW` },
      }},
      scales:{
        x:{ ticks:{ font:{family:'DM Sans',size:10}, color:'#a8bccc', maxTicksLimit:9 }, grid:{ color:'rgba(12,21,32,0.04)' }, border:{ display:false } },
        y:{ ticks:{ font:{family:'DM Sans',size:10}, color:'#a8bccc' }, grid:{ color:'rgba(12,21,32,0.04)' }, border:{ display:false } },
      },
    },
  });

  if (_donutChart) _donutChart.destroy();
  _donutChart = new Chart(document.getElementById('donutChart').getContext('2d'), {
    type:'doughnut',
    data:{ labels:['Solar','Wind','Grid'], datasets:[{
      data:[ps,pw,pg],
      backgroundColor:['#b8861a','#1557a0','#dbe3ec'],
      borderColor:['#fff','#fff','#fff'],
      borderWidth:3, hoverOffset:8,
    }]},
    options:{
      responsive:true, maintainAspectRatio:false, cutout:'70%',
      plugins:{ legend:{ display:false }, tooltip:{
        backgroundColor:'#0c1520', bodyFont:{ family:'DM Sans', size:12 },
        padding:10, cornerRadius:8,
        callbacks:{ label: ctx => ` ${ctx.label}: ${ctx.parsed}%` },
      }},
    },
  });

  document.getElementById('donutCenter').textContent = (ps + pw) + '%';
  document.getElementById('donutLegend').innerHTML = [
    { color:'#b8861a', label:'Solar', pct:ps },
    { color:'#1557a0', label:'Wind',  pct:pw },
    { color:'#dbe3ec', label:'Grid',  pct:pg },
  ].map(r => `
    <div class="donut-legend-row">
      <div class="donut-legend-name"><div class="donut-legend-pip" style="background:${r.color};"></div>${r.label}</div>
      <div class="donut-legend-pct">${r.pct}%</div>
    </div>`).join('');
}

/* ─────────────────────────────────────────────
   RENDER: Cost breakdown
───────────────────────────────────────────── */
const COST_META = [
  { key:'solar_panels',          label:'Solar Panels',          color:'#b8861a' },
  { key:'inverter',              label:'Inverter',              color:'#1557a0' },
  { key:'mounting_structure',    label:'Mounting Structure',    color:'#0e7c6a' },
  { key:'electrical_components', label:'Electrical Components', color:'#5a7090' },
  { key:'installation',          label:'Installation',          color:'#4a7fa5' },
  { key:'monitoring_system',     label:'Monitoring System',     color:'#8a6aaa' },
];

function renderCosts(costs, budget, payback, in_budget) {
  document.getElementById('costTableBody').innerHTML =
    COST_META.map(m => `
      <tr>
        <td><div class="td-name"><div class="td-pip" style="background:${m.color};"></div>${m.label}</div></td>
        <td>${inr(costs[m.key])}</td>
      </tr>`).join('')
    + `<tr class="total-row">
        <td><strong>Total System Cost</strong></td>
        <td><strong>${inr(costs.total_cost)}</strong></td>
       </tr>`;

  document.getElementById('finCard').innerHTML = `
    <div class="fin-card__head">Financial Summary</div>
    <div class="fin-row">
      <span class="fin-key">Available Budget</span>
      <span class="fin-val">${inr(budget)}</span>
    </div>
    <div class="fin-row">
      <span class="fin-key">Estimated System Cost</span>
      <span class="fin-val">${inr(costs.total_cost)}</span>
    </div>
    <div class="fin-row">
      <span class="fin-key">Budget Status</span>
      <span class="fin-badge ${in_budget ? 'fin-badge--ok' : 'fin-badge--over'}">
        ${in_budget ? 'Within Budget' : 'Exceeds Budget'}
      </span>
    </div>
    <div class="fin-row fin-row--payback">
      <span class="fin-key">Estimated Payback Period</span>
      <span class="fin-payback-num">${payback} Years</span>
    </div>`;
}
