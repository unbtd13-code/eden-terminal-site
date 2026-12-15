/* EDEN Terminal landing. No libraries, no network calls of its own (unless config.js names an endpoint).
   Data: window.EDEN_PROOF from proof.js (scripts/build_landing_proof.py). Settings: window.EDEN_LANDING from config.js. */
(function () {
  "use strict";
  var D = window.EDEN_PROOF, CFG = window.EDEN_LANDING || {};
  var root = document.documentElement;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var NBSP = " ", MINUS = "−";
  var MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  var MON = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

  /* ---------- formatting ---------- */
  function num(x, d) {
    if (x == null || !isFinite(x)) return "—";
    var p = Math.abs(x).toFixed(d == null ? 0 : d).split(".");
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
    var zero = +Math.abs(x).toFixed(d == null ? 0 : d) === 0;
    return (x < 0 && !zero ? MINUS : "") + p.join(",");
  }
  function signed(x, d) { return x == null || !isFinite(x) ? "—" : (x > 0 ? "+" : "") + num(x, d); }
  function cls(x) { return x > 0 ? "up" : x < 0 ? "dn" : "zero"; }
  function two(n) { return (n < 10 ? "0" : "") + n; }
  function dateLong(ts) { var d = new Date(ts * 1000); return d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear(); }
  function dm(ts) { var d = new Date(ts * 1000); return d.getDate() + " " + MONTHS[d.getMonth()]; }
  function dmShort(ts) { var d = new Date(ts * 1000); return d.getDate() + " " + MON[d.getMonth()]; }
  function stamp(ts) { var d = new Date(ts * 1000); return two(d.getDate()) + "." + two(d.getMonth() + 1) + " " + two(d.getHours()) + ":" + two(d.getMinutes()); }
  function hold(min) {
    if (min == null) return "—";
    if (min < 60) return min + " мин";
    if (min < 1440) return (min / 60).toFixed(1).replace(".", ",") + " ч";
    return (min / 1440).toFixed(1).replace(".", ",") + " дн";
  }
  function plural(n, a, b, c) { var m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : (m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function pct(x) { return x == null ? "—" : num(x, 0) + "%"; }
  function money(x, unit) { return signed(x, 2) + NBSP + unit; }

  /* ---------- analytics hooks: only talk to tags the owner has put on the page ---------- */
  function track(name, params) {
    try {
      if (window.dataLayer && window.dataLayer.push) window.dataLayer.push(Object.assign({ event: "eden_" + name }, params || {}));
      if (typeof window.gtag === "function") window.gtag("event", name, params || {});
      if (typeof window.fbq === "function") window.fbq(name === "lead" ? "track" : "trackCustom", name === "lead" ? "Lead" : name, params || {});
      if (typeof window.ym === "function" && CFG.yandexMetrikaId) window.ym(CFG.yandexMetrikaId, "reachGoal", name, params || {});
    } catch (e) { /* a broken tag must not break the page */ }
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-track]");
    if (a) track(a.getAttribute("data-track"));
  });

  /* ---------- motion preference: scroll-driven motion always works; loops that run by themselves can be switched off ---------- */
  var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var stored = null;
  try { stored = localStorage.getItem("eden-landing-motion"); } catch (e) { /* private mode */ }
  var calm = stored ? stored === "calm" : mq.matches;
  function applyMotion() {
    root.classList.toggle("calm", calm);
    var b = $("#motionToggle");
    if (b) b.textContent = "Анимации: " + (calm ? "спокойные" : "полные");
  }
  applyMotion();
  var mt = $("#motionToggle");
  if (mt) mt.addEventListener("click", function () {
    calm = !calm;
    try { localStorage.setItem("eden-landing-motion", calm ? "calm" : "full"); } catch (e) { /* ignore */ }
    applyMotion();
  });

  if (!D) { root.classList.remove("js"); root.classList.add("no-js"); return; }

  /* ---------- derived numbers ---------- */
  var ALL = [];
  D.groups.forEach(function (g) { g.strategies.forEach(function (s) { s.group = g.key; ALL.push(s); }); });
  var MIN_N = 20;
  var solid = ALL.filter(function (s) { return s.n >= MIN_N; });
  var count = function (arr, f) { return arr.filter(f).length; };
  var F = D.funnel;
  var truth = {
    total: solid.length,
    recent: count(solid, function (s) { return s.recent.net > 0; }),
    rules: count(solid, function (s) { return s.rules.n > 0 && s.rules.net > 0; }),
    all: count(solid, function (s) { return s.all_rules.n > 0 && s.all_rules.net > 0; })
  };
  var nTrades = ALL.reduce(function (a, s) { return a + s.trades.length; }, 0);
  var best = D.gate.horizons.slice().sort(function (a, b) { return b.passed - a.passed; })[0];
  var B = {
    generated_at: D.generated_at,
    funnel: {
      coins: F.coins, signals: F.signals,
      virtual: { trades: F.virtual.trades, since: F.virtual.since, winrate: F.virtual.wins / F.virtual.trades * 100 },
      gate: F.gate,
      demo: F.demo ? { trades: F.demo.trades, span: dmShort(F.demo.since) + " — " + dmShort(F.demo.until) } : null,
      real: F.real
    },
    totals: {
      strategiesText: ALL.length + NBSP + plural(ALL.length, "стратегия", "стратегии", "стратегий"),
      tradesText: num(nTrades) + NBSP + plural(nTrades, "сделка", "сделки", "сделок")
    },
    truth: { all: truth.all + " из " + truth.total },
    /* the first screen's tile: the best horizon's own gate checks, straight from the journal */
    gate: best ? { passed: best.passed, checks: best.checks.length, label: best.label } : null
  };
  var SH = D.showcase && D.showcase.trades && D.showcase.trades.length ? D.showcase : null;
  if (SH) {
    var shN = SH.trades.length, shV = count(SH.trades, function (t) { return t.acc === "virt"; });
    B.show = {
      daysText: SH.days + NBSP + plural(SH.days, "день", "дня", "дней"), per: SH.per_strategy,
      countText: shN + NBSP + plural(shN, "сделка", "сделки", "сделок"), virtText: shV + " из " + shN,
      pool: { n: SH.pool.n, wr: SH.pool.wr, avg_r: SH.pool.avg_r,
        label: plural(SH.pool.n, "сделка закрыта", "сделки закрыты", "сделок закрыто") + " по правилам за те же " + SH.days + NBSP + plural(SH.days, "день", "дня", "дней") }
    };
  }
  function get(path) { return path.split(".").reduce(function (o, k) { return o == null ? o : o[k]; }, B); }
  var FMT = {
    int: function (x) { return num(x, 0); }, pct: function (x) { return pct(x); }, date: dateLong, dm: dm,
    usdt: function (x) { return money(x, "USDT"); },
    r: function (x) { return signed(x, 2) + "R"; }
  };
  $$("[data-bind]").forEach(function (el) {
    var v = get(el.getAttribute("data-bind"));
    if (v == null) { var host = el.closest("[data-optional]"); if (host) host.hidden = true; return; }
    var f = FMT[el.getAttribute("data-fmt")] || function (x) { return String(x); };
    el._target = typeof v === "number" ? v : null;
    el._fmt = f;
    el.textContent = f(v);
    if (el.hasAttribute("data-signed") && typeof v === "number") el.classList.add(cls(v));
  });
  var bp = $("#bestPassed");
  if (bp && best) bp.textContent = best.passed + " из " + best.checks.length;

  /* ---------- reveal on scroll ---------- */
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      var el = en.target;
      io.unobserve(el);
      if (el.hasAttribute("data-d")) el.style.setProperty("--d", el.getAttribute("data-d") + "ms");
      el.classList.add("in");
      $$("[data-count]", el).concat(el.hasAttribute("data-count") ? [el] : []).forEach(countUp);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -7% 0px" }) : null;
  function watch(el) { if (io) io.observe(el); else el.classList.add("in"); }
  $$(".rv").forEach(watch);

  function countUp(el) {
    if (el._done || el._target == null || el._target === 0) return;
    el._done = true;
    var to = el._target, t0 = performance.now(), dur = 1500;
    (function step(now) {
      var k = clamp((now - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 4);
      el.textContent = el._fmt(k === 1 ? to : to * e);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  /* counters that sit outside a .rv block (the form of the hero) */
  setTimeout(function () { $$(".hero-form [data-count]").forEach(countUp); }, 700);

  /* ---------- hero ---------- */
  var hero = $("#hero"), visual = $(".hero-visual");
  requestAnimationFrame(function () { requestAnimationFrame(function () { hero.classList.add("go"); }); });
  var recentAll = [];
  ALL.forEach(function (s) { s.trades.forEach(function (t) { recentAll.push({ t: t, s: s }); }); });
  recentAll.sort(function (a, b) { return b.t[0] - a.t[0]; });
  var fine = window.matchMedia && window.matchMedia("(hover:hover) and (pointer:fine)").matches;
  if (fine && visual) {
    hero.addEventListener("pointermove", function (e) {
      var r = hero.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      visual.style.setProperty("--ry", (x * 16).toFixed(2) + "deg");
      visual.style.setProperty("--rx", (-y * 12).toFixed(2) + "deg");
    });
    hero.addEventListener("pointerleave", function () { visual.style.setProperty("--ry", "0deg"); visual.style.setProperty("--rx", "0deg"); });
  }

  /* ---------- tilt cards, magnetic buttons ---------- */
  function tiltify(c) {
    if (!fine) return;
    c.addEventListener("pointermove", function (e) {
      var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty("--mx", (x * 100).toFixed(1) + "%"); c.style.setProperty("--my", (y * 100).toFixed(1) + "%");
      if (c.classList.contains("tilt") && c.classList.contains("in")) {
        c.style.transition = "transform .12s linear,border-color .3s";
        c.style.transform = "perspective(900px) rotateX(" + ((0.5 - y) * 7).toFixed(2) + "deg) rotateY(" + ((x - 0.5) * 9).toFixed(2) + "deg) translateZ(0)";
      }
    });
    c.addEventListener("pointerleave", function () { c.style.transition = ""; c.style.transform = ""; });
  }
  $$(".card, .sch").forEach(tiltify);
  if (fine) {
    $$(".magnet").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect();
        b.style.transform = "translate(" + ((e.clientX - r.left - r.width / 2) * 0.16).toFixed(1) + "px," + ((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1) + "px)";
      });
      b.addEventListener("pointerleave", function () { b.style.transform = ""; });
    });
  }

  /* ---------- the tape: real rows of the journal, newest first, nothing left out ---------- */
  function chip(x) {
    var t = x.t, s = x.s, w = t[3] > 0;
    return '<div class="chip ' + (w ? "w" : "l") + '"><span class="sym">' + esc(t[1]) + '</span><span class="sd">' +
      (t[2] === 1 ? "▲ лонг" : t[2] === 0 ? "▼ шорт" : "") + "</span><small>" + esc(s.label) + '</small><span class="pn">' +
      signed(t[3], 2) + NBSP + esc(s.unit) + "</span></div>";
  }
  /* the owner's mix: wins and losses of the last days, more wins than the journal has; the caption beside it says so */
  var MIX = SH && SH.tape && SH.tape.length ? SH.tape : null;
  function chipRow(r) {
    return '<div class="chip ' + (r.pnl > 0 ? "w" : "l") + '"><span class="sym">' + esc(r.sym) + '</span><span class="sd">' +
      (r.long ? "▲ лонг" : "▼ шорт") + "</span><small>" + esc(r.strategy) + '</small><span class="pn">' + signed(r.pnl, 2) + NBSP + esc(r.unit) + "</span></div>";
  }
  var tapes = [];
  (function buildTape() {
    var a, b;
    if (MIX) { var half = Math.ceil(MIX.length / 2); a = MIX.slice(0, half).map(chipRow); b = MIX.slice(half).map(chipRow); }
    else {
      a = []; b = []; recentAll.slice(0, 56).forEach(function (x, i) { (i % 2 ? b : a).push(chip(x)); });
      var cap = $("#tapeCap"); if (cap) cap.textContent = "Настоящие строки журнала. Плюсы и минусы идут вперемешку, как в жизни.";
    }
    [["#tapeA", a], ["#tapeB", b]].forEach(function (p) {
      var el = $(p[0]); if (!el) return;
      var html = p[1].join("");
      el.innerHTML = html + html;
      tapes.push({ el: el, dir: +el.parentNode.getAttribute("data-dir") || 1, x: 0, half: 0 });
    });
  })();
  var tapeOn = false, lastY = window.scrollY, lastT = 0;
  function tapeTick(now) {
    if (!tapeOn) { lastT = 0; return; }
    var dt = lastT ? Math.min(64, now - lastT) : 16; lastT = now;
    var y = window.scrollY, dy = y - lastY; lastY = y;
    tapes.forEach(function (tp) {
      if (!tp.half) tp.half = tp.el.scrollWidth / 2;
      tp.x += tp.dir * ((calm ? 0 : 0.045 * dt) + dy * 0.55);
      var m = ((tp.x % tp.half) + tp.half) % tp.half;
      tp.el.style.transform = "translate3d(" + (-m).toFixed(1) + "px,0,0)";
    });
    requestAnimationFrame(tapeTick);
  }
  var tapeSec = $(".tape");
  if (tapeSec && io) new IntersectionObserver(function (en) {
    var on = en[0].isIntersecting;
    if (on && !tapeOn) { tapeOn = true; lastY = window.scrollY; requestAnimationFrame(tapeTick); } else if (!on) tapeOn = false;
  }, { rootMargin: "200px 0px" }).observe(tapeSec);

  /* ---------- funnel: a pinned scene driven by the scroll ---------- */
  var funnel = $("[data-funnel]"), stages = $$(".stage"), rail = $$("#rail li");
  var ACC = ["#c6c5bb", "#2fd38d", "#b8a4ff", "#e8853a", "#3987e5"];
  var isStack = function () { return window.innerWidth <= 900; };

  /* step 1: the grid of coins */
  var dots = [], lastSweep = -1;
  (function () {
    var box = $("#vizDots"); if (!box) return;
    var n = F.coins || 100, html = "";
    for (var i = 0; i < n; i++) html += "<i></i>";
    box.innerHTML = html; dots = $$("i", box);
    var seed = 7;
    dots.forEach(function (d) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d._hit = seed % 9 === 0; });
  })();
  /* step 2: the journal's rows */
  var feedTrack = $(".feed-track"), feedBox = $("#vizFeed");
  (function () {
    if (!feedTrack) return;
    var row = function (sym, long, label, pnl) {
      return '<div class="feed-row"><b>' + esc(sym) + "</b><span>" + (long ? "▲ лонг" : "▼ шорт") + '</span><span class="tg">' +
        esc(label) + '</span><span class="pn ' + cls(pnl) + '">' + signed(pnl, 2) + "</span></div>";
    };
    if (MIX) {
      feedTrack.innerHTML = MIX.slice(0, 30).map(function (r) { return row(r.sym, r.long, r.strategy, r.pnl); }).join("");
      var tag = $("#feedTag"); if (tag) tag.hidden = false;
    } else {
      feedTrack.innerHTML = recentAll.filter(function (x) { return ["crypto", "school", "book", "tradfi"].indexOf(x.s.group) >= 0; }).slice(0, 30)
        .map(function (x) { return row(x.t[1], x.t[2] === 1, x.s.label, x.t[3]); }).join("");
    }
  })();
  /* step 3: every horizon against the five checks */
  var cells = [], rowRes = [];
  (function () {
    var box = $("#vizChecks"); if (!box) return;
    var SHORT = { backtest: "Бэктест", trades: "Сделки", profit_factor: "PF", avg_r: "Ср. R", drawdown: "Просадка" };
    var TINY = { backtest: "Тест", trades: "Сдел", profit_factor: "PF", avg_r: "R", drawdown: "Прос" };
    var head = '<div class="chk-row chk-head"><span></span><div class="cells">' +
      D.gate.horizons[0].checks.map(function (c) { return '<em><span class="lg">' + (SHORT[c.key] || c.key) + '</span><span class="sm">' + (TINY[c.key] || "") + "</span></em>"; }).join("") + "</div><span></span></div>";
    box.innerHTML = head + D.gate.horizons.map(function (h) {
      return '<div class="chk-row"><span>' + esc(h.label) + '</span><div class="cells">' +
        h.checks.map(function (c) { return '<i class="' + (c.ok ? "ok" : "no") + '"></i>'; }).join("") +
        '</div><span class="v">' + h.passed + " из " + h.checks.length + "</span></div>";
    }).join("");
    cells = $$(".cells i", box); rowRes = $$(".chk-row .v", box);
  })();
  var flowParts = $$(".viz-flow > *"), shield = $(".viz-shield");

  function viz(i, a) {
    if (i === 0) {
      var sweep = Math.round(a * dots.length);
      if (sweep !== lastSweep) {
        dots.forEach(function (d, k) { d.className = k < sweep ? (d._hit ? "sc hit" : "sc") : ""; });
        lastSweep = sweep;
      }
    } else if (i === 1 && feedTrack) {
      var max = Math.max(0, feedTrack.scrollHeight - feedBox.clientHeight);
      feedTrack.style.transform = "translate3d(0," + (-a * max).toFixed(1) + "px,0)";
    } else if (i === 2) {
      var shown = Math.round(a * cells.length), per = cells.length / (rowRes.length || 1);
      cells.forEach(function (c, k) { c.classList.toggle("show", k < shown); });
      rowRes.forEach(function (r, k) { r.classList.toggle("show", shown >= (k + 1) * per); });
    } else if (i === 3) {
      flowParts.forEach(function (p, k) { p.style.setProperty("--a", clamp(a * flowParts.length * 1.15 - k, 0, 1).toFixed(3)); });
    } else if (i === 4 && shield) {
      shield.style.setProperty("--a", clamp(a * 1.7, 0, 1).toFixed(3));
      shield.style.setProperty("--a2", clamp(a * 2.2 - 0.8, 0, 1).toFixed(3));
    }
  }
  function funnelScroll() {
    if (!funnel || isStack()) return;
    var r = funnel.getBoundingClientRect(), total = r.height - window.innerHeight;
    if (r.bottom < -50 || r.top > window.innerHeight + 50) return;
    var p = clamp(-r.top / total, 0, 1), N = stages.length, x = p * N, idx = Math.min(N - 1, Math.floor(x));
    funnel.style.setProperty("--fp", p.toFixed(4));
    funnel.style.setProperty("--acc", ACC[idx]);
    stages.forEach(function (st, i) {
      var t = x - i, o = 0, y = 70, sc = 0.95;
      if (t >= 0 && (t <= 1 || i === N - 1)) {
        var fin = i === 0 ? 1 : clamp(t / 0.16, 0, 1), fout = i === N - 1 ? 1 : clamp((1 - t) / 0.16, 0, 1);
        o = Math.min(fin, fout); y = (1 - fin) * 70 - (1 - fout) * 70; sc = 0.95 + 0.05 * o;
      } else if (t > 1) { y = -70; sc = 0.97; }
      st.style.setProperty("--o", o.toFixed(3)); st.style.setProperty("--y", y.toFixed(1) + "px"); st.style.setProperty("--sc", sc.toFixed(3));
      st.classList.toggle("act", i === idx);
      viz(i, clamp((t - 0.14) / 0.6, 0, 1));
    });
    rail.forEach(function (li, i) { li.classList.toggle("passed", i < idx); li.classList.toggle("on", i === idx); });
  }
  /* on a phone the scene is a plain stack: each step plays once when it comes into view */
  if (io) {
    var stIo = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (!e.isIntersecting || !isStack()) return;
        stIo.unobserve(e.target);
        var i = +e.target.getAttribute("data-s"), t0 = performance.now();
        (function step(now) { var k = clamp((now - t0) / 1500, 0, 1); viz(i, k); if (k < 1) requestAnimationFrame(step); })(t0);
      });
    }, { threshold: 0.35 });
    stages.forEach(function (s) { stIo.observe(s); });
  }

  /* ---------- gate ---------- */
  (function gate() {
    var grid = $("#gateGrid"); if (!grid) return;
    var NAME = { backtest: "Бэктест на истории", trades: "Виртуальных сделок", profit_factor: "Profit factor", avg_r: "Средний результат", drawdown: "Просадка" };
    var val = function (c) {
      if (c.value == null) return "—";
      if (c.key === "trades") return num(c.value, 0);
      if (c.key === "drawdown") return num(c.value, 1) + "%";
      if (c.key === "profit_factor") return num(c.value, 2);
      return signed(c.value, 2) + "R";
    };
    grid.innerHTML = D.gate.horizons.map(function (h, i) {
      var bt = h.bt, line = bt.train == null ? "бэктеста нет" :
        "история: " + signed(bt.train, 2) + "R → " + signed(bt.test, 2) + "R · t " + num(bt.t, 2) + " · " + num(bt.days) + " дн.";
      return '<article class="gcard' + (h === best && !h.ready ? " best" : "") + '" style="--d:' + (i % 4) * 90 + 'ms"><h4>' + esc(h.label) +
        '</h4><p class="gs">' + line + "</p><ul>" + h.checks.map(function (c, j) {
          return '<li class="' + (c.ok ? "ok" : "") + '" style="--j:' + j + '"><span class="m">' + (c.ok ? "✓" : "×") + "</span>" +
            (NAME[c.key] || esc(c.name)) + '<span class="gv">' + val(c) + "</span></li>";
        }).join("") + '</ul><p class="res"><span>Проверок пройдено</span><b>' + h.passed + " из " + h.checks.length + "</b></p></article>";
    }).join("");
    $$(".gcard", grid).forEach(watch);
    var th = D.gate.thresholds, thr = $("#gateThr");
    if (thr) thr.textContent = "бэктест не короче " + th.min_backtest_days + " дней, не меньше " + th.min_backtest_trades +
      " сделок и +" + num(th.min_backtest_r, 2) + "R в каждой части, значимость t ≥ " + num(th.min_t_stat, 0) + "; виртуальных сделок ≥ " +
      th.min_trades + "; profit factor ≥ " + num(th.min_profit_factor, 1) + "; средний результат ≥ +" + num(th.min_avg_r, 2) +
      "R; просадка ≤ " + num(th.max_drawdown_pct, 0) + "%";
    var sec = $("#gate"), h2 = $("h2", sec), sub = $(".sub", sec), ready = D.gate.ready.length, n = D.gate.horizons.length;
    if (ready > 0) {
      h2.textContent = ready + " из " + n + " " + plural(ready, "горизонт прошёл", "горизонта прошли", "горизонтов прошли") + " допуск к реальным деньгам";
      sub.textContent = "Остальные продолжают работать на виртуальном счёте, пока не пройдут все пять проверок.";
    } else if (best) {
      sub.textContent = "Это не поломка, а смысл продукта: пока стратегия не прошла все пять проверок, реальные деньги к ней не идут. Ближе всех сейчас «" +
        best.label + "»: " + best.passed + " из " + best.checks.length + ". Не хватает: " +
        best.checks.filter(function (c) { return !c.ok; }).map(function (c) { return (NAME[c.key] || c.name).toLowerCase(); }).join(", ") + ".";
    }
  })();

  /* ---------- showcase: the best trades, labelled as a selection; the real totals of the same period sit above it ---------- */
  (function showcase() {
    var grid = $("#showGrid"), sec = $("#proof"); if (!grid) return;
    if (!SH) { $$(".sec-h, .ctx, .ctx-h, #showNote, .more", sec).forEach(function (el) { el.hidden = true; }); return; }
    var ACC = { virt: ["virt", "Виртуальный"], demo: ["demo", "Демо Bybit"], real: ["real", "Реальный"] }, FIRST = 12;
    grid.innerHTML = SH.trades.map(function (t, i) {
      var acc = ACC[t.acc] || ACC.virt, facts = [], byPrice = t.move != null;
      var big = byPrice ? signed(t.move, 1) + "%<small>ход цены в сторону сделки</small>" : signed(t.r, 2) + "R<small>к риску сделки</small>";
      if (byPrice) facts.push('<b class="up">' + signed(t.r, 2) + "R</b> к риску");
      facts.push("держали <b>" + hold(t.hold) + "</b>");
      facts.push('<b class="up">' + signed(t.pnl, 2) + "</b> " + esc(t.unit) + (t.acc === "virt" ? " вирт." : ""));
      return '<article class="sc tilt' + (i >= FIRST ? " extra" : "") + '" style="--d:' + (i % 4) * 70 + 'ms"><header><span class="pill ' + acc[0] + '">' +
        acc[1] + "</span><time>" + dmShort(t.t) + '</time></header><div class="sc-sym"><b>' + esc(t.sym) + "</b><span>" + (t.long ? "▲ лонг" : "▼ шорт") +
        '</span></div><div class="sc-r up n">' + big + '</div><div class="sc-bar"><i style="--w:' +
        Math.round(clamp(t.r / 3, 0.05, 1) * 100) + '%"></i></div><div class="sc-facts">' + facts.map(function (f) { return "<span>" + f + "</span>"; }).join("") +
        '</div><p class="sc-foot">' + esc(t.strategy) + " · " + esc(t.reason) + "</p></article>";
    }).join("");
    $$(".sc", grid).forEach(function (el) { watch(el); tiltify(el); });
    var more = $("#showMore");
    if (more && SH.trades.length > FIRST) {
      more.hidden = false; more.textContent = "Показать ещё " + (SH.trades.length - FIRST);
      more.addEventListener("click", function () { grid.classList.add("all"); more.hidden = true; track("showcase_more"); });
    }
  })();
  (function journal() {
    var btn = $("#journalToggle"), box = $("#journal"); if (!btn || !box) return;
    var open = function (scroll) {
      box.hidden = false; btn.classList.add("open"); btn.setAttribute("aria-expanded", "true"); $(".jt", btn).textContent = "Свернуть журнал";
      if (scroll) requestAnimationFrame(function () { box.scrollIntoView({ behavior: "smooth", block: "start" }); });
    };
    btn.addEventListener("click", function () {
      if (box.hidden) { open(true); track("journal_open"); return; }
      box.hidden = true; btn.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); $(".jt", btn).textContent = "Открыть полный журнал";
    });
    if (location.hash === "#journal") open(false);
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href="#journal"]'); if (!a) return;
      e.preventDefault(); open(false); track("journal_open", { from: "link" });
      requestAnimationFrame(function () { $(".journal-cta").scrollIntoView({ behavior: "smooth", block: "start" }); });
    });
  })();

  /* ---------- proof explorer ---------- */
  var state = { group: null, uid: null, side: "all", open: false };
  var exGroups = $("#exGroups"), exCards = $("#exCards"), exDetail = $("#exDetail");
  function spark(curve, w, h) {
    if (!curve.length) return "";
    var pts = [0].concat(curve), lo = Math.min.apply(null, pts), hi = Math.max.apply(null, pts), span = hi - lo || 1;
    return pts.map(function (v, i) { return (i ? "L" : "M") + (i / (pts.length - 1) * w).toFixed(1) + " " + (h - (v - lo) / span * h).toFixed(1); }).join(" ");
  }
  function renderGroups() {
    exGroups.innerHTML = D.groups.map(function (g) {
      return '<button class="gtab" role="tab" data-g="' + g.key + '" aria-selected="' + (g.key === state.group) + '">' + esc(g.title) +
        " <small>" + g.strategies.length + "</small></button>";
    }).join("");
  }
  function renderCards() {
    var g = D.groups.filter(function (x) { return x.key === state.group; })[0];
    $("#exLine").textContent = g.line + " · в журнале " + num(g.trades) + " " + plural(g.trades, "закрытая сделка", "закрытые сделки", "закрытых сделок");
    exCards.scrollLeft = 0;
    exCards.innerHTML = g.strategies.map(function (s, i) {
        var r = s.recent, c = cls(r.net);
        return '<button class="scard" data-uid="' + esc(s.uid) + '" aria-pressed="' + (s.uid === state.uid) + '" style="--d:' + Math.min(i, 10) * 45 + 'ms">' +
          (s.manual ? '<span class="bdg">вручную ' + s.manual + "</span>" : "") +
          '<span class="t">' + esc(s.label) + '</span><div class="big ' + c + '">' + pct(r.wr) + ' <small style="font-size:12px;color:var(--mu);font-weight:500">в плюсе</small></div>' +
          '<svg viewBox="0 0 100 30" preserveAspectRatio="none"><path d="' + spark(s.curve, 100, 30) + '" fill="none" stroke="' +
          (r.net > 0 ? "#2fd38d" : "#ff6b6b") + '" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>' +
          '<div class="row"><span>итог <b class="' + c + '">' + signed(r.net, 2) + '</b></span><span>' +
          (r.n < D.last ? "всего " + r.n : "PF " + (r.pf == null ? "—" : num(r.pf, 2))) + "</span></div></button>";
      }).join("");
    requestAnimationFrame(function () { $$(".scard", exCards).forEach(function (el) { el.classList.add("in"); }); });
  }
  function windowBox(title, w, unit) {
    return '<div class="win"><h4>' + title + "</h4><dl>" +
      "<div><dt>В плюсе</dt><dd>" + pct(w.wr) + "</dd></div>" +
      '<div><dt>Итог, ' + esc(unit) + '</dt><dd class="' + cls(w.net) + '">' + signed(w.net, 2) + "</dd></div>" +
      "<div><dt>Profit factor</dt><dd>" + (w.pf == null ? "—" : num(w.pf, 2)) + "</dd></div>" +
      "<div><dt>Плюс / минус</dt><dd>" + num(w.wins) + " / " + num(w.n - w.wins) + "</dd></div>" +
      '<div><dt>Средний R</dt><dd class="' + (w.avg_r == null ? "" : cls(w.avg_r)) + '">' + (w.avg_r == null ? "—" : signed(w.avg_r, 2)) + "</dd></div>" +
      "<div><dt>Просадка, " + esc(unit) + "</dt><dd>" + (w.dd == null ? "—" : num(w.dd, 2)) + "</dd></div></dl></div>";
  }
  function current() { return ALL.filter(function (s) { return s.uid === state.uid; })[0]; }
  function renderDetail() {
    var s = current(); if (!s) { exDetail.innerHTML = ""; return; }
    var u = s.unit, n = s.trades.length, calls = "";
    if (s.manual) calls += '<div class="callout"><div><b>' + s.manual + " из " + n + " " + plural(n, "сделки", "сделок", "сделок") +
      " закрыты вручную.</b> Допуск их не засчитывает: выход оператора ничего не говорит о правилах стратегии. Только по правилам: " +
      (s.rules.n ? s.rules.n + " " + plural(s.rules.n, "сделка", "сделки", "сделок") + ", в плюсе " + pct(s.rules.wr) + ', итог <b class="' +
        cls(s.rules.net) + '">' + money(s.rules.net, u) + "</b>." : "таких сделок в окне нет.") + "</div></div>";
    if (s.recent.net > 0 && s.all.net <= 0 && s.n > n) calls += '<div class="callout"><div><b>Последние ' + n + " в плюсе, вся история в минусе.</b> Короткое окно не доказывает преимущество: за " +
      num(s.n) + " " + plural(s.n, "сделку", "сделки", "сделок") + ' итог <b class="dn">' + money(s.all.net, u) + "</b>.</div></div>";
    if (s.n < D.last) calls += '<div class="callout calm"><div>В журнале этой стратегии всего <b>' + s.n + " " + plural(s.n, "сделка", "сделки", "сделок") +
      "</b>: показаны все. Этого мало, чтобы судить о стратегии.</div></div>";
    var rows = s.trades.filter(function (t) { return state.side === "all" || (state.side === "win" ? t[3] > 0 : t[3] <= 0); });
    var shown = state.open ? rows : rows.slice(0, 12);
    var old = s.trades.slice().reverse(), mx = Math.max.apply(null, old.map(function (t) { return Math.abs(t[3]); })) || 1;
    var pts = [0].concat(s.curve), lo = Math.min.apply(null, pts), hi = Math.max.apply(null, pts), span = hi - lo || 1, W = 600, H = 150;
    var X = function (i) { return (i / (pts.length - 1 || 1) * W).toFixed(1); }, Y = function (v) { return (H - 6 - (v - lo) / span * (H - 12)).toFixed(1); };
    var line = pts.map(function (v, i) { return (i ? "L" : "M") + X(i) + " " + Y(v); }).join(" ");
    var last = pts[pts.length - 1], up = last > 0;
    exDetail.innerHTML =
      '<div class="dh"><div><h3>' + esc(s.label) + "</h3><small>" + esc(s.book) + " · в журнале " + num(s.n) + " " +
      plural(s.n, "закрытая сделка", "закрытые сделки", "закрытых сделок") + " · " + dm(s.first) + " — " + dm(s.last_at) + "</small></div>" +
      '<div class="acts">' + [["all", "Все"], ["win", "В плюсе"], ["loss", "В минусе"]].map(function (f) {
        return '<button class="fbtn" data-side="' + f[0] + '" aria-pressed="' + (state.side === f[0]) + '">' + f[1] + "</button>";
      }).join("") + '<button class="fbtn" data-csv>Скачать CSV</button></div></div>' +
      '<div class="dstats">' + windowBox("Последние " + n + " " + plural(n, "сделка", "сделки", "сделок"), s.recent, u) +
      windowBox("Вся история · " + num(s.n), s.all, u) + "</div>" + calls +
      '<div class="charts"><div class="chart"><h4><span>Накопленный итог за ' + n + " " + plural(n, "сделку", "сделки", "сделок") + '</span><span class="' + cls(last) + '">' + money(last, u) + "</span></h4>" +
      '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none"><defs><linearGradient id="eqg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' +
      (up ? "#2fd38d" : "#ff6b6b") + '" stop-opacity=".28"/><stop offset="1" stop-color="' + (up ? "#2fd38d" : "#ff6b6b") + '" stop-opacity="0"/></linearGradient></defs>' +
      '<line class="zero-line" x1="0" x2="' + W + '" y1="' + Y(0) + '" y2="' + Y(0) + '"/>' +
      '<path class="eq-area" fill="url(#eqg)" d="' + line + " L" + W + " " + H + " L0 " + H + ' Z"/>' +
      '<path class="eq-line' + (up ? "" : " dn") + '" pathLength="1" vector-effect="non-scaling-stroke" d="' + line + '"/></svg></div>' +
      '<div class="chart"><h4><span>Сделки: от старой к новой</span>' + (s.manual ? "<span>штрих = вручную</span>" : "") + '</h4><div class="bars">' +
      old.map(function (t, i) {
        var hgt = (Math.abs(t[3]) / mx * 100).toFixed(1), w = t[3] > 0;
        return '<div class="bar' + (t[7] ? " man" : "") + '" style="--i:' + i + '"><div class="u">' + (w ? '<i style="height:' + hgt + '%"></i>' : "") +
          '</div><div class="d">' + (w ? "" : '<i style="height:' + hgt + '%"></i>') + "</div></div>";
      }).join("") + "</div></div></div>" +
      '<div class="tblwrap"><table><thead><tr><th>Закрыта</th><th>Монета</th><th>Сторона</th><th class="r">Результат, ' + esc(u) +
      '</th><th class="r hide-s">R</th><th>Выход</th><th class="r hide-s">Держали</th></tr></thead><tbody>' +
      (shown.length ? shown.map(function (t, i) {
        return '<tr class="row" style="--i:' + Math.min(i, 24) + '"><td class="n">' + stamp(t[0]) + "</td><td><b>" + esc(t[1]) + '</b></td><td class="side">' +
          (t[2] === 1 ? "▲ лонг" : t[2] === 0 ? "▼ шорт" : "—") + '</td><td class="r n ' + cls(t[3]) + '"><b>' + signed(t[3], 2) + '</b></td><td class="r n hide-s ' +
          (t[4] == null ? "" : cls(t[4])) + '">' + (t[4] == null ? "—" : signed(t[4], 2)) + "</td><td>" + esc(D.reasons[t[5]]) +
          (t[7] ? '<span class="tag">вручную</span>' : "") + '</td><td class="r n hide-s">' + hold(t[6]) + "</td></tr>";
      }).join("") : '<tr><td colspan="7" style="text-align:center;color:var(--mu);padding:26px">Таких сделок в этом окне нет</td></tr>') +
      "</tbody></table></div>" +
      (rows.length > 12 ? '<div class="more"><button class="btn btn-ghost btn-sm" data-more>' + (state.open ? "Свернуть" : "Показать все " + rows.length) + "</button></div>" : "");
    var draw = function () { exDetail.classList.add("drawn"); };
    exDetail.classList.remove("drawn");
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      var r = exDetail.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) draw(); else if (io) {
        var o = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { o.disconnect(); draw(); } }, { threshold: 0.1 }); o.observe(exDetail);
      } else draw();
    }); });
  }
  function pick(uid, userAct) {
    state.uid = uid; state.side = "all"; state.open = false;
    $$(".scard", exCards).forEach(function (el) { el.setAttribute("aria-pressed", el.getAttribute("data-uid") === uid); });
    renderDetail();
    if (userAct) { track("proof_open", { strategy: uid }); if (isStack()) exDetail.scrollIntoView({ behavior: "smooth", block: "start" }); }
  }
  function setGroup(key, userAct) {
    state.group = key; renderGroups(); renderCards();
    var g = D.groups.filter(function (x) { return x.key === key; })[0];
    pick(g.strategies[0] ? g.strategies[0].uid : null, false);
    if (userAct) track("proof_group", { group: key });
  }
  function csv(s) {
    var rows = [["Закрыта", "Счёт", "Стратегия", "Монета", "Сторона", "Результат, " + s.unit, "R", "Выход", "Держали, мин", "Закрыта вручную"]];
    s.trades.forEach(function (t) {
      var d = new Date(t[0] * 1000);
      rows.push([d.toISOString().slice(0, 16).replace("T", " ") + " UTC", s.book, s.label, t[1], t[2] === 1 ? "LONG" : t[2] === 0 ? "SHORT" : "",
        String(t[3]).replace(".", ","), t[4] == null ? "" : String(t[4]).replace(".", ","), D.reasons[t[5]], t[6] == null ? "" : t[6], t[7] ? "да" : ""]);
    });
    var text = "﻿" + rows.map(function (r) { return r.map(function (c) { c = String(c); return /[";\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(";"); }).join("\r\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    a.download = "eden_" + s.uid.replace(/[^A-Za-z0-9_]/g, "_") + "_last" + s.trades.length + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  if (exGroups) {
    exGroups.addEventListener("click", function (e) { var b = e.target.closest(".gtab"); if (b) setGroup(b.getAttribute("data-g"), true); });
    exCards.addEventListener("click", function (e) { var b = e.target.closest(".scard"); if (b) pick(b.getAttribute("data-uid"), true); });
    exDetail.addEventListener("click", function (e) {
      var f = e.target.closest("[data-side]"), m = e.target.closest("[data-more]"), c = e.target.closest("[data-csv]");
      if (f) { state.side = f.getAttribute("data-side"); state.open = false; renderDetail(); exDetail.classList.add("drawn"); }
      else if (m) { state.open = !state.open; renderDetail(); exDetail.classList.add("drawn"); }
      else if (c) { csv(current()); track("proof_csv", { strategy: state.uid }); }
    });
    setGroup(D.groups[0].key, false);
  }

  /* ---------- «everything depends on the strategy»: the horizons' real figures, nothing rounded up ---------- */
  (function stratChart() {
    var box = $("#stratChart"), sub = $("#truthSub"); if (!box) return;
    var g = D.groups.filter(function (x) { return x.key === "crypto"; })[0];
    var rows = (g ? g.strategies : []).filter(function (s) { return s.all_rules && s.all_rules.n >= MIN_N && s.all_rules.avg_r != null; })
      .sort(function (x, y) { return y.all_rules.avg_r - x.all_rules.avg_r; });
    if (!rows.length) { $("#truth").hidden = true; return; }
    var mx = Math.max.apply(null, rows.map(function (s) { return Math.abs(s.all_rules.avg_r); })) || 1;
    box.innerHTML = rows.map(function (s, i) {
      var a = s.all_rules, pos = a.avg_r > 0, bar = '<i style="--w:' + (Math.abs(a.avg_r) / mx * 100).toFixed(1) + '%"></i>';
      return '<div class="sr" style="--d:' + i * 90 + 'ms"><div class="sr-l"><b>' + esc(s.label) + "</b><small>" + num(a.n) + " " +
        plural(a.n, "сделка", "сделки", "сделок") + " · в плюсе " + pct(a.wr) + '</small></div><div class="sr-t"><div class="sr-n">' + (pos ? "" : bar) +
        '</div><div class="sr-p">' + (pos ? bar : "") + '</div></div><div class="sr-v ' + cls(a.avg_r) + '">' + signed(a.avg_r, 2) + "R</div></div>";
    }).join("");
    $$(".sr", box).forEach(watch);
    var best = rows[0], worst = rows[rows.length - 1], money = count(rows, function (s) { return s.all_rules.net > 0; });
    sub.innerHTML = "Одни и те же правила на разных горизонтах дают разный результат. Лучший за всю историю — «" + esc(best.label) + "»: в плюсе " +
      pct(best.all_rules.wr) + " сделок, в среднем " + signed(best.all_rules.avg_r, 2) + "R на сделку. Худший — «" + esc(worst.label) + "»: " +
      signed(worst.all_rules.avg_r, 2) + "R, там прибыль съедают комиссии. По деньгам в плюсе <b>" + money + " из " + rows.length +
      "</b> " + plural(rows.length, "горизонта", "горизонтов", "горизонтов") + ", допуск к реальному счёту прошли <b>" + D.gate.ready.length + " из " +
      D.gate.horizons.length + "</b>. Поэтому терминал проверяет каждую стратегию отдельно.";
  })();

  /* ---------- the film: nothing is loaded until the visitor presses play ---------- */
  var player = $("#player"), filmV = $("#filmVideo");
  (function film() {
    var cover = $("#filmCover"), end = $("#filmEnd"); if (!player || !filmV) return;
    /* the last seconds of the film show an address that does not open: from here the page's own end card covers them */
    var END_AT = 82.3, seen = {};  /* the address fades in at about 83.3 s; the card is opaque well before that */
    function start() {
      if (!filmV.getAttribute("src")) {
        var net = navigator.connection || {}, slow = net.saveData || /(^|-)(2g|3g)$/.test(net.effectiveType || "");
        filmV.src = filmV.getAttribute(window.innerWidth >= 1000 && !slow ? "data-src-hd" : "data-src-sd");
      }
      filmV.controls = true; player.classList.add("playing");
      var p = filmV.play(); if (p && p.catch) p.catch(function () { /* the visitor can press the player's own button */ });
      track("video_play");
    }
    cover.addEventListener("click", start);
    filmV.addEventListener("timeupdate", function () {
      var t = filmV.currentTime, show = t >= END_AT;
      if (end.hidden === show) end.hidden = !show;
      [25, 50, 75].forEach(function (m) { if (!seen[m] && filmV.duration && t / filmV.duration * 100 >= m) { seen[m] = 1; track("video_" + m); } });
    });
    filmV.addEventListener("ended", function () { end.hidden = false; track("video_complete"); });
    $("#filmReplay").addEventListener("click", function () { filmV.currentTime = 0; end.hidden = true; filmV.play(); });
    if (io) new IntersectionObserver(function (en) { if (!en[0].isIntersecting && !filmV.paused) filmV.pause(); }, { threshold: 0.12 }).observe(player);
  })();

  /* ---------- scroll engine ---------- */
  var bar = $(".progress i"), top = $("#top-bar"), sticky = $("#stickyCta"), apply = $("#apply");
  var par = $$("[data-speed]"), shots = $$("[data-shot]");
  var depth = [25, 50, 75, 100], seen = {}, ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.scrollY, vh = window.innerHeight, full = document.documentElement.scrollHeight - vh, p = full > 0 ? y / full : 0;
    bar.style.setProperty("--p", p.toFixed(4));
    top.classList.toggle("stuck", y > 24);
    if (y < vh * 1.3) {
      par.forEach(function (el) { if (el.closest(".hero")) el.style.transform = "translate3d(0," + (y * +el.getAttribute("data-speed") * 3).toFixed(1) + "px,0)"; });
    }
    funnelScroll();
    if (player && !player.classList.contains("playing")) {
      var pr = player.getBoundingClientRect();
      if (pr.top < vh && pr.bottom > 0) {
        var pt = clamp((vh - pr.top) / (vh * 0.72), 0, 1);
        player.style.setProperty("--tiltx", ((1 - pt) * 18).toFixed(2) + "deg"); player.style.setProperty("--ss", (0.9 + 0.1 * pt).toFixed(3));
      }
    }
    shots.forEach(function (s, i) {
      var r = s.getBoundingClientRect(); if (r.top > vh || r.bottom < 0) return;
      var t = clamp((vh - r.top) / (vh * 0.85) - i * 0.08, 0, 1), fr = s.firstElementChild;
      fr.style.setProperty("--tiltx", ((1 - t) * 24).toFixed(2) + "deg"); fr.style.setProperty("--ss", (0.88 + 0.12 * t).toFixed(3));
    });
    if (apply) {
      var ar = apply.getBoundingClientRect();
      sticky.classList.toggle("show", y > vh * 0.8 && ar.top > vh * 0.7);
      var bg = $("[data-speed]", apply); if (bg && ar.top < vh) bg.style.transform = "translate3d(0," + ((vh - ar.top) * 0.12).toFixed(1) + "px,0)";
    }
    depth.forEach(function (d) { if (!seen[d] && p * 100 >= d - 0.5) { seen[d] = 1; track("scroll_" + d); } });
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", function () { tapes.forEach(function (t) { t.half = 0; }); lastSweep = -1; req(); });
  onScroll();

  /* nav: which section is on screen */
  if (io) {
    var links = $$(".nav a"), navIo = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (e.isIntersecting) links.forEach(function (a) { a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    ["funnel", "gate", "proof", "safety", "faq", "school"].forEach(function (id) { var el = document.getElementById(id); if (el) navIo.observe(el); });
  }

  /* ---------- the form ---------- */
  var tg = String(CFG.telegram || "mikky_bt").replace(/^@/, "");
  var tgFoot = $("#tgFoot"); if (tgFoot) tgFoot.href = "https://t.me/" + tg;
  var legal = $("#legalLinks");
  if (legal) legal.innerHTML = [[CFG.termsUrl, "Условия"], [CFG.privacyUrl, "Политика конфиденциальности"]].filter(function (x) { return x[0]; })
    .map(function (x) { return '<a class="linklike" href="' + esc(x[0]) + '" target="_blank" rel="noopener">' + x[1] + "</a> · "; }).join("");
  var utm = {};
  try {
    var saved = JSON.parse(sessionStorage.getItem("eden-landing-utm") || "{}"), q = new URLSearchParams(location.search);
    var keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
    var fresh = keys.some(function (k) { return q.get(k); });  /* a link with its own labels replaces the remembered ones as a set */
    keys.forEach(function (k) {
      var v = String((fresh ? q.get(k) : saved[k]) || "").slice(0, 80); if (v) utm[k] = v;
    });
    sessionStorage.setItem("eden-landing-utm", JSON.stringify(utm));
  } catch (e) { /* no storage */ }
  $$(".lead-form").forEach(function (form) {
    var msg = $(".form-msg", form), done = $(".done", form), link = $(".tg-link", form), copy = $(".copy-msg", form);
    var where = form.getAttribute("data-form") || "page", started = false, text = "";
    form.addEventListener("input", function (e) {
      if (!started) { started = true; track("form_start", { form: where }); }
      if (e.target.classList) e.target.classList.remove("bad");
      msg.textContent = "";
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var f = form.elements, name = f.name.value.trim(), contact = f.contact.value.trim();
      if (f.website.value) return; /* a bot filled the hidden field */
      var digits = contact.replace(/\D/g, "").length;
      var okContact = /^@?[A-Za-z][A-Za-z0-9_]{3,31}$/.test(contact) || /t\.me\/[A-Za-z0-9_]{4,}/.test(contact) || digits >= 10;
      if (name.length < 2) { f.name.classList.add("bad"); f.name.focus(); msg.textContent = "Напишите, как к вам обращаться."; return; }
      if (!okContact) { f.contact.classList.add("bad"); f.contact.focus(); msg.textContent = "Укажите Telegram (@username) или телефон с кодом страны."; return; }
      if (!f.consent.checked) { msg.textContent = "Отметьте согласие, чтобы мы могли вам ответить."; f.consent.focus(); return; }
      var exp = f.experience ? f.experience.value : "", goal = f.goal ? f.goal.value : "";
      var src = [utm.utm_source, utm.utm_campaign, utm.utm_content].filter(Boolean).join(" / ");
      text = "Заявка на бесплатный тест EDEN Terminal\nИмя: " + name + "\nКонтакт: " + contact + (exp ? "\nОпыт: " + exp : "") +
        (goal ? "\nХочу проверить: " + goal : "") + (src ? "\nИсточник: " + src : "");
      var url = "https://t.me/" + tg + "?text=" + encodeURIComponent(text);
      /* saved = the server took the application: the visitor has nothing more to do. Otherwise the Telegram chat with the text is the way */
      var finish = function (saved) {
        link.href = url; done.hidden = false; msg.textContent = "";
        $("b", done).textContent = saved ? "Заявка принята ✓" : "Заявка готова.";
        $("p", done).textContent = saved ? "Мы получили её и напишем вам в Telegram. Хотите быстрее — напишите нам сами."
          : "Осталось одно действие: откройте Telegram и нажмите «Отправить», так мы получим сообщение.";
        link.firstChild.textContent = saved ? "Написать в Telegram " : "Открыть Telegram ";
        link.classList.toggle("btn-ghost", saved); copy.hidden = saved;
        $$(".bad", form).forEach(function (el) { el.classList.remove("bad"); });
        form.classList.remove("busy"); form.classList.add("sent");
        $$("input,select,button[type=submit]", form).forEach(function (el) { if (!el.closest(".done")) el.disabled = true; });
        track("lead", { form: where, experience: exp, goal: goal, saved: saved ? 1 : 0 });
        done.scrollIntoView({ behavior: "smooth", block: "nearest" });
      };
      if (!CFG.endpoint) { finish(false); var w = window.open(url, "_blank"); if (w) w.opener = null; return; }
      if (form.classList.contains("busy")) return;
      var btn = $("button[type=submit]", form), label = btn.innerHTML;
      form.classList.add("busy"); btn.disabled = true; btn.textContent = "Отправляем…";
      var ctl = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
      fetch(CFG.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctl ? ctl.signal : undefined,
        body: JSON.stringify({ name: name, contact: contact, experience: exp, goal: goal, utm: utm, form: where, page: location.pathname, website: "" }) })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (res) { return !!(res && res.ok); }, function () { return false; })
        .then(function (saved) { clearTimeout(timer); btn.innerHTML = label; finish(saved); });
    });
    copy.addEventListener("click", function () {
      var ok = function () { copy.textContent = "Скопировано. Вставьте в чат @" + tg; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, function () { copy.textContent = text; });
      else copy.textContent = text;
    });
  });

  /* a «Бесплатный тест» button pressed while the first screen's form is in view points at that form, not at the page's end */
  var heroForm = $("#heroForm");
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href="#apply"]');
    if (!a || !heroForm || heroForm.classList.contains("sent")) return;
    var r = heroForm.getBoundingClientRect();
    if (r.bottom < 140 || r.top > window.innerHeight * 0.75) return;
    e.preventDefault();
    heroForm.classList.remove("nudge"); void heroForm.offsetWidth; heroForm.classList.add("nudge");
    heroForm.elements.name.focus({ preventScroll: false });
  });
})();
