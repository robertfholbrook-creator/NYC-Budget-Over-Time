"use strict";
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const FY = y => "FY" + y, C = { req: "var(--req)", part: "var(--part)", flex: "var(--flex)", intra: "var(--intra)" };
let D, YR, LAST, year, cmp, cat = null, view = { code: null, unit: null }, sort = "size", q = "", showAll = false;
let capcat = "all", capyear, capopen = null, sy = 0, plan, ev = null;
const cache = {};

/* ---------- numbers ---------- */
const nf = (n, d) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const sg = v => v < 0 ? "\u2212" : "";
function long(k) { const a = Math.abs(k); return sg(k) + (a >= 999950 ? `$${nf(a / 1e6, 1)} billion` : a >= 1000 ? `$${nf(a / 1e3, a < 9950 ? 1 : 0)} million` : a >= 1 ? `$${nf(a * 1000, 0)}` : "$0"); }
function short(k) { const a = Math.abs(k); return sg(k) + (a >= 999950 ? `$${nf(a / 1e6, 1)}B` : a >= 1000 ? `$${nf(a / 1e3, a < 9950 ? 1 : 0)}M` : a >= 1 ? `$${nf(a, 0)}K` : "$0"); }
function pct(a, b) { if (!(b > 0) || !(a > 0)) return b > 0 ? "\u2212100%" : a > 0 ? "New" : ""; const p = (a / b - 1) * 100; return p > 999 ? `${Math.round(a / b)} times` : (p < -.5 ? "\u2212" : p >= .5 ? "+" : "") + Math.abs(Math.round(p)) + "%"; }
const dt = s => new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
const mon = s => new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, 1).toLocaleDateString("en-US", { year: "numeric", month: "long" });
const ix = y => D.years.indexOf(+y);
const word = y => ({ adopted: "adopted", preliminary: "preliminary", executive: "executive" }[D.status[ix(y)]]);
const base = () => +Object.keys(D.cpi).filter(y => D.cpi[y].n >= 3).pop();
const price = y => D.cpi[Math.min(y, base())].v; // a year with under 3 months of prices is not adjusted
const adj = (v, y) => v * price(base()) / price(y);
const swatch = (c, line) => `<i class="sw${line ? " ln" : ""}" style="background:${c}"></i>`;
const table = (head, rows) => `<table><thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const link = s => `<a href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a>`;
async function load(path) { if (!cache[path]) { const r = await fetch("data/" + path); if (!r.ok) throw Error(path); cache[path] = await r.json(); } return cache[path]; }

/* ---------- charts ---------- */
const tip = $("tip");
function showTip(html, x, y) { tip.innerHTML = html; tip.style.visibility = "visible"; const r = tip.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2)) + "px"; tip.style.top = (y - r.height - 14 < 8 ? y + 18 : y - r.height - 14) + "px"; }
const hideTip = () => { tip.style.visibility = "hidden"; };
function ticks(max, n = 4) { const raw = max / n, p = 10 ** Math.floor(Math.log10(raw || 1)), s = [1, 2, 2.5, 5, 10].map(m => m * p).find(m => m >= raw); const t = []; for (let v = 0; v < max + s * .999; v += s) t.push(v); return t; }
/* One chart frame for columns, stacked columns and lines. Pointer, touch and arrow keys all pick a column. */
function chart(el, o) {
  const w = el.clientWidth || 600, h = o.h || 300, L = o.noY ? 2 : 52, R = o.right || 4, T = o.top || 14, B = 26, n = o.x.length, iw = w - L - R, ih = h - T - B, step = iw / n;
  const max = o.max || Math.max(...o.x.flatMap((_, i) => o.series.map(s => s.v[i] || 0)), 1), tk = o.ticks || ticks(max), top = o.ticks ? max : tk[tk.length - 1];
  const X = i => L + step * (i + .5), Y = v => T + ih - v / top * ih; let g = o.under ? o.under({ X, Y, L, w, T, ih, step, h }) : "";
  if (!o.noY) for (const t of tk) g += `<line x1="${L}" x2="${w - R}" y1="${Y(t)}" y2="${Y(t)}" stroke="${t ? "var(--grid)" : "var(--strong)"}"/><text x="${L - 8}" y="${Y(t) + 4}" text-anchor="end">${o.fmt(t)}</text>`;
  const every = Math.ceil((o.lw || 42) / step);
  o.x.forEach((x, i) => { if ((n - 1 - i) % every === 0 || x.force) g += `<text class="${o.sel === i ? "v" : ""}" x="${X(i)}" y="${h - 7}" text-anchor="middle">${esc(x.t)}</text>`; });
  const bw = Math.max(3, Math.min(o.bw || 34, step - 2));
  if (o.type === "line") for (const s of o.series) {
    let d = "", pen = false; s.v.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? "L" : "M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`; pen = true; });
    if (!s.dots) g += `<path d="${d}" fill="none" stroke="${s.c}" stroke-width="2.5" stroke-linejoin="round"${s.dash ? ` stroke-dasharray="${s.dash}"${s.round ? ` stroke-linecap="round"` : ""}` : ""}/>`;
    s.v.forEach((v, i) => { if (v != null && (s.dots || (s.v[i - 1] == null && s.v[i + 1] == null))) g += `<circle cx="${X(i)}" cy="${Y(v)}" r="${s.dots ? 6 : 5}" fill="${s.c}"/>`; });
    if (s.end) { const i = s.v.findLastIndex(v => v != null); g += `<circle cx="${X(i)}" cy="${Y(s.v[i])}" r="4" fill="${s.c}" stroke="var(--surface)" stroke-width="2"/>`; }
  } else { let labels = ""; const sum = i => o.series.reduce((a, s) => a + (s.v[i] || 0), 0); o.x.forEach((x, i) => {
    let b = 0; for (const s of o.series) { const v = s.v[i]; if (!v) continue; const y1 = Y(b), y2 = Y(b + v); b += v; g += `<rect x="${X(i) - bw / 2}" y="${y2}" width="${bw}" height="${Math.max(.5, y1 - y2 - (o.series.length > 1 ? 2 : 0))}" fill="${o.sel != null && o.dim && o.sel !== i ? `color-mix(in srgb, ${s.own || x.c || s.c} 50%, var(--surface))` : s.own || x.c || s.c}"${x.out ? ` stroke="var(--req)" stroke-width="1.5"` : ""}/>`; }
    if (x.label) labels += `<text class="v" x="${Math.max(L + 24, Math.min(X(i), w - 22))}" y="${Y(Math.max(b, i ? 0 : sum(1))) - 7}" text-anchor="middle">${esc(x.label)}</text>`;
    if (x.inside && step >= 20) labels += `<text class="in" x="${X(i)}" y="${Y(o.series[0].v[i]) + 16}" text-anchor="middle">${esc(x.inside)}</text>`;
  }); g += labels; }
  el.innerHTML = `<svg height="${h}" viewBox="0 0 ${w} ${h}" role="${o.click ? "group" : "img"}" aria-label="${esc(o.aria)}" tabindex="0">${g}<line class="cross" y1="${T}" y2="${T + ih}" stroke="var(--ink)" visibility="hidden"/><rect class="hit" x="${L}" y="0" width="${iw}" height="${h}"/></svg>`;
  const svg = el.firstChild, cross = svg.querySelector(".cross"), hit = svg.querySelector(".hit"); if (!o.click) hit.style.cursor = "default"; let cur = o.sel ?? n - 1;
  const at = i => { cur = Math.max(0, Math.min(n - 1, i)); const r = svg.getBoundingClientRect(); cross.setAttribute("x1", X(cur)); cross.setAttribute("x2", X(cur)); cross.setAttribute("visibility", "visible"); showTip(o.tip(cur), r.left + X(cur) * r.width / w, r.top + T + 26); };
  const off = () => { cross.setAttribute("visibility", "hidden"); hideTip(); }, idx = e => Math.floor((e.clientX - svg.getBoundingClientRect().left - L) / step);
  hit.onpointermove = e => at(idx(e)); hit.onpointerleave = off; svg.onblur = off; hit.onclick = e => { at(idx(e)); o.click && o.click(cur); };
  svg.onkeydown = e => { const m = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (m) { e.preventDefault(); at(cur + m); } else if ((e.key === "Enter" || e.key === " ") && o.click) { e.preventDefault(); o.click(cur); el.firstChild.focus({ preventScroll: true }); } else if (e.key === "Escape") off(); };
  return { X, Y, L, w, T, ih, step, h };
}

/* ---------- events, each read at its source ---------- */
const OSC = "https://www.osc.ny.gov/files/reports/osdc/pdf/", OMB = "https://www.nyc.gov/assets/omb/downloads/pdf/";
function events() {
  const v = (id, y) => D.cats.find(c => c.id === id).v[ix(y)], s = id => D.savings.find(p => p.id === id).total.map(x => long(-x));
  return [
    { d: 2001 + 253 / 365, on: "2001", tag: "September 11", tiny: "9/11", up: [1, 3], span: "2001\u20132003", t: "September 11 and the recession", p: ["City budget offices estimated that the attack cost the City $1.6 billion in tax revenue in fiscal year 2002 and $1.4 billion in 2003. The U.S. Government Accountability Office noted that the estimates probably include some effects of the recession already under way.",
      "By November 2002, the City projected budget gaps of $1.1 billion for fiscal year 2003 and $6.4 billion for 2004. The City raised property taxes by 18.5 percent in the middle of the year and reduced planned agency spending."], src: [["GAO-05-269", "https://www.gao.gov/products/GAO-05-269"], ["OMB, November 2002 plan summary", OMB + "sum11_02.pdf"], ["State Comptroller, Report 11-2003", OSC + "report-11-2003.pdf"]] },
    { d: 2008 + 11.5 / 12, on: "December 2008", tag: "Financial crisis", up: [0, 2], span: "2008\u20132009", t: "The financial crisis", p: ["In early 2009, the State Comptroller reported that projected budget gaps had widened to $7.7 billion for fiscal year 2010. Rising pension costs added to the loss of tax revenue.",
      "In December 2008, the City Council rescinded a 7 percent property tax cut enacted at the start of fiscal year 2008. The City also began rounds of agency reductions under its Program to Eliminate the Gap (PEG)."], src: [["State Comptroller, Report 9-2009", OSC + "report-9-2009.pdf"]] },
    { d: 2020 + 2.5 / 12, on: "March 2020", tag: "COVID-19", left: [0, 1], up: [1, 1], span: "2020\u20132021", t: "COVID-19", p: [`In June 2020, the City estimated a revenue shortfall of $9.6 billion through fiscal year 2021. The adopted budget fell from ${long(D.net[ix(2020)])} for fiscal year 2020 to ${long(D.net[ix(2021)])} for 2021.`, `The June 2020 Citywide Savings Program listed ${s("20200630")[1]} in savings for fiscal year 2021. Actual spending still rose in both years.`],
      src: [["State Comptroller, Report 9-2021", OSC + "report-9-2021.pdf"], ["OMB, Expense Budget", "https://data.cityofnewyork.us/d/mwzb-yiwb"], ["OMB, Financial Plan Initiatives", "https://data.cityofnewyork.us/d/e64w-ctmw"]] },
    { d: 2023.5, on: "July 2023", tag: "Asylum seeker costs", tiny: "Asylum costs", left: [1, 1], up: [0, 0], span: "2022\u20132025", t: "Services for asylum seekers and new PEGs", p: [`Budget lines that OMB labels as asylum seeker costs came to ${long(v("asylum", 2024))} in the fiscal year 2024 adopted budget and ${long(v("asylum", 2025))} in 2025. They fell to ${long(v("asylum", 2026))} in 2026.`, `The November 2023 PEG listed ${s("20231116")[0]} in savings for fiscal year 2024 and ${s("20231116")[1]} for 2025.`],
      src: [["OMB, Expense Budget", "https://data.cityofnewyork.us/d/mwzb-yiwb"], ["OMB, Financial Plan Initiatives", "https://data.cityofnewyork.us/d/e64w-ctmw"]] }];
}
/* Mayors: Charter section 4 starts each term on January 1, halfway through a fiscal year. Add a line when a new mayor takes office. */
const MAYORS = [["Giuliani", 1994], ["Bloomberg", 2002], ["de Blasio", 2014], ["Adams", 2022], ["Mamdani", 2026]];
const mayorOf = y => { const at = MAYORS.filter(m => m[1] <= y).pop()[0], was = MAYORS.filter(m => m[1] < y).pop()[0]; return at === was ? at : `${was}, then ${at} from January 1`; };
const evHTML = e => `<h3>${esc(e.t)}, ${e.span}</h3>${e.p.map(p => `<p>${p}</p>`).join("")}<p class="src">Sources: ${e.src.map(link).join("; ")}.</p>`;

/* ---------- operating: total ---------- */
function drawTotal() {
  const A = D.actual, first = 2002, ys = []; for (let y = first; y <= Math.max(LAST, YR); y++) ys.push(y);
  const raw = y => A[y] ?? D.net[ix(y)], val = y => adj(raw(y), y), E = events(), small = $("c-total").clientWidth < 560, b = base();
  $("total-say").textContent = `The full height of each bar is its value in fiscal year ${b} dollars, so years can be compared.${YR > b ? ` The budget for ${YR} is not adjusted, because price data for that year is not yet available.` : ""} The dark part is the amount the City spent at the time. ${ys.filter(y => !A[y]).length > 1 ? "White bars show budgets" : "The white bar shows the budget"} for years without a final result. Dotted lines mark events that changed the budget, and the background shows who was mayor. Select an event to read more, or a bar to use that year in the sections below.`;
  $("total-legend").innerHTML = `<span>${swatch("var(--req)")}Dollars spent at the time</span><span>${swatch("var(--lift)")}Inflation adjustment</span><span><i class="sw" style="background:#fff;outline:1.5px solid var(--req);outline-offset:-1.5px"></i>${word(YR)[0].toUpperCase() + word(YR).slice(1)} budget</span><span><i class="sw dot"></i>Event</span><span><i class="sw" style="background:linear-gradient(90deg,var(--band1) 50%,var(--band2) 50%);outline:1px solid var(--hair);width:20px"></i>Mayor in office</span>`;
  const c = chart($("c-total"), { h: small ? 460 : 470, top: small ? 206 : 118,
    under: f => { const x = d => Math.max(f.L, Math.min(f.w - 4, f.X(0) + (d - first) * f.step)); let g = "";
      MAYORS.forEach(([n, d], k) => { const a = x(d), z = MAYORS[k + 1] ? x(MAYORS[k + 1][1]) : f.w - 4; if (z <= a) return;
        g += `<rect x="${a}" y="0" width="${z - a}" height="${f.T + f.ih}" fill="var(--band${k % 2 + 1})"/>`; const last = k === MAYORS.length - 1, tight = z - a < 62;
        if (!tight) g += `<text class="may" x="${(a + z) / 2}" y="17" text-anchor="middle">${n}</text>`; else if (last) g += `<text class="may" x="${f.w - 4}" y="-6" text-anchor="end">${n}</text>`; else if (z - a > 36) g += `<text class="may" x="${(a + z) / 2}" y="17" text-anchor="middle">${n}</text>`; });
      E.forEach((e, k) => { const X = x(e.d), i = Math.min(ys.length - 1, Math.floor(e.d - first + .5)), y0 = 30 + e.up[small ? 1 : 0] * 42; g += `<line class="evl${ev === k ? " on" : ""}" x1="${X}" x2="${X}" y1="${y0}" y2="${f.Y(val(ys[i]))}"/>`; });
      return g; }, fmt: v => v ? `$${nf(v / 1e6, 0)}B` : "0", aria: "Citywide operating spending by fiscal year. Use the left and right arrow keys to read each year.",
    x: ys.map(y => ({ t: small ? "\u2019" + String(y).slice(2) : y, c: A[y] ? "var(--req)" : "#fff", out: !A[y], inside: A[y] ? nf(A[y] / 1e6, 0) : "", label: y === YR ? `$${nf(val(y) / 1e6, small ? 0 : 1)}B` : "" })), lw: small ? 30 : 42,
    series: [{ v: ys.map(raw), c: "var(--req)" }, { v: ys.map(y => Math.max(0, val(y) - raw(y))), own: "var(--lift)" }],
    tip: i => { const y = ys[i], p = ys[i - 1]; return `<b>Fiscal year ${y}</b><br>Mayor: ${mayorOf(y)}<br>${long(raw(y))} ${A[y] ? "spent" : word(y) + " budget"}${A[y] && ix(y) >= 0 ? `<br>${long(D.net[ix(y)])} adopted` : ""}${y > b ? "<br>Not adjusted. Price data for this year is not yet available." : y !== b ? `<br>${long(val(y))} in ${b} dollars` : ""}${p && A[y] ? `<br>${pct(val(y), val(p))} from ${p} after inflation` : ""}`; },
    click: i => { if (ix(ys[i]) >= 0) { setYear(ys[i]); $("s-control").scrollIntoView(); } } });
  E.forEach((e, k) => { const btn = document.createElement("button"); btn.className = "ev"; btn.type = "button"; btn.innerHTML = `<b>${small && e.tiny || e.tag}</b><span>${e.on}</span>`; const x = c.X(0) + (e.d - first) * c.step; const lt = e.left && e.left[small ? 1 : 0]; btn.style[lt ? "right" : "left"] = (lt ? c.w - x : x) + "px"; btn.classList.toggle("lt", !!lt); btn.style.top = 28 + e.up[small ? 1 : 0] * 42 + "px"; btn.setAttribute("aria-expanded", ev === k); btn.onclick = () => { ev = ev === k ? null : k; drawTotal(); $("c-total").querySelectorAll(".ev")[k].focus({ preventScroll: true }); }; $("c-total").append(btn); });
  $("evbox").innerHTML = ev == null ? "" : `<div class="evbox">${evHTML(E[ev])}</div>`;
  $("total-src").innerHTML = `${c.step >= 20 ? "Numbers on the bars are billions of dollars at the time" : "Select a year to see the dollars spent at the time"}. ${D.cpi[b].n < 12 ? `Fiscal year ${b} prices are the average of ${D.cpi[b].n} months, so adjusted values will shift slightly as more months are published. ` : ""}Sources: OMB, <a href="https://data.cityofnewyork.us/d/7yay-m4ae" target="_blank" rel="noopener">expense actuals</a>, <a href="https://data.cityofnewyork.us/d/qbvv-9nzz" target="_blank" rel="noopener">revenue actuals</a> and <a href="https://data.cityofnewyork.us/d/mwzb-yiwb" target="_blank" rel="noopener">Expense Budget</a>${D.actual_basis[LAST].startsWith("City Comp") ? `; City Comptroller, <a href="${D.audit_url[LAST]}" target="_blank" rel="noopener">audited report for fiscal year ${LAST}</a>` : ""}. Prices: <a href="https://data.bls.gov/timeseries/CUURS12ASA0" target="_blank" rel="noopener">U.S. Bureau of Labor Statistics</a>, New York area consumer prices. Payments between City agencies are excluded. Mayors: <a href="https://www.nyc.gov/site/dcas/about/green-book-mayors-of-the-city-of-new-york.page" target="_blank" rel="noopener">City Green Book</a>. A new mayor takes office on January 1, halfway through a fiscal year, so each band changes in the middle of a bar. Rudolph Giuliani was mayor for the first half of fiscal year 2002.`;
  $("tb-total").innerHTML = table(["Fiscal year", "Mayor", "Actual", "Adopted budget", `Actual in ${b} dollars`], ys.map(y => [y, mayorOf(y), A[y] ? long(A[y]) : "", ix(y) >= 0 ? long(D.net[ix(y)]) : "", A[y] ? long(A[y] * price(b) / price(y)) : ""]).reverse());
}

/* ---------- operating: revenue ---------- */
function drawRevenue() {
  const ys = Object.keys(D.revenue).map(Number), a = ys[0], z = ys[ys.length - 1], b = base(), small = $("c-rev").clientWidth < 560;
  const R = y => adj(D.revenue[y], y), X = y => adj(D.taxes[y], y), share = y => Math.round(D.taxes[y] / D.revenue[y] * 100);
  $("rev-say").textContent = `Adjusted for inflation to ${b}, tax revenue went from ${long(X(a))} in fiscal year ${a} to ${long(X(z))} in ${z}. Taxes were ${share(a)}% of revenue in ${a} and ${share(z)}% in ${z}. The space between the lines is State and federal aid, fees and other income. It was ${long(R(a) - X(a))} in ${a} and ${long(R(z) - X(z))} in ${z}.`;
  $("rev-ft").textContent = `Inflation adjusted to $${b}`;
  $("rev-legend").innerHTML = `<span>${swatch("var(--req)", 1)}Total revenue</span><span><i class="sw ln dash"></i>Tax revenue</span>`;
  chart($("c-rev"), { type: "line", h: small ? 280 : 320, right: 14, lw: small ? 30 : 42, fmt: v => v ? `$${nf(v / 1e6, 0)}B` : "0", aria: `Total and tax revenue by fiscal year in ${b} dollars. Use the left and right arrow keys to read each year.`,
    x: ys.map(y => ({ t: small ? "\u2019" + String(y).slice(2) : y })), series: [{ c: "var(--req)", v: ys.map(R), end: 1 }, { c: "var(--accent)", v: ys.map(X), dash: "7 5", end: 1 }],
    tip: i => { const y = ys[i], p = ys[i - 1]; return `<b>Fiscal year ${y}</b><table><tr><td>Total revenue</td><td>${long(D.revenue[y])}</td></tr><tr><td>Tax revenue</td><td>${long(D.taxes[y])}</td></tr>${y !== b ? `<tr><td>Total in ${b} dollars</td><td>${long(R(y))}</td></tr><tr><td>Taxes in ${b} dollars</td><td>${long(X(y))}</td></tr>` : ""}</table>Taxes are ${share(y)}% of revenue${p ? `<br>Taxes ${pct(X(y), X(p))} from ${p} after inflation` : ""}`; } });
  const au = ys.filter(y => D.revenue_basis[y].startsWith("City Comp"));
  $("rev-src").innerHTML = `Total revenue stays close to spending because the City Charter requires a balanced budget (section 258). Sources: OMB, <a href="https://data.cityofnewyork.us/d/qbvv-9nzz" target="_blank" rel="noopener">revenue actuals</a>${au.map(y => `; City Comptroller, <a href="${D.audit_url[y]}" target="_blank" rel="noopener">audited report for fiscal year ${y}</a>`).join("")}. Prices: <a href="https://data.bls.gov/timeseries/CUURS12ASA0" target="_blank" rel="noopener">U.S. Bureau of Labor Statistics</a>, New York area consumer prices.`;
  $("tb-rev").innerHTML = table(["Fiscal year", "Total revenue", "Tax revenue", "Tax share", `Total in ${b} dollars`, `Taxes in ${b} dollars`], ys.map(y => [y, long(D.revenue[y]), long(D.taxes[y]), share(y) + "%", long(R(y)), long(X(y))]).reverse());
}

/* ---------- operating: cost groups ---------- */
const catsOf = g => D.cats.filter(c => c.group === g).sort((a, b) => b.v[ix(year)] - a.v[ix(year)]);
const gsum = (g, i) => D.cats.reduce((s, c) => s + (c.group === g ? c.v[i] : 0), 0);
function apportion(vals, n) { const t = vals.reduce((a, b) => a + b, 0), raw = vals.map(v => v / t * n), out = raw.map(Math.floor); let left = n - out.reduce((a, b) => a + b, 0); raw.map((r, i) => [r - out[i], i]).sort((a, b) => b[0] - a[0]).slice(0, left).forEach(([, i]) => out[i]++); return out; }
const PEN = document.createElement("canvas").getContext("2d");
// One hundred cells of 1% each. Cells of the same cost join into one block. Every other row runs right to left, so a block is never split.
function blocks(own, W) {
  const s = W / 10, at = (r, c) => r < 0 || c < 0 || r > 9 || c > 9 ? null : own[r * 10 + (r % 2 ? 9 - c : c)], gap = 1.5; let g = "";
  for (const k of new Set(own)) {
    const has = (r, c) => at(r, c) === k; let d = "", inner = "", best = null;
    for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) if (has(r, c)) {
      const x0 = c * s + (has(r, c - 1) ? 0 : gap), x1 = (c + 1) * s - (has(r, c + 1) ? 0 : gap), y0 = r * s + (has(r - 1, c) ? 0 : gap), y1 = (r + 1) * s - (has(r + 1, c) ? 0 : gap);
      d += `M${x0} ${y0}H${x1}V${y1}H${x0}Z`;
      if (has(r, c + 1)) inner += `M${x1} ${y0}V${y1}`; if (has(r + 1, c)) inner += `M${x0} ${y1}H${x1}`;
      for (let h = 1; h <= 10 - r; h++) for (let w = 1; w <= 10 - c; w++) { // the title goes in the roomiest rectangle inside the block
        let full = true; for (let a = 0; a < h && full; a++) for (let b = 0; b < w; b++) if (!has(r + a, c + b)) { full = false; break; }
        if (!full) break;
        for (const f of [14, 13, 12]) { const t = fitTitle(k.label, w * s - 12, h * s - 6, f); if (!t) continue;
          if (!best || f > best.f || (f === best.f && w * h > best.a)) best = { f, t, a: w * h, x: (c + w / 2) * s, y: (r + h / 2) * s }; break; }
      }
    }
    g += `<g data-c="${k.id}" class="${cat === k.id ? "on" : ""}"><path d="${d}" fill="${C[k.group]}"/><path d="${inner}" class="cell"/>${best ? `<text text-anchor="middle" font-size="${best.f}" fill="${k.group === "req" ? "#fff" : "#0b1118"}">${best.t.map((l, q) => `<tspan x="${best.x}" y="${best.y + (q - (best.t.length - 1) / 2) * best.f * 1.15 + best.f * .35}">${esc(l)}</tspan>`).join("")}</text>` : ""}</g>`;
  }
  return `<svg viewBox="0 0 ${W} ${W}" width="100%" aria-hidden="true">${g}</svg>`;
}
function fitTitle(label, w, h, f) {
  PEN.font = `600 ${f}px "Instrument Sans", Arial, sans-serif`; const out = []; let l = "";
  for (const q of label.split(" ")) { const t = l ? l + " " + q : q; if (PEN.measureText(t).width <= w) l = t; else { if (!l || PEN.measureText(q).width > w) return null; out.push(l); l = q; } }
  out.push(l); return out.length * f * 1.15 <= h ? out : null;
}
function drawControl() {
  const i = ix(year), G = Object.keys(D.groups), tot = G.map(g => gsum(g, i)), T = tot.reduce((a, b) => a + b, 0), n = apportion(tot, 100);
  $("control-say").textContent = `In the ${word(year)} budget for fiscal year ${year}, ${n[0]}% pays for costs set by law or contract. Another ${n[1]}% pays for services and staff the City must largely keep, although it can influence the cost. The remaining ${n[2]}% is more flexible.`;
  $("waf-t").textContent = `Share of the fiscal year ${year} budget`;
  const own = []; G.forEach((g, k) => { const cs = catsOf(g); apportion(cs.map(c => Math.max(0, c.v[i])), n[k]).forEach((m, x) => { for (let a = 0; a < m; a++) own.push(cs[x]); }); });
  $("waffle").innerHTML = blocks(own, $("waffle").clientWidth || 300); $("waffle").classList.toggle("dim", !!cat); $("waffle").setAttribute("aria-label", G.map((g, k) => `${D.groups[g].label}: ${n[k]} of 100 squares`).join("; "));
  $("waffle").onclick = e => { const q = e.target.closest("[data-c]"); if (q) pickCat(q.dataset.c); };
  $("waffle").onpointermove = e => { const q = e.target.closest("[data-c]"), c = q && D.cats.find(c => c.id === q.dataset.c); c ? showTip(`<b>${esc(c.label)}</b><br>${long(c.v[i])}<br>${nf(c.v[i] / T * 100, 1)}% of the budget`, e.clientX, e.clientY) : hideTip(); }; $("waffle").onpointerleave = hideTip;
  const max = Math.max(...D.cats.map(c => c.v[i]));
  $("groups").innerHTML = G.map((g, k) => `<section class="grp" style="--c:${C[g]}"><header><h3>${D.groups[g].label}</h3><b>${long(tot[k])}</b></header><p>${esc(D.groups[g].def)}</p>${catsOf(g).filter(c => c.v[i]).map(c => `<button class="row t" data-c="${c.id}" aria-expanded="${cat === c.id}"><span>${esc(c.label)}</span><span class="amt">${short(c.v[i])}</span><span class="go" aria-hidden="true">${cat === c.id ? "\u2212" : "+"}</span><span class="track"><i style="width:${Math.max(0, c.v[i] / max * 100)}%"></i></span></button>${cat === c.id ? catDetail(c) : ""}`).join("")}</section>`).join("");
  $("groups").querySelectorAll(".row").forEach(b => b.onclick = () => pickCat(b.dataset.c));
  if (cat && $("c-cat")) { const c = D.cats.find(c => c.id === cat); yearChart($("c-cat"), c.v, C[c.group], `${c.label} by fiscal year`); $("groups").querySelectorAll("[data-ag]").forEach(b => b.onclick = () => openAgency(b.dataset.ag)); }
  const sm = innerWidth < 760;
  chart($("c-share"), { h: 210, noY: true, max: 1, ticks: [0, 1], dim: true, sel: i, lw: 34, bw: 24, aria: "Share of each budget by cost group. Press Enter to select a year.", x: D.years.map(y => ({ t: "\u2019" + String(y).slice(2) })),
    series: G.slice().reverse().map(g => ({ c: C[g], v: D.years.map((_, x) => gsum(g, x) / G.reduce((s, q) => s + gsum(q, x), 0)) })),
    tip: x => `<b>Fiscal year ${D.years[x]}</b><table>${G.map(g => `<tr><td>${D.groups[g].label}</td><td>${nf(gsum(g, x) / G.reduce((s, q) => s + gsum(q, x), 0) * 100, 0)}%</td></tr>`).join("")}</table>`, click: x => setYear(D.years[x]) });
  $("tb-control").innerHTML = table(["Cost", "Group", ...D.years.map(FY)], D.cats.map(c => [c.label, D.groups[c.group].label, ...c.v.map(short)]));
}
function catDetail(c) {
  const i = ix(year), ags = D.agencies.map(a => [a, (a.cats[c.id] || [])[i] || 0]).filter(a => a[1]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return `<div class="open"><dl><dt>Covers</dt><dd>${esc(c.what)}</dd><dt>Why here</dt><dd>${esc(c.why)}</dd><dt>Sources</dt><dd>${c.src.map(link).join("; ")}</dd></dl><div><p class="ft">Budget by fiscal year</p><div class="fig" id="c-cat"></div></div><div><p class="ft">Where it is budgeted in ${year}</p><div class="lines">${ags.map(([a, v]) => `<div class="line two"><span><button data-ag="${a.code}" style="background:none;border:0;padding:4px 0;text-align:left;text-decoration:underline;text-underline-offset:3px">${esc(a.name)}</button></span><span>${long(v)}</span></div>`).join("")}</div></div></div>`;
}
function pickCat(id) { cat = cat === id ? null : id; drawControl(); const b = $("groups").querySelector(`[data-c="${id}"]`); if (b) b.focus({ preventScroll: true }); }
function yearChart(el, v, c, aria, extra) {
  const neg = v.map(x => Math.max(0, x || 0));
  chart(el, { h: 170, top: 24, lw: 40, bw: 26, sel: ix(year), dim: true, fmt: t => t ? short(t).replace(".0", "") : "0", aria, x: D.years.map((y, i) => ({ t: innerWidth < 760 ? "\u2019" + String(y).slice(2) : y, label: i === ix(year) ? short(v[i]) : "" })), series: [{ v: neg, c }], tip: i => `<b>Fiscal year ${D.years[i]}</b><br>${long(v[i])}${extra ? extra(i) : ""}`, click: i => setYear(D.years[i]) });
}

/* ---------- operating: agencies ---------- */
function drawAgency() { view.code ? agencyView() : agencyList(); }
function agencyList() {
  const i = ix(year), j = ix(cmp), box = $("agency");
  if (!$("aq")) {
    box.innerHTML = `<h2>Budgets by agency</h2><p class="say" id="ag-say"></p><div class="bar"><div><label for="aq">Find an agency</label><input type="search" id="aq" placeholder="Parks, Police, Libraries" value="${esc(q)}"></div><div><label for="as">Order by</label><select id="as"><option value="size">Largest budget</option><option value="up">Largest dollar increase</option><option value="down">Largest dollar decrease</option></select></div></div><div id="alist"></div>`;
    $("as").value = sort; $("aq").oninput = e => { q = e.target.value; agencyList(); }; $("as").onchange = e => { sort = e.target.value; agencyList(); };
  }
  $("ag-say").textContent = `The bars show the ${word(year)} budget for fiscal year ${year}. The dark mark on each bar shows fiscal year ${cmp}. Select an agency to see its units of appropriation, which are the lines the City Council votes on.`;
  const d = a => a.budget[i] - a.budget[j];
  let L = D.agencies.filter(a => (a.budget[i] || a.budget[j]) && a.name.toLowerCase().includes(q.trim().toLowerCase()));
  L.sort({ size: (a, b) => b.budget[i] - a.budget[i], up: (a, b) => d(b) - d(a), down: (a, b) => d(a) - d(b) }[sort]);
  const n = L.length, max = Math.max(...L.map(a => Math.max(a.budget[i], a.budget[j])), 1); if (!showAll && !q) L = L.slice(0, 12);
  $("alist").innerHTML = (L.map(a => row(a.name, a.budget[i], a.budget[j], max, "", `data-ag="${a.code}"`)).join("") || `<p>No agency matches that search.</p>`) + (!q && n > 12 ? `<p style="margin-top:16px"><button class="btn" id="amore">${showAll ? "Show the 12 at the top" : `Show all ${n} agencies`}</button></p>` : "");
  $("alist").querySelectorAll("[data-ag]").forEach(b => b.onclick = () => openAgency(b.dataset.ag)); if ($("amore")) $("amore").onclick = () => { showAll = !showAll; agencyList(); };
}
const row = (name, a, b, max, sub, attr, sign = "\u203a", c) => `<button class="row t" ${attr}><span>${esc(name)}${sub ? ` <small>${esc(sub)}</small>` : ""}</span><span class="amt">${short(a)}</span><span class="go" aria-hidden="true">${sign}</span><span class="track"><i style="width:${Math.max(0, a / max * 100)}%${c ? `;--c:${c}` : ""}"></i>${b > 0 ? `<u style="left:min(${b / max * 100}%, 100% - 2px)"></u>` : ""}</span></button>`;
function openAgency(code) { location.hash = `#/operating/${code}`; }
async function agencyView() {
  const a = D.agencies.find(a => a.code === view.code), box = $("agency"), i = ix(year), j = ix(cmp); if (!a) { view.code = null; return agencyList(); }
  let d; try { d = Object.keys(a.cats).length ? await load(`agency/${a.code}.json`) : { units: {} }; } catch { box.innerHTML = `<p class="err">The detail for this agency did not load. Check the connection and try again.</p>`; return; }
  if (view.code !== a.code) return;
  const ay = Object.keys(a.actual).map(Number).filter(y => a.actual[y]), la = ay[ay.length - 1], tot = a.budget[i], F = { c: "City taxes and other City funds", s: "State aid", f: "Federal aid", o: "Other grants and capital funds", i: "Payments from other City agencies" };
  const mix = [...Object.keys(D.groups), "intra"].map(g => [g, Object.entries(a.cats).reduce((s, [c, v]) => s + ((c === "intra" ? "intra" : D.cats.find(x => x.id === c).group) === g ? v[i] : 0), 0)]).filter(m => m[1] > 0), ms = mix.reduce((s, m) => s + m[1], 0);
  const units = Object.entries(d.units).map(([u, o]) => ({ u, name: o.name, lines: o.lines, v: D.years.map((_, x) => o.lines.reduce((s, l) => s + l[3][x], 0)) })).filter(u => u.v[i] || u.v[j]).sort((x, y) => y.v[i] - x.v[i]), max = Math.max(...units.map(u => Math.max(u.v[i], u.v[j])), 1);
  box.innerHTML = `<div class="crumb"><button id="back">All agencies</button><span aria-hidden="true">/</span><span>${esc(a.name)}</span></div><h2 tabindex="-1" id="ah">${esc(a.name)}</h2>
  <div class="facts"><div><b>${long(tot)}</b><span>${word(year)} budget, fiscal year ${year}</span></div><div><b>${long(a.budget[j])}</b><span>${word(cmp)} budget, fiscal year ${cmp}</span></div>${la ? `<div><b>${long(a.actual[la])}</b><span>actual spending, fiscal year ${la}</span></div>` : ""}</div>
  <p class="ft">Actual spending and adopted budgets</p><div class="legend"><span>${swatch("var(--req)", 1)}Actual spending</span><span>${swatch("var(--flex)", 1)}Adopted budget</span></div><div class="fig" id="c-ag"></div>
  ${ms ? `<div class="sub"><h3>What the City can change here</h3><div class="stack" role="img" aria-label="${mix.map(m => `${m[0] === "intra" ? "Payments to other City agencies" : D.groups[m[0]].label} ${Math.round(m[1] / ms * 100)} percent`).join(", ")}">${mix.map(m => `<i style="background:${C[m[0]]};flex:${m[1]}"></i>`).join("")}</div><div class="legend">${mix.map(m => `<span>${swatch(C[m[0]])}${m[0] === "intra" ? "Payments to other City agencies" : D.groups[m[0]].label} ${Math.round(m[1] / ms * 100)}%</span>`).join("")}</div></div>` : ""}
  ${a.fund && tot ? `<div class="sub"><h3>Who pays</h3><div class="lines">${Object.entries(F).map(([k, t]) => [t, a.fund[k][i], a.fund[k][j]]).filter(r => r[1]).sort((x, y) => y[1] - x[1]).map(r => `<div class="line"><span>${t_(r[0])}</span><span>${long(r[1])}</span><span>${Math.round(r[1] / tot * 100)}% of budget</span></div>`).join("")}</div></div>` : ""}
  <div class="sub"><h3>Units of appropriation</h3><p class="say">Select a unit to see what the money buys. Amounts are for fiscal year ${year}. The dark mark on each bar shows fiscal year ${cmp}.</p><div id="units">${units.map(u => row(u.name, u.v[i], u.v[j], max, a.code === "499" ? "" : u.u, `data-u="${u.u}" aria-expanded="${view.unit === u.u}"`, view.unit === u.u ? "\u2212" : "+") + (view.unit === u.u ? unitDetail(u, i) : "")).join("") || "<p>This agency has no budget in either year.</p>"}</div></div>
  <p class="src">Sources: OMB, <a href="https://data.cityofnewyork.us/d/mwzb-yiwb" target="_blank" rel="noopener">Expense Budget</a>, <a href="https://data.cityofnewyork.us/d/39g5-gbp3" target="_blank" rel="noopener">funding sources</a>, <a href="https://data.cityofnewyork.us/d/7yay-m4ae" target="_blank" rel="noopener">expense actuals</a> and <a href="https://data.cityofnewyork.us/d/x5tk-fa54" target="_blank" rel="noopener">executive budget plan</a>. Agency amounts include payments from other City agencies.</p>`;
  $("back").onclick = () => { location.hash = "#/operating"; };
  const ys = []; for (let y = 2002; y <= YR; y++) ys.push(y); const sm = innerWidth < 760;
  chart($("c-ag"), { type: "line", h: 240, lw: sm ? 34 : 44, right: 10, fmt: t => t ? short(t).replace(".0", "") : "0", aria: `${a.name}: actual spending and adopted budgets by fiscal year`, x: ys.map(y => ({ t: sm ? "\u2019" + String(y).slice(2) : y })), series: [{ c: "var(--req)", v: ys.map(y => a.actual[y] ?? null), end: 1 }, { c: "var(--flex)", v: ys.map(y => ix(y) < 0 ? null : a.budget[ix(y)] || null), end: 1 }].filter(s => s.v.some(v => v != null)), tip: k => `<b>Fiscal year ${ys[k]}</b><table>${a.actual[ys[k]] != null ? `<tr><td>Actual</td><td>${short(a.actual[ys[k]])}</td></tr>` : ""}${ix(ys[k]) >= 0 ? `<tr><td>Budget</td><td>${short(a.budget[ix(ys[k])])}</td></tr>` : ""}</table>` });
  $("units").querySelectorAll("[data-u]").forEach(b => b.onclick = () => { const u = b.dataset.u; view.unit = view.unit === u ? null : u; history.replaceState(null, "", `#/operating/${a.code}${view.unit ? "/" + u : ""}`); agencyView().then(() => { const n = $("units").querySelector(`[data-u="${u}"]`); n && n.focus({ preventScroll: true }); }); });
  const uo = units.find(u => u.u === view.unit); if (uo && $("c-unit")) yearChart($("c-unit"), uo.v, "var(--req)", `${uo.name} by fiscal year`);
}
const t_ = esc;
function unitDetail(u, i) {
  const L = u.lines.filter(l => l[3][i]).sort((a, b) => Math.abs(b[3][i]) - Math.abs(a[3][i])), top = L.slice(0, 15), rest = L.slice(15);
  const ln = l => { const c = D.cats.find(c => c.id === l[2]), g = c ? c.group : "intra"; return `<div class="line two"><span>${swatch(C[g])}${esc(l[1])}<small>${c ? esc(c.label) : "Payment to another City agency"}</small></span><span>${long(l[3][i])}</span></div>`; };
  return `<div class="open"><div><p class="ft">Budget by fiscal year</p><div class="fig" id="c-unit"></div></div><div><p class="ft">What it buys in ${year}</p><div class="legend">${Object.keys(D.groups).map(g => `<span>${swatch(C[g])}${D.groups[g].label}</span>`).join("")}</div><div class="lines">${top.map(ln).join("")}</div>${rest.length ? `<details class="more"><summary>Show ${rest.length} smaller lines</summary><div class="lines">${rest.map(ln).join("")}</div></details>` : ""}</div></div>`;
}
function setYear(y) { year = +y; cmp = year === D.years[0] ? YR : D.years[0]; $("yr").value = year; drawControl(); drawAgency(); }

/* ---------- capital ---------- */
const M = m => long(m * 1000), MS = m => short(m * 1000);
function capSeries(k) { const T = D.capital.total; if (k === "all") return { plan: T.plan, committed: T.committed, spent: Object.fromEntries([...Object.entries(T.spent_ibo).filter(([y]) => y <= 2010), ...Object.entries(T.spent)]) }; return D.capital.cats.find(c => c.name === k); }
function drawCap() {
  const s = capSeries(capcat), all = capcat === "all", T = D.capital.targets, ys = [], end = Math.max(...Object.keys(s.plan)), sm = innerWidth < 760, b = base(); for (let y = 2002; y <= end; y++) ys.push(y);
  const lc = Math.max(...Object.keys(D.capital.total.committed)), P = D.capital.total.plan, K = D.capital.total.committed;
  $("cap-say").textContent = `The City plans more capital work each year than it puts under contract. In fiscal year ${lc}, agencies were authorized to commit ${M(P[lc])} and committed ${M(K[lc])} in the dollars of that year, or ${Math.round(K[lc] / P[lc] * 100)} percent. The three measures describe different projects at different stages, so they do not add up to one another.`;
  $("cap-legend").innerHTML = `<span>${swatch("var(--part)", 1)}Planned</span><span>${swatch("var(--req)", 1)}Committed</span><span>${swatch("var(--flex)", 1)}Paid</span>${all ? `<span><i class="sw" style="background:#fff;border-radius:50%"></i>City's own target for committed</span>` : ""}<span><i class="sw ln dot"></i>Actual dollars</span>`;
  $("cap-ft").textContent = `Inflation adjusted to $${b}, with actual dollars`;
  $("cap-note").textContent = `Solid lines are adjusted for inflation to fiscal year ${b} dollars, so years can be compared. Dotted lines of the same color show the actual dollars planned, committed or paid at the time.${s.plan[b] ? ` The Planned lines meet in ${b}, the year used for the adjustment.` : ""}${all ? ` The white circles show the amount the City expected to commit each year, in ${b} dollars.` : ""}`;
  const C = [["Planned", "plan", "var(--part)"], ["Committed", "committed", "var(--req)"], ["Paid", "spent", "var(--flex)"]].map(([n, k, c]) => ({ n, c, k, raw: ys.map(y => s[k][y] ?? null) })); if (all) C.push({ n: "Target", target: 1, raw: ys.map(y => T[y] ? T[y].target : null) });
  const real = x => x.raw.map((v, i) => v == null ? null : adj(v, ys[i]));
  const S = [...C.filter(x => x.target).map(x => ({ c: "#fff", dots: 1, v: real(x) })), ...C.filter(x => !x.target).map(x => ({ c: x.c, v: x.raw, dash: ".1 5.5", round: 1 })), ...C.filter(x => !x.target).map(x => ({ c: x.c, v: real(x), end: 1 }))];
  chart($("c-cap"), { type: "line", h: 380, right: 10, lw: sm ? 34 : 44, fmt: t => t ? MS(t).replace(".0", "") : "0", aria: `Capital plan, commitments and payments by fiscal year${all ? "" : " for " + capcat}, in ${b} dollars and in actual dollars. Use the left and right arrow keys to read each year.`, x: ys.map(y => ({ t: sm ? "\u2019" + String(y).slice(2) : y })), series: S,
    tip: i => `<b>Fiscal year ${ys[i]}</b><table><tr><td></td><td>${b} dollars</td><td>Actual</td></tr>${C.filter(x => x.raw[i] != null).map(x => `<tr><td>${x.n}</td><td>${MS(adj(x.raw[i], ys[i]))}</td><td>${MS(x.raw[i])}</td></tr>`).join("")}</table>`, click: i => { capyear = ys[i]; drawCapCats(); $("s-capcat").scrollIntoView(); } });
  $("cap-src").innerHTML = `Sources: OMB, <a href="https://data.cityofnewyork.us/d/2cmn-uidm" target="_blank" rel="noopener">Capital Commitment Plan</a> and <a href="https://data.cityofnewyork.us/d/8u85-k342" target="_blank" rel="noopener">capital commitment actuals</a>; <a href="https://data.cityofnewyork.us/d/hukm-snmq" target="_blank" rel="noopener">Independent Budget Office</a> payments through 2010; <a href="https://www.checkbooknyc.com/" target="_blank" rel="noopener">Checkbook NYC</a> contract payments from 2011. ${all ? `Printed plans and targets: ${Object.entries(T).map(([y, t]) => `<a href="${t.source[1]}" target="_blank" rel="noopener">${y}</a>`).join(", ")}.` : ""} The source for payments changes between 2010 and 2011. Prices: <a href="https://data.bls.gov/timeseries/CUURS12ASA0" target="_blank" rel="noopener">U.S. Bureau of Labor Statistics</a>, New York area consumer prices.`;
  $("tb-cap").innerHTML = table(["Fiscal year", ...C.flatMap(x => [`${x.n}, ${b} dollars`, `${x.n}, actual`])], ys.map((y, i) => [y, ...C.flatMap(x => x.raw[i] == null ? ["", ""] : [M(adj(x.raw[i], y)), M(x.raw[i])])]).reverse());
}
async function drawCapCats() {
  const ys = [...new Set([...Object.keys(D.capital.total.plan), ...Object.keys(D.capital.total.committed)])].map(Number).sort((a, b) => b - a), y = capyear, box = $("capcats"), v = (c, k) => c[k][y] || 0;
  const L = D.capital.cats.slice().sort((a, b) => (v(b, "committed") || v(b, "plan")) - (v(a, "committed") || v(a, "plan"))), max = Math.max(...L.flatMap(c => ["plan", "committed", "spent"].map(k => v(c, k))), 1), has = k => D.capital.cats.some(c => c[k][y] != null);
  let lines = {}; if (capopen) try { lines = await load("capital-lines.json"); } catch { lines = null; }
  const miss = [["plan", "plans"], ["committed", "commitments"], ["spent", "payments"]].filter(k => !has(k[0])).map(k => k[1]);
  box.innerHTML = `<h2>By type of project</h2><p class="say">Each project type shows the three measures for one year, in the dollars of that year. Select a type to see its largest budget lines in the ${mon(D.capital.plan_dates[D.capital.latest_plan])} plan.${miss.length ? ` Figures by type for ${miss.join(" and ")} are not available for ${y}.` : ""}</p><div class="bar"><div><label for="cy">Fiscal year</label><select id="cy">${ys.map(x => `<option${x === y ? " selected" : ""}>${x}</option>`).join("")}</select></div></div><div>${L.map(c => `<button class="row" data-k="${esc(c.name)}" aria-expanded="${capopen === c.name}" style="grid-template-columns:minmax(0,1fr) 20px"><span>${esc(c.name)}</span><span class="go" aria-hidden="true" style="grid-column:2;grid-row:1">${capopen === c.name ? "\u2212" : "+"}</span>${[["plan", "Planned", "--part"], ["committed", "Committed", "--req"], ["spent", "Paid", "--flex"]].filter(k => has(k[0])).map(k => `<span style="grid-column:1/-1;display:grid;grid-template-columns:84px minmax(0,1fr) 66px;gap:10px;align-items:center"><small>${k[1]}</small><span class="track" style="grid-column:auto;--c:var(${k[2]})"><i style="width:${v(c, k[0]) / max * 100}%"></i></span><small class="num" style="text-align:right;color:var(--ink)">${MS(v(c, k[0]))}</small></span>`).join("")}</button>${capopen === c.name ? capDetail(c, lines) : ""}`).join("")}</div><p class="src">Sources are listed under the chart above. Project types group OMB's budget categories so that the three measures can be compared.</p>`;
  $("cy").onchange = e => { capyear = +e.target.value; drawCapCats(); };
  box.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { const k = b.dataset.k; capopen = capopen === k ? null : k; drawCapCats().then(() => box.querySelector(`[data-k="${CSS.escape(k)}"]`).focus({ preventScroll: true })); });
  const f = $("capfilter"); if (f) f.onclick = () => { capcat = capopen; $("capcat").value = capcat; drawCap(); $("s-cap").scrollIntoView(); };
}
function capDetail(c, lines) {
  if (!lines) return `<div class="open"><p>The budget lines did not load. Check the connection and try again.</p></div>`;
  const y0 = +D.capital.latest_plan, L = (lines[c.name] || []).slice(0, 10), n = (lines[c.name] || []).length;
  return `<div class="open"><p><button class="btn" id="capfilter">Show this type on the chart</button></p><p class="ft">Largest budget lines, fiscal years ${y0} to ${y0 + 4}</p><div class="scroll" tabindex="0">${table(["Budget line", ...[0, 1, 2, 3, 4].map(k => FY(y0 + k)), "Five years"], L.map(l => [l[1], ...l[2].map(short), short(l[2].reduce((a, b) => a + b, 0))])).replace(/<td>/g, '<td style="white-space:normal">')}</div><p class="src">${n > 10 ? `The 10 largest of ${n} lines. ` : ""}Amounts are authorized, not yet committed. Names follow OMB's plan with abbreviations spelled out.</p></div>`;
}

/* ---------- savings ---------- */
function drawSav() {
  const P = D.savings, gap = P.findIndex(p => p.id > "2014"), xs = [...P.slice(0, gap), null, ...P.slice(gap)], sm = innerWidth < 760, v = p => p ? Math.max(0, -p.total[sy]) : 0;
  chart($("c-sav"), { h: 270, top: 26, lw: 1, bw: 22, sel: xs.findIndex(p => p && p.id === plan), dim: true, fmt: t => t ? short(t).replace(".0", "") : "0", aria: "Savings by budget plan. Press Enter to open a plan.", x: xs.map((p, i) => ({ t: p && (!xs[i - 1] || xs[i - 1].id.slice(0, 4) !== p.id.slice(0, 4)) && !(sm && +p.id.slice(0, 4) % 2 || p.id < "2014" && !(i === 0 || i === gap - 1)) ? (sm ? "\u2019" + p.id.slice(2, 4) : p.id.slice(0, 4)) : "", label: p && p.id === plan ? short(v(p)) : "" })),
    series: [{ c: "var(--req)", v: xs.map(v) }], tip: i => { const p = xs[i]; return p ? `<b>${mon(p.id)} plan</b><br>${esc(p.program)}<table><tr><td>FY${p.fy}</td><td>${short(-p.total[0])}</td></tr><tr><td>FY${p.fy + 1}</td><td>${short(-p.total[1])}</td></tr></table>` : "No comparable source found for these years"; }, click: i => { if (xs[i]) { plan = xs[i].id; $("plan").value = plan; drawSav(); drawPlan(); } } });
}
const signed = v => v <= 0 ? short(-v) : `${short(v)} added cost`;
let sq = "", sall = false;
async function drawPlan() {
  const p = D.savings.find(p => p.id === plan), k = sy, box = $("plandetail"), rows = p.rows.filter(r => r[1 + k]).sort((a, b) => a[1 + k] - b[1 + k]), max = Math.max(...rows.map(r => Math.abs(r[1 + k])), 1);
  let items = null; if (p.detail) try { items = await load(`savings/${p.id}.json`); } catch { items = undefined; } if (plan !== p.id) return;
  const big = rows.slice(0, 10), rest = rows.slice(10), r = r => `<div class="row" style="cursor:default;grid-template-columns:minmax(0,1fr) auto"><span>${esc(r[0])}</span><span class="amt" style="grid-column:2">${signed(r[1 + k])}</span><span class="track"><i style="width:${Math.max(0, -r[1 + k]) / max * 100}%"></i></span></div>`;
  box.innerHTML = `<div class="sub"><h3>${mon(p.id)}: ${esc(p.program)}</h3><div class="facts"><div><b>${long(-p.total[0])}</b><span>savings in fiscal year ${p.fy}</span></div><div><b>${p.total[1] <= 0 ? long(-p.total[1]) : long(p.total[1])}</b><span>${p.total[1] <= 0 ? "savings" : "added cost"} in fiscal year ${p.fy + 1}</span></div></div>
  ${p.types.length ? `<h4>Type of action, fiscal year ${p.fy + k}</h4><div class="lines">${p.types.filter(t => t[1 + k]).sort((a, b) => a[1 + k] - b[1 + k]).map(t => `<div class="line"><span>${esc(t[0])}<small>${({ "Expense re-estimate": "The City lowered its estimate of a cost.", "Revenue re-estimate": "The City raised its estimate of revenue or outside funding.", "Efficiency": "The City expects to do the same work for less.", "Service reduction": "The City reduced or ended a service.", "Debt service": "The City lowered its estimate of borrowing costs." })[t[0]] || ""}</small></span><span>${signed(t[1 + k])}</span><span></span></div>`).join("")}</div>` : ""}
  <h4 style="margin-top:24px">Agencies, fiscal year ${p.fy + k}</h4>${big.map(r).join("")}${rest.length ? `<details class="more"><summary>Show ${rest.length} more</summary>${rest.map(r).join("")}</details>` : ""}
  ${p.detail ? `<div style="margin-top:24px"><h4>Actions in this plan</h4><div class="bar"><div><label for="sq">Search actions</label><input type="search" id="sq" value="${esc(sq)}" placeholder="overtime, vacancy, shelter"></div></div><div id="acts"></div></div>` : `<p class="src">Source: ${link(p.source)}. The report lists each action. This tool shows agency totals, which combine expense savings and added revenue.</p>`}</div>`;
  if (!p.detail) return;
  const acts = () => {
    if (!items) { $("acts").innerHTML = `<p>The list of actions did not load. Check the connection and try again.</p>`; return; }
    const w = sq.trim().toLowerCase(), L = items.filter(x => !w || (x[0] + " " + x[1] + " " + x[2]).toLowerCase().includes(w)).sort((a, b) => a[4 + k] - b[4 + k]), S = sall ? L : L.slice(0, 12);
    $("acts").innerHTML = `<p class="src" style="margin:0 0 8px">${L.length} action${L.length === 1 ? "" : "s"}, largest savings first. Descriptions are OMB's.</p><div class="lines">${S.map(x => `<div class="line"><span>${esc(x[1])}<small>${esc(x[0])}${x[3] ? ", " + esc(x[3].toLowerCase()) : ""}</small>${x[2] ? `<small style="max-width:64ch;margin-top:2px">${esc(x[2])}</small>` : ""}</span><span>${signed(x[4 + k])}</span><span></span></div>`).join("")}</div>${L.length > 12 ? `<p style="margin-top:14px"><button class="btn" id="mact">${sall ? "Show fewer" : `Show all ${L.length} actions`}</button></p>` : ""}`;
    if ($("mact")) $("mact").onclick = () => { sall = !sall; acts(); };
  }; acts(); $("sq").oninput = e => { sq = e.target.value; acts(); };
}

/* ---------- side bar ---------- */
const STEPS = [
  ["Preliminary budget", [[1, 16, "Mayor submits the preliminary budget", "The deadline moves to February 1 in the year after a mayoral election.", 236]]],
  ["Hearings and recommendations", [[2, 15, "Community boards comment", "", 238], [2, 25, "Borough boards submit priorities", "", 241], [3, 10, "Borough presidents recommend changes", "", 245], [3, 15, "Independent Budget Office reports", "", 246], [3, 25, "City Council holds hearings by this date", "", 247], [4, 1, "City Council publishes its recommendations", "", 247]]],
  ["Executive budget", [[4, 26, "Mayor issues the ten-year capital strategy", "Odd-numbered years only.", 248], [5, 1, "Mayor submits the executive budget", "", 249], [5, 13, "Borough presidents respond", "", 251], [5, 20, "Independent Budget Office reports", "", 252], [5, 31, "City Council ends hearings by this date", "Hearings begin on May 10.", 253]]],
  ["Adoption", [[6, 5, "Prior-year budget is extended if none is adopted by this date", "The Mayor may veto Council changes within five days of the Council's vote. The Council may override.", 254], [6, 30, "Fiscal year ends", "The adopted budget takes effect on July 1.", 226]]]];
function drawSide() {
  const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), y = now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear(), D_ = (m, d) => (m === 1 && (y - 2026) % 4 === 0) ? new Date(y, 1, 1) : new Date(y, m - 1, d), f = d => d.toLocaleDateString("en-US", { month: "long", day: "numeric" });
  const ok = s => !(s[4] === 248 && y % 2 === 0), all = STEPS.flatMap(p => p[1]).filter(ok), next = all.find(s => D_(s[0], s[1]) >= today);
  $("now").innerHTML = `<b>Next Charter deadline</b><br>${f(D_(next[0], next[1]))}, ${y}: ${next[2]}, for fiscal year ${next[4] === 226 ? y : y + 1}.`;
  $("steps").innerHTML = STEPS.map(p => `<details${p[1].includes(next) ? " open" : ""}><summary>${p[0]}</summary><ol>${p[1].filter(ok).map(s => `<li class="${s === next ? "next" : ""}"><b>${f(D_(s[0], s[1]))}</b>${s[2]}.${s[3] ? " " + s[3] : ""} <span style="color:var(--muted)">Section ${s[4]}</span></li>`).join("")}</ol></details>`).join("");
  const narrow = matchMedia("(max-width:1040px)"); $("sidebox").open = !narrow.matches;
  narrow.addEventListener("change", e => { $("sidebox").open = !e.matches; });
}

/* ---------- start ---------- */
const TABS = ["operating", "capital", "history"]; let tab = "operating"; const drawn = {};
function showTab(t) {
  tab = t; for (const x of TABS) { const on = x === t; $("p-" + x).hidden = !on; $("t-" + x).setAttribute("aria-selected", on); $("t-" + x).tabIndex = on ? 0 : -1; }
  hideTip(); if (!drawn[t]) { drawn[t] = 1; draw(); }
}
function draw() { if (tab === "operating") { drawTotal(); drawRevenue(); drawControl(); drawAgency(); } else if (tab === "capital") { drawCap(); drawCapCats(); } else { drawSav(); drawPlan(); } }
function route(first) {
  const [t, a, b] = location.hash.replace(/^#\/?/, "").split("/"), T = TABS.includes(t) ? t : "operating";
  const changed = view.code !== (T === "operating" && a || null); if (T === "operating") view = { code: a || null, unit: b || null };
  const was = drawn[T], moved = tab !== T; showTab(T);
  if (moved && !first) { const y = document.querySelector(".layout").getBoundingClientRect().top + scrollY - 50; if (scrollY > y) scrollTo({ top: y, behavior: "instant" }); }
  if (T === "operating" && changed) { if (was) Promise.resolve(drawAgency()).then(() => { $("s-agency").scrollIntoView(); const h = $("ah"); if (h) h.focus({ preventScroll: true }); }); else if (a) setTimeout(() => $("s-agency").scrollIntoView(), 300); }
}
async function start() {
  try { D = await load("core.json"); } catch { $("lede").insertAdjacentHTML("afterend", `<p class="err">The budget figures did not load. Check the connection and reload the page.</p>`); return; }
  YR = D.years[D.years.length - 1]; LAST = Math.max(...Object.keys(D.actual)); year = YR; cmp = D.years[0]; plan = D.savings[D.savings.length - 1].id;
  capyear = Math.max(...Object.keys(D.capital.total.committed));
  const b = base(), R = y => D.actual[y] * price(b) / price(y);
  const CC = D.capital.total.committed[capyear];
  /* Top line: every figure and year below is worked out from the data, so it changes when new data are published. */
  const cs = D.capital.total.committed, F = 2002, words = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"], rnd = Math.round;
  const yearly = (f, z) => ((f(z) / f(F)) ** (1 / (z - F)) - 1) * 100, C = y => cs[y] * price(b) / price(y), V = y => D.revenue[y] * price(b) / price(y);
  const steps = (f, z) => { const g = []; for (let y = F + 1; y <= z; y++) g.push([y, (f(y) / f(y - 1) - 1) * 100]); return g; };
  const rate = yearly(R, LAST), crate = yearly(C, capyear), fell = steps(R, LAST).filter(x => x[1] < 0).map(x => x[0]), cg = steps(C, capyear).sort((m, n) => m[1] - n[1]), lo = cg[0], hi = cg[cg.length - 1];
  const list = a => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`;
  $("lede").innerHTML = `The City spent <b>${long(D.actual[LAST])}</b> on operations in fiscal year ${LAST}. After inflation, spending has grown by an average of <b>${rnd(rate)} percent a year</b> since ${F}. It fell in ${words[fell.length] || fell.length} years: ${list(fell)}.${Math.abs(yearly(V, LAST) - rate) < .25 ? " Revenue has followed nearly the same path, because the City must balance its budget." : ""}`;
  $("lede2").innerHTML = `A separate capital budget pays for buildings, bridges, water mains and other lasting assets. The City committed <b>${M(CC)}</b> to those projects in fiscal year ${capyear}. After inflation, commitments have ${rnd(crate) === rnd(rate) ? "also " : ""}grown by an average of about <b>${rnd(crate)} percent a year</b> since ${F}, but they vary widely. They rose ${rnd(hi[1])} percent in ${hi[0]} and fell ${rnd(-lo[1])} percent in ${lo[0]}.`;
  $("pace").innerHTML = `<p class="pace-n" aria-hidden="true"><span>~</span><svg viewBox="0 0 40 60"><path d="M20 58V6M4 23 20 5l16 18" fill="none" stroke="currentColor" stroke-width="7"/></svg><strong>${rnd(rate)}%</strong><em>/FY</em></p><p><span class="sr">Up about ${rnd(rate)} percent per fiscal year. </span>Average growth in operating spending after inflation, fiscal years ${F} to ${LAST}</p>`;
  const cb = D.capital.budget, cy = Math.max(...Object.keys(cb).filter(y => D.capital.plan_dates[y])), ct = D.capital.targets[cy], cn = mon(D.capital.plan_dates[cy]);
  $("cap-latest").textContent = `For fiscal year ${cy}, the adopted capital budget was ${M(cb[cy])}, and the ${cn} plan authorized ${M(D.capital.total.plan[cy])} in contracts.${ct ? ` The City's target was to sign ${M(ct.target)} of them.` : ""}`;
  $("cap-latest-src").textContent = `${cn} plan`; if (ct) $("cap-latest-src").href = ct.source[1];
  $("realname").textContent = `Inflation adjusted to $${b}`;
  const opt = D.years.map(y => `<option value="${y}">${y}</option>`).reverse().join(""); $("yr").innerHTML = opt; $("yr").value = year;
  $("yr").onchange = e => setYear(e.target.value);
  const seg = (id, fn) => $(id).querySelectorAll("button").forEach(x => x.onclick = () => { $(id).querySelectorAll("button").forEach(z => z.setAttribute("aria-pressed", z === x)); fn(x.dataset.v); });
  seg("sy", v => { sy = +v; drawSav(); drawPlan(); });
  $("capcat").innerHTML = `<option value="all">All projects</option>` + D.capital.cats.map(c => `<option>${esc(c.name)}</option>`).join(""); $("capcat").onchange = e => { capcat = e.target.value; drawCap(); };
  $("plan").innerHTML = D.savings.slice().reverse().map(p => `<option value="${p.id}">${mon(p.id)}</option>`).join(""); $("plan").onchange = e => { plan = e.target.value; drawSav(); drawPlan(); };
  $("tl").innerHTML = events().map(e => `<li>${evHTML(e)}</li>`).join("");
  TABS.forEach((t, k) => { $("t-" + t).onclick = () => { location.hash = "#/" + t; }; $("t-" + t).onkeydown = e => { const m = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (m) { const n = TABS[(k + m + 3) % 3]; $("t-" + n).focus(); location.hash = "#/" + n; } }; });
  const g22 = gsum("req", ix(2022)) / D.cats.reduce((s, c) => s + c.v[ix(2022)], 0);
  $("oscnote").textContent = `The State Comptroller put nondiscretionary costs at 38 percent of spending in fiscal year 2022. The required group here is ${Math.round(g22 * 100)} percent of that year's adopted budget. Actual spending and adopted budgets differ, so the shares are close but do not match.`;
  $("cpinote").innerHTML = `The operating spending and revenue charts are adjusted to fiscal year ${b} dollars. The spending chart also shows the original amounts. The capital chart shows both: solid lines are adjusted to ${b} dollars, and dotted lines are actual dollars. Agencies, cost groups, capital by type of project and savings are in the dollars of each year. Inflation-adjusted amounts use the Consumer Price Index for All Urban Consumers in the New York metropolitan area, from the <a href="https://data.bls.gov/timeseries/CUURS12ASA0" target="_blank" rel="noopener">U.S. Bureau of Labor Statistics</a>. Monthly values are averaged over each fiscal year. This index follows household prices. Costs that governments pay, such as wages, can rise at a different rate.${Object.entries(D.cpi).filter(([, c]) => c.n < 12).map(([y, c]) => ` Fiscal year ${y} uses the ${c.n} months published.`).join("")}`;
  $("auditnote").innerHTML = D.actual_basis[LAST].startsWith("City Comp") ? `The fiscal year ${LAST} total comes from the City Comptroller's <a href="${D.audit_url[LAST]}" target="_blank" rel="noopener">audited annual report</a>, because OMB has not yet published it. Audited totals ran 0.3 to 0.5 percent below OMB's from 2022 to 2025.` : "";
  $("checks").innerHTML = `The figures were last built on ${new Date(D.built + "T12:00").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}. The build compares ${D.checks} totals across sources and stops if any fall outside a set tolerance. The <a href="data/checks.json" target="_blank" rel="noopener">results are public</a>. A scheduled job looks for new City releases.`;
  drawSide(); route(true); addEventListener("hashchange", () => route());
  const nav = $("tabs"), stick = () => { // the bar keeps its full height in the page while it is slim, so nothing below it jumps
    const on = nav.getBoundingClientRect().bottom <= 64; if (on === nav.classList.contains("stuck")) return;
    nav.style.height = on ? nav.offsetHeight + "px" : ""; nav.classList.toggle("stuck", on); };
  addEventListener("scroll", stick, { passive: true }); addEventListener("resize", () => { nav.classList.remove("stuck"); nav.style.height = ""; stick(); }); stick();
  let w = innerWidth, t; addEventListener("resize", () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(t); t = setTimeout(() => { for (const k of TABS) if (k !== tab) delete drawn[k]; draw(); }, 150); }); document.fonts && document.fonts.ready.then(() => draw());
  addEventListener("scroll", hideTip, { passive: true });
}
start();
