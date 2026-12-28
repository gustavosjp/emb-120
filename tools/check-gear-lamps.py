# Draws the page AUX of the built instruments in several gear states and reads the twelve lamps of the LANDING GEAR panel (A over B in each cap).
# python tools/check-gear-lamps.py <folder for the pictures>     expected value: per leg L N R, rows red A, red B, green A, green B
import subprocess, sys, re, json; from concurrent.futures import ThreadPoolExecutor; from pathlib import Path; from PIL import Image
R = Path(__file__).resolve().parent.parent; out = Path(sys.argv[1]); M = json.loads(re.search(r'=\s*(\{[\s\S]*\});', (R/'instruments/src/units/auxmap.ts').read_text(encoding='utf8'))[1].replace(',\n}', '\n}'))
W = [('down', 'down', '', '000 000 111 111'), ('up', 'up', '', '000 000 000 000'), ('moving', 'moving', '', '111 111 000 000'), ('extending', 'extending', '', '111 111 000 000'),
     ('one-leg', 'down', 'GEAR LEFT POSITION=60', '100 100 011 011'), ('test-a', 'up', 'L:EMB120_GEARTEST_A_T=99', '111 000 111 000'), ('test-b', 'up', 'L:EMB120_GEARTEST_B_T=99', '000 111 000 111'),
     ('test-over', 'up', 'L:EMB120_GEARTEST_A_T=90', '000 000 000 000'), ('breaker-a', 'down', 'L:EMB120_CB_B23=1', '000 000 000 111'), ('breaker-a-test', 'down', 'L:EMB120_CB_B23=1;L:EMB120_GEARTEST_A_T=99', '111 000 111 111')]
def one(w):
    n, g, o, want = w; r = subprocess.run(['node', str(R/'tools/preview/render-instruments.mjs'), str(R/'instruments/dist'), str(out/n), 'appr', '', g, o], capture_output=True, text=True)
    if r.returncode: return n, r.stderr[-300:], want
    I = Image.open(out/n/'AUX.png').convert('RGB'); L = lambda k, b: str(int(sum(I.getpixel((M[k][0] + 16, M[k][1] + M[k][3] * (1 + 2 * b) // 4))) > 250))
    return n, ' '.join(''.join(L(f'{c}{i}', b) for i in range(3)) for c in ('RED', 'GRN') for b in (0, 1)), want
with ThreadPoolExecutor(4) as X: Q = list(X.map(one, W))
for n, got, want in Q: print('ok ' if got == want else 'BAD', n, got, '' if got == want else f'expected {want}')
sys.exit(any(g != w for _, g, w in Q))
