"""Credit the work and not the person.

The private sheets name the researcher who gathered the first register, the newspaper index and the
clippings. The site does not. Every tool that reads a private workbook passes its cells through neutral().
"The original research" means work done by people before AI was used. "The project's researchers" means
the people who direct and check the work now. leaks() finds a name that got past the rules.
"""
import re

_WHO = r'(?:Kevin )?Hegg'
_RULES = [(re.compile(a), b) for a, b in [
    (r"%s['’]s clipping note" % _WHO, 'Original research clipping note'),
    (r"Title/notes are Kevin['’]s clipping title", 'Title and notes come from the original clipping'),
    (r"\(Kevin['’]s\)", '(original research)'),
    (r"%s['’]s legal lynching research" % _WHO, 'Original legal lynching research'),
    (r'Hegg legal lynchings', 'Original legal lynchings'),
    (r"in %s['’]s list of" % _WHO, 'in the project’s list of'),
    (r"%s['’]s same-issue note" % _WHO, 'the earlier same-issue note'),
    (r'%s quotes the passage at the head' % _WHO, 'The passage stands at the head'),
    (r'Hegg also indexed (.*?) under', r'The original index also lists \1 under'),
    (r"(?:Kevin Hegg|Hegg|Kevin)['’]s (?=sheet|rape-related workbook)", 'The original '),
    (r'%s(?= (?:\(|collection))' % _WHO, 'Original research'),
    (r"(?:Kevin Hegg|Hegg|Kevin)['’]s", 'the original'),
    (r'Kevin Hegg|\bHegg\b|\bKevin\b', 'a project researcher'),
]]
# The address of the site and the contact address carry the account name.
_ALLOWED = re.compile(r'kevinhegg@gmail\.com|(?:https?://)?(?:github\.com/|raw\.githubusercontent\.com/)?kevinhegg(?:\.github\.io)?/', re.I)


def neutral(value):
    if not isinstance(value, str) or not re.search(r'Kevin|Hegg', value):
        return value
    parts = []
    at = 0
    for m in _ALLOWED.finditer(value):
        parts += [_apply(value[at:m.start()]), m[0]]
        at = m.end()
    return ''.join(parts + [_apply(value[at:])])


def _apply(text):
    for rule, new in _RULES:
        text = rule.sub(new, text)
    return text


def leaks(text):
    return [m[0] for m in re.finditer(r'\bkevin\b|hegg', _ALLOWED.sub('', text), re.I)]
