#!/usr/bin/env python3
"""Check a research handoff before it is pushed or integrated.

    python3 tools/check_handoff.py research/handoffs/BATCH.json [--master MASTER.xlsx] [--apply]

It checks the identifiers, dates, statuses, image files and wording of a batch (see research/handoffs/README.md). With --master
it also checks that the private master holds a transcription for every article, and that its Reading matches the status. With
--apply it adds the articles to tools/reviewed-clippings.json. It changes nothing if there is a problem.
"""
import argparse, csv, json, pathlib, re, sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
PRIVATE = re.compile(r'(docs|drive)\.google\.com|spreadsheets/d/|gallows-to-dissection', re.I)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('handoff')
    ap.add_argument('--master')
    ap.add_argument('--apply', action='store_true')
    args = ap.parse_args()
    path = pathlib.Path(args.handoff)
    raw = path.read_text(encoding='utf-8')
    batch = json.loads(raw)
    bad, look = [], []
    for key in ('batch', 'date', 'contributor', 'area', 'branch', 'starting_commit', 'articles', 'questions'):
        if key not in batch:
            bad.append(f'missing field: {key}')
    if batch.get('batch') != path.stem:
        bad.append('the batch name and the file name differ')
    note = path.with_suffix('.md')
    if not note.exists():
        bad.append(f'missing note: {note.name}')
    for text, name in ((raw, path.name), (note.read_text(encoding='utf-8') if note.exists() else '', note.name)):
        if PRIVATE.search(text):
            bad.append(f'{name} holds a private or retired link: {PRIVATE.search(text)[0]}')
    with open(ROOT / 'data/articles.csv', encoding='utf-8-sig', newline='') as f:
        known = {r['id']: r for r in csv.DictReader(f)}
    with open(ROOT / 'data/executions.csv', encoding='utf-8-sig', newline='') as f:
        people = {r['id'] for r in csv.DictReader(f)}
    rows = {}
    if args.master:
        from openpyxl import load_workbook
        from credits import neutral
        book = load_workbook(args.master, read_only=True, data_only=True)
        for tab, cols in (('Articles', ('Article ID', 'Transcription', 'Reading', 'Issue date')),
                          ('Full texts - index clippings', ('Site ID', 'Full transcription', None, 'Date')),
                          ('Full texts - website', ('Site ID', 'Full transcription', None, 'Date'))):
            if tab not in book.sheetnames:
                continue
            lines = book[tab].iter_rows(values_only=True)
            head = [str(x or '') for x in next(lines)]
            at = [head.index(c) if c else None for c in cols]
            for r in lines:
                r = tuple(r) + (None,) * (len(head) - len(r))
                if r[at[0]]:
                    rows[str(r[at[0]])] = [str(neutral(r[i]) or '') if i is not None else 'Transcribed from clipping' for i in at[1:]]
    order = {}
    for key, a in batch.get('articles', {}).items():
        say = lambda m: bad.append(f'{key}: {m}')
        if not re.fullmatch(r'[AH]\d{4}', key):
            say('not an article ID')
        if key in known and known[key]['date'] != a.get('date'):
            say(f"dated {a.get('date')} here and {known[key]['date']} on the site")
        if key not in known:
            look.append(f'{key}: new to the site')
        status, images = a.get('status'), a.get('images', [])
        if status not in ('complete', 'partial', 'lead'):
            say(f'status {status!r}')
        if (status == 'partial') != bool(a.get('partial')):
            say('a partial reading needs a sentence on what is missing, and only a partial one')
        if (status == 'lead') == bool(images):
            say('a lead has no images, and every other article needs one')
        if len(images) != len(set(images)):
            say('an image is listed twice')
        for f in images:
            if not re.fullmatch(r'clips/[a-z0-9_-]+\.(jpg|png)', f):
                say(f'image name {f}')
                continue
            try:
                with Image.open(ROOT / f) as im:
                    im.load()
                    w = im.width
            except Exception as err:
                say(f'{f} does not open ({err})')
                continue
            if w < 300:
                look.append(f'{key}: {f} is only {w} pixels wide')
            order.setdefault(f, []).append(key)
        if args.master and status != 'lead':
            text, reading, date = rows.get(key, ['', '', ''])
            if key not in rows and known.get(key, {}).get('text'):
                look.append(f'{key}: the transcription is kept in tools/, not in the master')
                continue
            if not text.strip():
                say('no transcription in the master')
            elif not reading.startswith('Transcribed from clipping'):
                say(f'the master gives its Reading as {reading!r}')
            if date and date[:10] != a.get('date'):
                say(f'dated {date[:10]} in the master')
    for r in batch.get('other_records', []):
        if r.get('execution_id') and r['execution_id'] not in people:
            bad.append(f"unknown execution ID: {r['execution_id']}")
        if not r.get('source'):
            bad.append(f'a record has no source: {r}')
    n = batch.get('articles', {})
    print(f"{path.stem}: {len(n)} articles, " + ', '.join(f"{sum(a.get('status') == s for a in n.values())} {s}" for s in ('complete', 'partial', 'lead'))
          + f', {len(order)} scans')
    for m in look:
        print('  look at  ' + m)
    for m in bad:
        print('  PROBLEM  ' + m)
    if bad:
        sys.exit(1)
    if args.apply:
        target = ROOT / 'tools/reviewed-clippings.json'
        manifest = json.loads(target.read_text(encoding='utf-8'))
        for key, a in n.items():
            if a['status'] == 'lead' or not all(re.fullmatch(r'clips/press-[a-z0-9_-]+[.]jpg', f) for f in a['images']):
                continue
            manifest[key] = {**manifest.get(key, {}), 'date': a['date'], 'images': a['images'], 'public_note': a.get('public_note', '')}
            manifest[key].pop('partial', None)
            if a['status'] == 'partial':
                manifest[key]['partial'] = a['partial']
        target.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print('added to tools/reviewed-clippings.json')


if __name__ == '__main__':
    main()
