"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const titleScreen = document.getElementById("title-screen");
const pauseScreen = document.getElementById("pause-screen");
const ending = document.getElementById("ending");
const hud = document.getElementById("hud");
const prompt = document.getElementById("prompt");
const subtitle = document.getElementById("subtitle");
const monsterFace = document.getElementById("monster-face-source");

const keys = new Set();
const AudioContextClass = window.AudioContext || window.webkitAudioContext;
let audioContext = null;
let running = false;
let paused = false;
let lastTime = 0;
let shiftTimer = 14;
let noise = 0;
let subtitleTimer = 0;
let endingShown = false;
let pitch = 0;
let layoutIndex = 0;
let sensitivity = 1;
let settingsOpen = false;
let currentLanguage = "en";
let viewportWidth = innerWidth;
let viewportHeight = innerHeight;
const uiText = {
  en: {
    crewLost:"CREW SIGNAL LOST // 06 DAYS", enter:"ENTER THE FACILITY",
    controls:"WASD/Arrow keys to move · Mouse or touch to look · F to hide · R to record · Q to playback · Shift to listen",
    interrupted:"SIGNAL INTERRUPTED", return:"RETURN", restart:"RESTART SHIFT",
    again:"DESCEND AGAIN", findLog:"Find a voice log", returnLift:"Return to the lift",
    light:"LIGHT", composure:"COMPOSURE", signal:"SIGNAL", quiet:"QUIET", rising:"RISING", loud:"LOUD",
    record:"[R] RECORD VOICE LOG", hide:"[F] HIDE", exit:"[F] EXIT LOCKER", ascend:"[E] ASCEND",
    noAnswer:"Only the recorder's tape hiss answers.", recorderBlank:"The tape contains no voices.",
    crewRemembered:"THE CREW REMEMBERED YOU",
    endingSuccess:"You brought three voices back to the surface. The fourth was your own.",
    endingFail:"The facility kept one part of you. The rest walked on.",
    settings:"SETTINGS", language:"LANGUAGE", sensitivity:"MOUSE SENSITIVITY", displayScale:"SCREEN SIZE"
  },
  ar: {
    crewLost:"إشارة الطاقم مفقودة // منذ ٦ أيام", enter:"ادخل المنشأة",
    controls:"WASD/أسهم للتحرك · الماوس أو اللمس للتنظر · F للاختباء · R للتسجيل · Q للإعادة · Shift للاستماع",
    interrupted:"انقطع الإشارة", return:"العودة", restart:"إعادة النوبة",
    again:"انزل مجددا", findLog:"ابحث عن تسجيل صوتي", returnLift:"عد إلى المصعد",
    light:"الضوء", composure:"الهدوء", signal:"إشارة", quiet:"هادئة", rising:"متزايدة", loud:"عالي",
    record:"[R] تسجيل رسالة صوتية", hide:"[F] الاختفاء", exit:"[F] الخروج من الخزانة", ascend:"[E] الصعود",
    noAnswer:"يجيبك همهمة المبنى فقط.", recorderBlank:"الشريط لا يحتوي على أصوات.",
    crewRemembered:"تذكرك الطاقم",
    endingSuccess:"أعدت ثلاثة أصوات إلى السطح. الرابع كان صوتك أنت.",
    endingFail:"احتفظت المنشأة بجزء منك. أما الباقي فاستمر في المشي.",
    settings:"الإعدادات", language:"اللغة", sensitivity:"حساسية الماوس", displayScale:"حجم الشاشة"
  }
};

function tr(key) {
  return uiText[currentLanguage][key];
}

function logText(log) {
  return currentLanguage === "ar" ? log.arText : log.text;
}

const player = {
  x: 7.5, y: 7.5, angle: 0, radius: .18,
  battery: 100, composure: 100, hiding: false
};
const monster = { x: 1.5, y: 1.5, alert: 0, active: false, noticed: false };

const logs = [
  { x: 2.5, y: 3.5, found: false, text: "DR. VALE // It is not repeating us. It is learning the shape of the words.", arText: "د. فيل // إنه لا يعيدنا. إنه يتعلم شكل الكلمات." },
  { x: 12.5, y: 3.5, found: false, text: "TECHNICIAN ILYA // Do not play it back where the lights can see you.", arText: "التقني إيليا // لا تشغل الشريط أمام أنوار تراكبنا." },
  { x: 12.5, y: 12.5, found: false, text: "CREW LEAD // If you hear my voice behind you, do not turn around.", arText: "قائد الطاقم // إذا سمعت صوتي خلفك فلا تلفت." }
];
const hidingSpots = [
  { x: 4.5, y: 2.5 }, { x: 10.5, y: 5.5 },
  { x: 3.5, y: 10.5 }, { x: 8.5, y: 12.5 }
];

const layoutA = [
  "111111111111111",
  "100000100000001",
  "101110101111101",
  "101000100000101",
  "101011111110101",
  "100010000010001",
  "111010110111111",
  "100010100000001",
  "101110101111101",
  "100000101000101",
  "101111100010101",
  "101000000010001",
  "101011111110111",
  "100000000000001",
  "111111111111111"
];

const layoutB = [
  "111111111111111",
  "100000000100001",
  "101111110101101",
  "101000010100001",
  "101011010111101",
  "100010010000101",
  "111010111110101",
  "100010000010001",
  "101011111010111",
  "101000001010001",
  "101110101110101",
  "100010100000101",
  "111010101111101",
  "100000100000001",
  "111111111111111"
];
let map = layoutA.map(row => row.split(""));

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const shell = document.getElementById("game-shell");
  const rect = shell.getBoundingClientRect();
  viewportWidth = rect.width;
  viewportHeight = rect.height;
  canvas.width = viewportWidth * dpr;
  canvas.height = viewportHeight * dpr;
  canvas.style.width = viewportWidth + "px";
  canvas.style.height = viewportHeight + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize);
resize();

function isWall(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  return iy < 0 || iy >= map.length || ix < 0 || ix >= map[0].length || map[iy][ix] === "1";
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function say(text, seconds = 3) {
  subtitle.textContent = text;
  subtitle.className = "";
  subtitleTimer = seconds;
}

function hideSubtitle() {
  subtitle.className = "hidden";
}

function setLayout(layout) {
  map = layout.map(row => row.split(""));
  if (isWall(player.x, player.y)) {
    player.x = 7.5;
    player.y = 7.5;
  }
}

function shiftFacility() {
  shiftTimer = 16 + Math.random() * 10;
  noise = 100;
  monster.alert = Math.max(monster.alert, 45);
  monster.active = true;
  layoutIndex = layoutIndex === 0 ? 1 : 0;
  const next = layoutIndex === 0 ? layoutA : layoutB;
  setLayout(next);
  player.angle += (Math.random() > .5 ? 1 : -1) * Math.PI / 2;
  const points = [[1.5,1.5], [13.5,1.5], [1.5,13.5], [13.5,13.5], [7.5,1.5]];
  const point = points[Math.floor(Math.random() * points.length)];
  monster.x = point[0];
  monster.y = point[1];
  say(currentLanguage === "ar" ? "الممرات تعيد رسم نفسها خلفك." : "The halls redraw themselves behind you.", 3);
}

function startGame() {
  titleScreen.className = "screen hidden";
  pauseScreen.className = "screen hidden";
  ending.className = "screen hidden";
  hud.className = "";
  document.getElementById("crosshair").className = "";
  document.getElementById("touch-controls").className = "";
  running = true;
  paused = false;
  endingShown = false;
  if (AudioContextClass && !audioContext) audioContext = new AudioContextClass();
  if (audioContext?.state === "suspended") audioContext.resume();
  player.x = 7.5; player.y = 7.5; player.angle = 0;
  player.battery = 100; player.composure = 100; player.hiding = false;
  monster.x = 1.5; monster.y = 1.5; monster.alert = 0; monster.active = false; monster.noticed = false;
  shiftTimer = 14;
  layoutIndex = 0;
  setLayout(layoutA);
  logs.forEach(log => log.found = false);
  document.getElementById("recordings").textContent = currentLanguage === "ar" ? "السجلات ٠/٣" : "LOGS 0/3";
  document.getElementById("objective").textContent = tr("findLog");
  canvas.requestPointerLock?.();
  lastTime = performance.now();
  say(currentLanguage === "ar" ? "المسجل دافئ. ولم يكن موصولا بالكهرباء." : "The recorder is warm. It was not plugged in.", 4);
  requestAnimationFrame(loop);
}

document.getElementById("start-button").addEventListener("click", startGame);
document.getElementById("close-settings").addEventListener("click", closeSettings);
document.getElementById("sensitivity").addEventListener("input", event => {
  const value = Number(event.target.value);
  sensitivity = value / 100;
  document.getElementById("sensitivity-value").textContent = value + "%";
  localStorage.setItem("echoes-sensitivity", String(value));
});
document.getElementById("display-scale").addEventListener("input", event => {
  applyDisplayScale(Number(event.target.value));
  localStorage.setItem("echoes-display-scale", String(event.target.value));
});
document.querySelectorAll(".language-button").forEach(button => {
  button.addEventListener("click", () => setLanguage(button.dataset.lang));
});

const savedSensitivity = Number(localStorage.getItem("echoes-sensitivity"));
if (savedSensitivity >= 20 && savedSensitivity <= 160) {
  sensitivity = savedSensitivity / 100;
  document.getElementById("sensitivity").value = String(savedSensitivity);
  document.getElementById("sensitivity-value").textContent = savedSensitivity + "%";
}
function applyDisplayScale(value) {
  const scale = Math.max(60, Math.min(100, value)) / 100;
  document.documentElement.style.setProperty("--display-width", (innerWidth * scale) + "px");
  document.documentElement.style.setProperty("--display-height", (innerHeight * scale) + "px");
  document.getElementById("display-scale-value").textContent = value + "%";
  document.getElementById("display-scale").value = String(value);
  requestAnimationFrame(resize);
}
const savedDisplayScale = Number(localStorage.getItem("echoes-display-scale"));
applyDisplayScale(savedDisplayScale >= 60 && savedDisplayScale <= 100 ? savedDisplayScale : 60);
setLanguage(localStorage.getItem("echoes-language") || "en");

function openSettings() {
  if (!running) return;
  settingsOpen = true;
  paused = true;
  document.getElementById("settings-screen").className = "screen";
  if (document.exitPointerLock) document.exitPointerLock();
}

function closeSettings() {
  settingsOpen = false;
  paused = false;
  document.getElementById("settings-screen").className = "screen hidden";
  canvas.requestPointerLock?.();
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function setLanguage(language) {
  currentLanguage = language;
  localStorage.setItem("echoes-language", language);
  document.querySelectorAll(".language-button").forEach(button => {
    button.classList.toggle("active", button.dataset.lang === language);
  });
  const ar = language === "ar";
  document.documentElement.lang = language;
  document.documentElement.dir = ar ? "rtl" : "ltr";
  const labels = ar
    ? {
        settings:"الإعدادات", language:"اللغة", sensitivity:"حساسية الماوس", displayScale:"حجم الشاشة",
        crewLost:"إشارة الطاقم مفقودة // منذ ٦ أيام", enter:"ادخل المنشأة",
        controls:"WASD/أسهم للتحرك · الماوس أو اللمس للتنظر · F للاختباء · R للتسجيل · Q للإعادة · Shift للاستماع",
        interrupted:"انقطع الإشارة", return:"العودة", restart:"إعادة النوبة",
        again:"انزل مجددا", findLog:"ابحث عن تسجيل صوتي", returnLift:"عد إلى المصعد",
        light:"الضوء", composure:"الهدوء", signal:"إشارة", quiet:"هادئة", rising:"متزايدة", loud:"عالي",
        record:"[R] تسجيل رسالة صوتية", hide:"[F] الاختباء", exit:"[F] الخروج من الخزانة",
        ascend:"[E] الصعود", noAnswer:"يجيبك همهمة المبنى فقط.",
        recorderBlank:"الشريط لا يحتوي على أصوات.", playbackHint:"موقع الشريط مزدحم.",
        crewRemembered:"تذكرك الطاقم", endingSuccess:"أعدت ثلاثة أصوات إلى السطح. الرابع كان صوتك أنت.",
        endingFail:"احتفظت المنشأة بجزء منك. أما الباقي فاستمر في المشي."
      }
    : {
        settings:"SETTINGS", language:"LANGUAGE", sensitivity:"MOUSE SENSITIVITY", displayScale:"SCREEN SIZE",
        crewLost:"CREW SIGNAL LOST // 06 DAYS", enter:"ENTER THE FACILITY",
        controls:"WASD/Arrow keys to move · Mouse or touch to look · F to hide · R to record · Q to playback · Shift to listen",
        interrupted:"SIGNAL INTERRUPTED", return:"RETURN", restart:"RESTART SHIFT",
        again:"DESCEND AGAIN", findLog:"Find a voice log", returnLift:"Return to the lift",
        light:"LIGHT", composure:"COMPOSURE", signal:"SIGNAL", quiet:"QUIET", rising:"RISING", loud:"LOUD",
        record:"[R] RECORD VOICE LOG", hide:"[F] HIDE", exit:"[F] EXIT LOCKER",
        ascend:"[E] ASCEND", noAnswer:"Only the recorder's tape hiss answers.",
        recorderBlank:"The tape contains no voices.", playbackHint:"",
        crewRemembered:"THE CREW REMEMBERED YOU", endingSuccess:"You brought three voices back to the surface. The fourth was your own.",
        endingFail:"The facility kept one part of you. The rest walked on."
      };
  document.querySelectorAll("[data-i18n]").forEach(label => {
    label.textContent = labels[label.dataset.i18n];
  });
  document.getElementById("close-settings").textContent = ar ? "رجوع" : "BACK";
  document.getElementById("again-button").textContent = tr("again");
  document.querySelector(".hud-left").firstElementChild.textContent = tr("light");
  document.querySelector(".meter.calm").previousElementSibling.textContent = tr("composure");
  document.querySelector("#noise").firstChild.textContent = tr("signal") + " ";
  document.querySelector("#noise span").textContent = tr("quiet");
  document.getElementById("recordings").textContent = ar ? "السجلات ٠/٣" : "LOGS 0/3";
  document.querySelector("#objective").textContent =
    logs.every(log => log.found) ? tr("returnLift") : tr("findLog");
  document.querySelector("#jumpscare-fallback").setAttribute("aria-label", tr("crewRemembered"));
}
document.getElementById("resume-button").addEventListener("click", () => {
  paused = false;
  pauseScreen.className = "screen hidden";
  canvas.requestPointerLock?.();
  lastTime = performance.now();
  requestAnimationFrame(loop);
});
document.getElementById("restart-button").addEventListener("click", startGame);
document.getElementById("again-button").addEventListener("click", startGame);

window.addEventListener("keydown", event => {
  keys.add(event.key.toLowerCase());
  const key = event.key.toLowerCase();
  if (key === "p" && running) {
    event.preventDefault();
    if (settingsOpen) closeSettings();
    else openSettings();
    return;
  }
  if (key === "escape" && running) {
    if (settingsOpen) {
      closeSettings();
      return;
    }
    paused = true;
    pauseScreen.className = "screen";
  }
  if (!paused && running) {
    if (key === "f") toggleHide();
    if (key === "r") recordLog();
    if (key === "q") playback();
    if (key === "e" && logs.every(log => log.found) && dist(player, {x:7.5,y:7.5}) < 1) {
      endGame(true);
    }
  }
});
window.addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));
window.addEventListener("mousemove", event => {
  if (!running || paused || document.pointerLockElement !== canvas) return;
  player.angle += event.movementX * .0022 * sensitivity;
  player.angle = player.angle % (Math.PI * 2);
  pitch = Math.max(-220, Math.min(220, pitch - event.movementY * 1.2 * sensitivity));
});

document.querySelectorAll("[data-key]").forEach(button => {
  const key = button.dataset.key;
  const press = event => {
    event.preventDefault();
    keys.add(key);
  };
  const release = event => {
    event.preventDefault();
    keys.delete(key);
  };
  button.addEventListener("pointerdown", press);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("pointerleave", release);
});

document.querySelectorAll("[data-look]").forEach(button => {
  const direction = button.dataset.look;
  const look = event => {
    event.preventDefault();
    if (direction === "left") keys.add("arrowleft");
    if (direction === "right") keys.add("arrowright");
    if (direction === "up") keys.add("arrowup");
    if (direction === "down") keys.add("arrowdown");
  };
  const stop = event => {
    event.preventDefault();
    if (direction === "left") keys.delete("arrowleft");
    if (direction === "right") keys.delete("arrowright");
    if (direction === "up") keys.delete("arrowup");
    if (direction === "down") keys.delete("arrowdown");
  };
  button.addEventListener("pointerdown", look);
  button.addEventListener("pointerup", stop);
  button.addEventListener("pointercancel", stop);
  button.addEventListener("pointerleave", stop);
});

function updateKeyboardLook(dt) {
  if (keys.has("arrowleft")) player.angle -= 1.8 * dt;
  if (keys.has("arrowright")) player.angle += 1.8 * dt;
  if (keys.has("arrowup")) pitch = Math.max(-220, pitch - 260 * dt);
  if (keys.has("arrowdown")) pitch = Math.min(220, pitch + 260 * dt);
}

function toggleHide() {
  if (player.hiding) {
    player.hiding = false;
    say(currentLanguage === "ar" ? "تخرج إلى الممر مجددا." : "You step back into the corridor.", 2);
    return;
  }
  if (hidingSpots.some(spot => dist(player, spot) < .75)) {
    player.hiding = true;
    noise = 0;
    say(currentLanguage === "ar" ? "احبس أنفاسك." : "Hold your breath.", 2);
  }
}

function recordLog() {
  const log = logs.find(item => !item.found && dist(player, item) < .95);
  if (!log) {
    say(tr("noAnswer"), 2);
    noise = Math.max(noise, 18);
    return;
  }
  log.found = true;
  noise = Math.max(noise, 85);
  monster.alert = Math.max(monster.alert, 70);
  say(logText(log), 5);
  const count = logs.filter(item => item.found).length;
  document.getElementById("recordings").textContent = currentLanguage === "ar"
    ? `السجلات ${["٠","١","٢","٣"][count]}/٣`
    : `LOGS ${count}/3`;
  if (count === 3) document.getElementById("objective").textContent = tr("returnLift");
}

function playback() {
  const found = logs.filter(log => log.found);
  if (!found.length) {
    say(tr("recorderBlank"), 2);
    return;
  }
  const log = found[Math.floor(Math.random() * found.length)];
  say(logText(log), 4);
  noise = 120;
  monster.alert = 100;
}

function playMonsterNoticeSound() {
  if (!audioContext) return;
  const audio = audioContext;
  const now = audio.currentTime;
  const master = audio.createGain();
  master.gain.setValueAtTime(.0001, now);
  master.gain.exponentialRampToValueAtTime(.3, now + .035);
  master.gain.exponentialRampToValueAtTime(.0001, now + 1.15);
  master.connect(audio.destination);

  const buffer = audio.createBuffer(1, audio.sampleRate * 1.2, audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length);
  }
  const breath = audio.createBufferSource();
  breath.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(700, now);
  filter.frequency.exponentialRampToValueAtTime(3200, now + .25);
  filter.frequency.exponentialRampToValueAtTime(520, now + 1.1);
  filter.Q.setValueAtTime(2.5, now);
  filter.connect(master);
  breath.connect(filter);
  breath.start(now);

  [72, 113, 181].forEach((frequency, index) => {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = index === 1 ? "sawtooth" : "triangle";
    oscillator.frequency.setValueAtTime(frequency * 2.8, now);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * .72, now + 1.05);
    gain.gain.setValueAtTime(index === 1 ? .11 : .075, now);
    gain.gain.exponentialRampToValueAtTime(.0001, now + 1.1);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(now);
    oscillator.stop(now + 1.12);
  });
}

function playGrabScream() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const audio = new AudioCtx();
    const now = audio.currentTime;
    const master = audio.createGain();
    master.gain.setValueAtTime(.0001, now);
    master.gain.exponentialRampToValueAtTime(.42, now + .025);
    master.gain.exponentialRampToValueAtTime(.0001, now + 1.05);
    master.connect(audio.destination);

    const buffer = audio.createBuffer(1, audio.sampleRate * 1.1, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const decay = 1 - i / data.length;
      data[i] = (Math.random() * 2 - 1) * decay * .75;
    }
    const noise = audio.createBufferSource();
    noise.buffer = buffer;
    const noiseFilter = audio.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.setValueAtTime(950, now);
    noiseFilter.frequency.exponentialRampToValueAtTime(3800, now + .18);
    noiseFilter.Q.value = 7;
    noise.connect(noiseFilter);
    noiseFilter.connect(master);
    noise.start(now);

    [90, 140, 210].forEach((frequency, index) => {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = index === 1 ? "square" : "sawtooth";
      oscillator.frequency.setValueAtTime(frequency, now);
      oscillator.frequency.exponentialRampToValueAtTime(frequency * 5.5, now + .32);
      oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.4, now + 1);
      gain.gain.setValueAtTime(.09, now);
      gain.gain.exponentialRampToValueAtTime(.0001, now + 1);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(now);
      oscillator.stop(now + 1.05);
    });
  } catch (_) {}
}

function tryMove(dx, dy) {
  const nx = player.x + dx;
  const ny = player.y + dy;
  if (!isWall(nx, player.y)) player.x = nx;
  if (!isWall(player.x, ny)) player.y = ny;
}

function endGame(success) {
  if (endingShown) return;
  endingShown = true;
  running = false;
  hud.className = "hidden";
  document.getElementById("crosshair").className = "hidden";
  if (!success) {
    playGrabScream();
    const scare = document.getElementById("jumpscare");
    const face = document.getElementById("jumpscare-face");
    scare.className = "";
    face.onerror = () => {
      face.className = "hidden";
      document.getElementById("jumpscare-fallback").className = "failed";
    };
    if (face.complete && face.naturalWidth === 0) face.onerror();
    setTimeout(() => {
      scare.className = "hidden";
      ending.className = "screen";
      document.querySelector("#ending .pause-title").textContent = tr("crewRemembered");
      document.getElementById("ending-copy").textContent = tr("endingFail");
    }, 950);
  } else {
    ending.className = "screen";
    document.querySelector("#ending .pause-title").textContent = tr("crewRemembered");
    document.getElementById("ending-copy").textContent = tr("endingSuccess");
  }
  if (document.exitPointerLock) document.exitPointerLock();
}

function update(dt) {
  if (paused) return;
  updateKeyboardLook(dt);
  shiftTimer -= dt;
  if (shiftTimer <= 0) shiftFacility();
  subtitleTimer -= dt;
  if (subtitleTimer <= 0) hideSubtitle();

  if (!player.hiding) {
    let move = 0, strafe = 0;
    if (keys.has("w")) move += 1;
    if (keys.has("s")) move -= 1;
    if (keys.has("d")) strafe += 1;
    if (keys.has("a")) strafe -= 1;
    if (move || strafe) {
      const len = Math.hypot(move, strafe);
      move /= len; strafe /= len;
      const sprint = keys.has("shift");
      const speed = sprint ? 2.8 : 1.9;
      tryMove(
        (Math.cos(player.angle) * move - Math.sin(player.angle) * strafe) * speed * dt,
        (Math.sin(player.angle) * move + Math.cos(player.angle) * strafe) * speed * dt
      );
      noise = Math.max(noise, sprint ? 65 : 24);
      player.composure -= (sprint ? dt * 1.5 : dt * .15);
    }
  } else {
    player.composure = Math.min(100, player.composure + dt * 2);
  }

  const flashlight = keys.has(" ");
  player.battery -= (flashlight ? dt * 3.2 : dt * 1.15);
  player.battery = Math.max(0, player.battery);
  noise = Math.max(0, noise - dt * (player.hiding ? 55 : 25));
  if (noise > 70) player.composure -= dt * 3;

  if (monster.active) {
    const d = dist(player, monster);
    if (d < 7) monster.alert = Math.min(100, monster.alert + dt * 7);
    else monster.alert = Math.max(0, monster.alert - dt * 4);

    const chasing = !player.hiding && (monster.alert > 24 || noise > 55);
    if (chasing && !monster.noticed) {
      playMonsterNoticeSound();
      monster.noticed = true;
    } else if (!chasing && monster.alert < 12) {
      monster.noticed = false;
    }

    if (chasing) {
      const mx = (player.x - monster.x) / Math.max(d, .1);
      const my = (player.y - monster.y) / Math.max(d, .1);
      const speed = (.7 + monster.alert * .008) * dt;
      const nx = monster.x + mx * speed;
      const ny = monster.y + my * speed;
      if (!isWall(nx, monster.y)) monster.x = nx;
      if (!isWall(monster.x, ny)) monster.y = ny;
    } else if (player.hiding) {
      monster.alert = Math.max(0, monster.alert - dt * 20);
    }
    if (d < .55) endGame(false);
  }

  player.composure = Math.max(0, Math.min(100, player.composure));
  if (player.composure <= 0) endGame(false);
  if (logs.every(log => log.found) && dist(player, {x:7.5,y:7.5}) < 1) {
    endGame(true);
  }

  document.getElementById("battery").style.width = player.battery + "%";
  document.getElementById("composure").style.width = player.composure + "%";
  const foundCount = logs.filter(log => log.found).length;
  document.querySelector("#noise span").textContent = noise > 80 ? tr("loud") : noise > 38 ? tr("rising") : tr("quiet");
  document.querySelector("#noise span").style.color = noise > 80 ? "#9b3232" : noise > 38 ? "#aaa16f" : "#78807a";
  updatePrompt();
}

function updatePrompt() {
  if (player.hiding) {
    prompt.textContent = tr("exit");
  } else {
    const log = logs.find(item => !item.found && dist(player, item) < .95);
    const spot = hidingSpots.find(item => dist(player, item) < .75);
    if (log) prompt.textContent = tr("record");
    else if (spot) prompt.textContent = tr("hide");
    else if (logs.every(item => item.found) && dist(player, {x:7.5,y:7.5}) < 1) prompt.textContent = tr("ascend");
    else prompt.textContent = "";
  }
  prompt.className = prompt.textContent ? "" : "hidden";
}

function castRay(angle) {
  const sin = Math.sin(angle), cos = Math.cos(angle);
  let distance = 0;
  let side = 0;
  const step = .025;
  while (distance < 20) {
    distance += step;
    const x = player.x + cos * distance;
    const y = player.y + sin * distance;
    if (isWall(x, y)) {
      const cellX = Math.floor(x), cellY = Math.floor(y);
      const fx = x - cellX, fy = y - cellY;
      side = fx < .025 || fx > .975 ? 1 : 0;
      return { distance, side, x, y };
    }
  }
  return { distance: 20, side: 0, x: 0, y: 0 };
}

function projectSprite(entity, scale, color) {
  const dx = entity.x - player.x;
  const dy = entity.y - player.y;
  let angle = Math.atan2(dy, dx) - player.angle;
  while (angle < -Math.PI) angle += Math.PI * 2;
  while (angle > Math.PI) angle -= Math.PI * 2;
  if (Math.abs(angle) > Math.PI / 2.7) return;
  const distance = Math.hypot(dx, dy);
  if (distance < .2) return;
  const w = viewportWidth, h = viewportHeight;
  const size = (h / distance) * scale;
  const x = w / 2 + Math.tan(angle) * (w / 2);
  const y = h / 2 + pitch;
  ctx.fillStyle = color;
  ctx.fillRect(x - size * .25, y - size * .5, size * .5, size);
  ctx.fillStyle = "#b5b09b";
  ctx.fillRect(x - size * .14, y - size * .38, size * .28, size * .12);
}

function projectMonster() {
  const dx = monster.x - player.x;
  const dy = monster.y - player.y;
  let angle = Math.atan2(dy, dx) - player.angle;
  while (angle < -Math.PI) angle += Math.PI * 2;
  while (angle > Math.PI) angle -= Math.PI * 2;
  if (Math.abs(angle) > Math.PI / 2.5) return;

  const distance = Math.hypot(dx, dy);
  if (distance < .25 || distance > 5.5) return;
  const steps = Math.ceil(distance / .08);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (isWall(player.x + dx * t, player.y + dy * t)) return;
  }

  const w = viewportWidth, h = viewportHeight;
  const height = (h / distance) * .95;
  const width = height * .38;
  const x = w / 2 + Math.tan(angle) * (w / 2);
  const y = h / 2 + pitch;
  const visibility = Math.min(1, (5.5 - distance) / 1.35);
  const isRunning = !player.hiding && (monster.alert > 24 || noise > 55);
  const runPhase = performance.now() * .022;
  const stride = isRunning ? Math.sin(runPhase) * height * .11 : 0;
  const bounce = isRunning ? Math.abs(Math.sin(runPhase * 2)) * height * .014 : 0;

  ctx.save();
  ctx.globalAlpha = visibility;
  ctx.translate(x, y + bounce);
  if (isRunning) ctx.rotate(Math.sin(runPhase) * .035);

  const bone = "#b8b39e";
  const boneShadow = "#55534a";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  function boneSegment(x1, y1, x2, y2, thickness) {
    ctx.strokeStyle = boneShadow;
    ctx.lineWidth = thickness + Math.max(2, thickness * .3);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = bone;
    ctx.lineWidth = thickness;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    for (const [jx, jy] of [[x1,y1],[x2,y2]]) {
      ctx.fillStyle = boneShadow;
      ctx.beginPath(); ctx.arc(jx, jy, thickness * .72, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = bone;
      ctx.beginPath(); ctx.arc(jx, jy, thickness * .48, 0, Math.PI * 2); ctx.fill();
    }
  }

  const headY = -height * .56;
  const headWidth = width * .42;
  const headHeight = height * .15;
  ctx.fillStyle = "#191817";
  ctx.beginPath();
  ctx.ellipse(0, headY, headWidth, headHeight, 0, 0, Math.PI * 2);
  ctx.fill();
  if (monsterFace.complete && monsterFace.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, headY, headWidth, headHeight, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.filter = "grayscale(.8) contrast(1.35) brightness(.7)";
    ctx.drawImage(monsterFace, -headWidth, headY - headHeight, headWidth * 2, headHeight * 2);
    ctx.restore();
  } else {
    ctx.fillStyle = "#a9a28d";
    ctx.beginPath();
    ctx.ellipse(0, headY, headWidth * .88, headHeight * .88, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#090909";
    ctx.beginPath();
    ctx.ellipse(-headWidth * .38, headY, headWidth * .18, headHeight * .21, 0, 0, Math.PI * 2);
    ctx.ellipse(headWidth * .38, headY, headWidth * .18, headHeight * .21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#181614";
    ctx.beginPath();
    ctx.moveTo(-headWidth * .18, headY + headHeight * .28);
    ctx.lineTo(headWidth * .18, headY + headHeight * .28);
    ctx.lineTo(0, headY + headHeight * .7);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = bone;
  ctx.lineWidth = Math.max(1.5, width * .07);
  ctx.strokeRect(-headWidth, headY - headHeight, headWidth * 2, headHeight * 2);

  const neckY = -height * .39;
  const shoulderY = -height * .34;
  const hipY = -height * .04;
  const shoulder = width * .48;
  const hip = width * .24;
  boneSegment(0, headY + headHeight, 0, neckY, width * .09);
  boneSegment(-shoulder, shoulderY, shoulder, shoulderY, width * .11);
  boneSegment(-width * .13, neckY, -width * .13, hipY, width * .12);
  boneSegment(width * .13, neckY, width * .13, hipY, width * .12);
  boneSegment(-shoulder, shoulderY, -width * .64, -height * .17 - stride * .45, width * .075);
  boneSegment(-width * .64, -height * .17 - stride * .45, -width * .58, -height * .02 + stride * .3, width * .065);
  boneSegment(shoulder, shoulderY, width * .64, -height * .17 + stride * .45, width * .075);
  boneSegment(width * .64, -height * .17 + stride * .45, width * .58, -height * .02 - stride * .3, width * .065);
  boneSegment(-hip, hipY, -width * .2 - stride * .35, height * .2, width * .09);
  boneSegment(-width * .2 - stride * .35, height * .2, -width * .24 - stride, height * .45, width * .075);
  boneSegment(hip, hipY, width * .2 + stride * .35, height * .2, width * .09);
  boneSegment(width * .2 + stride * .35, height * .2, width * .24 + stride, height * .45, width * .075);

  for (let i = -2; i <= 2; i++) {
    const ribY = -height * (.29 - Math.abs(i) * .035);
    ctx.strokeStyle = bone;
    ctx.lineWidth = Math.max(1.3, width * .055);
    ctx.beginPath();
    ctx.moveTo(-width * .13, ribY);
    ctx.quadraticCurveTo(-width * .29, ribY + height * .055, 0, ribY + height * .07);
    ctx.quadraticCurveTo(width * .29, ribY + height * .055, width * .13, ribY);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlayerHands() {
  if (player.hiding) return;
  const w = viewportWidth, h = viewportHeight;
  const sway = keys.has("w") || keys.has("s") ? Math.sin(performance.now() * .012) * 5 : 0;
  ctx.save();
  ctx.fillStyle = "#a89f8e";
  ctx.fillRect(w * .39 + sway, h * .82, w * .055, h * .16);
  ctx.fillRect(w * .555 - sway, h * .84, w * .045, h * .14);
  ctx.fillStyle = "#77766d";
  ctx.fillRect(w * .39 + sway, h * .88, w * .055, h * .09);
  ctx.fillRect(w * .555 - sway, h * .89, w * .045, h * .08);
  ctx.fillStyle = "#2a2c29";
  ctx.fillRect(w * .405 + sway, h * .76, w * .09, h * .12);
  ctx.strokeStyle = "#777a72";
  ctx.strokeRect(w * .405 + sway, h * .76, w * .09, h * .12);
  ctx.restore();
}

function draw() {
  const w = viewportWidth, h = viewportHeight;
  const horizon = h / 2 + pitch;

  const ceiling = ctx.createLinearGradient(0, 0, 0, horizon);
  ceiling.addColorStop(0, "#050606");
  ceiling.addColorStop(1, "#171918");
  ctx.fillStyle = ceiling;
  ctx.fillRect(0, 0, w, horizon);

  const floor = ctx.createLinearGradient(0, horizon, 0, h);
  floor.addColorStop(0, "#1a1b19");
  floor.addColorStop(.5, "#0d0f0e");
  floor.addColorStop(1, "#050606");
  ctx.fillStyle = floor;
  ctx.fillRect(0, horizon, w, h - horizon);

  const fov = Math.PI / 3;
  const columns = Math.ceil(w / 3);
  const zBuffer = new Array(columns);
  for (let i = 0; i < columns; i++) {
    const rayAngle = player.angle - fov / 2 + (i / columns) * fov;
    const hit = castRay(rayAngle);
    const corrected = hit.distance * Math.cos(rayAngle - player.angle);
    zBuffer[i] = corrected;
    const wallHeight = Math.min(h * 2, h / corrected);
    const top = horizon - wallHeight / 2;
    const shade = Math.max(8, 72 - corrected * 7);
    ctx.fillStyle = hit.side
      ? `rgb(${shade*.55},${shade*.58},${shade*.56})`
      : `rgb(${shade*.72},${shade*.70},${shade*.62})`;
    ctx.fillRect(i * (w / columns), top, w / columns + 1, wallHeight);

    if (hit.distance < 1.2) {
      ctx.fillStyle = `rgba(0,0,0,${.08 + (1.2-hit.distance)*.12})`;
      ctx.fillRect(i * (w / columns), top, w / columns + 1, wallHeight);
    }
  }

  logs.filter(log => !log.found).forEach(log => {
    const dx = log.x - player.x, dy = log.y - player.y;
    let angle = Math.atan2(dy, dx) - player.angle;
    while (angle < -Math.PI) angle += Math.PI * 2;
    while (angle > Math.PI) angle -= Math.PI * 2;
    if (Math.abs(angle) < fov / 1.7) {
      const d = Math.hypot(dx, dy) * Math.cos(angle);
      const size = h / d * .12;
      const x = w / 2 + Math.tan(angle) * (w / 2);
      ctx.fillStyle = "#aaa58f";
      ctx.fillRect(x-size*.18, horizon-size*.42, size*.36, size*.25);
      ctx.fillStyle = "#8f2a25";
      ctx.fillRect(x-size*.04, horizon-size*.34, size*.08, size*.08);
    }
  });

  if (monster.active) {
    projectMonster();
  }

  hidingSpots.forEach(spot => {
    const dx = spot.x-player.x, dy = spot.y-player.y;
    let angle = Math.atan2(dy,dx)-player.angle;
    while (angle < -Math.PI) angle += Math.PI*2;
    while (angle > Math.PI) angle -= Math.PI*2;
    if (Math.abs(angle) < fov/1.5) {
      const d = Math.hypot(dx,dy)*Math.cos(angle);
      const size = h/d*.28;
      const x = w/2+Math.tan(angle)*(w/2);
      ctx.fillStyle = "#252825";
      ctx.fillRect(x-size*.25,horizon-size*.55,size*.5,size*.55);
      ctx.strokeStyle="#54574f";
      ctx.strokeRect(x-size*.25,horizon-size*.55,size*.5,size*.55);
    }
  });

  const liftD = dist(player,{x:7.5,y:7.5});
  if (liftD < 8) projectSprite({x:7.5,y:7.5}, .9, "#3f4441");

  const flicker = player.battery < 18 && Math.random() < .12 ? .55 : 1;
  const radius = (170 + player.battery * 2.2) * flicker;
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  const darkness = ctx.createRadialGradient(w/2,h/2, radius*.1,w/2,h/2,radius);
  darkness.addColorStop(0, "rgba(255,255,255,1)");
  darkness.addColorStop(.55, "rgba(210,210,200,.95)");
  darkness.addColorStop(1, "rgba(30,30,28,.25)");
  ctx.fillStyle = darkness;
  ctx.fillRect(0,0,w,h);
  ctx.restore();

  if (player.composure < 50) {
    ctx.fillStyle = `rgba(92,12,12,${(50-player.composure)/260})`;
    ctx.fillRect(0,0,w,h);
  }
  if (noise > 85 || (monster.active && monster.alert > 80)) {
    ctx.fillStyle = `rgba(120,20,20,${.02 + noise/5000})`;
    ctx.fillRect(0,0,w,h);
  }

  drawPlayerHands();
}

function loop(time) {
  if (!running) {
    draw();
    return;
  }
  const dt = Math.min((time-lastTime)/1000,.05);
  lastTime = time;
  update(dt);
  draw();
  if (running) requestAnimationFrame(loop);
}

draw();
