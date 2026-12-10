const cv = document.getElementById("sky"), ctx = cv.getContext("2d");
const btn = document.getElementById("toggle"), label = document.getElementById("label");
let W, H, t = 0, k = 0, target = 0;          // k: 0 — день, 1 — ночь

let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const stars = Array.from({ length: 220 }, () => ({ x: rnd(), y: rnd() * 0.6, r: rnd() * 1.5 + 0.4, p: rnd() * 6 }));
const ridge = (base, amp, n) => Array.from({ length: n + 1 }, (_, i) =>
  base - amp * (0.5 + 0.5 * Math.sin(i * 1.9 + rnd() * 2)) * (0.6 + rnd() * 0.6));
const far = ridge(0.50, 0.26, 10), mid = ridge(0.60, 0.16, 14);
const hills = ridge(0.74, 0.06, 6);
const yurts = [[0.18, 0.76, 1], [0.30, 0.78, 0.8], [0.78, 0.77, 0.9]];
const clouds = [[0.15, 0.16, 1], [0.55, 0.10, 0.8], [0.82, 0.2, 1.1]];

function resize() { W = cv.width = innerWidth * devicePixelRatio; H = cv.height = innerHeight * devicePixelRatio; }
addEventListener("resize", resize); resize();

// цвет: день -> закат -> ночь
const mix = (a, b, s) => a.map((v, i) => v + (b[i] - v) * s);
const pal = (day, sunset, night) => {
  const c = k < 0.5 ? mix(day, sunset, k * 2) : mix(sunset, night, (k - 0.5) * 2);
  return `rgb(${c.map(Math.round)})`;
};
const clamp = v => Math.max(0, Math.min(1, v));

let ac;
function tone(f, d, type = "sine", v = 0.1, delay = 0) {
  ac = ac || new AudioContext();
  const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + delay;
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(0.001, s + d);
  o.connect(g).connect(ac.destination); o.start(s); o.stop(s + d);
}

btn.addEventListener("click", () => {
  target = 1 - target;
  try { tone(target ? 880 : 1320, 0.08, "triangle", 0.12); } catch (e) {}
  label.textContent = target ? "Нажми, чтобы встало солнце" : "Нажми, чтобы наступила ночь";
});

function layer(pts, color) {
  const step = W / (pts.length - 1);
  ctx.beginPath(); ctx.moveTo(0, H);
  pts.forEach((p, i) => ctx.lineTo(i * step, p * H));
  ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  const top = Math.min(...pts) * H, g = ctx.createLinearGradient(0, top, 0, top + H * 0.07);
  g.addColorStop(0, `rgba(240,248,255,${0.9 - k * 0.5})`); g.addColorStop(1, "rgba(240,248,255,0)");
  ctx.fillStyle = g; ctx.fill();
}

function yurt(x, y, s) {
  const r = 34 * s * devicePixelRatio;
  ctx.fillStyle = pal([245, 240, 225], [230, 180, 150], [70, 75, 100]);
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.55, 0, Math.PI, 0); ctx.fill();          // купол
  ctx.fillRect(x - r, y, r * 2, r * 0.55);                                              // стены
  ctx.fillStyle = pal([170, 60, 50], [150, 60, 50], [60, 30, 40]);
  ctx.fillRect(x - r, y + r * 0.08, r * 2, r * 0.1);                                    // орнамент
  ctx.shadowColor = "#ffb347"; ctx.shadowBlur = 25 * k * devicePixelRatio;              // свет из двери
  ctx.fillStyle = k > 0.3 ? `rgba(255,190,90,${clamp((k - 0.3) / 0.5)})` : pal([120, 70, 40], [120, 70, 40], [120, 70, 40]);
  ctx.fillRect(x - r * 0.18, y + r * 0.2, r * 0.36, r * 0.35);
  ctx.shadowBlur = 0;
}

// ---------- животные ----------
const D = () => devicePixelRatio;
function horse(x, y, s, dir, phase) {
  const u = 14 * s * D(), graze = 0.5 + 0.5 * Math.sin(t * 0.9 + phase);   // пасётся: голова вниз-вверх
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  ctx.fillStyle = pal([125, 78, 45], [110, 60, 45], [25, 22, 30]);
  ctx.strokeStyle = ctx.fillStyle; ctx.lineCap = "round";
  ctx.lineWidth = u * 0.28;
  [[-1.1, 0], [-0.7, 0.1], [0.8, 0], [1.1, 0.1]].forEach(([lx, sw]) => {               // ноги
    ctx.beginPath(); ctx.moveTo(lx * u, 0); ctx.lineTo(lx * u + Math.sin(t + sw) * 0.5, u * 1.6); ctx.stroke();
  });
  ctx.beginPath(); ctx.ellipse(0, -u * 0.1, u * 1.5, u * 0.65, 0, 0, 7); ctx.fill();         // тело
  const hx = u * 1.2, hy = -u * 0.35, ang = -0.55 + graze * 1.55;                         // шея: вверх -> к траве
  const nx = hx + Math.cos(ang) * u * 1.4, ny = hy + Math.sin(ang) * u * 1.4;
  ctx.lineWidth = u * 0.6; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(nx, ny); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(nx + Math.cos(ang + 0.9) * u * 0.35, ny + Math.sin(ang + 0.9) * u * 0.35,
    u * 0.6, u * 0.28, ang + 0.9, 0, 7); ctx.fill();                                      // голова
  ctx.lineWidth = u * 0.25; ctx.beginPath(); ctx.moveTo(-u * 1.4, -u * 0.3);               // хвост
  ctx.quadraticCurveTo(-u * 2, u * 0.2 + Math.sin(t * 3 + phase) * u * 0.3, -u * 1.9, u * 0.9); ctx.stroke();
  ctx.restore();
}
function sheep(x, y, s, phase) {
  const u = 9 * s * D(), bob = Math.sin(t * 1.3 + phase) * u * 0.08;
  ctx.fillStyle = pal([60, 50, 45], [60, 45, 45], [15, 15, 22]);
  [-0.6, 0.6].forEach(lx => ctx.fillRect(x + lx * u - u * 0.12, y, u * 0.24, u * 0.9));
  ctx.beginPath(); ctx.ellipse(x + u * 1.2, y - u * 0.35 + bob, u * 0.4, u * 0.3, 0.3, 0, 7); ctx.fill();
  ctx.fillStyle = pal([248, 246, 238], [235, 200, 180], [70, 72, 95]);
  ctx.beginPath();
  [[-0.6, -0.4], [0, -0.7], [0.6, -0.4], [-0.3, -0.1], [0.4, -0.1]].forEach(([dx, dy]) => {
    ctx.moveTo(x + dx * u + u * 0.55, y + dy * u + bob); ctx.arc(x + dx * u, y + dy * u + bob, u * 0.55, 0, 7);
  });
  ctx.fill();
}
function eagle() {                                                                           // беркут кружит днём
  const a = 1 - clamp(k * 1.8); if (a <= 0) return;
  const cx = W * (0.45 + 0.18 * Math.cos(t * 0.35)), cy = H * (0.3 + 0.05 * Math.sin(t * 0.7));
  const u = 16 * D(), flap = Math.sin(t * 5) * 0.35;
  ctx.strokeStyle = `rgba(40,30,25,${a})`; ctx.lineWidth = 3 * D(); ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(cx - u * 1.6, cy - u * (0.3 + flap)); ctx.quadraticCurveTo(cx - u * 0.7, cy - u * (0.6 + flap), cx, cy);
  ctx.quadraticCurveTo(cx + u * 0.7, cy - u * (0.6 + flap), cx + u * 1.6, cy - u * (0.3 + flap));
  ctx.stroke();
}
const flies = Array.from({ length: 26 }, () => ({ x: rnd(), y: 0.7 + rnd() * 0.2, p: rnd() * 6 }));
function fireflies() {                                                                       // светлячки ночью
  const a = clamp((k - 0.6) / 0.4); if (a <= 0) return;
  flies.forEach(f => {
    const x = (f.x + Math.sin(t * 0.3 + f.p) * 0.02) * W, y = (f.y + Math.cos(t * 0.5 + f.p) * 0.015) * H;
    ctx.shadowColor = "#e6ff7a"; ctx.shadowBlur = 10 * D();
    ctx.fillStyle = `rgba(230,255,140,${a * (0.4 + 0.6 * Math.abs(Math.sin(t * 2 + f.p)))})`;
    ctx.beginPath(); ctx.arc(x, y, 1.8 * D(), 0, 7); ctx.fill();
  });
  ctx.shadowBlur = 0;
}

function render() {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.75);
  sky.addColorStop(0, pal([74, 163, 255], [90, 70, 150], [5, 9, 28]));
  sky.addColorStop(1, pal([190, 230, 255], [255, 140, 70], [22, 30, 72]));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

  const sa = clamp((k - 0.45) * 2);                                   // звёзды
  stars.forEach(s => {
    ctx.fillStyle = `rgba(255,255,255,${sa * (0.55 + 0.45 * Math.sin(t * 2 + s.p))})`;
    ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r * devicePixelRatio, 0, 7); ctx.fill();
  });

  const aa = clamp((k - 0.7) / 0.3);                                  // северное сияние
  if (aa > 0) for (let i = 0; i < 3; i++) {
    for (let x = 0; x < W; x += 5 * devicePixelRatio) {
      const y = H * (0.18 + i * 0.06) + Math.sin(x * 0.003 / devicePixelRatio + t * 0.7 + i * 2) * H * 0.05;
      const g = ctx.createLinearGradient(0, y, 0, y + H * 0.14);
      const c = i === 1 ? "120,200,255" : "90,255,170";
      g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(0.3, `rgba(${c},${0.35 * aa})`); g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g; ctx.fillRect(x, y, 6 * devicePixelRatio, H * 0.14);
    }
  }

  const sunY = H * (0.2 + k * 0.6), moonY = H * (0.85 - k * 0.68);   // солнце садится, луна встаёт
  ctx.shadowBlur = 50 * devicePixelRatio;
  ctx.shadowColor = "#ffcf4d"; ctx.fillStyle = pal([255, 214, 80], [255, 120, 60], [255, 120, 60]);
  ctx.beginPath(); ctx.arc(W * 0.72, sunY, H * 0.07, 0, 7); ctx.fill();
  ctx.shadowColor = "#dfe6ff"; ctx.fillStyle = "#f1efd8";
  ctx.beginPath(); ctx.arc(W * 0.25, moonY, H * 0.055, 0, 7); ctx.fill();
  ctx.shadowBlur = 0;

  clouds.forEach(([cx, cy, s]) => {                                   // облака уходят ночью
    ctx.fillStyle = `rgba(255,255,255,${0.85 * (1 - clamp(k * 1.6))})`;
    const x = ((cx + t * 0.01) % 1.2 - 0.1) * W, y = cy * H, r = 26 * s * devicePixelRatio;
    ctx.beginPath();
    [[0, 0, 1], [r, -r * 0.4, 1.2], [r * 2.1, 0, 0.9]].forEach(([dx, dy, m]) => {
      ctx.moveTo(x + dx + r * m, y + dy); ctx.arc(x + dx, y + dy, r * m, 0, 7);
    });
    ctx.fill();
  });

  layer(far, pal([125, 145, 180], [120, 80, 120], [28, 36, 66]));
  layer(mid, pal([90, 120, 150], [90, 60, 95], [18, 26, 50]));
  layer(hills, pal([95, 175, 95], [110, 110, 60], [12, 32, 30]));
  yurts.forEach(([x, y, s]) => yurt(x * W, y * H, s));
  horse(W * 0.47, H * 0.775, 1, 1, 0);
  horse(W * 0.585, H * 0.79, 0.85, 1, 2.3);
  [[0.66, 0.815, 1, 0], [0.70, 0.83, 0.9, 1], [0.86, 0.82, 1.1, 2], [0.91, 0.835, 0.9, 3]]
    .forEach(([x, y, s, p]) => sheep(x * W, y * H, s, p));
  eagle();

  const ly = H * 0.86, lake = ctx.createLinearGradient(0, ly, 0, H);  // озеро
  lake.addColorStop(0, pal([110, 190, 240], [200, 110, 90], [15, 25, 60]));
  lake.addColorStop(1, pal([60, 130, 200], [90, 50, 80], [5, 10, 30]));
  ctx.fillStyle = lake; ctx.fillRect(0, ly, W, H - ly);
  ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.15 * Math.sin(t * 3)})`;
  for (let i = 0; i < 6; i++) {
    const rx = (k > 0.5 ? 0.25 : 0.72) * W, w = (60 - i * 8) * devicePixelRatio;
    ctx.fillRect(rx - w / 2 + Math.sin(t * 2 + i) * 6, ly + (8 + i * 9) * devicePixelRatio, w, 2 * devicePixelRatio);
  }

  fireflies();
  document.documentElement.style.setProperty("--k", k.toFixed(3));
}

window.step = dt => {
  t += dt;
  const sp = dt / 2.5;                                                // переход длится 2,5 с
  k = target > k ? Math.min(target, k + sp) : Math.max(target, k - sp);
  render();
};
let last = performance.now();
if (!location.search.includes("capture")) {
  (function loop(now) { step((now - last) / 1000); last = now; requestAnimationFrame(loop); })(last);
} else render();
