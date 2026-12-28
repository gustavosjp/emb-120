"""BC7 (mode 6) texture writer in the KTX2 layout that Microsoft Flight Simulator 2024 reads. Only needs numpy."""
import json, os, struct, time, numpy as np
from concurrent.futures import ThreadPoolExecutor
W4 = np.array([0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64], np.float32) / 64
def _endpoints(e):   # 0..255 -> seven bits and a shared last bit, the best of the two
    best = None
    for p in (0, 1):
        q = np.clip(np.round((e - p) / 2), 0, 127); err = ((q * 2 + p - e) ** 2).sum(-1, keepdims=True)
        best = (q, np.full(err.shape, p, np.float32), err) if best is None else tuple(np.where(err < best[2], a, b) for a, b in zip((q, np.float32(p), err), best))
    return best[0], best[1]
def _blocks(b):   # n x 16 x 4 float32 -> n x 16 bytes
    n = len(b); mean = b.mean(1, keepdims=True); d = b - mean; C = np.einsum('nij,nik->njk', d, d); v = d[np.arange(n), (d ** 2).sum(-1).argmax(1)]
    for _ in range(4): v = np.einsum('njk,nk->nj', C, v); v /= np.maximum(np.abs(v).max(-1, keepdims=True), 1e-6)
    v /= np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-6); t = np.einsum('nij,nj->ni', d, v); m = mean[:, 0]; e0, e1 = m + t.min(1)[:, None] * v, m + t.max(1)[:, None] * v; out = None
    for step in range(2):
        (q0, p0), (q1, p1) = _endpoints(np.clip(e0, 0, 255)), _endpoints(np.clip(e1, 0, 255)); a, c = q0 * 2 + p0, q1 * 2 + p1; r = c - a; l = np.maximum((r * r).sum(-1), 1e-6)
        s = np.clip(np.einsum('nij,nj->ni', b - a[:, None], r) / l[:, None], 0, 1); i = np.abs(s[..., None] - W4).argmin(-1); w = W4[i]; err = ((a[:, None] + w[..., None] * r[:, None] - b) ** 2).sum((1, 2))
        new = (q0, p0, q1, p1, i, err)
        if out is None: out = new
        else: k = err < out[5]; out = tuple(np.where(k.reshape((-1,) + (1,) * (x.ndim - 1)), x, y) for x, y in zip(new, out))
        if step == 0:   # least squares: the end points that fit these steps best
            A, B, D = ((1 - w) ** 2).sum(1), (w * (1 - w)).sum(1), (w * w).sum(1); X, Y = np.einsum('ni,nij->nj', 1 - w, b), np.einsum('ni,nij->nj', w, b); det = A * D - B * B; ok = (det > 1e-3)[:, None]; det = np.maximum(det, 1e-3)[:, None]
            e0 = np.where(ok, (X * D[:, None] - Y * B[:, None]) / det, a); e1 = np.where(ok, (Y * A[:, None] - X * B[:, None]) / det, c)
    q0, p0, q1, p1, i, _ = out; sw = i[:, 0] > 7; k = sw[:, None]; q0, q1, p0, p1 = np.where(k, q1, q0), np.where(k, q0, q1), np.where(k, p1, p0), np.where(k, p0, p1); i = np.where(k, 15 - i, i).astype(np.uint64)
    q0, q1, p0, p1 = (x.astype(np.uint64) for x in (q0, q1, p0, p1)); lo = np.full(n, 64, np.uint64)
    for ch in range(4): lo |= q0[:, ch] << np.uint64(7 + 14 * ch); lo |= q1[:, ch] << np.uint64(14 + 14 * ch)
    lo |= p0[:, 0] << np.uint64(63); hi = p1[:, 0].copy(); hi |= i[:, 0] << np.uint64(1); at = 4
    for x in range(1, 16): hi |= i[:, x] << np.uint64(at); at += 4
    return np.stack([lo, hi], 1).astype('<u8').view(np.uint8).reshape(n, 16)
def encode(im):
    """uint8 height x width x 4 -> the bytes of one level"""
    H, W = im.shape[:2]; h, w = -(-H // 4), -(-W // 4)
    if (H % 4) or (W % 4): im = np.pad(im, ((0, h * 4 - H), (0, w * 4 - W), (0, 0)), 'edge')
    out = np.empty((h, w, 16), np.uint8); step = max(1, 32768 // w)
    def strip(y):
        b = im[y * 4:(y + step) * 4].reshape(-1, 4, w, 4, 4).transpose(0, 2, 1, 3, 4).reshape(-1, 16, 4); r = out[y:y + step].reshape(-1, 16)
        flat = (b == b[:, :1]).all((1, 2)); first = b[:, 0]
        if flat.any():   # one colour: encode every colour only once
            u, inv = np.unique(first[flat], axis=0, return_inverse=True); r[flat] = _blocks(np.repeat(u[:, None], 16, 1).astype(np.float32))[inv.ravel()]
        if not flat.all(): r[~flat] = _blocks(b[~flat].astype(np.float32))
    with ThreadPoolExecutor(max(1, min(6, (os.cpu_count() or 2) // 2))) as X: list(X.map(strip, range(0, h, step)))
    return out.tobytes()
def mips(im):
    yield im
    while max(im.shape[:2]) > 1:
        H, W = im.shape[:2]; a = im.astype(np.uint16)
        if H > 1: a = a[0:H // 2 * 2:2] + a[1:H // 2 * 2:2]
        else: a = a * 2
        if W > 1: a = a[:, 0:W // 2 * 2:2] + a[:, 1:W // 2 * 2:2]
        else: a = a * 2
        im = ((a + 2) // 4).astype(np.uint8); yield im
DFD = bytes.fromhex('2c00000000000000020028008601010003030000100000000000000000007f000000000000000000ffffffff')
def ktx2(path, im, see_through=None):
    """Writes path (….PNG.KTX2) and path.json. im: uint8 height x width x 4, colours as in the PNG."""
    see_through = bool((im[..., 3] < 255).any()) if see_through is None else see_through; H, W = im.shape[:2]; L = [encode(m) for m in mips(im)]
    def kv(k, v): b = k.encode() + b'\0' + v; return struct.pack('<I', len(b)) + b + b'\0' * (-len(b) % 4)
    K = kv('ASOBO_flags', b'BILINEAR\0COMPRESSION\0MIPMAP\0REDUCE_LESS\0PLATFORM_FORMAT\0QUALITY_HIGH\0') + kv('ASOBO_opacities', b'') + kv('ASOBO_transp', bytes([see_through])) + kv('ASOBOtexversion', struct.pack('<I', 1)) + kv('KTXwriter', b'ASOBO_FlightSim\0')
    at = 80 + 24 * len(L); d, k = at, at + len(DFD); pos = -(-(k + len(K)) // 16) * 16; off = [0] * len(L); start = pos
    for i in range(len(L) - 1, -1, -1): off[i] = pos; pos += -(-len(L[i]) // 16) * 16   # the smallest level comes first
    with open(path, 'wb') as f:
        f.write(b'\xabKTX 20\xbb\r\n\x1a\n' + struct.pack('<9I', 145, 1, W, H, 0, 0, 1, len(L), 0) + struct.pack('<4I2Q', d, len(DFD), k, len(K), 0, 0)); [f.write(struct.pack('<3Q', o, len(x), len(x))) for o, x in zip(off, L)]; f.write(DFD + K); f.write(b'\0' * (start - f.tell()))
        for x in reversed(L): f.write(x)
    with open(path + '.json', 'w', newline='\n') as f: json.dump({'Version': 2, 'SourceFileDate': int((time.time() + 11644473600) * 1e7), 'Flags': ['FL_BITMAP_COMPRESSION', 'FL_BITMAP_MIPMAP', 'FL_BITMAP_QUALITY_HIGH'], **({'HasTransp': True} if see_through else {})}, f, separators=(',', ':'))
def dds(path_ktx2):   # for checking: the first level as a DDS that Pillow opens
    b = open(path_ktx2, 'rb').read(); W, H = struct.unpack('<2I', b[20:28]); o, n = struct.unpack('<2Q', b[80:96])
    h = struct.pack('<4s7I44x', b'DDS ', 124, 0x81007, H, W, n, 0, 1) + struct.pack('<2I4s5I', 32, 4, b'DX10', 0, 0, 0, 0, 0) + struct.pack('<5I', 0x1000, 0, 0, 0, 0) + struct.pack('<5I', 98, 3, 0, 1, 0); return h + b[o:o + n]
