// Run with Node.js 20+ using "node tests/check-v13.mjs". No dependencies.
import { readFileSync } from 'node:fs';

function audit(html) {
  const check = (ok, msg) => {
    if (!ok) throw new Error(msg);
  };
  const capture = (re) => {
    const m = html.match(re);
    check(m, 'Missing field ' + re);
    return m[1];
  };
  const code = capture(/<script>([\s\S]+?)<\/script>/);
  // Parse only. No page scripts, browser permissions or external audio are run.
  new Function(code);
  new Function(capture(/const processor=\x60([\s\S]+?)\x60;/));
  const chart = JSON.parse(capture(/const pattern=(.+);/));
  const profile = JSON.parse(capture(/const profile=(.+);/));
  const bpm = Number(capture(/const B=60\/(\d+), HALF=4\*B, STEP=B\/4/));
  check(bpm === 110 && chart.length === 13, 'Tempo or phrase count changed');
  const B = 60 / bpm;
  const slots = chart.flat();
  check(slots.length === 47 && chart.slice(1).flat().length === 43, 'Slot counts');
  check(chart.every(row => [3,4].includes(row.length) &&
    row.every((k,i) => Number.isInteger(k) && k >= 0 && k < 16 && (!i || row[i-1] < k))), 'Invalid slot order');
  const delayed = chart.flatMap((r,i) => r[0] ? [i+1] : []);
  check(delayed.join(',') === '9,10,11,12' && delayed.every(i => chart[i-1][0] === 4), 'Opening rests');
  const delay = Number(capture(/if\(t<time\+(\.\d+)\)continue/));
  const slack = Math.min(...slots.map(k => 3*B - k*B/4 - delay));
  check(slack > 0, 'Nominal observation extends into preview');
  const fields = {
    tones: [profile.tones,3*18*58],
    clock: [profile.clock,chart.length*27*24],
    intro: [capture(/const intro=decodeClock\("([^"]+)"\)/),27*24],
    gaps: [capture(/const gapData=Float32Array.from\(atob\("([^"]+)"\)/),chart.length*12*24]
  };
  for (const [name,[raw,n]] of Object.entries(fields)) {
    check(/^[A-Za-z0-9+/]+={0,2}$/.test(raw) && raw.length % 4 === 0 &&
      raw.replace(/=+$/,'').length * 6 === 8*n, name + ' profile length');
  }
  const {stats,right,wrong,skip} = profile.stats;
  const total = key => stats.reduce((n,r) => n+r[key],0);
  check(stats.map(r=>r.key).join('') === 'AWD' &&
    stats.every(r => [r.good,r.bad,r.n].every(n=>Number.isInteger(n) && n>=0) && r.good+r.bad<=r.n),
    'Invalid per-key counts');
  check(total('n') === chart.slice(1).flat().length && total('good') === right &&
    total('bad') === wrong && right+wrong+skip === total('n'), 'Inconsistent scores');
  check(right===40 && wrong===0 && skip===3, 'Unexpected v13 scores');
  check(html.includes("connect-src 'none'") && !/\b(?:fetch|sendBeacon|getUserMedia|KeyboardEvent|MediaRecorder|WebSocket)\s*\(/.test(code),
    'Review network, microphone, recording or key handling');
  check([...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map(m=>m[1]).join('') ===
    'https://www.bilibili.com/video/BV1rrCezsEw1/', 'Review external references');
  return {bpm, phrases:chart.length, slots:slots.length, delayed,
    beatMs:+(1000*B).toFixed(2), nominalSlackMs:+(slack*1000).toFixed(2),
    recorded:{right, skip, wrong, n:total('n')}};
}

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
console.log(audit(html));
