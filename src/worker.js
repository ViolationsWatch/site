// Violations Watch Worker. Everything is still served from the static files in this repository, except:
//   /i/VW-YYYY-NNNN/        a real, indexable page for one incident, rendered from data.json or the archive
//   /sitemap-incidents.xml  every published incident, for search engines
//   /subscribe              POST only: the email sign-up form; stores the address in the SIGNUPS D1 database
// and a redirect from www.violationswatch.org to violationswatch.org for the paths that reach this code.
// wrangler.jsonc sends only those paths here first ("run_worker_first"); all other requests go straight to the files.
// The data is read from the deployed static files (env.ASSETS), so the daily data commit updates these pages too.

import {EmailMessage} from 'cloudflare:email';

const SITE = 'https://violationswatch.org';
const ID = /^VW-\d{4}-\d{4}$/;
const TTL = 60 * 1000; // re-read the data files at most once a minute per Worker instance

// the same security headers as _headers (which only applies to static files)
const SECURITY = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; font-src https://fonts.gstatic.com; img-src 'self' data: https://tile.openstreetmap.org; connect-src 'self' https://cloudflareinsights.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests",
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

/* ---------- data ---------- */
const cache = new Map();
async function asset(env, origin, p) {
  const hit = cache.get(p);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  let value = null;
  try { const r = await env.ASSETS.fetch(new Request(origin + p)); if (r.ok) value = await r.json(); } catch (e) { value = null; }
  cache.set(p, {at: Date.now(), value});
  return value;
}
// an incident in the current log, or in the archive file for its year (archive.json if the per-year files are missing)
async function findIncident(env, origin, id) {
  const live = await asset(env, origin, '/data.json');
  const r = live && (live.incidents || []).find((x) => x && x.id === id);
  if (r) return {r, archived: false, updated: live.updated};
  const year = id.slice(3, 7), idx = await asset(env, origin, '/archive-data/index.json'), split = idx && Array.isArray(idx.years);
  const ar = !split ? await asset(env, origin, '/archive.json') : idx.years.some((y) => String(y.year) === year) ? await asset(env, origin, '/archive-data/' + year + '.json') : null;
  const a = ar && (ar.incidents || []).find((x) => x && x.id === id);
  return a ? {r: a, archived: true, updated: ar.updated} : null;
}
async function allIncidents(env, origin) {
  const live = await asset(env, origin, '/data.json'), idx = await asset(env, origin, '/archive-data/index.json');
  let archived = [];
  if (idx && Array.isArray(idx.years)) for (const y of idx.years) { const f = await asset(env, origin, '/archive-data/' + y.year + '.json'); archived = archived.concat((f && f.incidents) || []); }
  else { const f = await asset(env, origin, '/archive.json'); archived = (f && f.incidents) || []; }
  const seen = new Set(), out = [];
  for (const r of [...((live && live.incidents) || []), ...archived]) if (r && ID.test(r.id) && !seen.has(r.id)) { seen.add(r.id); out.push(r); }
  return out;
}

/* ---------- formatting ---------- */
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fd = (s) => { if (!s) return ''; const month = /^\d{4}-\d{2}$/.test(s), d = new Date(month ? s + '-01T00:00:00Z' : s); return isNaN(d) ? String(s) : d.toLocaleDateString('en-GB', {...(month ? {} : {day: 'numeric'}), month: 'long', year: 'numeric', timeZone: 'UTC'}); };
const rng = (r) => { r = Array.isArray(r) ? r : []; return r[0] == null && r[1] == null ? '' : r[0] === r[1] || r[1] == null ? String(r[0]) + (r[1] == null && r[0] != null && r[0] > 0 ? '+' : '') : (r[0] ?? '?') + '–' + r[1]; };
const txt = (v) => Array.isArray(v) ? v.join(', ') : (v || '');
const shortLoc = (s) => String(s || '').replace(/^Palestine \((.+)\)$/, 'Palestine: $1');
const GV = {killing_maiming: 'Killing and maiming', recruitment_use: 'Recruitment and use', sexual_violence: 'Rape and other sexual violence', attacks_schools_hospitals: 'Attacks on schools and hospitals', abduction: 'Abduction', denial_access: 'Denial of humanitarian access'};
const STATUS = {
  lead: ['Lead', 'st-lead', 'Unverified lead, not a finding.', 'This entry records what was reported, by whom and when. It has not been checked by an analyst. Read the original reports before relying on it.'],
  confirmed: ['Confirmed', 'st-confirmed', 'Reviewed by an analyst.', 'An analyst has reviewed the reports: they describe a real event within scope, with the details as given. It has not been independently verified.'],
  verified: ['Verified', 'st-verified', 'Independently verified by an analyst.', 'An analyst has checked this independently, for example by geolocating footage or corroborating it with independent sources.'],
};
const statusOf = (r) => STATUS[r.verification === 'verified' ? 'verified' : r.status] || STATUS.lead;

// which account a social media link belongs to, as "platform/account" in lower case, or '' when the link does not name one
// (a YouTube video, an Instagram post or reel, a Facebook share link: the account is on the page, not in the link)
const SOCIAL_NO_ACCOUNT = {
  'x.com': ['i', 'intent', 'search', 'hashtag', 'home', 'explore'],
  'instagram.com': ['p', 'reel', 'reels', 'tv', 'explore'],
  'facebook.com': ['watch', 'share', 'reel', 'photo', 'photo.php', 'video.php', 'permalink.php', 'story.php', 'profile.php', 'events', 'hashtag', 'sharer.php'],
  'threads.net': ['t'],
  'reddit.com': ['comments'],
};
function socialAccount(plat, u) {
  let s = []; try { s = new URL(u).pathname.split('/').filter(Boolean).map((x) => decodeURIComponent(x).toLowerCase()); } catch (e) { return ''; }
  if (plat === 'twitter.com') plat = 'x.com';
  if (plat === 'telegram.me') plat = 't.me';
  let a = '';
  if (plat === 't.me') a = (s[0] === 's' ? s[1] : s[0]) || '';
  else if (plat === 'youtube.com') a = s[0] && s[0][0] === '@' ? s[0] : ['channel', 'c', 'user'].includes(s[0]) && s[1] ? s[0] + '/' + s[1] : '';
  else if (plat === 'youtu.be' || plat === 'fb.watch') a = '';
  else if (plat === 'tiktok.com') a = s[0] && s[0][0] === '@' ? s[0] : '';
  else if (plat === 'instagram.com' && s[0] === 'stories') a = s[1] || '';
  else if (plat === 'facebook.com' && s[0] === 'groups') a = s[1] ? 'groups/' + s[1] : '';
  else if (plat === 'reddit.com') a = ['r', 'u', 'user'].includes(s[0]) && s[1] ? s[0] + '/' + s[1] : '';
  else a = (SOCIAL_NO_ACCOUNT[plat] || []).includes(s[0]) ? '' : (s[0] || '');
  return a ? plat + '/' + a : '';
}
function sourceType(table, u) {
  if (!table || !table.domains) return null;
  let h = ''; try { h = new URL(u).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { return null; }
  const p = h.split('.');
  for (let i = 0; i < p.length - 1; i++) {
    const k = table.domains[p.slice(i).join('.')]; if (!k || !table.types[k]) continue;
  // social media: label by the account when we have assessed it, otherwise say it has not been assessed
  if (k === 'social') {
    const acct = socialAccount(p.slice(i).join('.'), u);
    if (!acct) return {key: 'social', social: true, label: 'Social media · account not identifiable from link', note: table.types.social.note + ' The link does not name the account that posted it, so check who did before relying on it.'};
    const a = table.accounts && table.accounts[acct];
    if (a && table.types[a]) return {key: a, social: true, label: 'Social media · ' + table.types[a].label, note: 'A post on a social platform by an account we class as: ' + table.types[a].label.toLowerCase() + '. ' + table.types[a].note};
    return {key: 'social', social: true, label: 'Social media · account not assessed', note: table.types.social.note};
  }
    return {key: k, ...table.types[k]};
  }
  return {key: 'unclassified', label: 'Unclassified', note: 'Not yet in our list of source types. Check who published it.'};
}

// the Sources fact: how many reports are linked, and how many of them are social media posts
function srcLine(links, typeOf) {
  const n = links.length, soc = links.filter((u) => { const t = typeOf(u); return t && t.social; }).length;
  return n + (n === 1 ? ' report' : ' reports') + ' linked below' + (soc ? ' (' + soc + ' from social media)' : '');
}

// "Where" map on incident pages: Leaflet with OpenStreetMap tiles (sent with the page's origin as referrer, as the OSM tile policy asks), centred on the incident's coordinates.
// The ring shows how precise the location is (town, district or region); country-level locations get no pin.
const MAP_RADIUS = {town: 4000, district: 20000, region: 90000};
function mapSection(r) {
  const lat = Number(r.lat), lon = Number(r.lon);
  if (!isFinite(lat) || !isFinite(lon) || (lat === 0 && lon === 0)) return '';
  const prec = MAP_RADIUS[r.precision] ? r.precision : 'country';
  const place = [r.place, r.subregion, r.location].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ');
  const note = prec === 'country'
    ? 'Only the country is known: the map is centred on ' + (r.location || 'it') + ', not on the incident.'
    : 'Approximate ' + prec + '-level location' + (place ? ' (' + place + ')' : '') + ', from where the reports place the incident. The ring shows the area it could be in; it is not a verified position.';
  const cfg = JSON.stringify({lat, lon, prec, radius: MAP_RADIUS[prec] || 0}).replace(/</g, '\\u003c');
  return `  <section class="where"><h2 class="sub">Where</h2>
  <div id="incmap" class="incmap" role="img" aria-label="${esc('Map: ' + note)}"></div>
  <p class="note">${esc(note)} Map data &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors.</p>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
  <script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
  <script>(function () {
    var c = ${cfg}, el = document.getElementById('incmap');
    if (!window.L || !el) { if (el) el.style.display = 'none'; return; }
    var zoom = {town: 11, district: 9, region: 7, country: 5}[c.prec];
    var m = L.map(el, {scrollWheelZoom: false, attributionControl: false}).setView([c.lat, c.lon], zoom);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 18, referrerPolicy: 'strict-origin-when-cross-origin'}).addTo(m);
    if (c.radius) {
      var ring = L.circle([c.lat, c.lon], {radius: c.radius, color: '#c2412a', weight: 2, fillColor: '#c2412a', fillOpacity: 0.12}).addTo(m);
      L.circleMarker([c.lat, c.lon], {radius: 5, color: '#fff', weight: 2, fillColor: '#c2412a', fillOpacity: 1}).addTo(m);
      m.fitBounds(ring.getBounds(), {padding: [24, 24], maxZoom: zoom});
    }
  })();</script>
  </section>
`;
}

// "Legal frameworks" on incident pages: the same indicative analysis as the interactive log (legal.js + treaty.js),
// worked out in the browser from the lookup tables, so both places always agree.
function legalSection(r) {
  const keep = ['id', 'headline', 'location', 'subregion', 'place', 'types', 'killed', 'injured', 'actor_type', 'perpetrator', 'victims', 'disputed',
    'children', 'grave_violations', 'children_killed', 'children_injured', 'cumulative', 'status', 'priority', 'legal'];
  const rec = {}; keep.forEach((k) => { if (r[k] !== undefined) rec[k] = r[k]; });
  rec.types = Array.isArray(rec.types) ? rec.types : []; rec.location = rec.location || 'Unlocated';
  const data = JSON.stringify(rec).replace(/</g, '\\u003c');
  return `  <section class="legal-frame"><h2 class="sub">Legal frameworks (indicative)</h2>
  <div id="inclegal"><p class="note">Loading the legal analysis&hellip;</p></div>
  <script src="/legal.js"></script>
  <script src="/treaty.js"></script>
  <script>(function () {
    var r = ${data}, box = document.getElementById('inclegal');
    var get = function (p) { return fetch(p).then(function (x) { return x.ok ? x.json() : null; }).catch(function () { return null; }); };
    Promise.all([get('/legal_types.json'), get('/legal_contexts.json'), window.VWTreaty ? VWTreaty.load() : null]).then(function (res) {
      var lt = res[0], lc = res[1]; box.textContent = '';
      try {
        if (!(r.legal && r.legal.why) && window.VWLegal && lt && lc) {
          var o = window.VWLegal([Object.assign({}, r, {types: r.types.join('; '), category: 'violation', killed_min: (r.killed || [])[0], killed_max: (r.killed || [])[1],
            injured_min: (r.injured || [])[0], injured_max: (r.injured || [])[1], contested: r.disputed, town: r.place})], lt.rows || lt, lc.rows || lc)[0];
          if (o) r.legal = {context: o.context_note || null, code: o.context, why: o.why, ihl: o.ihl, icl: o.icl, ihrl: o.ihrl, regional: o.regional, sea: o.sea};
        }
        var L = r.legal || {};
        if ((L.ihl || L.ihrl || L.regional || L.icl) && window.VWLegalView) box.append(window.VWLegalView(r, L));
      } catch (e) { /* the page still works without the legal panel */ }
      try { var t = window.VWTreaty && VWTreaty.section(r); if (t) box.append(t); } catch (e) { /* nor without treaty status */ }
      box.querySelectorAll('details').forEach(function (d) { d.open = true; }); // the full analysis is shown open on this page
      // on this page the full analysis reads as paragraphs: each framework's list of instruments becomes one sentence
      box.querySelectorAll('ul.refs').forEach(function (u) {
        var items = Array.prototype.map.call(u.children, function (li) { return li.textContent.trim().replace(/[.;]$/, ''); }).filter(Boolean);
        var text = items.length > 1 ? items.slice(0, -1).join('; ') + '; and ' + items[items.length - 1] : (items[0] || '');
        var head = u.previousElementSibling, p = document.createElement('p'); p.className = 'refs-para';
        if (head && head.tagName === 'B') { var b = document.createElement('b'); b.textContent = head.textContent + '. '; p.append(b); head.remove(); }
        p.append(document.createTextNode(text + '.')); u.replaceWith(p);
      });
      // and the reasoning is split into short paragraphs, one per point it makes
      box.querySelectorAll('.why p').forEach(function (wp) {
        var s = wp.textContent.split(/(?<=[.)])\\s+(?=[A-Z])/), paras = [], cur = [];
        var starts = /^(Reported|Civilians|Under human rights|Under the law|The harm|The attack|Children|The alleged|The Rome|ICC|Caveat|The reasoning)/;
        s.forEach(function (x) { if (cur.length && (starts.test(x) || cur.length >= 3)) { paras.push(cur.join(' ')); cur = []; } cur.push(x); });
        if (cur.length) paras.push(cur.join(' '));
        var frag = document.createDocumentFragment();
        paras.forEach(function (x) { var p = document.createElement('p'); p.className = 'refs-para'; p.textContent = x; frag.append(p); });
        wp.replaceWith(frag);
      });
      if (!box.firstChild) box.closest('section').remove();
    });
  })();</script>
  </section>
`;
}

/* ---------- pages ---------- */
function shell({title, desc, canonical, image, robots, body, extraHead = ''}) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${robots ? `<meta name="robots" content="${robots}">\n` : ''}${canonical ? `<link rel="canonical" href="${canonical}">\n` : ''}<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="Violations Watch: new incidents" href="/feed.xml">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Violations Watch">
${canonical ? `<meta property="og:url" content="${canonical}">\n` : ''}<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${image}">
<meta name="theme-color" content="#0b1d33">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..800&family=Source+Serif+4:opsz,wght@8..60,400..700&family=IBM+Plex+Mono:wght@400;500;600&display=swap">
<link rel="stylesheet" href="/site.css">
${extraHead}</head>
<body>
<div class="dark top">
<div class="sysbar">
  <div class="wrap">
    <a class="brand" href="/"><svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="6" fill="#2a74b8"/><circle cx="16" cy="16" r="8.5" fill="none" stroke="#f0c46b" stroke-width="2.5"/><circle cx="16" cy="16" r="2.8" fill="#f0c46b"/></svg>VIOLATIONS WATCH</a>
    <button type="button" class="navtoggle" aria-expanded="false" aria-label="Menu" onclick="var n=this.parentNode.querySelector('.mainnav'),o=n.classList.toggle('open');this.setAttribute('aria-expanded',o)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>Menu</button><nav class="mainnav" aria-label="Main menu"><a href="/" aria-current="page">Incident log</a><a href="/archive">Archive</a><a class="two" href="/children">Children and Armed Conflict</a><a href="/means">Means and methods</a><a href="/mechanisms">Mechanisms</a><a href="/toolkit/">Toolkit</a><a href="/triage/">Triage</a><a href="/blog/">Blog</a></nav>
  </div>
</div>
${body}
</body>
</html>`;
}

const FOOTER = `<footer><span>Violations Watch links to third-party reporting and does not endorse the sources it lists. Method, status labels and corrections: <a href="/#method">see the main page</a>.</span><span class="follow">Follow: <a href="https://bsky.app/profile/violationswatch.bsky.social" target="_blank" rel="noopener me">Bluesky</a> · <a href="https://x.com/Violations_W" target="_blank" rel="noopener me">X</a> · <a href="https://www.linkedin.com/company/violations-watch-osint-for-human-rights/" target="_blank" rel="noopener me">LinkedIn</a> · <a href="/feed.xml">RSS</a></span></footer>`;

// labels for the means and methods codes (full definitions and law notes: /means_methods.json, shown on /means)
const MM = {"drone": "Drones", "aircraft_bomb": "Air strikes", "glide_bomb": "Glide bombs", "barrel_bomb": "Barrel bombs", "missile": "Missiles", "rocket": "Rockets", "artillery": "Shelling and artillery", "cluster": "Cluster munitions", "landmine_erw": "Landmines and explosive remnants", "ied": "Improvised explosive devices", "explosive_unspecified": "Explosive weapon, type not stated", "small_arms": "Gunfire", "incendiary": "Incendiary weapons", "chemical": "Chemical weapons", "riot_control": "Tear gas and riot control", "arson": "Arson", "bladed": "Knives and machetes", "ewipa": "Explosive weapons in populated areas", "siege_starvation": "Siege and starvation", "indispensable_objects": "Water, power and food systems", "double_tap": "Follow-up strikes on rescuers", "human_shields": "Human shields", "civilian_transit": "Attacks on civilians travelling", "forced_displacement": "Forced displacement", "hostage_taking": "Abduction and hostage-taking", "medical_targeted": "Attacks on healthcare", "aid_targeted": "Attacks on aid", "journalists_targeted": "Attacks on journalists", "scorched_earth": "Burning and razing villages"};
function incidentPage(found, sources, ogIndex) {
  const {r, archived} = found, url = `${SITE}/i/${r.id}/`, [stLabel, stClass, stShort, stLong] = statusOf(r);
  const place = [r.place && r.place !== 'Not stated' ? r.place : '', r.subregion, r.location && r.location !== 'Unlocated' ? r.location : ''].filter(Boolean).filter((x, i, a) => !a.slice(0, i).some((y) => y.includes(x))).join(', ');
  const headline = String(r.headline || r.id).trim();
  const cut = headline.length > 110 ? headline.slice(0, 107).replace(/\s+\S*$/, '') + '…' : headline;
  const title = `${cut} · ${r.id} · Violations Watch`;
  const desc = `${headline.replace(/[.;:,]?$/, '.')} ${stShort} Reported ${fd(r.first_reported)}${place ? ' · ' + place : ''}.`;
  const image = ogIndex && ogIndex[r.id] ? `${SITE}/og/${ogIndex[r.id]}` : `${SITE}/og.png`;
  const gv = (Array.isArray(r.grave_violations) ? r.grave_violations : []).filter((g) => GV[g]);
  const k = rng(r.killed), j = rng(r.injured), ck = rng(r.children_killed), cj = rng(r.children_injured);
  const facts = [
    ['Location', place ? place + (typeof r.lat === 'number' && typeof r.lon === 'number' ? ` · ${r.lat.toFixed(2)}, ${r.lon.toFixed(2)}` : '') + (r.precision && r.precision !== 'town' ? ` (${r.precision} level)` : '') : 'Not stated'],
    ['Date of incident', r.incident_date ? fd(r.incident_date) : 'Not stated in reports'],
    ['Reported', fd(r.first_reported) + (r.last_reported && r.last_reported !== r.first_reported ? ' to ' + fd(r.last_reported) : '')],
    ['Alleged perpetrator', r.perpetrator ? r.perpetrator + (r.actor_type ? ` (${r.actor_type} actor)` : '') : 'Not stated'],
    ['Victims', txt(r.victims)],
    ['Reported casualties', [k && k + ' killed', j && j + ' injured'].filter(Boolean).join(', ') || 'Not stated'],
    ['Violation types', (r.types || []).join(', ')],
    ['Weapons reported', (r.means || []).map((x) => MM[x] || x).join(', ') + ((r.means || []).length && r.means_basis === 'inferred' ? ' (read from the description; the sources do not name the weapon)' : '')],
    ['Weapon system named', r.weapon_system ? String(r.weapon_system) + ' (as named in the sources)' : ''],
    ['Methods reported', (r.methods || []).map((x) => MM[x] || x).join(', ')],
    ['Priority', r.priority],
    ...(gv.length ? [['Grave violations against children', gv.map((g) => GV[g]).join(', ')]] : []),
    ...(gv.length && (ck || cj) ? [['Children among casualties', [ck && ck + ' killed', cj && cj + ' injured'].filter(Boolean).join(', ')]] : []),
    ['Sources', srcLine(r.links || [], (u) => sourceType(sources, u)) + (r.cumulative ? ' · aggregate or period report' : '')],
  ].filter(([, v]) => v != null && v !== '');
  const arch = new Map((r.archives || []).map((a) => [a.url, a]));
  const links = (r.links || []).map((u) => {
    const t = sourceType(sources, u), a = arch.get(u);
    return `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer nofollow">${esc(u)}</a>${t ? ` <span class="srct srct-${esc(t.key)}" title="${esc(t.note)}">${esc(t.label)}</span>` : ''}${a ? ` · <a href="${esc(a.archived_url)}" target="_blank" rel="noopener noreferrer nofollow">archived ${esc(fd(a.at))}</a>` : ''}</li>`;
  }).join('\n');
  const where = archived ? `/archive#${r.id}` : `/#${r.id}`;
  // structured data: a plain description of the page, with no claims beyond what the page shows
  const ld = {'@context': 'https://schema.org', '@type': 'WebPage', name: cut, url, description: desc, datePublished: r.first_reported, dateModified: r.last_reported || r.first_reported,
    isPartOf: {'@type': 'Dataset', name: 'Violations Watch', url: SITE + '/',
      description: 'An open log of reported violations of international humanitarian and human rights law, shared as leads for investigators, journalists and researchers.'},
    identifier: r.id};
  const body = `<div class="wrap">
  <header class="mast incident">
    <p class="period"><span class="k">${esc(r.id)}</span> <span class="st ${stClass}">${esc(stLabel)}</span>${r.priority ? ` <span class="pr ${esc(r.priority)}">${esc(r.priority)}</span>` : ''}${gv.length ? ' <span class="cv">Children</span>' : ''}${archived ? ' <span class="k">In the archive</span>' : ''}</p>
    <h1>${esc(headline)}</h1>
    <div class="warn" role="note"><b>${esc(stShort)}</b> ${esc(stLong)}</div>
  </header>
</div>
</div>
<div class="wrap">
<main class="incident-page">
  <dl class="facts">
${facts.map(([a, b]) => `    <div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('\n')}
  </dl>
${mapSection(r)}${r.disputed ? `  <section><h2 class="sub">Disputed or caveats</h2><p>${esc(r.disputed)}</p></section>\n` : ''}${legalSection(r)}  <section><h2 class="sub">Original reports</h2>
  <p class="note">Each link is labelled with the type of outlet that published it. Social media posts are included, among them posts by armed groups and parties to the conflict, and labelled by who posted them where we have assessed the account. The label describes the source, not the accuracy of this report.</p>
  <ul class="links">
${links || '<li>No links recorded.</li>'}
  </ul></section>
  <section class="triage"><a class="btn" href="/triage/#${esc(r.id)}" target="_blank" rel="noopener">OSINT Triage Toolkit</a> <span class="note">Extract selectors, check which sources are archived and get a ranked follow-up plan for this incident.</span></section>
  <section class="permalink"><p>Cite as: <i>Violations Watch</i>, ${esc(r.id)}, accessed [date], ${esc(url)}</p>
  <p><a href="${where}">Open ${esc(r.id)} in the ${archived ? 'archive' : 'interactive log'}</a> to see it alongside other incidents on the map. Spotted an error? Email <a href="mailto:violationswatch@proton.me?subject=${encodeURIComponent('Correction: ' + r.id)}">violationswatch@proton.me</a> with the VW number and a source.</p></section>
</main>
${FOOTER}
</div>`;
  return shell({title, desc, canonical: url, image, robots: 'index, follow, max-image-preview:large', body,
    extraHead: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n`});
}

function notFoundPage(id) {
  const body = `<div class="wrap"><header class="mast incident"><h1>${esc(id || 'Incident')} is not in the log</h1>
  <div class="warn" role="note">This incident is not in the current log or the archive. It may have been withdrawn after review, merged into another entry, or the number may be mistyped. Search the <a href="/">latest 28 days</a> or the <a href="/archive">archive</a>, or email violationswatch@proton.me.</div></header></div>
</div>
<div class="wrap">${FOOTER}</div>`;
  return shell({title: `${id || 'Incident'} not found · Violations Watch`, desc: 'This incident is not in the Violations Watch log.', image: `${SITE}/og.png`, robots: 'noindex', body});
}

function sitemap(rows) {
  const day = (s) => { const d = new Date(s); return isNaN(d) ? null : d.toISOString().slice(0, 10); };
  const urls = rows.map((r) => { const m = day(r.last_reported || r.first_reported); return `  <url><loc>${SITE}/i/${r.id}/</loc>${m ? `<lastmod>${m}</lastmod>` : ''}</url>`; });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

const html = (body, status = 200, extra = {}) => new Response(body, {status, headers: {'Content-Type': 'text/html; charset=utf-8', ...SECURITY, ...extra}});

/* ---------- email sign-up ---------- */
// The homepage form posts here. Only the address, the time and the form's consent text are stored, in Sara's own
// D1 database (binding SIGNUPS); no IP address, no tracking. With the BUTTONDOWN_API_KEY secret set, the address is also
// passed to Buttondown, which emails the person once to confirm (double opt-in); this Worker only ever emails Sara. A hidden "website"
// field catches simple bots. If TURNSTILE_SECRET is set (Cloudflare Turnstile), the form's token is checked too.
const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const CONSENT = 'Get exclusive content and updates by email. Address used only to send these emails; unsubscribe any time.';
// Regional issues: each box on the form is one Buttondown tag; each day's issue goes only to that region's subscribers.
const REGIONS = {ea: 'Eastern Africa and the Great Lakes', wcsa: 'West, Central and Southern Africa', mena: 'Middle East and North Africa',
  eca: 'Europe and Central Asia', asia: 'Asia', americas: 'Americas'};
async function subscribe(request, env, ctx) {
  const wantsJson = (request.headers.get('Accept') || '').includes('application/json');
  const done = (status, code) => wantsJson
    ? new Response(JSON.stringify({ok: code === 'ok', result: code}), {status, headers: {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SECURITY}})
    : new Response(null, {status: 303, headers: {Location: '/?subscribe=' + code + '#subscribe', 'Cache-Control': 'no-store'}});
  if (!env.SIGNUPS) return done(503, 'closed');
  let form;
  try { form = await request.formData(); } catch (e) { return done(400, 'invalid'); }
  if (String(form.get('website') || '').trim()) return done(200, 'ok'); // honeypot filled in: pretend it worked, store nothing
  const email = String(form.get('email') || '').trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) return done(400, 'invalid');
  let regions = [...new Set(form.getAll('region').map(String))].filter((k) => REGIONS[k]).map((k) => REGIONS[k]);
  if (!regions.length) regions = [REGIONS.ea]; // nothing ticked: the Eastern Africa issue, as the form shows by default
  if (env.TURNSTILE_SECRET) {
    const body = new FormData();
    body.append('secret', env.TURNSTILE_SECRET);
    body.append('response', String(form.get('cf-turnstile-response') || ''));
    let ok = false;
    try { const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {method: 'POST', body}); ok = !!(await r.json()).success; } catch (e) { ok = false; }
    if (!ok) return done(400, 'check');
  }
  try {
    await env.SIGNUPS.prepare('CREATE TABLE IF NOT EXISTS signups (email TEXT PRIMARY KEY, created_at TEXT NOT NULL, source TEXT, consent TEXT)').run();
    const r = await env.SIGNUPS.prepare('INSERT OR IGNORE INTO signups (email, created_at, source, consent) VALUES (?1, ?2, ?3, ?4)')
      .bind(email, new Date().toISOString(), 'homepage', CONSENT).run();
    // A new address: hand it to Buttondown and tell Sara. An address already in D1 (signed up before, perhaps before
    // Buttondown was connected, or never confirmed): hand it to Buttondown again, which ignores real duplicates.
    const isNew = !!(r && r.meta && r.meta.changes > 0);
    if (ctx) ctx.waitUntil((async () => {
      const bd = await toButtondown(env, email, request.headers.get('Referer'), regions);
      if (env.NOTIFY && env.NOTIFY_TO && (isNew || /added/.test(bd) && !/not added/.test(bd))) await notify(env, email, (isNew ? '' : 'Signed up again. ') + bd + (bd ? ' Regions: ' + regions.join('; ') + '.' : ''));
    })().catch(() => {}));
  } catch (e) { return done(500, 'error'); }
  return done(200, 'ok');
}

// one short plain-text email to Sara per new address (send_email binding NOTIFY; the destination is fixed in wrangler.jsonc)
// Buttondown (optional, only when the BUTTONDOWN_API_KEY secret is set): adds the address to the newsletter list. Buttondown
// then sends its own confirmation email, and nothing else is sent until the person confirms (double opt-in). The address
// is also kept here in D1 as before. Returns a short line for the notification email.
async function toButtondown(env, email, referer, regions) {
  if (!env.BUTTONDOWN_API_KEY) return '';
  try {
    const post = (tags, meta) => fetch('https://api.buttondown.com/v1/subscribers', {
      method: 'POST',
      headers: {'Authorization': 'Token ' + env.BUTTONDOWN_API_KEY, 'Content-Type': 'application/json'},
      body: JSON.stringify({email_address: email, type: 'unactivated', ...(tags && tags.length ? {tags} : {}), ...(meta ? {metadata: {regions: (regions || []).join('; ')}} : {}), utm_source: 'homepage-form', referrer_url: referer || 'https://violationswatch.org/'}),
    });
    // regions as Buttondown tags (Basic plan or higher); if refused, keep them in metadata; if that is refused too, add the address alone
    const why = async (res) => { try { const j = await res.json(); return [j.code, j.detail].filter(Boolean).join(': ').slice(0, 200); } catch (e) { return ''; } };
    let r = await post(regions || [], true);
    if (r.status === 201) return 'Buttondown: added with regions as tags; they have been sent a confirmation email.';
    const w1 = await why(r); const first = 'HTTP ' + r.status + (w1 ? ', ' + w1 : '');
    r = await post([], true);   // without tags, regions kept in metadata
    if (r.status === 201) return 'Buttondown: added (tags refused: ' + first + '; regions saved in metadata); they have been sent a confirmation email.';
    r = await post([], false);  // the address alone
    if (r.status === 201) return 'Buttondown: added without regions (first try: ' + first + '); they have been sent a confirmation email.';
    const last = await why(r);
    return 'Buttondown: not added (first try: ' + first + '; last: HTTP ' + r.status + (last ? ', ' + last : '') + '). Add them by hand if needed.';
  } catch (e) { return 'Buttondown: could not be reached. Add them by hand if needed.'; }
}

async function notify(env, email, bd) {
  const from = env.NOTIFY_FROM || 'signups@violationswatch.org';
  const when = new Date().toLocaleString('en-GB', {timeZone: 'Europe/London', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'});
  let total = '';
  try { const c = await env.SIGNUPS.prepare('SELECT COUNT(*) AS n FROM signups').first(); total = c ? String(c.n) : ''; } catch (e) { total = ''; }
  const id = '<' + crypto.randomUUID() + '@violationswatch.org>';
  const raw = [
    'From: Violations Watch sign-ups <' + from + '>',
    'To: ' + env.NOTIFY_TO,
    'Subject: New email sign-up' + (total ? ' (' + total + ' in total)' : ''),
    'Message-ID: ' + id,
    'Date: ' + new Date().toUTCString(),
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    'New sign-up from the violationswatch.org homepage form:',
    '',
    email,
    when + ' (UK time)' + (total ? ', ' + total + ' sign-ups in total' : ''),
    '',
    ...(bd ? [bd, ''] : []),
    'The full list is in Cloudflare: D1 SQLite Database > vw-signups > Console.',
  ].join('\r\n');
  await env.NOTIFY.send(new EmailMessage(from, env.NOTIFY_TO, raw));
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname.startsWith('www.')) { url.hostname = url.hostname.slice(4); url.protocol = 'https:'; return Response.redirect(url.toString(), 301); }
    if (url.pathname === '/subscribe') return request.method === 'POST' ? subscribe(request, env, ctx) : Response.redirect(url.origin + '/#subscribe', 303);
    if (request.method !== 'GET' && request.method !== 'HEAD') return env.ASSETS.fetch(request);
    const origin = url.origin;

    if (url.pathname === '/sitemap-incidents.xml') {
      const rows = await allIncidents(env, origin);
      return new Response(request.method === 'HEAD' ? null : sitemap(rows), {headers: {'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff'}});
    }

    const m = /^\/i\/([^/]+)\/?$/.exec(url.pathname);
    if (m) {
      const id = decodeURIComponent(m[1]).toUpperCase();
      if (!ID.test(id)) return html(notFoundPage(''), 404, {'Cache-Control': 'public, max-age=300'});
      if (url.pathname !== `/i/${id}/`) return Response.redirect(`${origin}/i/${id}/${url.search}`, 301); // one address per incident
      const found = await findIncident(env, origin, id);
      if (!found) return html(notFoundPage(id), 404, {'Cache-Control': 'public, max-age=300'});
      const [sources, ogIndex] = await Promise.all([asset(env, origin, '/sources.json'), asset(env, origin, '/og/index.json')]);
      const page = incidentPage(found, sources, ogIndex);
      return html(request.method === 'HEAD' ? null : page, 200, {'Cache-Control': 'public, max-age=300'});
    }
    return env.ASSETS.fetch(request);
  },
};
