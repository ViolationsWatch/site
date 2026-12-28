// Treaty status on incident cards. Data: treaty_status.json (UN Treaty Collection and ICRC records).
// Exact perpetrator wordings are matched to a state first. Other wordings match only when they open by naming a state's own forces or
// authorities (WORDINGS); anything disputed, denied, unidentified or about private actors gets no alleged-state entry.
window.VWTreaty = (() => {
  let D = null;
  const NAMES = {un: 'UN Charter', gc: 'Geneva Conventions', ap1: 'Additional Protocol I', ap2: 'Additional Protocol II', rome: 'Rome Statute', genocide: 'Genocide Convention',
    iccpr: 'ICCPR', cat: 'Convention against Torture', crc: 'Convention on the Rights of the Child', opac: 'Optional Protocol on children in armed conflict', ced: 'Enforced Disappearance Convention'};
  const ORDER = ['gc', 'ap1', 'ap2', 'rome', 'genocide', 'iccpr', 'cat', 'crc', 'opac', 'ced'];
  const NOTES = {coalition: 'Named as lead of the coalition. The status of other coalition members is not shown.', claimed: 'This attribution comes from a claim, as noted in the perpetrator field.',
    defacto: 'Status shown is that of the state of Afghanistan.', inferred: 'State taken from the incident report.', mixed: 'Applies to the state forces named.'};
  // The adjective that opens the wording, and what may follow it: only bodies that act for the state.
  const BODY = '(?:(?:[A-Z][A-Za-z/-]*|armed|state|air|security|defen[cs]e|military|police|prison|penitentiary|student|border|or|and) ){0,4}?(?:[Aa]rmed [Ff]orces|[Ff]orces?|[Aa]rmy|[Nn]avy|military|troops|[Pp]olice|law enforcement|Customs Enforcement|military justice|authorities|[Gg]overnment|judiciary|[Cc]ourts?|[Ii]ntelligence|[Mm]inistry|[Pp]rison [Ss]ervice|[Pp]rosecution|security services?)(?![\\w-])';
  const WORDINGS = [['United States', 'US|U\\.S\\.|United States'], ['Israel', 'Israeli?'], ['Russia', 'Russian'], ['Ukraine', 'Ukrainian'], ['Iran', 'Iranian'], ['Myanmar', 'Myanmar'],
    ['Sudan', 'Sudanese'], ['Saudi Arabia', 'Saudi'], ['Nigeria', 'Nigerian?'], ['Niger', 'Nigerien'], ['Ethiopia', 'Ethiopian'], ['Azerbaijan', 'Azerbaijani'], ['India', 'Indian'],
    ['DR Congo', 'Congolese'], ['Iraq', 'Iraqi'], ['Haiti', 'Haitian'], ['Chad', 'Chadian'], ['France', 'French'], ['Thailand', 'Thai'], ['T\u00fcrkiye', 'Turkish'], ['Uganda', 'Ugandan?'],
    ['Burundi', 'Burundian'], ['Albania', 'Albanian'], ['China', 'Chinese'], ['Mali', 'Malian'], ['Mozambique', 'Mozambican'], ['Rwanda', 'Rwandan'], ['Indonesia', 'Indonesian'], ['Zambia', 'Zambian'],
    ['Maldives', 'Maldivian|Maldives'], ['Georgia', 'Georgian'], ['Chile', 'Chilean'], ['Jordan', 'Jordanian'], ['Gambia', 'Gambian'], ['Tanzania', 'Tanzanian?'], ['El Salvador', 'Salvadoran'], ['Armenia', 'Armenian'],
    ['Mauritania', 'Mauritanian'], ['Central African Republic', 'Central African'], ['Egypt', 'Egyptian'], ['Malaysia', 'Malaysian'], ['Kazakhstan', 'Kazakh'], ['Tunisia', 'Tunisian'], ['Vietnam', 'Vietnamese'], ['Lesotho', 'Lesotho'],
    ['Kenya', 'Kenyan'], ['Cambodia', 'Cambodian'], ['Libya', 'Libyan'], ['Oman', 'Omani'], ['Kuwait', 'Kuwaiti'], ['Honduras', 'Honduran'], ['Turkmenistan', 'Turkmen'], ['Uzbekistan', 'Uzbek'], ['Venezuela', 'Venezuelan'],
    ['Cameroon', 'Cameroonian'], ['Spain', 'Spanish'], ['Argentina', 'Argentine'], ['Romania', 'Romanian'], ['Djibouti', 'Djiboutian'], ['Austria', 'Austrian'], ['Costa Rica', 'Costa Rican'], ['Australia', 'Australian'],
    ['Brazil', 'Brazilian'], ['Zimbabwe', 'Zimbabwean'], ['Papua New Guinea', 'Papua New Guinea(?:n)?']]
    .map(([state, adj]) => [state, new RegExp('^(?:the )?(?:' + adj + ') ' + BODY)])
    .concat([['Iran', /^(Islamic Revolutionary Guard Corps|IRGC|Basij)\b/], ['Russia', /^FSB\b/], ['Israel', /^Israeli settlers(;| and) Israeli forces/], ['Afghanistan', /^Taliban\b/], ['Saudi Arabia', /^Saudi-led coalition\b/]]);
  const NO_STATE = /\bden(y|ies|ied)\b|disputed|not verified|not identified|crossfire|government coalition|had not commented|Wagner|reserve officer/i;
  const CLAIM = /claimed|alleged|alleges|blamed|suspected|believed|\bper\b|according to/i;
  const match = (t) => {
    if (NO_STATE.test(t)) return null;
    const w = WORDINGS.find(([, x]) => x.test(t)); if (!w) return null;
    const own = w[0] === 'United States' && /per US officials/.test(t) || /as claimed by Iran/.test(t);
    return {s: w[0], m: /^Taliban/.test(t) ? 'defacto' : /coalition/.test(t) ? 'coalition' : /settlers|militia|Rapid Support/.test(t) ? 'mixed' : CLAIM.test(t) && !own ? 'claimed' : 'named'};
  };
  // One state's use of force against another: show both states against the treaties that fit, starting with the UN Charter.
  const FORCE = 'Use of force between states';
  const forceKeys = (r) => { const t = r.types || [], has = (x) => t.includes(x);
    return ['un', 'gc', 'ap1', 'rome', 'iccpr'].concat(has('Arbitrary detention & disappearance') || has('Abduction & hostage-taking') ? ['cat', 'ced'] : [], r.children || (r.grave_violations || []).length ? ['crc', 'opac'] : []); };
  // States added after the last full check carry their own date until a later full check covers them.
  const checked = (states) => { const own = D.state_checked || {}, by = {};
    states.forEach((s) => { const d = own[s] && Date.parse(own[s]) > Date.parse(D.checked) ? own[s] : D.checked; (by[d] = by[d] || []).push(s); });
    const e = Object.entries(by); return e.length > 1 ? e.map(([d, s]) => d + ' (' + s.join(', ') + ')').join(' and ') : e[0][0]; };
  const NOT_UN_MEMBER = ['State of Palestine']; // every other state in the records is a UN member, so a party to the Charter
  const status = (state, k) => k === 'un' ? (NOT_UN_MEMBER.includes(state) ? 'none' : 'party') : D.states[state][k];
  const node = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const label = (state, k) => { const n = k === 'rome' && D.rome_notes[state]; return NAMES[k] + (n ? ' (' + n + ')' : ''); };
  const line = (head, items) => { if (!items.length) return null; const p = node('div'); p.append(node('b', null, head + ': '), items.join(', ') + '.'); return p; };
  const romeText = (state) => { const v = D.states[state].rome, n = D.rome_notes[state];
    return (v === 'party' ? 'party' : v === 'signed' ? 'signed, not ratified' : v === 'withdrawn' ? 'withdrew' : 'not a party') + (n ? ' (' + n + ')' : ''); };
  const load = () => fetch('/treaty_status.json').then((r) => r.ok ? r.json() : null).then((j) => { D = j; }).catch(() => { D = null; });
  const section = (r) => {
    if (!D) return null;
    let hit = D.perpetrators[(r.perpetrator || '') + '|' + (r.actor_type || '')];
    if (!hit && r.actor_type === 'state' && r.perpetrator) { const p = (D.state_patterns || []).find(([x]) => new RegExp(x, 'i').test(r.perpetrator)); hit = p ? {m: 'named', s: p[1]} : match(r.perpetrator); }
    hit = hit || {};
    const alleged = hit.s && D.states[hit.s] ? hit.s : null, place = D.locations[r.location] || null;
    if (!alleged && !place) return null;
    const g = node('div', 'legal treaty'); g.append(node('div', 'sub', 'Treaty status (not a legal finding)'));
    const force = (r.types || []).includes(FORCE), keys = force ? forceKeys(r) : ORDER;
    const list = (state) => { const by = (v) => keys.filter((k) => status(state, k) === v).map((k) => label(state, k));
      [['Party', by('party')], ['Signed, not ratified', by('signed')], ['Withdrew', by('withdrawn')], ['Not a party', by('none')]].forEach(([h, a]) => { const l = line(h, a); if (l) g.append(l); }); };
    if (alleged) {
      g.append(node('b', null, (alleged === place ? 'Alleged state and location: ' : 'Alleged state: ') + alleged));
      if (NOTES[hit.m]) g.append(node('div', null, NOTES[hit.m]));
      list(alleged);
    }
    if (force && place && place !== alleged) { g.append(node('b', null, 'Location: ' + place)); list(place); }
    else if (place && place !== alleged) { const p = node('div'); p.append(node('b', null, 'Location: ' + place + '. '), 'Rome Statute: ' + romeText(place) + '.'); g.append(p); }
    if (hit.m === 'nonstate') g.append(node('div', null, 'Armed groups do not join these treaties. In an armed conflict, Common Article 3 of the Geneva Conventions and customary law can still bind them.'));
    g.append(node('div', 'sub treaty-note', 'From UN and ICRC treaty records, checked ' + checked([...new Set([alleged, place].filter(Boolean))]) + '. Reservations are not shown. Treaty status does not by itself establish jurisdiction or responsibility: ICC jurisdiction can also depend on nationality, a Security Council referral or a declaration, and customary law can apply regardless.'));
    return g;
  };
  return {load, section};
})();
