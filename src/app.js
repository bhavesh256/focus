"use strict";
const $ = (s) => document.querySelector(s),
  KEY = "focus.v2";
const S = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
})();
S.tasks = S.tasks || [];
S.total = S.total || 0;
if (S.sound === undefined) S.sound = true;
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch { }
};
const p2 = (n) => String(n).padStart(2, "0");
const hms = (s) => {
  s = Math.max(0, Math.ceil(s));
  return (
    p2(Math.floor(s / 3600)) +
    ":" +
    p2(Math.floor((s % 3600) / 60)) +
    ":" +
    p2(s % 60)
  );
};
const disp = (s) => (s >= 3600 ? hms(s) : hms(s).slice(3));
const spent = (s) => {
  s = Math.round(s);
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60);
  return h ? h + "h " + m + "m" : m ? m + "m " + p2(s % 60) + "s" : s + "s";
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, Math.round(Number(v)) || 0));

/* Sound */
const Snd = {
  c: null,
  ctx() {
    if (!S.sound) return null;
    if (!this.c) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (A) this.c = new A();
    }
    if (this.c && this.c.state === "suspended") this.c.resume();
    return this.c;
  },
  tone(f, at, d, g = 0.1, type = "sine") {
    const c = this.c,
      t = c.currentTime + at,
      o = c.createOscillator(),
      v = c.createGain();
    o.type = type;
    o.frequency.value = f;
    v.gain.setValueAtTime(0.0001, t);
    v.gain.linearRampToValueAtTime(g, t + 0.012);
    v.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(v).connect(c.destination);
    o.start(t);
    o.stop(t + d + 0.05);
  },
  play(k) {
    if (!this.ctx()) return;
    if (k === "start") {
      this.tone(523.25, 0, 0.6, 0.11);
      this.tone(783.99, 0.13, 0.9, 0.11);
      this.tone(1567.98, 0.13, 0.5, 0.02);
    } else if (k === "tap") {
      const c = this.c,
        t = c.currentTime,
        o = c.createOscillator(),
        v = c.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(260, t);
      o.frequency.exponentialRampToValueAtTime(110, t + 0.07);
      v.gain.setValueAtTime(0.2, t);
      v.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      o.connect(v).connect(c.destination);
      o.start(t);
      o.stop(t + 0.1);
    } else if (k === "tick") {
      const c = this.c,
        t = c.currentTime,
        o = c.createOscillator(),
        v = c.createGain();
      o.type = "square";
      o.frequency.value = 1800;
      v.gain.setValueAtTime(0.05, t);
      v.gain.exponentialRampToValueAtTime(0.0001, t + 0.025);
      o.connect(v).connect(c.destination);
      o.start(t);
      o.stop(t + 0.03);
    } else if (k === "chord") {
      [261.63, 329.63, 392].forEach((f, i) => {
        this.tone(f, i * 0.08, 2.6, 0.1);
        this.tone(f * 2, i * 0.08, 1.6, 0.02);
      });
    }
  },
};

/* List */
let editingTask = null;
function openEdit(t) {
  editingTask = t;
  $("#ename").value = t.name;
  $("#edesc").value = t.desc || "";
  $("#edlg").classList.add("on");
  $("#ename").focus();
}
function closeEdit() {
  editingTask = null;
  $("#edlg").classList.remove("on");
}
$("#ecn").onclick = closeEdit;
$("#esv").onclick = () => {
  if (!editingTask) return;
  const n = $("#ename").value.trim();
  if (!n) {
    $("#ename").focus();
    return;
  }
  editingTask.name = n;
  editingTask.desc = $("#edesc").value.trim();
  save();
  render();
  closeEdit();
  Snd.play("tick");
};
$("#ename").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("#esv").click();
});
$("#edlg").addEventListener("pointerdown", (e) => {
  if (e.target === $("#edlg")) closeEdit();
});

function render() {
  const ul = $("#list");
  ul.innerHTML = "";
  if (!S.tasks.length) {
    const e = document.createElement("li");
    e.className = "empty";
    e.textContent = "No tasks yet. Add one below.";
    ul.appendChild(e);
  }
  S.tasks.forEach((t) => {
    const li = document.createElement("li");
    li.className = "t" + (t.done ? " done" : "");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.className = "chk";
    cb.checked = t.done;
    cb.setAttribute("aria-label", "Done");
    cb.onchange = () => {
      t.done = cb.checked;
      if (!t.done && t.left <= 0) t.left = t.sec;
      save();
      Snd.play("tick");
      render();
    };
    const nm = document.createElement("div");
    nm.className = "nm";
    const n = document.createElement("span");
    n.className = "n";
    n.textContent = t.name;
    nm.appendChild(n);
    if (t.spent > 0) {
      const g = document.createElement("span");
      g.className = "tag";
      g.textContent = spent(t.spent) + " spent";
      nm.appendChild(g);
    }
    if (t.desc) {
      const ds = document.createElement("p");
      ds.className = "desc";
      ds.textContent = t.desc;
      nm.appendChild(ds);
    }
    const tm = document.createElement("div");
    tm.className = "tm";
    const d = document.createElement("button");
    d.type = "button";
    d.className = "dl";
    d.innerHTML = DIAL_ICON;
    d.disabled = t.done;
    d.setAttribute("aria-label", "Set duration");
    const dt = document.createElement("span");
    dt.textContent = disp(t.left);
    d.appendChild(dt);
    d.onclick = () =>
      Dial.open(t.left, (s) => {
        t.sec = t.left = s;
        save();
        dt.textContent = disp(s);
      });
    tm.append(d);
    const go = document.createElement("button");
    go.className = "btn go";
    go.textContent = "Start";
    go.disabled = t.done;
    go.onclick = () => open(t.id);
    const ed = document.createElement("button");
    ed.className = "x";
    ed.innerHTML =
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
    ed.setAttribute("aria-label", "Edit task");
    ed.title = "Edit task";
    ed.onclick = () => openEdit(t);
    const x = document.createElement("button");
    x.className = "x del";
    x.innerHTML =
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    x.setAttribute("aria-label", "Delete");
    x.title = "Delete";
    x.onclick = () => {
      Snd.play("tick");
      S.tasks = S.tasks.filter((z) => z !== t);
      save();
      render();
    };
    li.append(cb, nm, tm, go, ed, x);
    ul.appendChild(li);
  });
  const dn = S.tasks.filter((t) => t.done).length;
  $("#cnt").textContent = S.tasks.length
    ? S.tasks.length - dn + " remaining"
    : "";
  $("#clr").hidden = !dn;
  head();
}
function addTask() {
  const n = $("#name").value.trim();
  if (!n) {
    $("#name").focus();
    return;
  }
  const desc = $("#desc").value.trim();
  const sec = newSec;
  S.tasks.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    name: n,
    desc,
    sec,
    left: sec,
    spent: 0,
    done: false,
  });
  save();
  render();
  $("#name").value = "";
  $("#desc").value = "";
  $("#name").focus();
  Snd.play("tick");
}
$("#add").onclick = addTask;
$("#name").addEventListener("keydown", (e) => {
  if (e.key === "Enter") addTask();
});
$("#desc").addEventListener("keydown", (e) => {
  if (e.key === "Enter") addTask();
});
$("#clr").onclick = () => {
  Snd.play("tick");
  S.tasks = S.tasks.filter((t) => !t.done);
  save();
  render();
};
$("#rst").onclick = () => {
  if (F.t) return;
  $("#cfm").classList.add("on");
  $("#ccn").focus();
};
$("#ccn").onclick = () => $("#cfm").classList.remove("on");
$("#cok").onclick = () => {
  S.total = 0;
  save();
  head();
  $("#cfm").classList.remove("on");
};
$("#cfm").addEventListener("pointerdown", (e) => {
  if (e.target === $("#cfm")) $("#cfm").classList.remove("on");
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    $("#cfm").classList.remove("on");
    closeEdit();
  }
});

/* Focus session */
const F = {
  t: null,
  base: 0,
  add: 0,
  end: 0,
  rem: 0,
  run: false,
  iv: null,
  raf: null,
  tot: 0,
};
const remMs = () => (F.run ? Math.max(0, F.end - Date.now()) : F.rem);
const used = () => Math.max(0, F.base + F.add - remMs() / 1000);
function head() {
  $("#tot").textContent = hms(Math.floor(S.total + (F.t ? used() : 0)));
}
let last = "";
function paint() {
  const r = remMs(),
    s = hms(r / 1000);
  if (s !== last) {
    last = s;
    $("#clk").textContent = s;
    document.title = s + " \u2014 FOCUS";
    head();
  }
  $("#pg").style.width = Math.min(100, (1 - r / F.tot) * 100) + "%";
}
function run() {
  F.end = Date.now() + F.rem;
  F.run = true;
  $("#pz").textContent = "Pause";
  clearInterval(F.iv);
  F.iv = setInterval(tick, 250);
  cancelAnimationFrame(F.raf);
  const l = () => {
    if (!F.run) return;
    tick();
    F.raf = requestAnimationFrame(l);
  };
  F.raf = requestAnimationFrame(l);
  tick();
}
function halt() {
  F.rem = remMs();
  F.run = false;
  clearInterval(F.iv);
  cancelAnimationFrame(F.raf);
}
function tick() {
  if (!F.run) return;
  if (F.end - Date.now() <= 0) {
    finish(true);
    return;
  }
  paint();
}
function open(id) {
  const t = S.tasks.find((z) => z.id === id);
  if (!t) return;
  F.t = t;
  F.base = t.left;
  F.add = 0;
  F.rem = t.left * 1000;
  F.tot = F.rem;
  last = "";
  $("#ft").textContent = t.name;
  $("#fd").textContent = t.desc || "";
  $("#fm").classList.add("on");
  document.body.style.overflow = "hidden";
  if (document.activeElement) document.activeElement.blur();
  Snd.play("start");
  run();
}
function close(done) {
  const t = F.t;
  if (!t) return;
  const u = used();
  halt();
  t.spent = (t.spent || 0) + u;
  S.total += u;
  if (done) {
    t.done = true;
    t.left = t.sec;
  } else t.left = Math.max(1, Math.ceil(F.rem / 1000));
  F.t = null;
  save();
  $("#fm").classList.remove("on");
  document.body.style.overflow = "";
  document.title = "FOCUS";
  last = "";
  render();
}
function finish(auto) {
  if (auto) {
    F.rem = 0;
    F.run = false;
    $("#clk").textContent = "00:00:00";
    $("#pg").style.width = "100%";
  }
  Snd.play("chord");
  if (auto) {
    halt();
    setTimeout(() => {
      if (F.t) close(true);
    }, 900);
  } else close(true);
}
function toggle() {
  if (!F.t) return;
  Snd.play("tap");
  if (F.run) {
    halt();
    $("#pz").textContent = "Resume";
    $("#hint").textContent = "Paused";
    paint();
  } else {
    $("#hint").textContent = "Space to pause or resume";
    run();
  }
}
$("#pz").onclick = toggle;
$("#p5").onclick = () => {
  if (!F.t) return;
  Snd.play("tap");
  F.add += 300;
  F.tot += 300000;
  if (F.run) F.end += 300000;
  else F.rem += 300000;
  last = "";
  paint();
};
$("#dn").onclick = () => finish(false);
$("#ex").onclick = () => {
  Snd.play("tap");
  close(false);
};
document.addEventListener("keydown", (e) => {
  if (!F.t) return;
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) toggle();
  } else if (e.key === "Escape") {
    Snd.play("tap");
    close(false);
  } else if (e.key === "Tab") {
    const b = [...document.querySelectorAll("#fm button")],
      i = b.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) {
      e.preventDefault();
      b[b.length - 1].focus();
    } else if (!e.shiftKey && i === b.length - 1) {
      e.preventDefault();
      b[0].focus();
    }
  }
});
document.addEventListener("keyup", (e) => {
  if (F.t && e.code === "Space") e.preventDefault();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && F.run) tick();
});

/* Sound toggle */
const ON =
  '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  OFF =
    '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 6 6"/><path d="m22 9-6 6"/></svg>';
function paintSnd() {
  $("#snd").innerHTML = S.sound ? ON : OFF;
  $("#snd").setAttribute("aria-pressed", String(S.sound));
}
$("#snd").onclick = () => {
  S.sound = !S.sound;
  save();
  paintSnd();
  Snd.play("tick");
};
const root = document.documentElement;
if (S.theme) root.dataset.theme = S.theme;
const isDark = () =>
  root.dataset.theme
    ? root.dataset.theme === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;
const MOON =
  '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  SUN =
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const paintThm = () => {
  $("#thm").innerHTML = isDark() ? SUN : MOON;
};
$("#thm").onclick = () => {
  S.theme = isDark() ? "light" : "dark";
  root.dataset.theme = S.theme;
  save();
  paintThm();
  Snd.play("tick");
};

const DIAL_ICON =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
let newSec = 1500;
const paintNew = () => {
  $("#dl").innerHTML = DIAL_ICON + "<span>" + disp(newSec) + "</span>";
};
const Dial = {
  h: 0,
  m: 0,
  prev: 0,
  cb: null,
  open(sec, cb) {
    this.cb = cb;
    this.h = Math.floor(sec / 3600);
    this.m = Math.floor((sec % 3600) / 60);
    this.prev = this.m;
    $("#dlg").classList.add("on");
    this.draw(true);
    $("#dm").focus();
    $("#dm").select();
  },
  close() {
    $("#dlg").classList.remove("on");
  },
  draw(syncInputs = true) {
    if (syncInputs) {
      $("#dh").value = p2(this.h);
      $("#dm").value = p2(this.m);
    }
    const a = (this.m / 60) * 2 * Math.PI,
      R = 92,
      x = 120 + R * Math.sin(a),
      y = 120 - R * Math.cos(a);
    $("#darc").setAttribute(
      "d",
      this.m
        ? "M120 " +
        (120 - R) +
        " A" +
        R +
        " " +
        R +
        " 0 " +
        (this.m > 30 ? 1 : 0) +
        " 1 " +
        x +
        " " +
        y
        : "",
    );
    $("#dhd").setAttribute("cx", x);
    $("#dhd").setAttribute("cy", y);
  },
  pt(e) {
    const r = $("#dial").getBoundingClientRect(),
      dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2;
    let m =
      Math.round((((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360) / 6) %
      60;
    if (this.prev >= 45 && m <= 15) {
      if (this.h < 23) this.h++;
      else m = 59;
    } else if (this.prev <= 15 && m >= 45) {
      if (this.h > 0) this.h--;
      else m = 0;
    }
    this.m = this.prev = m;
    this.draw(true);
  },
  step(d) {
    let m = this.m + d;
    if (m > 59) {
      if (this.h < 23) {
        this.h++;
        m = 0;
      } else m = 59;
    } else if (m < 0) {
      if (this.h > 0) {
        this.h--;
        m = 59;
      } else m = 0;
    }
    this.m = this.prev = m;
    this.draw(true);
  },
};

/* Manual keyboard inputs for hours & minutes */
const dhInput = $("#dh");
const dmInput = $("#dm");

dhInput.addEventListener("input", () => {
  const raw = dhInput.value.replace(/\D/g, "");
  if (raw === "") {
    Dial.h = 0;
    Dial.draw(false);
    return;
  }
  const val = clamp(raw, 0, 23);
  if (Number(raw) > 23) dhInput.value = val;
  Dial.h = val;
  Dial.draw(false);
});
dhInput.addEventListener("blur", () => {
  dhInput.value = p2(Dial.h);
});

dmInput.addEventListener("input", () => {
  const raw = dmInput.value.replace(/\D/g, "");
  if (raw === "") {
    Dial.m = Dial.prev = 0;
    Dial.draw(false);
    return;
  }
  const val = clamp(raw, 0, 59);
  if (Number(raw) > 59) dmInput.value = val;
  Dial.m = Dial.prev = val;
  Dial.draw(false);
});
dmInput.addEventListener("blur", () => {
  dmInput.value = p2(Dial.m);
});

[dhInput, dmInput].forEach((inp) => {
  inp.addEventListener("focus", () => inp.select());
  inp.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      $("#dset").click();
    }
  });
});

let tk = "";
for (let i = 0; i < 12; i++) {
  const a = (i * Math.PI) / 6,
    s = Math.sin(a),
    c = Math.cos(a);
  tk +=
    '<line x1="' +
    (120 + 68 * s) +
    '" y1="' +
    (120 - 68 * c) +
    '" x2="' +
    (120 + 76 * s) +
    '" y2="' +
    (120 - 76 * c) +
    '" style="stroke:var(--slate)" stroke-width="2"/>';
}
$("#dtk").innerHTML = tk;
const dv = $("#dial");
let drag = false;
dv.addEventListener("pointerdown", (e) => {
  drag = true;
  dv.setPointerCapture(e.pointerId);
  Dial.pt(e);
});
dv.addEventListener("pointermove", (e) => {
  if (drag) Dial.pt(e);
});
dv.addEventListener("pointerup", () => {
  drag = false;
});
$("#hp1").onclick = () => {
  Dial.h = Math.min(23, Dial.h + 1);
  Dial.draw(true);
};
$("#hm1").onclick = () => {
  Dial.h = Math.max(0, Dial.h - 1);
  Dial.draw(true);
};
$("#dcn").onclick = () => Dial.close();
$("#dset").onclick = () => {
  let s = Dial.h * 3600 + Dial.m * 60;
  if (!s) s = 60;
  Dial.close();
  if (Dial.cb) Dial.cb(s);
};
$("#dlg").addEventListener("pointerdown", (e) => {
  if (e.target === $("#dlg")) Dial.close();
});
document.addEventListener("keydown", (e) => {
  if (!$("#dlg").classList.contains("on")) return;
  if (e.key === "Escape") {
    Dial.close();
    return;
  }
  const active = document.activeElement;
  if (active === dhInput || active === dmInput) return;
  if (e.key === "ArrowUp" || e.key === "ArrowRight") {
    e.preventDefault();
    Dial.step(1);
  } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
    e.preventDefault();
    Dial.step(-1);
  }
});

$("#dl").onclick = () =>
  Dial.open(newSec, (s) => {
    newSec = s;
    paintNew();
    $("#name").focus();
  });
function clockTick() {
  const d = new Date();
  $("#nt").textContent = d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  $("#nd").textContent = d.toLocaleDateString([], {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
clockTick();
setInterval(clockTick, 1000);

paintThm();
paintNew();
paintSnd();
render();