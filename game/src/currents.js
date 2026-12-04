// Ion slipstream currents: flowing directional cosmic corridors between sectors
// that accelerate ships with zero propellant burn and make route planning tactical.

import { hypot } from './random.js';

export function buildSlipstreams(sites) {
  const byId = (id) => sites.find((s) => s.id === id);
  const routes = [
    { id: 'amber_drift', name: 'Amber Rim Slipstream', color: '#ffd584', width: 68, speed: 145, ids: ['vespera', 'cryo_nereid', 'saffron_v', 'cinder_spire'] },
    { id: 'cobalt_jet', name: 'Cobalt Ion Jet', color: '#7af2ea', width: 72, speed: 165, ids: ['saffron_v', 'orrery_isle', 'cerulean_ix', 'meridian_ark'] },
    { id: 'cinder_arc', name: 'Cinder Verge Current', color: '#ff8a5b', width: 76, speed: 185, ids: ['pelagia', 'pyre_twins', 'vault_alpha', 'helios_heart'] },
    { id: 'aethel_return', name: 'Aethel Return Corridor', color: '#57cc99', width: 74, speed: 175, returnOnly: true, ids: ['helios_heart', 'cinder_spire', 'halcyon', 'aethel_station'] },
  ];
  const streams = [];
  for (const r of routes) {
    const pts = r.ids.map(byId).filter(Boolean).map((s) => ({ x: s.x, y: s.y }));
    if (pts.length < 2) continue;
    const samples = [];
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, len = Math.max(1, hypot(dx, dy));
      const bow = (i % 2 === 0 ? 1 : -1) * Math.min(140, len * 0.18);
      const cx = (a.x + b.x) * 0.5 + (-dy / len) * bow, cy = (a.y + b.y) * 0.5 + (dx / len) * bow;
      for (let k = i === 0 ? 0 : 1; k <= 14; k += 1) {
        const t = k / 14, inv = 1 - t;
        samples.push({ x: inv * inv * a.x + 2 * inv * t * cx + t * t * b.x, y: inv * inv * a.y + 2 * inv * t * cy + t * t * b.y });
      }
    }
    streams.push({ ...r, returnOnly: Boolean(r.returnOnly), points: samples });
  }
  return streams;
}

export function sampleSlipstreamAt(x, y, streams, returnBoostActive = false) {
  for (const st of streams) {
    if (st.returnOnly && !returnBoostActive) continue;
    const pts = st.points;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
      if (l2 < 1) continue;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2));
      const dist = hypot(x - (a.x + dx * t), y - (a.y + dy * t));
      if (dist <= st.width) {
        const len = Math.sqrt(l2), f = 1 - (dist / st.width) * 0.55;
        return { stream: st, fx: (dx / len) * st.speed * f, fy: (dy / len) * st.speed * f, strength: f };
      }
    }
  }
  return null;
}
