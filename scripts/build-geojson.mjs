// Builds data.geojson (one point per incident with coordinates) from data.json before each deploy.
// The incident log's data.json stays the source of truth; this is a map-ready copy for GIS tools and humanitarian data platforms.
import {readFileSync, writeFileSync} from 'node:fs';

const data = JSON.parse(readFileSync('data.json', 'utf8'));
const KEEP = ['id', 'status', 'verification', 'priority', 'headline', 'location', 'subregion', 'place', 'precision', 'incident_date', 'first_reported', 'last_reported',
  'perpetrator', 'actor_type', 'victims', 'killed', 'injured', 'disputed', 'cumulative', 'sources', 'types', 'children', 'grave_violations', 'children_killed', 'children_injured'];
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const features = (data.incidents || []).filter((r) => r && r.id && num(r.lat) && num(r.lon)).map((r) => {
  const p = {};
  for (const k of KEEP) if (r[k] !== undefined) p[k] = Array.isArray(r[k]) && (k === 'types' || k === 'grave_violations') ? r[k].join('; ') : r[k];
  if (Array.isArray(p.killed)) { p.killed_min = p.killed[0]; p.killed_max = p.killed[1]; delete p.killed; }
  if (Array.isArray(p.injured)) { p.injured_min = p.injured[0]; p.injured_max = p.injured[1]; delete p.injured; }
  for (const k of ['children_killed', 'children_injured']) if (Array.isArray(p[k])) { p[k + '_min'] = p[k][0]; p[k + '_max'] = p[k][1]; delete p[k]; }
  p.url = 'https://violationswatch.org/i/' + r.id + '/';
  p.archived_sources = Array.isArray(r.archives) ? r.archives.length : 0;
  return {type: 'Feature', geometry: {type: 'Point', coordinates: [Math.round(r.lon * 1e5) / 1e5, Math.round(r.lat * 1e5) / 1e5]}, properties: p};
});
const out = {type: 'FeatureCollection', name: 'Violations Watch incident log',
  metadata: {updated: data.updated, source: 'https://violationswatch.org', licence: 'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)', attribution: 'Violations Watch (violationswatch.org)',
    note: 'Reported incidents shared as leads, not findings. Coordinates have the precision given in each feature\'s precision field (town, district, region or country centre).'},
  features};
writeFileSync('data.geojson', JSON.stringify(out));
console.log('data.geojson: ' + features.length + ' of ' + (data.incidents || []).length + ' incidents have coordinates');
