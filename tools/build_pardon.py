#!/usr/bin/env python3
"""Write data/pardon.js for pardon.html and the "Pardon cases only" filter.

Run after build_data.py and build_mob.py. The candidates and their order come from the cards in pardon.html.
The other cases come from the register: every rape or attempted rape case in the pardon review, and the
robbery cases below, where newspaper reports say that no one died."""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ROBBERY = ['anat-18990915-51155-01', 'anat-19120621-51033-01', 'anat-19150108-51101-01',
           'anat-19150430-51183-01', 'anat-19150910-51181-01']


def load(name):
    s = (ROOT / 'data' / name).read_text()
    return json.loads(s[s.index('{'):s.rindex('}') + 1])


def offense(text):
    return {'Attempted Rape-Robbery': 'Attempted rape and robbery', 'Rape-Robbery': 'Rape and robbery'}.get(text, text.capitalize())


people = {e['id']: e for e in load('site-data.js')['executions']}
threatened = {p[0] for p in load('mob.js')['people'] if isinstance(p, list) and p and p[0] in people}
page = (ROOT / 'pardon.html').read_text()
candidates = re.findall(r'data-candidate="([\w-]+)"', page)
cases = [e for e in people.values() if e.get('pardon_review') or e['id'] in ROBBERY]
assert all(people[i]['crime'] == 'Robbery' and not people[i].get('pardon_review') for i in ROBBERY)
assert all(e['race'] == 'Black' and 'urder' not in e['crime'] for e in cases)
assert len(candidates) == len(set(candidates)) and set(candidates) <= {e['id'] for e in cases if not e.get('pardoned')}

rows = []
for e in sorted(cases, key=lambda e: (e['date'], e['name'])):
    t = e.get('trial') or {}
    days = t.get('days')
    notes = []
    if t.get('threat') or (e['id'] in ROBBERY and e['id'] in threatened):
        notes.append('Mob or threat reported')
    if days and days <= 4:
        notes.append('Tried the day after arrest' if days == 1 else f'Tried {days} days after arrest')
    rows.append({'id': e['id'], 'name': e['name'], 'date': e['date'], 'county': e['county'], 'crime': offense(e['crime']),
                 'note': ' · '.join(notes), 'pardoned': int(bool(e.get('pardoned')))})
counts = {'candidates': len(candidates), 'open': sum(not r['pardoned'] for r in rows), 'pardoned': sum(r['pardoned'] for r in rows),
          'threat': sum(bool((e.get('trial') or {}).get('threat')) for e in cases if e.get('pardon_review'))}
(ROOT / 'data' / 'pardon.js').write_text('window.GTD_PARDON = ' + json.dumps(
    {'counts': counts, 'candidates': candidates, 'cases': rows}, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('pardon:', counts)
home = (ROOT / 'index.html').read_text()
for key in ('candidates', 'open', 'pardoned'):
    if f'<b>{counts[key]}</b>' not in home:
        print('To look at: the count of', key, 'on the home page is not', counts[key])
