#!/usr/bin/env python3
"""Write data/due.js and the two due process downloads from the "Due process" tab of the comprehensive master.

    python3 tools/build_due.py MASTER.xlsx

The tab has one row for each fact that a source reports about a trial. README, "Juries, lawyers and time", lists the facts and
the values. To add a case, add a row to the tab. tools/due-sources.csv gives the label and link of each source that is not a newspaper
article on the site. Run this after tools/build_data.py.
"""
import collections, csv, datetime, json, pathlib, re, statistics, sys

from openpyxl import load_workbook

from credits import neutral

ROOT = pathlib.Path(__file__).resolve().parent.parent
MONTHS = 'January February March April May June July August September October November December'.split()
DAY = r'\d{4}-\d\d-\d\d'
FACTS = {  # the words in the sheet: (key, the values it accepts)
    'Black jurors': ('jury', r'yes|no'),
    'Minutes the jury was out': ('minutes', r'\d+(\.\d+)?'),
    'When the lawyer came': ('lawyer', {'No lawyer': 'none', 'Day of the trial': 'day', 'One to three days before': 'days', 'About a week before': 'week'}),
    'Who provided the lawyer': ('counsel', {'Appointed by the court': 'appointed', 'Hired': 'retained', 'Named, provider not stated': 'had'}),
    'Plea': ('plea', r'guilty|not guilty|changed'),
    'Accused testified': ('testified', r'yes|no'),
    'Tried without a jury': ('bench', r'yes'),
    'Earlier juries that could not agree': ('hung', r'[1-9]'),
    'New trial granted': ('newtrial', r'yes'),
    'Asked for more time': ('delay', r'granted|refused'),
    'Asked to move the trial or bring in outside jurors': ('venue', r'granted|refused'),
    'Crime and first day of trial': ('trial', DAY + '/' + DAY),
    'Date of the alleged crime': ('began', DAY),
}
WORDS = {key: {v: k for k, v in values.items()} for key, values in FACTS.values() if isinstance(values, dict)}
# The register says white. A newspaper of January 16, 1889 calls him Black. He is left out of the comparisons by race.
RACE_IN_DOUBT = {'anat-18910421-51540-01'}


def table(path):
    with open(ROOT / path, encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))


def rows(path):
    lines = load_workbook(path, read_only=True, data_only=True)['Due process'].iter_rows(values_only=True)
    head = [str(x or '') for x in next(lines)]
    for n, line in enumerate(lines, 2):
        r = {h: '' if v is None else neutral(str(v).strip()) for h, v in zip(head, line) if h}
        if r.get('Execution ID'):
            yield n, r


def main(master):
    people = {r['id']: r for r in table('data/executions.csv')}
    articles = {r['id']: r for r in table('data/articles.csv')}
    other = {r['id']: r for r in table('tools/due-sources.csv')}
    appeals = {r['eid'] for r in table('data/appeals.csv')}
    papers = table('data/court.csv')
    date = datetime.date.fromisoformat
    cases, sources, facts = {}, {}, []
    for n, r in rows(master):
        stop = lambda why: sys.exit(f"Due process tab, row {n} ({r['Name']}): {why}")
        x, (key, values) = r['Execution ID'], FACTS.get(r['Fact'], ('', None))
        if x not in people or people[x]['name'] != r['Name']:
            stop('the ID and the name do not match the register')
        if not key:
            stop(f"unknown fact {r['Fact']!r}")
        value = values.get(r['Value']) if isinstance(values, dict) else r['Value'] if re.fullmatch(values, r['Value']) else None
        if value is None:
            stop(f"{r['Value']!r} is not a value for {r['Fact']!r}")
        cited = [s.strip() for s in r['Source'].split(';') if s.strip()]
        if not cited:
            stop('no source')
        for s in cited:
            a = articles.get(s)
            if s in other:
                sources[s] = [other[s]['label'], other[s]['url']]
            elif a and a['text']:
                y, m, d = map(int, a['date'].split('-'))
                sources[s] = [f"{re.sub(r' *[(].*', '', a['paper'])}, {MONTHS[m - 1]} {d}, {y}" + (f", {'pp' if re.search('[,-]', a['page']) else 'p'}. {a['page']}" if a['page'] else ''), 'index.html#news-' + s]
            else:
                stop(f'no source called {s}')
        said, plain = r['Wording in the source'], lambda t: t.replace('"', '“').replace('”', '“')
        # A quotation comes from a cited article, or from this person's court papers when one of those is cited.
        texts = [articles[s]['text'] for s in cited if s in articles]
        if any('#court-' in other[s]['url'] for s in cited if s in other):
            texts += [p['text'] for p in papers if p['eid'] == x]
        if said and not any(plain(said) in plain(t) for t in texts):
            stop('the wording is not in the article')
        e = people[x]
        c = cases.setdefault(x, {'id': x, 'name': e['name'], 'sort': e['sort'], 'date': e['date'], 'race': e['race'], 'crime': e['crime']})
        if key in c:
            stop('the same fact is recorded twice')
        fact = {'v': float(value) if key == 'minutes' else value, 'n': r['Note shown on the site'], 's': cited}
        end = date(e['date'])
        if key == 'trial':
            a, b = map(date, value.split('/'))
            if not a <= b < end:
                stop('the dates are out of order')
            fact.update(crime=str(a), trial=str(b), wait=(b - a).days, left=(end - b).days, total=(end - a).days)
        elif key == 'began':
            if not date(value) < end:
                stop('the dates are out of order')
            fact.update(total=(end - date(value)).days)
        c[key] = fact
        facts.append([x, e['name'], e['date'], e['race'], e['crime'], r['Fact'], r['Value'], r['Note shown on the site'], said,
                      '; '.join(sources[s][0] for s in cited), '; '.join(sources[s][1] if sources[s][1].startswith('http') else 'https://kevinhegg.github.io/VirginiasExecuted/' + sources[s][1] for s in cited)])
    cases = sorted(cases.values(), key=lambda c: (c['date'], c['sort']))
    # Comparisons before 1933. A killing with a rape counts as a murder.
    kill = lambda crime: 'urder' in crime
    rape = lambda crime: not kill(crime) and 'Rape' in crime
    group = {'black': lambda e: kill(e['crime']) and e['race'] == 'Black', 'white': lambda e: kill(e['crime']) and e['race'] == 'White', 'rape': lambda e: rape(e['crime'])}
    known = [dict(c, total=(c.get('trial') or c['began'])['total']) for c in cases if ('trial' in c or 'began' in c) and '1880' <= c['date'] < '1933' and c['id'] not in RACE_IN_DOUBT]
    pace = {}
    for g, test in group.items():
        days = sorted(c['total'] for c in known if test(c))
        pace[g] = {'n': len(days), 'median': statistics.median(days), 'in60': sum(d <= 60 for d in days), 'low': days[0], 'high': days[-1]}
    heard = {}
    for g, test in group.items():
        pool = [e for e in people.values() if '1880' <= e['date'] < '1933' and test(e) and e['id'] not in RACE_IN_DOUBT]
        heard[g] = {'n': len(pool), 'yes': sum(e['id'] in appeals for e in pool)}
    # Who went to the Board or a school between its first law and the law that let a family claim an executed person (1884 to March 1908).
    board = {}
    for g in ('Black', 'White'):
        pool = [e['status'] for e in people.values() if '1884-01-28' <= e['date'] < '1908-03-14' and e['race'] == g and e['id'] not in RACE_IN_DOUBT]
        board[g.lower()] = {'yes': pool.count('Yes'), 'n': pool.count('Yes') + pool.count('No')}
    out = {'all': sum(e['date'] >= '1880' for e in people.values()), 'facts': len(facts), 'pace': pace, 'appeals': heard, 'board': board, 'cases': cases, 'sources': sources}
    (ROOT / 'data/due.js').write_text('/* Juries, lawyers, pleas, requests and dates in each case. Generated by tools/build_due.py. Do not edit by hand. */\n'
        'window.GTD_DUE = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
    with open(ROOT / 'data/due-process-facts.csv', 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f)
        w.writerow(['Execution ID', 'Name', 'Executed', 'Race (recorded)', 'Offense', 'Fact', 'Value', 'Note', 'Wording in the source', 'Source', 'Link'])
        w.writerows(facts)
    with open(ROOT / 'data/due-process.csv', 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f)
        keys = [k for k, _ in FACTS.values() if k not in ('trial', 'began')]
        w.writerow(['Execution ID', 'Name', 'Executed', 'Race (recorded)', 'Offense'] + [n for n, (k, _) in FACTS.items() if k in keys]
                   + ['Alleged crime', 'First day of trial', 'Days from crime to trial', 'Days from trial to execution', 'Days from crime to execution', 'Sources'])
        for c in cases:
            t = c.get('trial') or ({'crime': c['began']['v'], 'total': c['began']['total']} if 'began' in c else {})
            show = lambda k: '' if k not in c else WORDS[k][c[k]['v']] if k in WORDS else f"{c[k]['v']:g}" if k == 'minutes' else c[k]['v']
            used = dict.fromkeys(s for v in c.values() if isinstance(v, dict) for s in v['s'])
            w.writerow([c['id'], c['name'], c['date'], c['race'], people[c['id']]['crime']] + [show(k) for k in keys]
                       + [t.get(k, '') for k in ('crime', 'trial', 'wait', 'left', 'total')] + ['; '.join(sources[s][0] for s in used)])
    print(f'due: {len(cases)} people, {len(facts)} facts, {len(sources)} sources, ' + ', '.join(f'{k} {sum(k in c for c in cases)}' for k, _ in FACTS.values()))
    print('crime to execution before 1933:', pace, '| appeal opinions:', heard, '| to the Board, 1884-1908:', board)


if __name__ == '__main__':
    main(sys.argv[1])
