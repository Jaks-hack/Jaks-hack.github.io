// ========== 1. Данные поздравления ==========
// Если ссылку сделали в админ-панели, данные лежат после знака # в адресе.
// Если нет, берутся эти тексты по умолчанию.
const DEFAULTS = {
  name: "Сестрёнка",
  age: 8,
  from: "Твой брат",
  emoji: "🦄",
  theme: "pink",
  subtitle: "Твой день рождения в первый день года, значит, весь год твой!",
  wishes: [
    "Пусть каждый день будет весёлым! 😄",
    "Пусть сбудутся все твои мечты! 🌟",
    "Будь здоровой и самой счастливой! 💖"
  ],
  letter: "Дорогая сестрёнка!\nПоздравляю тебя с днём рождения! Ты у меня самая лучшая. Расти большой, умной и доброй. Я всегда буду рядом!",
  final: "ты самая лучшая!"
};

const THEMES = {
  pink:   { main: "#ff5fa2", light: "#ffd1e6" },
  purple: { main: "#b46bff", light: "#e6d1ff" },
  blue:   { main: "#3fb8ff", light: "#cfeeff" },
  mint:   { main: "#2fd6a3", light: "#c9f7e8" }
};

function decodeData(text) {
  try {
    text = text.replace(/-/g, "+").replace(/_/g, "/");
    while (text.length % 4) text += "=";
    const bin = atob(text);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) {
    return {};
  }
}

const hash = location.hash.slice(1);
const data = Object.assign({}, DEFAULTS, hash ? decodeData(hash) : {});
if (!Array.isArray(data.wishes) || data.wishes.length < 3) data.wishes = DEFAULTS.wishes;

// цвет темы
const theme = THEMES[data.theme] || THEMES.pink;
document.documentElement.style.setProperty("--main", theme.main);
document.documentElement.style.setProperty("--light", theme.light);

// вставляем тексты
document.getElementById("name").textContent = data.name;
document.getElementById("age").textContent = data.age;
document.getElementById("subtitle").textContent = data.subtitle;
document.getElementById("final-text").textContent = data.name + ", " + data.final;
document.getElementById("final-emoji").textContent = data.emoji;
document.getElementById("sign").textContent = data.from;
document.title = "С днём рождения, " + data.name + "!";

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

// мелодия «С днём рождения тебя» на финале: колокольчики + аккорды
function playBirthdaySong() {
  const D = 294, E = 330, F = 349, G = 392, A = 440, B = 494, C2 = 523;
  const song = [
    [G, .375], [G, .125], [A, .5], [G, .5], [C2, .5], [B, 1],
    [G, .375], [G, .125], [A, .5], [G, .5], [D * 2, .5], [C2, 1],
    [G, .375], [G, .125], [G * 2, .5], [E * 2, .5], [C2, .5], [B, .5], [A, 1],
    [F * 2, .375], [F * 2, .125], [E * 2, .5], [C2, .5], [D * 2, .5], [C2, 1.5]
  ];
  // аккорды по тактам (3/4): C, G, G, C, C, F, C G C
  const C3 = [131, 165, 196], G3 = [98, 123, 147], F3 = [87, 110, 131];
  const chords = [C3, G3, G3, C3, C3, F3, C3, G3, C3];
  const beat = 0.5;
  let t = 0.6;
  song.forEach(([f, d]) => {
    bell(f * 2, t, 0.12, d * beat * 2.2);
    tone(f, t, d * beat * 0.9, "triangle", 0.06, null, 0.5);
    t += d * beat;
  });
  // мягкий фон из аккордов
  const bar = 1.5 * beat;
  chords.forEach((ch, i) => {
    ch.forEach((f) => tone(f, 0.6 + 0.5 * beat + i * bar, bar * 1.1, "sine", 0.05, null, 0.8));
  });
}

// кнопка включения/выключения звука
const soundBtn = document.getElementById("sound");
soundBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  muted = !muted;
  soundBtn.textContent = muted ? "🔇" : "🔊";
  ac();
});

// ========== 2. Снег ==========
const snow = document.getElementById("snow");
for (let i = 0; i < 40; i++) {
  const flake = document.createElement("span");
  flake.className = "snowflake";
  flake.textContent = "❄";
  flake.style.left = Math.random() * 100 + "vw";
  flake.style.fontSize = 10 + Math.random() * 16 + "px";
  flake.style.animationDuration = 6 + Math.random() * 8 + "s";
  flake.style.animationDelay = -Math.random() * 14 + "s";
  snow.appendChild(flake);
}

// ========== 3. Конфетти и салют ==========
const canvas = document.getElementById("confetti");
const ctx = canvas.getContext("2d");
const COLORS = [theme.main, "#ffe066", "#8b5cf6", "#4ade80", "#38bdf8", "#ffffff"];
let parts = [];

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
resize();
window.addEventListener("resize", resize);

function randomColor() {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

// конфетти летит вверх и падает
function burst(x, y, count = 80) {
  for (let i = 0; i < count; i++) {
    parts.push({
      x, y,
      vx: (Math.random() - 0.5) * 12,
      vy: -Math.random() * 12 - 3,
      g: 0.3,
      size: 6 + Math.random() * 6,
      color: randomColor(),
      life: 90 + Math.random() * 60,
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.3
    });
  }
}

// салют разлетается кругом
function firework(x, y) {
  const color = randomColor();
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2;
    const speed = 3 + Math.random() * 3;
    parts.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      g: 0.05,
      size: 4,
      color,
      life: 60 + Math.random() * 30,
      rot: 0,
      vr: 0
    });
  }
}

function animate() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  parts = parts.filter((p) => p.life > 0);
  for (const p of parts) {
    p.vy += p.g;
    p.vx *= 0.99;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;
    p.life--;
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.life / 30);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  }
  requestAnimationFrame(animate);
}
animate();

function centerOf(el) {
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}

// ========== 4. Переход между экранами ==========
const screens = document.querySelectorAll(".screen");
let current = 0;
const onEnter = {};

function show(index) {
  screens[current].classList.remove("active");
  current = index;
  screens[current].classList.add("active");
  if (onEnter[current]) onEnter[current]();
}

document.querySelectorAll("[data-next]").forEach((btn) => {
  btn.addEventListener("click", () => { sfx.click(); show(current + 1); });
});

// ========== ЭКРАН 1: подарок ==========
const gift = document.getElementById("gift");
gift.addEventListener("click", () => {
  if (gift.classList.contains("shake") || gift.classList.contains("open")) return;
  gift.classList.add("shake");
  sfx.rattle();
  setTimeout(() => {
    gift.classList.remove("shake");
    gift.classList.add("open");
    sfx.giftOpen();
    const [x, y] = centerOf(gift);
    burst(x, y - 40, 150);
  }, 800);
  setTimeout(() => show(1), 2200);
});

// ========== ЭКРАН 2: шарики ==========
let popped = 0;
onEnter[1] = () => {
  const box = document.getElementById("balloons");
  if (box.children.length) return;
  for (let i = 0; i < 10; i++) {
    const b = document.createElement("div");
    b.className = "balloon";
    b.style.setProperty("--c", randomColor());
    b.style.left = 5 + Math.random() * 85 + "%";
    b.style.animationDuration = 7 + Math.random() * 6 + "s";
    b.style.animationDelay = -Math.random() * 8 + "s";
    if (i % 3 === 0) b.textContent = data.emoji;
    b.addEventListener("click", () => {
      const [x, y] = centerOf(b);
      burst(x, y, 30);
      sfx.pop();
      b.remove();
      popped++;
      document.getElementById("pop-hint").textContent = "Лопнуто шариков: " + popped + " 🎈";
    });
    box.appendChild(b);
  }
  const [x, y] = centerOf(document.getElementById("name"));
  burst(x, y, 120);
};

// ========== ЭКРАН 3: торт ==========
onEnter[2] = () => {
  const box = document.getElementById("candles");
  if (box.children.length) return;
  const count = Math.min(Math.max(parseInt(data.age) || 1, 1), 12);
  let left = count;
  for (let i = 0; i < count; i++) {
    const candle = document.createElement("div");
    candle.className = "candle";
    const flame = document.createElement("div");
    flame.className = "flame";
    candle.appendChild(flame);
    candle.addEventListener("click", () => {
      if (flame.classList.contains("out")) return;
      flame.classList.add("out");
      sfx.blow();
      left--;
      if (left === 0) {
        setTimeout(sfx.wish, 400);
        document.getElementById("wish-msg").classList.remove("hidden");
        document.getElementById("cake-next").classList.remove("hidden");
        const [x, y] = centerOf(box);
        burst(x, y, 150);
      }
    });
    box.appendChild(candle);
  }
};

// ========== ЭКРАН 4: три сюрприза ==========
onEnter[3] = () => {
  const box = document.getElementById("cards");
  if (box.children.length) return;
  let opened = 0;
  data.wishes.slice(0, 3).forEach((wish, i) => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = '<div class="card-inner"><div class="card-front"></div><div class="card-back"></div></div>';
    card.querySelector(".card-front").textContent = ["🎁", "⭐", "🎀"][i];
    card.querySelector(".card-back").textContent = wish;
    card.addEventListener("click", () => {
      if (card.classList.contains("flipped")) return;
      card.classList.add("flipped");
      sfx.flip();
      const [x, y] = centerOf(card);
      burst(x, y, 50);
      opened++;
      if (opened === 3) document.getElementById("cards-next").classList.remove("hidden");
    });
    box.appendChild(card);
  });
};

// ========== ЭКРАН 5: письмо ==========
const envelope = document.getElementById("envelope");
envelope.addEventListener("click", () => {
  sfx.giftOpen();
  envelope.classList.add("hidden");
  document.getElementById("envelope-hint").classList.add("hidden");
  document.getElementById("letter").classList.remove("hidden");
  const out = document.getElementById("letter-text");
  const text = data.letter;
  let i = 0;
  const timer = setInterval(() => {
    out.textContent = text.slice(0, ++i);
    if (text[i - 1] !== " ") sfx.type();
    if (i >= text.length) {
      clearInterval(timer);
      document.getElementById("sign").classList.remove("hidden");
      document.getElementById("letter-next").classList.remove("hidden");
    }
  }, 45);
});

// ========== ЭКРАН 6: финал ==========
onEnter[5] = () => {
  playBirthdaySong();
  // ракета летит вверх со звуком, через 0.6 с взрывается
  function launch() {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height * 0.5 + 40;
    sfx.firework();
    setTimeout(() => firework(x, y), 600);
  }
  launch();
  setInterval(launch, 1100);
};

document.getElementById("again").addEventListener("click", () => location.reload());
