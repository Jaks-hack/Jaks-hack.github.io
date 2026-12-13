// ========== ЗВУКИ (создаются кодом, без аудиофайлов) ==========
let audio = null;
let muted = false;

let master = null;
let reverb = null;

function ac() {
  if (!audio) {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    // общий выход: компрессор, чтобы звуки были ровными и не хрипели
    const comp = audio.createDynamicsCompressor();
    comp.connect(audio.destination);
    master = audio.createGain();
    master.gain.value = 0.9;
    master.connect(comp);
    // эхо зала (реверберация) — делает звуки объёмными и «волшебными»
    reverb = audio.createConvolver();
    const len = audio.sampleRate * 2.2;
    const ir = audio.createBuffer(2, len, audio.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    reverb.buffer = ir;
    const wet = audio.createGain();
    wet.gain.value = 0.35;
    reverb.connect(wet).connect(comp);
  }
  if (audio.state === "suspended") audio.resume();
  return audio;
}

// куда отправлять звук: сухой выход + немного в эхо
function out(node, echo = 0.5) {
  node.connect(master);
  if (echo > 0) {
    const g = audio.createGain();
    g.gain.value = echo;
    node.connect(g).connect(reverb);
  }
}

// простой тон с плавным началом и концом
function tone(freq, start, dur, type = "sine", vol = 0.2, slideTo = null, echo = 0.4) {
  if (muted) return;
  const a = ac();
  const t = a.currentTime + start;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  out(gain, echo);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

// колокольчик: основной тон + обертоны, долго звенит
function bell(freq, start, vol = 0.15, dur = 1.6) {
  tone(freq, start, dur, "sine", vol, null, 0.7);
  tone(freq * 2.01, start, dur * 0.6, "sine", vol * 0.4, null, 0.7);
  tone(freq * 3.02, start, dur * 0.35, "sine", vol * 0.2, null, 0.7);
}

// шум: attack — сколько секунд нарастает, filterTo — куда «едет» фильтр
function noise(start, dur, vol = 0.3, filterFreq = 1000, filterType = "lowpass",
               attack = 0.005, filterTo = null, q = 1, echo = 0.3) {
  if (muted) return;
  const a = ac();
  const t = a.currentTime + start;
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * (dur + 0.1)), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = filterType;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(filterFreq, t);
  if (filterTo) filter.frequency.exponentialRampToValueAtTime(filterTo, t + dur);
  const gain = a.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain);
  out(gain, echo);
  src.start(t);
  src.stop(t + dur + 0.1);
}

const sfx = {
  // подарок трясётся: глухой стук коробки и звон внутри
  rattle() {
    for (let i = 0; i < 6; i++) {
      tone(140 + Math.random() * 40, i * 0.13, 0.12, "sine", 0.25, 70, 0.1);
      noise(i * 0.13, 0.08, 0.12, 1800, "bandpass", 0.003, null, 3, 0.1);
      if (i % 2) tone(2400 + Math.random() * 800, i * 0.13 + 0.03, 0.15, "sine", 0.04, null, 0.3);
    }
  },
  // подарок открылся: «пуф» конфетти + сверкающая волшебная лесенка
  giftOpen() {
    noise(0, 0.35, 0.45, 2500, "lowpass", 0.004, 400, 1, 0.4);
    tone(180, 0, 0.3, "sine", 0.35, 60, 0.2);
    [784, 988, 1175, 1568, 1976, 2349, 3136].forEach((f, i) => bell(f, 0.12 + i * 0.06, 0.09, 1.2));
    noise(0.15, 1.2, 0.05, 6000, "highpass", 0.2, null, 1, 0.8);
  },
  // шарик лопнул: резкий «бах» с хвостиком
  pop() {
    noise(0, 0.09, 0.7, 5000, "lowpass", 0.001, 800, 1, 0.3);
    tone(900, 0, 0.12, "triangle", 0.15, 150, 0.2);
    tone(1500 + Math.random() * 600, 0.05, 0.25, "sine", 0.05, 2500, 0.5);
  },
  // задули свечку: мягкий выдох «ффуух» + тихий «пшш» огонька
  blow() {
    noise(0, 0.7, 0.22, 600, "bandpass", 0.18, 1800, 0.8, 0.2);
    noise(0.05, 0.6, 0.08, 3000, "highpass", 0.15, null, 1, 0.2);
    tone(1800, 0.45, 0.4, "sine", 0.03, 900, 0.6);
  },
  // все свечи задуты: волшебный перезвон
  wish() {
    [1047, 1319, 1568, 2093, 1568, 2093, 2637].forEach((f, i) => bell(f, i * 0.09, 0.1, 1.8));
    noise(0, 1.5, 0.04, 7000, "highpass", 0.3, null, 1, 0.9);
  },
  // карточка перевернулась: «вжух» + блеск
  flip() {
    noise(0, 0.25, 0.25, 500, "bandpass", 0.05, 4000, 1.5, 0.2);
    bell(1319, 0.15, 0.08, 0.8);
    bell(1976, 0.22, 0.06, 0.8);
  },
  // буква в письме: тихий клик печатной машинки
  type() {
    noise(0, 0.03, 0.1, 3500 + Math.random() * 1500, "bandpass", 0.001, null, 4, 0.05);
  },
  // кнопка «Дальше»: весёлое «плинь-плинь»
  click() {
    bell(1047, 0, 0.1, 0.5);
    bell(1568, 0.07, 0.1, 0.6);
  },
  // салют: свист ракеты, мощный бум и долгий треск искр
  firework() {
    const pitch = 0.8 + Math.random() * 0.4;
    tone(400 * pitch, 0, 0.65, "sine", 0.06, 2200 * pitch, 0.3);
    noise(0, 0.65, 0.05, 3000, "bandpass", 0.3, 6000, 5, 0.2);
    // бум
    tone(110, 0.65, 0.9, "sine", 0.6, 35, 0.6);
    noise(0.65, 1.3, 0.6, 1200, "lowpass", 0.004, 150, 1, 0.8);
    // треск искр
    for (let i = 0; i < 30; i++) {
      noise(0.9 + Math.random() * 1.3, 0.02 + Math.random() * 0.03, 0.15 + Math.random() * 0.15,
            3000 + Math.random() * 5000, "highpass", 0.001, null, 1, 0.5);
    }
  }
};

// кнопка включения/выключения звука
const soundBtn = document.getElementById("sound");
soundBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  muted = !muted;
  soundBtn.textContent = muted ? "🔇" : "🔊";
  ac();
});


// ========== Пожелания в шариках ==========
const WISHES = [
  ["🎁", "Пусть в новом году сбудутся все твои мечты!"],
  ["💰", "Желаю много денег и мало забот!"],
  ["❤️", "Пусть рядом всегда будут близкие люди!"],
  ["🍀", "Удачи во всём, за что возьмёшься!"],
  ["😄", "Побольше смеха и поводов для радости!"],
  ["🏔️", "Покоряй новые вершины, как горы Кыргызстана!"],
  ["💪", "Крепкого здоровья тебе и твоей семье!"]
];

// ========== Имя из ссылки (?to=Имя) ==========
const params = new URLSearchParams(location.search);
const friend = (params.get("to") || "").trim().slice(0, 30);
if (friend) {
  document.getElementById("to").textContent = friend + ", это для тебя! 🎄";
  document.title = friend + ", с Новым годом!";
}

// ========== Звёзды и снег ==========
const starsBox = document.getElementById("stars");
for (let i = 0; i < 90; i++) {
  const s = document.createElement("div");
  s.className = "twinkle";
  s.style.left = Math.random() * 100 + "vw";
  s.style.top = Math.random() * 70 + "vh";
  s.style.animationDuration = 1.5 + Math.random() * 3 + "s";
  s.style.animationDelay = -Math.random() * 3 + "s";
  starsBox.appendChild(s);
}
const snowBox = document.getElementById("snow");
for (let i = 0; i < 50; i++) {
  const f = document.createElement("span");
  f.className = "flake";
  f.textContent = "❄";
  f.style.left = Math.random() * 100 + "vw";
  f.style.fontSize = 8 + Math.random() * 16 + "px";
  f.style.animationDuration = 7 + Math.random() * 9 + "s";
  f.style.animationDelay = -Math.random() * 16 + "s";
  snowBox.appendChild(f);
}

// ========== Счётчик до Нового года ==========
const now0 = new Date();
// после 1 января показываем уже наступивший год
const nextYear = now0.getMonth() === 0 && now0.getDate() <= 14 ? now0.getFullYear() : now0.getFullYear() + 1;
document.getElementById("year").textContent = nextYear;
const target = new Date(nextYear, 0, 1, 0, 0, 0);
let celebrated = false;

function updateTimer() {
  const diff = target - new Date();
  if (diff <= 0) {
    if (!celebrated) celebrate();
    return;
  }
  const sec = Math.floor(diff / 1000);
  document.getElementById("d").textContent = Math.floor(sec / 86400);
  document.getElementById("h").textContent = Math.floor(sec / 3600) % 24;
  document.getElementById("m").textContent = Math.floor(sec / 60) % 60;
  document.getElementById("s").textContent = sec % 60;
  // последние 10 секунд — тиканье
  if (sec <= 10 && treeLit) tone(sec === 0 ? 1760 : 1320, 0, 0.15, "sine", 0.12);
}
updateTimer();
setInterval(updateTimer, 1000);

// ========== Ёлка: гирлянды и шарики ==========
const SVGNS = "http://www.w3.org/2000/svg";
const lightsG = document.getElementById("lights");
const ballsG = document.getElementById("balls");
const LIGHT_COLORS = ["#ff4d6d", "#ffd166", "#4cc9f0", "#7ee8a2", "#c77dff"];

// гирлянды идут дугами по ярусам ёлки
const garlands = [
  { y1: 105, y2: 135, x1: 110, x2: 195 },
  { y1: 175, y2: 215, x1: 95, x2: 215 },
  { y1: 245, y2: 300, x1: 70, x2: 240 }
];
const bulbs = [];
garlands.forEach((g) => {
  const n = 9;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const c = document.createElementNS(SVGNS, "circle");
    c.setAttribute("cx", g.x1 + (g.x2 - g.x1) * t);
    c.setAttribute("cy", g.y1 + (g.y2 - g.y1) * t + Math.sin(t * Math.PI) * 10);
    c.setAttribute("r", 5);
    c.setAttribute("class", "bulb");
    c.dataset.color = LIGHT_COLORS[bulbs.length % LIGHT_COLORS.length];
    c.style.animationDelay = (bulbs.length % 4) * 0.3 + "s";
    lightsG.appendChild(c);
    bulbs.push(c);
  }
});

// шарики-сюрпризы
const BALL_POS = [[130, 140], [175, 170], [110, 205], [200, 250], [95, 280], [150, 265], [225, 300]];
const BALL_COLORS = ["#e63946", "#ffd166", "#4cc9f0", "#c77dff", "#ff8c42", "#7ee8a2", "#f72585"];
BALL_POS.forEach(([x, y], i) => {
  const g = document.createElementNS(SVGNS, "g");
  g.setAttribute("class", "ball");
  const ball = document.createElementNS(SVGNS, "circle");
  ball.setAttribute("cx", x); ball.setAttribute("cy", y); ball.setAttribute("r", 11);
  ball.setAttribute("fill", BALL_COLORS[i]);
  const shine = document.createElementNS(SVGNS, "circle");
  shine.setAttribute("cx", x - 4); shine.setAttribute("cy", y - 4); shine.setAttribute("r", 3);
  shine.setAttribute("class", "ball-shine");
  g.append(ball, shine);
  g.addEventListener("click", (e) => {
    e.stopPropagation();
    openWish(i, g);
  });
  ballsG.appendChild(g);
});

let treeLit = false;
document.getElementById("tree").addEventListener("click", () => {
  if (treeLit) return;
  treeLit = true;
  ac();
  document.getElementById("hint").textContent = "Нажимай на шарики — в них пожелания 🎁";
  // огоньки зажигаются по одному
  bulbs.forEach((b, i) => {
    setTimeout(() => {
      b.style.fill = b.dataset.color;
      b.classList.add("on");
      b.style.filter = "drop-shadow(0 0 4px " + b.dataset.color + ")";
      bell(600 + (i % 9) * 80, 0, 0.05, 0.5);
    }, i * 70);
  });
  // звезда
  setTimeout(() => {
    document.getElementById("star").classList.add("on");
    sfx.wish();
    const r = document.getElementById("star").getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, 80);
    document.getElementById("share").classList.remove("hidden");
  }, bulbs.length * 70 + 200);
  // если Новый год уже наступил — сразу салют
  if (new Date() >= target) setTimeout(celebrate, bulbs.length * 70 + 800);
});

// ========== Окошко с пожеланием ==========
let opened = 0;
function openWish(i, g) {
  if (!treeLit) { document.getElementById("tree").dispatchEvent(new Event("click")); return; }
  sfx.flip();
  const r = g.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 2, 40);
  if (!g.classList.contains("opened")) { g.classList.add("opened"); opened++; }
  document.getElementById("popup-emoji").textContent = WISHES[i][0];
  document.getElementById("popup-text").textContent = WISHES[i][1];
  document.getElementById("popup").classList.remove("hidden");
}
document.getElementById("popup-close").addEventListener("click", () => {
  sfx.click();
  document.getElementById("popup").classList.add("hidden");
  // все шарики открыты — праздничный салют
  if (opened === BALL_POS.length && !celebrated) celebrate();
});

// ========== Праздник: надпись, мелодия, салют ==========
function celebrate() {
  celebrated = true;
  document.getElementById("countdown").classList.add("hidden");
  document.getElementById("title").classList.remove("hidden");
  if (!muted && audio) playJingle();
  function launch() {
    const x = canvas.width * (0.15 + Math.random() * 0.7);
    const y = canvas.height * (0.1 + Math.random() * 0.35);
    sfx.firework();
    setTimeout(() => firework(x, y), 650);
  }
  launch();
  setInterval(launch, 1300);
}

// «Jingle Bells» (народная мелодия, общественное достояние)
function playJingle() {
  const E = 659, G = 784, C = 523, D = 587, F = 698;
  const notes = [
    [E, 1], [E, 1], [E, 2], [E, 1], [E, 1], [E, 2],
    [E, 1], [G, 1], [C, 1.5], [D, .5], [E, 4],
    [F, 1], [F, 1], [F, 1.5], [F, .5], [F, 1], [E, 1], [E, 1], [E, .5], [E, .5],
    [E, 1], [D, 1], [D, 1], [E, 1], [D, 2], [G, 2]
  ];
  const beat = 0.22;
  let t = 0.4;
  notes.forEach(([f, d]) => {
    bell(f, t, 0.11, d * beat * 2.5);
    t += d * beat;
  });
  // бубенчики на каждую долю
  for (let i = 0; i < 32; i++) noise(0.4 + i * beat * 2, 0.08, 0.06, 7000, "highpass", 0.002, null, 1, 0.3);
}

// ========== Поделиться ==========
document.getElementById("make").addEventListener("click", async () => {
  sfx.click();
  const name = document.getElementById("friend").value.trim();
  const url = location.origin + location.pathname + (name ? "?to=" + encodeURIComponent(name) : "");
  try {
    if (navigator.share) {
      await navigator.share({ title: "С Новым годом! 🎄", url });
      return;
    }
    await navigator.clipboard.writeText(url);
  } catch (e) {
    prompt("Скопируй ссылку:", url);
    return;
  }
  document.getElementById("copied").classList.remove("hidden");
});

// ========== Частицы: конфетти и салют ==========
const canvas = document.getElementById("fx");
const ctx = canvas.getContext("2d");
let parts = [];
function resize() { canvas.width = innerWidth; canvas.height = innerHeight; }
resize();
addEventListener("resize", resize);
const FX_COLORS = ["#ffd166", "#ff4d6d", "#4cc9f0", "#7ee8a2", "#c77dff", "#ffffff"];
const rc = () => FX_COLORS[Math.floor(Math.random() * FX_COLORS.length)];

function burst(x, y, n = 60) {
  for (let i = 0; i < n; i++) {
    parts.push({ x, y, vx: (Math.random() - 0.5) * 10, vy: -Math.random() * 9 - 2, g: 0.25,
      size: 4 + Math.random() * 5, color: rc(), life: 70 + Math.random() * 50, trail: false });
  }
}
function firework(x, y) {
  const color = rc(), color2 = rc();
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2, sp = 2 + Math.random() * 4;
    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0.04,
      size: 2.5, color: i % 3 ? color : color2, life: 70 + Math.random() * 40, trail: true });
  }
}
(function loop() {
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "lighter";
  parts = parts.filter((p) => p.life > 0);
  for (const p of parts) {
    p.vy += p.g; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.life--;
    ctx.globalAlpha = Math.min(1, p.life / 30);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.trail ? p.size : p.size / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(loop);
})();
