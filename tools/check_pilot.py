"""Reproduce the #503 formatting regression against the pinned upstream Git blob.
Run python tools/check_pilot.py PATH_TO_CLONE [--write]. No checkout or package install.
"""
import ast
import difflib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

sha = '38c268f5407bea4909982af3460f17104c14353e'
path = 'backend/grant/utils/misc.py'
def git(*args, **kw):
    return subprocess.check_output(['git', '-C', sys.argv[1], *args], **kw)

old = git('show', sha + ':' + path).decode()
base = """def make_explore_url(txid: str):
    return EXPLORER_URL.replace('<txid>', txid)"""
revision = r"""def make_explore_url(txid: str):
    # Pasted wallet receipts can include a TXID label.
    labeled = re.fullmatch(r'\s*txid\s*:\s*([0-9a-fA-F]{64})\s*', txid, re.I)
    if labeled:
        txid = labeled.group(1)
    return EXPLORER_URL.replace('<txid>', txid)"""
assert old.count(base) == 1 and 'import re\n' in old
new = old.replace(base, revision)
patch = 'diff --git a/{0} b/{0}\n'.format(path) + ''.join(
    difflib.unified_diff(old.splitlines(True), new.splitlines(True), 'a/'+path, 'b/'+path))
with tempfile.TemporaryDirectory() as tmp:
    env = dict(os.environ, GIT_INDEX_FILE=str(Path(tmp)/'pilot-index'))
    git('read-tree', sha, env=env)
    git('apply', '--cached', '--whitespace=error', '-', input=patch.encode(), env=env)
    assert git('show', ':' + path, env=env).decode() == new
ast.parse(new)
url = 'https://chain.so/tx/ZEC/'
def run(snippet):
    # Only execute the two fixed function literals above. Never execute issue text or repository code.
    ns = dict(EXPLORER_URL=url+'<txid>', re=re)
    exec(snippet, ns)
    return ns['make_explore_url']
before, after = run(base), run(revision)
tx = '2d3083435467e884ad03dbaa185e27f7c8f6696fb867fc2338a42a9cfca93887'
cases = [
    ('Reported email', 'TXID: '+tx, tx),
    ('Plain ID', tx, tx),
    ('Lowercase label', 'txid:'+tx, tx),
    ('Pasted whitespace', '  TxId : '+tx.upper()+'  ', tx.upper()),
    ('Short input unchanged', 'TXID: abc', 'TXID: abc'),
    ('Extra text unchanged', 'TXID: '+tx+'/more', 'TXID: '+tx+'/more'),
]
results = []
for label, value, want in cases:
    assert after(value) == url+want
    results.append(dict(label=label, value=value, expected=url+want,
                        before=before(value), after=after(value)))
assert results[0]['before'] != results[0]['after']
evidence = dict(sha=sha, path=path, patch=patch, cases=results)
out = Path('data/grant503.json')
if '--write' in sys.argv:
    out.write_text(json.dumps(evidence, indent=2)+'\n',encoding='utf8', newline='\n')
assert evidence == json.loads(out.read_text(encoding='utf8'))
print('Patch applied in a temporary index. Syntax valid. All six URL cases passed.')
