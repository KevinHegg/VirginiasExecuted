#!/usr/bin/env python3
"""Write the current counts into the pages.

js/app.js works out each count when index.html opens and puts it into every
<span data-stat="...">. ai.html does not load app.js, so its counts are plain
text and go stale. Run this after every build. It opens index.html, reads the
counts, and writes them into both pages. --check only compares, and exits with 1
if a page is out of date.

    python3 tools/sync_stats.py [--check]
"""
import re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
RATES = """() => ['Black','White'].map(race => {
  const R = GTD_DATA.case_review || {}, was = e => R[e.id]?.previousStatus || e.status;
  const all = GTD.ALL.filter(e => e.race === race && e.year >= 1880 && e.year <= 1948);
  return [was, e => e.status].map(s => {
    const known = all.filter(e => ['Yes','No'].includes(s(e))), n = known.filter(e => s(e) === 'Yes').length;
    return `${n} of ${known.length} (${(100 * n / known.length).toFixed(1)}%)`;
  });
})"""


def counts():
    with sync_playwright() as p:
        browser = p.chromium.launch(); page = browser.new_page()
        page.goto((ROOT / 'index.html').as_uri()); page.wait_for_function('window.GTD && GTD.S')
        stats, rates = page.evaluate('GTD.S'), page.evaluate(RATES)
        browser.close()
    return stats, rates


def main():
    check = '--check' in sys.argv[1:]
    stats, rates = counts()
    stale = []
    for name in ('index.html', 'ai.html'):
        path = ROOT / name; old = path.read_text(encoding='utf-8')

        def put(m):
            v = stats.get(m[2])
            if v is None or v == '':
                return m[0]
            v = f'{v:,}' if isinstance(v, int) and v > 999 and m[2] != 'cutoff' else str(v)
            if m[3] != v:
                stale.append(f'{name}: {m[2]} is {m[3]}, should be {v}')
            return m[1] + v
        new = re.sub(r'(<[a-z]+[^>]*\bdata-stat="([\w-]+)"[^>]*>)([^<]*)', put, old)
        if name == 'ai.html':
            for race, (before, after) in zip(('Black', 'White'), rates):
                row = f'<tr><th>{race}</th><td>{before}</td><td>{after}</td></tr>'
                now = re.search(rf'<tr><th>{race}</th><td>.*?</tr>', new)[0]
                if now != row:
                    stale.append(f'{name}: the {race} row of the disputed table'); new = new.replace(now, row)
        if not check and new != old:
            path.write_text(new, encoding='utf-8')
    print('\n'.join(stale) or 'Every printed count is current.')
    if check and stale:
        sys.exit('Run python3 tools/sync_stats.py')


if __name__ == '__main__':
    main()
