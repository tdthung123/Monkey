import icons from './content/icons.json';
import { VN_ICONS, VN_NAMES, VN_SCENES } from './content/vietnam-art';
import { ICON_NAMES } from './content/vocab';

/**
 * Every picture is an SVG built in the browser from an "art id":
 *   cat                       an icon from icons.json (Fluent Emoji, MIT)
 *   shape:circle:red          a coloured shape
 *   count:5:red-apple         five apples in rows
 *   scale:0.5:elephant        a smaller elephant in the same frame
 *   shadow:cat                the silhouette
 *   row:cat,dog,?             pictures side by side, "?" is an empty box
 *   scene:hue                 a place in Vietnam, 160x100; `scene:hue:square` is its middle
 *   grid:sky:a,b,c,...        a 3x3 picture (jigsaw, spot the difference), "" is an empty place
 */
export interface Art {
  url: string;
  alt: string;
}

const ICONS: Record<string, string> = { ...icons, ...VN_ICONS };

export const COLORS: Record<string, { hex: string; name: string }> = {
  red: { hex: '#ef4444', name: 'đỏ' },
  yellow: { hex: '#facc15', name: 'vàng' },
  blue: { hex: '#3b82f6', name: 'xanh dương' },
  green: { hex: '#22c55e', name: 'xanh lá' },
  orange: { hex: '#fb7c1e', name: 'cam' },
  purple: { hex: '#8b5cf6', name: 'tím' },
  pink: { hex: '#f9a8d4', name: 'hồng' },
  brown: { hex: '#8b5a2b', name: 'nâu' },
  black: { hex: '#1f2937', name: 'đen' },
  white: { hex: '#ffffff', name: 'trắng' },
};

export const SHAPES: Record<string, { body: string; name: string }> = {
  circle: { body: '<circle cx="16" cy="16" r="13"/>', name: 'hình tròn' },
  square: { body: '<rect x="4" y="4" width="24" height="24" rx="1.5"/>', name: 'hình vuông' },
  triangle: { body: '<path d="M16 3.5 30 28H2Z"/>', name: 'hình tam giác' },
  rectangle: {
    body: '<rect x="1.5" y="8" width="29" height="16" rx="1.5"/>',
    name: 'hình chữ nhật',
  },
  oval: { body: '<ellipse cx="16" cy="16" rx="14.5" ry="9"/>', name: 'hình bầu dục' },
  star: {
    body: '<path d="m16 2.5 4.1 8.9 9.7 1.1-7.2 6.6 1.9 9.6L16 23.9l-8.5 4.8 1.9-9.6-7.2-6.6 9.7-1.1Z"/>',
    name: 'hình ngôi sao',
  },
  heart: {
    body: '<path d="M16 28.5C6 21 2 16.500 2 11a7.300 7.300 0 0 1 14-3 7.300 7.300 0 0 1 14 3c0 5.500-4 10-14 17.500Z"/>',
    name: 'hình trái tim',
  },
};

const BACKDROPS: Record<string, string> = {
  farm: '<rect width="96" height="96" fill="#bfe6fb"/><path d="M0 40Q24 26 48 38T96 34V96H0Z" fill="#b5e08c"/><path d="M0 68Q30 56 60 66T96 62V96H0Z" fill="#8fcf6a"/>',
  sea: '<rect width="96" height="96" fill="#8fd6f2"/><path d="M0 32Q12 27 24 32T48 32 72 32 96 32V96H0Z" fill="#55b8e6"/><path d="M0 78Q30 68 60 77T96 74V96H0Z" fill="#f3dca0"/>',
  town: '<rect width="96" height="96" fill="#fde8c8"/><rect y="32" width="96" height="32" fill="#c9e8b6"/><rect y="64" width="96" height="32" fill="#b8bec9"/><path d="M4 95h12M28 95h12M52 95h12M76 95h12" stroke="#fff" stroke-width="2"/>',
};

/** Icons are drawn in a 32x32 box. */
function body(id: string): { svg: string; w: number; h: number; alt: string } {
  const [kind, ...rest] = id.split(':');
  const inner = rest.slice(1).join(':');
  const place = (child: string, x: number, y: number, size: number) => {
    const b = body(child);
    const k = size / Math.max(b.w, b.h);
    return `<g transform="translate(${x + (size - b.w * k) / 2} ${y + (size - b.h * k) / 2}) scale(${k})">${b.svg}</g>`;
  };

  if (kind === 'shape') {
    const [shape, color] = rest;
    const s = SHAPES[shape];
    const c = COLORS[color];
    const outline = color === 'white' ? '#9ca3af' : 'none';
    return {
      svg: `<g fill="${c.hex}" stroke="${outline}">${s.body}</g>`,
      w: 32,
      h: 32,
      alt: `${s.name} màu ${c.name}`,
    };
  }
  if (kind === 'count') {
    const n = Number(rest[0]);
    const cols = n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
    const rows = Math.ceil(n / cols);
    const svg = Array.from({ length: n }, (_, i) =>
      place(inner, (i % cols) * 34, Math.floor(i / cols) * 34, 32),
    ).join('');
    return { svg, w: cols * 34 - 2, h: rows * 34 - 2, alt: `${n} ${body(inner).alt}` };
  }
  if (kind === 'scale') {
    const size = 32 * Number(rest[0]);
    // Standing on the ground, so only the size differs.
    return {
      svg: place(inner, (32 - size) / 2, 32 - size, size),
      w: 32,
      h: 32,
      alt: body(inner).alt,
    };
  }
  if (kind === 'shadow') {
    const child = rest.join(':');
    const svg =
      '<filter id="shadow"><feColorMatrix values="0 0 0 0 .22 0 0 0 0 .27 0 0 0 0 .37 0 0 0 1 0"/></filter>' +
      `<g filter="url(#shadow)">${body(child).svg}</g>`;
    return { svg, w: 32, h: 32, alt: 'bóng đen' };
  }
  if (kind === 'row') {
    const parts = rest.join(':').split(',');
    const svg = parts
      .map((p, i) =>
        p === '?'
          ? `<rect x="${i * 36 + 1.5}" y="1.5" width="29" height="29" rx="6" fill="#fff8e1" stroke="#e0a800" stroke-width="2" stroke-dasharray="4 3"/><circle cx="${i * 36 + 16}" cy="16" r="3" fill="#e0a800"/>`
          : place(p, i * 36, 0, 32),
      )
      .join('');
    const alt = parts.map((p) => (p === '?' ? 'ô trống' : body(p).alt)).join(', ');
    return { svg, w: parts.length * 36 - 4, h: 32, alt };
  }
  if (kind === 'scene') {
    const svg = VN_SCENES[rest[0]];
    if (!svg) throw new Error(`Thiếu cảnh: ${id}`);
    return rest[1] === 'square'
      ? { svg: `<g transform="translate(-30 0)">${svg}</g>`, w: 100, h: 100, alt: 'bức tranh' }
      : { svg, w: 160, h: 100, alt: 'bức tranh' };
  }
  if (kind === 'grid') {
    const places = inner.split(',');
    const svg =
      BACKDROPS[rest[0]] +
      places
        .map((p, i) => (p ? place(p, (i % 3) * 32 + 3, Math.floor(i / 3) * 32 + 3, 26) : ''))
        .join('');
    return { svg, w: 96, h: 96, alt: 'bức tranh' };
  }
  const icon = ICONS[id];
  if (!icon) throw new Error(`Thiếu hình: ${id}`);
  return { svg: icon, w: 32, h: 32, alt: ICON_NAMES[id] ?? VN_NAMES[id] ?? '' };
}

const cache = new Map<string, Art>();

export function art(id?: string | null): Art | undefined {
  if (!id) return undefined;
  let result = cache.get(id);
  if (!result) {
    const { svg, w, h, alt } = body(id);
    const doc = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 8}" height="${h * 8}">${svg}</svg>`;
    result = { url: `data:image/svg+xml,${encodeURIComponent(doc)}`, alt };
    cache.set(id, result);
  }
  return result;
}
