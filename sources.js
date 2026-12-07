// Source-type labels for the "Original reports" lists: looks up each link's domain in sources.json.
// Used by index.html and archive.html; the Worker's incident pages read the same file.
// Exposes window.VWSources: load() fetches the table once, tag(url) returns a <span> label (or null before loading).
(() => {
  let table = null;
  const host = (u) => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { return ''; } };
  // a subdomain inherits its parent's type: m.youtube.com -> youtube.com, en.prothomalo.com -> prothomalo.com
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
  function typeOf(u) {
    if (!table) return null;
    const p = host(u).split('.');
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
  function tag(u) {
    const t = typeOf(u); if (!t) return null;
    const s = document.createElement('span'); s.className = 'srct srct-' + t.key; s.textContent = t.label; s.title = t.note; return s;
  }
  function load() { return fetch('/sources.json').then((r) => r.ok ? r.json() : null).then((j) => { if (j && j.domains && j.types) table = j; return table; }).catch(() => null); }
  window.VWSources = {load, typeOf, tag};
})();
