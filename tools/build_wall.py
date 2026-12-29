"""Build the data and pictures for wall.html.

    python3 tools/build_wall.py            data, and the small pictures if a clipping changed
    python3 tools/build_wall.py --images   the small pictures again

Run it after build_data.py and wall_marks.py. It reads data/articles.csv, data/executions.csv and data/va-map.js.
Everything a reader can follow comes from four files in tools/wall/: things.json (words and moments), curios.json (the moving line), names.json (people, places and
institutions) and stories.json (short trails, and the ropes). Every quotation in stories.json must match its transcript or the build stops.
Needs opencv-python and numpy.
"""
import collections, csv, datetime, difflib, functools, glob, itertools, json, os, re, sys
from concurrent.futures import ThreadPoolExecutor
import cv2
import numpy as np

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
OUT, TH, SW, SHH, SN = 'img/wall/', 72, 1000, 330, 16
rows = [a for a in csv.DictReader(open('data/articles.csv', encoding='utf-8-sig')) if a['clip']]
E = {e['id']: e for e in csv.DictReader(open('data/executions.csv', encoding='utf-8-sig'))}
plan, known, things, odd = (json.load(open(f'tools/wall/{f}.json', encoding='utf8')) for f in ('stories', 'names', 'things', 'curios'))
flat = lambda t: re.sub(r'\s+', ' ', t)

# one entry for each clipping, in date order
people_of = lambda a: {x for x in [a['eid']] + re.split(r'[;,\s]+', a['related_eids']) if x in E}
groups = collections.OrderedDict()
for a in sorted(rows, key=lambda a: a['date']):
    groups.setdefault(a['clip'], []).append(a)
N = [dict(clip=k, more=v[0]['clip_more'].split(), ids=[a['id'] for a in v], date=v[0]['date'], paper=re.sub(r'\s*\(.*', '', v[0]['paper']).strip(),
          page=v[0]['page'], people=set().union(*map(people_of, v)), text=flat(v[0]['text'])) for k, v in groups.items()]
at = {a: i for i, n in enumerate(N) for a in n['ids']}

# copies: clippings that share most of their five-word runs
def runs(t):
    w = re.findall(r'[a-z]+', t.lower())
    return {tuple(w[i:i + 5]) for i in range(len(w) - 4)}
R = [runs(n['text']) for n in N]
where, both = collections.defaultdict(list), collections.Counter()
for i, s in enumerate(R):
    for g in s:
        where[g].append(i)
for v in where.values():
    if 1 < len(v) < 40:
        both.update(itertools.combinations(v, 2))
root = list(range(len(N)))
def find(x):
    while root[x] != x:
        x = root[x]
    return x
for (i, j), k in both.items():
    small = min(len(R[i]), len(R[j]))
    if small >= 25 and k / small > .4:
        root[find(i)] = find(j)
same = collections.defaultdict(list)
for i in range(len(N)):
    same[find(i)].append(i)
copies = sorted((v for v in same.values() if len(v) > 1), key=len, reverse=True)
group_of = {i: g for g, v in enumerate(copies) for i in v}

# pictures: a small one of every clipping, and the top of each one at reading size
os.makedirs(OUT + 'r', exist_ok=True)
def top(n):
    im = cv2.imread(n['clip'], cv2.IMREAD_GRAYSCALE)
    h, w = im.shape
    small = cv2.resize(im[:round(w * 2.4)], (480, max(1, round(min(h, round(w * 2.4)) * 480 / w))), interpolation=cv2.INTER_AREA)
    if w > 1500 and w > h * .9:
        im = im[:, :1150]
    ink = im.std(1)
    y = next((y for y in range(min(h // 4, 400)) if ink[y:y + 6].mean() > 26 and im[y:y + 6].min() < 120), 0)
    im = im[max(0, y - 8):]
    own, s = im.shape[1], SW / im.shape[1]
    im = im[:max(1, int(SHH / s) + 1)]
    z = cv2.resize(im, (SW, max(1, round(im.shape[0] * s))), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_LANCZOS4)
    if s > 1.15:
        z = cv2.addWeighted(z, 1.25, cv2.GaussianBlur(z, (0, 0), 1.1 * s), -.25, 0)
    return z[:SHH], own, small, h / w
stamp_file = OUT + 'made.json'
stamp = [[n['clip'], os.path.getsize(n['clip'])] for n in N]
made = json.load(open(stamp_file)) if os.path.exists(stamp_file) and '--images' not in sys.argv else None
if not made or made['clips'] != stamp:
    for f in glob.glob(OUT + 'r/*'):
        os.remove(f)
    with ThreadPoolExecutor(2) as pool:
        Z = list(pool.map(top, N))
    for k in range(0, len(N), SN):
        g = Z[k:k + SN]
        sheet = np.full((SHH * len(g), SW), 40, np.uint8)
        for j, z in enumerate(g):
            sheet[j * SHH:j * SHH + z[0].shape[0]] = z[0]
        cv2.imwrite(f'{OUT}r/{k // SN}.webp', sheet, [cv2.IMWRITE_WEBP_QUALITY, 66])
    place, tiles, x, y = [], [], 0, 0
    for z in Z:
        m = z[2]
        w = int(TH * min(max(480 / m.shape[0], .42), 1.9))
        ch = min(m.shape[0], int(TH * 480 / w))
        t = cv2.resize(m[:ch], (w, max(1, int(ch * w / 480))), interpolation=cv2.INTER_AREA)
        b = np.full((TH, w), 225, np.uint8)
        b[:t.shape[0]] = t[:TH]
        if x + w > 2048:
            x, y = 0, y + TH
        place.append([x, y, w])
        tiles.append(b)
        x += w
    atlas = np.zeros((y + TH, 2048), np.uint8)
    for (x, y, w), b in zip(place, tiles):
        atlas[y:y + TH, x:x + w] = b
    cv2.imwrite(OUT + 'thumbs.webp', atlas, [cv2.IMWRITE_WEBP_QUALITY, 60])
    # the strip on the home page
    cv2.imwrite(OUT + 'band.webp', cv2.resize(atlas[TH * 12:TH * 18, :1850], (1480, 346), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 55])
    made = dict(clips=stamp, place=place, strip=[[z[0].shape[1], z[0].shape[0], z[1]] for z in Z], tall=[round(z[3], 3) for z in Z])
    json.dump(made, open(stamp_file, 'w'), separators=(',', ':'))
    print('pictures made again')

# everything a reader can follow: [name, kind, a few words about it, clippings, 1 if it goes on the opening picture]
# kinds: c person executed, p other person, i institution, l place, t thing, s story
P = sorted({x for n in N for x in n['people']}, key=lambda x: (E[x]['date'], x))
num = {x: i for i, x in enumerate(P)}
way = lambda e: ('electrocuted' if e['method'].startswith('Electro') else 'hanged' if e['method'].startswith('Hang') else 'executed') + ' ' + e['year']
K, spans = [], [[] for _ in N]
def add(name, kind, about, hits, front=0, keep=()):
    """hits: {clipping: [(start, end), ...]}. keep: clippings that belong even where the name itself is not found."""
    ids = sorted({i for i, v in hits.items() if v} | set(keep))
    if ids:
        for i in ids:
            spans[i] += [(a, b, len(K)) for a, b in hits.get(i, [])]
        K.append([name, kind, about, ids, front])

# names in the text, allowing for a paper's own spelling
ratio = functools.lru_cache(None)(lambda a, b: difflib.SequenceMatcher(None, a, b).ratio())
low = lambda w: re.sub(r'[^a-z]', '', re.sub(r'[’\']s$', '', w.lower()))
NICK = dict(joe='joseph', jim='james', will='william', bill='william', wm='william', sam='samuel', tom='thomas', thos='thomas', charley='charles', chas='charles', geo='george', jno='john',
            bob='robert', robt='robert', ed='edward', eddie='edward', dick='richard', dan='daniel', ben='benjamin', jas='james', alec='alexander', alex='alexander', mike='michael', bev='beverly', rube='reuben', jack='john', lem='lemuel')
WORDS = [[(m.start(), m.end(), low(m[0])) for m in re.finditer(r'[^\W\d_](?:[\w’\'-]*\w)?', n['text'])] for n in N]
def said(name, i, strict=False):
    parts = [low(w) for w in name.split() if low(w) not in ('jr', 'sr', 'ii', 'iii', 'governor', 'judge', 'sheriff', 'sergeant', 'dr', 'rev', 'undertaker', 'general', 'father')]
    last, first = parts[-1], parts[:-1]
    text, W, out = N[i]['text'], WORDS[i], []
    for k, (a, b, w) in enumerate(W):
        if not text[a].isupper() or abs(len(w) - len(last)) > 2 or not (w == last or not strict and len(last) > 4 and w[0] == last[0] and ratio(w, last) >= .82):
            continue
        j, own = k, 0
        while j and k - j < 3 and W[j][0] - W[j - 1][1] <= 2 and text[W[j - 1][0]].isupper():
            g = W[j - 1][2]
            if any(g == f or NICK.get(g) == f or len(g) == 1 and g == f[:1] or len(g) > 3 and ratio(g, f) > .74 for f in first):
                j -= 1; own = 1
            else:
                break
        out.append((W[j][0], b, own))
    return out
in_clip = collections.defaultdict(list)
for x in P:
    in_clip[x] = [i for i, n in enumerate(N) if x in n['people']]
by_clip = {}
for x in P:
    for i in in_clip[x]:
        by_clip[x, i] = said(E[x]['name'], i)
for x in P:
    last = low(re.sub(r',? (?:Jr|Sr)\.?$', '', E[x]['name']).split()[-1])
    hits = {}
    for i in in_clip[x]:
        # two men with one surname: a bare surname goes to both, a full name to its owner
        others = {(b) for y in N[i]['people'] if y != x for a, b, own in by_clip[y, i] if own}
        hits[i] = [(a, b) for a, b, own in by_clip[x, i] if own or b not in others]
    add(E[x]['name'], 'c', way(E[x]) + (', ' + E[x]['county'] if E[x]['county'] else ''), hits, keep=in_clip[x])
not_found = sum(not v for v in by_clip.values())

SAY = {'State Anatomical Board': 'anatomical board|board of anatomy', 'State Penitentiary': '(?:state )?penitentiary|state prison', 'University of Virginia': 'university of virginia|(?-i:the University)(?! college)',
       'Medical College of Virginia': '(?:virginia )?medical college(?: of virginia)?', 'Richmond almshouse or City Home': 'almshouse|city home', 'Supreme Court of Appeals': '(?:state )?supreme court(?: of appeals)?|court of appeals',
       'University College of Medicine': 'university college(?: of medicine)?', 'Bliley undertakers': 'bliley(?:[’\']s)?', 'Potter’s field': None, 'Chesapeake and Ohio Railway': '(?:chesapeake (?:and|&) ohio|c\\. ?(?:and|&) ?o\\.?)(?: rail(?:way|road))?',
       'Norfolk and Western Railway': '(?:norfolk (?:and|&) western|n\\. ?(?:and|&) ?w\\.?)(?: rail(?:way|road))?', 'Petersburg Grays': 'petersburg gr[ae]ys', 'Richmond Planet': '(?-i:planet|PLANET)', 'NAACP': 'n\\. ?a\\. ?a\\. ?c\\. ?p\\.?|naacp|national association for the advancement[^.,;]*',
       'Baldwin detectives': 'baldwin(?:[’\']s)?(?:[- ]felts)?', 'United States Supreme Court': '(?:united states|u\\. ?s\\.) supreme court|supreme court(?: of the united states)?'}
ABOUT = dict(Governor='governor', Judge='judge', Sheriff='sheriff', Sergeant='city sergeant', Dr='doctor', Rev='minister', Undertaker='undertaker', General='lawyer')
ALIAS = {'F. A. Campodonico': 'F. A. Campodonica', 'Rev. Archer Fergusson': 'Rev. Archer Ferguson', 'Dr. Hunter H. McGuire': 'Dr. Hunter McGuire', 'John Dabney Smith': 'J. D. Smith', 'Sheriff T. H. Dickenson': 'Sheriff T. H. Dickerson'}
read, names = set(known['read']), collections.OrderedDict()
for e in known['names']:
    if e['name'] not in ('Governor Declines', 'Potter’s field'):
        q = names.setdefault((ALIAS.get(e['name'], e['name']), e['kind']), set())
        q |= set(e['articles'])
later = [i for i, n in enumerate(N) if not set(n['ids']) & read]
for (name, kind), arts in sorted(names.items(), key=lambda z: -len(z[1])):
    full, _, role = name.partition(', ')
    ids = {at[a] for a in arts if a in at}
    if kind == 'person':
        if full in {E[x]['name'] for x in P}:
            continue
        last, hits = low(full.split()[-1]), {}
        for i in ids:
            cases = {low(E[x]['name'].split()[-1]) for x in N[i]['people']}
            hits[i] = [(a, b) for a, b, own in said(full, i, strict=True) if own or last not in cases or re.search(r'(?:Gov|Judge|Sher|Serg|Dr|Rev|Mr|Col|Capt)\w*\.? ?$', N[i]['text'][max(0, a - 10):a])]
        add(full, 'p', {'prison official': 'prison official', 'lawyer': 'lawyer'}.get(role) or ABOUT.get(full.split()[0].strip('.')) or 'named in the papers', hits, keep=ids)
    else:
        say = SAY.get(name) if kind == 'institution' else re.escape(re.sub(r' County$', '', full)) + r'(?: county)?(?! (?:planet|dispatch|times|virginian|landmark|news))'
        r = re.compile(r'(?<![\w’])(?:' + (say or re.escape(name)) + r')(?!\w)', re.I)
        ok = lambda m: kind == 'institution' or m[0][0].isupper()
        hits = {i: [m.span() for m in r.finditer(N[i]['text']) if ok(m)] for i in ids | set(later)}
        add(full if kind == 'place' else name, 'l' if kind == 'place' else 'i', 'place' if kind == 'place' else {'Bliley undertakers': 'undertakers', 'Richmond Planet': 'newspaper', 'NAACP': 'civil rights group', 'Baldwin detectives': 'detectives'}.get(name, ''), hits, keep=ids)

# long lists of bills before the legislature use all sorts of words and tell no story
bills = {i for i, n in enumerate(N) if len(re.findall(r'Approved|House bill|Senate bill|\bbill\b|Relating to|To amend', n['text'])) > 14}
for t in things['things']:
    r = re.compile(r'(?<![\w’\'-])(?:' + t['find'] + r')(?!\w)', re.I)
    core = lambda m: next(((m.start() + s.start(), m.start() + s.end()) for s in re.finditer(t['mark'], m[0], re.I)), m.span()) if 'mark' in t else m.span()  # find can be a whole sentence; mark is the part to highlight
    add(t['name'], 't', t['group'], {i: [core(m) for m in r.finditer(n['text'])] for i, n in enumerate(N) if i not in bills}, int(t.get('front', 0)))
for s in plan['stories']:
    hits = collections.OrderedDict()
    for a, words in s['steps']:
        assert a in at, f'{a} has no clipping'
        k = N[at[a]]['text'].find(words)
        assert k >= 0, f'{a} does not say: {words}'
        assert at[a] not in hits, s['title']
        hits[at[a]] = [(k, k + len(words))]
    add(s['title'], 's', s['intro'], hits)

# the moving line under the wall: [thing, line, clipping, start, length]
curios = []
for c in odd['curios']:
    k = next(j for j, x in enumerate(K) if x[0] == c['name'] and x[1] == 't')
    i, start = at[c['article']], N[at[c['article']]]['text'].find(c['words'])
    assert start >= 0, f"{c['article']} does not say: {c['words']}"
    assert i in K[k][3], f"{c['article']} is not among the clippings for {c['name']}"
    curios.append([k, c['line'], i, start, len(c['words'])])

# the ropes
land = json.loads(re.search(r'window\.GTD_MAP = (\{.*\});', open('data/va-map.js', encoding='utf8').read(), re.S)[1])
center = {}
for q in land['counties']:
    v = np.array([list(map(float, a)) for a in re.findall(r'(-?[\d.]+),(-?[\d.]+)', q['d'])])
    center[q['fips']] = ((v.min(0) + v.max(0)) / 2).round(1).tolist()
case_of = {k[0]: j for j, k in enumerate(K) if k[1] == 'c'}
ropes = []
for r in plan['ropes']:
    used, way_ = [], [[*r['from'], 0]] if r['from'] else []
    for p in r['people']:
        who = next(E[x] for x in P if E[x]['name'] == p['name'])
        used.append([case_of[p['name']], p['year'], int(p.get('probably', False))])
        if not way_ or way_[-1][0] != who['fips']:
            way_.append([who['fips'], who['county'], used[-1][2]])
    ropes.append([r['name'], used, r['note'], way_])
stops = {w[0] for r in ropes for w in r[3]} | {E[x]['fips'] for x in P}

missing = [n['ids'][0] for n in N if not os.path.exists(f"data/wall-pos/{n['ids'][0]}.json")]
if missing:
    sys.exit('Run python3 tools/wall_marks.py first. No word positions for ' + ', '.join(missing[:20]))
clips = [[n['ids'][0], n['date'], n['paper'], str(n['page']), sorted(num[x] for x in n['people']), *made['place'][i], [n['clip'], *n['more']], group_of.get(i, -1), len(n['text'].split()), next((E[x]['fips'] for x in sorted(n['people'], key=num.get)), '')] for i, n in enumerate(N)]
D = dict(clips=clips, k=K, th=TH, box=land['viewBox'], land=' '.join(q['d'] for q in land['counties']), cen={f: center[f] for f in stops if f in center}, ropes=ropes, curios=curios, strip=made['strip'], sr=[SHH, SN])
small = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
open('data/wall.js', 'w', encoding='utf8').write('window.WALL=' + small(D) + ';\n')
# each transcript, and where the things it mentions stand in it: start, length, which thing
marks = [[v for a, b, k in sorted(set(s)) for v in (a, b - a, k)] for s in spans]
open('data/wall-text.js', 'w', encoding='utf8').write('window.WALL_TEXT=' + small(dict(text=[n['text'] for n in N], marks=marks)) + ';\n')
kinds = collections.Counter(k[1] for k in K)
print(f"wall: {len(N)} clippings, {len(K)} things to follow ({', '.join(f'{v} {k}' for k, v in kinds.items())}), {sum(map(len, spans)):,} mentions, {len(copies)} reports with copies, "
      f"{not_found} of {len(by_clip)} links to a person executed where the clipping does not print the name in a form we know, {sum(len(r[3]) > 1 for r in ropes)} of {len(ropes)} ropes crossed a county line")
