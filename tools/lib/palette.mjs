// The proxy model's only texture: a 256 x 256 palette of 8 x 8 solid swatches (32 px each). Every part's uv points at the centre of
// its swatch. Written as DXT1 with a full mip chain + the MSFS .json sidecar (the F27's proven form, make-plate-dds.mjs: a material
// with only a baseColorFactor did not show in the sim), and as PNG for the browser preview.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

export const PALETTE = {
  white: [236, 238, 240], paintBlue: [24, 64, 140], paintLightBlue: [70, 140, 200], greyWing: [200, 204, 208], boot: [40, 40, 42],
  window: [20, 26, 34], windshield: [30, 40, 52], prop: [28, 28, 30], propTip: [230, 190, 20], spinner: [180, 184, 188],
  tyre: [24, 24, 24], strut: [170, 172, 176], wellDark: [60, 62, 64], navRed: [200, 20, 20], navGreen: [20, 180, 60], metal: [150, 154, 160],
  panel: [78, 82, 88], panelDark: [52, 55, 60], glareshield: [22, 22, 24], bezel: [16, 16, 18], floor: [60, 60, 64], seat: [40, 46, 60],
  yoke: [30, 30, 32], leverPower: [30, 30, 32], leverCondition: [200, 40, 30], knob: [20, 20, 20], cockpitWall: [150, 150, 146],
  overhead: [96, 100, 106], plate: [36, 36, 40], propDisc: [60, 60, 60], logo: [24, 64, 140], gearDoor: [220, 222, 224],
  // cockpit (colours sampled from EMB-120 cockpit photos: light blue-grey panels, grey yokes, black/white quadrant)
  panelBlue: [140, 152, 168], panelBlueDark: [108, 118, 132], panelSeam: [84, 92, 104], gaugeFace: [12, 12, 14], gaugeRim: [58, 62, 68],
  needle: [235, 235, 235], torqueRing: [210, 180, 40], annRed: [200, 40, 30], annAmber: [225, 150, 30], annGreen: [60, 200, 90],
  annDark: [30, 32, 34], yokeGrey: [176, 182, 190], yokeGrip: [202, 207, 214], sheepskin: [232, 228, 218], checker: [18, 18, 18],
  leverWhite: [232, 232, 228], carpet: [54, 56, 60], lining: [172, 174, 172], cduScreen: [10, 40, 20], radioFace: [18, 18, 20],
  // exterior high-detail accents (Embraer Brasilia classic livery + metallic/exhaust/glass/detail)
  bellyGrey: [214, 218, 224], paintGold: [208, 162, 52], radomeBlack: [30, 32, 36], frameDark: [26, 30, 36],
  exhaustMetal: [94, 86, 80], exhaustDark: [18, 18, 20], chrome: [222, 226, 232], wheelHub: [188, 192, 198],
  cabinGlass: [16, 28, 42], windowBezel: [176, 182, 190], doorSeam: [110, 118, 128], landingLight: [255, 248, 225],
  strobeWhite: [248, 250, 255], propDeice: [148, 152, 158],
  // hybrid cockpit (make-cockpit.mjs): matte blue-grey / dark grey, distinct switch colours
  ckPanel: [86, 98, 108], ckPlate: [99, 112, 122], ckGlare: [30, 31, 34], ckWall: [74, 81, 88], ckLining: [110, 118, 128],
  ckOverhead: [66, 71, 78], ckKnob: [24, 25, 27], ckFloor: [66, 67, 69], ckFabric: [104, 104, 104], ckFabric2: [118, 117, 115],
  ckYoke: [44, 41, 39], ckBlack: [17, 18, 20], ckRed: [176, 32, 26], ckAmber: [206, 136, 28], ckWhite: [214, 214, 208],
  ckGreen: [44, 140, 70], ckFrame: [66, 70, 74], ckBlue: [52, 92, 150], ckSteel: [172, 176, 178], ckConsole: [78, 89, 98],
  ckDarkRed: [118, 26, 24], ckIvory: [206, 206, 194],
  ckChrome: [206, 209, 211], ckBezel: [64, 66, 68], ckTrim: [176, 178, 176], ckYellow: [212, 164, 24], ckBeige: [186, 174, 154], ckTeal: [62, 130, 138], ckYokeL: [60, 55, 51], ckBrass: [170, 140, 78], ckLcd: [158, 166, 138],
  ckNickel: [128, 120, 106], ckFer: [112, 117, 120], ckGrip: [70, 55, 46], ckAlu: [168, 173, 176], ckBone: [176, 170, 154],
  // electrical compartment (lib/elec-bay.mjs); new swatches go last, models already baked keep their uv
  bayPaint: [150, 154, 138], bayRed: [104, 24, 26], bayGreen: [18, 140, 112], bayBrown: [150, 104, 44], baySleeve: [112, 100, 62], bayUnit: [30, 38, 48], bayCopper: [62, 44, 42],
  // nose hydraulic compartment (lib/hyd-bay.mjs)
  hydLime: [136, 144, 80], hydPanel: [66, 78, 54], hydPipe: [92, 92, 90], hydManifold: [104, 100, 92], hydBlue: [34, 58, 112], hydPouch: [30, 30, 32], hydTan: [150, 118, 60], exhaust: [92, 93, 96],
  // forward door (lib/main-door.mjs)
  doorOrange: [226, 92, 20], doorMaroon: [104, 34, 36], doorCream: [214, 208, 188], doorBeige: [176, 160, 122], doorCurtain: [112, 108, 106], doorBlue: [28, 112, 176],
  gearGrey: [158, 166, 170], hoseBlue: [30, 40, 62], wellBlue: [24, 96, 160], wellSteel: [96, 92, 88], primer: [140, 162, 104], ckWiper: [166, 168, 150], ckOlive: [82, 77, 57], ckOliveL: [101, 95, 71], ckHose: [112, 100, 78], oxyGreen: [20, 78, 44], hiVis: [200, 218, 24], sack: [150, 132, 104],   // main gear casting and the hoses' sleeves (lib/main-gear.mjs)
};
const NAMES = Object.keys(PALETTE);
const SIZE = 512, CELL = 32, PER_ROW = SIZE / CELL;
if (NAMES.length > PER_ROW * PER_ROW) throw new Error('palette full');

/** uv of the centre of a swatch. */
export const uvOf = (name) => {
  const i = NAMES.indexOf(name);
  if (i < 0) throw new Error(`no swatch ${name}`);
  return [((i % PER_ROW) + 0.5) / PER_ROW, (Math.floor(i / PER_ROW) + 0.5) / PER_ROW];
};

const colourAt = (x, y, size) => {
  const i = Math.floor(y / (size / PER_ROW)) * PER_ROW + Math.floor(x / (size / PER_ROW));
  return PALETTE[NAMES[i]] ?? [255, 0, 255];
};

export function writeDds(path) {
  const levels = [];
  for (let s = SIZE; s >= 4; s /= 2) levels.push(s);
  const header = Buffer.alloc(128);
  header.write('DDS ', 0, 'ascii');
  header.writeUInt32LE(124, 4);
  header.writeUInt32LE(0x1 | 0x2 | 0x4 | 0x1000 | 0x20000 | 0x80000, 8);
  header.writeUInt32LE(SIZE, 12); header.writeUInt32LE(SIZE, 16);
  header.writeUInt32LE((SIZE / 4) * (SIZE / 4) * 8, 20);
  header.writeUInt32LE(levels.length, 28);
  header.writeUInt32LE(32, 76); header.writeUInt32LE(0x4, 80); header.write('DXT1', 84, 'ascii');
  header.writeUInt32LE(0x1000 | 0x8 | 0x400000, 108);
  const blocks = [];
  for (const s of levels) {
    for (let by = 0; by < s / 4; by++) {
      for (let bx = 0; bx < s / 4; bx++) {
        const [r, g, b] = colourAt(bx * 4 + 2, by * 4 + 2, s);   // solid block (cells stay >= 4 px down to the 32 px level)
        const c = ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);
        const blk = Buffer.alloc(8);
        blk.writeUInt16LE(c, 0); blk.writeUInt16LE(c, 2); blk.writeUInt32LE(0, 4);
        blocks.push(blk);
      }
    }
  }
  writeFileSync(path, Buffer.concat([header, ...blocks]));
  writeFileSync(`${path}.json`, JSON.stringify({ Version: 2, SourceFileDate: 133688302360000000, Flags: ['FL_BITMAP_COMPRESSION', 'FL_BITMAP_MIPMAP'] }));
}

export const writePng = (path) => encodePng(path, SIZE, SIZE, 3, (x, y) => colourAt(x, y, SIZE));
/** RGBA PNG from a pixel function (x, y) -> [r, g, b, a], 0..255. */
export const writeRgba = (path, w, h, at) => encodePng(path, w, h, 4, at);

function encodePng(path, w, h, ch, at) {
  const line = w * ch + 1, raw = Buffer.alloc(line * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) at(x, y).forEach((v, k) => { raw[y * line + 1 + x * ch + k] = Math.round(Math.min(255, Math.max(0, v))); });
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = ch === 4 ? 6 : 2;
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
