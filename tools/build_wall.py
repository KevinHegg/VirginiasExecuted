"""Build the data and pictures for wall.html.

    python3 tools/build_wall.py            data and any missing pictures
    python3 tools/build_wall.py --images   every picture again

Run it after build_data.py. It reads data/articles.csv, data/executions.csv and data/va-map.js. The stories, topics and rope links are in
tools/wall/stories.json. The names are in tools/wall/names.json. Every quotation in stories.json must match its transcript or the build stops.
Needs opencv-python and numpy.
"""
import collections, csv, datetime, difflib, glob, itertools, json, os, re, sys
from concurrent.futures import ThreadPoolExecutor
import cv2
import numpy as np

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
OUT, TH, SW, SHH, SN = 'img/wall/', 72, 1000, 330, 16
rows = [a for a in csv.DictReader(open('data/articles.csv', encoding='utf-8-sig')) if a['clip']]
E = {e['id']: e for e in csv.DictReader(open('data/executions.csv', encoding='utf-8-sig'))}
plan = json.load(open('tools/wall/stories.json', encoding='utf8'))
known = json.load(open('tools/wall/names.json', encoding='utf8'))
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
        z = cv2.addWeighted(z, 1.6, cv2.GaussianBlur(z, (0, 0), 1.1 * s), -.6, 0)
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
        cv2.imwrite(f'{OUT}r/{k // SN}.webp', sheet, [cv2.IMWRITE_WEBP_QUALITY, 56])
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

# people executed, places on the map, names
P = sorted({x for n in N for x in n['people']}, key=lambda x: (E[x]['date'], x))
num = {x: i for i, x in enumerate(P)}
people = [[E[x][k] for k in ('name', 'date', 'race', 'crime', 'county', 'fips')] for x in P]
land = json.loads(re.search(r'window\.GTD_MAP = (\{.*\});', open('data/va-map.js', encoding='utf8').read(), re.S)[1])
center = {}
for q in land['counties']:
    v = np.array([list(map(float, a)) for a in re.findall(r'(-?[\d.]+),(-?[\d.]+)', q['d'])])
    center[q['fips']] = ((v.min(0) + v.max(0)) / 2).round(1).tolist()
clips = [[n['ids'][0], n['date'], n['paper'], str(n['page']), sorted(num[x] for x in n['people']), *made['place'][i], made['tall'][i], [n['clip'], *n['more']],
          group_of.get(i, -1), len(n['text'].split()), i] for i, n in enumerate(N)]
ents = [[E[x]['name'], 'c', [i for i, n in enumerate(N) if x in n['people']]] for x in P]
later = [i for i, n in enumerate(N) if not set(n['ids']) & set(known['read'])]
for e in sorted(known['names'], key=lambda e: -len(e['articles'])):
    said = re.compile(r'(?<![\w’])' + re.escape(e['name'].split(',')[0]) + r'(?!\w)')
    ent = sorted({at[a] for a in e['articles'] if a in at} | {i for i in later if e['kind'] != 'person' and said.search(N[i]['text'])})
    if ent:
        ents.append([e['name'], e['kind'][0] if e['kind'] != 'place' else 'l', ent])

# one report in several papers, lined up word by word
bare = lambda w: re.sub(r'[^a-z0-9]', '', w.lower())
def blocks(a, b):
    return difflib.SequenceMatcher(None, [bare(w) for w in a], [bare(w) for w in b], autojunk=False)
aligned = []
for a, title in (('A0127', 'The body shipped as potatoes, 1904'), ('H0017', 'A double hanging, 1894'), ('A0165', 'A father finds his daughter, 1908'), ('A0245', 'Two electrocutions, 1938')):
    g = sorted(copies[group_of[at[a]]], key=lambda i: N[i]['date'])
    words = {i: N[i]['text'].split() for i in g}
    base = max(g, key=lambda b: sum(sum(m.size for m in blocks(words[b], words[i]).get_matching_blocks()) for i in g if i != b))
    B, lines = words[base], []
    for i in g:
        W, ops = words[i], []
        for op, a1, a2, b1, b2 in blocks(B, W).get_opcodes():
            if op == 'equal' and not (b2 - b1 < 3 and ops and b2 < len(W)):
                ops.append([0, [], W[b1:b2]])
            elif ops and ops[-1][0]:       # one or two shared words inside a change read better as part of it
                ops[-1][1] += B[a1:a2]
                ops[-1][2] += W[b1:b2]
            else:
                ops.append([1, B[a1:a2], W[b1:b2]])
        # [0, same words] or [1, words this paper left out, words it printed instead]
        lines.append([i, [[0, ' '.join(n)] if not k else [1, ' '.join(o), ' '.join(n)] for k, o, n in ops], sum(len(o) for k, o, n in ops if k), sum(len(n) for k, o, n in ops if k), i == base])
    aligned.append([title, lines, len(B)])

# stories, topics, openings, words, ropes
def check(a, words):
    assert a in at, f'{a} has no clipping'
    assert words in N[at[a]]['text'], f'{a} does not say: {words}'
stories = []
for s in plan['stories']:
    for a, words in s['steps']:
        check(a, words)
    steps = sorted(([at[a], words] for a, words in s['steps']), key=lambda x: x[0])
    assert len({i for i, _ in steps}) == len(steps), s['title']
    stories.append([s['title'], s['intro'], steps])
for a, words in plan['openings']:
    check(a, words)
topics = [[t['title'], t['group'], [i for i, n in enumerate(N) if re.search(t['pattern'], n['text'], re.I)], t['pattern'].replace('(?<!went to the )', '')] for t in plan['topics']]
cloud = [[w, c] for w in plan['words'] if (c := sum(bool(re.search(r'\b' + re.escape(w) + r'(?:e?s)?\b', n['text'], re.I)) for n in N)) >= 4]
case_of, day = {e[0]: k for k, e in enumerate(ents) if e[1] == 'c'}, datetime.date.fromisoformat
ropes = []
for r in plan['ropes']:
    used, way = [], [[*r['from'], 0]] if r['from'] else []
    for p in r['people']:
        k = case_of[p['name']]
        who = next(q for q in people if q[0] == p['name'])
        used.append([k, p['year'], int(p.get('probably', False)), min(ents[k][2], key=lambda i: abs((day(N[i]['date']) - day(who[1])).days))])
        if not way or way[-1][0] != who[5]:
            way.append([who[5], who[4], used[-1][2]])
    ropes.append([r['name'], used, r['note'], way])

D = dict(clips=clips, people=people, cen=center, box=land['viewBox'], land=' '.join(q['d'] for q in land['counties']), align=aligned, th=TH, ents=ents, strip=made['strip'],
         sr=[SHH, SN], themes=topics, lines=[[at[a], w] for a, w in plan['openings']], cloud=cloud, stories=stories, ropes=ropes)
small = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
open('data/wall.js', 'w', encoding='utf8').write('window.WALL=' + small(D) + ';\n')
open('data/wall-text.js', 'w', encoding='utf8').write('window.WALL_TEXT=' + small([n['text'] for n in N]) + ';\n')
print(f"wall: {len(N)} clippings, {len(people)} people, {len(ents) - len(people)} names, {len(copies)} reports with copies, {len(later)} newer clippings matched by place name only, "
      f"{len(stories)} stories, {sum(len(r[3]) > 1 for r in ropes)} of {len(ropes)} ropes crossed a county line")
