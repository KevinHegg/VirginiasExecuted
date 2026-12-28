"""Find where each word of a transcript sits on its scan, so wall.html can mark a word on the newspaper itself.

    python3 tools/wall_marks.py            clippings that are new or changed
    python3 tools/wall_marks.py --all      every clipping again (about 25 minutes on two cores)

Run it before build_wall.py. It needs tesseract and opencv-python. The recognized text is used only to line up the words. It is never saved:
data/wall-pos/ holds positions and nothing else. A word that cannot be found on the scan gets no position.
"""
import collections, csv, difflib, hashlib, json, os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import cv2

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
OUT, CACHE, AUDIT = 'data/wall-pos/', os.environ.get('WALL_OCR_CACHE'), None
bare = lambda w: re.sub(r'[^a-z0-9]', '', w.lower())
split_words = lambda t: re.split('[ —]', t)       # a dash joins two words in print, as in “Lee—Evidence”

def apart(rows):
    """The same for words read from a scan, sharing the box between the two by length."""
    for x, y, w, h, t in rows:
        at = 0
        for m in re.finditer(r'[^—–]*?(?:[—–]+|--+|-(?=[A-Z][a-z])|$)', t):
            if m[0]:
                yield [round(x + w * at / len(t)), y, max(1, round(w * len(m[0]) / len(t))), h, m[0]]
            at = m.end()

def look(im, again):
    w = im.shape[1]
    s = 2600 / w if w > 2600 else 1 if w > 900 else min(2.2, 950 / w)
    if again:
        s = min({1: 1.8, 2: 1.8, 3: 1}[again], (60e6 / im.size) ** .5) * (s if s > 1 else 1)
    if s != 1:
        im = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC if s > 1 else cv2.INTER_AREA)
    with tempfile.NamedTemporaryFile(suffix='.png') as t:
        cv2.imwrite(t.name, im)
        r = subprocess.run(['tesseract', t.name, '-', '-l', 'eng', '--psm', {1: '3', 2: '11', 3: '6'}.get(again, '4' if w < 1100 else '3'), '--dpi', '200', 'tsv'],
                           capture_output=True, text=True, env={**os.environ, 'OMP_THREAD_LIMIT': '1'}).stdout
    rows = [q for l in r.split('\n')[1:] if len(q := l.split('\t')) == 12 and q[0] == '5' and q[11].strip()]
    return [[*(round(int(v) / s) for v in q[6:10]), q[11]] for q in rows]

def columns(im):
    """A very wide picture is an article whose columns were set side by side. Cut it at the white gaps between them."""
    white = (im > 250).mean(0) > .97
    cuts, w = [0], im.shape[1]
    for x in range(1, w):
        if white[x] and not white[x - 1] and x - cuts[-1] > 260:
            cuts.append(x)
    cuts.append(w)
    out = []
    for a, b in zip(cuts, cuts[1:]):
        n = max(1, round((b - a) / 1900))        # no gap found: overlapping pieces
        for k in range(n):
            out.append((max(0, a + (b - a) * k // n - (60 if k else 0)), a + (b - a) * (k + 1) // n))
    return out

def ocr(f, again=0):
    """again: 1 to 3 for other settings, on scans that read badly the first time"""
    saved = CACHE and os.path.join(CACHE, f[6:] + (f'.{again}' if again else '') + '.tsv')
    if not saved or not os.path.exists(saved):
        im = cv2.imread(f, cv2.IMREAD_GRAYSCALE)
        if im.shape[1] > 2600 and again in (0, 2):
            rows = [[x + a, y, w, h, t] for a, b in columns(im) for x, y, w, h, t in look(im[:, a:b], 1 if again else 0)]
        else:
            rows = look(im, again)
        if saved:
            open(saved, 'w').write('\n'.join('\t'.join(map(str, q)) for q in rows))
        return rows
    return [[*map(int, q[:4]), q[4]] for l in open(saved) if len(q := l.rstrip('\n').split('\t')) == 5]

def line_up(a, b):
    """a: words of the transcript, b: words read from the scan. Gives {word of a: word of b}."""
    at, A, B = {}, list(range(len(a))), list(range(len(b)))
    for turn in range(4):          # again for passages the scan has in another order
        m = [m for m in difflib.SequenceMatcher(None, [a[i] for i in A], [b[j] for j in B], autojunk=False).get_matching_blocks()
             if m.size >= (3 if turn else 2) or m.size == 1 and not turn and len(a[A[m.a]]) > 3]
        if not m:
            break
        for q in m:
            for k in range(q.size):
                at[A[q.a + k]] = B[q.b + k]
        used = set(at.values())
        A, B = [i for i in A if i not in at], [j for j in B if j not in used]
        if len(A) < 4 or len(B) < 4:
            break
    known, used = sorted(at), set(at.values())
    for p, q in zip(known, known[1:]):       # words misread between two that were read well
        if 1 < q - p < 9 and 1 < at[q] - at[p] < 12:
            last, free = at[p], [j for j in range(at[p] + 1, at[q]) if j not in used]
            for i in range(p + 1, q):
                score, j = max(((difflib.SequenceMatcher(None, a[i], b[j]).ratio(), -j) for j in free if j > last), default=(0, 0))
                j = -j if score >= .6 else at[p] + i - p if q - p == at[q] - at[p] else None
                if j is not None and j > last:
                    at[i] = last = j
    return at

def one(job):
    name, files, text, stamp = job
    tall, wide = [], []
    for k, f in enumerate(files):
        h, w = cv2.imread(f, cv2.IMREAD_GRAYSCALE).shape
        tall.append(round(h / w, 4)); wide.append(w)
    words = [bare(w) for w in split_words(text)]
    def read(again=0):
        W = [(k, *(round(v * 1000 / wide[k]) for v in q[:4]), q[4]) for k, f in enumerate(files) for q in apart(ocr(f, again)) if bare(q[4])]
        return line_up(words, [bare(q[5]) for q in W]), W
    at, W = read()
    for again in (1, 2, 3):
        if len(at) < .7 * len(words):
            at, W = max((at, W), read(again), key=lambda r: len(r[0]))
    lines = []
    for i in sorted(at):       # words on one line of print share its top and height
        k, x, y, w, h, _ = W[at[i]]
        if h > 260 or w > 700:
            continue
        L = lines[-1] if lines else None
        if L and L[0] == k and abs(L[1][-1] + L[2][-1] / 2 - y - h / 2) <= max(min(L[2][-1], h), 4) * .8 and x > L[3][-2]:
            L[1].append(y); L[2].append(h); L[3] += [i, x, w]
        else:
            lines.append([k, [y], [h], [i, x, w]])
    mid = lambda v: sorted(v)[len(v) // 2]
    lines = [[k, mid(y), mid(h), l] for k, y, h, l in lines]       # [part, top, height, [word, left, width, ...]] in thousandths of the scan's width
    usual = mid([h for _, _, h, l in lines for _ in range(len(l) // 3)]) if lines else 0
    for L in lines:
        if L[2] > usual * 2.6 and len(L[3]) == 3 and L[3][2] < L[2] * 2:       # a box drawn round several lines of print: keep its middle
            L[1] += (L[2] - usual) // 2; L[2] = usual
    json.dump(dict(of=stamp, size=wide, tall=tall, line=usual, at=lines), open(f'{OUT}{name}.json', 'w'), separators=(',', ':'))
    if AUDIT is not None:
        for i, j in at.items():
            AUDIT.append((name, i, words[i], bare(W[j][5])))
    return len(at), sum(map(bool, words))

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    groups = collections.OrderedDict()
    for a in csv.DictReader(open('data/articles.csv', encoding='utf-8-sig')):
        if a['clip']:
            groups.setdefault(a['clip'], []).append(a)
    jobs, names = [], set()
    for clip, v in groups.items():
        v.sort(key=lambda a: a['date'])
        files, text = [clip, *v[0]['clip_more'].split()], re.sub(r'\s+', ' ', v[0]['text'])
        stamp = hashlib.sha1((text + ''.join(f'{f}{os.path.getsize(f)}' for f in files)).encode()).hexdigest()[:12]
        name = v[0]['id']; names.add(name + '.json'); p = f'{OUT}{name}.json'
        if '--all' in sys.argv or not os.path.exists(p) or json.load(open(p))['of'] != stamp:
            jobs.append((name, files, text, stamp))
    for f in set(os.listdir(OUT)) - names:
        os.remove(OUT + f)
    with ThreadPoolExecutor(2) as pool:
        r = list(pool.map(one, jobs))
    print(f'{len(jobs)} clippings read again, {sum(a for a, b in r):,} of {sum(b for a, b in r):,} words found on the scans')
