// What binds a non-state perpetrator, by conflict classification (reviewed 13 Dec 2026).
const VW_NONSTATE = (ctx) => {
  const st = 'Human rights treaties bind the state, which must take steps to protect people and investigate.';
  if (ctx === 'none') return 'No armed conflict is recorded here, so international humanitarian law does not apply: the acts fall under domestic criminal law and the state’s human rights duties. ' + st + ' Some acts, such as crimes against humanity, can be international crimes without an armed conflict.';
  if (ctx === 'niac' || ctx === 'mixed') return 'Armed groups that are party to a non-international armed conflict are bound by Common Article 3 and customary IHL, and by Additional Protocol II where its conditions are met. ' + st;
  if (ctx === 'iac') return 'Armed groups taking part in the fighting are bound by customary IHL. ' + st;
  return 'If the violence amounts to an armed conflict, armed groups that are party to it are bound by Common Article 3 and customary IHL; if it does not, domestic criminal law and the state’s human rights duties apply. ' + st;
};

// Civic-space cases (speech, protest, association, the press) are human rights cases even where the country is at war,
// unless the reports tie them to the fighting. Returns 'hr' (human rights law only), 'hr-first' (a killing in a contested
// or unclassified context with no sign of a link to hostilities) or null (use the country's conflict context as usual).
window.VWCivicMode = (types, killed, actorType, ctx) => {
    const SPEECH = ['Persecution & repression', 'Attacks on journalists'], CIVIC = [...SPEECH, 'Arbitrary detention & disappearance'];
    if (!types.some((t) => SPEECH.includes(t))) return null;
    if (types.includes('Air / drone / artillery strike') || actorType === 'non-state') return null; // signs of a link to the fighting
    const war = ctx === 'iac' || ctx === 'niac' || ctx === 'mixed';
    // detention by a party to an armed conflict can engage IHL (e.g. civilians held in occupied territory), so it keeps the war framing there
    if (!killed && types.every((t) => CIVIC.includes(t))) return war && types.includes('Arbitrary detention & disappearance') ? null : 'hr';
    if (killed && !war && types.every((t) => CIVIC.includes(t) || t === 'Killing of civilians')) return 'hr-first';
    return null;
};

// Countries where the conflict context belongs only to certain entries, not to everything reported there. Cuba (28 Dec 2026):
// the US strikes began an international armed conflict, but arrests or press cases in Cuba are not part of it.
// Kept here, not in legal_contexts.json, because that file is replaced by the refresh. Sources checked 28 Dec 2026.
const VW_SCOPED = {
  // Iran's missiles and drones on the UAE are part of the war, although the UAE's own row says it has no armed conflict on its territory.
  'United Arab Emirates': {
    linked: (r, ts) => ts.includes('Air / drone / artillery strike') && /\b(Iran|IRGC)/.test(r.perpetrator || ''),
    conflict: {location: 'United Arab Emirates', context: 'iac', system: 'arab', note: 'Missile and drone attacks by Iran during its international armed conflict with the United States and Israel; the laws of war apply to armed force between states, even a single attack (common Article 2 of the Geneva Conventions). The UAE is a party to the Arab Charter on Human Rights'}
  },
  // Iranian attacks on Saudi Arabia and Qatar, as for the UAE (Sara's yes, 2 Jan 2027). Saudi Arabia's own row is about the Yemen conflict and still
  // covers Houthi attacks; Qatar has no row. Both are parties to the Arab Charter (Center for Global Law and Justice list, read 2 Jan 2027).
  'Saudi Arabia': {
    linked: (r, ts) => ts.includes('Air / drone / artillery strike') && /\b(Iran|IRGC)/.test(r.perpetrator || '') && !/Houthi|Ansar Allah/.test(r.perpetrator || ''),
    conflict: {location: 'Saudi Arabia', context: 'iac', system: 'arab', note: 'Missile and drone attacks by Iran during its international armed conflict with the United States and Israel; the laws of war apply to armed force between states, even a single attack (common Article 2 of the Geneva Conventions). Saudi Arabia is a party to the Arab Charter on Human Rights'}
  },
  Qatar: {
    linked: (r, ts) => ts.includes('Air / drone / artillery strike') && /\b(Iran|IRGC)/.test(r.perpetrator || ''),
    conflict: {location: 'Qatar', context: 'iac', system: 'arab', note: 'Missile and drone attacks by Iran during its international armed conflict with the United States and Israel; the laws of war apply to armed force between states, even a single attack (common Article 2 of the Geneva Conventions). Qatar says it is not a party to that war. It is a party to the Arab Charter on Human Rights'}
  },
  // Strikes in Iraq that reports tie to the Iran war. Who attacked is often not established, so the conflict stays open.
  Iraq: {
    linked: (r, ts) => ts.includes('Air / drone / artillery strike') && /US and Israeli|\b(Iranian (armed )?forces|IRGC)/.test(r.perpetrator || ''),
    conflict: {location: 'Iraq', context: 'contested', system: 'arab', note: 'Struck during the war between the United States, Israel and Iran. If one of those states carried out the attack, the laws of war for international armed conflicts apply; the attacker is not established here. Iraq is a party to Additional Protocol I and to the Arab Charter on Human Rights'}
  },
  Cuba: {
    linked: (r, ts) => ts.includes('Use of force between states') || ts.includes('Air / drone / artillery strike'),
    conflict: {location: 'Cuba', context: 'iac', system: 'americas-decl',
      note: 'International armed conflict with the United States since the US strikes on Havana on 28 Dec 2026: the laws of war apply to any armed force between states, even a single strike that is not answered (common Article 2 of the Geneva Conventions, as read by the ICRC). '
        + 'The United States has signed but not ratified Additional Protocol I, so its rules bind the US here only where they are also customary law. '
        + 'The UN definition of aggression lists bombardment of another state\u2019s territory (Resolution 3314, Art. 3(b)) and treats the first use of force in breach of the Charter as initial evidence of aggression, which the Security Council can set aside (Art. 2). '
        + 'Neither state is a party to the Rome Statute, so the International Criminal Court could take up the crime of aggression here only if the Security Council referred it (Arts 15 bis(5) and 15 ter), and war crimes only after such a referral or if Cuba accepted its jurisdiction (Arts 12(3) and 13(b)). '
        + 'Any Cuban response would have to meet the same tests of necessity and proportionality. '
        + 'Cuba\u2019s government takes no part in the inter-American human rights system, but the Inter-American Commission says the Cuban state remains answerable to it.',
      actor: 'so human rights law binds that state. Whether its treaty obligations reach a strike abroad is disputed: the UN Human Rights Committee says the ICCPR covers people directly and foreseeably affected by a state\u2019s military action outside its territory (General Comment 36, para. 63), while the United States says the ICCPR does not apply outside its territory. Cuba has signed but not ratified the ICCPR.'},
    otherwise: {location: 'Cuba', context: 'none', system: 'none', unlinked: true, note: 'No armed conflict is linked to this incident; human rights law applies (ICCPR signed, not ratified); Cuba does not take part in the inter-American human rights system'}
  },
  // The war with the United States and Israel does not cover what Iran's own courts, police and security forces do to people in Iran.
  // Attacks, attacks on ships and other property, and cases with another or no identified perpetrator keep the country's context.
  Iran: {
    linked: (r, ts) => ['Use of force between states', 'Air / drone / artillery strike', 'Destruction of property'].some((t) => ts.includes(t))
      || r.actor_type !== 'state' || !/^(Iran|IRGC|Basij|Tehran)/.test(r.perpetrator || ''),
    otherwise: {location: 'Iran', context: 'none', system: 'none', note: 'Iran has been in an international armed conflict with the United States and Israel since 28 Feb 2026, but nothing in the reports links this incident to it; human rights law applies (Iran is a party to the ICCPR)', unlinked: true}
  },
  // Russia's courts, police and ministries acting against people in Russia, including for criticising the war. Attacks, acts by Ukraine or by
  // someone unidentified, and anything about Ukrainian prisoners, civilians or deported children keep the country's context.
  Russia: {
    linked: (r, ts) => ['Use of force between states', 'Air / drone / artillery strike', 'Destruction of property'].some((t) => ts.includes(t))
      || r.actor_type !== 'state' || /Ukrain/.test(r.perpetrator || '')
      || /prisoners? of war|\bPOWs?\b|deport|occupied|Crimea|Ukrainian (\w+ )?(civilian|child|prisoner|detainee|captive|soldier|servicem|national|citizen|hostage|teen|women|woman|men|man)/i.test([r.headline, r.victims].join(' ')),
    otherwise: {location: 'Russia', context: 'none', system: 'europe-lapsed', unlinked: true,
      note: 'Russia is in an international armed conflict with Ukraine, but this incident is about how people are treated in or by Russia, not about how that war is fought; human rights law applies (Russia is a party to the ICCPR; the European Convention no longer covers acts after 16 Sep 2022)',
      civic: 'This is a case about speech, protest, association or the press, so human rights law governs and the laws of war are not engaged.'}
  }
};

// Indicative legal frameworks: the same lookup the project's private dashboard uses (week_legal).
// Input: incidents (types '; '-joined, category 'violation'), legal_types rows, legal_contexts rows.
window.VWLegal = (incidents, legalTypes, legalContexts) => {
    // Does the headline's child word mean children were affected? 'yes', 'place' (a school or a children's hospital was hit, but the entry does not
    // record children there) or null. The children field decides first. "Student", "minor damage" or a nearby school are not enough (Sara's yes, 2 Jan 2027).
    const CHILD_PLACE = /child(?:ren)?[\u2019']s (?:\w+ )?(?:hospital|sanatorium|school|facility|clinic|centre|center)/gi;
    const CHILD_WORD = /child|infant|baby|babies|girls|boys|newborn|kids|school ?(?:students|pupils)|\bminors\b|\b(?:a|an?other|one|the) minor\b(?! \w*(?:injur|damag|wound|material))/i;
    const childRole = (r) => {
      const h = r.headline || '';
      if (r.children === true) return 'yes';
      if (!CHILD.test(h) || r.children === false) return null;
      if (CHILD_WORD.test(h.replace(CHILD_PLACE, '').replace(/children and grandchildren/gi, ''))) return 'yes';
      return h.search(CHILD_PLACE) >= 0 || (/school/i.test(h) && (r.grave_violations || []).includes('attacks_schools_hospitals')) ? 'place' : null;
    };
    const T = new Map(legalTypes.map((r) => [r.type, r]));
    const C = new Map(legalContexts.map((r) => [r.location, r]));
    const CHILD = /child|children|school|student|minor|infant|baby|babies|girls|boys|newborn|kids/i;
    const uniq = (arr) => [...new Set(arr.flatMap((s) => String(s || '').split(';').map((x) => x.trim()).filter(Boolean)))];
    // name each instrument in full, then its rule or article numbers: "CIHL R1" -> "ICRC Customary IHL Study, Rule 1"
    const FULL = {CIHL: 'ICRC Customary IHL Study', 'GC I': 'Geneva Convention I (wounded and sick in the field, 1949)', 'GC II': 'Geneva Convention II (wounded, sick and shipwrecked at sea, 1949)',
      'GC III': 'Geneva Convention III (prisoners of war, 1949)', 'GC IV': 'Geneva Convention IV (civilians, 1949)', CA3: 'Common Article 3 of the four Geneva Conventions (1949)',
      'AP I': 'Additional Protocol I to the Geneva Conventions (international armed conflicts, 1977)', 'AP II': 'Additional Protocol II to the Geneva Conventions (non-international armed conflicts, 1977)',
      'Hague Regs': 'Hague Regulations (1907)', RS: 'Rome Statute of the International Criminal Court (1998)', ICCPR: 'International Covenant on Civil and Political Rights (ICCPR)',
      ICESCR: 'International Covenant on Economic, Social and Cultural Rights (ICESCR)', CAT: 'UN Convention against Torture (CAT)', CRC: 'UN Convention on the Rights of the Child (CRC)',
      'Refugee Convention': 'Refugee Convention (1951)', ICERD: 'International Convention on the Elimination of All Forms of Racial Discrimination (ICERD)', ACHPR: "African Charter on Human and Peoples' Rights", ACRWC: 'African Charter on the Rights and Welfare of the Child',
      'Maputo Protocol': 'Maputo Protocol (rights of women in Africa)', ECHR: 'European Convention on Human Rights (ECHR)', ACHR: 'American Convention on Human Rights',
      'San Salvador Protocol': 'Protocol of San Salvador (economic, social and cultural rights)', 'Arab Charter': 'Arab Charter on Human Rights (2004)'};
    const WHOLE = {CA3: FULL.CA3, 'CEDAW (GR 19, 30)': 'UN Convention on the Elimination of Discrimination against Women (CEDAW), General Recommendations 19 and 30',
      'ICCPR-OP2 (where ratified)': 'Second Optional Protocol to the ICCPR (abolition of the death penalty), where ratified', 'Istanbul Convention (where ratified)': 'Council of Europe Istanbul Convention, where ratified',
      'UNSC Res 2222 (2015)': 'UN Security Council Resolution 2222 (2015)', 'Genocide Convention II-III': 'Genocide Convention (1948), Arts II-III', 'Genocide Convention III(c)': 'Genocide Convention (1948), Art. III(c) (direct and public incitement to genocide)', 'ECHR P4-2': 'Protocol No. 4 to the European Convention on Human Rights, Art. 2',
      'ECHR P1-1': 'Protocol No. 1 to the European Convention on Human Rights, Art. 1', 'ECHR Protocols 6 and 13': 'Protocols No. 6 and 13 to the European Convention on Human Rights (death penalty)',
      'Hostages Convention': 'International Convention against the Taking of Hostages (1979)', ICPPED: 'International Convention for the Protection of All Persons from Enforced Disappearance',
      ICERD: 'International Convention on the Elimination of All Forms of Racial Discrimination (ICERD)', OPAC: 'Optional Protocol to the CRC on children in armed conflict',
      'Guiding Principles on Internal Displacement': 'UN Guiding Principles on Internal Displacement (1998)', 'Kampala Convention': 'African Union Kampala Convention on internally displaced persons (2009)',
      'Belém do Pará Convention': 'Inter-American Convention on violence against women (Belém do Pará)', 'Inter-American Convention against Torture': 'Inter-American Convention to Prevent and Punish Torture',
      'Inter-American Convention on Forced Disappearance': 'Inter-American Convention on Forced Disappearance of Persons',
      'Slavery Convention (1926)': 'Slavery Convention (1926)', 'Supplementary Slavery Convention (1956)': 'Supplementary Convention on the Abolition of Slavery (1956)',
      'ILO Forced Labour Convention 29': 'ILO Forced Labour Convention, 1930 (No. 29)', 'UN Trafficking Protocol (2000)': 'UN Protocol to Prevent, Suppress and Punish Trafficking in Persons (2000)',
      'Council of Europe Anti-Trafficking Convention (where ratified)': 'Council of Europe Convention on Action against Trafficking in Human Beings, where ratified'};
    const roman = {i:1,ii:2,iii:3,iv:4,v:5,vi:6,vii:7,viii:8,ix:9,x:10,xi:11,xii:12,xiii:13,xiv:14,xv:15,xvi:16,xvii:17,xviii:18,xix:19,xx:20,xxi:21,xxii:22,xxiii:23,xxiv:24,xxv:25,xxvi:26};
    const key = (a) => a.replace(/\(([ivx]+)\)/g, (m0, r) => '(' + String(roman[r] || 0).padStart(2, '0') + ')');
    // group by instrument ("Arab Charter 5" + "Arab Charter 5, 39" -> one entry); max limits the numbers shown
    const group = (refs, max) => { const m = new Map();
      for (const raw of refs) { if (WHOLE[raw]) { if (!m.has(raw)) m.set(raw, []); continue; }
        const ref = raw.replace(/^CA3\(/, 'CA3 ('); const tk = ref.split(' '); const i = tk.findIndex((t) => /^(\d|\(|R\d)/.test(t));
        const inst = i > 0 ? tk.slice(0, i).join(' ') : ref; const arts = i > 0 ? tk.slice(i).join(' ').split(/,\s*/) : [];
        if (!m.has(inst)) m.set(inst, []); const a = m.get(inst); arts.forEach((x) => { if (!a.includes(x)) a.push(x); }); }
      const ORD = ['CIHL', 'GC I', 'GC II', 'GC III', 'GC IV', 'CA3', 'AP I', 'AP II', 'Hague Regs'], rank = (k) => { const i = ORD.indexOf(k); return i < 0 ? 99 : i; };
      return [...m].sort((a, b) => rank(a[0]) - rank(b[0])).map(([inst, arts]) => {
        if (!arts.length) return WHOLE[inst] || FULL[inst] || inst;
        arts.sort((x, y) => key(x).localeCompare(key(y), 'en', {numeric: true}));
        const shown = max && arts.length > max ? arts.slice(0, max) : arts, many = arts.length > 1 || /-/.test(arts[0]);
        const unit = inst === 'CIHL' ? (many ? 'Rules ' : 'Rule ') : inst === 'CA3' ? (many ? 'paras ' : 'para. ') : (many ? 'Arts ' : 'Art. ');
        return (FULL[inst] || inst) + ', ' + unit + shown.map((x) => inst === 'CIHL' ? x.replace(/^R/, '') : x).join(', ') + (shown.length < arts.length ? ' …' : '');
      }); };
    // plain-language reasons for the frameworks, from the conflict context, the reported facts and each violation type
    const CTX = {iac: 'International armed conflict or occupation, so IHL applies through the four Geneva Conventions, Additional Protocol I (where ratified) and customary rules.',
      niac: 'Non-international armed conflict, so IHL applies through Common Article 3 of the Geneva Conventions, Additional Protocol II (where ratified and its threshold is met) and customary rules; the grave-breaches regime and Additional Protocol I do not apply.',
      mixed: 'Both international and non-international armed conflicts, so both sets of treaty rules are listed; which applies depends on the parties to this incident.',
      contested: 'Whether there is an armed conflict here is contested, so IHL and war-crimes provisions apply only if an armed conflict exists; human rights law applies either way.',
      unknown: 'Conflict classification not in the lookup, so IHL is listed only in case there is an armed conflict; human rights law applies either way.',
      none: 'No known armed conflict, so IHL and war crimes do not apply and human rights law governs.'};
    // law of the sea, for rows of the location lookup marked maritime (incidents in international waters)
    const SEA = ['UN Convention on the Law of the Sea (UNCLOS), Art. 87 (freedom of navigation on the high seas), Art. 92 (exclusive jurisdiction of the flag state) and Art. 110 (right of visit only on narrow grounds: piracy, slave trade, unauthorised broadcasting, a stateless or falsely flagged vessel), rules that are customary law, binding non-parties such as the United States',
      '1988 UN Convention against Illicit Traffic in Narcotic Drugs and Psychotropic Substances, Art. 17 (a suspected vessel may be boarded and searched with the flag state\u2019s consent, and the treaty provides for interdiction, not lethal force)',
      'ITLOS, M/V Saiga (No. 2), judgment of 1 July 1999, paras 155-156 (force in law enforcement at sea must be avoided where possible and, where unavoidable, must not go beyond what is reasonable and necessary, following the I\u2019m Alone and Red Crusader cases)',
      'UN Basic Principles on the Use of Force and Firearms by Law Enforcement Officials (1990), Principle 9 (lethal force only when strictly unavoidable to protect life)',
      'UN Human Rights Committee, General Comment 36 (2018), para. 63 (a state\u2019s duty to respect the right to life extends to people whose lives its military or other activities affect in a direct and reasonably foreseeable manner, including outside its territory)'];
    const SEA_WHY = 'The incident took place in international waters, so the law of the sea also applies: a vessel on the high seas is under the exclusive jurisdiction of its flag state, other states may stop or board it only on narrow grounds or with the flag state\u2019s consent, and drug-trafficking treaties provide for interdiction, not lethal strikes. Where the situation is law enforcement rather than armed conflict, force at sea must be avoided where possible and must not go beyond what is reasonable and necessary. The acting state\u2019s human rights obligations follow its use of force, including outside its territory (Human Rights Committee, General Comment 36, para. 63).';
    const HR = 'This is a case about speech, protest, association or the press, and nothing in the reports links it to the hostilities, so human rights law governs and the laws of war are not engaged.';
    const HR_FIRST = 'Nothing in the reports links this killing to the hostilities, so human rights law comes first: the state must protect people and investigate. IHL would apply only if the act is linked to an armed conflict.';
    // human-rights-only reasons for the civic types, used instead of the IHL-oriented ones when mode is 'hr'
    const HR_WHY = {'Persecution & repression': 'Repression of speech, protest, association or a group was reported. This engages freedom of expression, assembly and association and non-discrimination (ICCPR, Arts 2, 19, 21, 22 and 26) and, where widespread or systematic, the crime against humanity of persecution (Rome Statute, Art. 7(1)(h)).',
      'Attacks on journalists': 'A journalist was reportedly targeted for their work. Human rights law protects freedom of expression and of the press (ICCPR, Art. 19) and, where a journalist is harmed, the right to life and security; the state must protect journalists and investigate (UN Security Council Resolution 2222 (2015)).',
      'Arbitrary detention & disappearance': 'Detention without due process or an enforced disappearance was reported, engaging the right to liberty and to a fair trial (ICCPR, Arts 9 and 14) and the Convention on Enforced Disappearance.'};
    // the same for the other types, for incidents in a country at war that nothing links to that war (rows marked unlinked)
    const UNLINKED_WHY = {...HR_WHY,
      'Killing of civilians': 'People were reported killed or seriously hurt. Human rights law protects the right to life (ICCPR, Art. 6): state forces may use potentially lethal force only when strictly necessary to protect life, a death sentence is allowed only for the most serious crimes and after a fair trial, and the state must investigate killings.',
      'Executions': 'An execution, a death sentence or an unlawful killing was reported. A death sentence may be imposed only for the most serious crimes, which means intentional killing and never drug offences, and only after a fair trial (ICCPR, Arts 6 and 14; UN Human Rights Committee, General Comment 36, para. 35).',
      'Torture & ill-treatment': 'Torture or ill-treatment was reported. It is prohibited in all circumstances (ICCPR, Art. 7), and people in custody must be treated humanely (ICCPR, Art. 10).',
      'Abduction & hostage-taking': 'People were reported taken or held against their will, engaging the right to liberty and security (ICCPR, Art. 9).',
      'Slavery & trafficking': 'Slavery, forced labour or trafficking was reported, which human rights law prohibits (ICCPR, Art. 8; UN Trafficking Protocol). Enslavement can be a crime against humanity where it is part of a widespread or systematic attack on civilians (Rome Statute, Art. 7(1)(c)).',
      'Children involved': 'Children are reported among those affected, so their special protection is added (ICCPR, Art. 24; Convention on the Rights of the Child).'};
    const pick = (t, ctx) => String(t || '').replace(/\[iac: ([^|\]]*)\|niac: ([^\]]*)\]/g, (m0, a, b) => ctx === 'iac' ? a : (ctx === 'niac' || ctx === 'contested') ? b : a + '; or in a non-international conflict ' + b.replace(/^; /, ''));
    const why = (r, rows, c, mode) => {
      const s = [];
      const cx = CTX[c.context] || CTX.unknown;
      if (mode === 'hr') s.push(r.location + ': ' + (c.note ? c.note.replace(/\.$/, '') + '. ' : '') + (c.civic || HR));
      else s.push(r.location + ': ' + (c.note ? c.note.replace(/\.$/, '') + '. ' + cx.replace(/^[^,]*, so /, 'So ') : cx) + (mode === 'hr-first' ? ' ' + HR_FIRST : ''));
      const k = r.killed_min != null ? (r.killed_max != null && r.killed_max !== r.killed_min ? r.killed_min + '-' + r.killed_max : String(r.killed_min)) : null;
      const vic = Array.isArray(r.victims) ? r.victims.join(', ') : r.victims;
      const said = rows.some((x) => x.type === 'Statements & incitement') && String(r.types).split('; ').length === 1;
      const fact = [r.perpetrator && (said ? 'speaker ' : 'alleged perpetrator ') + r.perpetrator, vic && 'victims ' + vic, k && k + ' killed'].filter(Boolean);
      if (fact.length) s.push('Reported: ' + fact.join('; ') + '.');
      // a statement about children has no child victims of its own: say what it concerns instead
      const words = rows.some((x) => x.type === 'Statements & incitement');
      rows.forEach((x) => { let w = c.unlinked && UNLINKED_WHY[x.type] ? UNLINKED_WHY[x.type] : mode === 'hr' && HR_WHY[x.type] ? HR_WHY[x.type] : x.why;
        if (w && words && x.type === 'Children involved') w = w.replace('Children are reported among those affected', 'The statement concerns children');
        if (w && x.type === 'Children involved' && childRole(r) === 'place') w = w.replace('Children are reported among those affected, so their special protection is added', 'A school or another place for children was reportedly hit. This entry does not record children as present or hurt; the rules on their special protection are listed because of whom such a place serves');
        if (w) s.push(pick(w, c.context)); });
      if (c.maritime) s.push(SEA_WHY);
      const p = r.perpetrator ? (said ? 'The speaker, ' : 'The alleged perpetrator, ') + String(r.perpetrator).replace(/\.$/, '') + ',' : null;
      if (r.actor_type === 'state') s.push((p || 'The alleged perpetrator') + ' is a state actor, ' + (c.actor || 'so that state’s human rights treaty obligations apply directly') + (c.actor ? '' : mode === 'hr' || c.unlinked ? '.' : ', alongside IHL where there is an armed conflict.'));
      else if (r.actor_type === 'non-state') s.push((p || 'The alleged perpetrator') + ' is a non-state actor. ' + VW_NONSTATE(c.context));
      else if (r.category === 'violation' && 'actor_type' in r) s.push('The perpetrator is not identified, which matters for attribution and for whether IHL governs the act.');
      if (c.context !== 'none' && mode !== 'hr') s.push('The Rome Statute provisions indicate which international crimes the facts could amount to; ICC jurisdiction depends on the state concerned.');
      const cav = r.counterclaim || r.contested;
      if (cav) s.push('Caveat recorded: ' + String(cav).replace(/\.$/, '') + '. The reasoning depends on the reported facts being accurate.');
      if (r.cumulative) s.push('This is an aggregate or period report, so the frameworks describe the pattern rather than a single act.');
      return s.join(' ');
    };
    // Which war crimes list fits: 'iac', 'niac', or null (keep both) where the country's context does not settle it: another state's forces
    // acting in a country whose own conflict is non-international, or an armed group acting in an international one.
    const FOREIGN = {Afghanistan: /Pakistan/, Pakistan: /India|Afghan/, Iraq: /\bUS\b|United States|American|Israel|Turk|Iranian/, Ethiopia: /\bSudan|Eritrea/};
    const warKind = (r, ts, ctx) => {
      if (ctx === 'iac') return /^non.state$/.test(r.actor_type || '') && !/settle|Israeli/i.test(r.perpetrator || '') ? null : 'iac';
      if (ctx !== 'niac' && ctx !== 'contested') return null;
      return ts.includes('Use of force between states') || (r.actor_type === 'state' && FOREIGN[r.location] && FOREIGN[r.location].test(r.perpetrator || '')) ? null : 'niac';
    };
    const SYS = {africa: 'africa', europe: 'europe', americas: 'americas', arab: 'arab'};
    return incidents.filter((r) => r.category === 'violation').map((r) => {
      const ts = String(r.types || '').split('; ').filter(Boolean);
      const child = childRole(r);
      if (child) ts.push('Children involved');
      const rows = ts.map((t) => T.get(t)).filter(Boolean)
        // the child-specific war crimes cover acts such as recruitment, not words or damage to a school
        .map((x) => x.type === 'Children involved' && (child === 'place' || ts.includes('Statements & incitement')) ? {...x, icl: ''} : x);
      const sc = VW_SCOPED[r.location], c = (sc && (sc.linked(r, ts) ? sc.conflict : sc.otherwise)) || C.get(r.location) || {context: 'unknown', system: 'none', note: 'Location not in the lookup: check context'};
      const mode = window.VWCivicMode(ts.filter((t) => t !== 'Children involved'), r.killed_min > 0 || r.killed_max > 0, r.actor_type, c.context);
      const cihl = group(uniq(rows.map((x) => x.cihl))), iac = uniq(rows.map((x) => x.iac)), niac = uniq(rows.map((x) => x.niac));
      const tRefs = c.context === 'iac' ? iac : (c.context === 'niac' || c.context === 'contested') ? niac : c.context === 'none' ? [] : [...iac, ...niac]; // contested = whether a NIAC exists
      const treaty = group(tRefs);
      const ihlOn = c.context !== 'none' && mode !== 'hr';
      const cond = mode === 'hr-first' ? ' (only if the act is linked to an armed conflict)' : c.context === 'contested' || c.context === 'unknown' ? ' (if armed conflict)' : '';
      const ihrl = group(uniq(rows.map((x) => x.ihrl)));
      // Rome Statute Art. 8(2)(a)-(b) cover international conflicts, (c) and (e) non-international ones: list only those for this conflict
      const kind = warKind(r, ts, c.context), other = kind === 'iac' ? /^RS 8\(2\)\([ce]\)/ : kind === 'niac' ? /^RS 8\(2\)\([ab]\)/ : null;
      const icl = group(uniq(rows.map((x) => x.icl)).filter((x) => (ihlOn || !/^RS 8/.test(x)) && !(other && other.test(x)))); // no war crimes without an armed conflict
      let regional = SYS[c.system] ? group(uniq(rows.map((x) => x[SYS[c.system]]))) : [];
      if (c.system === 'americas-decl') regional = ['American Declaration of the Rights and Duties of Man (via IACHR)'];
      if (c.system === 'asean') regional = ['ASEAN Human Rights Declaration (non-binding)'];
      if (c.system === 'europe-lapsed') regional = ['European Convention on Human Rights (ECHR), only for acts before 16 Sep 2022'];
      const short = (a, n) => a.slice(0, n).join('; ') + (a.length > n ? ' …' : '');
      return {
        id: r.id, context: c.context, context_note: c.note || '', why: why(r, rows, c, mode), civic_mode: mode,
        ihl_short: ihlOn ? [group(uniq(rows.map((x) => x.cihl)), 4)[0], group(tRefs, 4)[0]].filter(Boolean).join('; ') + cond : mode === 'hr' ? 'Not engaged (not linked to the hostilities)' : c.unlinked ? 'Not applicable (not linked to the armed conflict)' : 'Not applicable (no armed conflict known)',
        ihrl_short: short(ihrl, 2) || '—',
        regional_short: regional.length ? short(regional, 2) : 'No binding regional treaty',
        sea: c.maritime ? SEA.join('; ') : '',
        ihl: ihlOn ? [...cihl, ...treaty].join('; ') + cond : '', icl: icl.join('; '), ihrl: ihrl.join('; '), regional: regional.join('; ') || 'No binding regional treaty'
      };
    });
  };

// Plain-language view of the legal panel: a one-line summary and the rules involved up front,
// with the full analysis folded away. Built only from the incident's types and its conflict context.
window.VWLegalView = (() => {
  const RULES = {
    force: ['Ban on the use of force', 'States must not threaten or use force against another state\u2019s territorial integrity or political independence, or in any other way inconsistent with the UN\u2019s purposes (UN Charter, Art. 2(4)).'],
    selfdefence: ['Limits of self-defence', 'A state may defend itself if an armed attack occurs, and must report it to the Security Council immediately (UN Charter, Art. 51). The force must also be necessary and proportionate (customary law; International Court of Justice, Nicaragua v. United States, 1986). Some states accept self-defence against an imminent attack, which is contested; force against a more distant threat is not generally accepted as lawful.'],
    council: ['Security Council authorisation', 'The Security Council can authorise force to maintain or restore international peace and security (UN Charter, Art. 42).'],
    distinction: ['Distinction', 'Forces must tell civilians apart from fighters, and may only attack fighters and military targets.'],
    proportionality: ['Proportionality', 'An attack is unlawful if the expected harm to civilians is excessive compared with the military advantage expected.'],
    precautions: ['Precautions in attack', 'Forces must take all feasible steps to avoid or minimise harm to civilians, such as checking targets and giving warnings.'],
    life: ['Right to life', 'No one may be arbitrarily killed, and states must investigate unlawful killings.'],
    medical: ['Protection of medical and aid work', 'Hospitals, medical staff, patients and aid workers must be respected and protected.'],
    torture: ['Ban on torture', 'Torture and cruel or degrading treatment are forbidden in all circumstances, with no exceptions.'],
    sexual: ['Ban on sexual violence', 'Rape and other sexual violence are forbidden in all circumstances, and can be war crimes or crimes against humanity.'],
    trial: ['Fair trial', 'No one may be punished or executed without a fair trial by an independent court.'],
    liberty: ['Right to liberty', 'No one may be detained arbitrarily; detainees must be able to challenge their detention before a judge.'],
    hostages: ['Ban on hostage-taking', 'Taking hostages and abducting civilians are forbidden.'],
    starvation: ['Ban on starving civilians', 'Starving civilians is forbidden, and aid for civilians in need must be allowed through.'],
    journalists: ['Protection of journalists', 'Journalists are civilians, and states must protect them and their freedom to report.'],
    expression: ['Free expression and assembly', 'People have the right to speak, report, protest and organise peacefully.'],
    displacement: ['Ban on forced displacement', 'Civilians must not be forcibly moved from their homes except, temporarily, for their own safety.'],
    property: ['Protection of civilian property', 'Homes and other civilian property must not be attacked or destroyed without military necessity.'],
    atrocity: ['Genocide and crimes against humanity', 'Mass killings aimed at a group, or widespread attacks on civilians, are among the gravest international crimes.'],
    sea: ['Law of the sea', 'On the high seas a vessel is under its flag state\u2019s jurisdiction; other states may stop it only on narrow grounds or with that state\u2019s consent, and any force must be unavoidable, reasonable and necessary.'],
    slavery: ['Ban on slavery and forced labour', 'No one may be held in slavery or servitude, trafficked, or made to do forced labour; enslavement and sexual slavery can be war crimes or crimes against humanity.'],
    incitement: ['Ban on incitement to violence', 'States must prohibit advocacy of hatred that incites violence. Whether a statement crosses that line depends on its context, speaker, intent, content, reach and the likelihood of harm.'],
    children: ['Special protection of children', 'Children are entitled to special protection, including from recruitment and attacks on schools.']
  };
  // per type: rules for an armed conflict, rules otherwise, and the plain clause for each
  const TYPE = {
    'Air / drone / artillery strike': [['distinction', 'proportionality', 'precautions'], ['life'], 'civilians must not be targeted, and attacks must not cause excessive harm to them', 'force must not be used against people unless strictly necessary to protect life'],
    'Killing of civilians': [['distinction', 'life'], ['life'], 'civilians must not be targeted or deliberately killed', 'no one may be arbitrarily killed, and killings must be investigated'],
    'Attacks on healthcare & aid': [['medical', 'distinction'], ['medical', 'life'], 'hospitals, medical staff and aid workers must be protected', 'health workers and patients must be protected'],
    'Mass atrocity / genocide': [['atrocity', 'distinction'], ['atrocity', 'life'], 'the gravest crimes against civilians are forbidden absolutely', 'the gravest crimes against civilians are forbidden absolutely'],
    'Sexual & gender-based violence': [['sexual'], ['sexual'], 'sexual violence is forbidden in all circumstances', 'sexual violence is forbidden in all circumstances'],
    'Slavery & trafficking': [['slavery'], ['slavery'], 'no one may be enslaved, trafficked or made to do forced labour', 'no one may be enslaved, trafficked or made to do forced labour'],
    'Torture & ill-treatment': [['torture'], ['torture'], 'no one may be tortured or ill-treated', 'no one may be tortured or ill-treated'],
    'Executions': [['trial', 'life'], ['trial', 'life'], 'no one may be executed without a fair trial', 'no one may be executed without a fair trial'],
    'Abduction & hostage-taking': [['hostages', 'liberty'], ['liberty'], 'taking hostages and abducting civilians are forbidden', 'no one may be abducted or detained arbitrarily'],
    'Starvation & siege': [['starvation'], ['starvation'], 'starving civilians is forbidden and aid must be let through', 'people must not be deprived of food and aid'],
    'Attacks on journalists': [['journalists', 'distinction'], ['journalists', 'expression'], 'journalists are civilians and must be protected', 'journalists must be protected and free to report'],
    'Arbitrary detention & disappearance': [['liberty'], ['liberty'], 'people must not be detained arbitrarily or made to disappear', 'people must not be detained arbitrarily or made to disappear'],
    'Forced displacement': [['displacement'], ['displacement'], 'civilians must not be forced from their homes', 'people must not be forced from their homes'],
    'Destruction of property': [['property'], ['property'], 'civilian homes and property must be protected', 'homes and property must not be destroyed arbitrarily'],
    'Persecution & repression': [['expression'], ['expression'], 'people may not be persecuted for who they are or what they say', 'people have the right to speak, protest and organise peacefully'],
    'Statements & incitement': [['incitement', 'distinction'], ['incitement', 'life'], 'calling for or justifying violence against civilians may amount to incitement', 'calling for or justifying violence against people may amount to incitement']
  };
  // The law on when a state may use force at all. It comes before the laws of war, which govern how force is used.
  const FORCE = 'Use of force between states';
  const FORCE_LAW = ['UN Charter, Art. 2(4) (ban on the threat or use of force against another state)', 'UN Charter, Art. 51 (self-defence if an armed attack occurs, reported immediately to the Security Council)',
    'UN Charter, Arts 39 and 42 (force authorised by the Security Council)', 'International Court of Justice, Nicaragua v. United States (1986) (self-defence must be necessary and proportionate)',
    'International Court of Justice, Oil Platforms (Iran v. United States) (2003) (a state relying on self-defence must show that it was the victim of an armed attack)',
    'UN General Assembly Resolution 2625 (1970) (principles of friendly relations between states)', 'UN General Assembly Resolution 3314 (1974) (definition of aggression)'];
  // What the entry itself records about the legal basis given: the clause of its caveat that mentions one, so it follows every update.
  const basis = (t) => { const c = String(t || '').split(/;\s+|:\s+|\.\s+(?=[A-Z])/).find((x) => /legal (basis|justification)/i.test(x));
    return c ? c.trim().replace(/\.$/, '') : ''; };
  const node = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  return (r, L) => {
    const force = (r.types || []).includes(FORCE);
    const types = (r.types || []).filter((t) => TYPE[t]), ctx = L.code || 'unknown';
    const k0 = r.killed || [], mode = window.VWCivicMode ? window.VWCivicMode(types, k0[0] > 0 || k0[1] > 0, r.actor_type, ctx) : null;
    // a civic-space case not linked to the fighting is read as a human rights case, whatever the country's conflict context
    const war = !mode && (ctx === 'iac' || ctx === 'niac' || ctx === 'mixed'), maybe = !mode && (ctx === 'contested' || ctx === 'unknown');
    const keys = [], clauses = [];
    const ORDER = ['Mass atrocity / genocide', 'Slavery & trafficking', 'Sexual & gender-based violence', 'Executions', 'Torture & ill-treatment', 'Air / drone / artillery strike', 'Killing of civilians', 'Attacks on healthcare & aid', 'Attacks on journalists', 'Abduction & hostage-taking', 'Arbitrary detention & disappearance', 'Starvation & siege', 'Persecution & repression', 'Forced displacement', 'Destruction of property', 'Statements & incitement'];
    const strike = types.includes('Air / drone / artillery strike');
    ORDER.filter((t) => types.includes(t)).forEach((t) => { const [w, p, cw, cp] = TYPE[t]; (war || maybe ? w : p).forEach((k) => { if (!keys.includes(k)) keys.push(k); });
      if (strike && t === 'Killing of civilians') return; // the strike clause already covers it
      const c = war ? cw : cp; if (!clauses.includes(c)) clauses.push(c); });
    if (force) keys.unshift('force', 'selfdefence', 'council');
    if (L.sea) keys.splice(Math.min(keys.length, 2), 0, 'sea');
    if ((r.grave_violations || []).length || r.children) keys.push('children');
    if (war && !keys.includes('life') && keys.length < 4) keys.push('life');
    const civic = types.length && types.every((t) => ['Arbitrary detention & disappearance', 'Persecution & repression', 'Attacks on journalists'].includes(t)) && !((r.killed || [])[1] > 0 || (r.killed || [])[0] > 0);
    const law = mode === 'hr-first' ? 'human rights law and, only if the act is linked to an armed conflict, the laws of war' : civic && !war ? 'human rights law' : war ? 'the laws of war and human rights law' : maybe ? 'human rights law and, if there is an armed conflict, the laws of war' : 'human rights law';
    const g = node('div', 'legal');
    g.append(node('div', 'sub', 'What the law says (not a legal finding)'));
    // A statement that only defends a war or an army's conduct: the entry's own note decides. Unless that note says the
    // words "may amount to incitement", the panel does not suggest it either, and lists no crimes or treaty articles.
    if (types.length === 1 && types[0] === 'Statements & incitement' && !/may amount to incitement/i.test(r.disputed || '')) {
      g.append(node('p', 'plain', 'This entry records a public statement, not an attack. It does not suggest that the statement itself broke the law.'));
      return g;
    }
    if (force) {
      g.append(node('p', 'plain', 'The UN Charter bans a state from using force against another state, with two exceptions: self-defence if an armed attack occurs, or authorisation by the Security Council. If the reports are accurate, this could breach that ban unless one of them applies.'));
      const b = basis(r.disputed);
      if (b) g.append(node('p', 'plain', 'Recorded so far: ' + b + '.'));
      g.append(node('p', 'plain', 'Separately, ' + law + (law.includes(' and') ? ' govern' : ' governs') + ' how force is used' + (clauses.length ? ': ' + clauses.slice(0, 2).join('; ') + '.' : '.')));
    } else g.append(node('p', 'plain', 'If the reports are accurate, this could breach ' + (L.sea ? (law.startsWith('human rights law') ? law.replace('human rights law', 'human rights law, the law of the sea') : law + ' and the law of the sea') : law) + (clauses.length ? ': ' + clauses.slice(0, 2).join('; ') + '.' : '.')));
    if (keys.length) {
      const row = node('div', 'rules'), tip = node('p', 'rule-tip'); tip.hidden = true; let on = null;
      keys.slice(0, force ? 7 : 5).forEach((k) => { const [name, text] = RULES[k]; const b = node('button', 'rule', name); b.type = 'button'; b.setAttribute('aria-expanded', 'false');
        b.onclick = () => { const open = on !== b; if (on) on.setAttribute('aria-expanded', 'false'); on = open ? b : null; tip.hidden = !open; tip.textContent = open ? name + ': ' + text : ''; b.setAttribute('aria-expanded', String(open)); };
        row.append(b); });
      g.append(row, tip);
    }
    const d = node('details', 'legal-more'); d.append(node('summary', null, 'Full legal analysis'));
    [['Use of force between states', force ? FORCE_LAW.join('; ') : ''], ['International humanitarian law (IHL)', L.ihl || (mode === 'hr' ? 'Not engaged: nothing in the reports links this to the hostilities, so human rights law governs' : /nothing in the reports links this incident/.test(L.context || '') ? 'Not applicable: nothing in the reports links this to the armed conflict, so human rights law governs' : /not about how that war is fought/.test(L.context || '') ? 'Not applicable: this is not about how the war is fought, so human rights law governs' : 'Not applicable (no armed conflict known)')], ['International criminal law', L.icl], ['International human rights law', L.ihrl], ['Law of the sea', L.sea], ['Regional human rights law', L.regional]].forEach(([a, v]) => {
      if (!v) return; const x = node('div'); x.append(node('b', null, a)); const u = node('ul', 'refs'); String(v).split('; ').forEach((s) => u.append(node('li', null, s))); x.append(u); d.append(x); });
    if (L.why) { const x = node('div', 'why'); x.append(node('b', null, 'Why these frameworks')); x.append(node('p', null, L.why)); d.append(x); } else if (L.context) d.append(node('div', 'sub', L.context));
    g.append(d);
    return g;
  };
})();
