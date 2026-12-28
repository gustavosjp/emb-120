import type { Metar } from './services';

/** Reads the figures of a METAR written out in full: what the tablet uses of it. null = not a METAR. */
export function parseMetar(raw: string): Metar | null {
  const s = ` ${raw.trim().toUpperCase().split(/\s(?:TEMPO|BECMG|NOSIG|RMK)\b/)[0]} `, wind = /\s(\d{3}|VRB|\/\/\/)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS|KMH)\s/.exec(s), temp = /\s(M?\d{2})\/(?:M?\d{2}|\/\/)?\s/.exec(s), q = /\s([QA])(\d{4})\b/.exec(s);
  if (!wind && !temp && !q) return null;
  const k = wind?.[4] === 'MPS' ? 1.94384 : wind?.[4] === 'KMH' ? 0.539957 : 1, kt = wind ? Math.round(Number(wind[2]) * k) : 0;
  return {
    raw: raw.trim(), dir: wind && /\d/.test(wind[1]) ? Number(wind[1]) : null, kt, gust: wind?.[3] ? Math.max(0, Math.round(Number(wind[3]) * k) - kt) : 0,
    temp: temp ? Number(temp[1].replace('M', '-')) : null, qnh: q ? (q[1] === 'Q' ? Number(q[2]) : Math.round((Number(q[2]) / 100) * 33.8639)) : null,
  };
}
/** Time of the observation in minutes of the day, UTC; null when the report does not give it. */
export function metarTime(raw: string): number | null { const m = /\b\d{2}(\d{2})(\d{2})Z\b/.exec(raw); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }
