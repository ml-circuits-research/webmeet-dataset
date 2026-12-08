# A reader of SMCalFlow programs (lispress, an s-expression). Data only: no code of the source is run.
# A node is ('call', head, [children]) | ('kw', name) | ('lit', kind, value) | ('sym', text) | ('str', text).
import re

_tok = re.compile(r'"(?:\\.|[^"\\])*"|#\(|\(|\)|[^\s()"]+')

def parse(text):
    toks = _tok.findall(text)
    pos = 0
    def node():
        nonlocal pos
        t = toks[pos]; pos += 1
        if t == '#(':
            kind = toks[pos]; pos += 1
            vals = []
            while toks[pos] != ')': vals.append(toks[pos]); pos += 1
            pos += 1
            v = ' '.join(vals)
            if v.startswith('"'): v = bytes(v[1:-1], 'utf8').decode('unicode_escape') if '\\' in v else v[1:-1]
            return ('lit', kind, v)
        if t == '(':
            if toks[pos] == ')': pos += 1; return ('call', '', [])
            head = toks[pos]
            if head in ('(', '#('): head = ''
            else: pos += 1
            kids = []
            while toks[pos] != ')': kids.append(node())
            pos += 1
            return ('call', head, kids)
        if t.startswith(':'): return ('kw', t[1:])
        if t.startswith('"'): return ('str', t[1:-1])
        return ('sym', t)
    out = []
    while pos < len(toks): out.append(node())
    return out

def walk(nodes, path=()):
    """Yields (node, path) for every node; path holds ('call', head) and ('kw', name) steps from the root."""
    for n in nodes:
        yield n, path
        if n[0] == 'call':
            kw = None
            for k in n[2]:
                if k[0] == 'kw': kw = k[1]; continue
                yield from walk([k], path + (('call', n[1]),) + ((('kw', kw),) if kw else ()))
                kw = None
