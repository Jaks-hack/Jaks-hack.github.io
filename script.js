const cv = document.getElementById("sky"), ctx = cv.getContext("2d");
const card = document.getElementById("card"), msg = document.getElementById("msg");
const PASSWORD = "manas2026";
let W, H, t = 0;
const pulses = [], state = { storm: -1e9, dawn: 1e9 };

// звёзды и горы генерируются один раз
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const stars = Array.from({ length: 260 }, () => ({ x: rnd(), y: rnd() * 0.75, r: rnd() * 1.6 + 0.4, p: rnd() * 6 }));
const ridge = (base, amp, n) => Array.from({ length: n + 1 }, (_, i) =>
  base - amp * (0.5 + 0.5 * Math.sin(i * 1.7 + rnd() * 2)) * (0.6 + rnd() * 0.6));
const layers = [
  { pts: ridge(0.62, 0.30, 9), color: "#1b2540" },
  { pts: ridge(0.74, 0.22, 13), color: "#111a30" },
  { pts: ridge(0.86, 0.14, 18), color: "#0a1020" },
];

function resize() { W = cv.width = innerWidth * devicePixelRatio; H = cv.height = innerHeight * devicePixelRatio; }
addEventListener("resize", resize); resize();

// звуки: Web Audio без файлов
let ac;
function tone(freq, dur, type = "sine", vol = 0.15, delay = 0) {
  ac = ac || new AudioContext();
  const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + delay;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.001, s + dur);
  o.connect(g).connect(ac.destination); o.start(s); o.stop(s + dur);
}
const sfx = {
  key: () => tone(1300 + Math.random() * 400, 0.05, "sine", 0.06),
  error: () => { tone(150, 0.28, "square", 0.12); tone(150, 0.28, "square", 0.12, 0.4); },
  ok: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 1.5, "sine", 0.1, i * 0.09)),
};

// каждая клавиша запускает импульс света в небо
document.querySelectorAll("input").forEach(inp => inp.addEventListener("input", () => {
  sfx.key();
  const r = inp.getBoundingClientRect();
  pulses.push({ x: (r.left + r.width * Math.random()) * devicePixelRatio, y: r.top * devicePixelRatio, t0: t });
  card.classList.remove("error"); msg.textContent = "";
}));

card.addEventListener("submit", e => {
  e.preventDefault();
  if (document.getElementById("pass").value === PASSWORD) {
    sfx.ok();
    state.dawn = t; msg.style.color = "#ffd28a"; msg.textContent = "Добро пожаловать, Жумабек!";
  } else {
    navigator.vibrate?.([250, 120, 250]);   // вибрация телефона
    sfx.error();
    state.storm = t; card.classList.add("error"); msg.style.color = "#ff8095"; msg.textContent = "Неверный пароль";
  }
});

function mountains() {
  layers.forEach((l, k) => {
    const step = W / (l.pts.length - 1);
    ctx.beginPath(); ctx.moveTo(0, H);
    l.pts.forEach((p, i) => ctx.lineTo(i * step, p * H));
    ctx.lineTo(W, H); ctx.closePath();
    ctx.fillStyle = l.color; ctx.fill();
    const top = Math.min(...l.pts) * H;                      // снег на вершинах
    const g = ctx.createLinearGradient(0, top, 0, top + H * 0.08);
    g.addColorStop(0, `rgba(235,245,255,${0.85 - k * 0.25})`); g.addColorStop(1, "rgba(235,245,255,0)");
    ctx.fillStyle = g; ctx.fill();
  });
}

function render() {
  const dawn = Math.min(1, Math.max(0, (t - state.dawn) / 2.5));
  const storm = Math.max(0, 1 - (t - state.storm) / 1.6);

  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, `rgb(${5 + dawn * 40},${8 + dawn * 30},${22 + dawn * 60})`);
  sky.addColorStop(0.7, `rgb(${20 + dawn * 220},${25 + dawn * 110},${60 + dawn * 70})`);
  sky.addColorStop(1, `rgb(${30 + dawn * 225},${30 + dawn * 160},${70 + dawn * 40})`);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

  stars.forEach(s => {
    const a = (0.5 + 0.5 * Math.sin(t * 2 + s.p)) * (1 - dawn * 0.8);
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r * devicePixelRatio, 0, 7); ctx.fill();
  });

  for (let i = pulses.length - 1; i >= 0; i--) {          // импульсы от клавиш
    const p = pulses[i], k = (t - p.t0) / 1.2;
    if (k > 1) { pulses.splice(i, 1); continue; }
    const y = p.y - k * p.y, g = ctx.createLinearGradient(p.x, y, p.x, y + 80 * devicePixelRatio);
    g.addColorStop(0, `rgba(139,233,255,${1 - k})`); g.addColorStop(1, "rgba(139,233,255,0)");
    ctx.strokeStyle = g; ctx.lineWidth = 3 * devicePixelRatio;
    ctx.shadowColor = "#8be9ff"; ctx.shadowBlur = 14 * devicePixelRatio;
    ctx.beginPath(); ctx.moveTo(p.x, y); ctx.lineTo(p.x, y + 80 * devicePixelRatio); ctx.stroke();
    ctx.fillStyle = `rgba(200,245,255,${1 - k})`;
    ctx.beginPath(); ctx.arc(p.x, y, 4 * devicePixelRatio, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
  }

  if (dawn > 0) {                                           // солнце встаёт из-за гор
    const sy = H * (0.95 - 0.3 * dawn), sun = ctx.createRadialGradient(W / 2, sy, 0, W / 2, sy, H * 0.6);
    sun.addColorStop(0, `rgba(255,220,150,${dawn})`); sun.addColorStop(1, "rgba(255,150,100,0)");
    ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
  }
  mountains();
  if (storm > 0) {                                          // красная буря при ошибке
    ctx.fillStyle = `rgba(255,30,60,${storm * 0.45 * (0.6 + 0.4 * Math.sin(t * 40))})`;
    ctx.fillRect(0, 0, W, H);
  }

  const born = Math.min(1, t / 1.2), shake = Math.sin(t * 70) * storm * 10;
  card.style.opacity = born;
  card.style.transform = `translate(calc(-50% + ${shake}px), calc(-50% + ${(1 - born) * 30}px)) scale(${0.9 + born * 0.1})`;
}

// обычный режим: анимация по реальному времени
let last = performance.now();
window.step = dt => { t += dt; render(); };
if (!location.search.includes("capture")) {
  (function loop(now) { step((now - last) / 1000); last = now; requestAnimationFrame(loop); })(last);
} else render();
