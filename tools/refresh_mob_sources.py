"""Refresh newspaper references from tools/mob-effects.csv after building article data.

For changes to the people, threat events or counts, run build_mob.py first.
"""
from pathlib import Path
import csv
import json
import re
from datetime import date

root = Path(__file__).resolve().parents[1]
data = root / 'data'


def unpack(path, variable):
    prefix, body = path.read_text(encoding='utf-8').split(f'window.{variable} = ', 1)
    return prefix, json.loads(body.strip().removesuffix(';'))


mob = data / 'mob.js'
prefix, records = unpack(mob, 'GTD_MOB')
articles = {a['id']: a for a in unpack(data / 'site-data.js', 'GTD_DATA')[1]['articles']}
table = data / 'mob-effects.csv'
with table.open(encoding='utf-8-sig', newline='') as f:
    rows = list(csv.DictReader(f))
people = {r['execution_id']: r['name'] for r in rows}


def citation(key):
    article = articles[key]
    day = date.fromisoformat(article['date'])
    return f"{article['paper'].split(' (')[0]}, {day:%B} {day.day}, {day.year}"


effects = {}
labels = {}
with (root / 'tools/mob-effects.csv').open(encoding='utf-8', newline='') as f:
    for item in csv.DictReader(f):
        eid, kind, source = (item[k] for k in ['execution_id', 'kind', 'source'])
        if (people.get(eid) != item['name'] or kind not in list(rows[0])[5:] or
                kind in effects.setdefault(eid, {}) or not source):
            raise ValueError(item)
        effects[eid][kind] = source
        for key in source.split('; '):
            if re.fullmatch('[AH][0-9]{4}', key):
                labels[key] = citation(key)
threats = records['threat']
for threat in (threats.values() if isinstance(threats, dict) else threats):
    if isinstance(threat, dict) and threat.get('art'):
        labels[threat['art']] = citation(threat['art'])
records['effects'] = effects
records['citations'] = labels
mob.write_text(prefix + 'window.GTD_MOB = ' + json.dumps(records, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
with table.open('w', encoding='utf-8-sig', newline='') as f:
    writer = csv.DictWriter(f, rows[0].keys())
    writer.writeheader()
    for row in rows:
        for kind in list(row)[5:]:
            row[kind] = effects.get(row['execution_id'], {}).get(kind, '')
        writer.writerow(row)
