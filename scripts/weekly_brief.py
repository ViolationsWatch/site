"""Weekly brief for the Violations Watch newsletter.

Builds the email from data.json (incidents first reported in the 7 days up to now) and, when BUTTONDOWN_API_KEY is
set, saves it in Buttondown as a DRAFT. Nothing is ever sent from here: Sara reviews the draft and sends it herself.
Run by .github/workflows/weekly-brief.yml every Friday morning, or by hand: python3 scripts/weekly_brief.py [data.json] [preview.html]
Light, table-based layout with inline styles so it displays the same in Gmail, Outlook and Apple Mail. It is sent to
Buttondown in Markdown mode, which keeps the HTML as written (Fancy mode re-converts it and drops the styling).
"""
import json, datetime, collections, html, sys, os, urllib.request, urllib.error
data = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'data.json'))['incidents']
END = datetime.datetime.now(datetime.timezone.utc); START = END - datetime.timedelta(days=7)
def when(i): return datetime.datetime.fromisoformat(i['first_reported'].replace('Z', '+00:00'))
wk = [i for i in data if START <= when(i) <= END]
pri = collections.Counter(i['priority'] for i in wk)
countries = {i['location'] for i in wk}
kids = sum(1 for i in wk if i.get('children'))
killed = lambda i: (i.get('killed') or [0])[0] or 0
crit = sorted([i for i in wk if i['priority'] == 'Critical'], key=lambda i: -killed(i))
high = sorted([i for i in wk if i['priority'] == 'High'], key=lambda i: -killed(i))[:6]
top = collections.Counter(i['location'] for i in wk).most_common(6)
E = html.escape
def cut(s, n):
    if s.endswith(')') and ' (' in s: s = s[:s.rfind(' (')]   # drop the trailing source list, e.g. "(Middle East Eye, AFP)" 
    return s if len(s) <= n else s[:n].rsplit(' ', 1)[0] + '…'
def dt(i):
    d = i.get('incident_date') or i['first_reported'][:10]
    try: return datetime.date.fromisoformat(d).strftime('%-d %b')
    except Exception: return datetime.date.fromisoformat(d + '-01').strftime('%b %Y') if len(d) == 7 else 'date unclear'
def place(i): return E(', '.join(p for p in [i.get('place'), i['location']] if p))
STATUS = {'lead': 'Unverified lead', 'confirmed': 'Confirmed by several sources'}
def status(i): return 'Verified' if i.get('verification') == 'verified' else STATUS.get(i['status'], 'Lead')
URL = lambda i: f"https://violationswatch.org/i/{i['id']}/?utm_source=newsletter"
SANS = "'Source Sans 3',Arial,Helvetica,sans-serif"; SERIF = "'Source Serif 4',Georgia,'Times New Roman',serif"; MONO = "'IBM Plex Mono',Consolas,Menlo,monospace"
def card(i):
    col = '#7f1d16' if i['priority'] == 'Critical' else '#c2412a'
    return f'''<tr><td style="padding:0 0 14px 0"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ffffff;border:1px solid #d3e1ee;border-left:4px solid {col};border-radius:6px">
<tr><td style="padding:16px 18px">
<div style="font-family:{MONO};font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:{col};font-weight:600">{E(i['priority'])} · {place(i)} · {dt(i)}</div>
<div style="font-family:{SERIF};font-size:18px;line-height:1.35;color:#13233a;margin:6px 0 8px">{E(cut(i['headline'], 190))}</div>
<div style="font-family:{SANS};font-size:13px;color:#4f6075">{status(i)} · {i.get('sources', '')} sources · <a href="{URL(i)}" style="color:#1b5c96;font-weight:600;text-decoration:none">Sources and archived copies →</a></div>
</td></tr></table></td></tr>'''
rows = ''.join(card(i) for i in crit)
highrows = ''.join(f'''<tr><td style="padding:10px 0;border-top:1px solid #d3e1ee;font-family:{SANS};font-size:15px;line-height:1.45;color:#13233a">
<span style="font-family:{MONO};font-size:11px;color:#4f6075">{place(i)} · {dt(i)}</span><br>
<a href="{URL(i)}" style="color:#13233a;text-decoration:none">{E(cut(i['headline'], 150))}</a></td></tr>''' for i in high)
where = ' · '.join(f'{E(c)} {n}' for c, n in top)
period = f"{(START + datetime.timedelta(days=1)).strftime('%-d')}–{END.strftime('%-d %B %Y')}"
pre = f"{len(wk)} incidents in {len(countries)} countries this week, {pri['Critical']} critical. Leads from open sources, not findings."
doc = f'''<!-- buttondown-editor-mode: plaintext -->
<div style="display:none;max-height:0;overflow:hidden;opacity:0">{E(pre)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eaf2f9"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px">

<tr><td style="background:#0b1a2c;border-radius:8px 8px 0 0;padding:26px 28px 24px">
<div style="font-family:Arial,Helvetica,sans-serif;font-weight:800;font-size:14px;letter-spacing:.08em;color:#e6eef7"><img src="https://violationswatch.org/apple-touch-icon.png" width="24" height="24" alt="" style="vertical-align:middle;border-radius:5px;margin-right:8px">VIOLATIONS WATCH</div>
<div style="font-family:{MONO};font-size:12px;letter-spacing:.08em;color:#f0c46b;text-transform:uppercase;margin-top:22px">Weekly brief · {period}</div>
<div style="font-family:{SERIF};font-size:28px;line-height:1.25;color:#ffffff;margin-top:8px">{len(wk)} incidents in {len(countries)} countries and territories</div>
<div style="font-family:{SANS};font-size:15px;line-height:1.5;color:#9fb2c8;margin-top:10px">{pri['Critical']} critical and {pri['High']} high priority · {kids} involving children</div>
</td></tr>

<tr><td style="background:#fff6e0;border-left:1px solid #e8c46a;border-right:1px solid #e8c46a;border-bottom:1px solid #e8c46a;padding:12px 28px;font-family:{SANS};font-size:13px;line-height:1.5;color:#5a4400">
<b>These are leads from open sources, not findings.</b> Each entry records what was reported, by whom and when. Check the sources before relying on it.</td></tr>

<tr><td style="padding:26px 0 4px"><div style="font-family:{MONO};font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#4f6075;padding:0 2px 12px">Critical this week</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0">{rows}</table></td></tr>

<tr><td style="background:#ffffff;border:1px solid #d3e1ee;border-radius:6px;padding:20px 22px">
<div style="font-family:{MONO};font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#4f6075;padding-bottom:8px">Also high priority</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0">{highrows}</table>
<div style="font-family:{SANS};font-size:14px;color:#4f6075;padding-top:12px">Most incidents this week: {where}</div>
</td></tr>

<tr><td align="center" style="padding:26px 0 8px">
<a href="https://violationswatch.org/?utm_source=newsletter" style="display:inline-block;background:#1b5c96;color:#ffffff;font-family:{SANS};font-size:16px;font-weight:600;text-decoration:none;padding:13px 26px;border-radius:6px">Open the full log</a>
<div style="font-family:{SANS};font-size:13px;color:#4f6075;margin-top:10px">Every entry links to its original reports and, where possible, archived copies.</div></td></tr>

<tr><td style="padding:22px 6px 8px;border-top:1px solid #b9cde0;font-family:{SANS};font-size:12px;line-height:1.6;color:#4f6075">
You are receiving this because you signed up at violationswatch.org. We keep only your email address and the date you signed up, and use them only to send these emails.<br>
<a href="https://violationswatch.org/methodology?utm_source=newsletter" style="color:#1b5c96">How we work</a> · Reply to this email to reach us.<br>
Violations Watch · OSINT for Human Rights · violationswatch@proton.me</td></tr>

</table></td></tr></table>'''

# Markdown mode: no blank lines or indented lines inside the HTML, so Markdown never breaks it into paragraphs or code blocks
doc = '\n'.join(l.strip() for l in doc.splitlines() if l.strip())
subject = f"Weekly brief, {period}: {len(wk)} incidents in {len(countries)} countries"
out = sys.argv[2] if len(sys.argv) > 2 else 'weekly-brief-preview.html'
open(out, 'w').write(doc)
print(subject); print(pre)
key = os.environ.get('BUTTONDOWN_API_KEY', '').strip()
if not key:
    print('No BUTTONDOWN_API_KEY: preview written to', out, '(no draft created)'); sys.exit(0)
req = urllib.request.Request('https://api.buttondown.com/v1/emails', method='POST',
    data=json.dumps({'subject': subject, 'body': doc, 'status': 'draft'}).encode(),
    headers={'Authorization': 'Token ' + key, 'Content-Type': 'application/json'})
try:
    with urllib.request.urlopen(req, timeout=60) as r:
        j = json.load(r); print('Draft created in Buttondown:', j.get('id'), '(status', j.get('status'), ')')
except urllib.error.HTTPError as e:
    print('Buttondown refused the draft: HTTP', e.code, e.read().decode()[:500]); sys.exit(1)
