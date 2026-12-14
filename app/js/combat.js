/* ===========================================================================
   ELYSIUM NIGHTS - Combat tab
   Play-time dashboard: Vitality / Vigor / Wounds, Dying & Death Saves,
   class resource + Flow/Strain, Fatigue, conditions, attacks, rests, and
   collapsible rules references. Reads the same #PRINT record as everything.
   =========================================================================== */
window.EN = window.EN || {};

EN.combatView = (function () {
  var el = EN.ui.el, clear = EN.ui.clear, toast = EN.ui.toast;
  var R = EN.rules, eng = EN.engine, store = EN.store;
  var _open = {};   // collapse state for reference panels (collapsed by default)
  /* ---------- modular layout (drag to rearrange; widths in sixths, 1/6-6/6) -- */
  var LAYOUT_KEY = "en_freelancer_layout_v3";
  var LAYOUT_KEY_V1 = "en_freelancer_layout_v1";
  var DEFAULT_LAYOUT = [
    { key: "matrix", w: 4 }, { key: "vitality", w: 2 },
    { key: "skills", w: 2 }, { key: "flow", w: 6 }, { key: "actions", w: 4 }, { key: "defend", w: 6 },
    { key: "conditions", w: 6 }, { key: "hazards", w: 6 }, { key: "senses", w: 2 },
    { key: "profs", w: 4 }
  ];
  var _drag = null;
  function loadLayout() {
    var def = DEFAULT_LAYOUT.map(function (x) { return { key: x.key, w: x.w }; });
    try {
      var l = JSON.parse(localStorage.getItem(LAYOUT_KEY) || "null");
      if (!Array.isArray(l)) {
        // migrate the old half/full layout: 1 (half) → 3 sixths, 2 (full) → 6
        var v1 = JSON.parse(localStorage.getItem(LAYOUT_KEY_V1) || "null");
        if (!Array.isArray(v1)) return def;
        l = v1.map(function (x) { return { key: x.key, w: x.w === 2 ? 6 : 3 }; });
      }
      l = l.filter(function (x) { return x && DEFAULT_LAYOUT.some(function (d) { return d.key === x.key; }); });
      l.forEach(function (x) { x.w = Math.max(1, Math.min(6, x.w || 3)); });
      DEFAULT_LAYOUT.forEach(function (d) {       // new sections added later join at their default spot
        if (!l.some(function (x) { return x.key === d.key; })) l.push({ key: d.key, w: d.w });
      });
      return l;
    } catch (e) { return def; }
  }
  function saveLayout(l) { try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(l)); } catch (e) {} }


  var _editMode = false;                            // layout customization: shows drag/width/view controls
  try { _editMode = localStorage.getItem("en_freelancer_edit_v1") === "1"; } catch (e) {}
  function setEditMode(on) {
    _editMode = on;
    try { localStorage.setItem("en_freelancer_edit_v1", on ? "1" : "0"); } catch (e) {}
  }

  // the author's rest and downtime icons, replacing the ⏾/☾/⏳ glyphs everywhere those three
  // actions are named: the toggle button that opens each popover and its own confirm button inside
  var ICON_SHORT_REST = '<svg viewBox="0 0 101.5 122.88" fill="currentColor" aria-hidden="true"><path d="M56.84,21.74a50.83,50.83,0,1,1-9.59-.24V13c0-.13,0-.26,0-.39h-9.5a2.83,2.83,0,0,1-2.83-2.83V2.83A2.84,2.84,0,0,1,37.76,0H66.33a2.84,2.84,0,0,1,2.83,2.83V9.77a2.83,2.83,0,0,1-2.83,2.83H56.82c0,.13,0,.26,0,.39v8.75Zm-6.09,86a35.32,35.32,0,0,0,0-70.64v70.64ZM96.33,37.07c2-4.7,1.73-9.62-1.09-12.92-3.38-4-9.49-4.41-15.17-1.63A82.53,82.53,0,0,1,96.33,37.07Zm-91.16,0c-2-4.7-1.74-9.62,1.08-12.92,3.38-4,9.5-4.41,15.18-1.63A82,82,0,0,0,5.17,37.07ZM80.87,42A42.59,42.59,0,1,0,93.35,72.13,42.47,42.47,0,0,0,80.87,42Z"/></svg>';
  var ICON_LONG_REST = '<svg viewBox="0 0 122.88 122.89" fill="currentColor" aria-hidden="true"><path d="M49.06,1.27c2.17-0.45,4.34-0.77,6.48-0.98c2.2-0.21,4.38-0.31,6.53-0.29c1.21,0.01,2.18,1,2.17,2.21 c-0.01,0.93-0.6,1.72-1.42,2.03c-9.15,3.6-16.47,10.31-20.96,18.62c-4.42,8.17-6.1,17.88-4.09,27.68l0.01,0.07 c2.29,11.06,8.83,20.15,17.58,25.91c8.74,5.76,19.67,8.18,30.73,5.92l0.07-0.01c7.96-1.65,14.89-5.49,20.3-10.78 c5.6-5.47,9.56-12.48,11.33-20.16c0.27-1.18,1.45-1.91,2.62-1.64c0.89,0.21,1.53,0.93,1.67,1.78c2.64,16.2-1.35,32.07-10.06,44.71 c-8.67,12.58-22.03,21.97-38.18,25.29c-16.62,3.42-33.05-0.22-46.18-8.86C14.52,104.1,4.69,90.45,1.27,73.83 C-2.07,57.6,1.32,41.55,9.53,28.58C17.78,15.57,30.88,5.64,46.91,1.75c0.31-0.08,0.67-0.16,1.06-0.25l0.01,0l0,0L49.06,1.27 L49.06,1.27z"/></svg>';
  var ICON_DOWNTIME = '<svg viewBox="0 0 119.92 122.88" fill="currentColor" aria-hidden="true"><path d="M108.68,122.88H11.24A11.28,11.28,0,0,1,0,111.64V22.55A11.28,11.28,0,0,1,11.24,11.31H21.61V25.14a12.35,12.35,0,0,0,4.67,9.61,14.55,14.55,0,0,0,18.31,0,12.35,12.35,0,0,0,4.67-9.61V11.31H70.2V25.14a12.35,12.35,0,0,0,4.67,9.61,14.55,14.55,0,0,0,18.31,0,12.35,12.35,0,0,0,4.67-9.61V11.31h10.83a11.3,11.3,0,0,1,11.24,11.24v89.09a11.27,11.27,0,0,1-11.24,11.24ZM83.58,56.77h16.1a2.07,2.07,0,0,1,2.06,2v13.4a2.07,2.07,0,0,1-2.06,2H83.58a2.06,2.06,0,0,1-2-2V58.82a2.05,2.05,0,0,1,2-2Zm-31.51,0H68.18a2.06,2.06,0,0,1,2,2v13.4a2.07,2.07,0,0,1-2,2H52.07a2.06,2.06,0,0,1-2-2V58.82a2.06,2.06,0,0,1,2-2Zm-31.84,0H36.34a2.06,2.06,0,0,1,2,2v13.4a2.07,2.07,0,0,1-2,2H20.23a2.06,2.06,0,0,1-2.05-2V58.82a2.05,2.05,0,0,1,2.05-2ZM83.58,85.26h16.1a2.07,2.07,0,0,1,2.06,2v13.4a2.06,2.06,0,0,1-2.06,2.05H83.58a2.06,2.06,0,0,1-2-2.05V87.31a2.06,2.06,0,0,1,2-2Zm-31.51,0H68.18a2.06,2.06,0,0,1,2,2v13.4a2.06,2.06,0,0,1-2,2.05H52.07a2.06,2.06,0,0,1-2-2.05V87.31a2.07,2.07,0,0,1,2-2Zm-31.84,0H36.34a2.06,2.06,0,0,1,2,2v13.4a2.06,2.06,0,0,1-2,2.05H20.23a2.06,2.06,0,0,1-2.05-2.05V87.31a2.06,2.06,0,0,1,2.05-2ZM78.6,4.45C78.6,2,81,0,84,0s5.43,2,5.43,4.45V25.14c0,2.46-2.42,4.45-5.43,4.45s-5.42-2-5.42-4.45V4.45ZM30,4.45C30,2,32.44,0,35.44,0s5.42,2,5.42,4.45V25.14c0,2.46-2.42,4.45-5.42,4.45S30,27.6,30,25.14V4.45ZM3.6,43.86v66.58a8.87,8.87,0,0,0,8.84,8.84h95a8.87,8.87,0,0,0,8.85-8.84V43.86Z"/></svg>';
  // an icon plus a label, for a button whose third argument used to be a bare glyph+text string
  function iconLabel(icon, text) { return [el("span", { html: icon }), document.createTextNode(" " + text)]; }
  var _fxBox = { mode: "open", closedKey: null };   // sticky Active Condition Effects box ("open"/"min"; closedKey = content-keyed dismiss)
  var _pops = { vit: false, wound: false, rest: false, short: false, down: false, addgear: false };   // popover state (VITALITY / WOUNDS / LONG REST / SHORT REST / DOWNTIME / ＋ ADD TO LOADOUT)
  var _downDays = 7;   // last downtime span typed, remembered across renders
  var _amts = { vit: 1, wound: 1, rd: 1 };                 // remembered amounts per popover
  function closePops() { Object.keys(_pops).forEach(function (k) { _pops[k] = false; }); }
  document.addEventListener("click", function (ev) {
    if (!Object.keys(_pops).some(function (k) { return _pops[k]; })) return;
    if (ev.target.closest && ev.target.closest(".pop-anchor")) return;
    /* a click in the rule drawer (its CLOSE, BACK, scrim, or a tap on the card) belongs to the
       rule the player opened from a popover, so the popover is still there when they come back.
       The path is read as dispatched: CLOSE and BACK may have detached the clicked node. */
    var path = ev.composedPath ? ev.composedPath() : [];
    for (var i = 0; i < path.length; i++) { if (path[i] && path[i].id === "codex-peek") return; }
    if (ev.target.closest && ev.target.closest("#codex-peek")) return;
    closePops(); EN.app.render();
  });
  /* Keep an absolute popover on screen. Each hangs right:0 (or left:0) off its button, and on a
     narrow window a button mid-row pushes the box past the screen's edge, where nothing scrolls
     to it. Once the box is laid out it is measured and slid back inside an 8px margin (narrowed
     first if the window is narrower than the box). A popover a skin turns into a fixed bottom
     sheet (GRIDroid) is left to the skin.
     The fit runs the moment the box is in the page: render() below calls fitPops() right after it
     mounts the view, so the first look anything takes at the box (the first paint, a script, a
     test) already sees it fitted. A frame callback used to do this alone, and a frame is not
     promised before the next timer runs (a background tab, a headless run): the box then sat at
     its natural place, 142px off the left of a 360px window for SHORT REST. The frame after still
     re-fits, and so do a resize and a web font arriving, since each moves the button the box
     hangs off. A re-fit starts from the box's own place, so it never stacks on the last one. */
  function fitOne(box) {
    if (!document.body.contains(box)) return;
    box.style.transform = ""; box.style.maxWidth = "";
    if (getComputedStyle(box).position !== "absolute") return;
    var vw = document.documentElement.clientWidth || window.innerWidth, m = 8;
    var r = box.getBoundingClientRect();
    if (!r.width) return;   // not laid out yet (#os is still hidden during the boot)
    if (r.width > vw - 2 * m) { box.style.maxWidth = (vw - 2 * m) + "px"; r = box.getBoundingClientRect(); }
    var dx = 0;
    if (r.right > vw - m) dx = vw - m - r.right;
    if (r.left + dx < m) dx = m - r.left;
    if (dx) box.style.transform = "translateX(" + Math.round(dx) + "px)";
  }
  function fitPops() { Array.prototype.forEach.call(document.querySelectorAll("#view [data-popfit]"), fitOne); }
  function popFit(box) {
    if (!box || box.nodeType !== 1) return box;
    box.setAttribute("data-popfit", "");
    var raf = window.requestAnimationFrame || function (f) { return setTimeout(f, 0); };
    raf(function () { fitOne(box); });
    return box;
  }
  window.addEventListener("resize", fitPops);
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", fitPops);

  /* ---------- Roll tray: the interactive d20 roll modal ------------------
     Transient, rebuilt from _rollTray on every render (the same state->render
     pattern the Deep Run and Tech Bench pool rollers use). ctx is a plain data
     snapshot captured when a HIT number is clicked, so the modal never reaches
     back into the weapon render scope. */
  var _rollTray = { open: false, ctx: null, mode: "none", help: 0, other: 0, roll: null, animating: false };
  // monotonic animation id: a pending scramble's callback only settles the tray
  // if no newer roll / close / mode change / open has superseded it (the same
  // guard the Deep Run and Tech Bench pool rollers use).
  var _rollAnimId = 0;
  function openRollTray(ctx) {
    // default the switch to the net the sheet already knows about, so an
    // untrained or condition-Snagged attack opens pre-set to Snag
    var mode = (ctx.baseSnag > 0) ? "snag" : (ctx.baseEdge > 0 && !ctx.shaken) ? "edge" : "none";
    _rollAnimId++;
    _rollTray = { open: true, ctx: ctx, mode: mode, help: 0, other: 0, lucky: false, press: false, asp: {}, roll: null, animating: false };
    EN.app.render();
  }
  function closeRollTray() {
    _rollAnimId++;
    _rollTray.open = false; _rollTray.roll = null; _rollTray.animating = false;
    EN.app.render();
  }
  function rollTraySetMode(m) {
    if (m === "edge" && _rollTray.ctx && _rollTray.ctx.shaken) return;   // Shaken: no Edge
    if (_rollTray.mode === m) return;
    _rollAnimId++;
    _rollTray.mode = m; _rollTray.roll = null;   // the die count changed; reroll
    EN.app.render();
  }
  // Aspect-gated bonuses (a Skill Focus, a Specialization) only apply when the
  // action falls inside their narrow aspect ("Athletics (Throwing)"). Nothing on
  // the sheet knows what the player is attempting, so they ride as opt-in pills
  // rather than being folded in silently.
  function rollTrayAspects() {
    var ctx = _rollTray.ctx || {}, on = _rollTray.asp || {};
    var mods = [], critMin = ctx.critMin || 20;
    (ctx.aspectMods || []).forEach(function (a) {
      if (!on[a.key]) return;
      if (a.value) mods.push({ label: a.modLabel || a.label, value: a.value });
      /* A Specialization "expands by 1", and "if you already have an expanded critical threat range
         from another source, it expands by 1 further" (PHB 1106). So it subtracts from the floor the
         roll already has; it never sets it to 19. The floor can't go below 2: a natural 1 is never a hit. */
      if (a.critExpand) critMin = Math.max(2, critMin - a.critExpand);
    });
    return { mods: mods, critMin: critMin };
  }
  function rollTraySpec() {
    var ctx = _rollTray.ctx || {}, asp = rollTrayAspects();
    return eng.composeRollSpec({
      baseMods: (ctx.baseMods || []).concat(asp.mods), edge: _rollTray.mode === "edge" ? 1 : 0, snag: _rollTray.mode === "snag" ? 1 : 0,
      helpValue: _rollTray.help, manual: _rollTray.other, shaken: ctx.shaken, critMin: asp.critMin,
      luckyBreak: !!(_rollTray.lucky && ctx.luckyBreak),
      pressLuck: !!(_rollTray.press && ctx.pressLuck), countingCards: !!ctx.countingCards
    });
  }
  function rollTrayCommit() {
    var ctx = _rollTray.ctx, spec = rollTraySpec();
    var res = eng.rollD20(spec);
    var it = ctx.usesAmmo ? findWeapon(ctx.weaponName) : null;
    // a Gambit costs 1 Moxie each; Press Your Luck's bet is spent whether it
    // hits or busts (a bust just cannot be recovered this turn)
    var spend = (spec.luckyBreak ? 1 : 0) + (spec.pressLuck ? 1 : 0);
    // one roll = one attack: a fired weapon spends a shot, and every roll is
    // written to the character's roll log. Done silently so the render below
    // is the one that shows the dice mid-animation.
    var entry = { w: ctx.weaponName, mode: _rollTray.mode, nat: res.nat, total: res.total,
      crit: res.crit, fumble: res.fumble, t: Date.now() };
    store.update(function (c) {
      if (it) {
        var st = readAmmo(c, it, ctx.weaponKey), cost = costFor(it, st.mode);
        c.weaponAmmo = c.weaponAmmo || {};
        var a = c.weaponAmmo[ctx.weaponKey] || { cur: st.cur, mode: st.mode, ammoType: st.ammoType };
        if (typeof a.cur !== "number") a.cur = st.cur;
        var spentRounds = Math.min(a.cur, cost);
        a.cur = Math.max(0, a.cur - cost);
        c.weaponAmmo[ctx.weaponKey] = a;
        // kick the card on the next render if this actually burned rounds
        if (spentRounds > 0) _recoil = ctx.weaponKey;
      }
      if (spend && ctx.moxie) {
        c.resources = c.resources || {}; c.resources.current = c.resources.current || {};
        var cur = (c.resources.current[ctx.moxie.name] != null) ? c.resources.current[ctx.moxie.name] : ctx.moxie.max;
        c.resources.current[ctx.moxie.name] = Math.max(0, cur - spend);
      }
      c.log = Array.isArray(c.log) ? c.log : [];
      c.log.unshift(entry);
      if (c.log.length > 30) c.log.length = 30;
      /* WEAPON JAM is a standard rule (13 Dec 2026 books): a Natural 1 with a firearm Jams it, no GM call. Reliable
         makes the 1 a simple miss, and a Crew Served weapon's loader clears it automatically. */
      if (ctx.firearm && res.nat === 1 && jamOn(c) && !jamExempt(ctx.traits)) {
        c.weaponJams = c.weaponJams || {};
        c.weaponJams[jamKeyOf(ctx.weaponKey, ctx.weaponName)] = true;
      }
    }, { silent: true });
    // a Wound damage Body Save rolled from its prompt settles that prompt (see settleWoundSave)
    if (ctx.woundSave) settleWoundSave(ctx.woundSave, res.total);
    _rollTray.roll = res;
    _rollTray.animating = true;
    var myAnim = ++_rollAnimId;
    EN.app.render();
    EN.ui.animatePoolRoll(document.querySelector('[data-roll="d20tray"]'), function () {
      if (myAnim !== _rollAnimId) return;   // superseded by a close/reopen/reroll
      _rollTray.animating = false; EN.app.render();
    });
  }
  // Pure Luck (a Scoundrel Gambit): after a roll comes up short, spend 1 Moxie
  // to treat the kept die as a 10, then apply modifiers normally.
  function rollTrayPureLuck() {
    var ctx = _rollTray.ctx, roll = _rollTray.roll;
    if (!roll || roll.pureLuck) return;
    var dice = roll.dice.slice(); dice[roll.keptIndex] = 10;
    var next = Object.assign({}, roll, {
      dice: dice, nat: 10, total: 10 + roll.flat,
      crit: roll.crit || (10 >= (roll.critMin || 20)), fumble: false, pureLuck: true
    });
    store.update(function (c) {
      if (ctx.moxie) {
        c.resources = c.resources || {}; c.resources.current = c.resources.current || {};
        var cur = (c.resources.current[ctx.moxie.name] != null) ? c.resources.current[ctx.moxie.name] : ctx.moxie.max;
        c.resources.current[ctx.moxie.name] = Math.max(0, cur - 1);
      }
      if (Array.isArray(c.log) && c.log.length) { c.log[0].nat = 10; c.log[0].total = next.total; c.log[0].crit = next.crit; c.log[0].fumble = false; c.log[0].pure = true; }
      // the 1 that jammed the weapon is not a 1 any more
      if (roll.nat === 1 && ctx.firearm && c.weaponJams) delete c.weaponJams[jamKeyOf(ctx.weaponKey, ctx.weaponName)];
    }, { silent: true });
    if (ctx.woundSave) settleWoundSave(ctx.woundSave, next.total);   // the rescued total is the one that stands
    _rollTray.roll = next;
    EN.app.render();
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && _rollTray.open) closeRollTray();
  });
  function trayStepBtn(txt, fn) {
    return el("button", { onclick: fn, style: { width: "26px", height: "26px", lineHeight: "1", background: "var(--bg3)", color: "var(--text2)", border: "1px solid var(--border2)", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--mono)", fontSize: "15px" } }, txt);
  }
  /* ---------- crit/fumble fanfare: a one-shot cyberpunk beat the instant a
     roll settles as a nat 20 or nat 1 (see theme.css's "fx-" rules). Keyed
     off the roll object itself (roll._fxShown) so it plays exactly once no
     matter how many times the tray re-renders while that same roll is on
     screen (Moxie gambit toggles, unrelated app state, etc). ------------- */
  function fxSparks(n) {
    var arr = [];
    for (var i = 0; i < n; i++) {
      var angle = (360 / n) * i + (Math.random() * 18 - 9);
      var dist = 46 + Math.random() * 38;
      var delay = Math.random() * 80;
      arr.push(el("span.fx-spark" + (i % 2 ? ".cy" : ""), { style: { "--a": angle + "deg", "--d": dist + "px", animationDelay: delay + "ms" } }));
    }
    return arr;
  }
  function rollTrayModal() {
    if (!_rollTray.open || !_rollTray.ctx) return null;
    var ctx = _rollTray.ctx, spec = rollTraySpec();
    var flatSum = spec.mods.reduce(function (s, m) { return s + m.value; }, 0);
    var mode = _rollTray.mode, roll = _rollTray.roll, anim = _rollTray.animating;
    var diceN = (mode === "none" ? 1 : 2) + (_rollTray.lucky && ctx.luckyBreak ? 1 : 0);
    // live Moxie (spent by Gambits on commit, so read it fresh like ammo)
    var mox = ctx.moxie ? { name: ctx.moxie.name, max: ctx.moxie.max, cur: (function () {
      var a = store.active(), c = (a && a.resources && a.resources.current && a.resources.current[ctx.moxie.name] != null) ? a.resources.current[ctx.moxie.name] : ctx.moxie.max;
      return eng.clamp(c, 0, ctx.moxie.max);
    })() } : null;
    var MOXIE_CLR = "#FF2DAA";
    var modeLabel = mode === "edge" ? "Edge · roll 2d20, keep the higher"
      : mode === "snag" ? "Snag · roll 2d20, keep the lower" : "Straight · roll one d20";
    var modeColor = mode === "edge" ? "var(--accent)" : mode === "snag" ? "var(--danger)" : "var(--text2)";

    // --- live ammo: a fired weapon spends one shot per roll ---
    var ammo = null, canFire = true;
    if (ctx.usesAmmo) {
      var wIt = findWeapon(ctx.weaponName);
      if (wIt) { var ast = readAmmo(store.active(), wIt, ctx.weaponKey); ammo = { cur: ast.cur, cap: ast.cap, cost: costFor(wIt, ast.mode), mode: ast.mode, unit: wIt.ammoUnit || "" }; canFire = ast.cur >= ammo.cost; }
    }
    var jamKey = jamKeyOf(ctx.weaponKey, ctx.weaponName);
    var jammedNow = !!ctx.firearm && isJammed(store.active(), jamKey);
    if (jammedNow) canFire = false;   // a Jammed weapon can't fire until cleared
    var noFire = jammedNow ? "JAMMED" : "OUT OF AMMO";
    var againWord = ctx.usesAmmo ? "TAP TO FIRE AGAIN" : "TAP TO ROLL AGAIN";

    // --- hero: the d20(s) you tap to roll ---
    var diceEls, prompt, shouldPlayFx = false;
    if (roll) {
      var nat = roll.nat, crit = roll.crit != null ? roll.crit : nat >= spec.critMin,
          fumble = roll.fumble != null ? roll.fumble : nat === 1, total = roll.total != null ? roll.total : nat + flatSum;
      // the fanfare fires exactly once: the first render where this roll
      // object is shown settled as a crit/fumble. Flagging the roll object
      // itself (rather than some outside counter) means it naturally survives
      // re-renders triggered by anything else while this result is on screen.
      if ((crit || fumble) && !anim && !roll._fxShown) { roll._fxShown = true; shouldPlayFx = true; }
      // #GRIDOS '98 turns the fumble into an error box (js/w98_extras.js); a no-op on every other skin
      if (shouldPlayFx && fumble && EN.w98 && EN.w98.fumble) { try { EN.w98.fumble(ctx, roll); } catch (e) {} }
      // Gizmo's reaction to a critical or a fumble (js/w98_gizmo_act.js); a no-op on every other skin
      if (shouldPlayFx && EN.w98 && EN.w98.moment) EN.w98.moment("roll", { crit: crit, fumble: fumble });
      diceEls = roll.dice.map(function (v, i) {
        var kept = i === roll.keptIndex;
        return EN.ui.d20Face(v, { size: 62, animating: anim,
          kept: kept && !anim, dropped: !kept && roll.dice.length > 1 && !anim,
          crit: kept && crit && !anim, fumble: kept && fumble && !anim,
          fxCrit: shouldPlayFx && kept && crit, fxFault: shouldPlayFx && kept && fumble });
      });
      // Gambit-specific epilogue: Press Your Luck's bet and Pure Luck's rescue
      var luckLine = null;
      if (!anim && roll.pureLuck) luckLine = el("div.mono", { style: { fontWeight: 700, letterSpacing: ".12em", fontSize: "11px", color: "var(--flow)", marginTop: "6px" }, text: "◆ PURE LUCK · TREATED AS 10" });
      else if (!anim && roll.press) {
        var pr = roll.press;
        luckLine = pr.die === 6 ? el("div.mono", { style: { fontWeight: 700, letterSpacing: ".12em", fontSize: "11px", color: "var(--gold)", marginTop: "6px" }, text: "◆ PRESS YOUR LUCK · 6 = AUTO CRIT" })
          : pr.bust ? el("div.mono", { style: { fontWeight: 700, letterSpacing: ".12em", fontSize: "11px", color: "var(--danger)", marginTop: "6px" }, text: "✖ PRESS YOUR LUCK · 1 = MOXIE LOST" + (ctx.countingCards ? " (KEEP NAT)" : "") })
          : el("div.mono", { style: { fontWeight: 700, letterSpacing: ".12em", fontSize: "11px", color: "var(--flow)", marginTop: "6px" }, text: "◆ PRESS YOUR LUCK · d6 +" + pr.bonus });
      }
      var totalNum = el("div.mono.fx-num", {
        dataset: { text: String(total) },
        style: { fontSize: "48px", fontWeight: 700, lineHeight: "1", position: "relative",
          color: crit ? "var(--gold)" : fumble ? "var(--danger)" : "var(--accent)", textShadow: "0 0 20px currentColor" },
        text: String(total)
      });
      prompt = anim ? el("div.mono", { style: { fontSize: "11px", letterSpacing: ".22em", color: "var(--text3)", marginTop: "12px", textTransform: "uppercase" }, text: "rolling…" })
        : el("div", { style: { marginTop: "10px" } }, [
            totalNum,
            el("div.mono", { style: { fontSize: "9px", letterSpacing: ".2em", color: canFire ? "var(--text3)" : "var(--warn)", marginTop: "5px" }, text: "TOTAL · " + (canFire ? againWord : noFire) }),
            crit ? el("div.mono", { title: ctx.critNote || null, style: { fontWeight: 700, letterSpacing: ".14em", fontSize: "12px", color: "var(--gold)", marginTop: "7px" }, text: ctx.critLabel || "◆ CRITICAL HIT" })
              : fumble ? el("div.mono", { style: { fontWeight: 700, letterSpacing: ".14em", fontSize: "12px", color: "var(--danger)", marginTop: "7px" }, text: ctx.fumbleLabel || "✖ FUMBLE (NAT 1)" }) : null,
            crit && ctx.critNote ? el("div.mono", { style: { fontSize: "9.5px", color: "var(--text3)", marginTop: "5px", padding: "0 14px", lineHeight: 1.5 }, text: ctx.critNote }) : null,
            // a roll opened against a known DC (the Wound damage Body Save) says how it went
            typeof ctx.dc === "number" ? el("div.mono", { dataset: { traydc: total >= ctx.dc ? "pass" : "fail" },
              style: { fontWeight: 700, letterSpacing: ".14em", fontSize: "12px", marginTop: "7px", color: total >= ctx.dc ? "var(--success)" : "var(--danger)" },
              text: "VS DC " + ctx.dc + " · " + (total >= ctx.dc ? "SAVED" : "FAILED") }) : null,
            luckLine
          ]);
    } else {
      diceEls = [];
      for (var i = 0; i < diceN; i++) { var d = EN.ui.d20Face("", { size: 62 }); d.style.opacity = ".45"; diceEls.push(d); }
      prompt = el("div.mono", { style: { fontSize: "11px", letterSpacing: ".22em", color: canFire ? "var(--accent)" : "var(--warn)", marginTop: "12px", textTransform: "uppercase", opacity: ".9" }, text: canFire ? "Tap to roll" : (jammedNow ? "Jammed" : "Out of ammo") });
    }
    var reloadBtn = jammedNow
      ? el("button.btn.sm.jam-clear", { title: "Clear the Jam: a Swift Action", style: { marginTop: "10px", color: "var(--warn)", borderColor: "var(--warn)" },
          onclick: function (ev) { ev.stopPropagation(); setJammed(jamKey, false); toast(ctx.weaponName + " cleared (Swift Action)."); } }, "CLEAR · SWIFT ACTION")
      : (ctx.usesAmmo && !canFire) ? el("button.btn.sm", { style: { marginTop: "10px", color: "var(--warn)", borderColor: "var(--warn)" },
      onclick: function () { reloadWeapon(ctx.weaponKey); } }, "⟳ RELOAD") : null;
    var fxIsCrit = shouldPlayFx && crit, fxIsFault = shouldPlayFx && fumble;
    var heroFxClass = fxIsCrit ? ".fx-crit" : fxIsFault ? ".fx-fault" : "";
    var diceRow = el("div", { dataset: { roll: "d20tray" }, style: { position: "relative", display: "flex", gap: "14px", alignItems: "center", justifyContent: "center", minHeight: "64px" } },
      diceEls.concat(fxIsCrit ? fxSparks(14) : []));
    var hero = el("div" + heroFxClass, {
      title: canFire ? "Tap to roll" : "Reload to keep firing", role: "button",
      style: { textAlign: "center", padding: "22px 16px 18px", cursor: (anim || !canFire) ? "default" : "pointer", userSelect: "none",
        position: "relative", overflow: "hidden",
        background: "radial-gradient(220px 140px at 50% 36%, rgba(0,229,255," + (canFire ? ".10" : ".03") + "), transparent 70%)" },
      onclick: function () { if (!anim && canFire) rollTrayCommit(); }
    }, [
      shouldPlayFx ? el("div.fx-flash") : null,
      fxIsCrit ? el("div.fx-scan") : null,
      fxIsFault ? el("div.fx-noise") : null,
      diceRow,
      prompt, reloadBtn
    ]);

    // --- auto modifiers as one muted caption ---
    var autoParts = [];
    (ctx.baseMods || []).forEach(function (m, i) {
      if (i) autoParts.push(el("span", { style: { color: "var(--text4)", margin: "0 5px" }, text: "·" }));
      autoParts.push(el("span", { style: { color: "var(--text2)" }, text: m.label }));
      autoParts.push(document.createTextNode(" " + eng.fmtMod(m.value)));
    });
    var autoLine = el("div.mono", { style: { fontSize: "11px", color: "var(--text3)", textAlign: "center", padding: "12px 16px 0", letterSpacing: ".02em" } }, autoParts);

    // --- breakdown caption, only after a settled roll ---
    var breakdown = null;
    if (roll && !anim) {
      var bParts = [el("span", { style: { color: "var(--text)" }, text: "d20 " + roll.nat + (roll.pureLuck ? " (Pure Luck)" : "") })];
      (roll.mods || spec.mods).forEach(function (m) {
        bParts.push(el("span", { style: { color: "var(--text4)", margin: "0 5px" }, text: "·" }));
        bParts.push(document.createTextNode(m.label + " "));
        bParts.push(el("span", { style: { color: "var(--text)" }, text: eng.fmtMod(m.value) }));
      });
      breakdown = el("div.mono", { style: { fontSize: "10.5px", color: "var(--text3)", textAlign: "center", padding: "8px 16px 0" } }, bParts);
    }

    // --- hand off to the damage tray, carrying the crit from this attack ---
    // a crit rolls the same dice as any hit (the PHB gives it no extra damage dice); the hand-off
    // only carries the crit so the damage tray marks it and the log keeps it
    var dmgHandoff = (roll && !anim && ctx.dmg) ? el("div", { style: { padding: "12px 16px 0", textAlign: "center" } }, [
      el("button.btn.sm", {
        title: crit ? "Roll this weapon's damage. A natural 20 moves the hit one tier up the Attack Margin Table." : "Roll this weapon's damage",
        style: { color: "var(--ember)", borderColor: "var(--ember)", padding: "6px 18px", fontSize: "12px", letterSpacing: ".06em" },
        onclick: function () { var dc = Object.assign({}, ctx.dmg, { crit: crit }); closeRollTray(); openDmgTray(dc); }
      }, (crit ? "◆ ROLL DAMAGE →" : "ROLL DAMAGE →")) ]) : null;

    // --- Pure Luck: a post-roll rescue for a roll that failed, never for a crit
    // (Press Your Luck can force a crit on a low natural die, so gate on !crit) ---
    var pureLuckBtn = (mox && ctx.pureLuck && roll && !anim && !roll.pureLuck && !roll.crit && (roll.nat < 10 || roll.fumble) && mox.cur >= 1)
      ? el("div", { style: { padding: "10px 16px 0", textAlign: "center" } }, [
          el("button.btn.sm", { title: "Spend 1 Moxie to treat the kept die as a 10",
            style: { color: MOXIE_CLR, borderColor: MOXIE_CLR, padding: "6px 16px", fontSize: "12px", letterSpacing: ".04em" },
            onclick: rollTrayPureLuck }, "◆ PURE LUCK · TREAT AS 10") ]) : null;

    /* --- after a settled roll: Maximum Overdrive on a Natural 20 attack, Weapon Jam on a Natural 1 firearm --- */
    var odOffer = null, jamOffer = null;
    if (roll && !anim && ctx.attack && roll.nat === 20 && !roll.pureLuck && maxOverdriveOn(store.active())) {
      odOffer = el("div", { style: { padding: "10px 16px 0", textAlign: "center" } }, [roll._odTaken
        ? el("div.mono.tray-od", { dataset: { od: "taken" }, style: { fontSize: "11px", color: "#FF7A00", letterSpacing: ".1em" }, text: "+1 OVERDRIVE GAINED · MAXIMUM OVERDRIVE" })
        : el("button.btn.sm.tray-od", { dataset: { od: "offer" }, title: "Maximum Overdrive: a Natural 20 on an attack roll gains 1 Overdrive. It can pass your maximum; the extra is lost when the encounter ends.",
            style: { color: "#FF7A00", borderColor: "#FF7A00", padding: "6px 16px", fontSize: "12px" },
            onclick: function () { if (maxOverdriveGain(false)) { roll._odTaken = true; toast("+1 Overdrive (Maximum Overdrive)."); EN.app.render(); } } }, "+1 OVERDRIVE · MAXIMUM OVERDRIVE")]);
    }
    if (roll && !anim && ctx.firearm && roll.nat === 1 && jamOn()) {
      var jt = ctx.traits || [];
      var crew = jt.some(function (t) { return /^Crew Served\b/.test(t); });
      // the roll itself marked the weapon Jammed (see rollTrayCommit); Reliable ignores the rule
      jamOffer = jamExempt(jt) ? (crew ? el("div", { style: { padding: "10px 16px 0", textAlign: "center" } }, [
          el("div.mono.tray-jam", { dataset: { jam: "crew" }, style: { fontSize: "10.5px", color: "var(--text3)" }, text: "Crew Served: the loader clears a Jam automatically." })]) : null)
        : el("div", { style: { padding: "10px 16px 0", textAlign: "center" } }, [
          el("div.mono.tray-jam", { dataset: { jam: "jammed" }, style: { fontSize: "11px", color: "var(--warn)", letterSpacing: ".1em" },
            text: jammedNow ? "JAMMED · CLEAR IT WITH A SWIFT ACTION" : "JAMMED" })]);
    }

    // --- segmented Edge / None / Snag ---
    function segBtn(m, label, onColor) {
      var on = mode === m, blocked = m === "edge" && ctx.shaken;
      return el("button", {
        title: blocked ? "Shaken: you cannot benefit from Edge right now" : (m === "snag" && (ctx.autoSnag || []).length ? "Snag by default: " + ctx.autoSnag.join(", ") : ""),
        onclick: blocked ? null : function () { rollTraySetMode(m); },
        style: { flex: "1", padding: "9px 6px", border: "none", borderRight: m !== "snag" ? "1px solid var(--border)" : "none",
          cursor: blocked ? "not-allowed" : "pointer", fontFamily: "var(--mono)", fontSize: "12px", letterSpacing: ".06em",
          opacity: blocked ? 0.4 : 1, fontWeight: on ? 700 : 400,
          color: on ? (m === "none" ? "var(--text)" : "var(--bg1)") : "var(--text3)",
          background: on ? onColor : "transparent" }
      }, label);
    }
    var seg = el("div", { style: { display: "flex", flex: "1 1 auto", border: "1px solid var(--border2)", borderRadius: "8px", overflow: "hidden", background: "var(--bg1)" } },
      [segBtn("edge", "EDGE", "var(--accent)"), segBtn("none", "NONE", "var(--text3)"), segBtn("snag", "SNAG", "var(--danger)")]);

    function ctrlRow(lbl, kids) {
      return el("div.row", { style: { gap: "12px", alignItems: "center" } },
        [el("span.mono", { style: { fontSize: "10px", letterSpacing: ".16em", color: "var(--text3)", width: "48px", flex: "0 0 auto" }, text: lbl })].concat(kids));
    }
    var helpPills = el("div.row", { style: { gap: "6px", flex: "1 1 auto" } }, [0, 2, 3, 4].map(function (v) {
      var on = _rollTray.help === v;
      return el("span", { style: { flex: "1", textAlign: "center", padding: "7px 0", cursor: "pointer", fontFamily: "var(--mono)", fontSize: "12px",
        border: "1px solid var(--gold)", borderRadius: "7px", color: on ? "var(--bg1)" : "var(--gold)", background: on ? "var(--gold)" : "transparent", fontWeight: on ? 700 : 400 },
        title: v === 0 ? "No ally assist" : "Ally assist " + eng.fmtMod(v) + " (Proficient / Expertise / Mastery)",
        onclick: function () { _rollTray.help = v; _rollTray.roll = null; EN.app.render(); } }, v === 0 ? "none" : eng.fmtMod(v));
    }));
    var otherRow = el("div.row", { style: { gap: "8px", alignItems: "center" } }, [
      trayStepBtn("−", function () { _rollTray.other -= 1; _rollTray.roll = null; EN.app.render(); }),
      el("span.mono", { style: { fontSize: "13px", minWidth: "34px", textAlign: "center", color: _rollTray.other ? "var(--text)" : "var(--text3)" }, text: eng.fmtMod(_rollTray.other) }),
      trayStepBtn("+", function () { _rollTray.other += 1; _rollTray.roll = null; EN.app.render(); }),
      el("span.mono", { style: { fontSize: "10px", color: "var(--text4)", marginLeft: "auto" }, text: "optional · one-off ±" })
    ]);
    // --- MOXIE: the Gambits this character actually has, each spending 1 Moxie ---
    var moxRow = null;
    if (mox && (ctx.luckyBreak || ctx.pressLuck)) {
      var activeCost = (_rollTray.lucky ? 1 : 0) + (_rollTray.press ? 1 : 0);
      var gambitPill = function (on, label, fn) {
        var canEnable = on || mox.cur > activeCost;
        return el("span", { onclick: canEnable ? fn : null,
          title: canEnable ? "" : "Not enough Moxie",
          style: { display: "inline-flex", alignItems: "center", gap: "5px", padding: "6px 10px", borderRadius: "7px",
            cursor: canEnable ? "pointer" : "not-allowed", fontFamily: "var(--mono)", fontSize: "11px",
            border: "1px solid " + MOXIE_CLR, color: on ? "var(--bg1)" : MOXIE_CLR, background: on ? MOXIE_CLR : "transparent",
            opacity: canEnable ? 1 : 0.4, fontWeight: on ? 700 : 400 } }, label);
      };
      var pills = [];
      if (ctx.luckyBreak) pills.push(gambitPill(_rollTray.lucky, "Lucky Break ◆1", function () { _rollTray.lucky = !_rollTray.lucky; _rollTray.roll = null; EN.app.render(); }));
      if (ctx.pressLuck) pills.push(gambitPill(_rollTray.press, "Press Your Luck ◆1", function () { _rollTray.press = !_rollTray.press; _rollTray.roll = null; EN.app.render(); }));
      pills.push(el("span.mono", { style: { marginLeft: "auto", fontSize: "12px", color: mox.cur > 0 ? MOXIE_CLR : "var(--text4)" }, text: "◆ " + mox.cur + " / " + mox.max }));
      moxRow = ctrlRow("MOXIE", [el("div.row.wrap", { style: { gap: "6px", flex: "1 1 auto", alignItems: "center" } }, pills)]);
    }
    // --- ASPECT: a Skill Focus or Specialization the player declares this roll falls inside ---
    var aspRow = null;
    if ((ctx.aspectMods || []).length) {
      var aspPills = ctx.aspectMods.map(function (a) {
        var on = !!_rollTray.asp[a.key], col = a.color || "var(--gold)";
        return el("span", { title: a.title || "",
          onclick: function () { _rollTray.asp[a.key] = !on; _rollTray.roll = null; _rollAnimId++; EN.app.render(); },
          style: { display: "inline-flex", alignItems: "center", gap: "5px", padding: "6px 10px", borderRadius: "7px",
            cursor: "pointer", fontFamily: "var(--mono)", fontSize: "11px", border: "1px solid " + col,
            color: on ? "var(--bg1)" : col, background: on ? col : "transparent", fontWeight: on ? 700 : 400 } }, a.label);
      });
      aspRow = ctrlRow("ASPECT", [el("div.row.wrap", { style: { gap: "6px", flex: "1 1 auto", alignItems: "center" } }, aspPills)]);
    }
    // the two rules a player sets here, one "?" each: Edge & Snag, and the Help Action's bonus ladder
    var ctrls = el("div", { style: { padding: "16px", display: "flex", flexDirection: "column", gap: "13px", borderTop: "1px solid var(--border)", marginTop: "14px" } },
      [ctrlRow("ROLL", [seg, cxTrayChip("rz-edge", "Edge & Snag")]), ctrlRow("HELP", [helpPills, cxTrayChip("ref-actions/help-action", "Help Action")]), ctrlRow("OTHER", [otherRow])].concat(aspRow ? [aspRow] : []).concat(moxRow ? [moxRow] : []));

    var foot = el("div.row.between", { style: { padding: "11px 16px", borderTop: "1px solid var(--border)", alignItems: "baseline" } }, [
      el("span.mono", { style: { fontSize: "11px", color: modeColor }, text: modeLabel }),
      el("span.mono", { style: { fontSize: "13px", color: "var(--text)" }, text: "MOD " + eng.fmtMod(flatSum) + (spec.critMin < 20 ? " · crit " + spec.critMin + "-20" : "") })
    ]);

    // --- ammo readout (fired weapons) + a compact recent-rolls strip ---
    var ammoLine = ammo ? el("div.mono", { style: { fontSize: "10px", color: "var(--text3)", textAlign: "center", padding: "6px 16px 0", letterSpacing: ".06em" } },
      ["AMMO ", el("span", { style: { color: ammo.cur === 0 ? "var(--danger)" : "var(--text2)" }, text: ammo.cur + " / " + ammo.cap }), document.createTextNode("  ·  −" + ammo.cost + "/shot")]) : null;
    var actv = store.active();
    var logList = (actv && Array.isArray(actv.log) ? actv.log : []).slice(0, 4);
    var recent = logList.length ? el("div", { style: { padding: "10px 16px 12px", borderTop: "1px solid var(--border)" } }, [
      el("div.mono", { style: { fontSize: "9px", letterSpacing: ".18em", color: "var(--text4)", marginBottom: "6px" }, text: "RECENT ROLLS" }),
      el("div", { style: { display: "flex", flexDirection: "column", gap: "3px" } }, logList.map(function (e) {
        return el("div.row.between", { style: { fontFamily: "var(--mono)", fontSize: "10.5px" } }, [
          el("span", { style: { color: "var(--text3)" }, text: e.w + (e.dmg ? " dmg" : (e.mode && e.mode !== "none" ? " · " + e.mode : "")) }),
          el("span", { style: { color: e.crit ? "var(--gold)" : e.fumble ? "var(--danger)" : "var(--text)" }, text: String(e.total) + (e.crit ? " ◆" : e.fumble ? " ✖" : "") })
        ]);
      }))
    ]) : null;

    // a glanceable ammo badge in the header, on top of the detailed AMMO
    // line further down (which keeps the "-1/shot" cost note): this one is
    // just the count, colored so low/empty ammo reads at a glance without
    // scrolling to the modifiers.
    var ammoBadge = ammo ? el("div.mono", {
      title: "Ammo: " + ammo.cur + " of " + ammo.cap + (ammo.unit ? " " + ammo.unit : "") + " · −" + ammo.cost + "/shot",
      style: { fontSize: "12px", fontWeight: 700, letterSpacing: ".03em", padding: "4px 10px", borderRadius: "999px", whiteSpace: "nowrap",
        border: "1px solid " + (ammo.cur === 0 ? "var(--danger)" : ammo.cur <= Math.ceil(ammo.cap * 0.25) ? "var(--warn)" : "var(--border2)"),
        color: ammo.cur === 0 ? "var(--danger)" : ammo.cur <= Math.ceil(ammo.cap * 0.25) ? "var(--warn)" : "var(--text2)" }
    }, ammo.cur + " / " + ammo.cap) : null;
    var header = el("div.row.between", { style: { alignItems: "center", padding: "13px 16px", borderBottom: "1px solid var(--border)", background: "linear-gradient(180deg, rgba(0,229,255,.04), transparent)" } }, [
      el("div", null, [
        el("div", { style: { fontFamily: "var(--disp)", fontWeight: 700, fontSize: "15.5px", letterSpacing: ".02em", color: "var(--text)" }, text: ctx.weaponName }),
        el("div.mono", { style: { fontSize: "10px", color: "var(--text3)", letterSpacing: ".08em", marginTop: "2px" }, text: ctx.subtype.toUpperCase() })
      ]),
      el("div.row", { style: { gap: "8px", alignItems: "center" } }, [
        ammoBadge,
        el("button", { title: "Close (Esc)", onclick: closeRollTray, style: { background: "transparent", border: "none", color: "var(--text4)", fontSize: "19px", cursor: "pointer", lineHeight: "1", padding: "2px 5px" } }, "✕")
      ])
    ]);

    return el("div", {
      style: { position: "fixed", inset: "0", zIndex: "4000", background: "rgba(4,7,11,.74)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" },
      onclick: function (e) { if (e.target === e.currentTarget) closeRollTray(); }
    }, [
      el("div", { style: { width: "min(430px, 96vw)", maxHeight: "94vh", overflowY: "auto", borderRadius: "12px",
        background: "linear-gradient(180deg, var(--bg2), var(--bg1))", border: "1px solid var(--border2)",
        boxShadow: "0 20px 60px rgba(0,0,0,.55), 0 0 40px rgba(0,229,255,.10)" } }, [header, hero, autoLine, ammoLine, breakdown, dmgHandoff, pureLuckBtn, odOffer, jamOffer, ctrls, foot, recent])
    ]);
  }

  /* ---------- Damage tray: the companion roller for weapon damage --------
     The tray rolls the tier the hit landed on (13 Dec 2026 books): Standard, a Strong Hit
     (+1d4), a Critical Hit (the maximum of each weapon die on top) or a Graze (the attack's
     attribute modifier and nothing else). The sheet never sees the target's Defense, so the player
     names the tier; a natural 20 handed off from the attack tray opens it on Strong, the least a
     natural 20 can be. Cheap Shot and the versatile two-handed
     die are toggles. Opened off a weapon's DMG box, or handed off from the
     attack tray carrying the crit. Square dice, to read differently from the
     hexagonal d20. */
  /* What a natural 20 does on an attack roll, in the PHB's own words (Critical Rolls). */
  var ATTACK_CRIT_NOTE = "A natural 20 always hits and moves the hit one tier up the Attack Margin Table: a Standard Hit becomes a Strong Hit, and a Strong Hit becomes a Critical Hit. Crit effects trigger only on a natural 20.";
  var _dmgTray = { open: false, ctx: null, tier: "standard", nat20: false, cheap: false, twoHand: false, roll: null, animating: false };
  var _dmgAnimId = 0;
  function openDmgTray(ctx) {
    _dmgAnimId++;
    // twoHand opens on the grip the row is already showing, rather than resetting to
    // one-handed every time: the grip is a stored fact about how you are holding the
    // weapon, not a per-roll question.
    _dmgTray = { open: true, ctx: ctx, tier: ctx.tier || (ctx.crit ? "strongHit" : "standard"), nat20: !!ctx.crit, cheap: false,
                 twoHand: !!(ctx.grip && ctx.grip.twoHanded), roll: null, animating: false };
    EN.app.render();
  }
  function closeDmgTray() { _dmgAnimId++; _dmgTray.open = false; _dmgTray.roll = null; _dmgTray.animating = false; EN.app.render(); }
  function dmgTrayReset() { _dmgTray.roll = null; EN.app.render(); }   // a toggle changed the dice
  /* The dice the tray rolls for the grip it is on (the stepped dice, when Oomph applies). A
     Critical Hit adds the maximum of these same dice (engine.rollDamage). */
  function dmgTrayDice(ctx, st) {
    var two = !!(st.twoHand && ctx.versatile);
    return { dice: two ? ctx.versatile : ctx.dice };
  }
  function dmgTraySpec() {
    var ctx = _dmgTray.ctx || {};
    var td = dmgTrayDice(ctx, _dmgTray);
    var bonus = [];
    if (_dmgTray.cheap && ctx.cheapEligible) bonus.push({ n: ctx.cheapDice, sides: 6, label: "Cheap Shot" });
    return { dice: td.dice, flat: ctx.flat || 0, tier: _dmgTray.tier || "standard", bonus: bonus, types: ctx.types || [] };
  }
  function dmgTrayCommit() {
    var res = eng.rollDamage(dmgTraySpec());
    _dmgTray.roll = res; _dmgTray.animating = true;
    var myAnim = ++_dmgAnimId;
    store.update(function (c) {
      c.log = Array.isArray(c.log) ? c.log : [];
      c.log.unshift({ w: _dmgTray.ctx.weaponName, dmg: true, total: res.total, crit: res.crit, tier: res.tier, t: Date.now() });
      if (c.log.length > 30) c.log.length = 30;
    }, { silent: true });
    EN.app.render();
    EN.ui.animatePoolRoll(document.querySelector('[data-roll="dmgtray"]'), function () {
      if (myAnim !== _dmgAnimId) return;
      _dmgTray.animating = false; EN.app.render();
    });
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && _dmgTray.open) closeDmgTray(); });
  // damage dice reuse the shared physical-die art (EN.ui.dieFaceSvg), so the d4
  // through d12 outlines here match the #GRID dice-pool set. The shape carries
  // the die size; Cheap Shot dice recolor to ember.
  function dmgDie(value, sides, opts) {
    opts = opts || {};
    var col = opts.cheap ? "var(--ember)" : "var(--accent)";
    var svg = EN.ui.dieFaceSvg(sides, {
      size: opts.cheap ? 34 : 44, edge: col, num: "var(--text)", value: value, animating: opts.animating
    });
    return el("span.tb-die" + (opts.animating ? ".rolling" : ""), {
      html: svg, dataset: opts.animating ? { die: "1", final: String(value), sides: String(sides) } : null,
      style: { display: "inline-flex", opacity: opts.dim ? 0.5 : 1 } });
  }
  function dmgFormula(ctx, st) {
    var td = dmgTrayDice(ctx, st);
    var md = /(\d+)d(\d+)/.exec(td.dice);
    var parts = [];
    if (md) parts.push(md[1] + "d" + md[2]);
    if (st.cheap && ctx.cheapEligible) parts.push(ctx.cheapDice + "d6");
    var s = parts.join(" + ") || "no dice";
    if (ctx.flat) s += " " + eng.fmtMod(ctx.flat);
    if (st.tier === "strongHit") s += "  + 1d4 (Strong Hit)";
    else if (st.tier === "critical") s += "  + max dice (Critical Hit)";
    else if (st.tier === "graze") s = "Graze: no dice" + (ctx.flat ? " " + eng.fmtMod(ctx.flat) : "");
    return s;
  }
  /* ---- Defensive Impulse tray -------------------------------------------
     Rolls an active defense and resolves it against the incoming damage, so the
     player never does the subtraction by hand. Defenses that reduce damage roll
     their dice plus any flat bonuses and net it against the hit; Dodge instead
     raises Defense, so it reports the new number rather than a reduction. Some
     defenses trigger only when the damage is fully absorbed (Resurge's rebound)
     or scale off the roll itself (Siphon's Vigor). Brace (round 3, 17 October 2026) rolls
     1d10 + Body Modifier like any other reduction.

     THE LIMIT. Two PHB passages apply together (the author's ruling, 16 October, round 2).
     The budget: "You can use one Active Defense per round, or two if you traded your Move
     Action for a second Impulse." The cap: "A Character may only use one defensive Impulse
     per attacking Enemy's turn, regardless of how many total Impulse actions they have
     generated. You can't spam defenses against a single, rapid-striking opponent."
     Intercept is an Impulse but not a defense: it spends the round's budget and does not
     count toward the cap. This tray enforces neither. It keeps no spent state, because the
     sheet cannot see whose turn it is or which Enemy is swinging. So it states both in the
     tray for every defense (DEF_LIMIT_NOTE) and leaves the count to the table, as it always
     has. */
  var DEF_LIMIT_NOTE = "One Active Defense per round, or two if you traded your Move Action for a second Impulse. Never more than one against the same attacking Enemy's turn.";
  /* `type` is the incoming damage type (25 October 2026, batches 79 and 80). Left blank, the tray
     stops at the Active Defense as it always has. Picked, it carries the hit on through step 3:
     armor DR only where the type takes it ("Armor DR stops only Standard Physical Damage; other
     types take it only where an entry says so"), then Resistance (engine.netDamage). `noTech`
     answers Tech's "Deals 0 damage to a Target with no powered tech on or in them", which the
     sheet cannot see. */
  var _defTray = { open: false, spec: null, incoming: "", roll: null, animating: false, type: "", noTech: false };
  var _defAnimId = 0;
  function openDefTray(spec) { _defAnimId++; _defTray = { open: true, spec: spec, incoming: "", roll: null, animating: false, type: "", noTech: false }; EN.app.render(); }
  function closeDefTray() { _defAnimId++; _defTray = { open: false, spec: null, incoming: "", roll: null, animating: false, type: "", noTech: false }; EN.app.render(); }
  // the tray's type menu: the book's types, plus Spatial Shearing, the one Force that ignores Resistance to Force
  function defTrayTypes() {
    var names = ((EN.combat && EN.combat.damageTypes) || []).map(function (t) { return t && t.name; }).filter(Boolean);
    var i = names.indexOf("Force");
    if (i !== -1) names.splice(i + 1, 0, "Force (Spatial Shearing)");
    return names;
  }
  /* Step 3 in words, for the outcome line: what DR the type takes, what Resistance does,
     and what is left to apply. Empty when no type is picked. */
  function defTrayStep3(s, left) {
    var type = _defTray.type;
    if (!type || typeof s.mitigate !== "function") return "";
    var r = s.mitigate(left, type, { noPoweredTech: type === "Tech" && _defTray.noTech });
    if (r.zeroBy) return " Then 0: " + r.zeroBy;
    var dr = r.dr ? "Armor DR " + r.dr + (r.drFrom === "Resonant Plating" ? " (Resonant Plating)" : "") + " leaves " + r.afterDR
      : "no Armor DR (" + type + " is not Standard Physical Damage)";
    var res = r.level === "Resistant" ? ", Resistance halves it"
      : r.level === "Vulnerable" ? ", Vulnerability doubles it"
      : r.level === "Immune" ? ", Immunity stops it" : "";
    if (r.resistIgnored) res += (res ? "; " : ", ") + "Spatial Shearing ignores Resistance to Force";
    var out = " Then " + dr + res + ": " + r.net + " damage to apply.";
    if (type === "Resonant" && s.attuned) out += " Attuned to the Flow: you make saves against it with Edge.";
    return out;
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && _defTray.open) closeDefTray(); });
  function defTrayCommit() {
    var s = _defTray.spec, parts = [], total = 0;
    (s.dice || []).forEach(function (dd) {
      for (var i = 0; i < dd.n; i++) {
        var r = 1 + Math.floor(Math.random() * dd.sides);
        parts.push({ label: dd.label || ("d" + dd.sides), value: r, sides: dd.sides }); total += r;
      }
    });
    (s.flat || []).forEach(function (f) { parts.push({ label: f.label, value: f.value, flat: true }); total += f.value; });
    /* a reduction is subtracted from the hit, so it never goes under 0: Brace's flat is the Body
       Modifier, which can be negative, and a low d10 on top of it would otherwise ADD damage */
    if (total < 0) total = 0;
    _defTray.roll = { parts: parts, total: total };
    EN.app.render();
  }
  function defTrayCommitAnimated() {
    _defTray.animating = true; defTrayCommit();
    var myId = ++_defAnimId;
    EN.ui.animatePoolRoll(document.querySelector('[data-roll="deftray"]'), function () {
      if (myId !== _defAnimId) return;
      _defTray.animating = false; EN.app.render();
    });
  }
  function defTrayModal() {
    if (!_defTray.open || !_defTray.spec) return null;
    var s = _defTray.spec, roll = _defTray.roll, anim = _defTray.animating;
    var isDefense = s.mode === "defense";
    // dice joined with " + ", each flat carrying its own sign ("1d10 -2", "1d4 +2 +2 +4"), never "+ -2"
    var dieText = ((s.dice || []).map(function (dd) { return dd.n + "d" + dd.sides; }).join(" + ") +
      (s.flat || []).filter(function (f) { return f.value; }).map(function (f) { return " " + eng.fmtMod(f.value); }).join("")).trim() || "no roll";

    // hero: the dice you tap, mirroring the attack tray
    var diceEls = [], prompt;
    if (isDefense) {
      diceEls = [el("div.mono", { style: { fontSize: "48px", fontWeight: 700, lineHeight: "1", color: "var(--accent)", textShadow: "0 0 20px currentColor" }, text: eng.fmtMod(s.bonus) })];
      prompt = el("div.mono", { style: { fontSize: "9px", letterSpacing: ".2em", color: "var(--text3)", marginTop: "8px" }, text: "DEFENSE BONUS · NO ROLL" });
    } else if (roll) {
      diceEls = roll.parts.filter(function (pp) { return !pp.flat; }).map(function (pp) {
        return dmgDie(pp.value, pp.sides, { animating: anim });
      });
      if (!diceEls.length) diceEls.push(el("span.mono", { style: { color: "var(--text3)", fontSize: "12px" }, text: "no dice" }));
      prompt = anim ? el("div.mono", { style: { fontSize: "11px", letterSpacing: ".22em", color: "var(--text3)", marginTop: "12px" }, text: "ROLLING..." })
        : el("div", { style: { marginTop: "10px" } }, [
            el("div.mono", { style: { fontSize: "48px", fontWeight: 700, lineHeight: "1", color: "var(--accent)", textShadow: "0 0 20px currentColor" }, text: String(roll.total) }),
            el("div.mono", { style: { fontSize: "9px", letterSpacing: ".2em", color: "var(--text3)", marginTop: "5px" }, text: "MITIGATED · TAP TO ROLL AGAIN" })
          ]);
    } else {
      (s.dice || []).forEach(function (dd) {
        for (var i = 0; i < dd.n; i++) diceEls.push(dmgDie("", dd.sides, { dim: true }));
      });
      if (!diceEls.length) diceEls.push(el("span.mono", { style: { color: "var(--text3)", fontSize: "12px" }, text: "no dice" }));
      prompt = el("div.mono", { style: { fontSize: "11px", letterSpacing: ".22em", color: "var(--accent)", marginTop: "12px", textTransform: "uppercase", opacity: ".9" }, text: "Tap to roll" });
    }
    var diceRow = el("div", { dataset: { roll: "deftray" }, style: { display: "flex", gap: "10px", alignItems: "center", justifyContent: "center", flexWrap: "wrap", minHeight: "54px" } }, diceEls);
    var hero = el("div", {
      title: isDefense ? "" : "Tap to roll", role: "button",
      style: { textAlign: "center", padding: "20px 16px 16px", cursor: (anim || isDefense) ? "default" : "pointer", userSelect: "none",
        position: "relative", overflow: "hidden",
        background: "radial-gradient(220px 140px at 50% 36%, rgba(0,229,255,.10), transparent 70%)" },
      onclick: function () { if (!anim && !isDefense) defTrayCommitAnimated(); }
    }, [diceRow, prompt]);

    // the parts caption, in the attack tray's voice
    var autoParts = [];
    (s.dice || []).concat((s.flat || []).filter(function (f) { return f.value; })).forEach(function (m, i) {
      if (i) autoParts.push(el("span", { style: { color: "var(--text4)", margin: "0 5px" }, text: "·" }));
      var notation = m.sides ? (m.n + "d" + m.sides) : eng.fmtMod(m.value);
      // a die whose only label is its own size ("d6") would read "d6 1d6"
      var named = m.label && m.label !== "d" + m.sides;
      if (named) autoParts.push(el("span", { style: { color: "var(--text2)" }, text: m.label + " " }));
      autoParts.push(document.createTextNode(notation));
    });
    var autoLine = el("div.mono", { style: { fontSize: "11px", color: "var(--text3)", textAlign: "center", padding: "12px 16px 0" } }, autoParts);

    /* Which implement you are parrying with. The rule is explicit that the choice is
       yours ("If you are dual-wielding, choose which weapon you parry with and roll its
       damage die"), so this offers every legal source rather than picking one for you. Ordered best
       first, so the default is already the strongest and most hits need no tap.
       Switching clears any roll on screen: it was rolled with the other die. */
    var sourceRow = null;
    if ((s.sources || []).length > 1) {
      sourceRow = el("div", { style: { padding: "12px 16px 0" } }, [
        el("div.mono", { style: { fontSize: "9px", letterSpacing: ".18em", color: "var(--text3)", textAlign: "center", marginBottom: "6px" }, text: "PARRY WITH" }),
        el("div.row.wrap", { style: { gap: "6px", justifyContent: "center" } }, s.sources.map(function (src) {
          var on = src.key === s.sourceKey;
          var face = src.sides ? src.n + "d" + src.sides : "+" + (src.flat || 0);
          return el("button.btn.sm" + (on ? ".primary" : ""), {
            style: { padding: "2px 9px", fontSize: "11px" },
            title: src.kind === "unarmed" ? "Bare hands are a legal parry" : src.label + (src.why ? "\n" + src.why : ""),
            onclick: function () {
              if (on) return;
              s.applySource(src.key);
              _defTray.roll = null; _defTray.animating = false;   // that total belonged to the other die
              EN.app.render();
            }
          }, src.label + " " + face);
        }))
      ]);
    }

    var breakdown = (roll && !anim) ? el("div.mono", { style: { fontSize: "10.5px", color: "var(--text3)", textAlign: "center", padding: "8px 16px 0" } },
      roll.parts.map(function (pp, i) {
        return el("span", null, [
          i ? el("span", { style: { color: "var(--text4)", margin: "0 5px" }, text: "·" } ) : null,
          document.createTextNode((pp.sides && pp.label === "d" + pp.sides ? "d" + pp.sides : pp.label) + " "),
          el("span", { style: { color: "var(--text)" }, text: pp.flat ? eng.fmtMod(pp.value) : String(pp.value) })
        ]);
      })) : null;

    function outcomeText() {
      var inc = parseInt(_defTray.incoming, 10);
      if (isDefense) return "Defense " + (s.baseDefense + s.bonus) + " against this hit (was " + s.baseDefense + "). If it now misses, the attack ends here.";
      if (anim) return "Resolving...";                     // don't spoil the total while the dice are still tumbling
      if (isNaN(inc) || inc < 0) return "Enter the incoming damage to resolve it.";
      if (!roll) return "Roll to resolve against " + inc + " damage.";
      var net = Math.max(0, inc - roll.total);
      var out = inc + " reduced by " + roll.total + " to " + net + " damage";
      if (net === 0 && s.onZero) out += ". " + s.onZero;
      // Siphon: "restore Vigor equal to the exact amount of damage negated by this roll", never more than the hit
      if (s.onRoll) out += ". " + s.onRoll(Math.min(roll.total, inc));
      // step 3, only once a type is picked (blank keeps the line exactly as it was)
      var step3 = defTrayStep3(s, net);
      if (step3) out += "." + step3;
      return out;
    }
    var inp = el("input.mono", { type: "number", min: "0", value: _defTray.incoming, placeholder: "0",
      style: { width: "76px", textAlign: "center", padding: "5px" },
      oninput: function () { _defTray.incoming = this.value; var o = document.getElementById("def-outcome"); if (o) o.textContent = outcomeText(); } });
    var ctrls = isDefense ? null : el("div.row.wrap", { style: { gap: "8px", alignItems: "center", justifyContent: "center", padding: "12px 16px 0" } }, [
      el("span.mono", { style: { fontSize: "10px", color: "var(--text3)", letterSpacing: ".12em" }, text: "INCOMING" }), inp,
      el("button.btn.sm", { onclick: defTrayCommitAnimated, style: { color: "var(--accent)", borderColor: "var(--accent)" } }, roll ? "REROLL" : "ROLL")
    ]);
    // the incoming damage type, so step 3 takes armor DR only where the type does
    var typeSel = isDefense ? null : el("select.def-type", {
      title: "The incoming damage type. Armor DR stops only Standard Physical Damage; other types take it only where an entry says so.",
      style: { padding: "4px", fontSize: "11px" },
      onchange: function () { _defTray.type = this.value; EN.app.render(); }
    }, [el("option", { value: "" }, "not set")].concat(defTrayTypes().map(function (n) {
      var o = el("option", { value: n }, n);
      if (n === _defTray.type) o.selected = true;
      return o;
    })));
    var typeRow = isDefense ? null : el("div.row.wrap", { style: { gap: "8px", alignItems: "center", justifyContent: "center", padding: "8px 16px 0" } }, [
      el("span.mono", { style: { fontSize: "10px", color: "var(--text3)", letterSpacing: ".12em" }, text: "TYPE" }), typeSel,
      _defTray.type === "Tech" ? el("label.def-notech", { style: { fontSize: "11px", color: "var(--text2)", display: "inline-flex", alignItems: "center", gap: "4px" } }, [
        el("input", { type: "checkbox", checked: !!_defTray.noTech, onchange: function () { _defTray.noTech = !!this.checked; EN.app.render(); } }),
        document.createTextNode("No powered tech on or in me")
      ]) : null
    ]);
    var outcome = el("div#def-outcome.mono", { style: { margin: "12px 16px 0", padding: "9px 11px", borderRadius: "6px",
      background: "rgba(0,229,255,.06)", border: "1px solid var(--border2)", fontSize: "12px", color: "var(--text)", lineHeight: 1.5, textAlign: "center" }, text: outcomeText() });

    var header = el("div.row.between", { style: { alignItems: "flex-start", gap: "10px", padding: "14px 16px 12px", borderBottom: "1px solid var(--border)" } }, [
      el("div", null, [
        el("div", { style: { fontFamily: "var(--disp)", fontWeight: 700, fontSize: "15.5px", letterSpacing: ".02em", color: "var(--text)" }, text: s.name }),
        el("div.mono", { style: { fontSize: "10px", color: "var(--text3)", letterSpacing: ".08em", marginTop: "2px" }, text: "DEFENSIVE IMPULSE" })
      ]),
      el("button", { title: "Close (Esc)", onclick: closeDefTray, style: { background: "transparent", border: "none", color: "var(--text4)", fontSize: "19px", cursor: "pointer", lineHeight: "1", padding: "2px 5px" } }, "✕")
    ]);
    var foot = el("div.row.between", { style: { alignItems: "center", padding: "12px 16px 14px", borderTop: "1px solid var(--border)", marginTop: "14px" } }, [
      el("span.mono", { style: { fontSize: "10.5px", color: "var(--text3)" }, text: isDefense ? "No roll" : dieText }),
      el("button.btn.sm", { onclick: closeDefTray }, "DONE")
    ]);
    var note = s.note ? el("p.help", { style: { margin: "10px 16px 0", textAlign: "center" }, text: s.note }) : null;
    // the Limit, on every defense (Dodge is a defensive Impulse too)
    var limitNote = el("p.help.def-limit", { style: { margin: "6px 16px 0", textAlign: "center", fontSize: "10.5px", color: "var(--text3)" }, text: DEF_LIMIT_NOTE });

    return el("div", {
      style: { position: "fixed", inset: "0", zIndex: "4000", background: "rgba(4,7,11,.74)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" },
      onclick: function (e) { if (e.target === e.currentTarget) closeDefTray(); }
    }, [
      el("div", { style: { width: "min(430px, 96vw)", maxHeight: "94vh", overflowY: "auto", borderRadius: "12px",
        background: "linear-gradient(180deg, var(--bg2), var(--bg1))", border: "1px solid var(--border2)",
        boxShadow: "0 20px 60px rgba(0,0,0,.55), 0 0 40px rgba(0,229,255,.10)" } }, [header, hero, autoLine, breakdown, sourceRow, ctrls, typeRow, outcome, note, limitNote, foot])
    ]);
  }

  /* A damage readout in a tray: each type word becomes the author's icon (EN.ui.damageText).
     Here the icon is the bare one, named on hover and to a screen reader but not a peek link:
     the trays mount inside #os at z-index 4001, the peek drawer opens at 3000 and makes #os
     inert, so a peek from inside a tray would open out of sight behind a tray that no longer
     takes a tap. The attack row the tray opened from carries the linked icon. */
  function trayDmg(node, text) { return EN.ui.damageText(node, text, { link: false }); }
  function dmgTrayModal() {
    if (!_dmgTray.open || !_dmgTray.ctx) return null;
    var ctx = _dmgTray.ctx, roll = _dmgTray.roll, anim = _dmgTray.animating;
    var typeStr = (ctx.types && ctx.types.length) ? ctx.types.join(" + ") : "";
    var activeDice = dmgTrayDice(ctx, _dmgTray).dice;
    var md = /(\d+)d(\d+)/.exec(activeDice), canRoll = !!md;

    var diceEls = [], prompt;
    if (roll) {
      roll.groups.forEach(function (g) {
        var isCheap = g.label.indexOf("Cheap") === 0;
        g.rolls.forEach(function (v) { diceEls.push(dmgDie(v, g.sides, { cheap: isCheap, animating: anim })); });
      });
      if (!diceEls.length) diceEls.push(el("span.mono", { style: { color: "var(--text3)", fontSize: "12px" }, text: "no damage dice" }));
      prompt = anim ? el("div.mono", { style: { fontSize: "11px", letterSpacing: ".22em", color: "var(--text3)", marginTop: "12px", textTransform: "uppercase" }, text: "rolling…" })
        : el("div", { style: { marginTop: "10px" } }, [
            el("div.mono", { style: { fontSize: "46px", fontWeight: 700, lineHeight: "1", color: roll.crit ? "var(--gold)" : "var(--ember)", textShadow: "0 0 20px currentColor" }, text: String(roll.total) }),
            trayDmg(el("div.mono.dmg-tray-result", { style: { fontSize: "9px", letterSpacing: ".18em", color: "var(--text3)", marginTop: "5px" } }), "DAMAGE" + (typeStr ? " · " + typeStr : "") + " · TAP TO ROLL AGAIN"),
            roll.crit ? el("div.mono", { style: { fontWeight: 700, letterSpacing: ".14em", fontSize: "12px", color: "var(--gold)", marginTop: "7px" }, text: "◆ CRITICAL HIT" })
              : roll.tier === "strongHit" ? el("div.mono", { style: { fontWeight: 700, letterSpacing: ".14em", fontSize: "12px", color: "var(--ember)", marginTop: "7px" }, text: "STRONG HIT" })
              : roll.tier === "graze" ? el("div.mono", { style: { fontWeight: 700, letterSpacing: ".14em", fontSize: "12px", color: "var(--text3)", marginTop: "7px" }, text: "GRAZE" }) : null
          ]);
    } else {
      if (md) {
        var wc = parseInt(md[1], 10);
        for (var i = 0; i < wc; i++) diceEls.push(dmgDie("", parseInt(md[2], 10), { dim: true }));
      }
      if (_dmgTray.cheap && ctx.cheapEligible) for (var j = 0; j < ctx.cheapDice; j++) diceEls.push(dmgDie("", 6, { cheap: true, dim: true }));
      if (!diceEls.length) diceEls.push(el("span.mono", { style: { color: "var(--text3)", fontSize: "12px" }, text: "no damage" }));
      prompt = el("div.mono", { style: { fontSize: "11px", letterSpacing: ".22em", color: canRoll ? "var(--ember)" : "var(--text3)", marginTop: "12px", textTransform: "uppercase" }, text: canRoll ? "Tap to roll damage" : "No damage" });
    }
    var hero = el("div", { title: "Tap to roll damage", role: "button",
      style: { textAlign: "center", padding: "22px 16px 16px", cursor: (anim || !canRoll) ? "default" : "pointer", userSelect: "none",
        background: "radial-gradient(230px 145px at 50% 38%, rgba(255,107,53,.11), transparent 70%)" },
      onclick: function () { if (!anim && canRoll) dmgTrayCommit(); } },
      [ el("div", { dataset: { roll: "dmgtray" }, style: { display: "flex", gap: "10px", alignItems: "center", justifyContent: "center", flexWrap: "wrap", minHeight: "54px" } }, diceEls), prompt ]);

    var autoParts = [];
    if (ctx.flat) { autoParts.push(el("span", { style: { color: "var(--text2)" }, text: ctx.flatLabel })); autoParts.push(document.createTextNode(" " + eng.fmtMod(ctx.flat) + " on hit")); }
    if (typeStr) { if (autoParts.length) autoParts.push(el("span", { style: { color: "var(--text4)", margin: "0 5px" }, text: "·" })); autoParts.push(trayDmg(el("span.dmg-tray-type"), typeStr)); }
    var autoLine = autoParts.length ? el("div.mono", { style: { fontSize: "11px", color: "var(--text3)", textAlign: "center", padding: "12px 16px 0" } }, autoParts) : null;

    var breakdown = null;
    if (roll && !anim && roll.groups.length) {
      var bParts = [];
      roll.groups.forEach(function (g, i) { if (i) bParts.push(el("span", { style: { color: "var(--text4)", margin: "0 5px" }, text: "·" })); bParts.push(document.createTextNode(g.label + " ")); bParts.push(el("span", { style: { color: "var(--text)" }, text: String(g.subtotal) })); });
      if (roll.flat) { bParts.push(el("span", { style: { color: "var(--text4)", margin: "0 5px" }, text: "·" })); bParts.push(document.createTextNode(ctx.flatLabel + " ")); bParts.push(el("span", { style: { color: "var(--text)" }, text: eng.fmtMod(roll.flat) })); }
      breakdown = el("div.mono", { style: { fontSize: "10.5px", color: "var(--text3)", textAlign: "center", padding: "8px 16px 0" } }, bParts);
    }

    function tog(on, label, col, fn) {
      return el("span", { onclick: fn, style: { display: "inline-flex", alignItems: "center", gap: "6px", padding: "7px 11px", cursor: "pointer", fontFamily: "var(--mono)", fontSize: "11.5px", borderRadius: "8px",
        border: "1px solid " + col, color: on ? "var(--bg1)" : col, background: on ? col : "transparent", fontWeight: on ? 700 : 400 } }, label);
    }
    // the hit's tier, read off the Attack Margin Table: +5 Strong, +10 Critical, -1 to -2 Graze
    function tierBtn(key, label, title) {
      var on = _dmgTray.tier === key;
      return el("button", { dataset: { dmgTier: key }, title: title, onclick: function () { _dmgTray.tier = key; dmgTrayReset(); },
        style: { flex: "1", padding: "8px 4px", border: "none", borderRight: "1px solid var(--border)", cursor: "pointer", fontFamily: "var(--mono)", fontSize: "10.5px",
          background: on ? "var(--ember)" : "transparent", color: on ? "var(--bg1)" : "var(--text3)", fontWeight: on ? 700 : 400 } }, label);
    }
    var tierRow = el("div", { style: { padding: "12px 16px 0" } }, [
      el("div.mono", { style: { fontSize: "9px", letterSpacing: ".18em", color: "var(--text4)", marginBottom: "6px" }, text: "HOW WELL IT HIT" }),
      el("div", { dataset: { dmgTiers: "1" }, style: { display: "flex", border: "1px solid var(--border)", borderRadius: "8px", overflow: "hidden" } }, [
        tierBtn("standard", "Standard", "0 to +4 over Defense: normal damage"),
        tierBtn("strongHit", "Strong +1d4", "+5 to +9 over Defense: normal damage +1d4"),
        tierBtn("critical", "Critical +max", "+10 or more over Defense: roll damage as normal, then add the maximum value of each weapon damage die"),
        tierBtn("graze", "Graze", "Missed by 1 or 2 with a weapon: damage equal to the attribute modifier the attack used (minimum 0)")
      ]),
      _dmgTray.nat20 ? el("div.mono", { dataset: { dmgNat20: "1" }, style: { fontSize: "9.5px", color: "var(--gold)", marginTop: "6px", lineHeight: 1.5 },
        text: "Natural 20: the hit moves one tier up. If it would have been a Standard Hit it is Strong; if it would have been Strong, pick Critical. A Critical Hit that rolled a 20 also lands a strong weapon effect." }) : null
    ]);
    var togs = [];
    if (ctx.cheapEligible) togs.push(tog(_dmgTray.cheap, "Cheap Shot +" + ctx.cheapDice + "d6", "var(--ember)", function () { _dmgTray.cheap = !_dmgTray.cheap; dmgTrayReset(); }));
    // offered only when the grip is a real choice; a weapon forced two-handed shows
    // what is holding it that way instead of a switch that cannot move
    if (ctx.versatile && ctx.grip && ctx.grip.canToggle) {
      togs.push(tog(_dmgTray.twoHand, "Two-handed (" + ctx.versatile + ")", "var(--accent)", function () { _dmgTray.twoHand = !_dmgTray.twoHand; dmgTrayReset(); }));
    } else if (ctx.versatile && ctx.grip && ctx.grip.forcedBy) {
      togs.push(el("span.chip", { title: ctx.grip.why, style: { color: "var(--warn)", borderColor: "var(--warn)" } },
        "TWO-HANDED ONLY · " + ctx.versatile));
    }
    // a weapon with no Cheap Shot and no Versatile grip has no toggles: draw no empty row
    var togRow = togs.length ? el("div", { style: { padding: "14px 16px", borderTop: "1px solid var(--border)", display: "flex", gap: "8px", flexWrap: "wrap" } }, togs) : null;

    var foot = el("div.row.between", { style: { padding: "11px 16px", borderTop: "1px solid var(--border)", alignItems: "baseline" } }, [
      el("span.mono", { style: { fontSize: "11px", color: "var(--text2)" }, text: dmgFormula(ctx, _dmgTray) }),
      typeStr ? trayDmg(el("span.mono.dmg-tray-foot", { style: { fontSize: "11px", color: "var(--ember)" } }), typeStr)
        : el("span.mono", { style: { fontSize: "11px", color: "var(--text3)" }, text: "no type" })
    ]);

    var actv = store.active();
    var logList = (actv && Array.isArray(actv.log) ? actv.log : []).slice(0, 4);
    var recent = logList.length ? el("div", { style: { padding: "10px 16px 12px", borderTop: "1px solid var(--border)" } }, [
      el("div.mono", { style: { fontSize: "9px", letterSpacing: ".18em", color: "var(--text4)", marginBottom: "6px" }, text: "RECENT ROLLS" }),
      el("div", { style: { display: "flex", flexDirection: "column", gap: "3px" } }, logList.map(function (e) {
        return el("div.row.between", { style: { fontFamily: "var(--mono)", fontSize: "10.5px" } }, [
          el("span", { style: { color: "var(--text3)" }, text: e.w + (e.dmg ? " dmg" : (e.mode && e.mode !== "none" ? " · " + e.mode : "")) }),
          el("span", { style: { color: e.crit ? "var(--gold)" : e.fumble ? "var(--danger)" : "var(--text)" }, text: String(e.total) + (e.crit ? " ◆" : e.fumble ? " ✖" : "") })
        ]);
      }))
    ]) : null;

    var header = el("div.row.between", { style: { alignItems: "center", padding: "13px 16px", borderBottom: "1px solid var(--border)", background: "linear-gradient(180deg, rgba(255,107,53,.05), transparent)" } }, [
      el("div", null, [
        el("div", { style: { fontFamily: "var(--disp)", fontWeight: 700, fontSize: "15.5px", letterSpacing: ".02em", color: "var(--text)" }, text: ctx.weaponName }),
        // upper-cased around the type, never through it: the type names are matched as printed
        trayDmg(el("div.mono.dmg-tray-head", { style: { fontSize: "10px", color: "var(--text3)", letterSpacing: ".08em", marginTop: "2px" } }),
          ("DAMAGE · " + activeDice).toUpperCase() + (typeStr ? " " + typeStr : ""))
      ]),
      el("button", { title: "Close (Esc)", onclick: closeDmgTray, style: { background: "transparent", border: "none", color: "var(--text4)", fontSize: "19px", cursor: "pointer", lineHeight: "1", padding: "2px 5px" } }, "✕")
    ]);

    return el("div", {
      style: { position: "fixed", inset: "0", zIndex: "4001", background: "rgba(4,7,11,.74)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" },
      onclick: function (e) { if (e.target === e.currentTarget) closeDmgTray(); }
    }, [
      el("div", { style: { width: "min(430px, 96vw)", maxHeight: "94vh", overflowY: "auto", borderRadius: "12px",
        background: "linear-gradient(180deg, var(--bg2), var(--bg1))", border: "1px solid #3a2b22",
        boxShadow: "0 20px 60px rgba(0,0,0,.55), 0 0 40px rgba(255,107,53,.12)" } }, [header, hero, autoLine, breakdown, tierRow, togRow, foot, recent])
    ]);
  }

  /* ---------- pointer-drag helpers for Freelancer panel reorder ---------- */
  function _onDragMove(e) {
    if (!_drag) return;
    _drag.ghost.style.left = (e.clientX - _drag.offX) + "px";
    _drag.ghost.style.top = (e.clientY - _drag.offY) + "px";
    var cx = e.clientX, cy = e.clientY, targetIdx = _drag.currentIdx;
    _drag.wrapEls.forEach(function (w, i) {
      if (w === _drag.ph) return;
      var r = w.getBoundingClientRect();
      if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) targetIdx = i;
    });
    if (targetIdx === _drag.currentIdx) return;
    _drag.wrapEls.forEach(function (w) { w.style.transition = "none"; w.style.transform = ""; });
    _drag.container.getBoundingClientRect();
    var snapshots = new Map();
    _drag.wrapEls.forEach(function (w) { snapshots.set(w, w.getBoundingClientRect()); });
    var fromIdx = _drag.currentIdx;
    _drag.wrapEls.splice(fromIdx, 1);
    _drag.wrapEls.splice(targetIdx, 0, _drag.ph);
    _drag.container.insertBefore(_drag.ph, _drag.wrapEls[targetIdx + 1] || null);
    _drag.currentIdx = targetIdx;
    _drag.wrapEls.forEach(function (w) {
      var before = snapshots.get(w), after = w.getBoundingClientRect();
      var dx = before.left - after.left, dy = before.top - after.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      w.style.transition = "none";
      w.style.transform = "translate(" + dx + "px," + dy + "px)";
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          w.style.transition = "transform 0.18s cubic-bezier(0.25,0.46,0.45,0.94)";
          w.style.transform = "";
        });
      });
    });
  }
  function _onDragUp() { _finishDrag(true); }
  function _onDragCancel() { _finishDrag(false); }
  function _finishDrag(commit) {
    if (!_drag) return;
    document.removeEventListener("pointermove", _onDragMove);
    document.removeEventListener("pointerup", _onDragUp);
    document.removeEventListener("pointercancel", _onDragCancel);
    document.body.removeChild(_drag.ghost);
    _drag.handle.style.cursor = "grab";
    _drag.wrapEls.forEach(function (w) { w.style.transition = ""; w.style.transform = ""; });
    var phIdx = _drag.wrapEls.indexOf(_drag.ph);
    _drag.container.insertBefore(_drag.sourceWrap, _drag.ph);
    _drag.sourceWrap.style.display = "";
    _drag.container.removeChild(_drag.ph);
    _drag.wrapEls[phIdx] = _drag.sourceWrap;
    if (commit) {
      var newLayout = _drag.wrapEls.map(function (w) { return { key: w._slot.key, w: w._slot.w }; });
      saveLayout(newLayout);
    }
    _drag = null;
    EN.app.render();
  }

  /* ---------- current-state helpers (wound-adjusted vitality) ---------- */
  function state(ch, d) {
    var woundsMax = d.woundsMax;
    var wounds = (ch.wounds && ch.wounds.current != null) ? ch.wounds.current : woundsMax;
    wounds = eng.clamp(wounds, 0, woundsMax);
    var woundsLost = woundsMax - wounds;
    // Wound damage reduces both current and maximum Vitality
    var vitMax = Math.max(0, (d.vitalityMax || 0) - woundsLost);
    var vit = (ch.vitality && ch.vitality.current != null) ? ch.vitality.current : vitMax;
    vit = eng.clamp(vit, 0, vitMax);
    var vigor = (ch.vitality && ch.vitality.temp) || 0;
    var rdMax = d.resilienceMax, rdSpent = (ch.resilience && ch.resilience.spent) || 0;
    return {
      vit: vit, vitMax: vitMax, vigor: vigor,
      wounds: wounds, woundsMax: woundsMax,
      bloodied: vit <= 0 && wounds > 0,
      critical: wounds <= d.critThreshold,
      dying: wounds <= 0 && !ch.stable,
      stable: wounds <= 0 && !!ch.stable,
      rd: Math.max(0, rdMax - rdSpent), rdMax: rdMax
    };
  }

  /* ---------- damage / heal application (per the damage pipeline) ---------- */
  /* Two of the book's damage consequences the sheet now applies or raises itself (rulings of
     2026-10-12; they used to be banner text for the player to apply by hand):
       0 VITALITY  "When Vitality reaches 0, you immediately gain 1 level of Fatigue and the
                   Bloodied condition." Bloodied is derived from the pools (state() above); the
                   Fatigue level is added here, on the TRANSITION from above 0 to 0 only, so a
                   hit taken while already at 0 adds nothing. It is an ordinary Fatigue level,
                   so the Fatigue controls under Status Changes undo it, and a toast says so.
       WOUND HIT   "When taking Wound damage, make a Body Save (DC 10 or half the Wound damage
                   taken, whichever is higher)." Not rolled for you: it queues the save prompt
                   (queueWoundSave below). "Taken" is the Wounds actually lost, so a hit on an
                   empty Wound pool raises no save. */
  function zeroVitalityFatigue(c, before, after) {
    if (!(before > 0) || after !== 0) return null;
    var had = (c.conditions || []).indexOf("Fatigue") !== -1 ? ((c.conditionLevels || {})["Fatigue"] || 1) : 0;
    return { gained: gainFatigue(c, 1), level: had };
  }
  function zeroVitalityToast(z) {
    if (!z) return "";
    return z.gained ? "Vitality 0: +1 Fatigue (now level " + (z.level + 1) + ") and Bloodied. Undo it with the Fatigue control under Status Changes."
                    : "Vitality 0: Bloodied. Fatigue is already at 6, so it cannot go higher.";
  }
  function applyDamage(ch, d, amount) {
    if (!amount || amount <= 0) return;
    var z = null, woundsLost = 0;
    store.update(function (c) {
      var s = state(c, d);
      c.lastDamage = amount;   // record the hit so the #GRID Stability DC auto-pulls it
      var left = amount;
      // "Taking damage while Stable returns you to Dying." Any damage does it, not
      // only a hit that reaches the Wound track.
      if (amount > 0 && c.stable) c.stable = false;
      // Vigor absorbs first
      var vig = Math.min(s.vigor, left);
      c.vitality.temp = s.vigor - vig; left -= vig;
      // then Vitality
      var hit = Math.min(s.vit, left);
      var newVit = s.vit - hit; left -= hit;
      c.vitality.current = newVit;
      z = zeroVitalityFatigue(c, s.vit, newVit);
      // overflow becomes Wound damage (also lowers max vitality via woundsLost)
      if (left > 0) {
        var newWounds = Math.max(0, s.wounds - left);
        c.wounds.current = newWounds;
        woundsLost = s.wounds - newWounds;
      } else {
        c.wounds.current = s.wounds;
      }
      // dying: any damage counts as one failed Death Save
      if (s.dying) { c.deathSaves.f = Math.min(3, (c.deathSaves.f || 0) + 1); }
    });
    if (woundsLost > 0) { queueWoundSave(store.active(), woundsLost); EN.app.render(); }
    if (z) toast(zeroVitalityToast(z) + (woundsLost > 0 ? " Wound damage " + woundsLost + ": Body Save prompt on the sheet." : ""));
  }
  function applyHeal(ch, d, amount) {
    if (!amount || amount <= 0) return;
    store.update(function (c) {
      var s = state(c, d);
      c.vitality.current = Math.min(s.vitMax, s.vit + amount);
    });
  }
  /* A negative amount is the WOUND button: direct Wound damage, which raises the same Body Save
     prompt. "Taking Wound damage reduces both current and maximum Vitality by the same amount",
     so the Wounds lost come off current Vitality too (floor 0), and reaching 0 that way adds the
     0 Vitality Fatigue level like any other hit. Healing Wounds raises the maximum back and
     leaves current where it is (clamped to the maximum). */
  function healWounds(ch, d, amount) {
    if (!amount) return;
    var z = null, woundsLost = 0;
    store.update(function (c) {
      var s = state(c, d);
      var nw = eng.clamp(s.wounds + amount, 0, s.woundsMax);
      c.wounds.current = nw;
      if (nw > 0 && s.wounds <= 0) { c.stable = false; c.deathSaves = { s: 0, f: 0 }; }  // restoring a Wound ends Dying/Stable
      var vitMax = Math.max(0, (d.vitalityMax || 0) - (s.woundsMax - nw));
      if (nw < s.wounds) {
        woundsLost = s.wounds - nw;
        c.vitality.current = Math.max(0, Math.min(vitMax, s.vit - woundsLost));
        z = zeroVitalityFatigue(c, s.vit, c.vitality.current);
      } else {
        // wound healing raises max vitality back; clamp current
        c.vitality.current = Math.min(s.vit, vitMax);
      }
    });
    if (woundsLost > 0) { queueWoundSave(store.active(), woundsLost); EN.app.render(); }
    if (z) toast(zeroVitalityToast(z) + " Wound damage " + woundsLost + ": Body Save prompt on the sheet.");
  }

  /* ---------- the Wound damage Body Save prompt (ruling of 2026-10-12) ----------
     "When taking Wound damage, make a Body Save (DC 10 or half the Wound damage taken,
     whichever is higher). Failure: Gain 1 Fatigue and suffer a Critical Wound (roll on the
     Critical Wound Table)." Each Wound hit queues one prompt on the sheet with its DC and a ROLL
     that is the SAVES column's own Body Save (rollSave). A failure adds the Fatigue level and
     points at the Critical Wound Table, which the player rolls (the app has no roller for it);
     a pass does nothing. Dismissible and never blocking. Transient view state, like the
     popovers: it is kept against the record object it was raised for, never written to it. */
  var _woundSaves = [];   // [{ id, rec, dmg, dc, result: null | "pass" | "fail", total, fatigued }]
  var _woundSaveSeq = 0;
  function queueWoundSave(rec, dmg) {
    if (!rec || !(dmg > 0)) return;
    _woundSaves.push({ id: ++_woundSaveSeq, rec: rec, dmg: dmg, dc: Math.max(10, Math.floor(dmg / 2)),
                       result: null, total: null, fatigued: false });
  }
  function woundSavesFor(rec) { return _woundSaves.filter(function (w) { return w.rec === rec; }); }
  function dismissWoundSave(id) {
    _woundSaves = _woundSaves.filter(function (w) { return w.id !== id; });
    EN.app.render();
  }
  /* Settle one prompt against a roll total (total null: an automatic failure, from a condition
     that fails Body saves outright). Every roll the tray makes for the prompt lands here, Pure
     Luck's rescue included, so the LAST result stands: a reroll that turns a failure into a
     pass takes back the Fatigue level this prompt added, and the reverse adds it. */
  function settleWoundSave(id, total) {
    var w = _woundSaves.filter(function (x) { return x.id === id; })[0];
    if (!w || store.active() !== w.rec) return;
    var pass = total != null && total >= w.dc;
    w.result = pass ? "pass" : "fail"; w.total = total;
    if (!pass && !w.fatigued) {
      store.update(function (c) { w.fatigued = gainFatigue(c, 1) > 0; }, { silent: true });
    } else if (pass && w.fatigued) {
      store.update(function (c) {
        var lv = (c.conditionLevels || {})["Fatigue"] || 0;
        if ((c.conditions || []).indexOf("Fatigue") === -1 || lv <= 0) return;
        if (lv <= 1) { c.conditions = c.conditions.filter(function (n) { return n !== "Fatigue"; }); delete c.conditionLevels["Fatigue"]; }
        else c.conditionLevels["Fatigue"] = lv - 1;
        if (c.hazards) c.hazards.thinAirFatigue = Math.min(c.hazards.thinAirFatigue | 0, lv - 1);
      }, { silent: true });
      w.fatigued = false;
    }
  }

  /* ---------- rests ---------- */
  function hasCyber(c, key) {
    return ((c && c.cyberware) || []).some(function (cw) { return cw && typeof cw === "object" && cw.key === key; });
  }
  /* Breakflow: "You can't channel, recover FP, or sustain effects until Breakflow ends", and
     "A Short or Long Rest alone can't end it." So no rest refills FP while it holds (ruling of
     2026-10-12 for the Short and Long Rest; the Downtime rest has worked this way since the
     2026-09-29 rulings). The flag and the condition both count, as they do for Downtime. */
  function inBreakflow(c) {
    return !!(c.flow && c.flow.breakflow) || (c.conditions || []).indexOf("Breakflow") !== -1;
  }
  /* "If you begin a Short Rest with 0 dice, regain 1 Resilience Die, which may be spent during
     that rest." BEGIN is the moment the SHORT REST popover opens: its button records the dice
     left then (beginShortRest), and TAKE SHORT REST reads that record, not the dice left when
     it is pressed. Spending the last die with ROLL & HEAL inside the open popover therefore no
     longer earns the free one. Taking the rest starts the next one from the dice left after it,
     so pressing TAKE SHORT REST twice cannot mint a second free die. Transient view state, kept
     against the record object; with no record (a rest started some other way) the dice left
     now are the dice at the start.
     A rest that was opened and NOT taken is still the same rest when the popover reopens
     (openShortRest), so closing it with an outside click and reopening cannot turn a spent last
     die into a fresh start at 0. It counts as a new rest only once the last one was taken, or
     once the dice went up (a Long Rest or Downtime regained them; both also clear it). The
     record is mirrored in sessionStorage by record id, so a reload mid-rest keeps it too; that
     is per tab and never written to the saved record. */
  var _shortBegin = null;   // { rec, rd, taken }
  function shortKey(rec) { var id = rec && rec.meta && rec.meta.id; return id ? "en.shortRestBegin." + id : null; }
  function beginShortRest(rec, rd, taken) {
    _shortBegin = { rec: rec, rd: rd, taken: !!taken };
    try { var k = shortKey(rec); if (k) window.sessionStorage.setItem(k, JSON.stringify({ rd: rd, taken: !!taken })); } catch (x) {}
  }
  function clearShortRest(rec) {
    if (_shortBegin && _shortBegin.rec === rec) _shortBegin = null;
    try { var k = shortKey(rec); if (k) window.sessionStorage.removeItem(k); } catch (x) {}
  }
  function openShortRest(rec, rd) {
    var cur = (_shortBegin && _shortBegin.rec === rec) ? _shortBegin : null;
    if (!cur) {
      try {
        var k = shortKey(rec), v = k ? JSON.parse(window.sessionStorage.getItem(k) || "null") : null;
        if (v && typeof v.rd === "number") cur = { rec: rec, rd: v.rd, taken: !!v.taken };
      } catch (x) {}
    }
    if (cur && !cur.taken && rd <= cur.rd) { _shortBegin = cur; return; }   // the same, untaken rest resumes
    beginShortRest(rec, rd, false);
  }
  function shortRest(ch, d) {
    var fpBlocked = false, freeDie = false;
    store.update(function (c) {
      var s = state(c, d);
      var began = (_shortBegin && _shortBegin.rec === c) ? _shortBegin.rd : s.rd;
      // Static Threshold 5 ("Dead Battery") removes the free die you would otherwise
      // get for starting a Short Rest with none left.
      var deadBattery = !!(d.chromeTax && d.chromeTax.deadBattery);
      if (began <= 0 && s.rd <= 0 && !deadBattery) { c.resilience.spent = Math.max(0, d.resilienceMax - 1); freeDie = true; }
      // refresh class resource pool
      if (d.resource) c.resources.current[d.resource.name] = d.resource.max;
      if (c.resources) delete c.resources.maxOdWound;                     // Maximum Overdrive's once-per-round Wound trigger
      // Shaper: regain FP equal to Flow modifier (min 1), plus 1 from a Resonance Crown; none in Breakflow
      if (d.flow && inBreakflow(c)) fpBlocked = true;
      else if (d.flow) {
        var cur = (c.flow.current != null) ? c.flow.current : d.flow.max;
        var crownFp = hasCyber(c, "resonanceCrown") ? 1 : 0;
        c.flow.current = Math.min(d.flow.max, cur + Math.max(1, d.flow.attack) + crownFp);
      }
      // limited-use features keyed to Short Rest / Encounter / Scene refresh now
      if (c.featureUses) Object.keys(c.featureUses).forEach(function (k) {
        if ((c.featureUses[k] || {}).r !== "Long Rest") delete c.featureUses[k];
      });
      beginShortRest(c, state(c, d).rd, true);
    });
    toast("Short Rest taken; resource refreshed." + (freeDie ? " You began it with no Resilience Dice: 1 regained." : "")
      + (fpBlocked ? " No FP: you can't recover FP until Breakflow ends." : "") + " Spend Resilience Dice to heal.");
  }
  /* ---- the story calendar -------------------------------------------------
     Everything in the app that counts down "one day per Long Rest" advances
     here, so a Long Rest and a stretch of downtime move the same clocks. Each
     system is ticked one day at a time rather than by arithmetic, because their
     per-day rules are not linear: a lease that comes due stops counting until it
     is paid, and a Persona stops at 0 rather than going negative.

     Register any future day-based timer in this one list. */
  function tickDays(c, n) {
    var out = { days: n, leaseDue: [], personaExpired: 0, householdDue: false, hypercareDue: false };
    for (var i = 0; i < n; i++) {
      if (EN.inventoryView && EN.inventoryView.leaseTick) {
        EN.inventoryView.leaseTick(c).forEach(function (nm) {
          if (out.leaseDue.indexOf(nm) === -1) out.leaseDue.push(nm);
        });
      }
      if (EN.inventoryView && EN.inventoryView.householdTick && EN.inventoryView.householdTick(c)) out.householdDue = true;
      if (EN.inventoryView && EN.inventoryView.hypercareTick && EN.inventoryView.hypercareTick(c)) out.hypercareDue = true;
      if (EN.faceView && EN.faceView.personaTick) out.personaExpired += EN.faceView.personaTick(c);
    }
    return out;
  }
  // what the day-advance did, as one sentence, shared by the rest and downtime paths
  function dayReport(t) {
    var bits = [];
    if (t.leaseDue.length) bits.push("LEASE PAYMENT DUE: " + t.leaseDue.join(", ") + " (grants nothing until paid, Stash > Gear)");
    if (t.personaExpired) bits.push(t.personaExpired + " saved Persona" + (t.personaExpired > 1 ? "s have" : " has")
      + " gone obsolete (Social tab); taking one again needs a fresh scan or fresh observation");
    return bits.join(". ");
  }
  /* Downtime that advances the story calendar without a Long Rest. Recovery is
     deliberately NOT applied: this moves clocks only, so a GM can skip weeks
     without handing out a rest the fiction did not include. */
  function advanceDowntime(ch, days) {
    days = Math.max(1, Math.min(365, Math.floor(days) || 1));
    var t = null;
    store.update(function (c) { t = tickDays(c, days); });
    var label = days + (days === 1 ? " day" : " days") + " of downtime passes";
    var rep = dayReport(t);
    toast(rep ? label + ". " + rep + "." : label + ". Nothing came due.");
  }
  /* DOWNTIME REST (1 WEEK): the book's Downtime Healing, "One uninterrupted week restores all
     Wounds, removes all Strain, and clears lingering Fatigue", and it includes everything a Long
     Rest gives (rulings of 2026-09-29): full Vitality, all Resilience Dice, the class resource, every
     limited-use feature, the sleep clock and FP. Its own action inside the DOWNTIME popover: the
     calendar controls there still advance the calendar and restore nothing (RULES-SYNC-CHANGELOG
     A19, still true), and this one restores and does not touch the calendar. It clears Vigor too
     (ruling of 2026-10-12): a Long Rest zeroes it, and this gives everything a Long Rest gives.
     Two things a week does NOT fix. Breakflow ends only through Breakflow Restoration, so the flag
     stays and FP is not refilled while the character is in it, and Strain stays too: "Downtime
     clears all Strain (unless you're in Breakflow)" (2026-10-24 rulings, section 9 item 2; the
     book's batch 73 sentence). And a status stays if its own text says it persists or needs a specific removal:
     Critical Wound, Cursed, Hardwired, Mutating (its manifestations come off its stacks, so they
     stay with it) and Bricked. Immunity, Resistance and Vulnerability are traits, not statuses, and
     are left alone. Every other condition is temporary and comes off, Hidden and Suppressed included. */
  var DOWNTIME_KEEPS = { "Critical Wound": 1, "Cursed": 1, "Hardwired": 1, "Mutating": 1, "Bricked": 1,
                         "Breakflow": 1, "Immunity": 1, "Resistance": 1, "Vulnerability": 1 };
  function isTemporaryCondition(name) { return !DOWNTIME_KEEPS[name]; }
  function downtimeRest(ch, d) {
    var cleared = [], kept = [], hadFatigue = false, hadVigor = false, breakflowOn = false, strainKept = 0;
    store.update(function (c) {
      eng.mergeStrain(c);                                                   // the one Strain value (item 8)
      // the old maximums an uninstall left behind come back now, so this rest fills to the restored ones
      if (c.chromeHold) { delete c.chromeHold; d = eng.derive(c); }
      var s = state(c, d);
      c.wounds.current = s.woundsMax;                                       // all Wounds
      if (s.woundsMax > 0) { c.stable = false; c.deathSaves = { s: 0, f: 0 }; }
      c.vitality.current = d.vitalityMax || 0;                              // full Vitality
      hadVigor = (c.vitality.temp || 0) > 0;
      c.vitality.temp = 0;                                                  // Vigor, as a Long Rest clears it
      c.resilience.spent = 0; clearShortRest(c);                            // all Resilience Dice; the next Short Rest starts fresh
      c.featureUses = {};                                                   // every limited-use feature refreshes
      if (d.resource) c.resources.current[d.resource.name] = d.resource.max;
      if (c.resources) delete c.resources.maxOdWound;                     // Maximum Overdrive's once-per-round Wound trigger
      c.conditions = c.conditions || [];
      c.conditionLevels = c.conditionLevels || {};
      // "Breakflow ends only through Breakflow Restoration": the flag and the condition both count
      breakflowOn = inBreakflow(c);
      if (d.flow && !breakflowOn) c.flow.current = d.flow.max;              // full Reservoir, unless the current is severed
      // all Strain (the stage and the Overdraw points toward the next one), unless you're in Breakflow,
      // where only Breakflow Restoration or Rough Restoration lowers it. The Breakflow flag is left alone.
      if (breakflowOn) strainKept = c.flow.strain || 0;
      else { c.flow.strain = 0; c.flow.strainPoints = 0; }
      hadFatigue = c.conditions.indexOf("Fatigue") !== -1;
      c.conditions = c.conditions.filter(function (n) {
        if (!isTemporaryCondition(n)) { kept.push(n); return true; }
        if (n !== "Fatigue") cleared.push(n);
        delete c.conditionLevels[n];
        return false;
      });
      // Fatigue is gone whatever its level, so the thin-air attribution has nothing left to describe
      if (hadFatigue) { c.hazards = c.hazards || {}; c.hazards.thinAirFatigue = 0; }
      // the Long Rest's "reset the sleep clock": the sleep track only, hunger and thirst are untouched
      if (c.hazards && c.hazards.deprivation && c.hazards.deprivation.sleep) {
        c.hazards.deprivation.sleep.days = 0;
        c.hazards.deprivation.sleep.saves = 0;
      }
    });
    toast("A Quiet Week: Vitality, all Wounds, Resilience Dice and abilities restored"
      + (breakflowOn ? (strainKept ? ", Strain stays at Stage " + strainKept + " (still in Breakflow)" : "") : ", Strain removed")
      + (d.flow ? (breakflowOn ? ", FP unchanged (still in Breakflow)" : ", FP full") : "")
      + (hadVigor ? ", Vigor cleared" : "")
      + (hadFatigue ? ", Fatigue cleared" : "")
      + (cleared.length ? ", " + cleared.join(", ") + " cleared" : "")
      + "." + (kept.length ? " Still on you: " + kept.join(", ") + "." : "")
      + " The calendar did not move; use DOWNTIME for that.");
  }
  /* `provisioned` is the shelter/food/water gate on the Fatigue reduction, which the book
     states at BOTH of its sites: "Reduce Fatigue by 1 level if you have safe shelter, food, and
     water (or equivalent maintenance and charge for Clankers)." The app used to reduce it
     unconditionally, which quietly undid the Deprivation track: a starving character shed a
     Fatigue every night while the hazard rules piled it back on. Defaulted ON at the call site,
     since shelter and rations are the ordinary case and the gate is the exception. */
  // sticky across renders while the popover is open; the rest itself reads it once
  var _restProvisioned = true;
  function longRest(ch, d, provisioned) {
    if (provisioned === undefined) provisioned = true;
    var leaseDue = [], severeFatigue = 0, noNaturalHealing = false, personaExpired = 0, altitudeLocked = 0, altitudeFrom = [], unprovisioned = 0, fpBlocked = false, strainBlocked = false, strainStage = 0;
    store.update(function (c) {
      eng.mergeStrain(c);                                                   // the one Strain value (item 8)
      // the old maximums an uninstall left behind come back now, so this rest fills to the restored ones
      if (c.chromeHold) { delete c.chromeHold; d = eng.derive(c); }
      var s = state(c, d);
      var bodMod = d.attributes.BOD.mod;
      // Static Threshold 4 ("Maintenance Required") stops natural Wound recovery on a
      // Long Rest; Wounds then need medical or engineering treatment instead.
      var noWoundRecovery = !!(d.chromeTax && d.chromeTax.noWoundRecovery);
      if (noWoundRecovery) noNaturalHealing = true;
      var nw = noWoundRecovery ? s.wounds : eng.clamp(s.wounds + Math.max(1, bodMod), 0, s.woundsMax);
      c.wounds.current = nw;
      if (nw > 0) { c.stable = false; c.deathSaves = { s: 0, f: 0 }; }
      c.vitality.current = Math.max(0, (d.vitalityMax || 0) - (s.woundsMax - nw));  // full Vitality (wound-adjusted)
      c.vitality.temp = 0;
      c.resilience.spent = 0; clearShortRest(c);                            // all Resilience Dice; the next Short Rest starts fresh
      c.featureUses = {};                                                   // all limited-use features refresh
      if (d.resource) c.resources.current[d.resource.name] = d.resource.max;
      if (c.resources) delete c.resources.maxOdWound;                     // Maximum Overdrive's once-per-round Wound trigger
      if (d.flow && inBreakflow(c)) fpBlocked = true;                       // no FP while Breakflow holds
      else if (d.flow) c.flow.current = d.flow.max;                         // full Reservoir
      /* Strain −1, except in Breakflow: "While you're in Breakflow, only Breakflow Restoration or
         Rough Restoration lowers your Strain; Long Rests and Ritual Recovery work again once it
         ends." Removing a Stage also clears the partial Strain points ("gaining a Stage another way
         leaves them where they are"), so the points are only zeroed when a Stage actually comes off. */
      if (inBreakflow(c)) { strainBlocked = (c.flow.strain || 0) > 0; strainStage = c.flow.strain || 0; }
      else {
        var strainWas = c.flow.strain || 0;
        c.flow.strain = Math.max(0, strainWas - 1);                         // Strain −1
        if (c.flow.strain < strainWas) c.flow.strainPoints = 0;
      }
      // Fatigue −1, but only up to level 3. Severe Fatigue (4 to 6) "requires
      // medical, mystical, or technological treatment to reduce", so a night's
      // sleep does nothing for it. Tracked as a leveled condition; removed at 0.
      if ((c.conditions || []).indexOf("Fatigue") !== -1) {
        var cur = (c.conditionLevels || {})["Fatigue"] || 1;
        // Thin air: "Fatigue from thin air does NOT come off during a Long Rest
        // taken at the same altitude." LONG RESTS ONLY, which is why the check
        // lives here and not in setCondLevel: an ability or a hand adjustment
        // that clears Fatigue is deliberately unaffected. The locked count comes
        // off d.hazard, so the rest and the Hazards panel cannot disagree about
        // it. The count is CHARACTER-scoped (ch.hazards.thinAirFatigue) and the
        // lock only applies while a thin-air exposure is live, so descending
        // releases it and coming back up re-applies it. Levels that come off
        // here are always UNLOCKED ones, since the rest is refused outright when
        // it would eat into the locked count; the engine's clamp to current
        // Fatigue keeps the attribution honest from every other direction.
        var locked = (d.hazard && d.hazard.longRestLockedFatigue) || 0;
        if (cur >= 4) severeFatigue = cur;                                  // untouched; player is told why
        /* The gate applies ONLY to levels 1 to 3. Severe Fatigue is caught above and is
           unreachable by resting whatever the checkbox says, so an unprovisioned rest must not
           be reported as the reason a level 4 stayed put. */
        else if (!provisioned) unprovisioned = cur;
        else if (locked > 0 && cur - 1 < locked) {
          altitudeLocked = locked;
          altitudeFrom = (d.hazard && d.hazard.longRestLockSources) || [];
        } else {
          var fl = cur - 1;
          if (fl <= 0) { c.conditions = c.conditions.filter(function (n) { return n !== "Fatigue"; }); delete c.conditionLevels["Fatigue"]; }
          else c.conditionLevels["Fatigue"] = fl;
          /* Keep the thin-air attribution honest in STORAGE, not just at derive
             time. When `locked` is 0 the character is off the altitude (or owes
             nothing), so the level that just came off is fair game and the count
             follows it down. When `locked` is above 0 this branch is not reached
             at all unless there are unlocked levels to spend first, so the level
             removed is never a locked one and the count must not move. Without
             this the record would sit on an attribution larger than the Fatigue
             it describes, which is the exact smell this whole fix removes. */
          if (!locked) {
            c.hazards = c.hazards || {};
            c.hazards.thinAirFatigue = Math.max(0, Math.min((c.hazards.thinAirFatigue | 0) - 1, fl));
          }
        }
      }
      /* "Reset the sleep clock. This is where the sleeping happens, or the maintenance cycle,
         for Clankers." New Long Rest bullet, 2026-08-24. Only the SLEEP track, and only its
         clock: days and the escalating save count go back to zero, while any Fatigue the track
         already handed out stays and comes off the ordinary way, one level per rest under the
         gate above. That split is why this does not reuse the hazard panel's clear helper,
         which zeroes fatigue alongside days and would launder the cost of three sleepless
         nights into nothing. Hunger and Thirst are untouched: a Long Rest is sleep, and the
         book gives it no food or water. */
      if (c.hazards && c.hazards.deprivation && c.hazards.deprivation.sleep) {
        var _sl = c.hazards.deprivation.sleep;
        _sl.days = 0;
        _sl.saves = 0;
      }
      // a Long Rest is one day on the story calendar
      var t = tickDays(c, 1);
      leaseDue = t.leaseDue; personaExpired = t.personaExpired;
    });
    var dayRep = dayReport({ leaseDue: leaseDue, personaExpired: personaExpired });
    // Breakflow rides at the end of whichever message below is shown, so it is never the one dropped
    var bfNote = fpBlocked ? " No FP: you can't recover FP until Breakflow ends, and a rest alone can't end it." : "";
    if (strainBlocked) bfNote += " Strain stays at Stage " + strainStage + ": while you're in Breakflow, only Breakflow Restoration or Rough Restoration lowers it.";
    /* Told before the altitude lock, because an unprovisioned rest is the player's own
       declaration and the more surprising of the two. A Clanker is told in its own terms. */
    if (unprovisioned) toast("Long Rest complete, but with no safe shelter, food or water: Fatigue "
      + unprovisioned + " stays where it is. The Handbook gives the reduction only to a rest that had "
      + (ch.species === "clankers" ? "maintenance and charge." : "all three.")
      + (dayRep ? " " + dayRep + "." : "") + bfNote);
    else if (altitudeLocked) toast("Long Rest complete. " + altitudeLocked + " level(s) of Fatigue came from thin air ("
      + altitudeFrom.join(", ") + ") and do not come off a Long Rest taken at the same altitude. Descend, or use an ability that clears Fatigue."
      + (dayRep ? " " + dayRep + "." : "") + bfNote);
    else if (dayRep) toast("Long Rest complete. " + dayRep + "." + bfNote);
    else if (noNaturalHealing) toast("Long Rest complete. Static Threshold 4: no natural Wound recovery. Wounds need medical or engineering treatment." + bfNote);
    else if (severeFatigue) toast("Long Rest complete. Fatigue " + severeFatigue + " is Severe: it needs medical, mystical, or technological treatment, not sleep." + bfNote);
    else toast(fpBlocked || strainBlocked ? "Long Rest complete." + bfNote : "Long Rest complete, restored and refreshed.");
  }
  /* Feral Metabolism (Chimera core trait, PHB Chimera Species Traits): "whenever you spend a
     Resilience Die to heal Vitality during a Short Rest, you automatically regain an additional
     amount of Vitality equal to your Body Modifier." Read off d.features by name, so any species
     or lineage carrying the trait gets it. Per die spent, and only with a Body Modifier above 0:
     an "additional amount" of 0 or less adds nothing (it never takes Vitality away). */
  function feralMetabolismBonus(d) {
    var has = (d.features || []).some(function (f) { return f && f.name === "Feral Metabolism"; });
    var bm = (d.attributes && d.attributes.BOD && d.attributes.BOD.mod) || 0;
    return has && bm > 0 ? bm : 0;
  }
  function spendResilience(ch, d, count, opts) {
    var s = state(ch, d);
    var n = Math.min(count || 1, s.rd);
    if (n <= 0) { toast("No Resilience Dice left; they refresh on a Long Rest."); return; }
    /* "Roll each die and add your Body Modifier to each. Recover the total as Vitality." The
       floor is on the TOTAL (healing is never negative), not on each die: with a negative Body
       Modifier a low die drags the sum down, as the book's arithmetic says. Ruling of 2026-10-12. */
    var rolls = [], heal = 0;
    for (var i = 0; i < n; i++) {
      var roll = 1 + Math.floor(Math.random() * d.resilienceDie);
      rolls.push(roll);
      heal += roll + d.attributes.BOD.mod;
    }
    heal = Math.max(0, heal);
    // Feral Metabolism lands on top of the floored roll total, only during a Short Rest
    var feralEach = (opts && opts.shortRest) ? feralMetabolismBonus(d) : 0;
    var feral = feralEach * n;
    heal += feral;
    store.update(function (c) {
      c.resilience.spent = (c.resilience.spent || 0) + n;
      var st = state(c, d);
      c.vitality.current = Math.min(st.vitMax, st.vit + heal);
    });
    toast(n + "×d" + d.resilienceDie + " → [" + rolls.join(", ") + "] " + eng.fmtMod(d.attributes.BOD.mod) + " BOD each"
      + (feral ? ", +" + feral + " Feral Metabolism (+" + feralEach + " per die)" : "")
      + " = " + heal + " Vitality restored.");
    return { rolls: rolls, heal: heal, feral: feral };
  }

  /* ---------- small widgets ---------- */
  /* Magazine as one cell per round. Above 24 rounds the cells get too thin to
     read, so a belt-fed weapon falls back to the solid bar. */
  function magBar(cur, max, dry) {
    if (!(max > 0) || max > 24) return bar(cur, max, dry ? "var(--danger)" : "var(--accent)");
    var cells = [];
    for (var i = 0; i < max; i++) {
      cells.push(el("i" + (i < cur ? ".live" : ".spent"),
        { style: dry ? { borderColor: "var(--danger)" } : null }));
    }
    return el("div.mag" + (dry ? ".dry" : ""),
      { title: cur + " of " + max + " loaded" }, cells);
  }
  /* A pool of points as one segment per point (the author's call, 16 Nov 2026): the class resource (Bandwidth, Overdrive and the
     rest) and a Shaper's Flow Reservoir. The lit segments are what is left, in the pool's own colour, and the dark ones are
     what has been spent, so the bar reads as the number beside it. Above 24 points the segments are too thin to read and it
     is the solid bar again (as the magazine's cells are). Vitality, Wounds and System Integrity are not points, and stay solid. */
  function segBar(cur, max, color) {
    if (!(max > 0) || max > 24) return bar(cur, max, color);
    var n = Math.max(0, Math.min(max, Math.floor(Number(cur) || 0))), cells = [];
    for (var i = 0; i < max; i++) cells.push(el("i" + (i < n ? ".live" : ".spent")));
    var box = el("div.mag.pool", { title: n + " of " + max, dataset: { pool: n + "/" + max } }, cells);
    box.style.setProperty("--seg", color);
    return box;
  }
  function bar(cur, max, color) {
    var pct = max > 0 ? Math.round(cur / max * 100) : 0;
    return el("div.meter", { style: { height: "10px", background: "var(--bg1)", border: "1px solid var(--border)", borderRadius: "5px", overflow: "hidden", margin: "6px 0" } }, [
      el("div.meter-fill", { style: { width: pct + "%", height: "100%", background: color, boxShadow: "0 0 10px " + color, transition: "width .25s" } })
    ]);
  }
  /* Shared Vitality bar; Vigor renders as a gold hazard-striped overlay on top
     of the green Vitality fill (left-anchored, same vitMax scale). Vigor is its
     own layer, so burning it never moves the Vitality fill underneath. */
  function vitalityBar(vit, vitMax, vigor) {
    var vPct = vitMax > 0 ? (vit / vitMax * 100) : 0;
    var gPct = vitMax > 0 ? Math.min(100, vigor / vitMax * 100) : (vigor > 0 ? 100 : 0);
    return el("div", { style: { position: "relative", height: "12px", background: "var(--bg1)", border: "1px solid var(--border)", borderRadius: "6px", overflow: "hidden", margin: "5px 0 10px" } }, [
      el("div", { style: { width: vPct + "%", height: "100%", background: "var(--success)", boxShadow: "0 0 8px var(--success)", transition: "width .25s" } }),
      vigor > 0 ? el("div.vigor-shield", {
        title: "Vigor " + vigor + ", absorbed before Vitality",
        style: { position: "absolute", left: 0, top: 0, width: gPct + "%", height: "100%",
                 overflow: "hidden", transition: "width .25s" }
      }) : null
    ]);
  }
  function plusMinus(onMinus, onPlus, label) {
    return el("div.stepper", { style: { marginTop: 0, width: "auto" } }, [
      el("button", { onclick: onMinus }, "−"),
      label ? el("span.mono", { style: { fontSize: "12px", minWidth: "30px", textAlign: "center", color: "var(--text2)" }, text: label }) : null,
      el("button", { onclick: onPlus }, "+")
    ]);
  }
  function pips(n, max, colorOn, onSet) {
    var row = el("div.row", { style: { gap: "5px", flexWrap: "wrap" } });
    for (var i = 1; i <= max; i++) {
      (function (i) {
        row.appendChild(el("span", {
          title: String(i), onclick: onSet ? function () { onSet(i === n ? i - 1 : i); } : null,
          style: { width: "14px", height: "14px", borderRadius: "50%", cursor: onSet ? "pointer" : "default",
                   border: "1px solid " + (i <= n ? colorOn : "var(--border2)"),
                   background: i <= n ? colorOn : "transparent", boxShadow: i <= n ? "0 0 7px " + colorOn : "none" }
        }));
      })(i);
    }
    return row;
  }
  /* ---------- links into the Codex -----------------------------------------
     Every rule NAME this tab prints and the Codex defines peeks that rule in the
     drawer, so a player mid-fight reads it in place and keeps their spot. All of it
     goes through EN.ui.ruleLink / ruleChip / ruleText, which print plain text when
     the Codex is missing or an anchor does not resolve on this desktop, so a link
     here is never dead. Anchors are held in code only, never in the record.

     cxHas() is for the few places that REPLACE prose with a pointer: the pointer
     is drawn only when its entry actually resolves, and the old inline text stays
     otherwise, so moving a rule into the Codex can never lose it from this tab. */
  function cxSlug(s) {   // the Codex's own slug rule (EN.codexView.slug), restated so a missing codex.js costs nothing
    return String(s).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }
  function cxHas(a) { try { return !!(EN.codexView && EN.codexView.has && EN.codexView.has(a)); } catch (e) { return false; } }
  function cxCond(name) { return "ref-conds/" + cxSlug(name); }
  function cxLink(a, label) { return EN.ui.ruleLink(a, label); }
  /* A chip that IS the link: the chip keeps its colours and its own tooltip (a trait's
     glossary line, a Snag reason), and a tap peeks the rule. Without a resolving anchor
     it is the plain chip it always was. */
  function cxChip(a, text, color, title, style) {
    var st = { fontSize: "9px", color: color || "var(--text2)", borderColor: color || "var(--border2)" };
    Object.keys(style || {}).forEach(function (k) { st[k] = style[k]; });
    var n = a && cxHas(a) ? cxLink(a, text) : null;
    if (n && n.nodeType === 1) {
      n.classList.add("chip");
      Object.keys(st).forEach(function (k) { n.style[k] = st[k]; });
      if (title) n.title = title + "\n(tap for the rule)";
      return n;
    }
    return el("span.chip", { title: title || null, style: st }, text);
  }
  // a name that links and keeps the collapse caret beside it, for headers that toggle
  function cxCaret(a, name, open) {
    return [el("span", { style: { whiteSpace: "nowrap" } }, [cxLink(a, name), document.createTextNode(" "),
      el("span.collapse-caret", { text: open ? "▾" : "▸" })])];
  }
  // "Rules: A · B": the closing line of a breakdown, listing only the entries that resolve
  function cxRulesLine(pairs, style) {
    var live = (pairs || []).filter(function (p) { return p && cxHas(p[0]); });
    if (!live.length) return null;
    var kids = [document.createTextNode("Rules: ")];
    live.forEach(function (p, i) { if (i) kids.push(document.createTextNode(" · ")); kids.push(cxLink(p[0], p[1])); });
    return el("p.help", { style: style || { margin: "6px 0 0", color: "var(--text3)" } }, kids);
  }
  /* The roll tray sits above the drawer's layer, so a rule opened from inside the tray
     would land behind it. Capture listeners on the tray chip lift the drawer one layer
     above the tray once the chip has opened it. Enter and Space open the drawer from
     keydown (codex.js wire), which cancels the click, so the keyboard path lifts it too. */
  function cxTrayChip(a, title) {
    var c = EN.ui.ruleChip(a, { title: title });
    if (!c) return null;
    var lift = function () {
      setTimeout(function () { var p = document.getElementById("codex-peek"); if (p) p.style.zIndex = "4100"; }, 0);
    };
    c.addEventListener("click", lift, true);
    c.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") lift(); }, true);
    return c;
  }
  /* Vitality & Recovery. The book's chapter is data (EN.recovery, data/recovery.js) with its own
     Codex chapter (rc-*), so the banners, popovers and tooltips below read the rule text from it
     and say what the book says. Since the rulings of 2026-10-12 the sheet applies the Fatigue
     level at 0 Vitality itself and raises the Wound damage Body Save as a prompt to roll (see
     applyDamage); where it still does not apply a rule, the text states the book's rule for the
     player to apply, and it never claims a button does more than it does. With the data missing
     each site keeps the short wording it always had. */
  function rcPlain(s) { return String(s == null ? "" : s).replace(/\*\*/g, ""); }
  function rcRest(key) { return ((EN.recovery && EN.recovery.rests) || []).filter(function (r) { return r && r.key === key; })[0] || null; }
  // a book list as small bullets; a nested array holds the sub-bullets of the line before it
  function rcList(lines, opts) {
    var ul = el("ul", { style: { margin: 0, paddingLeft: "16px", fontSize: "11.5px", lineHeight: "1.45", color: "var(--text2)" } });
    (lines || []).forEach(function (ln) {
      if (Array.isArray(ln)) {
        if (!ul.lastChild) return;
        var sub = el("ul", { style: { margin: "2px 0 0", paddingLeft: "14px" } });
        ln.forEach(function (x) { sub.appendChild(EN.ui.ruleText(el("li"), x, opts)); });
        ul.lastChild.appendChild(sub);
      } else ul.appendChild(EN.ui.ruleText(el("li", { style: { marginBottom: "2px" } }), ln, opts));
    });
    return ul;
  }
  /* The book's Short or Long Rest (Vitality & Recovery > Recovery) as a rest popover prints it: its name (a link to the rule),
     its duration and its list, read from EN.recovery; for a Short Rest, the line after it is what TAKE SHORT REST itself does
     here. Without the data, the short summary each popover had (the Long Rest's with the book's minimum of 1 Wound restored).
     One builder, for the Freelancer tab's own popovers and for Classic's status rail (js/rail_hud.js, RAIL PARITY). */
  function restBookFor(kind, d) {
    var R = rcRest(kind), P = { margin: 0, fontSize: "12px", lineHeight: "1.5", color: "var(--text2)" };
    if (kind === "short") {
      if (!R) return el("p", { dataset: { restBook: "short" }, style: P,
        html: "A <b>Short Rest</b> is about 1 hour of downtime. Taking one refreshes "
              + (d.resource ? d.resource.name : "your class resource pool")
              + (d.flow ? " and regains Flow Points (Flow Modifier, min 1)" : "")
              + ". You may also spend Resilience Dice to heal Vitality." });
      return el("div", { dataset: { restBook: "short" }, style: { display: "flex", flexDirection: "column", gap: "6px" } }, [
        el("p", { style: P }, [el("b", null, [cxLink("rc-rests/short-rest", R.name)]), " · " + R.duration]),
        rcList(R.lines, { conditions: true, self: ["rc-rests/short-rest"] }),
        d.resource ? el("p", { style: { margin: 0, fontSize: "11.5px", lineHeight: "1.45", color: "var(--text3)" },
          text: "TAKE SHORT REST refreshes " + d.resource.name + "." }) : null
      ]);
    }
    if (!R) return el("p", { dataset: { restBook: "long" }, style: P,
      text: "Take a Long Rest? Restores Vitality, Resilience Dice, Wounds equal to your Body Modifier (minimum 1), Flow, reduces Strain by 1, and resets the sleep clock. Fatigue 1 to 3 comes down by 1 if you were provisioned." });
    return el("div", { dataset: { restBook: "long" }, style: { display: "flex", flexDirection: "column", gap: "6px" } }, [
      el("p", { style: P }, ["Take a ", el("b", null, [cxLink("rc-rests/long-rest", R.name)]), "? " + R.duration.charAt(0).toUpperCase() + R.duration.slice(1) + "."]),
      rcList(R.lines, { conditions: true, self: ["rc-rests/long-rest"] })
    ]);
  }
  // the Wound Effects save, as the book words it: the bullet naming the Body Save and its Failure line
  function rcWoundSave() {
    var fx = (EN.recovery && EN.recovery.wounds && EN.recovery.wounds.effects) || [], out = [];
    fx.forEach(function (ln, i) {
      if (typeof ln === "string" && /Body Save/.test(ln)) {
        out.push(rcPlain(ln));
        if (Array.isArray(fx[i + 1])) fx[i + 1].forEach(function (x) { out.push(rcPlain(x)); });
      }
    });
    return out.join(" ");
  }
  // the Stabilize treatment's two checks, then what a success does (Stabilizing Someone)
  function rcStabilizeTitle() {
    var R = EN.recovery || {}, md = R.medical && R.medical.stabilize, st = R.dying && R.dying.stabilizing;
    if (!md || !md.lines || md.lines.length < 2) return "Stabilize: d20 Medtech, Tech, or Flow Attribute Check against DC 10";
    return ["Stabilize."].concat(md.lines.slice(0, 2).map(rcPlain)).concat(st && st.rules ? st.rules.map(rcPlain) : []).join("\n");
  }
  // "Rules: A · B" sized for the narrow Vitality and Wounds popovers
  function rcPopRules(pairs) { return cxRulesLine(pairs, { margin: "2px 0 0", fontSize: "10px", lineHeight: "1.4", color: "var(--text3)" }); }

  /* Strain's five stages, read from the data rather than typed here. This file used to
     carry its own copy, and stages 3 and 4 had drifted from both sources (it said Surge
     forces a Breakflow Check on any Overdraw and Rend on any FP spent). EN.flow.strainTrack
     is the structured copy; the Strain entry in data/conditions.js is the fallback. */
  function strainStages() {
    var t = (EN.flow && EN.flow.strainTrack) || [];
    if (t.length) return t.map(function (s) { return { name: s.name, effect: String(s.penalty || "").replace(/\.\s*$/, "") }; });
    var c = (EN.conditions || []).filter(function (x) { return x.name === "Strain"; })[0], out = [];
    String((c && c.text) || "").split("\n").forEach(function (line) {
      var m = /^-\s*Stage\s+(\d+)\s*-\s*([^:]+):.*?Effect:\s*(.+)$/.exec(line);
      if (m) out[Number(m[1]) - 1] = { name: m[2].trim(), effect: m[3].trim().replace(/\.\s*$/, "") };
    });
    return out.filter(Boolean);
  }

  /* ---------- leveled conditions (severity tracking, per the old sheet) ----- */
  var LEVELED = {
    "Fatigue":  { label: "Level",  max: 6, names: ["Winded", "Tired", "Worn Out", "Exhausted", "Delirious", "Helpless"], severeAt: 4,
      severeNote: "Severe Fatigue (4 to 6) requires medical, mystical, or technological treatment to reduce. A Long Rest does nothing for it.",
      effects: [
        "Lose 1 Speed Point. Snag on Agility checks.",
        "Lose 3 Speed Points total. Snag on Body & Agility checks and all attack rolls.",
        "Speed pool halved (minimum 3) & Snag on Body and Agility saves.",
        "Speed pool halved (minimum 3) & gain the Drowsy condition.",
        "Speed pool halved (minimum 3) & gain the Hallucinating condition.",
        "You fall Unconscious and can only be stabilized by medical, mystical, or technological treatment."
      ] },
    // "willingly", as in COND_FX below: being Shoved, pulled or thrown does not tick the bleed
    "Bleeding": { label: "Stacks", max: 3,
      effects: [
        "Lose 1d4 Vitality at the start of your turn and every time you willingly move 1 space.",
        "Lose 2d4 Vitality at the start of your turn and every time you willingly move 1 space.",
        "Lose 3d4 Vitality at the start of your turn and every time you willingly move 1 space."
      ] },
    // names and effects come off the data (strainStages), never a copy kept here. "Each Stage keeps
    // the effects of the Stages below it", so Stage N's line names Stages 1 to N, as COND_FX does.
    "Strain":   { label: "Stage",  max: 5, severeAt: 5,
      names: strainStages().map(function (s) { return s.name; }),
      effects: strainStages().map(function (s, i, all) {
        return all.slice(0, i + 1).map(function (t) { return t.name + ": " + t.effect + "."; }).join(" ");
      }) }
  };
  /* The collapsed Status Changes card's one-line summary. A leveled track reads its level's line
     (Strain's lines are cumulative, see LEVELED). Absolute Conduit ignores Ripple and Wave at every
     Stage (2026-10-24 rulings, item 3): at Stages 1 and 2 the card says so, in the words the Flow
     tab and the COND_FX rider use, and from Stage 3 it lists Surge and higher only. */
  var BURDEN_NOTE = "Burden of the Earth: Strain transferred this way is treated as if caused by Overdraw and can't be ignored by the Absolute Conduit feature's Strain Resistance.";
  function hasConduit(d) { return !!(d && (d.features || []).some(function (f) { return f && f.kind === "class" && f.name === "Absolute Conduit"; })); }
  function condSummary(name, lv, lvl, info, d) {
    if (name === "Strain" && lvl >= 1 && hasConduit(d)) {
      var all = strainStages();
      if (lvl <= 2) {
        var stg = all[lvl - 1];
        return "Stage " + lvl + (stg ? " (" + stg.name + ")" : "") + ": ignored (Absolute Conduit).";
      }
      return "Ripple and Wave: ignored (Absolute Conduit). " + all.slice(2, lvl).map(function (t) { return t.name + ": " + t.effect + "."; }).join(" ");
    }
    return (lv && lv.effects && lv.effects[lvl - 1]) || (info && info.summary) || "";
  }
  // Per-condition mechanical riders (straight from the condition texts).
  // fx(e, lvl) mutates the aggregate; everything else surfaces via notes.
  var COND_FX = {
    // "willingly" is load-bearing: being Shoved, pulled or thrown does NOT tick the bleed.
    // conditions.js carries the qualifier and this note did not, so the prose card and the
    // mechanical note beside it stated different rules.
    "Bleeding": function (e, l) { e.notes.push("Bleeding " + l + ": lose " + l + "d4 Vitality at start of turn and per space you willingly move"); },
    "Bloodied": function (e) { e.speedHalved = true; e.speedHalvings += 1; e.notes.push("Bloodied: Speed halved; cannot take Complex Actions"); },
    "Breached": function (e) { e.notes.push("Breached: system actions may suffer Snag / be overridden"); },
    "Breakflow": function (e) { e.notes.push("Breakflow: FP drop to 0; cannot channel, recover FP, or sustain effects"); },
    "Burning": function (e) { e.notes.push("Burning: 1d6 Fire at start of turn; Body Save DC 10 at end of turn to extinguish"); },
    "Charmed": function (e) { e.notes.push("Charmed: cannot harm the charmer; they gain Edge on social checks vs you"); },
    "Confused": function (e) { e.notes.push("Confused: roll 1d8 on the Confusion Table at the start of your turn"); },
    "Critical Condition": function (e) { e.snagChk.BOD = e.snagChk.AGI = true; e.snagSave.BOD = e.snagSave.AGI = true; e.notes.push("Critical Condition: Body Saves to stay conscious on Wound damage / strenuous actions / end of turn"); },
    "Critical Wound": function (e) { e.notes.push("Critical Wound: permanent penalties by body part (see entry) until replaced"); },
    "Cursed": function (e) { e.notes.push("Cursed: GM-defined affliction (see Curse Effects table)"); },
    /* The four sensory conditions added 2026-08-24. Only the halves the accumulator can
       actually carry are wired; the rest stays prose in the entry, which is where the app has
       always drawn that line. Note Blinded and Deafened each end on a Body Save DC 12 taken at
       the END of your turn, which is the save to ESCAPE the condition and is a different roll
       from whatever Save let you avoid it (Optic Scramble and Arc Lightning both use a Flow
       Save DC for that). Collapsing the two would break both abilities. */
    "Blinded": function (e) {
      e.snagAtk = true; e.perceptionSnag = true; e.vsYou.meleeEdge += 1; e.vsYou.rangedEdge += 1;
      e.notes.push("Blinded: every space and Target is Obscured to you; Snag on attacks and sight checks; attacks against you gain Edge; abilities needing sight do not work. Low-Light, Thermal and Darkvision do not help, and Cyberoptics go dark. Body Save DC 12 at the end of your turn to end it");
    },
    /* perceptionSnag, not snagChk.WIT. The entry's Snag is on Wits checks TO NOTICE something,
       which is Perception; the Wits flag put a SNAG chip on every Wits skill row. */
    "Deafened": function (e) {
      e.perceptionSnag = true;
      e.notes.push("Deafened: checks relying on hearing fail automatically, and abilities that need you to hear do not reach you; Snag on Wits checks to notice anything you are not already looking at. Body Save DC 12 at the end of your turn to end it");
    },
    // No save. It ends when its cause ends, which is why it is harsher than the Critical Wound
    // Table's Vocal Cords result (that gives Snag on verbal Invocations; this forbids them).
    "Silenced": function (e) {
      e.notes.push("Silenced: you cannot speak, shout or be heard, cannot use abilities a Target must hear, cannot run a Cipher listing Voice among its Components, and cannot shape Invocations. Ends with its cause or on leaving the area; no save");
    },
    // 1d6 Vitality at the start of your turn, unpreventable. There is no per-turn damage channel
    // on the accumulator, so this is reported rather than applied, the same way Burning is.
    "Suffocating": function (e) {
      e.notes.push("Suffocating: lose 1d6 Vitality at the start of each of your turns, and it cannot be reduced or prevented; you cannot speak and anything needing breath fails. Never applies alongside Drowning. Anything that does not breathe is immune, Clankers included. Ends on reaching breathable air or life support; no save");
    },
    "Dazed": function (e) { e.noImpulse = true; e.notes.push("Dazed: no Impulse Actions; only ONE of Action / Move / Swift this turn"); },
    // Drowning and Vacuum are the SAME machinery, so neither prints a hand-typed
    // sentence: both notes are generated from the one spec in EN.hazards.breath.
    // Change the spec and both conditions change together; there is no second
    // copy of "DC 10, +2 a round, 1 Wound" anywhere to fall out of step.
    "Drowning": function (e, l, d) { e.notes.push(EN.hazards ? EN.hazards.breathNote("drowning", breathHold(d, "drowning")) : "Drowning"); },
    "Vacuum": function (e, l, d) {
      e.notes.push(EN.hazards ? EN.hazards.breathNote("vacuum", breathHold(d, "vacuum")) : "Vacuum");
      e.notes.push("Vacuum: you cannot speak, and nothing requiring air functions. The Sealed trait alone does NOT hold vacuum");
    },
    "Drowsy": function (e) { e.init -= 2; e.saveDelta -= 1; e.perceptionSnag = true; e.notes.push("Drowsy: −2 Initiative, −1 all Saves, Snag on Perception; second Drowsy effect → Body Save DC 15 or Unconscious"); },
    "Fatigue": function (e, l) {
      if (l >= 1) { e.speedDelta -= 1; e.snagChk.AGI = true; }
      if (l >= 2) { e.speedDelta -= 2; e.snagChk.BOD = true; e.snagAtk = true; }
      if (l >= 3) { e.speedHalved = true; e.speedHalvings += 1; e.speedMin = 3; e.snagSave.BOD = e.snagSave.AGI = true; }   // "halved (rounded down, minimum 3)"
      if (l >= 4) e.derived.push({ name: "Drowsy", from: "Fatigue " + l });
      if (l >= 5) e.derived.push({ name: "Hallucinating", from: "Fatigue " + l });
      if (l >= 6) e.derived.push({ name: "Unconscious", from: "Fatigue 6 · Helpless" });
    },
    "Frightened": function (e) { e.snagAtk = true; e.snagChk.ALL = true; e.notes.push("Frightened: can't willingly move closer to the source; while within 10 spaces of it, use your movement to retreat to the best cover or away; Snag on attacks and d20 checks while the source is in sight"); },
    "Grappled": function (e) { e.speedZero = true; e.notes.push("Grappled: Speed 0; Action + contested Athletics (Body) or Acrobatics (Agility) vs the grappler's Athletics to escape"); },
    "Hallucinating": function (e) { e.perceptionSnag = true; e.snagChk.WIT = true; e.notes.push("Hallucinating: treat false stimuli as real; a Wits Save (DC set by the source, default 12) to ignore one"); },
    "Hardwired": function (e) { e.notes.push("Hardwired: targetable by Quick Hacks; Snag on saves vs EMP / viruses / Electromagnetic"); },
    /* No lane and no flag on purpose. Hidden is a relation to ONE Target: it cannot target you and
       you have Edge attacking it, but the accumulator has no attacker-Edge channel and cannot tell
       which Target a given attack row is aimed at, so a flag would hand the Edge to every attack. */
    "Hidden": function (e) { e.notes.push("Hidden: from a specific Target only. It can't target you, and you gain Edge on attack rolls against it. Ends when you attack, or it finds you (a Perception check that equals or beats your Stealth result) or has you in clear view"); },
    "Incapacitated": function (e) { e.cannotAct = true; e.notes.push("Incapacitated: no Actions of any kind; minor Free Actions only"); },
    "Invisible": function (e) { e.vsYou.meleeSnag += 1; e.vsYou.rangedSnag += 1; e.notes.push("Invisible: Edge on Stealth; attacks against you have Snag unless the attacker has a reliable way to perceive you"); },
    "Lagged": function (e) { e.notes.push("Lagged: your actions resolve at the END of the round"); },
    // Unconscious only on the hard landing: a soft one (failed by 4 or less) is half the feedback and Dazed
    "LinkDeath": function (e) { e.notes.push("LinkDeath: 2d6 Psychic per Link severed against your will. Failed by 4 or less: half, and Dazed until the end of your next turn. Failed by 5 or more: full, and Unconscious, with a Wits Save at the end of each turn to wake"); },
    "Mutating": function (e, l) { e.notes.push("Mutating " + l + " stack(s): Body Save DC " + (10 + l) + " at start of turn or suffer growth effects"); },
    "Panic": function (e) { e.notes.push("Panic: Presence Save DC 12 at start of turn or roll 1d6: Flight / Fight / Freeze"); },
    "Paralyzed": function (e) { e.cannotAct = true; e.speedZero = true; e.vsYou.meleeEdge += 1; e.autoFailBodAgiSaves = true; e.notes.push("Paralyzed: auto-fail Body & Agility saves; melee vs you has Edge and may crit"); },
    "Poisoned": function (e) { e.snagAtk = true; e.snagChk.ALL = true; e.snagSave.BOD = true; },
    "Traced": function (e) { e.vsYou.rangedEdge += 1; e.notes.push("Traced: the attacker and their allies have Edge on RANGED attacks against you; ends at the start of the attacker's next turn"); },
    "Prone": function (e) { e.vsYou.meleeEdge += 1; e.vsYou.rangedSnag += 1; e.notes.push("Prone: melee vs you has Edge, ranged vs you has Snag; stand for half movement or a Swift"); },
    "Restrained": function (e) { e.speedZero = true; e.snagAtk = true; e.snagSave.AGI = true; e.vsYou.meleeEdge += 1; e.vsYou.rangedEdge += 1; },
    "Shaken": function (e) { e.snagAtk = true; e.snagChk.WIT = true; e.notes.push("Shaken: cannot take the Help Action or benefit from Edge from any source"); },
    /* Promoted from Operator class-local text to a full condition on 2026-09-18, because gear
       applies it too (Full-Auto in Suppress mode). It REPLACES Pinned, which the book retired,
       and the two differ on purpose: Pinned halved Speed and did not touch the action economy,
       Suppressed does the reverse. Do not carry a speedHalved across from the old wording.

       Both flags already existed on the accumulator, but only one of them is READ. snagAtk
       reaches the attack rows; noImpulse is write-only, here and for Dazed, Staggered,
       Surprised and Stunned, so the action-economy half of every one of those conditions
       reaches the player through the note below rather than through a gate. That is the
       file's standing convention, not an oversight of this entry, and it is why the note
       spells the restriction out instead of leaning on the flag. */
    "Suppressed": function (e) { e.snagAtk = true; e.noImpulse = true; e.notes.push("Suppressed: Snag on attack rolls; no Impulse Actions. Ends at the start of the suppressor's next turn unless the effect that applied it sets a different duration, or earlier at the GM's call when the fire stops"); },
    "Signal Jammed": function (e) { e.notes.push("Signal Jammed: no remote devices, drones, or wireless cyberware; wired still works"); },
    "Staggered": function (e) { e.speedHalved = true; e.speedHalvings += 1; e.noSwift = true; e.noImpulse = true; e.notes.push("Staggered: Staggered again → Stunned"); },
    /* Stages 1 to 4 read their effect off the data (strainStages). Stage 5 says nothing of
       its own: it becomes Breakflow and Unconscious, whose own riders then speak. */
    /* Absolute Conduit (Shaper, Level 9, cls3-02): "You completely ignore the mechanical penalties of
       Stage 1 Strain (Ripple) and Stage 2 Strain (Wave)", so at those two stages the rider says what
       the Flow tab says (Stage N (Name): ignored) and the Burden of the Earth exception rides under it.
       From Stage 3 every stage speaks as usual. */
    "Strain": function (e, l, d) {
      var ac = hasConduit(d);
      if (ac && l >= 1 && l <= 2) {
        var stg = strainStages()[l - 1];
        e.notes.push("Strain · Stage " + l + (stg ? " (" + stg.name + ")" : "") + ": ignored (Absolute Conduit). " + BURDEN_NOTE);
        return;
      }
      /* 2026-10-24 rulings, item 3: Ripple and Wave stay ignored at every Stage, so from Stage 3
         an Absolute Conduit Shaper's rider lists Surge and higher only. */
      if (ac) e.notes.push("Strain · Ripple and Wave: ignored (Absolute Conduit). " + BURDEN_NOTE);
      strainStages().slice(0, 4).forEach(function (s, i) { if (l >= i + 1 && !(ac && i < 2)) e.notes.push("Strain · " + s.name + ": " + s.effect); });
      if (l >= 5) { e.derived.push({ name: "Breakflow", from: "Strain 5 · Collapse" }); e.derived.push({ name: "Unconscious", from: "Strain 5 · Collapse" }); }
    },
    "Surprised": function (e) { e.cannotAct = true; e.noSwift = true; e.noImpulse = true; e.speedZero = true; e.vsYou.meleeEdge += 1; e.vsYou.rangedEdge += 1;
      e.notes.push("Surprised: no Action, Move, Swift, or Impulse on your first turn (Saves still allowed); attacks against you have Edge until the start of your second turn"); },
    "Stunned": function (e) { e.speedZero = true; e.noImpulse = true; e.snagSave.BOD = e.snagSave.AGI = true; e.vsYou.meleeEdge += 1; e.vsYou.rangedEdge += 1; e.notes.push("Stunned: no Move; only one Action OR Swift this turn"); },
    "Soul Shock": function (e) { e.snagChk.MYS = e.snagChk.WIT = true; e.notes.push("Soul Shock: +1d6 damage per repeat instance before resting"); },
    "Unconscious": function (e) { e.cannotAct = true; e.speedZero = true; e.vsYou.meleeEdge += 1; e.vsYou.rangedSnag += 1; e.autoFailBodAgiSaves = true; e.notes.push("Unconscious: drop items, fall Prone, unaware; lose Focus/Sustains and network links. Attacks against you follow Prone, which you fall into: melee has Edge, ranged has Snag"); }
  };

  // Aggregate effects across ALL active conditions, recursively including
  // derived conditions' own riders (e.g. Fatigue 4 → Drowsy → −2 Initiative).
  /* This character's breath grant for one kind, or null when their hold is just
     their Body score. The Active Condition Effects readout is a per-character
     surface, so it has to say 150 rounds when the row beside it says 150; the
     generic sentence belongs to the condition, not to the person reading it. */
  function breathHold(d, kind) {
    var b = ((((d || {}).hazard || {}).breath) || []).filter(function (x) { return x.kind === kind; })[0];
    return (b && b.holdFromGrant) ? { rounds: b.holdRounds, from: b.breathFrom } : null;
  }
  function condEffects(ch, d) {
    var e = { init: 0, saveDelta: 0, speedDelta: 0, speedHalved: false, speedHalvings: 0, speedZero: false, speedMin: 0,
              snagAtk: false, snagChk: {}, snagSave: {}, perceptionSnag: false,
              /* ATTACKS AGAINST YOU, PER LANE. This replaced a single edgeToAttackers boolean
                 that rendered as "attacks against you gain Edge" for all eight conditions that
                 set it. Three of the eight do not say that. Paralyzed and Prone grant Edge to
                 MELEE only, Traced to RANGED only, and worst of all Prone's ranged half is a
                 SNAG, in the defender's favour, which a flat "attackers have Edge" banner hid
                 completely. A player reading it would hand a ranged attacker Edge on a roll the
                 book says they take at Snag.

                 Two lanes resolve independently. Edge against Snag WITHIN one lane is the book's
                 own arithmetic, not a house call: Core Resolution, Edge and Snag, d20 Stacking
                 says "Cancel opposing modifiers 1 for 1 before rolling" and gives "1 Edge and 1
                 Snag: normal roll". So the reader reports a cancellation rather than inventing
                 one, which matters because Prone plus Traced is a reachable pair.

                 THESE COUNT SOURCES. They were booleans first, and that was wrong for the same
                 reason the old single flag was wrong: cancelling 1 for 1 is arithmetic, and the
                 rule works three examples, not one. "2 Edge and 1 Snag: roll with Edge" and "1
                 Edge and 3 Snag: roll with Snag" sit beside the even case. A flag can only ever
                 produce the even case, so a lane holding two Edge sources against one Snag would
                 have reported a normal roll on an attack the book gives at Edge. It takes three
                 conditions to reach, since no single one stacks a lane twice, but Prone, Stunned
                 and Traced all touch the ranged lane and none of the three is exotic.

                 CURSED IS DELIBERATELY ABSENT. Its Mark of the Damned result does give every
                 attacker Edge, but that is one roll on a twelve-entry Curse Effects table the GM
                 picks from, and nothing records WHICH curse a character carries. A lane here
                 would be wrong eleven times out of twelve, so the condition says its piece in a
                 note instead. */
              vsYou: { meleeEdge: 0, rangedEdge: 0, meleeSnag: 0, rangedSnag: 0 },
              cannotAct: false, autoFailBodAgiSaves: false,
              noImpulse: false, noSwift: false, derived: [], notes: [] };
    var applied = {};
    var queue = activeConditionNames(ch).map(function (n) { return { name: n, from: null }; });
    var guard = 0;
    while (queue.length && guard++ < 50) {
      var item = queue.shift();
      if (applied[item.name]) continue;
      applied[item.name] = true;
      var fn = COND_FX[item.name];
      var before = e.derived.length;
      if (fn) fn(e, condLevel(ch, item.name), d);
      // newly derived conditions: queue their riders too, and keep them listed
      e.derived.slice(before).forEach(function (dc) { queue.push({ name: dc.name, from: dc.from }); });
    }
    // don't list derived conditions the player already applied manually
    e.derived = e.derived.filter(function (dc) { return activeConditionNames(ch).indexOf(dc.name) === -1; });
    return e;
  }
  // Order matters: subtract every flat reduction first, THEN halve, rounding down. That order
  // now covers the Load state too: this starts from d.speedBase (Speed before Load) and hands
  // the Load state's own -2 or halving to eng.speedSteps alongside the conditions', so
  // Overloaded is no longer halved before Fatigue comes off. The minimum-3 floor belongs to the
  // Agility-derived base only ("total Speed cannot drop below 3 due to Agility alone");
  // conditions and injuries may drive it to 0, except where a condition states its own minimum
  // (Fatigue 3 states minimum 3). Every halving applies, each rounding down: the book says
  // "apply any halving or percentage reductions" and states no rule that halvings from
  // different sources don't stack, so two halving conditions halve twice, exactly as a
  // condition and the Load state's halving already did.
  function speedPath(d, e) {
    var m = (d.encumbrance && d.encumbrance.speedMods) || {};
    var base = typeof d.speedBase === "number" ? d.speedBase : d.speed;
    return eng.speedSteps(base, { flat: (m.flat || 0) + (e.speedDelta || 0),
      halve: (m.halve || 0) + (e.speedHalvings || 0), halveInstead: m.halveInstead || 0,
      min: e.speedMin || 0, zero: !!e.speedZero });
  }
  // the reason stays in the tooltip; a tap peeks Edge & Snag
  function snagChip(why) {
    return cxChip("rz-edge", "SNAG", "var(--danger)", why);
  }

  /* Duration + how-to-end metadata for the collapsed condition cards. A short rider, and it
     must agree with the condition's own "How to End It" in data/conditions.js, which the card
     links to. Checked against it 2026-10-07: Breakflow had "24 Hours" and "Flow Ritual / 1 Day
     Rest", but it ends ONLY through Breakflow Restoration and a rest alone can't end it; the
     save-ended conditions (Dazed, Shaken, Staggered, Stunned) carried round counts the data
     never states, so they read "Until Save"; and Critical Condition, Drowsy, Paralyzed and Soul
     Shock named a roll that does not end them, or left out a route that does. */
  var COND_META = {
    "Bleeding": ["Until Healed", "Medtech DC 10 / 15 / 20"], "Bloodied": ["Until Vit > 0", "Regain any Vitality"],
    "Breached": ["Until Purged", "Engineering / Tech Check"], "Breakflow": ["Until Restored", "Breakflow Restoration only; a rest alone can't end it"],
    "Bricked": ["Until Repaired", "Engineering / Tech Check"], "Burning": ["Until Out", "End of turn Body DC 10"],
    "Glitched": ["End of target's next turn", "Ends on its own"], "Traced": ["Start of attacker's next turn", "Ends on its own"],
    "Cascade Failure": ["Until Resolved", "Engineering / Systems Check"], "Charmed": ["Until Broken", "End of turn Presence Save"],
    "Confused": ["Special", "End of turn Wits DC 15"], "Critical Condition": ["Until Healed", "Heal above half your Wounds / medical or Flow treatment"],
    "Critical Wound": ["Persistent", "Surgery / Regenerative Tech"], "Cursed": ["Persistent", "Ritual / Rare Relics"],
    "Dazed": ["Until Save", "End of turn Wits DC 12"], "Drowning": ["Special", "Access to breathable air"],
    "Drowsy": ["Persistent", "An ally's Action + Body DC 12 / stimulants out of combat"], "Fatigue": ["Until Restored", "Long Rest / Treatment / Medtech"],
    "Surprised": ["1st turn of combat", "-"], "Suppressed": ["Until suppression ends", "Start of the suppressor's next turn, unless the effect sets a different duration"], "Mutating": ["Until Treated", "Complex Action Medtech DC 12 + stacks"],
    "Immunity": ["Persistent", "-"], "Resistance": ["Persistent", "-"], "Vulnerability": ["Persistent", "-"],
    "Frightened": ["Until Save", "End of turn Presence DC 15"], "Grappled": ["Until Escaped", "Contested Athletics / Acrobatics"],
    "Hallucinating": ["Persistent", "Purge / Source Expiration"], "Hardwired": ["Permanent", "Uninstall Cyberware"], "Hidden": ["Until You Attack or It Finds You", "Its Perception check meets your Stealth result, or clear view"],
    "Incapacitated": ["Until Freed", "Removal of source"], "Invisible": ["Until Revealed", "Narrative / Tech Reveal"],
    "Lagged": ["Persistent", "Exit Zone / Purge"], "LinkDeath": ["Until Save", "End of turn Wits Save"],
    "Panic": ["Special", "End of turn Wits DC 12"], "Paralyzed": ["Until Save", "The effect's own save / remove the agent"],
    "Poisoned": ["Varies", "Antitoxin / Medtech Check"], "Prone": ["Until Stand", "Half Move or Swift Action"],
    "Restrained": ["Until Freed", "Athletics Check / Destroy Restraint"], "Shaken": ["Until Save", "End of turn Wits DC 12"],
    "Signal Jammed": ["Until Jam Ends", "Move / Disable Jammer"], "Soul Shock": ["Until Rested", "Short or Long Rest / Flow healing"],
    "Staggered": ["Until Save", "End of turn Body DC 10"], "Strain": ["Until Restored", "Long Rest / Ritual (in Breakflow: Restoration only)"],
    "Stunned": ["Until Save", "End of turn Body DC 15"], "Unconscious": ["Until Revived", "Healing / Allied Action"],
    "Vacuum": ["Special", "Pressure and air, or a suit that holds vacuum"]
  };
  /* ONE STRAIN VALUE (2026-10-24 rulings, section 9 item 8). The Strain condition is not stored in
     ch.conditions: it is on the card whenever ch.flow.strain is above 0 (EN.engine.strainOf, which
     also reads an old saved Strain condition and takes the higher), its level is that Stage, and
     the stepper, Remove and the picker write that Stage through EN.engine.setStrainStage, the same
     rule the Flow tab's track uses. */
  function activeConditionNames(ch) {
    var names = ((ch && ch.conditions) || []).filter(function (n) { return n !== "Strain"; });
    if (eng.strainOf(ch) > 0) names.push("Strain");
    return names;
  }
  function condLevel(ch, name) { return name === "Strain" ? (eng.strainOf(ch) || 1) : ((ch.conditionLevels || {})[name] || 1); }
  /* Three writes the VITALITY popover and the Status Changes picker used to make inline, at file level
     (#GRIDeck P2, 15 Nov 2026) so that skin's status bar makes the very same ones. Vigor does not stack:
     the higher value stands. Strain is the one Strain value: applying it sets Stage 1 unless a Stage is held. */
  function gainVigor(n) { n = Number(n) || 0; if (!(n > 0)) return; store.update(function (c) { c.vitality.temp = Math.max(c.vitality.temp || 0, n); }); }
  function clearVigor() { store.update(function (c) { c.vitality.temp = 0; }); }
  function addCondition(name) {
    if (!name) return;
    if (name === "Strain") { store.update(function (c) { if (eng.mergeStrain(c) < 1) eng.setStrainStage(c, 1); }); return; }
    store.update(function (c) {
      c.conditions = c.conditions || [];
      if (c.conditions.indexOf(name) === -1) c.conditions.push(name);
      if (LEVELED[name]) { c.conditionLevels = c.conditionLevels || {}; c.conditionLevels[name] = c.conditionLevels[name] || 1; }
    });
  }
  function setCondLevel(name, lvl) {
    if (name === "Strain") { store.update(function (c) { eng.setStrainStage(c, lvl); }); return; }
    store.update(function (c) {
      c.conditionLevels = c.conditionLevels || {};
      var max = LEVELED[name] ? LEVELED[name].max : 1;
      var before = (c.conditions || []).indexOf(name) !== -1 ? (c.conditionLevels[name] || 1) : 0;
      if (lvl <= 0) { c.conditions = (c.conditions || []).filter(function (n) { return n !== name; }); delete c.conditionLevels[name]; }
      else c.conditionLevels[name] = Math.min(max, lvl);
      var after = lvl <= 0 ? 0 : Math.min(max, lvl);
      /* Clearing Fatigue also retires the thin-air attribution for the levels
         that came off. This is the path an ability or a medic uses, and the
         rules bless it ("abilities that clear Fatigue are unaffected"), so
         without this the lock outlives the Fatigue it describes.

         Thin-air levels come off FIRST when something clears Fatigue. The rules
         do not say which levels a partial clear removes, and the asymmetry of
         harm decides it the same way the rig ruling did: a wrongly-LOCKED level
         silently denies a player a Long Rest recovery they were entitled to,
         while a wrongly-unlocked one hands back a level the GM was narrating
         anyway. The engine also clamps this to the character's current Fatigue,
         so any other path that lowers it cannot leave a phantom lock either. */
      if (name === "Fatigue" && after < before) {
        c.hazards = c.hazards || {};
        c.hazards.thinAirFatigue = Math.max(0, (c.hazards.thinAirFatigue | 0) - (before - after));
      }
    });
  }

  /* =================== ENVIRONMENTAL HAZARDS (the panel) ===================
     Clocks for Exposure, Deprivation, Vacuum/Drowning and Caustic. Every
     rendered number comes off d.hazard, the engine's one resolver; this file
     owns the WRITES and nothing else.

     The escalating DC never touches a shared counter: a save writes
     `saves + 1` onto THAT exposure's own row, and the engine derives
     10 + 2 * saves from that row alone. LEAVE deletes the row, which is why
     leaving resets both the clock and the DC with no reset step to forget.
     ---------------------------------------------------------------------- */
  // (the old "enter an exposure" type/severity selects lived here; exposures are
  // entered from the Status Changes header dropdown now, and severity is picked
  // on the row itself, so there is no pending-pick state to hold between renders)
  function newExposureId(c) {
    var m = (c.hazards && c.hazards.exposures) || {};
    var id;
    do { id = "ex_" + Math.random().toString(36).slice(2, 9); } while (m[id]);
    return id;
  }
  // Fatigue is the existing leveled condition; hazards never build a parallel
  // track. Returns the levels actually gained (0 once Fatigue is capped at 6).
  function gainFatigue(c, n) {
    n = Math.max(0, Math.floor(n || 0));
    if (!n) return 0;
    c.conditions = c.conditions || [];
    c.conditionLevels = c.conditionLevels || {};
    var has = c.conditions.indexOf("Fatigue") !== -1;
    var cur = has ? (c.conditionLevels["Fatigue"] || 1) : 0;
    var next = Math.min(6, cur + n);
    if (next === cur) return 0;
    if (!has) c.conditions.push("Fatigue");
    c.conditionLevels["Fatigue"] = next;
    return next - cur;
  }
  // One d20 Body Save, with the sheet's real bonus and whatever Edge or Snag is
  // genuinely in play: a mitigation's Edge, and the Snag the character's own
  // conditions already impose on Body saves (Fatigue 3 feeds straight back in).
  function hazardSave(row, dc, fx) {
    var mods = [{ label: "Body Save", value: row.saveBonus || 0 }];
    if (fx && fx.saveDelta) mods.push({ label: "Conditions", value: fx.saveDelta });
    /* Shaken cancels Edge from ANY source, per its own condition text, and every
       other d20 surface in the app honours that (the roll tray at :86, the tray
       control at :330). A hazard mitigation's Edge is a source like any other,
       so Ration Discipline granting Edge to a Shaken character was this one
       surface disagreeing with the rest. The Snag half is untouched: Shaken
       imposes Snag on attacks and Wits checks, not on Body Saves. */
    var shaken = (((store.active() || {}).conditions) || []).indexOf("Shaken") !== -1;
    var r = eng.rollD20({ mods: mods, edge: (row.edge && !shaken) ? 1 : 0,
                          snag: (fx && fx.snagSave && fx.snagSave.BOD) ? 1 : 0 });
    r.dc = dc; r.pass = r.total >= dc;
    r.edgeBlocked = !!(row.edge && shaken);
    return r;
  }
  function rollText(r) {
    var kept = r.dice[r.keptIndex];
    var dice = r.dice.length > 1 ? "[" + r.dice.join(" / ") + "] keep " + kept : String(kept);
    return dice + " " + eng.fmtMod(r.flat) + " = " + r.total + " vs DC " + r.dc + " · " + (r.pass ? "SUCCESS" : "FAILURE");
  }
  function hazChip(text, color, title) {
    return el("span.chip", { title: title || "", style: { fontSize: "9px", color: color, borderColor: color }, text: text });
  }
  /* A hazard's bite as a chip: dice, the type as its icon (a tap peeks the type), then the rest
     upper-cased as the other chips are. The type stays as printed so damageText can find it. */
  function hazDmgChip(dice, type, tail, color, title) {
    var c = el("span.chip.dmg-haz", { title: title || "", style: { fontSize: "9px", color: color, borderColor: color } });
    EN.ui.damageText(c, dice + " " + type);
    c.appendChild(document.createTextNode(" " + tail));
    return c;
  }
  /* A hazard subsection's title, which peeks its Environmental Hazards entry when given one.
     The blocks under these titles used to restate that entry's prose (the exposure intro, the
     deprivation rider, a typed Vacuum sentence, the degradation rule, each mitigation's note).
     The linked title now carries the rule and the block keeps only its live numbers; the prose
     stays only while its entry does not resolve, so it can never vanish from both places. */
  function hazSub(label, anchor) {
    return el("div.section-title", null, [anchor ? cxLink(anchor, label) : document.createTextNode(label), el("span.line")]);
  }

  /* Hazards as BLOCKS rather than as their own panel. The Status Changes panel
     is one place for every temporary state, so these render inside it beside
     the conditions and the bonuses. Each subsection is gated on the hazard
     having been APPLIED: nothing appears until the player picks it out of the
     "- add a Hazard -" dropdown, exactly the way a condition appears.

     Returns {kids, count}. Drowning is NOT here; it is a condition, and its
     breath clock renders inside the Drowning condition entry (drowningRow). */
  function hazardBlocks(ch, d, fx) {
    var H = EN.hazards || {}, hzd = d.hazard;
    if (!H.exposure || !hzd) return { kids: [el("p.help", { text: "EN.hazards did not load." })], count: 0 };
    var kids = [];

    /* ---- 3.1 Exposure -------------------------------------------------- */
    if (hzd.exposures.length) {
    kids.push(hazSub("Exposure", "ref-hazards/exposure"));
    if (!cxHas("ref-hazards/exposure")) kids.push(el("p.help", { style: { margin: "0 0 8px" }, text: H.exposure.intro }));
    hzd.exposures.forEach(function (row) {
      var right = [];
      right.push(el("span.mono", { style: { fontSize: "17px", color: row.shielded ? "var(--text3)" : "var(--warn)" }, text: "DC " + row.dc }));
      right.push(el("button.btn.sm.primary", { style: { padding: "1px 8px" }, onclick: function () { exposureTick(row, fx); } },
        row.shielded ? "⏱ SPEND " + row.intervalMinutes + " MIN" : "⏱ SAVE"));
      // Severity sets the interval and NOTHING else, and the weather can turn
      // while you are standing in it, so it is editable on the row. Changing it
      // deliberately does not touch this exposure's save count: the escalating
      // DC belongs to the exposure, not to how bad it currently is.
      right.push(el("select", { style: { width: "auto", fontSize: "11px" },
        title: "Severity sets the interval and nothing else. Changing it leaves this exposure's DC where it is.",
        onchange: function () {
          var v = this.value, id = row.id;
          store.update(function (c) {
            var r = ((c.hazards || {}).exposures || {})[id];
            if (r) r.severity = v;
          });
        } },
        (H.exposure.severities || []).map(function (s) {
          return el("option", { value: s.key, selected: row.severity === s.key, text: s.name + " · " + s.interval });
        })));
      right.push(el("button.btn.sm", { style: { padding: "1px 8px" }, title: "Leaving resets both the clock and the DC", onclick: function () { exposureLeave(row); } }, "LEAVE"));
      var chips = [];
      chips.push(hazChip(row.severityName.toUpperCase() + " · " + row.interval, "var(--accent)", "Severity sets the interval and nothing else"));
      chips.push(hazChip("SAVES " + row.saves, "var(--text3)", "This exposure's own save count; the DC is 10 + 2 per save on THIS row"));
      if (row.fatigue) chips.push(hazChip("FATIGUE " + row.fatigue, "var(--danger)", "Levels this exposure has dealt"));
      if (row.noFatigue) chips.push(hazChip("NO FATIGUE · " + row.noFatigueFrom.toUpperCase(), "var(--success)", row.noFatigueFrom + " refuses the Fatigue from this exposure"));
      if (row.edge) chips.push(hazChip("EDGE · " + row.edgeFrom.toUpperCase(), "var(--success)", row.edgeFrom + " grants Edge on this save"));
      if (row.shielded) chips.push(hazChip(row.shieldFrom.toUpperCase() + " " + row.shieldMinutesLeft + " MIN", "var(--success)",
        "The clock does not start while the " + row.shieldFrom + " is covering you"));
      if (row.lethalDamage) chips.push(hazDmgChip("+" + row.lethalDamage.dice, row.lethalDamage.type, "ON FAIL", "var(--ember)", "Lethal severity rider"));
      if (row.lockedFatigue) chips.push(hazChip("LOCKED " + row.lockedFatigue, "var(--gold)", "Thin air: this Fatigue does not come off a Long Rest taken at the same altitude"));
      kids.push(el("div.feature", { style: { borderLeftColor: row.shielded ? "var(--success)" : "var(--warn)" } }, [
        el("h4", null, [
          el("span", { text: row.typeName }),
          el("span", { style: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" } }, right)
        ]),
        el("div.row.wrap", { style: { gap: "5px", margin: "4px 0" } }, chips),
        el("p.help", { style: { margin: 0 }, text: "Next save DC " + row.nextDC + " · " + row.minutes + " min in this exposure · clock at "
          + row.clockMinutes + " min" + (row.rider ? " · " + row.rider : "") })
      ]));
    });
    }   // end: at least one exposure applied

    /* ---- Deprivation: three independent day-scale clocks ----------------
       Only the tracks the player applied. Each is still its OWN clock with its
       own DC and its own Fatigue; applying one says nothing about the others. */
    var depOn = hzd.deprivation.filter(function (r) { return r.applied; });
    if (depOn.length) {
    // Deprivation has no entry of its own: its rider and its three clocks are tables in the panel
    kids.push(hazSub("Deprivation", "ref-hazards"));
    if (!cxHas("ref-hazards")) kids.push(el("p.help", { style: { margin: "0 0 8px" }, text: (H.typeByKey.deprivation || {}).rider || "" }));
    depOn.forEach(function (row) {
      var chips = [];
      chips.push(hazChip(row.days + " " + row.unit + (row.days === 1 ? "" : "s"), row.crossed ? "var(--danger)" : "var(--text3)",
        "Threshold: " + row.thresholdDays + " " + row.unit + (row.thresholdDays === 1 ? "" : "s")));
      chips.push(hazChip("SAVES " + row.saves, "var(--text3)", "This track's own save count, independent of the other two"));
      if (row.fatigue) chips.push(hazChip("FATIGUE " + row.fatigue, "var(--danger)", "Levels this track has stacked, its own"));
      if (row.graceDays) chips.push(hazChip("+" + row.graceDays + "D GRACE · " + row.graceFrom.toUpperCase(), "var(--success)", row.graceFrom + " pushes this threshold back " + row.graceDays + " days"));
      if (row.edge) chips.push(hazChip("EDGE · " + row.edgeFrom.toUpperCase(), "var(--success)", row.edgeFrom + " grants Edge on this save"));
      var right = [
        el("span.mono", { style: { fontSize: "17px", color: row.crossed ? "var(--warn)" : "var(--text3)" }, text: "DC " + row.dc }),
        el("div.stepper", { style: { marginTop: 0 } }, [
          el("button", { title: "One day back", onclick: function () { depDay(row, -1); } }, "−"),
          el("span.mono", { style: { fontSize: "12px", minWidth: "34px", textAlign: "center", color: "var(--text2)" }, text: row.days + "d" }),
          el("button", { title: "One more day without it", onclick: function () { depDay(row, +1); } }, "+")
        ]),
        el("button.btn.sm.primary", { style: { padding: "1px 8px" }, disabled: !row.crossed,
          title: row.crossed ? "One save per day at Mild" : "Threshold not crossed yet", onclick: function () { depTick(row, fx); } }, "⏱ SAVE"),
        el("button.btn.sm", { style: { padding: "1px 8px" }, title: "Fed, watered or slept: this clock resets, and so does its DC", onclick: function () { depReset(row); } }, "RESET"),
        // RESET zeroes the clock but keeps the track on the panel; Remove takes
        // it off entirely. An exposure needs no equivalent, because LEAVE
        // deletes its row and the row was the whole statement.
        statusRemoveBtn(row.statusKey, "Take this track off the panel")
      ];
      kids.push(el("div.feature", { style: { borderLeftColor: row.crossed ? "var(--warn)" : "var(--border2)" } }, [
        el("h4", null, [el("span", { text: row.trackName }), el("span", { style: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" } }, right)]),
        el("div.row.wrap", { style: { gap: "5px", margin: "4px 0" } }, chips),
        el("p.help", { style: { margin: 0 }, text: row.crossed ? ("Crossed " + row.crossedText + "; one save per day at Mild. Next save DC " + row.nextDC + ".")
          : ("Threshold " + row.thresholdDays + " " + row.unit + "s (" + row.crossedText + (row.graceDays ? ", pushed back " + row.graceDays + " by " + row.graceFrom : "") + "). Nothing runs until it is crossed.") })
      ]));
    });

    }   // end: at least one deprivation track applied

    /* ---- 3.2 Vacuum ------------------------------------------------------
       Drowning used to render beside it here. It has moved to Conditions,
       where it belongs, and its row is built by the SAME breathRow() below off
       the SAME EN.hazards.breath spec, so the two still cannot drift. */
    var vacOn = hzd.breath.filter(function (b) { return b.kind === "vacuum" && b.applied; });
    if (vacOn.length) {
    kids.push(hazSub("Vacuum", "ref-hazards/vacuum-mirrors-drowning-exactly"));
    if (!cxHas("ref-hazards/vacuum-mirrors-drowning-exactly")) kids.push(el("p.help", { style: { margin: "0 0 8px" },
      text: "Vacuum mirrors Drowning exactly, and both are built from one spec, so the two cannot drift: breath held " + (H.breath || {}).holdRule
          + ", then a Body Save at the start of each of your turns, DC " + (H.breath || {}).dc + " and +" + (H.breath || {}).step + " each round." }));
    vacOn.forEach(function (b) { kids.push(breathRow(b, d, fx)); });
    }   // end: vacuum applied

    breathBlockTail(kids, hzd, d, fx);
    return { kids: kids, count: hazardCount(hzd) };
  }

  /* ONE breath row builder, used by Vacuum in the hazard blocks and by Drowning
     inside its condition. Both read the same EN.hazards.breath spec through
     d.hazard.breath, so moving Drowning to Conditions moved WHERE it renders
     and nothing else: it cannot drift from Vacuum, because there is no second
     renderer to drift. */
  function breathRow(b, d, fx) {
      var chips = [];
      chips.push(hazChip("HOLD " + b.holdRounds + " ROUNDS", "var(--accent)",
        b.holdFromGrant ? b.breathFrom + ": " + b.breathMinutes + " minutes, at 10 rounds to the minute"
                        : "Rounds equal to your Body score"));
      chips.push(hazChip("ROUND " + b.rounds, "var(--text3)"));
      chips.push(hazChip("SAVES " + b.saves, "var(--text3)", "This exposure's own save count"));
      if (b.everyRoundDamage) chips.push(hazDmgChip(b.everyRoundDamage.dice, b.everyRoundDamage.type, "EVERY ROUND", "var(--ember)", "Regardless of the save"));
      // Names its actual source. It read VOID LUNG for everyone, so a Rebreather
      // wearer was told they had a lineage trait they did not have.
      if (b.holdFromGrant) chips.push(hazChip(String(b.breathFrom).toUpperCase() + " · " + b.breathMinutes + " MIN", "var(--success)",
        b.breathFrom + " holds " + b.breathMinutes + " minutes of breath, which is " + b.holdRounds + " rounds at 10 rounds to the minute"));
      if (b.kind === "vacuum") chips.push(hazChip(b.sealedOut ? "SEALED · " + String(b.seal.via).toUpperCase() : "NOT VACUUM-SEALED",
        b.sealedOut ? "var(--success)" : "var(--danger)", b.seal.why));
      var right = [];
      // while a suit is holding vacuum the clock is not running, so its DC is
      // shown greyed rather than as a live number the player has to beat
      right.push(el("span.mono", { style: { fontSize: "17px", color: b.sealedOut ? "var(--text3)" : b.active ? "var(--danger)" : "var(--text3)",
                                            opacity: b.sealedOut ? 0.45 : 1 }, text: "DC " + b.dc }));
      if (b.sealedOut) right.push(hazChip("IMMUNE", "var(--success)", b.seal.why));
      else if (!b.active) right.push(el("button.btn.sm", { style: { padding: "1px 8px" }, onclick: function () { breathStart(b); } }, "START"));
      else {
        right.push(el("button.btn.sm.primary", { style: { padding: "1px 8px" }, onclick: function () { breathTick(b, fx, d); } },
          b.holding > 0 ? "⏱ ROUND" : "⏱ SAVE"));
        right.push(el("button.btn.sm", { style: { padding: "1px 8px" }, onclick: function () { breathEnd(b); } }, "END"));
      }
      // Vacuum is applied from the Hazard dropdown, so it gets the same Remove
      // every other applied hazard has. Drowning does NOT: it is a condition,
      // and the condition's own Remove above already owns clearing it.
      if (b.statusKey) right.push(statusRemoveBtn(b.statusKey, "Take Vacuum off the panel"));
      return el("div.feature", { style: { borderLeftColor: b.active ? "var(--danger)" : b.sealedOut ? "var(--success)" : "var(--border2)" } }, [
        el("h4", null, [el("span", { text: b.name }), el("span", { style: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" } }, right)]),
        el("div.row.wrap", { style: { gap: "5px", margin: "4px 0" } }, chips),
        el("p.help", { style: { margin: 0 }, text: b.note }),
        b.riders.length ? el("p.help", { style: { margin: "3px 0 0", color: "var(--text2)" }, text: b.riders.join(" ") }) : null,
        b.kind === "vacuum" ? el("p.help", { style: { margin: "3px 0 0", color: b.sealedOut ? "var(--success)" : "var(--warn)" }, text: b.seal.why }) : null
      ]);
  }

  /* Caustic Air & Sludge, and the Mitigations tail. Split out only so the
     hazard blocks above can return early once every subsection is gated. */
  function breathBlockTail(kids, hzd, d, fx) {
    var ch = store.active() || {};
    var H = EN.hazards || {};

    /* ---- 3.3 Caustic Environments ---------------------------------------
       Gear Degradation is deliberately NOT its own applied entry: it is a
       rider on this one, where it is most relevant, so it renders inside the
       Caustic block or not at all. */
    var cz = hzd.caustic;
    if (cz.applied) {
    kids.push(hazSub("Caustic Environments", "ref-hazards/in-it-and-after-it"));
    var cChips = [];
    cChips.push(hazChip(cz.inside ? "STANDING IN IT" : "OUT", cz.inside ? "var(--danger)" : "var(--text3)"));
    // the residue's dice off the data (EN.hazards.caustic.lingering), not typed here
    var lingerSpec = cz.lingerDamage || ((H.caustic || {}).lingering) || null;
    if (cz.lingering) cChips.push(hazChip("RESIDUE CLINGING", "var(--ember)", lingerSpec ? lingerSpec.dice + " " + lingerSpec.type + " " + lingerSpec.when : null));
    if (cz.stoppedBy) cChips.push(hazChip("STOPPED · " + String(cz.stoppedBy).toUpperCase(), "var(--success)"));
    else if (cz.lingerStoppedBy) cChips.push(hazChip("NO RESIDUE · " + String(cz.lingerStoppedBy).toUpperCase(), "var(--success)"));
    cChips.push(hazChip(cz.sceneTicks + " TURN" + (cz.sceneTicks === 1 ? "" : "S") + " IN IT", cz.sceneTicks ? "var(--warn)" : "var(--text3)", "Turns spent in it so far this scene"));
    kids.push(el("div.feature", { style: { borderLeftColor: cz.inside ? "var(--danger)" : cz.lingering ? "var(--ember)" : "var(--border2)" } }, [
      el("h4", null, [
        el("span", { text: "Caustic Air & Sludge" }),
        el("span", { style: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" } }, [
          el("button.btn.sm" + (cz.inside ? "" : ".primary"), { style: { padding: "1px 8px" }, onclick: function () { causticToggle(cz); } }, cz.inside ? "STEP OUT" : "STEP IN"),
          el("button.btn.sm", { style: { padding: "1px 8px" }, disabled: !cz.inside, title: "One turn spent in it", onclick: function () { causticTurn(cz); } }, "⏱ END OF TURN"),
          el("button.btn.sm", { style: { padding: "1px 8px" }, disabled: !cz.lingering, title: cz.wash, onclick: function () { causticWash(); } }, "WASH (ACTION)"),
          statusRemoveBtn(cz.statusKey, "Take Caustic Air & Sludge off the panel")
        ])
      ]),
      el("div.row.wrap", { style: { gap: "5px", margin: "4px 0" } }, cChips),
      el("p.help", { style: { margin: 0 }, text: cz.insideDamage ? (cz.insideDamage.dice + " " + cz.insideDamage.type + " " + cz.insideDamage.when + ".")
        : ("No damage inside it: " + cz.stoppedBy + ".") }),
      el("p.help", { style: { margin: "3px 0 0" }, text: cz.lingerDamage ? (cz.lingerDamage.dice + " " + cz.lingerDamage.type + " " + cz.lingerDamage.when + ". " + cz.wash)
        : ("Nothing lingers after you step out: " + cz.lingerStoppedBy + ".") })
    ]));
    var dg = cz.degradation;
    kids.push(el("div.feature", { style: { borderLeftColor: dg.breached ? "var(--danger)" : (dg.lost ? "var(--warn)" : "var(--border2)") } }, [
      el("h4", null, [
        el("span", null, [cxLink("ref-hazards/gear-degradation", "Gear Degradation")]),
        el("span", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [
          // the suit's real current DR, from the one resolver, so this reads the
          // same as the Defenses row rather than quoting the catalog at it
          el("span.mono", { title: dg.armor ? dg.armor + ": current DR out of the suit's printed base" : "",
            style: { fontSize: "15px", color: dg.breached ? "var(--danger)" : (dg.lost ? "var(--warn)" : "var(--text3)") },
            text: dg.armor ? (dg.current + " / " + dg.baseDR + " DR") : "NO ARMOR" }),
          dg.guard ? el("span.chip", { title: ((EN.crafting || {}).armorRepair || {}).qualityText || "",
            style: { fontSize: "9px", color: "var(--success)", borderColor: "var(--success)" } }, "PLATE SEATED") : null,
          // The app has no scene clock, and a turn is not a scene, so a full
          // scene of exposure is something the table declares rather than
          // something a turn tick can quietly add up to.
          el("button.btn.sm", { style: { padding: "1px 8px" }, disabled: !dg.exposed || dg.breached,
            title: dg.breached ? (dg.armor + " is already at 0 DR; there is nothing left to corrode")
              : dg.exposed ? "A full scene of exposure: the suit loses 1 DR"
              : dg.blockedBy ? (dg.blockedBy + " keeps the caustic off your armor as well as off you")
              : (dg.armor ? dg.armor + " is sealed; caustic exposure does not reach it" : "No armor worn"),
            onclick: function () { causticScene(cz); } }, "MARK FULL SCENE"),
          dg.lost ? el("button.btn.sm", { style: { padding: "1px 8px", color: "var(--success)", borderColor: "var(--success)" },
            title: "Open the Impact Table and repair this suit", onclick: causticOpenRepair }, "→ REPAIR") : null
        ])
      ]),
      // the rule itself is the linked title's entry; the lines below are this suit's live state
      cxHas("ref-hazards/gear-degradation") ? null : el("p.help", { style: { margin: 0 }, text: cz.degradationRule.text || "" }),
      el("p.help", { style: { margin: "3px 0 0", color: dg.exposed ? "var(--warn)" : "var(--success)" },
        text: !dg.armor ? "No armor worn, so there is nothing to degrade."
            : dg.blockedBy ? (dg.blockedBy + " is worn over " + dg.armor + " and keeps the caustic off it too, so it does not degrade.")
            : dg.sealed ? (dg.armor + " is sealed; caustic exposure does not reach it.")
            : (dg.armor + " is unsealed and will lose 1 DR after a full scene in it.") }),
      dg.lost ? el("p.help", { style: { margin: "3px 0 0", color: dg.breached ? "var(--danger)" : "var(--warn)" },
        text: dg.armor + " has lost " + dg.lost + " DR, and that is already off the Damage Reduction above. "
          + (dg.breached ? "At 0 DR it is past repair: rebuilding it is a full Project on the Impact Table."
                         : "Repair it during Downtime on the Impact Table, at the shop or on the bench. Wear is one track per piece, so this is the suit's whole loss and not a caustic-only tally.") }) : null
    ]));

    }   // end: caustic applied

    /* ---- 3.4 Mitigations -------------------------------------------------
       Only what the player ACTUALLY HAS, per the spec. A mitigation you do not
       own is not listed at all, because a list of everything you could have
       bought is noise on a play sheet.

       Two shapes, and the difference is visible:
         GEAR (and armor mods) surface once the piece is in the stash, and
         render greyed when they are not doing anything (not worn, not
         equipped, not applied, not tuned, torn). The `why` line says which.
         ALWAYS-ON SOURCES (a lineage trait) need no toggle, because there is
         nothing to switch: if you have it, it is on. They render active and
         simply tell the player what they are benefiting from.
       The rest of the block, the per-hazard chips on the rows above, is the
       other half of the spec: mitigations also surface as riders on the hazard
       they answer, which is where a player looks mid-scene. */
    var mit = hzd.mitigations;
    var owned = mit.active.concat(mit.inactive).filter(function (m) { return m.possessed; });
    if (!owned.length) return;
    kids.push(hazSub("Mitigations (" + owned.filter(function (m) { return m.active; }).length + " of " + owned.length + " live)"));
    owned.forEach(function (m) {
      // a mitigation with a note is its own entry in Environmental Hazards; its name peeks it
      var mA = "ref-hazards/" + cxSlug(m.name), mLive = !!m.note && cxHas(mA);
      var row = [
        el("h4", null, [
          el("span", null, [mLive ? cxLink(mA, m.name) : document.createTextNode(m.name), document.createTextNode(" "), hazChip(m.kind.toUpperCase(), "var(--text3)")]),
          el("span", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [
            m.detail ? el("span.help", { style: { margin: 0 }, text: m.detail }) : null,
            hazChip(m.active ? "ACTIVE" : "OFF", m.active ? "var(--success)" : "var(--text3)", m.why)
          ])
        ]),
        el("p.help", { style: { margin: 0, color: m.active ? "var(--text2)" : "var(--text3)" }, text: m.summary }),
        el("p.help", { style: { margin: "3px 0 0" }, text: m.why })
      ];
      if (m.note && !mLive) row.push(el("p.help", { style: { margin: "3px 0 0", fontStyle: "italic" }, text: m.note }));
      if (m.key === "thermal-weave" && hzd.thermalWeaveKey) {
        var tuned = ((ch.hazards || {}).thermalWeave || {})[hzd.thermalWeaveKey] || "";
        row.push(el("div.row.wrap", { style: { gap: "8px", alignItems: "center", marginTop: "5px" } }, [
          el("span.help", { style: { margin: 0 }, text: "Chosen at install:" }),
          el("select", { style: { width: "auto", fontSize: "12px" }, onchange: function () {
            var v = this.value, k = hzd.thermalWeaveKey;
            store.update(function (c) {
              c.hazards = c.hazards || {}; c.hazards.thermalWeave = c.hazards.thermalWeave || {};
              if (v) c.hazards.thermalWeave[k] = v; else delete c.hazards.thermalWeave[k];
            });
          } }, [
            el("option", { value: "", selected: !tuned, text: "- not chosen -" }),
            el("option", { value: "Fire", selected: tuned === "Fire", text: "Fire" }),
            el("option", { value: "Cold", selected: tuned === "Cold", text: "Cold" })
          ])
        ]));
      }
      if (m.key === "hazmat") {
        row.push(el("div.row.wrap", { style: { gap: "8px", alignItems: "center", marginTop: "5px" } }, [
          el("button.btn.sm", { style: { padding: "1px 8px" }, onclick: function () {
            store.update(function (c) { c.hazards = c.hazards || {}; c.hazards.hazmatTorn = !c.hazards.hazmatTorn; });
          } }, (ch.hazards || {}).hazmatTorn ? "MARK REPAIRED & RESEALED" : "MARK TORN")
        ]));
      }
      if (m.key === "rebreather" && m.active) {
        row.push(el("div.row.wrap", { style: { gap: "8px", alignItems: "center", marginTop: "5px" } }, [
          el("button.btn.sm", { style: { padding: "1px 8px" }, title: "Refreshes between scenes, per its own entry", onclick: function () {
            store.update(function (c) { c.hazards = c.hazards || {}; c.hazards.rebreatherMinutes = 60; });
            toast("Rebreather refreshed: 60 minutes of thin air.");
          } }, "REFRESH (NEW SCENE)")
        ]));
      }
      kids.push(el("div.feature", { style: { borderLeftColor: m.active ? "var(--success)" : "var(--border2)", opacity: m.active ? 1 : 0.6 } }, row));
    });
  }

  /* The Drowning breath clock, rendered inside the Drowning condition. Returns
     null for every other condition, so it can be dropped straight into the
     condition body without a branch at the call site. */
  function drowningClock(name, d, fx) {
    if (name !== "Drowning") return null;
    var b = (((d && d.hazard) || {}).breath || []).filter(function (x) { return x.kind === "drowning"; })[0];
    return b ? breathRow(b, d, fx) : null;
  }

  /* ---- applying and clearing a Status Change ---------------------------
     One entry point per direction, both keyed on the registry option, so the
     panel never writes hazard or bonus storage by hand. Each `kind` names the
     state it drives and nothing else touches it.

     Applied-ness is written as a STATEMENT (ch.hazards.applied[key] = true)
     alongside whatever clock the hazard runs, rather than being implied by that
     clock being non-zero. A freshly applied deprivation track is at 0 days and
     is on the panel; an unapplied one is at 0 days and is not. Nothing about
     the numbers can tell those apart, so the record says which it is. */
  function statusApplied(ch, opt) {
    if (!opt) return false;
    if (opt.menu === "bonus") return ((ch && ch.bonuses) || {})[opt.key] === true;
    if (opt.kind === "exposure") {
      // Exposures stack: two separate cold exposures each run their own clock
      // and their own DC, so this one is never "already applied".
      return false;
    }
    return (((ch && ch.hazards) || {}).applied || {})[opt.key] === true;
  }

  function applyStatusChange(opt) {
    if (!opt) return;
    if (opt.menu === "bonus") {
      store.update(function (c) {
        c.bonuses = c.bonuses || {};
        // One Hot-Wire at a time: applying a second REPLACES the first rather
        // than stacking, which is the rule the feature states.
        if (opt.exclusiveGroup && EN.statusChanges) {
          Object.keys(c.bonuses).forEach(function (k) {
            var o = EN.statusChanges.get(k);
            if (o && o.exclusiveGroup === opt.exclusiveGroup) delete c.bonuses[k];
          });
        }
        c.bonuses[opt.key] = true;
      });
      toast(opt.name + " applied.");
      return;
    }
    store.update(function (c) {
      c.hazards = c.hazards || {};
      var hz = c.hazards;
      if (opt.kind === "exposure") {
        hz.exposures = hz.exposures || {};
        hz.exposures[newExposureId(c)] = { type: opt.type, severity: opt.defaultSeverity || "harsh",
                                           saves: 0, fatigue: 0, minutes: 0, clockMinutes: 0 };
        return;   // the row IS the statement; no applied key for exposures
      }
      hz.applied = hz.applied || {};
      hz.applied[opt.key] = true;
      /* Vacuum is a clock AND a condition. The clock is this hazard; the
         condition is what makes you unable to speak and stops anything needing
         air. Applying the hazard applies both, so there is one door into the
         state and it opens the whole state. Drowning is the mirror of this and
         goes the other way: the condition is the door, and it starts the clock. */
      if (opt.kind === "breath" && opt.track === "vacuum") {
        c.conditions = c.conditions || [];
        if (c.conditions.indexOf("Vacuum") === -1) c.conditions.push("Vacuum");
      }
    });
    toast(opt.kind === "exposure"
      ? (opt.name + " exposure entered at DC " + ((EN.hazards || {}).exposure || {}).baseDC + ". It carries its own clock and its own DC.")
      : (opt.name + " applied."));
  }

  /* Clearing one. The clock it drove is reset at the same time, because leaving
     a hazard resets both the clock and the DC, and a hazard removed from the
     panel has certainly been left. Fatigue already gained is NOT touched: it is
     ordinary Fatigue and comes off by the ordinary rules. */
  function clearStatusChange(opt) {
    if (!opt) return;
    if (opt.menu === "bonus") {
      store.update(function (c) { if (c.bonuses) delete c.bonuses[opt.key]; });
      return;
    }
    store.update(function (c) {
      var hz = c.hazards || (c.hazards = {});
      if (hz.applied) delete hz.applied[opt.key];
      if (opt.kind === "deprivation" && hz.deprivation && hz.deprivation[opt.track]) {
        hz.deprivation[opt.track] = { days: 0, saves: 0, fatigue: 0 };
      } else if (opt.kind === "breath" && hz.breath && hz.breath[opt.track]) {
        hz.breath[opt.track] = { active: false, rounds: 0, saves: 0 };
        if (opt.track === "vacuum" && Array.isArray(c.conditions)) {
          c.conditions = c.conditions.filter(function (n) { return n !== "Vacuum"; });
        }
      } else if (opt.kind === "caustic" && hz.caustic) {
        hz.caustic.inside = false; hz.caustic.lingering = false; hz.caustic.sceneTicks = 0;
      }
    });
  }

  // The remove control every applied Status Change carries, matching the one a
  // condition already has so the panel reads as one thing.
  function statusRemoveBtn(key, label) {
    return el("button.btn.sm.danger", { style: { padding: "1px 8px" }, title: label || "Remove",
      onclick: function (e) {
        e.stopPropagation();
        clearStatusChange(EN.statusChanges && EN.statusChanges.get(key));
        EN.app.render();
      } }, "✕ Remove");
  }

  /* The panel badge counts everything on the panel: conditions the player
     applied, conditions derived from another source, applied hazards, and
     applied bonuses. */
  function statusBadge(ch, hazCount, derivedCount) {
    var conds = activeConditionNames(ch).length;
    var bonuses = Object.keys((ch && ch.bonuses) || {}).length;
    var n = conds + (derivedCount || 0) + (hazCount || 0) + bonuses;
    return n ? n + " ACTIVE" : "NOTHING APPLIED";
  }

  /* ---- Bonuses ----------------------------------------------------------
     Class Buffs and Consumables. Everything here is player-declared, because
     none of it is derivable from this sheet: a Hot-Wire lives on somebody
     else's action, and a swallowed pill leaves no trace in the record.

     Pneumatic Bypass is the one with a live mechanical consequence, and the
     row says so rather than leaving the player to wonder: the engine reads the
     applied bonus as Oomph +1 (Unarmed), and the row prints the die it produced. */
  function bonusBlocks(ch, d) {
    var SC = EN.statusChanges; if (!SC) return [];
    var on = Object.keys((ch && ch.bonuses) || {});
    if (!on.length) return [];
    var kids = [hazSub("Bonuses")];
    // registry order, not record order, so the list does not reshuffle itself
    // as the player toggles things
    var ordered = [];
    SC.bonus.groups.forEach(function (g) {
      (g.options || []).forEach(function (o) { if (on.indexOf(o.key) !== -1) ordered.push(o); });
    });
    ordered.forEach(function (o) {
      var chips = [hazChip(o.groupName.toUpperCase(), "var(--accent)", o.source || "")];
      var stepped = null;
      var incSrc = (((d && d.unarmed) || {}).increases || {}).sources || [];
      if (incSrc.some(function (s) { return s.kind === "bonus" && s.label === o.name; })) {
        stepped = d.unarmed.die || (d.unarmed.flat ? String(d.unarmed.flat) : null);
      }
      if (stepped) chips.push(hazChip("UNARMED " + stepped, "var(--success)", "This bonus gives Oomph +1 (Unarmed)"));
      if (o.requires) chips.push(hazChip("NEEDS " + o.requires.toUpperCase(), "var(--text3)", "The tuning must match the recipient's installed hardware"));
      // A consumable takes its prose from the gear catalog rather than carrying
      // a second copy of it here.
      var summary = o.summary || "";
      if (o.itemName && EN.engine && EN.engine.catalogItem) {
        var it = EN.engine.catalogItem(o.itemName);
        if (it) summary = it.desc || it.effect || summary;
      }
      kids.push(el("div.feature", { style: { borderLeftColor: "var(--success)" } }, [
        el("h4", null, [
          el("span", { text: o.name }),
          el("span", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [statusRemoveBtn(o.key)])
        ]),
        el("div.row.wrap", { style: { gap: "5px", margin: "4px 0" } }, chips),
        el("p.help", { style: { margin: 0, color: "var(--text2)" }, text: summary }),
        o.endsOn ? el("p.help", { style: { margin: "3px 0 0" }, html: "<span style='color:var(--success)'>✓ Ends:</span> " + o.endsOn }) : null
      ]));
    });
    return kids;
  }

  /* How many Status Changes the hazard side is contributing to the panel badge.
     Applied, not merely running: an applied deprivation track that has not
     crossed its threshold yet is still a thing on the sheet the player put
     there, and the badge should say so. Drowning is counted with the
     conditions, not here, because that is where it now lives. */
  function hazardCount(hzd) {
    if (!hzd) return 0;
    return hzd.exposures.length
         + hzd.deprivation.filter(function (r) { return r.applied; }).length
         + hzd.breath.filter(function (b) { return b.kind === "vacuum" && b.applied; }).length
         + (hzd.caustic && hzd.caustic.applied ? 1 : 0);
  }

  /* ---- the writes. Each one touches exactly the row it names. ---------- */
  function exposureTick(row, fx) {
    // A Rebreather covering thin air means no save at all: the interval simply
    // burns the hour down. The clock starts when the hour runs out.
    if (row.shielded) {
      var left = 0;
      store.update(function (c) {
        var ex = ((c.hazards || {}).exposures || {})[row.id];
        if (ex) { ex.minutes = (ex.minutes | 0) + row.intervalMinutes; ex.clockMinutes = (ex.clockMinutes | 0) + row.intervalMinutes; }
        c.hazards.rebreatherMinutes = left = Math.max(0, (c.hazards.rebreatherMinutes | 0) - row.intervalMinutes);
      });
      toast(row.intervalMinutes + " min of thin air passes with no save; the " + row.shieldFrom + " is covering you. "
        + (left > 0 ? left + " min of cover left." : "The cover is spent; the clock starts now at DC " + row.dc + "."));
      return;
    }
    var r = hazardSave(row, row.dc, fx);
    var gained = 0, capped = false;
    store.update(function (c) {
      var ex = ((c.hazards || {}).exposures || {})[row.id];
      if (!ex) return;
      ex.saves = (ex.saves | 0) + 1;                       // THIS row's counter, and only this one
      ex.minutes = (ex.minutes | 0) + row.intervalMinutes;
      if (r.pass) { ex.clockMinutes = 0; return; }         // success: the clock restarts, the DC does not
      ex.clockMinutes = (ex.clockMinutes | 0) + row.intervalMinutes;
      if (row.noFatigue) return;
      gained = gainFatigue(c, 1);
      capped = gained === 0;
      ex.fatigue = (ex.fatigue | 0) + gained;
      // Thin-air Fatigue is attributed to the CHARACTER, not to this row, so
      // the attribution survives the row and does not outlive the Fatigue.
      // ex.fatigue stays as this row's own tally for its chip; it is no longer
      // what the Long Rest lock reads.
      if (ex.type === "thinair" && gained) {
        c.hazards.thinAirFatigue = Math.max(0, c.hazards.thinAirFatigue | 0) + gained;
      }
    });
    var tail = r.pass ? " No effect; the clock restarts, the DC does not. Next save DC " + row.nextDC + "."
      : row.noFatigue ? (" " + row.noFatigueFrom + " refuses the Fatigue."
          + (row.lethalDamage ? " Lethal severity: still take " + row.lethalDamage.dice + " " + row.lethalDamage.type + "." : "")
          + " Next save DC " + row.nextDC + ".")
      : capped ? " Fatigue is already at 6 (Helpless)."
      : (" +1 level of Fatigue." + (row.lethalDamage ? " Lethal severity: also take " + row.lethalDamage.dice + " " + row.lethalDamage.type + "." : "")
         + " Next save DC " + row.nextDC + ".");
    toast(row.typeName + " " + rollText(r) + "." + tail);
  }
  function exposureLeave(row) {
    store.update(function (c) {
      var m = (c.hazards || {}).exposures;
      if (m) delete m[row.id];
    });
    // deleting the row IS the reset: the escalating DC lived nowhere else.
    // The thin-air ATTRIBUTION is not in the row, so leaving does not launder
    // it. Descending suspends the lock; climbing back up re-applies it to the
    // same levels, because the count lives on the character.
    var stillUp = Object.keys(((store.active() || {}).hazards || {}).exposures || {}).some(function (id) {
      var ex = store.active().hazards.exposures[id];
      return ex && ex.type === "thinair";
    });
    toast("Left the " + row.typeName + " exposure. Clock and DC both reset; a new exposure starts again at DC "
      + EN.hazards.exposure.baseDC + ". Fatigue already gained stays and comes off by the normal Fatigue rules."
      + (row.lockedFatigue && !stillUp
          ? " You are off the altitude, so its " + row.lockedFatigue + " level(s) of thin-air Fatigue are no longer locked; going back up locks them again."
          : row.lockedFatigue ? " Another thin-air exposure is still running, so those levels stay locked." : ""));
  }
  function depDay(row, delta) {
    store.update(function (c) {
      var t = ((c.hazards || {}).deprivation || {})[row.track];
      if (!t) return;
      var was = row.crossed;
      t.days = Math.max(0, (t.days | 0) + delta);
      /* Dropping back below the threshold ENDS the exposure, and leaving an
         exposure resets both the clock and the DC. An exposure row cannot get
         this wrong because LEAVE deletes it and the DC lived nowhere else; a
         deprivation track has no row to delete, so stepping the days down was
         leaving `saves` in place and a fresh thirst resumed at DC 16 instead of
         10. Stepping back down is the natural gesture for "I got a drink
         yesterday", so this cannot be left to remembering RESET. Fatigue
         already stacked is untouched, exactly as it is for an exposure. */
      if (was && t.days < row.thresholdDays) { t.saves = 0; t.clockMinutes = 0; }
    });
  }
  function depTick(row, fx) {
    var r = hazardSave(row, row.dc, fx);
    var gained = 0;
    store.update(function (c) {
      var t = ((c.hazards || {}).deprivation || {})[row.track];
      if (!t) return;
      t.saves = (t.saves | 0) + 1;                          // this track's own counter; the other two do not move
      if (r.pass) return;
      gained = gainFatigue(c, 1);
      t.fatigue = (t.fatigue | 0) + gained;                 // and its own Fatigue tally
    });
    toast(row.trackName + " " + rollText(r) + "." + (r.pass ? " No effect." : gained ? " +1 level of Fatigue." : " Fatigue is already at 6 (Helpless).")
      + " Next save DC " + row.nextDC + ".");
  }
  function depReset(row) {
    store.update(function (c) {
      var t = ((c.hazards || {}).deprivation || {})[row.track];
      if (t) { t.days = 0; t.saves = 0; t.fatigue = 0; }
    });
    toast(row.trackName + " clock and DC reset. Fatigue already gained stays.");
  }
  function breathStart(b) {
    store.update(function (c) {
      var s = ((c.hazards || {}).breath || {})[b.kind];
      if (s) { s.active = true; s.rounds = 0; s.saves = 0; }
    });
    toast(b.name + " begins. Breath held for " + b.holdRounds + " rounds ("
      + (b.holdFromGrant ? b.breathFrom : "your Body score") + "), then Body Save DC "
      + EN.hazards.breath.dc + ", +" + EN.hazards.breath.step + " each round.");
  }
  function breathEnd(b) {
    store.update(function (c) {
      var s = ((c.hazards || {}).breath || {})[b.kind];
      if (s) { s.active = false; s.rounds = 0; s.saves = 0; }
    });
    toast(b.name + " ends. " + b.ends);
  }
  function breathTick(b, fx, d) {
    var holding = b.holding > 0;
    var r = holding ? null : hazardSave(b, b.dc, fx);
    var wounds = null, dead = false, ko = false;
    store.update(function (c) {
      var s = ((c.hazards || {}).breath || {})[b.kind];
      if (!s) return;
      s.rounds = (s.rounds | 0) + 1;
      if (holding) return;
      s.saves = (s.saves | 0) + 1;                          // this exposure's own counter
      if (r.pass) return;
      var st = state(c, d);
      wounds = Math.max(0, st.wounds - b.woundsOnFail);
      c.wounds.current = wounds;
      if (wounds <= 0) dead = true;
      else if (wounds <= b.halfWounds) { ko = true; if ((c.conditions || []).indexOf("Unconscious") === -1) (c.conditions = c.conditions || []).push("Unconscious"); }
    });
    var rider = b.everyRoundDamage ? " Every round regardless of the save: " + b.everyRoundDamage.dice + " " + b.everyRoundDamage.type + "." : "";
    if (holding) { toast(b.name + " round " + (b.rounds + 1) + ": still holding (" + Math.max(0, b.holding - 1) + " of " + b.holdRounds + " left)." + rider); return; }
    toast(b.name + " " + rollText(r) + "." + (r.pass ? "" : " Take " + b.woundsOnFail + " Wound.")
      + (dead ? " Wounds reduced to 0 while exposed: you die." : ko ? " At or below half Wounds: you also fall Unconscious." : "")
      + rider + " Next save DC " + b.nextDC + ".");
  }
  function causticToggle(cz) {
    var wasInside = cz.inside;
    store.update(function (c) {
      var q = (c.hazards || {}).caustic; if (!q) return;
      if (q.inside) { q.inside = false; q.lingering = true; }   // the residue comes out with you
      else q.inside = true;
    });
    toast(wasInside ? "Stepped out. The residue comes with you: it keeps burning until washed off."
                    : "Stepped into it. 1d6 Acid at the end of each turn spent in it.");
  }
  function causticTurn(cz) {
    store.update(function (c) {
      var q = (c.hazards || {}).caustic; if (!q) return;
      q.sceneTicks = (q.sceneTicks | 0) + 1;    // turns in it, this scene; display only
    });
    toast(cz.insideDamage ? (cz.insideDamage.dice + " " + cz.insideDamage.type + " at the end of this turn.")
                          : ("No damage: " + cz.stoppedBy + "."));
  }
  /* A full scene of exposure degrades unsealed armor by 1 DR, and it goes through
     EN.engine.applyArmorDamage, the ONE writer, against the ARMOR ENTRY. So two
     identical suits cannot share it, a re-bought suit arrives at full DR, and the
     loss shows up everywhere DR shows up rather than in a ledger of its own.

     This used to write a parallel ch.hazards.caustic.armorDR and hand the loss to
     EN.armorRepair.applyDegradation if that module existed. It never did: Armor
     Repair merged as EN.crafting.armorRepair plus the engine's resolver and
     writer, so the hook could not fire and the rule was inert on a build that had
     everything it needed. The ledger is retired in migrate().

     Two consequences worth stating rather than discovering. The quality edge
     applies here like anywhere else, so a freshly repaired suit shrugs off one
     scene and says so; and "minimum 0" needs no enforcement of its own, because
     the writer clamps to [0, base] by construction. */
  function causticScene(cz) {
    var dg = cz.degradation, rule = cz.degradationRule;
    if (!dg.exposed || !dg.armorKey) return;
    var res = null;
    store.update(function (c) {
      var q = (c.hazards || {}).caustic; if (q) q.sceneTicks = 0;
      res = eng.applyArmorDamage(c, dg.armorKey, rule.drLost);
    });
    if (!res) return;
    if (res.absorbed) { toast("A full scene in it, and " + dg.armor + " holds: the freshly seated plate takes the corrosion instead. No DR lost."); return; }
    toast("A full scene in it: " + dg.armor + " is down to " + res.current + " of " + res.base + " DR"
      + (res.breached ? ", breached. Rebuilding it is a full Project on the Impact Table."
                      : ", until repaired during " + rule.repairedBy + " on the Impact Table."));
  }
  function causticWash() {
    store.update(function (c) { var q = (c.hazards || {}).caustic; if (q) q.lingering = false; });
    toast("Washed off (an Action, and something to wash with). The lingering Acid stops.");
  }
  /* "Until repaired during Downtime" is the Impact Table's job now, and it is
     priced there: a shop lane, a bench Project, or a rebuild at 0 DR. This used to
     be a free REPAIR button that deleted the ledger row, which was the only thing
     available while the loss was a pending number nothing defended with. Sending
     the player to the lanes is the rule the caustic entry has always pointed at.
     A misclick is still free: the `↶ UNDO` beside the DR track on both the Block
     row and the Impact Table gives the point back. */
  function causticOpenRepair() {
    if (EN.inventoryView.openBench) EN.inventoryView.openBench("armor");
    EN.app.gotoTab("gear");
  }

  /* ---------- the tabbed Freelancer Actions panel ----------
     One play-facing record with five tabs:
       Abilities  active, spendable, triggerable things (resource abilities + active features)
       Features   "what does my character have": passive computed features + manual GM/player entries
       Weapons    equipped-weapon attacks (unchanged behavior; pulled from the Inventory stash)
       Loadout    a filtered view of Inventory: what's carried / worn / equipped for the scene
       Notes      a freeform field (shared with the #PRINT Identity notes)
     DEFEND is intentionally NOT a tab; it lives in its own always-visible section. */
  var _panelTab = "all";   // the panel opens on All (19 Nov 2026, the author's call): Weapons, Abilities and Features in one scroll
  var _featShowHidden = false;    // reveal computed features the player has hidden

  /* resource features that bundle several abilities (Moxie Gambits, Overdrive Maneuvers, Triage
     Protocols, ...) are broken out into their own rows, each tagged with its resource cost chip,
     instead of one wall of text. The list is the class's own resource.abilities. */
  function shortAction(a) {
    if (!a) return "";
    if (/^Action$/i.test(a)) return "Action";
    return a.replace(/\s*Action$/i, "").trim() || a;
  }
  // build { <resourceName>: { subs:[{name, action, cost, text}] } } for the active character
  function resourceExpansion(ch, d) {
    var out = {};
    if (!d || !d.resource || !d.resource.name) return out;
    // only classes whose resource carries a structured ability list get expanded (not Shaper).
    // Always expand when the list exists, even to zero rows, so the foundational feature's wall
    // of text is replaced by the chosen abilities (none until the player picks any).
    if (!eng.resourceAbilities || !eng.resourceAbilities(ch).length) return out;
    var abil = eng.chosenResourceAbilities ? eng.chosenResourceAbilities(ch) : [];
    out[d.resource.name] = { subs: abil.map(function (a) {
      return { key: a.key || null, name: a.name, action: shortAction(a.action), cost: a.cost, costVariable: !!a.costVariable, text: a.text };
    }) };
    return out;
  }
  function actionCost(text) {
    /* The book bolds its action types, and a markdown bold is invisible to a plain-text
       regex: "as an **Action**" does not contain "as an Action". That silently classified 22
       abilities as Passive while they cost an Action, Kill Code and Biological Meltdown among
       them, in all three renderers at once. Emphasis is stripped before matching rather than
       widening ten alternatives to tolerate asterisks, which would have to be repeated for
       every future phrasing. Measured over all 768 catalogue entries: this flips exactly those
       22 from Passive to Action and moves nothing else, in either classifier, so it cannot
       introduce a false positive. Removing characters can only make more text match, never
       less. The neighbouring readers of the same prose, isLimited, parseUses, costTag and the
       per-turn cadence, were measured on the same 768 and are untouched by bolding today; they
       are deliberately left alone rather than normalised on principle. */
    text = String(text || "").replace(/\*/g, "");
    if (/Impulse Action/i.test(text)) return "Impulse";
    if (/Swift Action/i.test(text)) return "Swift";
    if (/Free Action/i.test(text)) return "Free";
    if (/Complex Action/i.test(text)) return "Complex";
    /* "takes an Action" is Close-Quarters Brawler's pin (28 September wording); measured over the catalogue it flips that one talent and nothing else. */
    if (/as an Action|use your Action|takes an Action|spend (an|your) Action|standard Action|as a single Action|take the Attack Action/i.test(text)) return "Action";
    if (/Special Action/i.test(text)) return "Special";
    return "Passive";
  }
  function isLimited(text) {
    return /once per|per Long Rest|per Short Rest|per Encounter|number of times equal|per scene|per turn/i.test(text || "");
  }
  /* An unlocked Talent Upgrade restates or moves the limit ("twice per Long Rest" over the
     base "once per Long Rest"; "now refreshes on a Short Rest"), so the Upgrade is read first
     and the base text is the fallback. A text with no unlocked Upgrade reads exactly as before.
     The same wrapper sits in combat.js, printsheet.js and pdfexport.js. */
  function parseUses(text, d) {
    var ui = String(text || "").indexOf("**Upgrade (unlocked):**");
    if (ui < 0) return parseUsesIn(text, d);
    var base = parseUsesIn(text.slice(0, ui), d), up = text.slice(ui);
    var direct = parseUsesIn(up, d);
    if (direct) return direct;
    var m = base && up.match(/refreshes on a (Long|Short) Rest/i);
    if (m) return { max: base.max, recharge: m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase() + " Rest" };
    return base;
  }
  /* parse "uses per rest" specs out of feature text; covers every phrasing in the data:
     "a number of times/uses equal to your Caliber per Long/Short Rest", "a number of times
     per X equal to your Caliber", "once/twice/N times per Long Rest/Short Rest/Encounter/scene".
      "combat encounter" is accepted as a spelling of Encounter; one entry writes it long. */
  function parseUsesIn(text, d) {
    if (!text) return null;
    var t = text.replace(/\s+/g, " ");
    var m;
    if ((m = t.match(/number of (?:times|uses)(?:[^.]{0,60}?)equal to your Caliber per (Long|Short) Rest/i)))
      return { max: d.caliber, recharge: cap(m[1]) + " Rest" };
    if ((m = t.match(/number of (?:times|uses) per (Long|Short) Rest equal to your Caliber/i)))
      return { max: d.caliber, recharge: cap(m[1]) + " Rest" };
    if (/number of (?:times|uses) per Encounter equal to your Caliber/i.test(t))
      return { max: d.caliber, recharge: "Encounter" };
    if ((m = t.match(/\b(once|twice|(\d+) times) per (?:combat )?(Long Rest|Short Rest|Encounter|scene)\b/i))) {
      var max = m[2] ? Number(m[2]) : (/twice/i.test(m[1]) ? 2 : 1);
      var r = m[3].toLowerCase();
      return { max: max, recharge: r === "scene" ? "Scene" : r === "encounter" ? "Encounter" : cap(r.split(" ")[0]) + " Rest" };
    }
    return null;
    function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); }
  }
  var COST_COLOR = { Action: "var(--accent)", Swift: "var(--gold)", Impulse: "var(--flow)", Free: "var(--success)", Active: "var(--accent)", Passive: "var(--text3)", Complex: "var(--ember)", Special: "var(--gold)" };
  /* each action-type chip peeks its Action Economy entry. Passive is one of the Special
     Action's kinds (its "Passive Special" line); Active names no action type, so it stays a plain chip. */
  var COST_ANCHOR = { Action: "ref-actions/action", Swift: "ref-actions/swift-action", Impulse: "ref-actions/impulse-action",
                      Free: "ref-actions/free-action", Complex: "ref-actions/complex-action", Special: "ref-actions/special-action",
                      Passive: "ref-actions/passive-special" };
  /* class-resource identity colors; the resource bar + count tint to match its fuel */
  var RESOURCE_COLOR = {
    // each class's main colour (the author's pairs, 3 Nov 2026; theme.css, which also darkens them on a light skin)
    Bandwidth: "var(--c-codebreaker)",
    Overdrive: "var(--c-fury)",
    Leverage:  "var(--c-hustler)",
    Discipline: "var(--c-operator)",
    Moxie:     "var(--c-scoundrel)",
    Flow:      "var(--c-shaper)",
    Triage:    "var(--c-stitcher)"
  };
  function resourceColor(name) { return RESOURCE_COLOR[name] || "var(--accent)"; }
  /* MAXIMUM OVERDRIVE (Fury Level 9, the October re-theme): "you immediately gain 1 Overdrive.
     This can take you past your maximum Overdrive. Any Overdrive above your maximum Overdrive is
     lost when the encounter ends." So for a Level 9+ Fury, and for this feature only, the pool
     is not clamped to its maximum: the sheet's own + still stops there, every other source does
     too. The once-per-round Wound trigger is ch.resources.maxOdWound, cleared by NEW ROUND, by
     END ENCOUNTER (which also sheds the overflow), and by a rest. */
  function maxOverdriveOn(ch) { return !!ch && ch["class"] === "fury" && (ch.level || 1) >= 9; }
  /* Gain 1 Overdrive from Maximum Overdrive, past the maximum if need be. fromWound is the
     once-per-round trigger (an Enemy's attack dealt you Wound damage); a Natural 20 has no limit.
     The pool's buttons, the roll tray's Natural 20 offer and the Wound prompt's offer all land here. */
  function maxOverdriveGain(fromWound) {
    var ch0 = store.active();
    if (!maxOverdriveOn(ch0)) return false;
    if (fromWound && ch0.resources && ch0.resources.maxOdWound) return false;
    var d0 = eng.derive(ch0);
    if (!d0.resource) return false;
    var nm = d0.resource.name, mx = d0.resource.max;
    store.update(function (c) {
      c.resources = c.resources || {}; c.resources.current = c.resources.current || {};
      var cur = c.resources.current[nm]; if (cur == null) cur = mx;
      c.resources.current[nm] = Math.max(0, cur) + 1;
      if (fromWound) c.resources.maxOdWound = true;
    });
    return true;
  }
  /* WEAPON JAM (a standard rule since the 13 Dec 2026 books; it was optional before). "On a Natural 1
     with a firearm, the weapon Jams. A Jammed weapon can't fire until cleared with a Swift Action.
     Reliable ignores this (a Natural 1 is a simple miss). Crew Served weapons are cleared
     automatically by the loader." The roll tray marks the weapon Jammed when it settles on a 1.
     A Jammed weapon is ch.weaponJams[its piece key]; it can't fire until CLEAR. The Settings switch
     stays for a table that wants to drop it: with the rule off nothing Jams and a stored Jam blocks nothing. */
  function jamOn(ch) { return !(EN.launch && EN.launch.rule) || EN.launch.rule("weaponJam", ch); }
  // Reliable ignores the rule (a Natural 1 is a simple miss); a Crew Served weapon's loader clears a Jam at once
  function jamExempt(traits) {
    return (traits || []).some(function (t) { return /^(Reliable|Crew Served)\b/.test(t); });
  }
  function jamKeyOf(key, name) { return key || name; }
  function isJammed(ch, key) { return jamOn(ch) && !!(ch && ch.weaponJams && ch.weaponJams[key]); }
  function setJammed(key, on) {
    store.update(function (c) {
      c.weaponJams = c.weaponJams || {};
      if (on) c.weaponJams[key] = true; else delete c.weaponJams[key];
    });
  }
  var SPITE_KEY = "fury.maneuver.spite";

  /* ---- The Trauma Rig as an OBJECT. Anyone can buy one, so this block is not
     Stitcher-only: it renders off d.rig, which the engine derives for every class.
     The Triage Save DC, the Triage pool and the Scrap Rig's Protocol penalties are the
     class resource's business and are rendered separately, next to the pool.

     The counterpart of the #GRID tab's Rig panel, and built the same way: a picker
     over the Trauma Rigs the character actually OWNS (one option per equipment entry,
     so two Rigs of one tier are two options), the tier's derived numbers, its
     accumulated traits, and the System Integrity of the #GRID node the Rig projects.
     Every value comes off d.rig, which reads the tier row; nothing is recalculated here,
     and in particular the picker's SELECTION is the engine's resolved d.rig.rigKey rather
     than a second reading of raw storage, so what the picker shows is always the Rig the
     rest of the sheet is using. It takes only the DERIVED record, deliberately: with no
     ch in scope it cannot grow a second reading of raw storage again. */
  /* Collapsible header for the two device cards, plus the one thing worth keeping visible
     when they are shut. Of everything on those cards only Integrity moves during play: the
     picker, the chips, the traits and the next rung are all reference you read once. So the
     compact state is header + Integrity + bar, and at a glance you can still see a deck or a
     Rig walking toward Bricked without opening anything.

     Collapsed by default, matching every other collapsible panel in the app. State lives in
     the same _open map the rest of this view uses, so it survives a re-render and resets on
     reload like the others. */
  function deviceHeader(key, title, tierLabel) {
    var open = !!_open[key];
    return el("div.section-title.clickable.device-head", {
      title: open ? "Collapse: keep only the Integrity readout"
                  : "Expand: picker, chips, traits and upgrade price",
      style: { margin: "12px 0 4px", cursor: "pointer" },
      onclick: function () { _open[key] = !open; EN.app.render(); }
    }, [
      /* The caret trails the name, which is now the rule for every collapse caret in the app: it
         is a state readout, not a bullet, so it belongs where the eye lands after reading the
         thing it describes. This head moved first, in the device-header pass; twenty-two
         followed. The exceptions are the eight .section-title rows whose caret sits at the far
         right past a flex:1 rule line, which trail the name too, just not snug against it. */
      document.createTextNode(title),
      el("span.collapse-caret", { text: open ? "\u25be" : "\u25b8" }),
      el("span.line"),
      el("span.mono", { style: { fontSize: "10px", color: "var(--text3)" }, text: tierLabel }),
      // names what a tap will do, because a caret on its own is not an instruction
      el("span.dev-toggle", { text: open ? "COLLAPSE" : "EXPAND" })
    ]);
  }
  // The Integrity readout shared by both cards' compact and open states, so the two can never
  // disagree about what "Bricked" looks like. Controls are passed in, and omitted when shut.
  function integrityBlock(label, cur, maxInt, bricked, controls) {
    return el("div", { style: { marginTop: "8px" } }, [
      el("div.row.between", { style: { alignItems: "baseline" } }, [
        el("span", { style: { fontFamily: "var(--disp)", fontSize: "10px", letterSpacing: ".12em", color: "var(--text3)" }, text: label }),
        el("span.mono", { style: { fontSize: "13px", color: bricked ? "var(--danger)" : "var(--text2)" },
                          text: bricked ? "BRICKED" : cur + " / " + maxInt })
      ]),
      bar(cur, maxInt, bricked ? "var(--danger)" : "var(--success)"),
      controls || null
    ]);
  }

  /* The Smartdeck's Freelancer-tab card, the exact counterpart to traumaRigKids below, and
     placed by the same rule: a device that IS your class's hardware belongs inside your class
     resource card, and a device you merely own stands on its own.

         Codebreaker  -> folded into the Bandwidth resource card (Bandwidth IS the deck's output)
         anyone else  -> its own block, the way a Trauma Rig sits for a non-Stitcher
         Stitcher     -> the mirror image: the Rig folds in, the deck stands alone

     Selection and Integrity both delegate to EN.gridView, which owns those writes. Changing
     tier zeroes damage and prunes mods that no longer fit the smaller slot count, and Integrity
     is stored as damage TAKEN rather than remaining, so neither is re-implemented here. This
     card deliberately omits the Bandwidth track, the Links and the cipher list: the first is
     the resource card it sits inside, and the other two are the #GRID tab's job. */
  /* The Smartdeck as it reads on the Freelancer tab: ONE contained card holding the deck and
     the Bandwidth it produces. Those were two separate stacks with their own spacing, which
     read as two unrelated things parked next to each other.

     This is deliberately thinner than the #GRID tab's panel. It carries what a Codebreaker
     touches mid-turn, the two live numbers and their controls, so simple play needs no tab
     hop. Device Bonus, Mod Slots, traits and the upgrade price are all reference and live on
     #GRID, which is the tab for when you need the full picture.

     resKids is the class resource's own rows, handed in by the caller so the pool renders
     INSIDE this card rather than below it. It stays visible when the card is collapsed:
     Bandwidth is spent every turn, and hiding it behind a toggle would defeat the point. */
  function smartdeckKids(d, ch, resKids) {
    var gd = d.grid || {}, deck = gd.deck;
    var gv = EN.gridView || {};
    var od = gv.ownedRigRows ? gv.ownedRigRows(ch) : { smartdecks: [], buddies: [], all: [] };
    var _openKey = "fl-smartdeck", _isOpen = !!_open[_openKey];
    var body = [];

    body.push(deviceHeader(_openKey, "Smartdeck",
      deck ? (deck.tier + " \u00b7 " + (deck.type === "buddy" ? "B&E Buddy" : "Smartdeck")).toUpperCase() : "NONE JACKED IN"));

    if (!deck) {
      body.push(el("p.help", { style: { margin: "2px 0 6px", fontSize: "10.5px" },
        text: "No rig jacked in. A Codebreaker runs a Smartdeck as a Power User; anyone else can crack low-tier Nodes with a B&E Buddy." }));
      body.push(el("div.row.wrap", { style: { gap: "8px", alignItems: "center" } }, [
        el("button.btn.sm", { style: { color: "var(--flow)", borderColor: "var(--flow)" },
          title: (od.all || []).length ? "Open the Stash and jack a deck in" : "Nothing to jack in yet; buy a rig first",
          onclick: function () { if (EN.inventoryView.openStash) EN.inventoryView.openStash("Smartdecks & B&E Buddies"); EN.app.gotoTab("gear"); } },
          (od.all || []).length ? "\u21d2 EQUIP ONE IN STASH" : "\u21d2 BUY ONE IN THE MARKET")
      ]));
      (resKids || []).forEach(function (k) { body.push(k); });
      return [el("div.device-card", null, body)];
    }

    // name and the two facts that decide what you can run, mirroring the #GRID header line
    body.push(el("div.dev-line", null, [
      el("span.dev-name", { text: deck.tier + " " + (deck.type === "buddy" ? "B&E Buddy" : "Smartdeck") }),
      el("span.chip", { style: { fontSize: "9.5px", color: "var(--gold)", borderColor: "var(--gold)" },
        title: "Power Users run the full cipher library; Standard Users are limited to a Buddy's baked-in suite" }, String(gd.userType || "").toUpperCase()),
      deck.maxComplexity != null ? el("span.chip", { style: { fontSize: "9.5px", color: "var(--flow)", borderColor: "var(--flow)" },
        title: "Runs ciphers up to this Complexity" }, "\u2264 CX " + deck.maxComplexity) : null
    ]));

    var _maxInt = deck.maxIntegrity, _spent = deck.spent, _cur = deck.integrity, _bricked = deck.bricked;
    var amt = el("input", { type: "number", value: "1", min: "1",
      style: { width: "44px", fontSize: "12px", textAlign: "center", padding: "3px 4px" } });
    function shiftDeck(sign) {
      var n = Math.max(1, parseInt(amt.value, 10) || 1);
      if (gv.shiftDeckIntegrity) gv.shiftDeckIntegrity(sign * n, _maxInt, deck.key);
    }
    var controls = _isOpen ? el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginTop: "5px" } }, [
      amt,
      el("button.btn.sm", { disabled: _bricked, title: "Subtract this much Integrity",
        style: { color: "var(--danger)", borderColor: "var(--danger)" }, onclick: function () { shiftDeck(1); } }, "\u2212 DAMAGE"),
      el("button.btn.sm", { disabled: _spent <= 0, title: "Restore this much Integrity",
        onclick: function () { shiftDeck(-1); } }, "+ REPAIR"),
      _spent > 0 ? el("button.btn.sm", { style: { color: "var(--text2)" },
        onclick: function () { if (gv.repairDeckFully) gv.repairDeckFully(deck.key); toast("Smartdeck restored to full Integrity."); } }, "\u27f3 FULL") : null
    ]) : null;
    var meter = integrityBlock("SYSTEM INTEGRITY", _cur, _maxInt, _bricked, controls);
    meter.className = "dev-meter";
    body.push(meter);

    // the pool the deck produces, inside the same card
    (resKids || []).forEach(function (k) { body.push(k); });
    return [el("div.device-card", null, body)];
  }

  function traumaRigKids(d, resKids) {
    var t = d.rig, T = EN.traumaRigs || {}, tiers = T.tiers || [];
    // a Stitcher's own rig wears the class; anyone else's is just a piece of gear
    var mint = d.triage ? resourceColor("Triage") : "#2FE6A6";
    var owned = t.ownedRigs || [];
    // The Scrap Rig is a Stitcher's Long Rest fallback for running Protocols, so only a
    // Stitcher is offered it; everyone else picks from the Rigs they own or none.
    var isStitcher = !!d.triage;
    var kids = [];

    var _openKey = "fl-traumarig", _isOpen = !!_open[_openKey];

    kids.push(deviceHeader(_openKey, isStitcher ? "Triage Rig" : "Trauma Rig", t.scrapRig ? "SCRAP RIG" : (t.rigLabel || "NONE EQUIPPED").toUpperCase()));

    // COMPACT: only Integrity moves in play, so that is all the shut card keeps. A Rig with
    // no tier projects no node, so there is no Integrity to show.
    if (!_isOpen) {
      if (t.rigTier) kids.push(integrityBlock("RIG INTEGRITY", t.integrity, t.maxIntegrity, t.bricked, null));
      (resKids || []).forEach(function (k) { kids.push(k); });
      return [el("div.device-card", null, kids)];
    }

    /* No picker here any more: a Rig goes live because you pressed WEAR on its Stash row.

       The SCRAP RIG stays, though, and it is not a picker. It is a Stitcher improvising with
       no hardware, so it owns no equipment entry and cannot have a Stash row without inventing
       a fake entry key, which the entry-identity rule forbids. Note the exclusion runs one way
       only: equipping a real Rig clears scrap (in the engine's EQUIP_SLOTS), but taking a Rig
       off does NOT set it, because "no Rig" and "improvised Rig" are different states and the
       Stash cannot know which one was meant. */
    kids.push(el("div.row.wrap", { style: { gap: "8px", alignItems: "center", marginTop: "2px" } }, [
      // Same rule as the deck. The Scrap Rig toggle below is NOT gated: it is a Stitcher state,
      // not a picker, and staying reachable while a real Rig is worn is the point of it.
      t.rigTier ? null : el("button.btn.sm", { style: { color: "var(--flow)", borderColor: "var(--flow)" },
        title: owned.length ? "Open the Stash and wear a " + (isStitcher ? "Triage" : "Trauma") + " Rig" : "Nothing to wear yet; buy a Rig first",
        onclick: function () { if (EN.inventoryView.openStash) EN.inventoryView.openStash("Trauma Rigs"); EN.app.gotoTab("gear"); } },
        owned.length ? "⇒ EQUIP ONE IN STASH" : "⇒ BUY ONE IN THE MARKET"),
      isStitcher ? el("button.btn.sm" + (t.scrapRig ? ".primary" : ""), {
        title: t.scrapRig ? "Stop improvising" : "Improvise a Rig from scrap: Output Bonus +0, and Snag on all Triage healing and attack rolls",
        style: t.scrapRig ? null : { color: "var(--text2)" },
        onclick: function () {
          var on = !t.scrapRig;
          store.update(function (c) { c.rig = c.rig || {}; c.rig.scrap = on; if (on) c.rig.key = null; });
          toast(on ? "Scrap Rig cobbled together." : "Scrap Rig set aside.");
        } }, t.scrapRig ? "✓ SCRAP RIG" : "COBBLE A SCRAP RIG") : null
    ]));

    if (!t.rigTier) {
      kids.push(el("p.help", { style: { margin: "4px 0 0", fontSize: "10.5px" },
        text: t.scrapRig ? (T.scrapRig || "")
          : "No Rig equipped, so Output Bonus is +0. " + (isStitcher ? (T.startingRig || "")
            : "Anyone can buy a Trauma Rig; running Triage Protocols through one is the Stitcher's trade.") }));
      (resKids || []).forEach(function (k) { kids.push(k); });
      return [el("div.device-card", null, kids)];
    }

    // the tier's derived numbers: Output Bonus, Mod Slots (= Tier), the node it projects
    kids.push(el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginTop: "6px" } }, [
      el("span.chip", { style: { fontSize: "9.5px", color: mint, borderColor: mint }, title: T.outputBonusNote || "" },
        "OUTPUT " + (t.outputBonus >= 0 ? "+" : "") + t.outputBonus),
      el("span.chip", { style: { fontSize: "9.5px", color: "var(--accent)", borderColor: "var(--accent)" }, title: T.modSlotNote || "" },
        "MOD SLOTS " + t.modSlots + " / TIER " + t.rigTierIndex),
      t.medkitGrade ? el("span.chip", { style: { fontSize: "9.5px", color: "var(--success)", borderColor: "var(--success)" },
        title: T.medicalBaseline || "" }, "COUNTS AS " + t.medkitGrade.toUpperCase()) : null,
      t.nodeTier ? el("span.chip", { style: { fontSize: "9.5px", color: "var(--bw)", borderColor: "var(--bw)" },
        title: T.integrityNote || "" }, "#GRID NODE " + t.nodeTier.toUpperCase()) : null
    ]));

    // System Integrity of the projected node, tracked the way a Smartdeck's is
    var maxInt = t.maxIntegrity, cur = t.integrity, bricked = t.bricked;
    var amt = el("input.mono", { type: "number", min: "1", value: "1", title: "Amount of Integrity to subtract or restore",
      style: { width: "54px", textAlign: "center", padding: "4px 6px" } });
    // Damage is written under the live Rig's own ENTRY key and accumulates from the
    // DERIVED spend, so it lands on this object and nothing else: no other Rig's total
    // moves, and a Rig that leaves the stash takes its damage out of play with it.
    function shift(sign) {
      var n = Math.max(1, parseInt(amt.value, 10) || 1);
      var key = t.rigKey, base = t.integritySpent;
      if (!key) return;
      store.update(function (c) {
        c.rig = c.rig || {}; c.rig.hp = c.rig.hp || {};
        var v = eng.clamp(base + sign * n, 0, maxInt);
        if (v > 0) c.rig.hp[key] = v; else delete c.rig.hp[key];
      });
    }
    kids.push(integrityBlock("RIG INTEGRITY", cur, maxInt, bricked,
        el("div.row.wrap", { style: { gap: "6px", alignItems: "center" } }, [
          amt,
          el("button.btn.sm", { disabled: bricked, style: { color: "var(--danger)", borderColor: "var(--danger)" },
            title: "Subtract this much Integrity", onclick: function () { shift(1); } }, "− DAMAGE"),
          el("button.btn.sm", { disabled: t.integritySpent <= 0, title: "Restore this much Integrity",
            onclick: function () { shift(-1); } }, "+ REPAIR"),
          t.integritySpent > 0 ? el("button.btn.sm", { style: { color: "var(--text2)" },
            onclick: function () { var key = t.rigKey; store.update(function (c) { c.rig = c.rig || {}; if (c.rig.hp) delete c.rig.hp[key]; }); toast((isStitcher ? "Triage" : "Trauma") + " Rig restored to full Integrity."); } }, "⟳ FULL") : null
        ])
    ));

    // traits: this tier's own, plus every trait below it
    if (t.traits.length) {
      var defs = T.traitDefs || {};
      kids.push(el("div.row.wrap", { style: { gap: "6px", marginTop: "8px", alignItems: "center" } },
        [el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em", marginRight: "2px" }, text: "TRAITS" })].concat(
          t.traits.map(function (nm) {
            return el("span.chip", { title: defs[nm] || "", style: { fontSize: "9.5px", color: "var(--gold)", borderColor: "var(--gold)" } }, nm);
          }))));
      kids.push(el("p.help", { style: { margin: "4px 0 0", fontSize: "10.5px" }, text: T.traitNote || "" }));
    }
    // the one rung above, so an upgrade is a known price rather than a mystery
    var next = tiers.find(function (r) { return r.t === t.rigTierIndex + 1; });
    if (next) kids.push(el("p.help", { style: { margin: "2px 0 0", fontSize: "10.5px", color: "var(--text3)" },
      text: "Next rung: " + next.label + ", \u{1D4A2}" + next.price.toLocaleString() + " · +" + next.outputBonus +
            " Output · " + next.modSlots + " mod slots · adds " + next.trait + "." }));
    // the pool the Rig feeds, inside the same card
    (resKids || []).forEach(function (k) { kids.push(k); });
    return [el("div.device-card", null, kids)];
  }

  /* a resource chip like "1 MOXIE" tints to the resource named within it */
  function chipResourceColor(chip) {
    var up = String(chip || "").toUpperCase();
    var keys = Object.keys(RESOURCE_COLOR);
    for (var i = 0; i < keys.length; i++) { if (up.indexOf(keys[i].toUpperCase()) > -1) return RESOURCE_COLOR[keys[i]]; }
    return "var(--gold)";
  }
  /* The Classic and '98 ability lists carry an effect column, one word wide. Neither the word nor
     the damage expression is derivable from a catalogue entry, which holds a name, an action type,
     a cost and prose and nothing else, so both come from EN.abilityTags keyed on the exact name.
     A damage expression wins where one is recorded, because "4d6 Psychic" says more than "Combat".
     Anything unlisted falls back to the hyphen the author asked for. */
  function effectOf(name) {
    var t = (EN.abilityTags || {})[name];
    if (!t) return "-";
    return t.damage || t.tag || "-";
  }
  /* The cost column: what it takes to use the thing. The resource chip carries the spend, and
     requirements come from the catalogue where an ability has them. Joined with a middot rather
     than stacked, since this is one cell of a row. */
  function reqOf(requirements) { return requirements ? String(requirements) : ""; }
  /* What stands where the USE button would be, when an ability spends no class resource. It is a
     claim about the rules, so it is not a blanket word: of the eighteen buttonless abilities across
     the example characters three ARE capped, and those show their cap instead, so the cell never
     tells a player an ability is unlimited when it is not. The uses tracker under the card still
     carries the full wording.

     "NO LIMIT" rather than "UNLIMITED" because the sibling label is "LIMITED", and at this cell's
     9px the two differ only by a prefix; mistaking a label for its exact opposite is the worst
     thing this column could do. Not "FREE" either, which is already an action type two cells to
     the right.

     r52 (the author, 31 Oct 2026): "NO LIMIT" is retired. An ability with no stated limit is
     still once per turn, so it reads 1/TRN; an Impulse can be taken outside your own turn, so
     it reads 1/RND (once per round). */
  function cadenceLabel(cost) { return cost === "Impulse" ? "1/RND" : "1/TRN"; }
  function noUseTitle(label) {
    return label === "1/RND" ? "Once per round: an Impulse can be used outside your own turn"
         : label === "1/TRN" ? "Once per turn"
         : "Costs no class resource";
  }
  function noUseLabel(uses, limited, text, cost) {
    if (uses && uses.max) {
      var r = String(uses.recharge || "").toLowerCase();
      var shortR = r.indexOf("long") === 0 ? "LR" : r.indexOf("short") === 0 ? "SR"
                 : r.indexOf("encounter") === 0 ? "ENC" : r.indexOf("scene") === 0 ? "SCENE"
                 : (uses.recharge || "").toUpperCase();
      return uses.max + "/" + shortR;
    }
    /* A per-turn cadence is deliberately NOT run through parseUses: a pool implies a tracker
       you tick off and reset, and nobody resets a box every turn. It only wants saying, so it
       is read here and nowhere else. Safe to match on: of 518 catalogue entries none writes
       "per turn" except as "once per turn", so a damage-over-time line cannot trip it. */
    var cadence = /\bonce per (turn|round)\b/i.exec(text || "");
    if (cadence) return /^round$/i.test(cadence[1]) ? "1/RND" : "1/TRN";   // r52: the same short forms as below
    return limited ? "LIMITED" : cadenceLabel(cost);
  }
  function actionEntry(id, name, cost, src, text, limited, chip, uses, onUse, canUse, requirements) {
    var open = !!_open[id];
    var usesRow = null;
    if (uses && uses.max > 0) {
      var boxes = [];
      for (var i = 1; i <= uses.max; i++) {
        (function (i) {
          var used = i <= uses.spent;
          boxes.push(el("span", {
            title: used ? "Used, click to undo" : "Click to spend a use",
            onclick: function () { uses.onSet(i === uses.spent ? i - 1 : i); },
            style: { width: "14px", height: "14px", borderRadius: "3px", cursor: "pointer", flex: "0 0 auto",
                     border: "1px solid " + (used ? "var(--danger)" : "var(--text3)"),
                     background: used ? "var(--danger)" : "transparent",
                     boxShadow: used ? "0 0 6px var(--danger)" : "none" }
          }));
        })(i);
      }
      usesRow = el("div.row", { style: { gap: "5px", alignItems: "center", marginTop: "6px", flexWrap: "wrap" } },
        boxes.concat([el("span.help", { style: { margin: "0 0 0 3px", fontSize: "10.5px" }, text: "/ " + uses.recharge }),
          uses.spent >= uses.max ? el("span", { style: { fontFamily: "var(--mono)", fontSize: "10px", color: "var(--danger)", letterSpacing: ".08em" }, text: "EXPENDED" }) : null]));
    }
    var useBtn = onUse ? el("button", {
      title: canUse ? ("Spend " + chip + " to activate") : "Not enough " + chip,
      onclick: function (e) { e.stopPropagation(); if (canUse) onUse(); },
      style: { flex: "0 0 auto", padding: "2px 10px", fontSize: "10px",
               fontFamily: "var(--mono)", letterSpacing: ".1em",
               background: canUse ? "rgba(255,45,170,.15)" : "transparent",
               color: canUse ? "var(--flow)" : "var(--text4)",
               border: "1px solid " + (canUse ? "var(--flow)" : "var(--border2)"),
               borderRadius: "3px", cursor: canUse ? "pointer" : "default" }
    }, "USE") : null;
    /* .ab-row is the hook for the columned list Classic and '98 wear; it keeps those rules off
       every other .feature h4 in the app (features, weapons, conditions all share that shape). */
    return el("div.feature.ab-row", { style: { borderLeftColor: COST_COLOR[cost] || "var(--border2)" } }, [
      /* USE leads the row rather than trailing it: the author wants the thing you press before
         the thing you read. Two details make that hold. .feature h4 is a flex row with
         justify-content:space-between, so two children would otherwise fly to opposite ends;
         letting the name grow eats the free space instead and packs the pair left. .card-name
         is what does that growing, and its comment in theme.css carries the reasoning: the
         basis has to be 0 rather than auto, or on #GRIDroid the name drops to the next row
         whole and strands the button above it (five of eight cards at 375px, measured). */
      el("h4", { style: { cursor: "pointer" }, onclick: function () { _open[id] = !open; EN.app.render(); } }, [
        /* the USE cell is always filled: el() drops a null child, and a four-child row would
           slide every column one place left in the grid. Without a button it says what the
           ability costs you instead, which is nothing, or its limit where it has one. */
        useBtn || (function () { var lb = noUseLabel(uses, limited, text, cost);
          return el("span.ab-nouse", { title: noUseTitle(lb), text: lb }); })(),
        el("span.card-name", null, EN.ui.nameCaret(name, open)),
        el("span.ab-act", null, [cost
          ? cxChip(COST_ANCHOR[cost], cost.toUpperCase(), COST_COLOR[cost], null, { fontSize: "9.5px" })
          : el("span.ab-dash", { text: "-" })]),
        el("span.ab-eff", null, [(function () {
          var eff = effectOf(name);
          return eff === "-" ? el("span.ab-dash", { text: "-" })
            // a damage expression ("4d6 Psychic") shows its type as the icon; a one-word tag is untouched
            : EN.ui.damageText(el("span.chip", { title: "What the ability does, in a word", style: { fontSize: "9.5px" } }), eff);
        })()]),
        el("span.ab-cost", null, [
          chip ? el("span.chip", { title: "Spends the class resource", style: { fontSize: "9.5px", color: chipResourceColor(chip), borderColor: chipResourceColor(chip) }, text: chip }) : null,
          reqOf(requirements) ? el("span.ab-req", { title: "Requirements", text: reqOf(requirements) }) : null,
          (!chip && !reqOf(requirements)) ? el("span.ab-dash", { text: "-" }) : null
        ])
      ]),
      open ? el("div", null, [
        // the catalogue writes **bold** in these; plain text: printed the asterisks. ruleText keeps
        // that markup and links the rules the ability cites (Difficult Terrain, Shove, Short Rest...)
        EN.ui.ruleText(el("p", { style: { margin: "0 0 4px" } }), text || ""),
        src ? el("div", { style: { textAlign: "right", fontSize: "10px", color: "var(--text3)", fontFamily: "var(--mono)", letterSpacing: ".08em", marginTop: "6px" } }, src) : null
      ]) : null,
      usesRow
    ]);
  }
  // `extra` is an optional node that wraps onto its own line inside the same
  // bordered band as the row (the unarmed strike picker rides there).
  function attackRow(name, hit, note, color, snagWhy, onClick, extra) {
    return el("div.row.wrap", { style: { gap: "10px", alignItems: "center", padding: "8px 4px", borderBottom: "1px solid rgba(35,48,68,.5)" } }, [
      el("span", { style: { flex: 1, minWidth: "130px", fontWeight: 600 }, text: name }),
      snagWhy ? snagChip(snagWhy) : null,
      el("span.mono", { onclick: onClick || null, title: onClick ? "Tap to roll to hit" : "",
        style: { fontSize: "18px", color: color || "var(--accent)", minWidth: "48px", textAlign: "center",
          cursor: onClick ? "pointer" : "default", borderBottom: onClick ? "1px dotted currentColor" : "none" }, text: hit }),
      // a string note is plain text; an array is nodes (the unarmed strike's damage readout)
      typeof note === "string" ? el("span.help", { style: { margin: 0, flex: 2 }, text: note })
        : el("span.help", { style: { margin: 0, flex: 2 } }, note),
      extra || null
    ]);
  }

  /* ---------- unarmed strike picker ----------
     "If two replacers apply, the player chooses one per attack." The choice
     belongs to the player, so every replacer they have is listed on a STRIKE row
     and the live one is marked. The plain 1 + Body Modifier strike is one of the
     entries, because a bite or a spur kick is not always what you want to throw.
     Oomph (Unarmed) is NOT a choice, so it gets its own OOMPH row: one chip per
     source ("Knuckles +1") and a final chip spelling out the ladder walk ("Oomph +3:
     no die to 1d8"), so a player looking at 1d10 can see the three effects that got
     them there. Riders hang off a third row.
     With nothing to choose and nothing to explain there is no picker to draw. */
  var UNARMED_KIND = { lineage: "Natural Weapon", chrome: "Chrome", talent: "Talent" };
  // one chip row with the little all-caps label down its left
  function unarmedRow(label, chips) {
    return el("div.row.wrap", { style: { gap: "5px", marginTop: "7px", alignItems: "center", flex: "1 1 100%" } },
      [el("span", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--text3)" }, text: label })].concat(chips));
  }
  function unarmedPicker(strike, base) {
    var reps = strike.replacers, inc = strike.increases, riders = strike.riders;
    if (!reps.length && !inc.count && !riders.length && !strike.reach.spaces) return null;
    var rows = [];
    // STRIKE: the replacer choice. One replacer plus the bare punch is still a
    // real choice, so the row draws whenever there is anything to pick.
    if (reps.length) {
      // Every chip shows what THAT pick would actually deal, increases included.
      // Advertising the replacer's own die would print 1d6 next to a strike that
      // lands 1d12, and would print a flat 1 for a bare punch that steps to a die.
      var steps = inc.count;
      var baseStepped = eng.stepDie(null, steps);
      var entries = [{ pick: eng.unarmedBasePick, label: "Unarmed Strike", note: null, on: !strike.replacer,
        dmg: (baseStepped ? baseStepped : base.flat) + " " + base.type }]
        .concat(reps.map(function (o) {
          return { pick: o.pick, label: o.label || o.source, note: o.note,
            on: !!strike.replacer && strike.replacer.pick === o.pick,
            dmg: eng.stepDie(o.die, steps) + " " + o.type + (o.traits ? " (" + o.traits + ")" : "") };
        }));
      rows.push(unarmedRow("STRIKE", entries.map(function (e) {
        // the label stays words; only the damage after the dot shows its type as the icon
        var chip = el("span.chip" + (e.on ? ".on" : ""), {
          title: e.dmg + (e.note ? " · " + e.note : "") + (e.on ? "" : " · tap to strike with this instead"),
          style: { fontSize: "8.5px", cursor: "pointer" },
          onclick: function () { store.update(function (c) { c.unarmedPick = e.pick; }); }
        }, e.label + " · ");
        return EN.ui.damageText(chip, e.dmg);
      })));
    }
    // OOMPH: why the die is what it is. One chip per Oomph (Unarmed) source, then a
    // chip walking the ladder from the strike's own die (or from nothing) to the die
    // actually rolled, saying how much was lost past 1d12 when any was.
    if (inc.count) {
      var chips = inc.sources.map(function (s) {
        return el("span.chip", { title: s.label + ": Oomph +" + s.steps + " (Unarmed)" + (s.note ? " · " + s.note : ""),
          style: { fontSize: "8.5px", color: "var(--gold)", borderColor: "var(--gold)" } },
          s.label + " +" + s.steps);
      });
      var uo = strike.oomph || { total: inc.count, lost: 0 };
      chips.push(el("span.chip.on", {
        title: "Each point of Oomph steps the die up one size: 1d4, 1d6, 1d8, 1d10, 1d12. Oomph from different sources adds together. "
          + "A strike with no die takes 1d4 from its first step. Nothing steps past 1d12; Oomph beyond that is lost."
          + (uo.lost ? " Here Oomph +" + uo.lost + " is lost." : ""),
        style: { fontSize: "8.5px" } },
        "Oomph +" + inc.count + ": " + (strike.baseDie || "no die") + " to " + strike.die
          + (uo.lost ? " (" + uo.lost + " lost)" : "")));
      rows.push(unarmedRow("OOMPH", chips));
    }
    // PLUS: dice that ride alongside, and reach, which is not damage at all
    var plus = riders.map(function (r) {
      var rc = EN.ui.damageText(el("span.chip", { title: r.label + (r.when ? " · " + r.when : "") + (r.note ? " · " + r.note : ""),
        style: { fontSize: "8.5px", color: "var(--ember)", borderColor: "var(--ember)" } }), "+" + r.damage);
      rc.appendChild(document.createTextNode(" · " + r.label));
      return rc;
    });
    if (strike.reach.spaces) plus.push(el("span.chip", { title: strike.reach.sources.join(" + ") + ": extra reach, not extra damage",
      style: { fontSize: "8.5px", color: "var(--accent)", borderColor: "var(--accent)" } },
      "+" + strike.reach.spaces + " reach"));
    if (plus.length) rows.push(unarmedRow("PLUS", plus));
    return el("div", { style: { flex: "1 1 100%" } }, rows);
  }

  /* ---------- equipped-weapon attacks: normalization + ammo/fire-mode ----------
     Normalization spec validated against the rulebook reference tables (72/73 weapons;
     the lone flag, Harmonic Edge range, is a known reference inconsistency the
     consistent reach rule resolves correctly). */
  // One list: data/gear_traits.js (loaded before this file) holds it, and the Codex's Firing
  // Modes page prints the same copy. The literal is only a fallback if the data is missing.
  var FIRING_MODES = (EN.gearCatalog && EN.gearCatalog.firingModes) || ["Single Shot", "Semi-Automatic", "Burst Fire", "Full-Auto"];
  // per-shot ammo cost. Single Shot & Semi-Automatic each spend 1 round per shot;
  // Semi-Auto differs by allowing a second shot via a Swift Action (fire it again), so
  // each tap here deducts 1. Burst Fire (3) and Full-Auto (8) spend their full volley per use.
  var MODE_COST = { "Single Shot": 1, "Semi-Automatic": 1, "Burst Fire": 3, "Full-Auto": 8 };
  var TRAIT_DISPLAY = { "Nonlethal": "Nonlethal Damage" };   // display rename to match reference

  function catWeapons() {
    var g = EN.gearCatalog || {};
    return [].concat((g.melee && g.melee.items) || [], (g.ranged && g.ranged.items) || [], (g.signature && g.signature.items) || []);
  }
  function findWeapon(name) { return catWeapons().find(function (x) { return x.name === name; }); }
  function ammoCatalog() { return (EN.gearCatalog.ammo && EN.gearCatalog.ammo.items) || []; }
  function munitions() { return (EN.gearCatalog.signature && EN.gearCatalog.signature.munitions) || []; }
  function ownedQty(ch, name) { var e = (ch.equipment || []).find(function (x) { return x.name === name; }); return e ? (e.qty || 0) : 0; }

  /* ---------- Loadout helpers (the Freelancer-tab filtered view of Inventory) ----------
     The full gear catalog (every bucket), item lookup, the per-item carry status the
     player sets, and the derived flags (heavy / restricted / limited-use) read off the
     item data so the Loadout view stays in sync with what's actually owned. */
  function fullCatalog() {
    var g = EN.gearCatalog || {};
    return [].concat(
      (g.melee && g.melee.items) || [], (g.ranged && g.ranged.items) || [],
      (g.signature && g.signature.items) || [], (g.signature && g.signature.munitions) || [],
      (g.ammo && g.ammo.items) || [], (g.armor && g.armor.items) || [], (g.tools && g.tools.items) || []);
  }
  function invItem(name) { return fullCatalog().find(function (x) { return x.name === name; }); }
  // entryKey: the stable identity a specific equipment entry equips/carries
  // under (its own id for an individually-tracked instance, else its shared
  // catalog name for a pooled consumable/ammo stack).
  function entryKey(e) { return EN.engine.entryKey ? EN.engine.entryKey(e) : (e && e.name); }
  function carryStatus(ch, key) { return (ch.carry && ch.carry[key]) || "stashed"; }
  // status is "stashed" | "carried" | "worn" | "racked|<carryGearEntryKey>"; racking stows the item
  // in worn Carry Gear (Load reduced by 1, min 0). The "Dropped" carry choice is retired (2026-10-24
  // rulings, section 9 item 10): dropping goes through the dropped log (the Inventory's DROP), so a
  // stray "dropped" status (an old save or an old caller) is read as Stashed and logs nothing.
  function setCarry(key, status) {
    store.update(function (c) {
      c.carry = c.carry || {};
      c.racked = c.racked || {};
      if (status === "dropped") status = "stashed";
      if (status && status.indexOf("racked|") === 0) {
        var gearKey = status.slice(7);
        if (gearKey) { c.carry[key] = "racked"; c.racked[key] = gearKey; }
        else { delete c.racked[key]; c.carry[key] = "carried"; }   // empty rack target self-heals to carried
      } else {
        delete c.racked[key];
        if (!status || status === "stashed") delete c.carry[key]; else c.carry[key] = status;
      }
      // r57: back in the stash and not equipped, it is no longer hidden on you
      if ((!status || status === "stashed") && c.concealed && (c.equippedWeapons || []).indexOf(key) === -1 && !eng.isSlotEquipped(c, key)) delete c.concealed[key];
      // back on your person (Carried, Worn or Racked, from this select or ADD TO LOADOUT): a dropped
      // item picked back up is no longer dropped, so its Packed It row comes off (it counts once)
      if (status && status !== "stashed") eng.unlogDropped(c, key);
    });
  }
  // Body Slot conflict resolution: benching an item stops it from counting
  // toward (or benefiting from) its slot, without touching its Load or rack state.
  // r57: CONCEAL / CONCEALED, a flag on top of Carried, Racked, Worn or Equipped (engine.canConceal)
  function toggleConceal(key) {
    store.update(function (c) {
      c.concealed = c.concealed || {};
      if (c.concealed[key]) delete c.concealed[key]; else c.concealed[key] = true;
    });
  }
  function toggleSlotInert(key) {
    store.update(function (c) {
      c.slotInert = c.slotInert || {};
      if (c.slotInert[key]) delete c.slotInert[key]; else c.slotInert[key] = true;
    });
  }
  // Wear/take-off for slot-bearing gear that isn't armor/shield/focus (those
  // equip through their own dedicated field instead). Only "worn" competes
  // for its Body Slot; taking it off falls back to Carried, still on-person
  // and still costing Load, just not on your body anymore.
  function toggleWorn(key) {
    var ch = store.active();
    var cs = (ch.carry && ch.carry[key]) || "stashed";
    setCarry(key, cs === "worn" ? "carried" : "worn");
  }
  // a weapon (equippedWeapons) or the worn armor / wielded shield / attuned focus is on-person by definition
  function isEquippedAny(ch, key) {
    return (ch.equippedWeapons || []).indexOf(key) !== -1 || eng.isSlotEquipped(ch, key);
  }
  function equipLabel(ch, key) {
    if ((ch.equippedWeapons || []).indexOf(key) !== -1) return "Equipped";
    return eng.equipSlotLabel(ch, key);
  }
  function isHeavy(it) { return it.group === "Heavy" || (it.traits || []).some(function (t) { return /^Heavy\b/.test(t); }); }
  function isRestricted(it) { return it.legality === "Restricted" || it.legality === "Contraband"; }
  function isLimitedUse(it) { return !!it.counted || (it.traits || []).some(function (t) { return /^Disposable\b/.test(t); }); }

  /* damage parse: "1d8 Ballistic" / "2d6 Ballistic and Force" / "Unarmed + 1d4 Electric" / "0" */
  function parseDamage(raw) {
    var s = String(raw == null ? "" : raw).trim();
    if (s === "0" || s === "") return { dice: s === "0" ? "0" : "", types: [] };
    var m = s.match(/^Unarmed\s*\+\s*(\d+d\d+)\s+(.+)$/i);
    if (m) return { dice: "Unarmed + " + m[1], types: m[2].split(/\s+and\s+/i) };
    m = s.match(/^(\d+d\d+)\s+(.+)$/);
    if (m) return { dice: m[1], types: m[2].split(/\s+and\s+/i) };
    return { dice: s, types: [] };
  }
  function versatileDie(traits) {
    for (var i = 0; i < (traits || []).length; i++) { var m = String(traits[i]).match(/^Versatile\s*\((\d+d\d+)\)$/i); if (m) return m[1]; }
    return null;
  }
  function normalizeWeapon(it) {
    var p = parseDamage(it.damage);
    var dmg = p.dice, v = versatileDie(it.traits);
    if (v && /^\d+d\d+$/.test(p.dice)) dmg = p.dice + " (" + v + ")";
    // range
    var r = String(it.range || "").trim(), rangeDisplay;
    if (/^Melee/i.test(r)) { var rm = r.match(/Reach\s*(\d+)/i); rangeDisplay = String(1 + (rm ? +rm[1] : 0)); }
    else if (/^(Cone|Line|Aura|Cube|Sphere)$/i.test(r)) rangeDisplay = r;
    else { var nm = r.match(/^(\d+)\s*\/\s*(\d+)$/); rangeDisplay = nm ? nm[1] + "/" + nm[2] : r; }
    // ammo
    var ammoDisplay = (it.ammo == null) ? "" : (it.ammoUnit ? it.ammo + " (" + it.ammoUnit + ")" : String(it.ammo));
    // traits: mechanical (with display renames) + damage-type, deduped, alphabetized
    var set = {};
    (it.traits || []).forEach(function (t) { set[TRAIT_DISPLAY[t] || t] = 1; });
    p.types.map(function (t) { return t.trim(); }).filter(Boolean).forEach(function (t) { set[t + " Damage"] = 1; });
    var traits = Object.keys(set).sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; });
    return { rangeDisplay: rangeDisplay, damageDisplay: dmg, ammoDisplay: ammoDisplay, traits: traits };
  }

  function weaponModes(it) { return (it.traits || []).filter(function (t) { return FIRING_MODES.indexOf(t) !== -1; }); }
  function defaultMode(it) { var m = weaponModes(it); for (var i = 0; i < FIRING_MODES.length; i++) if (m.indexOf(FIRING_MODES[i]) !== -1) return FIRING_MODES[i]; return ""; }
  function capacityOf(it) { return typeof it.ammo === "number" ? it.ammo : 1; }
  function implicitCost(it) { return /spending\s+4\s+fuel/i.test(it.effect || "") ? 4 : 1; }
  function costFor(it, mode) { var m = weaponModes(it); if (!m.length) return implicitCost(it); return MODE_COST[mode] || 1; }
  function minFireCost(it) { var m = weaponModes(it); if (!m.length) return implicitCost(it); return Math.min.apply(null, m.map(function (x) { return MODE_COST[x]; })); }

  /* the weapon's base feed, what a plain reload consumes. "Standard" for Plentiful
     ballistic/bow/dart/shotgun ammo (free top-off); a signature munition or a Counted
     ammo item name for everything that's "track every unit". */
  function countedFeedsWeapon(a, it) {
    var f = (a.feeds || "").toLowerCase();
    if (f.indexOf(it.name.toLowerCase()) !== -1) return true;             // Cannon Rounds / Grenade Shells / Rocket / Missile
    // the Belt is for "Light, medium, and heavy machineguns"; the Rotary Cannon takes Cannon Rounds (Toolkit, Ordnance Ammo)
    if (a.name === "Machinegun Belt" && /machinegun/i.test(it.name)) return true;
    return false;
  }
  function baseFeedName(it) {
    if (it.signature) {
      var m = munitions().find(function (x) { return (x.feeds || "").indexOf(it.name) !== -1; });
      if (m) return m.name;                                              // Fuel Cell / Power Cell / Coil Slugs / ...
    }
    var counted = ammoCatalog().find(function (a) { return a.group === "Counted" && countedFeedsWeapon(a, it); });
    if (counted) return counted.name;
    return "Standard";                                                   // Plentiful, free top-off
  }

  /* non-mutating read of a weapon's magazine state (defaults: full, cheapest mode, base feed) */
  // `key` is the equipment ENTRY: since 2026-08-12 two pistols carry two magazines.
  // No key reads the weapon's defaults (a full magazine, cheapest mode, base feed),
  // which is the honest answer for a caller with no piece in hand.
  function readAmmo(ch, it, key) {
    var st = (ch.weaponAmmo && ch.weaponAmmo[key]) || {};
    var cap = capacityOf(it), modes = weaponModes(it), base = baseFeedName(it);
    var mode = (st.mode && modes.indexOf(st.mode) !== -1) ? st.mode : defaultMode(it);
    var cur = typeof st.cur === "number" ? Math.max(0, Math.min(st.cur, cap)) : cap;
    var ammoType = st.ammoType || base;
    /* The magazine holds what the last RELOAD put in it. Until 24 October 2026 a special round whose
       stash had run dry read back as Standard here, because a pick in the ammo select relabelled the
       magazine at once and nothing was paid. Every pick now waits for RELOAD and RELOAD spends the
       round from the stash (the author's answer 2, 24 October 2026), so the loaded rounds stay what
       they are when the last lot leaves the stash, as Launcher Shells always have. */
    // a round this weapon can't take never stays loaded: a Rotary Cannon saved with Tracer Rounds
    // (offered to it until 17 October 2026), or with the Machinegun Belt (its base feed until 247d3f4,
    // so any reload or shot before then saved it), goes back to its base feed rather than eating them
    if (ammoType !== "Standard" && ammoType !== base) {
      var spec = ammoCatalog().filter(function (x) { return x.name === ammoType; })[0];
      if (spec && ((spec.group === "Specialty" && !ammoCompatible(spec, it)) || (spec.group === "Counted" && !countedFeedsWeapon(spec, it)))) ammoType = base;
    }
    /* `next`: an ammunition type picked in the row's select, waiting for the next RELOAD (audit
       weapons W2, author's ruling 5, for Launcher Shells; the author's answer 2 of 24 October 2026
       extends it to every weapon). Picking a type never relabels the rounds already in the
       magazine: they keep firing as what they are, and the reload is what swaps them. */
    var next = (st.nextType && st.nextType !== ammoType) ? st.nextType : null;
    return { cur: cur, cap: cap, mode: mode, ammoType: ammoType, base: base, modes: modes, next: next };
  }

  /* ---------- Launcher Shells (audit 19 October 2026, weapons W1) ----------
     A Grenade Launcher fires whatever shell is in the magazine, and the shell decides what the
     blast does: "Specialty shells change the payload without changing the launcher" (PHB 12860).
     Each shell row carries its own damage and traits (data/gear_ranged.js). shellItem is the launcher
     as it fires the loaded shell: the shell's damage and traits stand in for the launcher's own
     2d8 Force and Explosive trait, and nothing else about the launcher changes (its Arc and Single
     Shot stay). The standard "Grenade Shells" feed is a Counted row, not a Launcher Shell, so it
     returns the launcher untouched. The roll tray still finds the weapon by name, so the copy
     keeps `name`. */
  function shellRow(name) {
    if (!name || name === "Standard") return null;
    return ammoCatalog().filter(function (a) { return a.group === "Launcher Shell" && a.name === name; })[0] || null;
  }
  function shellItem(it, ammoType) {
    var sh = shellRow(ammoType);
    if (!sh || (sh.feeds || "").indexOf(it.name) === -1) return it;
    var out = {}, k, seen = {};
    for (k in it) if (Object.prototype.hasOwnProperty.call(it, k)) out[k] = it[k];
    if (sh.damage != null) out.damage = sh.damage;
    out.traits = (it.traits || []).filter(function (t) { return !/^Explosive\b/.test(t); }).concat(sh.traits || [])
      .filter(function (t) { if (seen[t]) return false; seen[t] = 1; return true; });
    out.shell = sh.name;
    return out;
  }
  // an Explosive weapon that deals 0 (a Smoke Shell, a Smoke Grenade) has no damage to roll: indirect delivery
  // adds no attribute Modifier, so there is nothing left of the hit. (The Net Launcher's 0 is a different case.)
  function dealsNoDamage(it, h) { return parseDamage(it.damage).dice === "0" && !!(h && h.indirect); }

  /* ---------- Critical threat range (audit weapons W4 + CC-08) ----------
     20 is the floor. Precision Frame expands it by 1 (19-20) and a Specialization naming the weapon
     expands it by 1 "further" (PHB 1106), so a weapon with both crits on 18-20. Neither one sets the
     range; each subtracts from what the roll already has.

     Precision Frame (PHB 15220, 15364): "scores a critical hit on a roll of 19 or 20 on its Single Shot
     and Semi-Auto attacks". A weapon whose only firing mode is Single Shot has it inherently; the trait
     itself or a fitted Part that grants it (Match Trigger Group) gives it to a weapon that has more
     modes, for the Single Shot and Semi-Auto modes only. A firing mode a fitted Part adds (Full-Auto
     Receiver, Burst Fire Receiver) counts toward "only", though this sheet does not offer those modes
     in the mode selector. */
  function partsOnPiece(ch, key) {
    var lo = ((ch && ch.weaponParts) || {})[key] || {};
    var byKey = (EN.weaponParts && EN.weaponParts.byKey) || {};
    return ["targeting", "output", "core", "handling"].map(function (s) { return lo[s]; })
      .concat(Array.isArray(lo.utility) ? lo.utility : []).map(function (k) { return byKey[k]; }).filter(Boolean);
  }
  function precisionFrame(ch, it, key, mode) {
    var modes = weaponModes(it).slice(), parts = partsOnPiece(ch, key);
    parts.forEach(function (p) {
      FIRING_MODES.forEach(function (fm) { if (String(p.grants || "").indexOf(fm) !== -1 && modes.indexOf(fm) === -1) modes.push(fm); });
    });
    var only = modes.length === 1 && modes[0] === "Single Shot";
    var granter = (it.traits || []).indexOf("Precision Frame") !== -1 ? "the Precision Frame trait"
      : (parts.filter(function (p) { return /Precision Frame/i.test(p.grants || ""); })[0] || {}).name || null;
    var modeOk = mode === "Single Shot" || mode === "Semi-Automatic";
    if (only) return { on: true, why: "Single Shot is this weapon's only firing mode, so its attacks gain Precision Frame" };
    if (granter && modeOk) return { on: true, why: "Precision Frame from " + granter + " on Single Shot and Semi-Auto attacks" };
    return { on: false, granter: granter, why: granter ? granter + " gives Precision Frame on Single Shot and Semi-Auto attacks only, not " + (mode || "this mode") : "" };
  }
  function weaponCrit(ch, it, key, h) {
    var min = 20, sources = [];
    var fired = !(h && (h.melee || h.thrownItem)) && it.ammo != null;
    var mode = fired ? readAmmo(ch, it, key).mode : "";
    var pf = precisionFrame(ch, it, key, mode);
    if (pf.on) { min -= 1; sources.push({ key: "pf", label: "Precision Frame", why: pf.why }); }
    if (h && h.spec) { min -= 1; sources.push({ key: "spec", label: "Specialization", why: "Specialization: " + h.cat + (h.spec.aspect ? " (" + h.spec.aspect + ")" : "") + " expands the critical threat range by 1" + (sources.length ? " further" : "") }); }
    return { min: min, sources: sources, pf: pf };
  }
  var _recoil = null;   // weapon ENTRY KEY to kick on the next render, set when rounds are spent
  /* Dice mode. Digital is the default: the sheet rolls for you and HIT/DMG are
     pressable. Physical means real dice on the table, so those become plain
     numbers to read off, and anything that SPENDS something when used keeps a
     button, because the app is still the one tracking the magazine. */
  var _dice = "digital";
  try { if (localStorage.getItem("en_dice_mode_v1") === "physical") _dice = "physical"; } catch (e) {}
  function physicalDice() { return _dice === "physical"; }
  function diceMode() { return _dice; }
  function setDiceMode(m) {
    _dice = m;
    try { localStorage.setItem("en_dice_mode_v1", m); } catch (e) {}
    EN.app.render();
  }
  /* Physical mode: spend the round without opening a tray. Same deduction the
     roll tray makes, so the magazine and the recoil kick stay consistent. */
  /* FIRE takes the weapon's ENTRY KEY, not its name, and that was two separate bugs.

     It used to be handed a name and then reach for a bare `key` that is declared nowhere in
     this file, so every press threw "ReferenceError: key is not defined" before it could
     spend a round: the button was inert and silent, with no toast and no console notice a
     player would ever see. And `_recoil` is documented above as a weapon ENTRY KEY, and is
     compared against `wKey` at render time, so assigning a name to it meant the recoil kick
     could never match and never played.

     Both are the same leak from the entry-key refactor. A magazine belongs to an equipped
     PIECE, so two identical pistols hold two magazines; a name cannot address either one.
     weaponOfKey() is the resolver that already reads the catalog item off the entry, which
     is why it is used here rather than findWeapon(). */
  function fireWeapon(wKey) {
    var it = weaponOfKey(store.active(), wKey); if (!it) return;
    var st = readAmmo(store.active(), it, wKey), cost = costFor(it, st.mode);
    if (st.cur < cost) { toast(it.name + " needs " + cost + " round" + (cost > 1 ? "s" : "") + " for " + st.mode + "; reload first."); return; }
    store.update(function (c) {
      c.weaponAmmo = c.weaponAmmo || {};
      var cur = readAmmo(c, it, wKey);
      var a = c.weaponAmmo[wKey] || { cur: cur.cur, mode: cur.mode, ammoType: cur.ammoType };
      if (typeof a.cur !== "number") a.cur = cur.cur;
      a.cur = Math.max(0, a.cur - cost);
      c.weaponAmmo[wKey] = a;
    });
    _recoil = wKey;
    toast(it.name + ": " + st.mode + ", " + cost + " round" + (cost > 1 ? "s" : "") + " spent.");
    EN.app.render();
  }
  // one magazine per equipped PIECE, so both of these address an entry key and read the
  // catalog item off that entry rather than being handed a bare name
  function weaponOfKey(ch, key) {
    var e = (ch.equipment || []).find(function (x) { return (x.id || x.name) === key; });
    return e ? findWeapon(e.name) : null;
  }
  function writeAmmo(key, patch) {
    var it = weaponOfKey(store.active(), key); if (!it) return;
    // a re-render replaces the card node, so flag the weapon and let the
    // render attach the animation to the fresh node
    if (typeof patch.cur === "number") {
      var before = readAmmo(store.active(), it, key).cur;
      if (patch.cur < before) _recoil = key;
    }
    store.update(function (c) {
      c.weaponAmmo = c.weaponAmmo || {};
      var cur = readAmmo(c, it, key);
      var a = c.weaponAmmo[key] || { cur: cur.cur, mode: cur.mode, ammoType: cur.ammoType };
      if (typeof a.cur !== "number") a.cur = cur.cur;
      Object.keys(patch).forEach(function (k) { if (patch[k] === null) delete a[k]; else a[k] = patch[k]; });   // null clears a field
      a.cur = Math.max(0, Math.min(a.cur, capacityOf(it)));   // keep persisted value in range
      c.weaponAmmo[key] = a;
    });
  }
  /* ---------- Lot-sold Counted ammunition (the author's answer 3, 24 October 2026) ----------
     A weapon's own Counted feed sold by the lot (Grenade Shells "per 6", a Machinegun Belt "per
     100", Cannon Rounds "per 20", and the Signature Munitions such as the Fuel Cell "per 20") takes
     the Launcher Shell rule: a RELOAD of the same type tops the magazine up and spends only the
     rounds needed, and a RELOAD of another type puts the rounds left in the magazine back in the
     stash as a part-used lot. The stash entry keeps counting lots in `qty`; `part`, when set, is
     how many rounds are left in ONE of those lots (0 < part < lot size). Ammo sold "each" (Rocket,
     Missile, Power Cell) is untouched.
     The author's ruling of 24 October 2026 (r15): the lot rule covers every Counted feed, Specialty
     rounds included (Armor Piercing Rounds "per 10", Explosive Rounds "per 5", ...). Counted ammo is
     tracked "individually, from the moment you buy it to the moment you spend it", so a RELOAD of a
     Specialty round loads only the rounds owned (two lots of 10 put 12 in a 12-round Pistol and leave
     a part-used lot of 8), and a switch to another type, Standard included, returns the rounds left in
     the magazine as a part-used lot. Until r15 a Specialty RELOAD filled the magazine from one lot
     and a switch threw the loaded rounds away. */
  function lotRow(name) {
    if (!name || name === "Standard") return null;
    var a = ammoCatalog().concat(munitions()).filter(function (x) { return x.name === name; })[0];
    if (!a || a.group === "Launcher Shell" || a.group === "Plentiful") return null;
    var m = String(a.unit || "").match(/per\s+(\d+)/i);
    return m && Number(m[1]) > 1 ? { name: a.name, size: Number(m[1]) } : null;
  }
  function lotPart(e, size) {
    var p = e ? (e.part | 0) : 0;
    return (p > 0 && p < size && (e.qty || 0) >= 1) ? p : 0;
  }
  // the rounds in the stash: every whole lot, plus what is left in the part-used one
  function lotRounds(ch, name, size) {
    var e = (ch.equipment || []).find(function (x) { return x.name === name; });
    if (!e) return 0;
    var q = e.qty || 0, p = lotPart(e, size);
    return p ? (q - 1) * size + p : q * size;
  }
  // write a stash total in rounds back as lots (and one part-used lot for any remainder)
  function setLotRounds(c, name, size, total) {
    c.equipment = c.equipment || [];
    var e = c.equipment.find(function (x) { return x.name === name; });
    if (total <= 0) { if (e) c.equipment = c.equipment.filter(function (x) { return x !== e; }); return; }
    if (!e) { e = { name: name, qty: 0 }; c.equipment.push(e); }
    var rem = total % size;
    e.qty = Math.floor(total / size) + (rem ? 1 : 0);
    if (rem) e.part = rem; else delete e.part;
  }
  function reloadWeapon(key) {
    var ch0 = store.active();
    var it = weaponOfKey(ch0, key); if (!it) return;
    if ((it.traits || []).indexOf("Disposable") !== -1) { toast(it.name + " is Disposable; spent once fired, it cannot be reloaded."); return; }
    var ch = ch0, st = readAmmo(ch, it, key), base = st.base;
    var type = st.next || st.ammoType;                                  // a type picked for the next reload
    if (type === "Standard" && base !== "Standard") type = base;        // coerce to the weapon's only (counted) feed
    var msg;
    if (type !== "Standard" && ownedQty(ch, type) <= 0) {              // the chosen special round is depleted
      if (base === "Standard") { msg = "Out of " + type + "; reloaded with Standard."; type = "Standard"; }  // fall back to plentiful
      else { toast("Can't reload: no " + type + " in stash. Buy it in the Stash's Gray Market."); return; }            // no plentiful variant: keep RELOAD
    }
    var needsStash = type !== "Standard";                               // counted munition / specialty round → spend from stash
    /* Launcher shells are sold one at a time ("50 each") and "All launcher shells are Counted" (PHB
       12851), so a reload loads the smaller of the magazine and the shells owned, and takes that many
       out of the stash: one Concussion Shell loads 1 of 6, not a full six. (Author's ruling 5, 19
       October 2026: the magazine model stays.) Ammo sold by the lot (Grenade Shells "per 6", Fuel
       Cell "per 20", the Specialty rounds "per 10") is counted the same way in rounds (lotRow above,
       the author's answer 3 and the r15 ruling). Ammo sold "each" that is not a shell (a Rocket, a
       Missile) still loads from one stash unit. Rounds already in the magazine are never thrown away
       ("Track every round from purchase to spend", PHB 12665): a reload of the SAME shell tops the
       magazine up and takes only the difference from the stash, and a reload of anything else first
       puts the loaded shells back on their own stash entry. */
    var shell = needsStash && !!shellRow(type);
    var lot = needsStash && !shell ? lotRow(type) : null;               // a lot-sold Counted feed (answer 3)
    var counted = shell || !!lot;                                       // spent round by round
    var cap = capacityOf(it);
    var kept = (counted && st.ammoType === type) ? st.cur : 0;           // the same type, staying in
    var oldLot = lotRow(st.ammoType);
    var backShell = (shellRow(st.ammoType) && st.ammoType !== type) ? st.cur : 0;   // a different shell, going back
    var backLot = (oldLot && st.ammoType !== type) ? st.cur : 0;        // a different lot feed, back as a part-used lot
    var back = backShell + backLot;
    var have = shell ? ownedQty(ch, type) : lot ? lotRounds(ch, type, lot.size) : 0;
    var load = counted ? Math.min(cap, kept + have) : cap;
    var take = counted ? load - kept : 1;
    if (counted && take <= 0) { toast(it.name + " is already full: " + kept + " of " + cap + " " + (shell ? "shells" : (it.ammoUnit || "rounds")) + " · " + type + "."); return; }
    store.update(function (c) {
      c.weaponAmmo = c.weaponAmmo || {};
      c.equipment = c.equipment || [];
      if (backShell > 0) {
        var b = c.equipment.find(function (x) { return x.name === st.ammoType; });
        if (b) b.qty = (b.qty || 0) + backShell;
        else c.equipment.push({ name: st.ammoType, qty: backShell });
      }
      if (backLot > 0) setLotRounds(c, st.ammoType, oldLot.size, lotRounds(c, st.ammoType, oldLot.size) + backLot);
      if (lot) setLotRounds(c, type, lot.size, lotRounds(c, type, lot.size) - take);
      else if (needsStash) {
        var e = c.equipment.find(function (x) { return x.name === type; });
        if (e) {
          e.qty = shell ? (e.qty || 0) - take : (e.qty || 1) - 1;
          if (e.qty <= 0) c.equipment = c.equipment.filter(function (x) { return x !== e; });
        }
      }
      c.weaponAmmo[key] = { cur: load, mode: st.mode, ammoType: type };
    });
    var unit = shell ? "shells" : (it.ammoUnit || "rounds");   // a shell reload reads "1 of 6 shells"
    toast((msg || (it.name + " reloaded, " + (counted ? load + " of " + cap : load) + " " + unit + (type !== "Standard" ? " · " + type : "") + "."))
      + (backShell > 0 ? " " + backShell + " " + st.ammoType + (backShell > 1 ? "s" : "") + " back in the stash." : "")
      + (backLot > 0 ? " " + backLot + " " + (it.ammoUnit || "rounds") + " of " + st.ammoType + " back in the stash as a part-used lot." : ""));
  }

  /* specialty-ammo compatibility (feeds is free text; match by weapon group + damage) */
  function ammoCompatible(a, w) {
    var feeds = (a.feeds || "").toLowerCase(), g = w.group;
    var ballistic = /ballistic/i.test(w.damage || "");
    var shotgun = /Shotgun/i.test(w.name) || (w.traits || []).indexOf("Spread") !== -1;
    var dart = /Dart/i.test(w.name);
    var bow = g === "Bowfire" && !/Slingshot/i.test(w.name);
    var cannon = /Assault Cannon|High-Precision Cannon/i.test(w.name);
    var hit =
      (g === "Sidearm" && /sidearm/.test(feeds) && ballistic) ||
      (g === "Longarm" && /longarm/.test(feeds) && ballistic) ||
      (g === "Heavy" && /heavy/.test(feeds) && ballistic) ||         // "Heavy Weapons" = heavy ballistic; excludes fuel/charge sprayers
      (cannon && feeds.indexOf(w.name.toLowerCase()) !== -1) ||      // Explosive Rounds → "Assault Cannons"
      (shotgun && /shotgun/.test(feeds)) ||
      (bow && /(bow|crossbow|arrow|bolt)/.test(feeds)) ||
      (dart && /dart/.test(feeds)) ||
      // the Handbook's machinegun family is the Light, Medium and Heavy Machinegun; the Rotary Cannon
      // is not one (it feeds on Cannon Rounds, Toolkit, Ordnance Ammo), so "Machineguns" never loads it
      (/Machinegun/i.test(w.name) && /machinegun/.test(feeds));
    if (!hit) return false;
    if (/no shotguns/.test(feeds) && shotgun) return false;
    if (/no full-auto/.test(feeds) && g === "Longarm" && (w.traits || []).indexOf("Full-Auto") !== -1) return false;  // qualifier scopes to Longarms
    if (/no heavy/.test(feeds) && g === "Heavy") return false;
    return true;
  }
  function ammoTypeOptions(ch, it) {
    var opts = [baseFeedName(it)];                                   // "Standard" or the weapon's own counted feed
    if (!it.signature) {                                             // signature weapons take only their bespoke munition
      ammoCatalog().forEach(function (a) {
        if (a.group === "Specialty" && ammoCompatible(a, it) && ownedQty(ch, a.name) > 0) opts.push(a.name);
        if (a.group === "Launcher Shell" && it.name === "Grenade Launcher" && ownedQty(ch, a.name) > 0) opts.push(a.name);
      });
    }
    return opts;
  }

  /* trait + damage-type tooltips for the attack-row chips */
  /* traitInfo matches a printed trait to its glossary entry: { tip, key } for a trait (key is
     the EN.gearCatalog.weaponTraits key, "Reach X" for "Reach 2"), { tip, dmgType } for a
     "<Type> Damage" chip. The key is also the Codex anchor, gr-traits/<slug(key)>. */
  function traitInfo(t) {
    var g = EN.gearCatalog || {}, defs = g.weaponTraits || {};
    var REVERSE = { "Nonlethal Damage": "Nonlethal" };   // renamed mechanical traits → real trait def
    if (REVERSE[t] && defs[REVERSE[t]]) return { tip: defs[REVERSE[t]], key: REVERSE[t] };
    var base = t.replace(/\s*\(.*\)$/, "").trim();
    // "Oomph +1 (Unarmed)" strips to "Oomph +1" and resolves to "Oomph +X", as traitLookup does
    var keys = [base, base.replace(/\s+\d+$/, " X"), base.replace(/\s+\+\s*\d+$/, " +X")].concat(/^Area /.test(base) ? ["Area X"] : []);
    for (var i = 0; i < keys.length; i++) if (defs[keys[i]]) return { tip: defs[keys[i]], key: keys[i] };
    var dm = t.match(/^(\w+) Damage$/);
    if (dm) {
      var dt = ((EN.combat && EN.combat.damageTypes) || []).filter(function (x) { return x.name === dm[1]; })[0];
      return { tip: dt ? dt.text : dm[1] + " damage type.", dmgType: dt ? dt.name : null };
    }
    /* Bleeding and Mutating are conditions, not traits (PHB 15011). A printed name that matches no
       trait but is a condition (the Genesis Rounds' "Mutating") answers with the condition's one-line
       summary, and its chip peeks the condition. */
    var cond = ((EN.conditions || []).filter(function (c) { return c.name === base; })[0]) || null;
    if (cond) return { tip: cond.summary || cond.name, cond: cond.name };
    return { tip: "" };
  }
  function weaponTraitTip(t) { return traitInfo(t).tip; }
  // the glossary line stays the tooltip; a tap peeks the trait (or the damage type, or the condition) in the Codex
  function wTraitChip(t) {
    var inf = traitInfo(t);
    var a = inf.key ? "gr-traits/" + cxSlug(inf.key) : inf.dmgType ? "ref-dmg/" + cxSlug(inf.dmgType) : inf.cond ? cxCond(inf.cond) : null;
    return cxChip(a, t, "var(--text2)", inf.tip, { borderColor: "var(--border2)" });
  }
  /* The weapon row's Oomph chip: "OOMPH +1" whenever any Oomph reaches this weapon, its
     tooltip the engine's one-sentence account (sources, the Parts cap, any step lost past
     1d12). The DMG box and the grip button already show the stepped die; this says why.
     A tap peeks the Oomph rule (Damage & Mitigation), else the Oomph +X trait. */
  function oomphChip(grip) {
    var oo = grip && grip.oomph;
    if (!oo || !oo.sources || !oo.sources.length || !grip.printedDice) return null;
    var a = cxHas("ref-damage/oomph") ? "ref-damage/oomph" : "gr-traits/" + cxSlug("Oomph +X");
    var lost = oo.lost || oo.partsCapped;
    return cxChip(a, "OOMPH +" + oo.total + (oo.lost ? " · " + oo.lost + " LOST" : ""),
      lost ? "var(--warn)" : "var(--gold)", oo.note || "");
  }

  /* ---------- main render ---------- */
  /* ---- CHECK AND ATTACK CONTEXTS, at file level (#GRIDeck P0, 14 Nov 2026) ----------------
     What a skill check, a save, a weapon's attack and its damage open the trays with. These were
     closures inside render(), reading its `ch`, `d` and `fx`; they take those as arguments now, so
     a second set of screens (the #GRIDeck skin) asks the same functions and can never work the
     numbers out a second way. render() keeps a same-name wrapper for each, so every call site in
     this file reads as it did, and nothing the Freelancer tab draws has changed. */
  var GROUP_CAT = { Simple: "Simple Weapons", Martial: "Martial Weapons", Sidearm: "Sidearms", Longarm: "Longarms",
                    Heavy: "Heavy Weapons", Launcher: "Explosive Launchers", Thrown: "Thrown Weapons", Bowfire: "Bowfire Weapons" };
  function moxieFlagsFor(ch, d) {
    var gambitNames = (eng.chosenResourceAbilities ? eng.chosenResourceAbilities(ch) : []).map(function (a) { return a.name; });
    var featNames = (d.features || []).map(function (f) { return f.name; });
    var moxie = (d.resource && d.resource.name === "Moxie") ? { name: "Moxie", max: d.resource.max } : null;
    return {
      moxie: moxie,
      luckyBreak: !!moxie && gambitNames.indexOf("Lucky Break") !== -1,
      pureLuck: !!moxie && gambitNames.indexOf("Pure Luck") !== -1,
      pressLuck: !!moxie && featNames.indexOf("Press Your Luck") !== -1,
      countingCards: featNames.indexOf("Counting Cards") !== -1
    };
  }
  function skillSnagWhyFor(fx, s) {
    return s.untrained ? "Untrained; roll with Snag (or +2 Snag Dice in pools)" :
      fx.snagChk.ALL ? "Condition · Snag on all checks" :
      fx.snagChk[s.attr] ? "Condition · Snag on " + s.attrName + " checks" :
      (s.key === "perception" && fx.perceptionSnag) ? "Condition · Snag on Perception checks" : null;
  }
  function skillCtxFor(ch, d, fx, s) {
    var mods = [{ label: s.attrName + " Modifier", value: s.attrMod }];
    if (s.profBonus) mods.push({ label: R.profTiers[s.tier].name + " (" + s.name + ")", value: s.profBonus });
    var why = skillSnagWhyFor(fx, s);
    var asp = [];
    var sf = (eng.focusesFor(ch, "skill", s.key) || [])[0] || null;
    if (sf) asp.push({ key: "focus", label: "Focus +" + (d.caliber || 1) + (sf.aspect ? " · " + sf.aspect : ""),
      modLabel: "Skill Focus (Caliber)", value: d.caliber || 1, color: "var(--gold)",
      title: "Skill Focus: " + s.name + (sf.aspect ? " (" + sf.aspect + ")" : "") + ". Adds your Caliber only when the action falls inside that aspect, and rides outside the +15 static cap." });
    var sp = eng.specFor(ch, "skill", s.key);
    if (sp) asp.push({ key: "spec", label: "Spec crit range +1" + (sp.aspect ? " · " + sp.aspect : ""), critExpand: 1, color: "var(--flow)",
      title: "Specialization: " + s.name + (sp.aspect ? " (" + sp.aspect + ")" : "") + ". Expands the critical threat range by 1 (by 1 further if it is already expanded) only when the action falls inside that aspect." });
    return Object.assign({
      weaponName: s.name + " Check", subtype: s.attrName + " · " + R.profTiers[s.tier].name,
      melee: false, thrownItem: false, ranged: false, usesAmmo: false,
      traits: [], baseMods: mods, critMin: 20, aspectMods: asp,
      // a natural 20 on a check is only a critical success with the right tools,
      // gear, or situational advantage; otherwise it is a normal success
      critLabel: "◆ CRITICAL THREAT", critNote: "A skill check crits only with appropriate tools, gear, or a situational advantage. Otherwise treat it as a normal success.",
      fumbleLabel: "✖ NAT 1 · FAILS DRAMATICALLY",
      autoSnag: why ? [why] : [], autoEdge: [], baseSnag: why ? 1 : 0, baseEdge: 0,
      shaken: (ch.conditions || []).indexOf("Shaken") !== -1, dmg: null
    }, moxieFlagsFor(ch, d));
  }
  function saveCtxFor(ch, d, fx, a, extra) {
    var sv = d.saves[a.key];
    var mods = [{ label: a.name + " Modifier", value: d.attributes[a.key].mod }];
    if (sv.focus) mods.push({ label: "Caliber (Save Focus)", value: d.caliber || 0 });
    if (fx.saveDelta) mods.push({ label: "Conditions", value: fx.saveDelta });
    var why = fx.snagSave[a.key] ? "Condition: Snag on " + a.name + " saves" : null;
    return Object.assign({
      weaponName: a.name + " Save", subtype: "SAVING THROW",
      melee: false, thrownItem: false, ranged: false, usesAmmo: false,
      traits: [], baseMods: mods, critMin: 20,
      autoSnag: why ? [why] : [], autoEdge: [], baseSnag: why ? 1 : 0, baseEdge: 0,
      shaken: (ch.conditions || []).indexOf("Shaken") !== -1, dmg: null
    }, moxieFlagsFor(ch, d), extra || {});
  }
  function equippedRowsFor(ch) {
    var equippedRows = [];
    (ch.equippedWeapons || []).forEach(function (key) {
      var e = (ch.equipment || []).find(function (x) { return (x.id || x.name) === key && x.qty > 0; });
      if (!e) return;
      var it = findWeapon(e.name);
      if (!it) return;
      equippedRows.push({ key: eng.entryKey(e), name: e.name, it: it });
    });
    (function () {
      var total = {};
      equippedRows.forEach(function (r) { total[r.name] = (total[r.name] || 0) + 1; });
      var seen = {};
      equippedRows.forEach(function (r) {
        if (total[r.name] > 1) { seen[r.name] = (seen[r.name] || 0) + 1; r.label = r.name + " " + seen[r.name]; }
        else r.label = r.name;
      });
    })();
    return equippedRows;
  }
  // to-hit: governing attribute + weapon-category proficiency bonus
  function weaponHitFor(ch, d, it, key) {
    var melee = it.group === "Simple" || it.group === "Martial";
    var thrownItem = (it.traits || []).some(function (t) { return /^Thrown/.test(t); });
    var finesse = (it.traits || []).some(function (t) { return /^Finesse/.test(t); });
    var bod = d.attributes.BOD.mod, agi = d.attributes.AGI.mod;
    var useAgi = melee ? (finesse && agi > bod) : (thrownItem ? agi >= bod : true);
    var mod = useAgi ? agi : bod, attrName = useAgi ? "Agility" : "Body";
    // Damage adds the SAME attribute modifier the attack roll used. Indirect
    // delivery adds none: "a grenade or launcher shell lands at a point, forces a
    // save, and deals only its listed damage dice." The Explosive trait marks
    // exactly that set (the thrown grenades and the three launchers).
    var indirect = (it.traits || []).some(function (t) { return /^Explosive/.test(t); });
    var cat = GROUP_CAT[it.group], tier = eng.effectiveGearTier(ch, "weapons", cat), prof = R.profTiers[tier].d20;
    // A Weapon Focus naming this weapon type adds Caliber to attack rolls;
    // Focus Caliber rides outside the +15 static modifier cap. A matching
    // Specialization expands the crit threat range by 1 (weaponCrit stacks it
    // with Precision Frame; it never sets the range).
    var focus = eng.weaponFocus(ch, cat, it.name);
    var focusCal = focus ? (d.caliber || 1) : 0;
    var spec = eng.weaponSpec(ch, cat, it.name);
    /* Features that OFFER a better attribute on this weapon, and the one the player
       has switched on, if any. baseMod and baseAttrName keep the untoggled answer so
       the toggle can show both sides and so the offer is always compared against the
       honest default rather than against itself. */
    var baseMod = mod, baseAttrName = attrName;
    var offers = eng.attackAttrOffers ? eng.attackAttrOffers(d, it, baseMod) : [];
    var offerOn = eng.activeAttackAttr ? eng.activeAttackAttr(ch, d, it, key, baseMod) : null;
    if (offerOn) { mod = offerOn.mod; attrName = offerOn.attrName; }
    /* A melee weapon with the Thrown trait (Dagger, Hammer, Hatchet, Knife, Spear) is balanced for
       the throw: "roll d20 + Body or Agility Modifier, whichever is higher, + Weapon Proficiency
       Bonus against the Target's Defense, out to the weapon's listed thrown range" (PHB 6731, audit
       core-01). The swing keeps its own attribute (Body, or Agility on a Finesse weapon), so the
       THROW roll is a second attack on the row, and its damage adds the same modifier the throw
       used. An offered attribute the player has switched on (First Do No Harm) counts if it is higher. */
    var throwInfo = null;
    if (melee && thrownItem) {
      var tMod = Math.max(bod, agi), tAttr = agi > bod ? "Agility" : "Body";
      if (offerOn && offerOn.mod > tMod) { tMod = offerOn.mod; tAttr = offerOn.attrName; }
      var tRange = (it.traits || []).map(function (t) { return String(t).match(/^Thrown\s*\((\d+)\s*\/\s*(\d+)\)/); }).filter(Boolean)[0];
      throwInfo = { mod: tMod, attrName: tAttr, total: tMod + prof + focusCal, range: tRange ? tRange[1] + "/" + tRange[2] : "" };
    }
    return { mod: mod, attrName: attrName, cat: cat, tier: tier, prof: prof,
             focus: focus, focusCal: focusCal, spec: spec, indirect: indirect,
             dmgMod: indirect ? 0 : mod, offers: offers, offerOn: offerOn,
             baseMod: baseMod, baseAttrName: baseAttrName, throwInfo: throwInfo,
             total: mod + prof + focusCal, melee: melee, thrownItem: thrownItem };
  }
  // the same weapon row read as a throw: the better of Body and Agility on the roll and on damage
  function throwHitFor(h) {
    var t = h.throwInfo;
    return Object.assign({}, h, { mod: t.mod, attrName: t.attrName, total: t.total, dmgMod: h.indirect ? 0 : t.mod,
      melee: false, thrownItem: true, isThrow: true });
  }
  // a plain snapshot the roll tray opens against (no live-scope closures)
  // Moxie Gambits and the Wildcard bet ride outside the clean 2d20 rule;
  // each is offered on any d20 attack only if the character actually has it
  // and has Moxie. Shared by weapon and class-attack contexts.
  function attackCtxFor(ch, d, fx, it, h, wk) {
    var baseMods = [{ label: h.attrName + " Modifier", value: h.mod }];
    if (h.prof) baseMods.push({ label: "Weapon Proficiency", value: h.prof });
    if (h.focusCal) baseMods.push({ label: h.cat + " Focus (Caliber)", value: h.focusCal });
    var autoSnag = [];
    if (fx.snagAtk) autoSnag.push("Active condition");
    if (h.tier === "untrained") autoSnag.push("Untrained (" + h.cat + ")");
    // the threat range: 20, expanded by Precision Frame and by a Specialization naming this weapon
    var cr = weaponCrit(ch, it, wk, h);
    return Object.assign({
      weaponName: it.name,
      weaponKey: wk || null,   // the PIECE: its magazine, its mods, its grip
      subtype: (h.melee ? "Melee" : h.thrownItem ? "Thrown" : "Ranged") + " Weapon · " + h.cat,
      melee: h.melee, thrownItem: h.thrownItem, ranged: !h.melee && !h.thrownItem,
      usesAmmo: !h.melee && !h.thrownItem && it.ammo != null,   // a fired weapon spends a shot per roll
      attack: true,   // an attack roll: a Natural 20 can feed Maximum Overdrive
      // a firearm, for Weapon Jam: fired with ammunition, and not a bow
      firearm: !h.melee && !h.thrownItem && it.ammo != null && !/Bowfire/i.test(h.cat || ""),
      traits: it.traits || [], baseMods: baseMods, critMin: cr.min,
      critLabel: "◆ NATURAL 20 · ONE TIER UP",   // a weapon that crits on 19 or 20 treats those rolls as a natural 20
      critNote: cr.min < 20
        ? ATTACK_CRIT_NOTE + " Your critical threat range is " + cr.min + "-20 here (" + cr.sources.map(function (s) { return s.label; }).join(" and ") + ")."
        : ATTACK_CRIT_NOTE,
      autoSnag: autoSnag, autoEdge: [], baseSnag: autoSnag.length, baseEdge: 0,
      shaken: (ch.conditions || []).indexOf("Shaken") !== -1,
      // carried so the attack tray can hand off to damage; a weapon that deals 0 has none to hand off
      dmg: dealsNoDamage(it, h) ? null : damageCtxFor(ch, d, it, h, wk)
    }, moxieFlagsFor(ch, d));
  }
  // a non-weapon attack (Cipher, Flow, natural / unarmed strike) the roll
  // tray can open against. mods is the named breakdown; opts carries an
  // auto-Snag reason, an optional damage snapshot, and a crit floor.
  function simpleAttackCtxFor(ch, d, name, subtype, mods, opts) {
    opts = opts || {};
    var autoSnag = opts.snag ? [opts.snag] : [];
    return Object.assign({
      weaponName: name, subtype: subtype, attack: true,
      melee: false, thrownItem: false, ranged: false, usesAmmo: false,
      traits: [], baseMods: mods, critMin: opts.critMin || 20, critNote: ATTACK_CRIT_NOTE, critLabel: "◆ NATURAL 20 · ONE TIER UP",
      autoSnag: autoSnag, autoEdge: [], baseSnag: autoSnag.length, baseEdge: 0,
      shaken: (ch.conditions || []).indexOf("Shaken") !== -1,
      dmg: opts.dmg || null
    }, moxieFlagsFor(ch, d));
  }
  // a damage snapshot the damage tray opens against. Every weapon adds its
  // attack attribute modifier to damage (weapon dice + Body or Agility), so a
  // ranged weapon adds Agility exactly as its attack roll does. Cheap Shot rides
  // as an optional bonus group for a Scoundrel wielding a Sidearm, Simple, or
  // Light-melee weapon.
  function damageCtxFor(ch, d, it, h, wk) {
    var p = parseDamage(it.damage), traits = it.traits || [];
    var grip = eng.weaponGrip(ch, it, wk);
    // a plain "NdX" printed die is the one Oomph steps; anything else ("Unarmed + 1d4") rides as printed
    var plainDie = /^\d+d\d+$/.test(p.dice) && grip.printedBase === p.dice;
    var hasLight = traits.some(function (t) { return /^Light$/i.test(t); });
    var cheapEligible = ch.class === "scoundrel" && (
      it.group === "Sidearm" || it.group === "Simple" || (h.melee && it.group === "Martial" && hasLight));
    return {
      weaponName: it.name,
      weaponKey: wk || null,
      subtype: (h.melee ? "Melee" : h.thrownItem ? "Thrown" : "Ranged") + " Weapon · " + h.cat,
      /* OOMPH: `dice` and `versatile` are the STEPPED dice weaponGrip resolved, so the tray
         rolls what the DMG box shows (a Greatsword with a Weighted Head rolls 2d8, not the
         catalog 2d6). */
      dice: plainDie ? grip.baseDice : p.dice, types: p.types,
      flat: h.dmgMod, flatLabel: h.indirect ? "Indirect: no attribute Modifier" : (h.attrName + " Modifier"),
      /* `dice` stays the BASE and `versatile` stays the alternate, because the
         tray's own arithmetic picks between them off its twoHand flag. What
         changes is where that flag STARTS and whether it can be moved: the tray
         opens on the grip the row is showing, and renders the toggle only when
         the grip is actually a choice. It used to default to one-handed on every
         open, so a two-handed Longsword rolled 1d8 unless you flipped it again,
         and a weapon forced two-handed by an Extended Shaft still offered a
         one-handed option it cannot have. */
      // a throw is made one-handed, so it never offers the Versatile two-handed die
      versatile: h.isThrow ? null : (grip.versatile || versatileDie(traits)),
      grip: h.isThrow ? null : grip,
      cheapEligible: cheapEligible, cheapDice: d.caliber || 1,
      crit: false
    };
  }
  // the three trays, wherever they are wanted: the Freelancer tab mounts them into its own view
  function mountTrays(mount) {
    [rollTrayModal(), dmgTrayModal(), defTrayModal(), EN.consume && EN.consume.trayModal ? EN.consume.trayModal() : null].forEach(function (t) { if (t) mount.appendChild(t); });
  }

  /* SMALL WRITES AND READS THE TAB'S OWN CONTROLS MADE INLINE (P3, 15 Nov 2026), at file level so a second screen makes the very
     same ones. Each is the code that stood in the control, moved; the controls now call these. */
  function featUsesSpent(ch, f) { return f.uses ? Math.min((((ch.featureUses || {})[f.name] || {}).n) || 0, f.uses.max) : 0; }
  function setFeatUses(f, n) {
    store.update(function (c) {
      c.featureUses = c.featureUses || {};
      if (n <= 0) delete c.featureUses[f.name];
      else c.featureUses[f.name] = { n: n, r: f.uses.recharge };
    });
  }
  // the class resource as it stands: clamped to the maximum, unless Maximum Overdrive holds it past
  function resourceNow(ch, d) {
    var cur = (ch.resources && ch.resources.current && ch.resources.current[d.resource.name] != null) ? ch.resources.current[d.resource.name] : d.resource.max;
    return eng.clamp(cur, 0, maxOverdriveOn(ch) ? Math.max(d.resource.max, cur) : d.resource.max);
  }
  // down spends (never below 0); up stops at the maximum and never takes away overflow already held
  function resourceStep(ch, d, by) {
    var cur = resourceNow(ch, d), next = by < 0 ? Math.max(0, cur + by) : Math.max(cur, Math.min(d.resource.max, cur + by));
    store.update(function (c) { c.resources.current[d.resource.name] = next; });
  }
  function flowNow(ch, d) { return (ch.flow && ch.flow.current != null) ? eng.clamp(ch.flow.current, 0, d.flow.max) : d.flow.max; }
  function flowStep(ch, d, by) {
    var cur = flowNow(ch, d), next = by < 0 ? Math.max(0, cur + by) : Math.min(d.flow.max, cur + by);
    store.update(function (c) { c.flow.current = next; });
  }
  function maxOdNewRound() { store.update(function (c) { if (c.resources) delete c.resources.maxOdWound; }); }
  function maxOdEndEncounter(d) {
    store.update(function (c) {
      var cur = c.resources.current[d.resource.name]; if (cur == null) cur = d.resource.max;
      c.resources.current[d.resource.name] = Math.min(cur, d.resource.max);
      delete c.resources.maxOdWound;
    });
  }
  function setWeaponGrip(key, two) {
    store.update(function (c) {
      c.weaponGrip = c.weaponGrip || {};
      if (two) c.weaponGrip[key] = "two"; else delete c.weaponGrip[key];
    });
  }
  function toggleAttackOffer(key, feature) {
    store.update(function (c) {
      c.attackAttr = c.attackAttr || Object.create(null);
      if (c.attackAttr[key] === feature) delete c.attackAttr[key];
      else c.attackAttr[key] = feature;
    });
  }
  // three successes stabilize, and the count starts over
  function setDeathSaves(kind, n) {
    store.update(function (c) {
      if (kind === "s") { c.deathSaves.s = n; if (n >= 3) { c.stable = true; c.deathSaves = { s: 0, f: 0 }; } }
      else c.deathSaves.f = n;
    });
  }
  function stabilize() { store.update(function (c) { c.stable = true; c.deathSaves = { s: 0, f: 0 }; }); toast("Stabilized, unconscious at 0 Wounds."); }
  function setInitAttr(key) { store.update(function (c) { if (key) c.initAttr = key; else delete c.initAttr; }); }
  function setFeatureAnnot(name, patch, silent) {
    store.update(function (c) {
      c.featureAnnotations = c.featureAnnotations || {};
      var a = c.featureAnnotations[name] || {};
      Object.keys(patch).forEach(function (k) { a[k] = patch[k]; });
      if (!a.note && !a.pinned && !a.important && !a.hidden) delete c.featureAnnotations[name];
      else c.featureAnnotations[name] = a;
    }, silent ? { silent: true } : undefined);
  }
  // a weapon or deck Racked in ordinary Carry Gear: out into the hand, or back
  function setInHand(key, on) { store.update(function (c) { eng.setInHand(c, key, on); }); }

  /* THE UNARMED STRIKE AS AN ATTACK (P3). null when it is not listed: it always is once anything replaces, steps, rides on or
     lengthens the strike, and otherwise only with no real weapon in hand (`armed` false). Lifted whole from the Weapons list. */
  function unarmedAttackFor(ch, d, fx, armed) {
    var uStrike = d.unarmed;
    if (!(uStrike.replacers.length || uStrike.increases.count || uStrike.riders.length || uStrike.reach.spaces || !armed)) return null;
    var atkSnag = fx.snagAtk ? "Active condition \u00b7 Snag on all attack rolls" : null;
    var uBase = d.unarmedBase;
    var lu = uStrike.replacer, luFin = !!(uStrike.traits && /Finesse/.test(uStrike.traits));
    var luAttr = luFin ? Math.max(d.attributes.BOD.mod, d.attributes.AGI.mod) : d.attributes.BOD.mod;
    // "Unarmed strikes use your Simple Weapons Proficiency Bonus, and follow the
    // usual Untrained rule if you lack it."
    var swTier = eng.effectiveGearTier(ch, "weapons", "Simple Weapons");
    var swProf = R.profTiers[swTier].d20, swUntrained = swTier === "untrained";
    var luMod = luAttr + swProf;
    var luKind = lu ? (UNARMED_KIND[lu.kind] || "Natural Weapon") : "Unarmed Strike";
    var luName = lu ? luKind + " · " + lu.source : "Unarmed Strike";
    var luAttrLabel = (luFin ? "Body/Agility" : "Body") + " Modifier";
    var luSnag = atkSnag || swUntrained;
    // proficiency rides the attack roll only; damage keeps the attribute
    // modifier. A strike with no die is a flat 1, so it has nothing to roll
    // and opens no damage tray; the row states its damage instead. Riders are
    // situational (a Surge that is not up adds nothing), so they stay in the
    // row text rather than being pre-loaded into the tray.
    var luDmg = uStrike.die
      ? { weaponName: luName, subtype: luKind.toUpperCase(), dice: uStrike.die, types: [uStrike.type],
          flat: luAttr, flatLabel: luAttrLabel, versatile: null, cheapEligible: false, cheapDice: d.caliber || 1, crit: false }
      : null;
    var luDmgText = (uStrike.die ? uStrike.die : uBase.flat) + " " + uStrike.type
      + (uStrike.traits ? " (" + uStrike.traits + ")" : "") + " + " + (luFin ? "mod" : "Body mod");
    uStrike.riders.forEach(function (r) { luDmgText += " + " + r.damage + (r.when ? " " + r.when : ""); });
    var luSubtype = (lu ? luKind + " · " + uStrike.type : "UNARMED STRIKE").toUpperCase();
    return { name: luName, hit: luMod, snag: luSnag, attrLabel: luAttrLabel, dmgText: luDmgText, note: uStrike.note || "", untrained: swUntrained, strike: uStrike, base: uBase,
             ctx: function () {
               return simpleAttackCtxFor(ch, d, luName, luSubtype,
                 [{ label: luAttrLabel, value: luAttr }].concat(swProf ? [{ label: "Simple Weapons Proficiency Bonus", value: swProf }] : []),
                 { snag: luSnag, dmg: luDmg });
             } };
  }
  /* THE TWO ATTACKS THAT ARE NOT A WEAPON (P3): a Codebreaker's Cipher Attack and a Shaper's Flow Attack, in the order the
     Weapons list draws them. Lifted whole from that list. */
  function specialAttacksFor(ch, d) {
    var out = [];
    if (ch.class === "codebreaker") {
      /* The Cipher Attack is the engine's effectiveAttack: Tech Modifier + Systems Proficiency Bonus + the
         Smartdeck's Device Bonus, which "applies to both" the Cipher Attack and the Quick Hack (PHB 9094).
         For a B&E Buddy it is the Buddy's own bonus. The fallbacks are for a record the grid block can't read. */
      var gdk = d.grid || {};
      var cipherBonus = gdk.effectiveAttack != null ? gdk.effectiveAttack
        : gdk.cipherAttackBonus != null ? gdk.cipherAttackBonus : d.attributes.TEC.mod;
      var cipherGloss = (gdk.deck && gdk.deck.type === "buddy")
        ? "d20 + your B&E Buddy's attack bonus vs Node"
        : "d20 + Tech Modifier + Systems Proficiency Bonus + Device Bonus vs Node";
      out.push({ name: "Cipher Attack", hit: cipherBonus, note: cipherGloss + " \u00b7 Quick Hacks under fire", color: "var(--accent)",
                 subtype: "CIPHER \u00b7 VS NODE DEFENSE", mods: [{ label: "Cipher Attack", value: cipherBonus }] });
    }
    // the same bonus covers the Flow Attribute Check, which is why the gloss names both
    if (d.flow) out.push({ name: "Flow Attack", hit: d.flow.attackBonus, note: "d20 + " + d.flow.attributeName + " + Caliber \u00b7 also your Flow Attribute Check \u00b7 Invocation Save DC " + d.flow.dc, color: "var(--flow)",
                           subtype: "FLOW \u00b7 SAVE DC " + d.flow.dc, mods: [{ label: d.flow.attributeName + " + Caliber", value: d.flow.attackBonus }] });
    return out;
  }

  /* THE STAT STRIP'S NUMBERS (#GRIDeck P3, 15 Nov 2026): Defense, DR, Speed, Initiative and Size, each with the rows that
     add up to it. Lifted whole from render so a second screen shows the same breakdowns; the Initiative picker, which is
     DOM, stays with each screen. */
  var SIZE_ABBR = { Tiny: "TNY", Small: "SML", Medium: "MED", Large: "LRG", Huge: "HUG", Gargantuan: "GAR" };
  function statModelFor(ch, d, fx) {
    var dg = d.defenseGear || {};
    var agiMod = d.attributes.AGI.mod;
    /* Initiative rolls d20 + Caliber + Agility OR Wits, the player's pick (the higher by
       default); init.total carries Caliber. eng.initiative is
       THE resolver, and it takes this view's condition delta because conditions are assembled
       here rather than in the engine. Summing it inline is exactly what let the print sheet and
       the PDF drift to a shorter sum and under-report a chromed character. */
    var init = eng.initiative(d, fx.init);
    var initAttr = init.attr;
    var initMod = init.mod;
    var initVal = init.total;
    var spPath = speedPath(d, fx), spDisplay = spPath.total;
    var lineFeats = (eng.activeLineageFeatures ? eng.activeLineageFeatures(ch) : []) || [];
    var defAttrName = d.defenseAttr === "BOD" ? "Body" : "Agility";
    var defAttrReason = d.defenseAttr === "BOD"
      ? (lineFeats.indexOf("Dermal Plating") !== -1 ? "Dermal Plating" : "lineage")
      : null;
    // chrome that moves Speed, attributed to the specific installed piece
    var cyberSpeedRows = [];
    var _cwItems = (EN.cyberware && EN.cyberware.items) || [];
    (ch.cyberware || []).forEach(function (cw) {
      if (!cw || typeof cw !== "object") return;
      var cdef = _cwItems.find(function (i) { return i.key === cw.key; });
      var ctier = cdef && (cdef.tiers || []).find(function (t) { return t.tier === cw.tier; });
      if (ctier && ctier.bonus && ctier.bonus.speed) cyberSpeedRows.push({ label: cw.name || cw.base || "chrome", val: ctier.bonus.speed });
    });
    var baseMove = Math.max(3, 6 + agiMod), spdFloored = (6 + agiMod) < 3;
    /* The SPD breakdown follows speedSteps' own path, so its rows add up to the total in the
       book's order: the flat Load and condition reductions, then ONE row for whatever the
       halvings (and a stated minimum, or a Speed 0 condition) did after them. */
    var spBase = typeof d.speedBase === "number" ? d.speedBase : d.speed;
    var spEnc = d.encumbrance || {}, spLoadFlat = ((spEnc.speedMods || {}).flat || 0) + (spPath.swapped ? (spEnc.speedMods || {}).halveInstead || 0 : 0);
    var spCondFlat = fx.speedZero ? 0 : (fx.speedDelta || 0);
    var spRest = spDisplay - (spBase + spLoadFlat + spCondFlat);
    var spWhy = fx.speedZero ? [] : [spEnc.state === "overloaded" ? "Overloaded" : null, spPath.swapped ? "dragging" : null, fx.speedHalvings > 1 ? fx.speedHalvings + " conditions" : fx.speedHalvings ? "a condition" : null].filter(Boolean);
    var spRestLabel = fx.speedZero ? "Conditions (Speed 0)"
      : spWhy.length ? "Halved, round down (" + spWhy.join(", ") + ")" + (fx.speedMin && spDisplay === fx.speedMin ? ", minimum " + fx.speedMin : "")
      : "Can't fall below " + (fx.speedMin || 0);
    var spReduced = spDisplay !== spBase;
    function bdRow(label, val, note, raw) { return { label: label, val: val, note: note || null, raw: !!raw }; }
    /* The cover bonuses come off EN.combat.cover ("+2 Defense"), not typed here, so the
       breakdown and Cover & Sight cannot disagree. */
    var coverFoot = ((EN.combat || {}).cover || []).map(function (cv) {
      var m = /\+(\d+) (?:bonus to )?Defense/.exec(cv.effect || "");
      return m ? "+" + m[1] + " " + String(cv.name).replace(/ Cover$/, "").replace(/^Three-Quarter$/, "¾") : null;
    }).filter(Boolean).join(" / ");
    function chromeNote(k) { var cb = d.attributes[k].cyberBonus; return cb ? "score includes +" + cb + " from chrome" : null; }
    var BD = {
      DEF: { title: "Defense", total: d.defense, sign: false,
        formula: "10 + " + defAttrName + " modifier" + (dg.shield ? " + shield" : "") + " + cover & active defenses (situational)",
        rows: [bdRow("Base", 10, null, true),
               bdRow(defAttrName + " modifier" + (defAttrReason ? " (" + defAttrReason + ")" : ""), d.attributes[d.defenseAttr].mod, chromeNote(d.defenseAttr))]
          .concat(dg.shield ? [bdRow("Shield · " + dg.shield.name, dg.shieldDef)] : []),
        foot: "Cover" + (coverFoot ? " (" + coverFoot + ")" : "") + " and a declared Active Defense add more against a specific attack, see Defend.",
        rules: [["ref-def/defense", "Defense"], ["ref-cover", "Cover & Sight"], ["ref-def", "Active Defenses"]] },
      DR: { title: "Damage Reduction", total: d.totalDR || 0, sign: false,
        // "Armor DR stops only Standard Physical Damage; other types take it only where an entry says so."
        formula: "Worn armor + armor mods + chrome + natural lineage DR vs Standard Physical Damage (Nonlethal, Ballistic, Piercing, Bludgeoning, Slashing) only",
        rows: (dg.armor ? [bdRow("Armor · " + dg.armor.name + (dg.armorLapsed ? " (LEASE DUE)" : "") + (dg.armorDRLost ? " (" + dg.armorDR + " of " + dg.armorBaseDR + ", " + dg.armorDRLost + " lost)" : ""), dg.armorDR, null, true)] : [])
          .concat(dg.armorModDR ? [bdRow("Armor Mod (highest flat DR)", dg.armorModDR)] : [])
          .concat(d.naturalDR ? [bdRow("Natural (lineage)", d.naturalDR)] : [])
          .concat(d.cyberDR ? [bdRow("Chrome · Subdermal Armor", d.cyberDR)] : [])
          .concat((d.resistances || []).map(function (r) {
            return bdRow(r.type + " · " + r.level, r.sources.join(", "));
          })),
        empty: (dg.armor || d.naturalDR || d.cyberDR) ? null : "No armor equipped; WEAR armor in Stash → Gear.",
        foot: ((dg.armorDRLost ? "Damaged plating: " + dg.armorDRLost + " point" + (dg.armorDRLost === 1 ? "" : "s") + " of DR gone until repaired, on the Impact Table. " : "") +
              (dg.armor && (dg.armor.traits || []).indexOf("Plated") !== -1 ? "Plated: when you Block, add half this DR (rounded down) on top. " : "") +
              // the one entry that carries armor DR past Standard Physical Damage
              (dg.armor && !dg.armorLapsed && (dg.armor.traits || []).indexOf("Resonant Plating") !== -1 ? "Resonant Plating: " + dg.armor.name + "'s DR (" + ((d.armorDR || 0) + (dg.armorModDR || 0)) + ") also applies against Resonant damage." : "") +
              /* Conditional Resistances (Street Scrapper's Upgrade) turn on what is hitting you,
                 which the sheet cannot see, so they are a note here and never a row above: the
                 author's decision 5, 2026-10-16. */
              (d.resistNotes || []).map(function (n) { return " " + n.label + ": " + n.text + " Apply it when it fits."; }).join("")).trim() || null,
        rules: [["ref-damage/damage-order", "Damage Order"]]
          .concat((d.resistances || []).length ? [["ref-damage/resistance-vulnerability-and-immunity", "Resistance, Vulnerability & Immunity"]] : [])
          .concat([["ref-dmg", "Damage Types"]]) },
      SPD: { title: "Speed", total: spDisplay, sign: false,
        formula: "max(3, 6 + Agility Modifier) + chrome + lineage − Bulky − flat load and condition reductions, then any halving (round down)",
        rows: (spdFloored ? [bdRow("Base move (Agility floored to min 3)", baseMove, null, true)]
                          : [bdRow("Base move", 6, null, true), bdRow("Agility modifier", agiMod, chromeNote("AGI"))])
          .concat(cyberSpeedRows.map(function (r) { return bdRow("Chrome · " + r.label, r.val); }))
          .concat(d.lineageSpeed ? [bdRow("Lineage", d.lineageSpeed)] : [])
          // Speed a Talent or class feature grants (Asphalt Rider's Upgrade, Blitz Logic, Speed Freak, First Responder): the engine's own rows
          .concat((d.speedFeatures || []).map(function (r) { return bdRow(r.label, r.val); }))
          .concat(dg.speedPenalty ? [bdRow("Bulky · " + dg.armor.name, dg.speedPenalty)] : [])
          .concat(spLoadFlat ? [bdRow("Encumbered", spLoadFlat)] : [])
          .concat(spCondFlat ? [bdRow("Conditions", spCondFlat)] : [])
          .concat(spRest ? [bdRow(spRestLabel, spRest)] : []),
        foot: [d.lineageSpeedFirstRound ? "+" + d.lineageSpeedFirstRound + " Speed during the first round of any combat (Tuned Synapses)." : null,
               spEnc.noDash ? (spEnc.dragging ? "Dragging: no Dash." : "Overloaded: no Dash.") : null].filter(Boolean).join(" ") || null,
        // Movement & Terrain holds what Speed buys (costs, Difficult Terrain); its Speed reductions
        // entry is listed while something here is reducing it
        rules: [["bx-space", "Space, Speed & Area"], ["mv-move", "Movement & Terrain"]]
          .concat(spReduced || dg.speedPenalty ? [["mv-move/speed-reductions", "Speed reductions"]] : [])
          .concat(d.encumbrance && d.encumbrance.speedDelta ? [["sk-load", "Encumbrance & Load"]] : []) },
      /* PHB p. 58: "Roll d20 + Caliber + Agility Modifier or Wits Modifier." The player picks the
         modifier (ch.initAttr), defaulting to the higher; the picker sits in the panel. */
      INIT: { title: "Initiative", total: initVal, sign: true,
        formula: "Caliber + Agility or Wits Modifier (your pick" + (init.chosen ? "" : ", the higher by default") + ")" + (d.lineageInit && d.lineageInit.caliber ? " + lineage" : "") + (d.cyberInit ? " + chrome" : "") + (fx.init ? " + conditions" : ""),
        rows: [bdRow("Caliber", init.caliber), bdRow((initAttr === "WIT" ? "Wits" : "Agility") + " modifier" + (init.chosen ? " (your pick)" : " (the higher of Agility/Wits)"), initMod, chromeNote(initAttr))]
          .concat(d.lineageInit && d.lineageInit.caliber ? [bdRow("Lineage · Static Premonition", d.lineageInit.caliber)] : [])
          .concat(d.cyberInit ? [bdRow("Chrome · Reflex Booster", d.cyberInit)] : [])
          .concat(fx.init ? [bdRow("Conditions", fx.init)] : []),
        // the Edge names every source the engine found (Tuned Synapses, First Responder, Veteran Instincts); it never stacks
        foot: ("Initiative roll = d20 + this. A tie goes to the higher modifier used (" + init.attrName + " " + eng.fmtMod(initMod) + ")." + (init.edge
          ? " Roll with Edge (" + ((init.edgeSources && init.edgeSources.length) ? init.edgeSources.join(", ") : "Tuned Synapses") + ")." : "")
          + (init.overrides || []).filter(function (o) { return o.source === "Risk Assessment"; }).map(function () { return " Risk Assessment: Wits in place of Agility."; }).join("")
          + (init.social ? " Social Encounters (Cold Reader): " + init.social.label + ", with Edge; Presence in place of Wits." : "")),
        rules: [["ref-round", "Initiative & the Round"]] },
      // Size is derived from height, and its only mechanical reach is the
      // Encumbrance Threshold and comparison (grappling, moving through a
      // space, the Body Gate). It never touches a d20 roll, Defense, or Speed.
      SIZE: (function () {
        var band = (R.lineageHeight || {})[ch.lineage] || null;
        var foot = (R.sizeFootprint || {})[d.size];
        var trait = (R.sizeTraits || {})[d.size];
        var rows = [];
        // stored as decimal feet, shown as feet and inches (engine.fmtFtIn): 5.5 reads "5 ft 6 in"
        if (d.heightFt != null) rows.push({ label: "Height", val: eng.fmtFtIn(d.heightFt), raw: true });
        if (band) rows.push({ label: "Lineage range", val: band.fixed ? eng.fmtFtIn(band.min) + ", no variance" : eng.fmtFtIn(band.min) + " to " + eng.fmtFtIn(band.max), raw: true });
        if (foot) rows.push({ label: "Footprint", val: foot.square, raw: true });
        if (trait && trait.encumbrance) rows.push(bdRow("Encumbrance Threshold", trait.encumbrance));
        /* Heavy Payload counts you one Size larger FOR GRAPPLING ONLY. Stated as a row here
           rather than moved into d.size, which would be wrong twice: Size also feeds
           sizeEncumbranceAdj, and the feature already grants its own separate +2 Threshold
           at engine.js, so promoting the Size would pay that bonus a second time. */
        if (eng.activeLineageFeatures(ch).indexOf("Heavy Payload") !== -1) {
          rows.push({ label: "Grappling only (Heavy Payload)", val: "counts one Size larger", raw: true });
        }
        return { title: "Size", total: d.size || "not set", sign: false,
          formula: "derived from height; a boundary height takes the larger category",
          empty: d.size ? null : "Pick a height on the #PRINT tab to set your Size.",
          rows: rows,
          foot: trait ? trait.text : null,
          rules: [["ref-size", "Size"], ["sk-load", "Encumbrance & Load"]] };
      })(),
      /* STATIC, the Chrome Tax (19 Nov 2026, the author's call): Total Static from installed chrome, the Threshold it reaches,
         and what that costs. Read from derive (d.chromeTax), the number the Stash tab's Cybernetic Frame shows. */
      STATIC: (function () {
        var tx = d.chromeTax || { total: 0, index: 0, name: "Safe Capacity", resDiePenalty: 0, fpPenalty: 0, effects: [] };
        var rows = eng.installedCyberware(ch).map(function (cw) { return { label: (cw.name || cw.base) + (cw.side ? " (" + cw.side + ")" : ""), val: (cw.sp || 0) + " SP", raw: true }; });
        rows.push({ label: "Threshold", val: "T" + tx.index + " · " + tx.name, raw: true });
        if (tx.resDiePenalty) rows.push({ label: "Resilience Dice", val: -tx.resDiePenalty, note: tx.held ? "restored on a Long Rest" : null });
        if (tx.fpPenalty && d.flow) rows.push({ label: "Max Flow Points", val: -tx.fpPenalty });
        return { title: "Static", total: tx.total, sign: false,
          formula: "Total Static: the SP of every installed implant, across the whole body; the Threshold it reaches is the Chrome Tax",
          empty: rows.length > 1 ? null : "No chrome installed: no Static, no Chrome Tax.",
          rows: rows,
          foot: (tx.effects || []).length ? tx.effects.join(" ") : (tx.index ? null : "Safe capacity: no penalty."),
          rules: [["gr-chrome/the-chrome-tax", "Chrome Tax"]] };
      })()
    };
    return { dg: dg, init: init, initAttr: initAttr, initVal: initVal, spDisplay: spDisplay, defAttrName: defAttrName, BD: BD };
  }

  /* THE DEFENSIVE LOADOUT, as data (P3): worn armor, its mods, a wielded shield and an attuned Focus, one chip each, with
     what it contributes. { label, name, tip, color, onclick }: onclick only on the Ablative Coating, the one with live state. */
  function defenseLoadoutFor(ch, d, dg) {
    function gchip(label, name, parts, color, onclick) { return { label: label, name: name, tip: parts, color: color, onclick: onclick || null }; }
    var chips = [];
    var DUE_TIP = "Lease installment due; it grants none of its benefits until you pay (Stash > Gear).";
    if (dg.armor) {
      if (dg.armorLapsed) chips.push(gchip("ARMOR · LEASE DUE", dg.armor.name, DUE_TIP, "var(--danger)"));
      else { var ap = [dg.armorDRLost ? dg.armorDR + " of " + dg.armorBaseDR + " DR" : dg.armorDR + " DR"]; if (dg.blockBonus) ap.push("+" + dg.blockBonus + " Block"); if (dg.armor.wardDie && !dg.focus) ap.push(dg.armor.wardDie + " Ward"); if (dg.speedPenalty) ap.push(dg.speedPenalty + " SPD"); if (dg.armor.slots) ap.push(dg.armor.slots + " slots"); chips.push(gchip("ARMOR", dg.armor.name, ap.join(" · "), "var(--success)")); }
      /* An unanswered damage-type menu on the suit you are WEARING. The Resistances list
         cannot show it, because an unanswered menu grants nothing and so has no row there,
         and the ARMOR chip beside this one never asks. The Ablative Coating got its own
         play-time chip when it shipped and the four suits did not, which is the third time
         this exact hole has been filled: a marker that only the player who had already
         opened the control could see. engine.armorResistOwed was written for it and had no
         caller in the app until now. Not drawn for a lapsed suit, which grants nothing
         either way and says so one chip to the left. */
      if (!dg.armorLapsed && eng.armorResistOwed) {
        var resOwed = eng.armorResistOwed(ch, dg.armorKey, dg.armor);
        if (resOwed > 0) {
          /* Two sentences rather than one, because the Reliquary Shell picks TWO and owing one
             of them is a real state: the type already chosen is granting, and a tooltip saying
             the suit "is granting none" would be flatly false while a row for it sits in the
             Resistances list one panel away. */
          var resHave = eng.armorResistPicks ? eng.armorResistPicks(ch, dg.armorKey, dg.armor).length : 0;
          var resTip = resHave
            ? dg.armor.name + " grants Resistance to two damage types of your choice. You have chosen one, which applies; the second grants nothing until you choose it."
            : dg.armor.name + " grants Resistance to " + (resOwed > 1 ? "two damage types" : "a damage type")
                + " of your choice. Until you choose, it grants none.";
          chips.push(gchip("ARMOR · RESISTANCE", resOwed + " unchosen",
            resTip + " Choose on the suit's card in Stash > Gear.", "var(--warn)"));
        }
      }
    }
    // installed Armor Mods (Impact Table) on the worn suit; a leased mod in arrears is dark
    if (dg.armor && EN.armorMods) {
      // dg.armorKey is the WORN suit's entry: since 2026-08-12 a spare of the same name
      // carries its own mods, so the Block card has to name the piece, not the type.
      (eng.armorModsOn ? eng.armorModsOn(ch, dg.armorKey) : []).forEach(function (k) {
        var m = EN.armorMods.byKey[k]; if (!m) return;
        var mLapsed = eng.leaseLapsed && eng.leaseLapsed(ch, m.name);
        if (mLapsed) { chips.push(gchip("MOD · LEASE DUE", m.name, DUE_TIP, "var(--danger)")); return; }
        /* A lapsed SUIT grants nothing and neither do its mods. The engine has always said so
           in two places, armorModDR returning 0 and hazardMitigations answering "its lease has
           lapsed, so its mods grant nothing", but this loop checked only the MOD's own lease
           and printed the catalog line regardless. That was over-generous while every chip
           here was a label. It stopped being harmless the moment one of them became a control:
           an Ablative Coating on a lapsed Bailiff Rig would have read MOD BALLISTIC, claimed a
           Resistance damageResistances was not granting, and offered to burn it. */
        if (dg.armorLapsed) {
          chips.push(gchip("MOD · INERT", m.name,
            m.name + " is fitted to " + dg.armor.name + ", whose lease installment is due. A lapsed suit's mods grant nothing until you pay (Stash > Gear).",
            "var(--text3)"));
          return;
        }
        /* The Ablative Coating is the only mod with live state, so its chip reports it and
           flips it. The burn happens mid-fight, and the only other control for it is the mod
           bench, three selections deep on another tab: nobody is walking there between a hit
           and the next attack roll. Both controls read the same engine answer, so the chip and
           the bench cannot disagree; the lapse gate above is what keeps the chip and the
           RESISTANCE LIST in step, since ablativeState is asked about one suit by key and
           knows nothing about which suit is worn or whether its lease is paid. */
        if (m.key === "ablative-coating" && eng.ablativeState) {
          var ab = eng.ablativeState(ch, dg.armorKey);
          if (ab.options) {
            if (!ab.type) {
              chips.push(gchip("MOD · UNTUNED", m.name,
                "Choose Ballistic, Piercing, Slashing or Bludgeoning for this coating on the Impact Table bench (Gear > Workbench). Until you do, it grants nothing.",
                "var(--warn)"));
            } else {
              chips.push(gchip(ab.spent ? "MOD · SPENT" : "MOD · " + ab.type.toUpperCase(), m.name,
                ab.spent
                  ? "Burned away; it grants no Resistance until you re-layer it in Downtime. Click to re-layer."
                  : "Resistance to " + ab.type + ". Click when it burns away stopping a hit of that type that would have carried through to your Wounds.",
                ab.spent ? "var(--text3)" : "var(--ember)",
                function () {
                  store.update(function (c) {
                    c.ablativeCoating = c.ablativeCoating || Object.create(null);
                    c.ablativeCoating[dg.armorKey] = { type: ab.type, spent: !ab.spent };
                  });
                }));
            }
            return;
          }
        }
        chips.push(gchip("MOD", m.name, m.grants + ". " + m.effect, "var(--ember)"));
      });
    }
    if (dg.shield) {
      if (dg.shieldLapsed) chips.push(gchip("SHIELD · LEASE DUE", dg.shield.name, DUE_TIP, "var(--danger)"));
      else if (!dg.shieldAlive) {
        // 0 Durability boxes: a physical shield is wreckage, an emitter has gone dark
        chips.push(gchip(dg.shieldEmitter ? "SHIELD · DARK" : "SHIELD · DESTROYED", dg.shield.name,
          dg.shieldEmitter ? "Emitter overloaded; grants nothing until it resets or is repaired"
                           : "Beyond repair; the wreck counts as salvage", "var(--danger)"));
      } else {
        var spv = [(dg.shieldDef >= 0 ? "+" : "") + dg.shieldDef + " DEF"];
        if (dg.shieldBlockDie) spv.push(dg.shieldBlockDie + " Block");
        if (dg.shieldWearThreshold) spv.push("Wear " + dg.shieldWearThreshold);
        spv.push("□".repeat(dg.shieldBoxesLeft) + "■".repeat(dg.shieldSpent));
        chips.push(gchip("SHIELD", dg.shield.name, spv.join(" · "), "var(--accent)"));
      }
    }
    if (dg.focus) {
      if (dg.focusLapsed) chips.push(gchip("FOCUS · LEASE DUE", dg.focus.name, DUE_TIP, "var(--danger)"));
      else chips.push(gchip("FOCUS", dg.focus.name, (dg.focus.wardDie || "") + " Ward", "var(--flow)"));
    }
    return chips;
  }

  /* ACTIVE DEFENSES (P3): which the Freelancer can use right now, what each one does with the gear in hand, and the
     spec the Defensive Impulse tray rolls. Lifted whole from the Defense panel; the Block row's wear controls are DOM and stay
     with each screen. realWeaponRows is equippedRowsFor(ch) less the unarmed augments. */
  function defenseModelFor(ch, d, dg, realWeaponRows) {
    var resDie = d.resilienceDie ? "d" + d.resilienceDie : "Resilience Die";
    var acro = d.skills.find(function (s) { return s.name === "Acrobatics"; });
    // d.attuned is the derived predicate; d.flow stays the Reservoir object, which is what
    // rebound actually reads. Two questions, two names, deliberately.
    var attuned = !!d.attuned;
    // Resurge rebounds your Flow Modifier with a floor of 1 (28 September rule text).
    var rebound = d.flow ? Math.max(1, d.flow.attack) : null;
    var focusDie = dg.wardDie || null, focusName = dg.focus ? dg.focus.name : (dg.armor && dg.armor.wardDie ? dg.armor.name : null);
    /* A real melee weapon die for the Parry row. Unarmed AUGMENTS (Knuckles,
       Shock Gloves) are deliberately skipped: their catalog `damage` is what they
       ADD to a punch, not a die you roll instead of one, so reading it here made
       strapping them on lower your Parry below the bare fist they improve. With
       no real weapon the row falls through to the resolved unarmed strike, which
       already has the augment folded into it. */
    function realMeleeWeapon(n) {
      var w = findWeapon(n);
      if (!w || eng.isUnarmedAugmentName(w.name)) return null;
      return (w.group === "Simple" || w.group === "Martial") ? w : null;
    }
    // Parry also accepts bare hands, so the unarmed strike's own damage is a
    // parry source: the resolved die if anything granted one, else the flat 1.
    var uParryDie = d.unarmed.die, uParryFlat = d.unarmed.flat;
    /* THE PARRY SOURCES, resolved once, best first. Everything that renders or
       rolls a Parry reads this list; there is no second place that decides.

       It used to be a precedence CHAIN, weapon then shield then fists, first match
       wins, written out twice (the row summary and the tray). Three things fell out
       of that, and all three reproduced:
         a 1d4 Scrap Shield beat a resolved 1d8 unarmed strike, so strapping on a
           shield HALVED your Parry;
         a Dagger listed before a Greatsword beat 2d6 with 1d4, purely on list order;
         bare hands with no die read "Roll 1", which is not a die and not rollable.

       The book does not describe a chain. Parry's Effect is "Roll your equipped
       weapon's damage die, Oomph included ... or your unarmed strike damage if your
       hands are what you brought", and it ends "If you are dual-wielding, choose which
       weapon you parry with and roll its damage die." So this offers the CHOICE,
       ordered by expected value so the default is the best one and the common case is
       still one tap.

       ONE SOURCE PER EQUIPPED PIECE, each rolling weaponGrip(ch, it, entryKey).dice:
       the die for the grip it is held in, Oomph included (the author's decision 6,
       2026-10-16), so a two-handed Longsword parries 1d10 and a Greatsword with a
       Weighted Head parries 2d8. Parts and grip are per entry, so two copies of one
       weapon can parry with different dice and are listed apart (by their row label).

       A SHIELD IS NOT A SOURCE HERE, and that is the correction that matters most.
       The app used to parry with the shield's `blockDie`, which is not a damage die:
       it belongs to Block, whose Effect is "Roll your Shield's Block die (if you
       carry one) and add your armor's flat Block Bonus". Parry rolls a DAMAGE die,
       and no shield in the catalog has one. Verified against both live manuscripts
       on 2026-08-11: Part 3's Physical Shields table is Name / Price / Defense /
       Block / Traits with no damage column, there is no shield bash anywhere in
       either book, and Parry never names a die for a shield.
       A shield still SATISFIES Parry's Requirement ("a Simple Weapon, Martial
       Weapon, or physical Shield equipped, or be fighting unarmed"), so carrying one
       does not stop you parrying. It just contributes no die, and you roll a damage
       die you actually have: a weapon's, or your fists'. */
    function parryValue(s) { return s.sides ? s.n * (s.sides + 1) / 2 : (s.flat || 0); }
    function parrySources() {
      var out = [];
      realWeaponRows.forEach(function (r) {
        var w = realMeleeWeapon(r.name);
        if (!w) return;
        /* r56: a weapon still Racked (stowed, not taken out) parries nothing. Parry needs it
           "equipped" in hand, and a Holster or Scabbard's free draw comes only with your first
           attack, which a Parry is not. TAKE OUT puts it back on this list. */
        var pE = eng.findEntry ? eng.findEntry(ch, r.key) : null;
        if (pE && eng.stowedInfo && eng.stowedInfo(ch, pE)) return;
        var g = eng.weaponGrip(ch, w, r.key);
        var m = String(g.dice || "").match(/(\d*)d(\d+)/);
        if (!m) return;
        out.push({ key: "w:" + r.key, label: r.label || w.name, kind: "weapon",
                   n: parseInt(m[1] || "1", 10), sides: parseInt(m[2], 10),
                   why: g.why || "" });
      });
      var um = uParryDie ? /(\d*)d(\d+)/.exec(uParryDie) : null;
      if (um) out.push({ key: "unarmed", label: "your unarmed strike", kind: "unarmed",
                         n: parseInt(um[1] || "1", 10), sides: parseInt(um[2], 10) });
      else out.push({ key: "unarmed", label: "your unarmed strike", kind: "unarmed", flat: uParryFlat });
      out.sort(function (a, b) { return parryValue(b) - parryValue(a); });
      return out;
    }
    function parryText(s) {
      if (!s) return "nothing to parry with";
      return s.sides ? "Roll " + s.n + "d" + s.sides + " (" + s.label + "), subtract from incoming damage"
                     : "Bare hands with no die behind them: subtract " + (s.flat || 0) + " from incoming damage";
    }
    var pSources = parrySources(), pBest = pSources[0];
    // Block works with a shield, a flat Block Bonus, or the Plated trait; a shield's
    // die stacks on top. Gear whose lease is in arrears grants none of this.
    var liveShield = (dg.shield && !dg.shieldLapsed && dg.shieldAlive) ? dg.shield : null;
    var plated = !!(dg.armor && !dg.armorLapsed && (dg.armor.traits || []).indexOf("Plated") !== -1);
    var blockBonus = dg.blockBonus || 0;
    var platedHalf = plated ? Math.floor((dg.armorDR || 0) / 2) : 0;
    var canBlock = !!liveShield || blockBonus > 0 || plated;
    /* Reactive Plating is the one Block-boosting mod (PHB, Armor Mods: "When you choose Block, add
       +1d6 to the damage prevented. This stacks with the Plated trait's Block benefit, the suit's
       listed Block Bonus, and shield dice."), and the Block Effect names such mods: "any other Block
       benefits you have (the Plated trait, Block-boosting mods)". Same guards as the Block card's
       mod loop: a lapsed suit grants nothing and neither do its mods, and a leased mod in arrears
       is dark. */
    var reactive = !!(dg.armor && !dg.armorLapsed && eng.armorModsOn
      && eng.armorModsOn(ch, dg.armorKey).indexOf("reactive-plating") !== -1
      && !(eng.leaseLapsed && eng.leaseLapsed(ch, "Reactive Plating")));
    var shieldRolls = !!(liveShield && dg.shieldBlockDie);
    // in the Effect's order: "Roll your Shield's Block die (if you carry one) and add your armor's flat
    // Block Bonus and any other Block benefits you have (the Plated trait, Block-boosting mods)"
    var blockAdds = [];
    if (shieldRolls) blockAdds.push(dg.shieldBlockDie + " (" + liveShield.name + ")");
    if (blockBonus) blockAdds.push(blockBonus + " Block Bonus");
    if (platedHalf) blockAdds.push(platedHalf + " half-DR (Plated)");
    if (reactive) blockAdds.push("1d6 (Reactive Plating)");
    // Shield Durability: a Blocked hit whose RAW damage meets the Wear Threshold
    // marks a box, as does any Blocked critical. Offered as a one-tap control on
    // the Block row, since that is the only moment it can happen.
    // The one writer answers with what it did, and the toast reads THAT. It used to
    // re-derive "boxes left" out here by adding the delta to ch.shieldWear again,
    // after store.update had already added it to the same object, so every click
    // counted twice: a 3-box Riot Shield announced its destruction at 2 boxes spent
    // while still alive and still granting its Block die, and a 2-box Scrap Shield
    // announced it on the first click. Nothing outside the engine derives this now.
    function markShieldWear(delta) {
      if (!dg.shield || !dg.shieldKey) return;
      var res = null;
      store.update(function (c) { res = eng.applyShieldWear(c, dg.shieldKey, delta); });
      if (!res || !res.changed) return;
      if (delta > 0 && res.destroyed) toast(res.emitter ? res.name + " overloaded and went dark." : res.name + " is destroyed; the wreck is salvage.");
    }
    /* Armor DR is mutable, and this is the moment it moves: Demolition Engine
       attacking worn armor, a Blackware Hand Razors crit, a caustic environment.
       Damage only; the two repair lanes (shop and bench) are priced work on the
       Impact Table, and the one-point UNDO here is for a misclick, not a lane.
       A clean repair's quality edge is spent first, absorbing the point for free. */
    function markArmorDR(delta) {
      var st = dg.armorState;
      if (!st || !st.key || !st.base) return;
      var res = null;
      store.update(function (c) { res = eng.applyArmorDamage(c, st.key, delta); });
      if (!res) return;
      if (res.absorbed) { toast(st.name + ": the freshly seated plate absorbs the hit. No DR lost."); return; }
      if (delta > 0 && res.breached) toast(st.name + " is breached at 0 DR; rebuilding it is a full Project on the Impact Table.");
    }
    // Per-defense roll specs for the Defensive Impulse tray. Dice come from live
    // gear, so a Ward reads the attuned Focus and a Parry reads the equipped melee
    // weapon rather than a fixed die.
    function parseDie(str) { var m = /(\d*)d(\d+)/.exec(String(str || "")); return m ? { n: parseInt(m[1] || "1", 10), sides: parseInt(m[2], 10), label: (m[1] || "1") + "d" + m[2] } : null; }
    // (firstMeleeDie lived here and was the first half of Parry's precedence chain:
    //  "the first equipped melee weapon", which handed a Dagger the parry over a
    //  Greatsword on list order alone. parrySources() replaced it and nothing else
    //  called it, so it is gone rather than left for someone to wire back in.)
    // Resurge and Siphon cost FP: the book says so once, in the Active Defense rules (no longer in the two entries)
    var FP_NOTE = "Costs 1 FP on top of the Impulse Action; at 0 FP it counts as an Overdraw of 1 FP.";
    function defSpec(name) {
      var base = { name: name, baseDefense: d.defense, dice: [], flat: [],
        // the Damage Order's step 3 for the tray's damage-type pick: DR only where the type takes it, then Resistance
        mitigate: function (amount, type, opts) { return eng.netDamage(d, amount, type, opts); },
        attuned: !!d.attuned };
      if (name === "Block") {
        var sd = liveShield ? parseDie(dg.shieldBlockDie) : null;
        if (sd) { sd.label = liveShield.name; base.dice.push(sd); }
        if (blockBonus) base.flat.push({ label: "Block Bonus", value: blockBonus });
        if (platedHalf) base.flat.push({ label: "Plated half-DR", value: platedHalf });
        // Reactive Plating's "+1d6 to the damage prevented" is a die, so it rolls with the shield's
        if (reactive) base.dice.push({ n: 1, sides: 6, label: "Reactive Plating" });
        // "Prevent that much of the incoming damage": Block is a step 2 reduction like Parry or Ward, and
        // Armor DR comes off after it (Damage Order, step 3), so DR is not in this total any more
        base.note = "Roll your Shield's Block die (if you carry one) and add your Block Bonus and any other Block benefits you have (the Plated trait's half DR, Block-boosting mods such as Reactive Plating's +1d6). Prevent that much of the incoming damage; your Armor DR (" + (d.armorDR || 0) + ") still comes off after, against Standard Physical Damage. Physical attack damage only." + wearNote;
        return base;
      }
      if (name === "Brace") {
        // "Roll 1d10 + Body Modifier and subtract the result from the incoming damage." (PHB,
        // Active Defenses). The book prints no Requirement, so every Freelancer can use it;
        // the Body Modifier is the live one.
        base.dice.push({ n: 1, sides: 10, label: "d10" });
        base.flat.push({ label: "Body Modifier", value: d.attributes.BOD.mod });
        base.note = "Roll 1d10 + Body Modifier and subtract the result from the incoming damage. Falls, collisions, explosions, or forced impact only.";
        return base;
      }
      if (name === "Dodge") {
        // take the same Acrobatics total the row summary advertises, so the
        // tray and the row cannot drift apart
        base.mode = "defense";
        base.bonus = acro ? acro.total : d.attributes.AGI.mod;
        base.note = "Raise your Defense against this hit. On a miss you may shift 1 space. Melee or non-ballistic physical attacks only.";
        return base;
      }
      if (name === "Parry") {
        /* One list, best first, and the player picks. `applySource` is what the
           tray's chips call, so switching implement re-reads this same resolver
           rather than deriving a second answer somewhere else. */
        base.sources = pSources;
        base.applySource = function (key) {
          var s = pSources.find(function (x) { return x.key === key; }) || pBest;
          base.sourceKey = s.key;
          base.dice = []; base.flat = [];
          if (s.sides) base.dice.push({ n: s.n, sides: s.sides, label: s.label });
          else base.flat.push({ label: s.label, value: s.flat || 0 });
          base.note = (s.sides
            ? "Roll " + s.n + "d" + s.sides + " (" + s.label + ") and subtract it from the incoming damage."
            : "Bare hands with no die behind them: subtract " + (s.flat || 0) + " from the incoming damage.")
            + " Melee or thrown attacks only." + (pSources.length > 1 ? " You choose what you parry with." : "");
          return base;
        };
        return base.applySource(pBest && pBest.key);
      }
      if (name === "Resurge") {
        base.dice.push({ n: 1, sides: d.resilienceDie || 6, label: "d" + (d.resilienceDie || 6) });
        base.onZero = "Reduced to 0: the Flow attack rebounds for " + (rebound != null ? rebound : "your Flow Modifier (minimum 1)") + " Resonant damage.";
        base.note = "Against a Flow attack. Roll your Resilience Die and subtract it; if the damage drops to 0, it rebounds. " + FP_NOTE;
        return base;
      }
      if (name === "Siphon") {
        base.dice.push({ n: 1, sides: d.resilienceDie || 6, label: "d" + (d.resilienceDie || 6) });
        base.onRoll = function (t) { return "Restore " + t + " Vigor."; };
        base.note = "Against elemental or Flow damage. Roll your Resilience Die, subtract it, and restore Vigor equal to the damage it negates. " + FP_NOTE;
        return base;
      }
      if (name === "Ward") {
        base.dice.push({ n: 1, sides: d.resilienceDie || 6, label: "d" + (d.resilienceDie || 6) });
        var wd = parseDie(dg.wardDie);
        if (wd) { wd.label = (dg.focus && dg.focus.name) || "Ward"; base.dice.push(wd); }
        // the die it names is the one pushed above, the Resilience Die, not a fixed d6
        base.note = "Roll your Resilience Die (d" + (d.resilienceDie || 6) + ")" + (wd ? " plus your Focus die" : "") + " and subtract the total from the incoming damage. Ward costs no FP.";
        return base;
      }
      base.note = "";
      return base;
    }
    var wearNote = dg.shield && dg.shieldWearThreshold
      ? " Wear " + dg.shieldWearThreshold + ": a Blocked hit of " + dg.shieldWearThreshold + "+ raw damage, or any Blocked critical, marks a box (" + dg.shieldBoxesLeft + "/" + dg.shieldBoxesMax + " left)."
      : "";
    /* Dodge's Trigger Limit: "The GM may rule a Freelancer can't Dodge while wearing Heavy Armor or
       while Grappled or Restrained." Flagged on the row when it applies, never enforced. */
    var inHeavy = !!(dg.armor && dg.armor.group === "Heavy Armor");
    var heldFast = (ch.conditions || []).filter(function (n) { return n === "Grappled" || n === "Restrained"; });
    var dodgeGm = (inHeavy || heldFast.length)
      ? " · the GM may rule you can't Dodge " + (inHeavy ? "in Heavy Armor" : "") + (inHeavy && heldFast.length ? " or " : "") + (heldFast.length ? "while " + heldFast.join(" or ") : "")
      : "";
    var DEF_LIVE = {
      Block:   { avail: canBlock, req: "a shield, a Block Bonus, or Plated armor",
                 summary: (blockAdds.length
                   ? "Prevent " + blockAdds.join(" + ") + " of the incoming damage" + ((shieldRolls || reactive) ? "" : ", no roll")
                   : "Prevent damage with your shield or plating") + "; physical attacks only" + wearNote },
      // no requirement: every Freelancer can Brace, so the row is always listed
      Brace:   { avail: true, req: "",
                 summary: "Roll 1d10 " + eng.fmtMod(d.attributes.BOD.mod) + " (Body), subtract from incoming damage; falls, collisions, explosions, forced impact" },
      Dodge:   { avail: true, req: "",
                 summary: (acro ? "+" + acro.total + " Defense" : "+Agility + Acrobatics to Defense") + " vs this hit; on a miss, shift 1 space" + dodgeGm },
      // "or be fighting unarmed": bare hands always satisfy the requirement, so
      // Parry is never unavailable. The row names the BEST source and says how many
      // others there are; the tray is where you switch. Both read parrySources().
      Parry:   { avail: true, req: "a Simple or Martial weapon, a physical Shield, or bare hands",
                 summary: parryText(pBest) + (pSources.length > 1 ? " · " + pSources.length + " to choose from" : "") },
      Resurge: { avail: attuned, req: "Flow attunement",
                 summary: "Roll " + resDie + " vs Flow attacks; reduce to 0 → rebound " + (rebound != null ? rebound : "your Flow Modifier (minimum 1)") + " Resonant" },
      Siphon:  { avail: attuned, req: "Flow attunement",
                 summary: "Roll " + resDie + " vs elemental/Flow damage; restore the damage it negates as Vigor" },
      Ward:    { avail: !!focusDie || attuned, req: "a Warding Focus or class feature",
                 // "Ward costs no FP." (16 October handoff); Resurge and Siphon still do
                 summary: "Roll " + resDie + (focusDie ? " + " + focusDie + " (" + focusName + ")" : "") + ", subtract from incoming damage; no FP" }
    };
    return { markShieldWear: markShieldWear, markArmorDR: markArmorDR, defSpec: defSpec, DEF_LIVE: DEF_LIVE };
  }

  /* THE FEATURE LIST (P3): the record's features with the scaffolding dropped, the class resource's abilities broken out
     one a row, and each one's action type, limit and use counter read. activeFeats are the abilities; passiveFeats the
     features a Freelancer simply has. Lifted whole from render. */
  function featsFor(ch, d) {
    // only features with usable mechanics belong on the play-sheet; drop progression
    // scaffolding ("choose a subclass / Universal Upgrade" prompts) and scaling
    // reminders like "Cheap Shot (3d6)" whose base feature is already listed
    var SCAFFOLD_FEATURE = /^(Universal Upgrade|Subclass Feature|Subclass Capstone|Awakening Milestone)$|\bSubclass$/;
    var kept = d.features.filter(function (f) {
      if (SCAFFOLD_FEATURE.test(f.name)) return false;
      var base = f.name.replace(/\s*\(.*\)$/, "");
      if (base !== f.name && d.features.some(function (o) { return o !== f && o.name === base; })) return false;
      return true;
    });
    // break the bundled resource feature (Moxie/Overdrive/Triage/... ability list) into its own
    // rows, each tagged with the ability's action type and per-ability resource cost chip
    var FEATURE_EXPANSIONS = resourceExpansion(ch, d);
    var resUp = (d.resource && d.resource.name) ? d.resource.name.toUpperCase() : "";
    var expanded = [];
    kept.forEach(function (f) {
      var exp = FEATURE_EXPANSIONS[f.name];
      if (exp) {
        exp.subs.forEach(function (s) {
          /* A variable spend shows its RANGE, not a flat 1. The ceiling is the general
             Variable Costs rule (EN.resourceRules.variableCosts): no single activation may
             spend more than your Caliber. Shown as the smaller of Caliber and the pool,
             because a cap you cannot afford is not the real limit. A falsy cost renders no
             chip at all, which is what Spite wants: it costs no Overdrive. */
          var _chip = s.cost ? s.cost + " " + resUp : null;
          if (s.costVariable) {
            var _cap = Math.max(s.cost || 1, Math.min(d.caliber || 1, (d.resource && d.resource.max) || (d.caliber || 1)));
            _chip = (s.cost || 1) + " to " + _cap + " " + resUp;
          }
          expanded.push({ key: s.key, name: s.name, source: f.source, level: f.level, text: s.text,
                          _cost: s.action || actionCost(s.text), chip: _chip, requirements: s.requirements });
        });
      } else expanded.push(f);
    });
    var feats = expanded.map(function (f, i) {
      // an explicit "(Active)"/"(Passive)" marker overrides the text-based cost parse,
      // then comes off the displayed title
      var forced = /\(Active\)\s*$/i.test(f.name) ? "active" : (/\(Passive\)\s*$/i.test(f.name) ? "passive" : null);
      // an explicit `action` on the data row beats the text parse, which guessed from prose and
      // read "cannot take Impulse Actions" in Pollen Haze as though the feature COST an Impulse
      var cost = f._cost || f.action || actionCost(f.text);
      if (forced === "active" && cost === "Passive") cost = "Active";
      if (forced === "passive") cost = "Passive";
      return { id: "act-" + i, key: f.key || null, name: f.name.replace(/\s*\((Active|Passive)\)\s*$/i, ""), src: f.source + " · L" + f.level,
               // noTracker: the feature's "once per scene" is about something other than its own use (A Sucker Born Every Minute's new Mark)
               text: f.text, cost: cost, limited: isLimited(f.text), chip: f.chip, uses: f.noTracker ? null : parseUses(f.text, d),
               requirements: f.requirements };
    });
    // active vs passive split of the computed features (markers already folded into cost)
    var activeFeats = feats.filter(function (f) { return f.cost !== "Passive"; });
    var passiveFeats = feats.filter(function (f) { return f.cost === "Passive"; });
    return { kept: kept, expanded: expanded, activeFeats: activeFeats, passiveFeats: passiveFeats };
  }

  /* HARDWARE-DEPENDENT ABILITIES (P3): a Codebreaker's Bandwidth runs through a Smartdeck and a Stitcher's Triage through a
     Trauma Rig. null where the class needs none; else { state: ok | missing | bricked, ... }. Lifted whole from the Abilities tab. */
  function hardwareDepFor(ch, d) {
    if (!d.resource) return null;
    if (d.triage) {
      var t = d.rig || {};
      // a Stitcher improvising on a Scrap Rig is equipped, just badly
      if (t.scrapRig) return { state: "ok" };
      if (!t.rigTier) return { state: "missing", what: "Triage Rig", cat: "Trauma Rigs",
        title: "No Rig on you",
        say: "You know exactly what to do and have nothing to do it with. Triage Protocols run through a Triage Rig; steady hands and good intentions do not close a chest wound." };
      if (t.bricked) return { state: "bricked", what: "Triage Rig" };
      return { state: "ok" };
    }
    if ((d.grid || {}).isCodebreaker) {
      var dk = (d.grid || {}).deck;
      if (!dk) return { state: "missing", what: "Smartdeck", cat: "Smartdecks & B&E Buddies",
        title: "Nothing to jack into",
        say: "Every cipher you know is sitting behind glass. The #GRID does not care how good you are if you turned up without hardware." };
      if (dk.bricked) return { state: "bricked", what: "Smartdeck" };
      /* A Racked deck is stowed (30 Oct 2026): it goes through this same gate as no deck at all,
         so the Bandwidth abilities leave the list until it is taken out. The box offers TAKE OUT. */
      var dkE = dk.key ? eng.findEntry(ch, dk.key) : null;
      var stw = (dkE && eng.stowedInfo) ? eng.stowedInfo(ch, dkE) : null;
      var dkName = dk.type === "buddy" ? "B&E Buddy" : "Smartdeck";
      if (stw) return { state: "missing", stowed: stw, deckKey: dk.key, what: dkName,
        title: "Racked in your " + stw.gearName,
        say: "Your " + dk.tier + " " + dkName + " is stowed in your " + stw.gearName + ", not in hand. Nothing runs through it until you take it out." };
      return { state: "ok" };
    }
    return null;
  }

  function render(mount) {
    var ch = store.active();
    clear(mount);
    if (!ch || !ch.class) {
      mount.appendChild(el("div.muted-box", { style: { marginTop: "40px", padding: "40px" }, text: ch ? "Finish your #PRINT first; pick a class to power the combat dashboard." : "No Freelancer on file; register one on the #PRINT tab." }));
      return;
    }
    var d = eng.derive(ch);
    var s = state(ch, d);
    var fx = condEffects(ch, d);
    var blocks = [];

    /* sticky Active Condition Effects readout, pinned just under the tab rail */
    if (fx.notes.length) {
      var fxKey = fx.notes.join("|");
      if (_fxBox.closedKey !== fxKey) {
        var fxMin = _fxBox.mode === "min";
        var fxBtn = function (label, title, onclick) {
          return el("button", { title: title, onclick: onclick,
            style: { background: "transparent", border: "1px solid var(--border2)", color: "var(--text3)", borderRadius: "3px",
                     width: "18px", height: "18px", lineHeight: "1", fontSize: "10px", cursor: "pointer", padding: 0, flex: "0 0 auto" } }, label);
        };
        blocks.push(el("div", { style: { position: "sticky", top: "calc(var(--sticky-top) + 4px)", zIndex: 60, marginBottom: "12px" } }, [
          el("div", { style: { padding: fxMin ? "4px 10px" : "8px 10px", background: "var(--bg1)", border: "1px dashed var(--warn)",
                               borderRadius: "4px", boxShadow: "0 6px 18px rgba(0,0,0,.5)" } }, [
            el("div.row.between", { style: { alignItems: "center", gap: "8px" } }, [
              el("label.fl", { style: { color: "var(--warn)", margin: 0 }, text: "Active Condition Effects" + (fxMin ? " (" + fx.notes.length + ")" : "") }),
              el("div.row", { style: { gap: "6px" } }, [
                fxBtn(fxMin ? "▾" : "-", fxMin ? "Expand" : "Minimize", function () { _fxBox.mode = fxMin ? "open" : "min"; EN.app.render(); }),
                fxBtn("✕", "Close, reappears when active effects change", function () { _fxBox.closedKey = fxKey; EN.app.render(); })
              ])
            ])
          // each note leads with its condition's name, and every condition named links to its entry
          ].concat(fxMin ? [] : fx.notes.map(function (n) { return EN.ui.ruleText(el("p.help", { style: { margin: "2px 0" } }), "• " + n, { conditions: true }); })))
        ]));
      }
    }

    /* Languages (31 Oct 2026): a Human filed before the language rule never chose a tongue. Ask once, here,
       without blocking anything. Picking settles it; LATER hides this prompt for good (meta.languagePromptSeen),
       and the pick stays open on the #PRINT Species step either way. */
    if (ch.meta && ch.meta.filedAt && eng.speciesLanguageOwed && eng.speciesLanguageOwed(ch) && !ch.meta.languagePromptSeen
        && EN.builder && EN.builder.languagePicker) {
      var lp = EN.builder.languagePicker(ch);
      if (lp) blocks.push(el("div.lang-prompt", { style: { marginBottom: "14px" } }, [EN.ui.panel("Choose your second language", "SPECIES · HUMAN", [
        el("p.help", { style: { margin: "0 0 6px" }, text: "Your record has no Human language yet. Humans speak Common Trade and one more, chosen by where they grew up. Nothing else changes." }),
        lp,
        el("div.row", { style: { justifyContent: "flex-end" } }, [el("button.btn.sm.lang-later", { title: "Hide this prompt; you can still choose on the #PRINT Species step",
          onclick: function () { store.update(function (c) { c.meta = c.meta || {}; c.meta.languagePromptSeen = 1; }); } }, "LATER")])
      ], { corners: true })]));
    }

    /* THE STATUS RAIL HAS THEM (15 Nov 2026, the author's call). Where Classic's status rail is up (js/rail_shell.js, railOn),
       Vitality, Wounds and the three rests are on it, on every tab, so this tab does not draw them a second time: no rest
       buttons in the header and no Vitality panel. What the panel did rides on the rail (js/rail_hud.js, RAIL PARITY): Vigor,
       the damage order, the Critical colour, Death Saves and Stabilize, the rule links and the book's tooltips. The Wound
       damage Body Save prompt, which sat under the panel's Wounds bar, goes up with the banners; the rail shows a chip for it
       from any tab. #GRIDroid and '98 have no rail, so there both stay exactly as they were. */
    var railed = !!(EN.deck && EN.deck.shell && EN.deck.shell.railOn && EN.deck.shell.railOn());
    /* Nor the header line over the tab ("FREELANCER // live status · handle · class / subclass · L1 · CAL I"): the rail names
       the Freelancer, the class, the subclass and the level, and holds the Caliber in the level box's tooltip. The EDIT FREELY
       flag that line carried is in the top bar on every skin (js/app.js, paintActiveName). */
    /* On #GRIDOS '98's Freelancer desktop the line is a nameplate instead (js/w98_props.js, 23 Nov 2026): the level, the
       headshot, the name over the class and subclass; pressing it opens the Freelancer's Properties (the #PRINT card and record). */
    var plate = !railed && EN.w98props && EN.w98props.on && EN.w98props.on() ? EN.w98props.nameplate(ch, d) : null;
    if (!railed) blocks.push(el("div.row.between.wrap", { style: { marginBottom: "14px" } }, [
      /* Built from nodes, not from a string handed to innerHTML: the handle (or, with none, the first
         word of the name) is whatever a Freelancer's file holds, and a file imported by hand can hold
         an <img onerror> there. As text it prints as typed. The nodes are the ones the string made. */
      plate || el("h1", { style: { fontSize: "22px", letterSpacing: ".06em" } }, (function () {
        var handle = (ch.identity && ch.identity.handle) || (ch.name || "Unnamed").split(" ")[0];
        var cls = (d.classInfo && d.classInfo.name) || "";
        var sub = (d.subclassInfo && d.subclassInfo.name) || "";
        var classStr = cls ? (" · " + cls + (sub ? " / " + sub : "")) : "";
        var calRoman = ["I","II","III","IV","V"][(d.caliber || 1) - 1] || String(d.caliber || 1);
        var levelStr = " · L" + (d.level || 1) + " · CAL " + calRoman;
        var kids = ["FREELANCER ", el("span.dim3", { style: "font-size:13px", text: "// live status · " + handle + classStr + levelStr })];
        // the opt-in Edit freely switch (builder.js), flagged on the live sheet for the GM
        if (ch.editFreely === true) kids.push(" ", el("span.chip.edit-freely", { title: "Edit freely is on: this character's Talents and Lineage Evolutions can change at any time, outside the one retrain per level", text: "EDIT FREELY" }));
        return kids;
      })()),
      el("div.row.wrap", { style: { gap: "8px" } }, [
        el("div.pop-anchor", { style: { position: "relative" } }, [
          // opening the popover BEGINS the Short Rest: the dice left now decide the free die
          el("button.btn.sm" + (_pops.short ? ".primary" : ""), { onclick: function () { var was = _pops.short; closePops(); _pops.short = !was; if (!was) openShortRest(ch, s.rd); EN.app.render(); } }, iconLabel(ICON_SHORT_REST, "SHORT REST")),
          _pops.short ? (function () {
            var rdIn = el("input", { type: "number", min: 1, max: Math.max(1, s.rd), value: Math.min(_amts.rd, Math.max(1, s.rd)),
              oninput: function () { _amts.rd = Math.max(1, Number(this.value) || 1); },
              style: { width: "56px", textAlign: "center" } });
            return popFit(el("div", { style: { position: "absolute", right: 0, top: "calc(100% + 6px)", zIndex: 30, width: "262px",
                                        display: "flex", flexDirection: "column", gap: "10px", padding: "12px",
                                        background: "var(--bg2)", border: "1px solid var(--border2)", borderRadius: "4px",
                                        boxShadow: "0 8px 24px rgba(0,0,0,.55)", textAlign: "left" } }, [
              restBookFor("short", d),   // the book's Short Rest, then what TAKE SHORT REST itself does here
              restBreakflowLine(),
              (_shortBegin && _shortBegin.rec === ch && _shortBegin.rd <= 0 && !(d.chromeTax && d.chromeTax.deadBattery))
                ? el("p", { dataset: { shortFree: "1" }, style: { margin: 0, fontSize: "11.5px", lineHeight: "1.45", color: "var(--accent)" },
                    text: "You began this rest with 0 Resilience Dice: TAKE SHORT REST regains 1, and you may spend it before you close this." }) : null,
              el("div.row.wrap", { style: { gap: "8px", alignItems: "center" } }, [
                el("span.help", { style: { margin: 0 } }, [cxLink("rc-resilience/spending-resilience-dice", "Resilience Dice"), ":"]),
                el("span.mono", { style: { color: "var(--accent)" }, text: s.rd + " / " + s.rdMax + " (d" + d.resilienceDie + " " + eng.fmtMod(d.attributes.BOD.mod) + " BOD each"
                  + (feralMetabolismBonus(d) ? ", +" + feralMetabolismBonus(d) + " Feral Metabolism" : "") + ")" })
              ]),
              el("div.row", { style: { gap: "8px", alignItems: "center" } }, [
                rdIn,
                el("button.btn.sm", { disabled: s.rd <= 0, style: { flex: 1, justifyContent: "center" },
                  // this button lives in the Short Rest popover, so the spend is during a Short Rest
                  onclick: function () { spendResilience(ch, d, Math.min(_amts.rd, s.rd), { shortRest: true }); } },
                  s.rd > 0 ? "⚄ ROLL & HEAL" : "NO DICE LEFT")
              ]),
              el("button.btn.sm.primary", { style: { justifyContent: "center" }, onclick: function () { shortRest(ch, d); } }, iconLabel(ICON_SHORT_REST, "TAKE SHORT REST"))
            ]));
          })() : null
        ]),
        el("div.pop-anchor", { style: { position: "relative" } }, [
          el("button.btn.sm" + (_pops.rest ? ".primary" : ""), { onclick: function () { var was = _pops.rest; closePops(); _pops.rest = !was; EN.app.render(); } }, iconLabel(ICON_LONG_REST, "LONG REST")),
          _pops.rest ? popFit(el("div", { style: { position: "absolute", right: 0, top: "calc(100% + 6px)", zIndex: 30, width: "280px",
                                            display: "flex", flexDirection: "column", gap: "10px", padding: "12px",
                                            background: "var(--bg2)", border: "1px solid var(--border2)", borderRadius: "4px",
                                            boxShadow: "0 8px 24px rgba(0,0,0,.55)", textAlign: "left" } }, [
            restBookFor("long", d),   // the book's Long Rest, its duration and its list
            restBreakflowLine(true),
            /* The Fatigue reduction is the one benefit the book gates, so it is the one thing
               this asks about. Defaulted ON: shelter and rations are the ordinary case, and a
               prompt that defaults to the exception would tax every rest for the rare night.
               Everything else a Long Rest does happens either way. */
            (function () {
              var clanker = ch.species === "clankers";
              return el("label.row", { style: { gap: "7px", alignItems: "flex-start", cursor: "pointer", margin: 0 } }, [
                el("input", { type: "checkbox", checked: _restProvisioned !== false, style: { marginTop: "2px", flex: "0 0 auto" },
                              onchange: function (e) { _restProvisioned = e.target.checked; EN.app.render(); } }),
                el("span", { style: { fontSize: "11.5px", lineHeight: "1.45", color: "var(--text2)" },
                             text: clanker ? "Equivalent maintenance and charge (Fatigue 1 to 3 comes down by 1)"
                                           : "Safe shelter, food, and water (Fatigue 1 to 3 comes down by 1)" })
              ]);
            })(),
            el("div.row", { style: { gap: "8px", justifyContent: "flex-end" } }, [
              el("button.btn.sm", { onclick: function () { _pops.rest = false; EN.app.render(); } }, "CANCEL"),
              el("button.btn.sm.primary", { onclick: function () { _pops.rest = false; longRest(ch, d, _restProvisioned !== false); } }, iconLabel(ICON_LONG_REST, "REST"))
            ])
          ])) : null
        ]),
        /* Downtime: advance the story calendar without taking a Long Rest, for
           the stretches between jobs. The calendar controls move every day-based timer
           and nothing else, so they never hand out recovery the fiction did not include.
           The popover also hosts DOWNTIME REST (1 WEEK), the recovery half, under its own
           heading (the author asked for it nested here rather than on a second button). */
        el("div.pop-anchor", { style: { position: "relative" } }, [
          el("button.btn.sm" + (_pops.down ? ".primary" : ""), { title: "Advance the story calendar without resting", onclick: function () { var was = _pops.down; closePops(); _pops.down = !was; EN.app.render(); } }, iconLabel(ICON_DOWNTIME, "DOWNTIME")),
          _pops.down ? (function () {
            var inp = el("input.mono", { type: "number", min: "1", max: "365", value: String(_downDays),
              style: { width: "72px", textAlign: "center", padding: "5px" },
              oninput: function () { _downDays = Math.max(1, Math.min(365, parseInt(this.value, 10) || 1)); } });
            function go(n) { _pops.down = false; advanceDowntime(ch, n); }
            return popFit(el("div", { style: { position: "absolute", right: 0, top: "calc(100% + 6px)", zIndex: 30, width: "290px",
                                        display: "flex", flexDirection: "column", gap: "10px", padding: "12px",
                                        background: "var(--bg2)", border: "1px solid var(--border2)", borderRadius: "4px",
                                        boxShadow: "0 8px 24px rgba(0,0,0,.55)", textAlign: "left" } }, [
              el("p", { style: { margin: 0, fontSize: "12px", lineHeight: "1.5", color: "var(--text2)" },
                        text: "Advance the calendar without resting. Marks lease installments and ages saved Personas. Restores nothing." }),
              el("div.row", { style: { gap: "6px", alignItems: "center" } }, [
                el("span.mono", { style: { fontSize: "10px", color: "var(--text3)", letterSpacing: ".1em" }, text: "DAYS" }), inp,
                el("button.btn.sm.primary", { style: { marginLeft: "auto" }, onclick: function () { go(_downDays); } }, "ADVANCE")
              ]),
              el("div.row", { style: { gap: "6px", flexWrap: "wrap" } }, [1, 7, 30].map(function (n) {
                return el("button.btn.sm", { style: { flex: 1 }, onclick: function () { go(n); } }, n === 1 ? "1 DAY" : n + " DAYS");
              })),
              // Languages (31 Oct 2026): the app keeps no Downtime activity log, so this is a note only
              el("p.dt-lang", { style: { margin: 0, fontSize: "11.5px", lineHeight: "1.45", color: "var(--text3)" },
                text: "Learn a language: four weeks with someone who speaks it and is willing to teach. Record it under Languages on the #PRINT Advance step (+ LEARNED IN DOWNTIME)." }),
              /* DOWNTIME REST (1 WEEK): the recovery half of Downtime, nested here under DOWNTIME
                 (author's call) and set apart by its own heading, so it is not mistaken for the calendar
                 controls above it. See downtimeRest(). */
              el("div", { style: { display: "flex", flexDirection: "column", gap: "8px", paddingTop: "10px", borderTop: "1px solid var(--border2)" } }, [
                /* The wording below is the 2026-09-29 rulings, kept exactly. Only the links are new:
                   the heading's "?" opens the book's Downtime rest, "One uninterrupted week" its
                   Downtime Healing line, and the rule names link through the Codex's terms. */
                el("div.row", { style: { gap: "6px", alignItems: "center" } }, [
                  el("span.mono", { style: { fontSize: "10px", color: "var(--gold)", letterSpacing: ".1em" }, text: "A QUIET WEEK" }),
                  EN.ui.ruleChip("rc-rests/a-quiet-week", { title: "A Quiet Week (rest)" })
                ]),
                EN.ui.ruleText(el("p", { style: { margin: 0, fontSize: "12px", lineHeight: "1.5", color: "var(--text2)" } }),
                  "One uninterrupted week. Gives everything a Long Rest gives (Vitality, FP, Resilience Dice, abilities, the sleep clock) and more: restores all Wounds, removes all Strain, clears Fatigue and temporary conditions. In Breakflow, FP and Strain stay: Breakflow ends only through Breakflow Restoration, and Downtime clears all Strain (unless you're in Breakflow). Critical Wound, Cursed, Hardwired, Mutating, Bricked and Breakflow stay. Does not advance the calendar.",
                  { terms: { "One uninterrupted week": "rc-other/downtime-healing" } }),
                el("button.btn.sm.primary", { style: { justifyContent: "center" }, onclick: function () { _pops.down = false; downtimeRest(ch, d); } }, iconLabel(ICON_DOWNTIME, "REST A WEEK"))
              ]),
              el("div.row", { style: { gap: "8px", justifyContent: "flex-end" } }, [
                el("button.btn.sm", { onclick: function () { _pops.down = false; EN.app.render(); } }, "CANCEL")
              ])
            ]));
          })() : null
        ])
      ])
    ]));

    /* status strip; each stat is clickable (toggles a breakdown panel) and
       hoverable (native tooltip) so you can see exactly what feeds the number:
       base, attribute mods, gear, chrome, lineage features, and conditions. */
    var _SM = statModelFor(ch, d, fx);
    var dg = _SM.dg;
    var init = _SM.init;
    var initAttr = _SM.initAttr;
    var initVal = _SM.initVal;
    var spDisplay = _SM.spDisplay;
    var defAttrName = _SM.defAttrName;
    var BD = _SM.BD;
    /* The Initiative modifier picker: AGILITY, WITS, or HIGHER (no pick stored, so it follows the
       scores). Stored on the character as initAttr; each button shows what that pick totals. */
    function initPicker() {
      var cal = init.caliber, rest = init.lineage + init.cyber + init.cond;
      function opt(key, label, total) {
        var on = key ? init.chosen && init.attr === key : !init.chosen;
        return el("button.btn.sm" + (on ? ".primary" : ""), { dataset: { initPick: key || "auto" }, "aria-pressed": on ? "true" : "false",
          onclick: function () { setInitAttr(key); } },
          label + " " + eng.fmtMod(total));
      }
      return el("div.row.wrap", { dataset: { initPicker: "1" }, style: { gap: "6px", margin: "0 0 6px" } }, [
        opt("AGI", "AGILITY", cal + init.agi + rest),
        opt("WIT", "WITS", cal + init.wit + rest),
        opt(null, "HIGHER", cal + Math.max(init.agi, init.wit) + rest)
      ]);
    }
    BD.INIT.controls = initPicker();
    function fmtVal(r) { return r.raw ? String(r.val) : (r.val >= 0 ? "+" : "") + r.val; }
    function titleFor(bd) {
      var lines = [bd.title + " = " + (bd.sign ? eng.fmtMod(bd.total) : bd.total)];
      if (bd.empty) lines.push(bd.empty);
      bd.rows.forEach(function (r) { lines.push("• " + r.label + ": " + fmtVal(r) + (r.note ? " (" + r.note + ")" : "")); });
      if (bd.foot) lines.push(bd.foot);
      lines.push("(click for details)");
      return lines.join("\n");
    }
    function statEl(key, label, value, sub, colorFn) {
      var bd = BD[key], n = EN.ui.stat(label, value, sub);
      n.style.cursor = "pointer";
      n.title = titleFor(bd);
      n.onclick = function () { _open.statbd = (_open.statbd === key ? null : key); EN.app.render(); };
      if (_open.statbd === key) { n.style.borderColor = "var(--accent)"; n.style.boxShadow = "inset 0 0 0 1px var(--accent)"; }
      if (colorFn) colorFn(n);
      return n;
    }
    var tacAt = blocks.length;   // see TACTICAL PROFILE, after the breakdown
    blocks.push(el("div.stat-row", { dataset: { tour: "sheet-vitals" }, style: { marginBottom: _open.statbd ? "8px" : "16px" } }, [
      statEl("DEF", "DEF", d.defense, defAttrName + (dg.shield ? " " + (dg.shieldDef >= 0 ? "+" : "") + dg.shieldDef + " shield" : "")),
      statEl("DR", "DR", d.totalDR || 0, dg.armor ? dg.armor.name : (d.naturalDR ? "natural · lineage" : (d.cyberDR ? "chrome · subdermal" : "no armor")), function (n) { if (!(d.totalDR > 0)) n.querySelector(".v").style.color = "var(--text3)"; }),
      statEl("SPD", "SPD", spDisplay, spDisplay < d.speed ? "of " + d.speed + ", conditions" : "spaces", function (n) { if (spDisplay < d.speed) n.querySelector(".v").style.color = "var(--danger)"; }),
      statEl("INIT", "INIT", eng.fmtMod(initVal), (initAttr === "WIT" ? "Wits" : "Agility") + (fx.init ? " " + eng.fmtMod(fx.init) + " cond." : ""), function (n) { if (fx.init < 0) n.querySelector(".v").style.color = "var(--danger)"; }),
      // Size sits beside Speed and Defense, the way the manuscript's Step 8
      // orders them. It is derived from height, so a character with no height
      // recorded shows a dash rather than defaulting to Medium.
      // the Size by its three letters (19 Nov 2026, the author's list); the word is in the title
      statEl("SIZE", "SIZE", SIZE_ABBR[d.size] || d.size || "-", d.heightFt != null ? eng.fmtFtIn(d.heightFt) : "set a height",
        function (n) { if (!d.size) n.querySelector(".v").style.color = "var(--text3)"; else n.querySelector(".v").setAttribute("title", d.size); }),
      // Static, right of Size (19 Nov 2026): the total and its Threshold, short; a press opens the breakdown and its Chrome Tax rule
      (function () {
        var tx = d.chromeTax || { total: 0, index: 0, resDiePenalty: 0 };
        var n = statEl("STATIC", "STATIC", tx.total || 0, "T" + (tx.index || 0) + (tx.resDiePenalty ? " · \u2212" + tx.resDiePenalty + " res. die" : " · no penalty"), function (m) {
          var v = m.querySelector(".v");
          if (!tx.total) v.style.color = "var(--text3)"; else if (tx.index) v.style.color = tx.index >= 3 ? "var(--danger)" : "var(--warn)";
        });
        n.setAttribute("data-stat", "static");
        return n;
      })()
    ]));
    // breakdown panel (shows when a stat above is selected)
    if (_open.statbd && BD[_open.statbd]) {
      var sbd = BD[_open.statbd];
      var bdRows = sbd.rows.map(function (r) {
        return el("div", { style: { padding: "4px 0", borderBottom: "1px solid rgba(35,48,68,.4)" } }, [
          el("div.row.between", { style: { alignItems: "baseline" } }, [
            el("span", { style: { fontSize: "12px", color: "var(--text2)" }, text: r.label }),
            el("span.mono", { style: { fontSize: "13px", color: "var(--text)" }, text: fmtVal(r) })
          ]),
          r.note ? el("div", { style: { fontSize: "10px", color: "var(--text3)" }, text: r.note }) : null
        ]);
      });
      blocks.push(el("div", { style: { margin: "0 0 16px", padding: "10px 13px", border: "1px solid var(--accent)", borderRadius: "4px", background: "var(--bg2)" } }, [
        el("div.row.between", { style: { alignItems: "center", marginBottom: "2px" } }, [
          el("span", { style: { fontFamily: "var(--disp)", fontSize: "12px", letterSpacing: ".14em", textTransform: "uppercase", color: "var(--accent)" }, text: sbd.title }),
          el("div.row", { style: { gap: "10px", alignItems: "center" } }, [
            el("span.mono", { style: { fontSize: "16px", color: "var(--text)" }, text: sbd.sign ? eng.fmtMod(sbd.total) : String(sbd.total) }),
            el("button", { title: "Close", style: { background: "transparent", border: "none", color: "var(--text3)", cursor: "pointer", fontSize: "14px", lineHeight: 1 }, onclick: function () { _open.statbd = null; EN.app.render(); } }, "✕")
          ])
        ]),
        el("p.help", { style: { margin: "0 0 6px", fontSize: "11px" }, text: sbd.formula }),
        sbd.controls || null,
        /* The empty note and the rows, not one OR the other. This used to be a ternary, so a
           breakdown carrying an `empty` message printed it INSTEAD of its rows. Damage Reduction
           is the one that suffers: its rows include every damage Resistance, while its `empty`
           only asks about armor, natural DR and chrome DR, so an unarmored character holding a
           Resistance from a Talent or from the Convergence Engine was told "No armor equipped"
           and shown nothing else. titleFor() always printed both into the tooltip, so the two
           surfaces disagreed; the panel now agrees with the tooltip. */
        sbd.empty ? el("p.help", { style: { margin: 0, color: "var(--text3)" }, text: sbd.empty }) : null,
        bdRows.length ? el("div", null, bdRows) : null,
        sbd.foot ? el("p.help", { style: { margin: "6px 0 0", color: "var(--text3)" }, text: sbd.foot }) : null,
        cxRulesLine(sbd.rules)
      ]));
    }
    /* TACTICAL PROFILE (15 Nov 2026, the author's call). On Classic the five figures (Def, DR, Spd, Init, Size) are the
       sub-panels of one panel, with the breakdown a press opens inside it under them. It heads the tab, above the panels
       that can be rearranged, where the strip always stood. #GRIDroid and '98 keep the bare strip. */
    var skinCl = document.documentElement.classList;
    if (!skinCl.contains("skin-98") && !skinCl.contains("skin-droid")) {
      var tacKids = blocks.splice(tacAt);
      tacKids.forEach(function (n, i) { n.style.marginBottom = i === tacKids.length - 1 ? "0" : "10px"; });
      blocks.push(el("div.tac-profile", { dataset: { tac: "profile" }, style: { marginBottom: "16px" } }, [
        // the opt-in Edit freely switch (builder.js), flagged on the live sheet for the GM: it sat on the header line this panel now heads the tab in place of
        EN.ui.panel("Tactical Profile", "TAP A FIGURE FOR ITS BREAKDOWN", tacKids, { corners: true,
          headerRight: ch.editFreely === true ? el("span.chip.edit-freely", { title: "Edit freely is on: this character's Talents and Lineage Evolutions can change at any time, outside the one retrain per level", text: "EDIT FREELY" }) : null })]));
    }

    /* defensive loadout, worn armor / wielded shield / attuned focus and the
       numbers each one contributes (DR, Block, Defense, Ward). Built here but
       rendered inside the Defend section (Actions panel), above the maneuvers.
       Equip them in Inventory → Stash; one armor, one shield, one focus at a time. */
    function defenseLoadoutEls() {
      /* `onclick` is optional and only the Ablative Coating passes one; every other caller of
         this helper stays display-only, which is why the handler is added rather than the
         element being made clickable for all of them. The chip keeps its own tag rather than
         gaining the .chip class, so the phone skin's 36px tap rung for .chip[cursor:pointer]
         does not resize the whole loadout row. */
      function gchip(label, name, parts, color, onclick) {
        var props = { title: parts, style: { display: "inline-flex", alignItems: "center", gap: "6px", padding: "4px 9px", border: "1px solid " + color, borderLeft: "3px solid " + color, borderRadius: "4px", background: "rgba(0,0,0,.18)", cursor: onclick ? "pointer" : "default" } };
        if (onclick) props.onclick = onclick;
        return el("div", props, [
          el("span.mono", { style: { fontSize: "8.5px", letterSpacing: ".14em", color: color } }, label),
          el("span", { style: { fontSize: "12px", fontWeight: 600, color: "var(--text)" }, text: name })
        ]);
      }
      var chips = defenseLoadoutFor(ch, d, dg).map(function (c) { return gchip(c.label, c.name, c.tip, c.color, c.onclick); });
      if (!chips.length) return [el("p.help", { style: { margin: "2px 0 8px", fontSize: "11px", color: "var(--text3)" }, text: "No armor, shield, or Warding Focus equipped; buy defensive gear in the Stash → The Undercut, then WEAR / RAISE / ATTUNE it on its Gear page." })];
      return [el("div", { style: { display: "flex", flexWrap: "wrap", gap: "6px", margin: "2px 0 8px" } }, chips)];
    }

    /* attribute matrix, single biometric-profile panel with gradient bars */
    function attrTier(score) {
      if (score >= 20) return { label: "Peak", color: "var(--accent)", icon: "○ " };
      if (score >= 16) return { label: "Exceptional", color: "#7b5cff" };
      if (score >= 12) return { label: "Capable", color: "#4f9dff" };
      if (score >= 10) return { label: "Baseline", color: "var(--flow)" };
      if (score >= 8)  return { label: "Weak", color: "#ff4f8a" };
      return { label: "Impaired", color: "var(--danger)" };
    }
    /* skills rows (rendered beside the matrix) */
    var TIERC = { untrained: "var(--text4)", proficient: "var(--accent)", expertise: "var(--flow)", mastery: "var(--gold)" };
    // one reason at most, highest precedence first. Named so the chip on the row
    // and the Snag the roll tray opens with can never drift apart.
    function skillSnagWhy(s) { return skillSnagWhyFor(fx, s); }
    /* Every skill row opens the roll tray, the same one-tap path the saves use.
       s.total is exactly attribute modifier + proficiency bonus (engine.derive),
       so itemising those two reproduces the number printed on the row: nothing is
       added on top. Untrained costs a Snag, never a negative modifier, and
       conditions penalise checks only through Snag (there is no check-side
       counterpart to the saves' flat saveDelta).
       A Skill Focus (+Caliber) and a Specialization (crit range +1) both apply only
       inside a narrow aspect, so they ride as ASPECT pills the player turns on
       when the action fits, rather than being folded in on every check. */
    function rollSkill(s) { openRollTray(skillCtxFor(ch, d, fx, s)); }
    var skillRows = d.skills.map(function (s) {
      var why = skillSnagWhy(s);
      return el("div.row", {
        title: "Roll " + s.name + " (" + s.attrName + " " + eng.fmtMod(s.attrMod) + ", " + R.profTiers[s.tier].name + ")",
        style: { gap: "8px", alignItems: "center", padding: "5px 4px", borderBottom: "1px solid rgba(35,48,68,.4)", cursor: "pointer" },
        onclick: function () { rollSkill(s); }
      }, [
        el("span", { title: R.profTiers[s.tier].name, style: { width: "10px", height: "10px", borderRadius: "50%", flex: "0 0 auto", border: "1px solid " + TIERC[s.tier], background: s.tier === "untrained" ? "transparent" : TIERC[s.tier] } }),
        el("span.att", { text: s.attr }),
        el("span", { style: { flex: 1 }, text: s.name }),
        why ? snagChip(why) : null,
        el("span.mono", { style: { color: "var(--accent)" }, text: eng.fmtMod(s.total) })
      ]);
    });
    var sectionEls = {};   // modular sections, placed by the saved layout at the end of render
    /* compact cells: abbr, big mod, then the raw score in its tier colour. The score used to
       wear a bordered capsule with a glow; it is a readout and not a control, and the box
       made it read as one, so it is bold type in the tier colour instead. The colour is the
       thing carrying the tier, and it survives. */
    var attrBody = [el("div.attr-grid", null, R.attributes.map(function (a) {
      var sc = d.attributes[a.key].score, mod = d.attributes[a.key].mod;
      var t = attrTier(sc);
      return el("div.attr-cell", { title: a.blurb + " " + (t.icon || "") + t.label + ", score " + sc + " \u00b7 modifier " + eng.fmtMod(mod) + "." }, [
        el("div.abbr", { text: a.name.toUpperCase() }),
        el("div.mod", { text: eng.fmtMod(mod) }),
        el("div", { style: { display: "flex", justifyContent: "center", marginTop: "3px" } }, [
          el("span.mono", { style: { fontSize: "11.5px", fontWeight: 700, color: t.color }, text: String(sc) })
        ])
      ]);
    }))];
    sectionEls.matrix = EN.ui.panel("Attribute Matrix", "BIOMETRIC PROFILE", attrBody, { corners: true });
    /* Versatile skills, Insight, Performance and Intimidation. Pick an Attribute and a parent
       Skill; the pairing resolves to a named technique when the catalog has one, and to a
       plain roll when it does not. Roll = attr mod + parent tier bonus.

       No gate on either axis, because the book has none. The Skills chapter's (Part 1 since
       the book's reorder) only prohibition in this section is that you cannot TRAIN a Versatile Skill, and the Game Master's Toolkit
       says "Let a Skill flex when the method earns it". Two
       invented restrictions used to live here: 68 of the 252 pairings printed a red "this
       combination does not work", and untrained parent Skills were filtered out entirely.
       The book's own worked example resolves Intimidation with Agility plus Engineering, a
       pairing absent from Intimidation's own Attribute Example row, which is what settles it:
       those rows are examples, not a whitelist. */
    function versatileBlock() {
      var V = EN.versatile;
      if (!V) return null;
      // every skill, Untrained included: Untrained is a TIER (+0 and Snag), not a bar to rolling
      var allSkills = d.skills;
      var attrName = function (k) { var a = R.attributes.find(function (x) { return x.key === k; }); return a ? a.name : k; };
      var infoOpen = !!_open["versatile-info"];
      var kids = [
        el("div.section-title.clickable", {
          title: infoOpen ? "Hide explanation" : "Tap for an explanation of Versatile Skills",
          onclick: function () { _open["versatile-info"] = !infoOpen; EN.app.render(); }
        }, [
          document.createTextNode("Versatile Skills"),
          el("span.line"),
          el("span.collapse-caret", { style: { marginLeft: "4px" }, text: infoOpen ? "▾" : "▸" })
        ]),
        infoOpen ? el("p.help", { style: { margin: "0 0 4px" }, html: "<b>Insight · Performance · Intimidation</b>, " + V.note }) : null
      ];
      V.types.forEach(function (type) {
        var slot = (ch.versatile && ch.versatile[type]) || { attr: "", skill: "" };
        var color = V.colors[type], label = V.labels[type];
        function setSlot(field, val) {
          store.update(function (c) {
            c.versatile = c.versatile || {};
            c.versatile[type] = c.versatile[type] || { attr: "", skill: "" };
            c.versatile[type][field] = val;
          });
        }
        var attrSel = el("select", { style: { width: "100%", fontSize: "12px" }, onchange: function () { setSlot("attr", this.value); } },
          [el("option", { value: "", text: "- Choose Attr -" })].concat(R.attributes.map(function (a) {
            return el("option", { value: a.key, selected: a.key === slot.attr, text: a.name });
          })));
        var skillSel = el("select", { style: { width: "100%", fontSize: "12px" }, onchange: function () { setSlot("skill", this.value); } },
          [el("option", { value: "", text: "- Choose Skill -" })].concat(allSkills.map(function (s) {
            return el("option", { value: s.name, selected: s.name === slot.skill, text: s.name });
          })));
        var resultBlock = null;
        if (slot.attr && slot.skill) {
          var entry = V.db[slot.attr + "|" + slot.skill + "|" + type];
          var sk = allSkills.find(function (s) { return s.name === slot.skill; });
          if (sk) {
            var untrained = sk.tier === "untrained";
            var tierBonus = R.profTiers[sk.tier].d20;
            var mod = d.attributes[slot.attr].mod;
            var focus = eng.focusesFor(ch, "skill", sk.key)[0] || null;
            var spec = eng.specFor(ch, "skill", sk.key);
            resultBlock = el("div", { style: { padding: "8px 10px", background: "rgba(0,0,0,.2)", border: "1px solid " + color, borderLeft: "3px solid " + color, borderRadius: "4px", marginTop: "6px" } }, [
              el("div.row.wrap", { style: { alignItems: "center", gap: "8px", marginBottom: "3px" } }, [
                el("span", { style: { fontSize: "13px", fontWeight: 700, color: entry ? color : "var(--text2)" },
                             text: entry ? entry.name : "Your method, your call" }),
                el("span.chip", { style: { fontSize: "9px", color: color, borderColor: color }, text: label }),
                el("span", { style: { marginLeft: "auto", fontSize: "12px", color: "var(--text2)" } }, [
                  document.createTextNode("Bonus: "),
                  el("b.mono", { style: { color: "var(--accent)", fontSize: "14px" }, text: eng.fmtMod(mod + tierBonus) }),
                  el("span", { style: { color: "var(--text3)", fontSize: "10px" }, text: " (" + R.profTiers[sk.tier].name + ")" })
                ])
              ]),
              el("p.help", { style: { margin: 0, color: "var(--text2)" },
                             text: entry ? entry.desc
                                 : "No preset technique for this pairing. Describe how you are doing it; the method is what picks the Attribute and the parent Skill." }),
              el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginTop: "4px" } }, [
                el("span.help", { style: { margin: 0, fontSize: "10px" }, html: "Roll: <b>d20 + " + attrName(slot.attr) + " " + eng.fmtMod(mod) + " + " + sk.name + " " + eng.fmtMod(tierBonus) + "</b>" }),
                focus ? el("span.chip", { title: "Skill Focus on " + sk.name + " carries over: +Caliber inside the aspect", style: { fontSize: "9px", color: "var(--gold)", borderColor: "var(--gold)" }, text: "FOCUS +" + (d.caliber || 1) + (focus.aspect ? " (" + focus.aspect + ")" : "") }) : null,
                spec ? el("span.chip", { title: "Specialization on " + sk.name + " carries over: expands the crit range by 1 inside the aspect", style: { fontSize: "9px", color: "var(--flow)", borderColor: "var(--flow)" }, text: "CRIT RANGE +1" + (spec.aspect ? " (" + spec.aspect + ")" : "") }) : null,
                untrained ? el("span.chip", { title: "Untrained in " + sk.name + ": the tier adds nothing and the roll takes Snag", style: { fontSize: "9px", color: "var(--danger)", borderColor: "var(--danger)" }, text: "SNAG" }) : null
              ])
            ]);
          }
        } else if (slot.attr || slot.skill) {
          resultBlock = el("p.help", { style: { margin: "6px 0 0" }, text: "Select both an attribute and a skill to see the result." });
        }
        kids.push(el("div", { style: { padding: "8px 0", borderBottom: "1px solid rgba(42,52,68,.6)" } }, [
          el("div", { style: { fontSize: "11px", fontWeight: 700, color: color, letterSpacing: ".1em", textTransform: "uppercase", marginBottom: "6px", fontFamily: "var(--disp)" }, text: label }),
          el("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" } }, [
            el("div", null, [el("div", { style: { fontSize: "9px", color: "var(--text3)", marginBottom: "3px" }, text: "ATTRIBUTE" }), attrSel]),
            el("div", null, [el("div", { style: { fontSize: "9px", color: "var(--text3)", marginBottom: "3px" }, text: "PARENT SKILL" }), skillSel])
          ]),
          resultBlock
        ]));
      });
      return el("div", null, kids);
    }
    sectionEls.skills = EN.ui.panel("Skills", "TAP TO ROLL · DOT = TIER", [el("div", { style: { columnCount: 1 } }, skillRows), versatileBlock()], { corners: true });

    /* state banners. The conditions they name link to their entries, and Dying, Death Saves,
       Stable and the thresholds link to Vitality & Recovery (rc-dying). */
    function bannerKids(icon, head, headAnchor, parts) {
      var kids = [document.createTextNode(icon + " "), el("b", null, [headAnchor ? cxLink(headAnchor, head) : document.createTextNode(head)]), document.createTextNode(" · ")];
      parts.forEach(function (p) { kids.push(typeof p === "string" ? document.createTextNode(p) : p); });
      return kids;
    }
    /* The DYING and STABLE lines are the book's Death Saves, Stable and Coming Back text from
       EN.recovery.dying, flattened to one paragraph; without the data, the short wording they had. */
    var rcDy = (EN.recovery && EN.recovery.dying) || {};
    function rcFlat(lines) {
      var out = [];
      (lines || []).forEach(function (ln) { [].concat(ln).forEach(function (x) { if (x) out.push(rcPlain(x)); }); });
      return out.join(" ");
    }
    function rcBanner(text, self, terms) { return EN.ui.ruleText(el("span"), text, { conditions: true, self: self, terms: terms }); }
    if (s.dying) {
      blocks.push(el("div.muted-box", { style: { borderColor: "var(--danger)", color: "var(--danger)", marginBottom: "12px", textAlign: "left" } },
        bannerKids("☠", "DYING", "rc-dying/dying", (rcDy.deathSaves && rcDy.deathSaves.length)
          ? [cxLink(cxCond("Unconscious"), "Unconscious"), " at 0 Wounds. ",
             rcBanner(rcFlat(rcDy.deathSaves), ["rc-dying/dying", cxCond("Unconscious")], { "Death Save": "rc-dying/death-saves", "Stable": "rc-dying/stable" })]
          : [cxLink(cxCond("Unconscious"), "Unconscious"), " at 0 Wounds. At the start of each of your turns: ",
             cxLink("rc-dying/death-saves", "Death Save"), " (Body, DC 10). Three successes = ", cxLink("rc-dying/stable", "Stable"), ", three failures = dead. Any damage = one failure."])));
    } else if (s.stable) {
      blocks.push(el("div.muted-box", { style: { borderColor: "var(--warn)", color: "var(--warn)", marginBottom: "12px", textAlign: "left" } },
        bannerKids("◌", "STABLE", "rc-dying/stable", (rcDy.stable && rcDy.stable.text && rcDy.comingBack && rcDy.comingBack.text)
          ? [rcBanner(rcFlat([rcDy.stable.text, rcDy.stable.rules, rcDy.comingBack.text]), ["rc-dying/stable"],
               { "Death Saves": "rc-dying/death-saves", "Dying": "rc-dying/dying", "Restoring even 1 Wound": "rc-dying/coming-back" })]
          : [cxLink(cxCond("Unconscious"), "Unconscious"), " at 0 Wounds, no longer Dying. ",
             cxLink("rc-dying/coming-back", "Restoring even 1 Wound"), " wakes you with that many Wounds."])));
    } else if (s.critical) {
      blocks.push(el("div.muted-box", { style: { borderColor: "var(--warn)", color: "var(--warn)", marginBottom: "12px", textAlign: "left" } },
        bannerKids("⚠", "CRITICAL CONDITION", cxCond("Critical Condition"), ["at ", cxLink("rc-dying/50-percent-or-less-of-total-wounds", "50% or less of total Wounds"), "."])));
    }
    if (s.bloodied) {
      /* The book's 0 Vitality threshold, read from EN.recovery. The level of Fatigue it names is
         added by the sheet on the way down to 0 (applyDamage), so the banner states the rule. */
      var th0 = ((EN.recovery && EN.recovery.dying && EN.recovery.dying.thresholds) || [])[0] || "";
      var m0 = /^\*\*0 Vitality:\*\*\s*(.+)$/.exec(th0);
      blocks.push(el("div.muted-box", { style: { borderColor: "var(--ember)", color: "var(--ember)", marginBottom: "12px", textAlign: "left" } },
        bannerKids("🩸", "BLOODIED", cxCond("Bloodied"), m0
          ? [cxLink("rc-dying/0-vitality", "0 Vitality"), ": ", EN.ui.ruleText(el("span"), m0[1], { conditions: true, self: [cxCond("Bloodied")] })]
          : ["Vitality is 0: gain 1 level of Fatigue. You stay conscious; further damage becomes Wound damage."])));
    }
    /* The Wound damage Body Save prompt (queueWoundSave): the oldest one for this record, with
       its DC, the book's rule from EN.recovery, and a ROLL that is the SAVES column's Body Save.
       Settled prompts say what happened and wait to be dismissed; DISMISS drops one unrolled.
       It renders INSIDE the Vitality panel, under the Wounds bar, not with the banners above the
       panels: the hit that raises it comes from the VITALITY or WOUNDS popover, and a box added
       above the panel pushed that open popover (and its DAMAGE button) down under the player's
       thumb on a phone. */
    var wsAll = woundSavesFor(ch), wsBox = null;
    if (wsAll.length) {
      var ws = wsAll[0];
      var wsBod = R.attributes.filter(function (a) { return a.key === "BOD"; })[0];
      var wsRule = rcWoundSave() || "When taking Wound damage, make a Body Save (DC 10 or half the Wound damage taken, whichever is higher). Failure: Gain 1 Fatigue and suffer a Critical Wound (roll on the Critical Wound Table).";
      var wsCw = cxCond("Critical Wound");
      var wsParts = !ws.result
        ? ["You took " + ws.dmg + " Wound damage: ", el("b", { text: "Body Save DC " + ws.dc }), ". ",
           EN.ui.ruleText(el("span"), wsRule, { conditions: true, terms: { "Critical Wound Table": wsCw } })]
        : ws.result === "fail"
        ? [el("b", { text: "FAILED" }), " (" + (ws.total != null ? ws.total + " vs DC " + ws.dc : "an automatic failure") + "). "
             + (ws.fatigued ? "+1 Fatigue added. " : "Fatigue is already at 6. ") + "Suffer a Critical Wound: roll on the ",
           cxLink(wsCw, "Critical Wound Table"), " and add the condition it gives."]
        : [el("b", { text: "SAVED" }), " (" + ws.total + " vs DC " + ws.dc + "). No effect."];
      if (wsAll.length > 1) wsParts.push(" " + (wsAll.length - 1) + " more waiting.");
      var wsBtns = [];
      if (!ws.result && fx.autoFailBodAgiSaves) {
        wsBtns.push(el("button.btn.sm", { title: "Body saves fail automatically while this condition holds", style: { color: "var(--danger)", borderColor: "var(--danger)" },
          onclick: function () { settleWoundSave(ws.id, null); EN.app.render(); } }, "AUTO-FAIL · APPLY"));
      } else if (!ws.result && wsBod) {
        wsBtns.push(el("button.btn.sm", { dataset: { woundsave: "roll" }, style: { color: "var(--wound)", borderColor: "var(--wound)" },
          onclick: function () { rollSave(wsBod, { dc: ws.dc, woundSave: ws.id }); } }, "ROLL BODY SAVE"));
      }
      if (maxOverdriveOn(ch)) {
        // Maximum Overdrive: Wound damage from an Enemy's attack, once per round (the app can't tell the source, so it asks)
        var odUsed = !!(ch.resources && ch.resources.maxOdWound);
        wsBtns.push(ws.odTaken
          ? el("span.mono.ws-od", { dataset: { od: "taken" }, style: { fontSize: "10.5px", color: "#FF7A00", alignSelf: "center" }, text: "+1 OVERDRIVE GAINED" })
          : el("button.btn.sm.ws-od", { dataset: { od: odUsed ? "used" : "offer" }, disabled: odUsed,
              title: odUsed ? "Already gained from a Wound hit this round. NEW ROUND on the Overdrive pool resets it." : "Maximum Overdrive: if an Enemy's attack dealt this Wound damage, gain 1 Overdrive (once per round). It can pass your maximum.",
              style: { color: odUsed ? "var(--text4)" : "#FF7A00", borderColor: odUsed ? "var(--border2)" : "#FF7A00" },
              onclick: function () { if (maxOverdriveGain(true)) { ws.odTaken = true; toast("+1 Overdrive (Maximum Overdrive)."); EN.app.render(); } } },
              odUsed ? "OVERDRIVE · USED THIS ROUND" : "+1 OVERDRIVE · AN ENEMY'S ATTACK"));
      }
      wsBtns.push(el("button.btn.sm", { dataset: { woundsave: "dismiss" }, onclick: function () { dismissWoundSave(ws.id); } }, ws.result ? "OK" : "DISMISS"));
      var wsColor = ws.result === "pass" ? "var(--success)" : ws.result === "fail" ? "var(--danger)" : "var(--wound)";
      wsBox = el("div.muted-box", { dataset: { woundsavePrompt: ws.result || "open" }, style: { borderColor: wsColor, color: wsColor, marginTop: "10px", textAlign: "left" } }, [
        el("div", null, bannerKids("✚", "BODY SAVE · WOUND DAMAGE", "rc-vitality/wound-effects", wsParts)),
        el("div.row.wrap", { style: { gap: "8px", marginTop: "7px" } }, wsBtns)
      ]);
      // with the rail up there is no Vitality panel to hold it: it is a banner, and the hit that raised it came from the rail
      if (railed) { wsBox.style.marginTop = "0"; wsBox.style.marginBottom = "12px"; blocks.push(wsBox); wsBox = null; }
    }
    if (fx.cannotAct) {
      blocks.push(el("div.muted-box", { style: { borderColor: "var(--danger)", color: "var(--danger)", marginBottom: "12px", textAlign: "left" },
        html: "⛔ <b>CANNOT ACT</b> · an active condition prevents you from taking actions." }));
    }
    /* One line per lane, and only for lanes an active condition actually touches. Each lane
       resolves by NET, cancelling sources 1 for 1 the way d20 Stacking says to, so two Edge
       against one Snag reads as Edge rather than as a wash. Tone follows the net too: red while a
       lane still favours the attacker, green while one still favours you, neutral when everything
       live has cancelled out, because painting a cancelled lane red would undo the point. */
    var vy = fx.vsYou || {};
    var netMelee = (vy.meleeEdge || 0) - (vy.meleeSnag || 0);
    var netRanged = (vy.rangedEdge || 0) - (vy.rangedSnag || 0);
    var lanes = [];
    [["melee", vy.meleeEdge, vy.meleeSnag, netMelee], ["ranged", vy.rangedEdge, vy.rangedSnag, netRanged]].forEach(function (L) {
      if (!L[1] && !L[2]) return;
      lanes.push(L[0] + ": " + (L[3] > 0 ? "Edge" : L[3] < 0 ? "Snag" : "normal roll (Edge and Snag cancel 1 for 1)"));
    });
    if (lanes.length) {
      var tone = (netMelee > 0 || netRanged > 0) ? "var(--danger)"
               : (netMelee < 0 || netRanged < 0) ? "var(--success)" : "var(--text2)";
      // the 1 for 1 arithmetic is Edge & Snag's d20 Stacking, so that is what the "?" opens
      blocks.push(el("div.muted-box", { style: { borderColor: tone, color: tone, marginBottom: "12px", textAlign: "left" } },
        bannerKids("🎯", "ATTACKS AGAINST YOU", null, [lanes.join("  ·  ") + "  ·  from an active condition. ",
          EN.ui.ruleChip("rz-edge/stacking-d20", { title: "Edge & Snag, d20 Stacking" })].filter(Boolean))));
    }

    /* vitality + vigor + wounds, compact console; controls live in popovers on the bar labels */
    function railBtn(label, color, title, onclick) {
      // a hit can raise banners and the Body Save prompt above this button, so it stays where it was pressed
      return el("button.btn.sm", { title: title, dataset: { pin: label }, onclick: function (ev) { EN.app.pinPress(ev.currentTarget); onclick(ev); }, style: { color: color, borderColor: color, width: "100%", textAlign: "center", justifyContent: "center" } }, label);
    }
    function popAnchor(key, color, title, labelChildren, controls) {
      return el("div.pop-anchor", { style: { position: "relative" } }, [
        el("button.pop-btn", {
          title: title,
          onclick: function () { var was = _pops[key]; closePops(); _pops[key] = !was; EN.app.render(); },
          style: { fontFamily: "var(--disp)", fontSize: "12px", letterSpacing: ".18em", fontWeight: 600,
                   color: color, background: _pops[key] ? "rgba(255,255,255,.06)" : "var(--bg1)", cursor: "pointer",
                   border: "1px solid " + color, borderRadius: "3px", padding: "3px 10px",
                   boxShadow: _pops[key] ? "0 0 10px " + color : "none" }
        }, [el("span", { style: { marginRight: "6px", fontSize: "11px" }, text: "±" })].concat(labelChildren).concat([document.createTextNode(" ▾")])),
        _pops[key] ? popFit(el("div", { style: { position: "absolute", right: 0, top: "calc(100% + 6px)", zIndex: 30, width: "112px",
                                          display: "flex", flexDirection: "column", gap: "6px", padding: "8px",
                                          background: "var(--bg2)", border: "1px solid var(--border2)", borderRadius: "4px",
                                          boxShadow: "0 8px 24px rgba(0,0,0,.55)" } }, controls)) : null
      ]);
    }
    function amtInput(key) {
      return el("input", { type: "number", min: 1, value: _amts[key],
        oninput: function () { _amts[key] = Math.max(1, Number(this.value) || 1); },
        style: { width: "100%", textAlign: "center" } });
    }
    sectionEls.vitality = railed ? null : EN.ui.panel("Vitality", "DAMAGE ORDER: VIGOR → VITALITY → WOUNDS", [
      el("div", { style: { display: "flex", flexDirection: "column", justifyContent: "center" } }, [
        el("div.row.between.wrap", { style: { alignItems: "baseline" } }, [
          el("div.mono", { style: { fontSize: "19px", fontWeight: 700 } }, [
            s.vigor ? el("span", { title: "Vigor " + s.vigor + ", absorbed before Vitality. Click to clear.", style: { color: "var(--shield)", cursor: "pointer" }, onclick: function () { clearVigor(); }, text: "(" + s.vigor + ") " }) : null,
            el("span", { style: { color: "var(--text1)" }, text: s.vit + "/" + s.vitMax })
          ]),
          popAnchor("vit", "var(--success)", "Vigor, healing & damage",
            [
              s.vigor ? el("span", { style: { color: "var(--shield)" }, text: "(VIGOR)" }) : null,
              document.createTextNode("VITALITY")
            ].filter(Boolean),
            [
              // the book's two Vigor rules, read from EN.recovery: the button keeps the higher value; clearing it is yours to do
              railBtn("VIGOR", "var(--accent)", (EN.recovery && EN.recovery.vigor && EN.recovery.vigor.noStack)
                ? "Gain Vigor equal to the amount below.\n" + EN.recovery.vigor.noStack + "\n" + EN.recovery.vigor.expiration
                : "Gain Vigor equal to the amount below (non-stacking, keeps the higher value; expires end of encounter)", function () {
                gainVigor(_amts.vit);
              }),
              railBtn("HEAL", "var(--success)", "Restore Vitality", function () { applyHeal(ch, d, _amts.vit); }),
              amtInput("vit"),
              railBtn("DAMAGE", "var(--danger)", "Apply damage: Vigor absorbs first, then Vitality; overflow becomes Wound damage" + (rcWoundSave() ? ".\n" + rcWoundSave() : ""), function () { applyDamage(ch, d, _amts.vit); }),
              rcPopRules([["rc-vigor", "Vigor"], ["rc-vitality/vitality", "Vitality"], ["ref-damage/damage-order", "Damage Order"]])
            ])
        ]),
        vitalityBar(s.vit, s.vitMax, s.vigor),
        el("div.row.between.wrap", { style: { alignItems: "baseline" } }, [
          el("div.mono", { style: { fontSize: "19px", fontWeight: 700, color: s.critical ? "var(--danger)" : "var(--text1)" }, text: s.wounds + " / " + s.woundsMax }),
          popAnchor("wound", "var(--wound)", "Add or remove Wounds",
            [document.createTextNode("WOUNDS")],
            [
              railBtn("HEAL", "var(--success)", "Heal Wounds (restores max Vitality)", function () { healWounds(ch, d, _amts.wound); }),
              amtInput("wound"),
              railBtn("WOUND", "var(--danger)", "Take Wounds (also lowers current & max Vitality)" + (rcWoundSave() ? "\n" + rcWoundSave() : ""), function () { healWounds(ch, d, -_amts.wound); }),
              rcPopRules([["rc-vitality/wound-effects", "Wound Effects"], ["rc-dying/thresholds", "Thresholds"]])
            ])
        ]),
        el("div", { title: "Countdown from Body (" + s.woundsMax + "). Wound damage also lowers current & max Vitality. Critical Condition at " + d.critThreshold + " or less. 0 = Unconscious & Dying." + (rcWoundSave() ? "\n" + rcWoundSave() : ""), style: { margin: "5px 0 0" } }, [
          bar(s.wounds, s.woundsMax, s.critical ? "var(--danger)" : "var(--wound)")
        ])
      ]),
      wsBox,
      (s.dying || s.stable) ? el("div", { style: { marginTop: "8px" } }, [
        el("div.row.wrap", { style: { gap: "12px", alignItems: "center" } }, [
          el("span.help", { style: { margin: 0 } }, [cxLink("rc-dying/death-saves", "Death Saves"), " · ✓"]),
          pips(ch.deathSaves.s || 0, 3, "var(--success)", function (n) { setDeathSaves("s", n); }),
          el("span.help", { style: { margin: 0 }, text: "✗" }),
          pips(ch.deathSaves.f || 0, 3, "var(--danger)", function (n) { setDeathSaves("f", n); }),
          // the title is the book's Stabilize treatment (both checks); the button records a success
          s.dying ? el("button.btn.sm", { title: rcStabilizeTitle(), onclick: function () { stabilize(); } }, "STABILIZE") : null,
          s.dying ? EN.ui.ruleChip("rc-medical/stabilize", { title: "Stabilize" }) : null
        ]),
        (ch.deathSaves.f || 0) >= 3 ? el("p", { style: { color: "var(--danger)", fontFamily: "var(--mono)", marginTop: "6px" } },
          ["✝ ", cxLink("rc-dying/three-failures", "THREE FAILURES"), "; the body stops keeping score."]) : null
      ]) : null
    ], { corners: true, headerRight: EN.ui.ruleChip("rc-vitality", { title: "Vitality & Wounds" }) });
    /* One "?" in the header, for the pools themselves (Vitality & Recovery). The damage order
       links from its own words instead: the tag's "DAMAGE ORDER" (a tag is plain text from
       EN.ui.panel, so the words are swapped for the link here), and the VITALITY popover's
       "Rules:" line, which also covers GRIDroid, where tags are hidden. */
    (function () {
      var tag = sectionEls.vitality && sectionEls.vitality.querySelector(".panel-h .tag");
      if (!tag || !cxHas("ref-damage/damage-order") || tag.textContent.indexOf("DAMAGE ORDER") !== 0) return;
      var rest = tag.textContent.slice("DAMAGE ORDER".length);
      tag.textContent = "";
      tag.appendChild(cxLink("ref-damage/damage-order", "DAMAGE ORDER"));
      tag.appendChild(document.createTextNode(rest));
    })();

    /* Flow Reservoir + saved Patterns live inside the Actions panel (Abilities
       tab) for Shapers, mirroring how every other class shows its resource there.
       The standalone layout panel is therefore retired. */
    sectionEls.flow = null;

    /* conditions */
    var condSel = el("select", { style: { width: "auto", minWidth: "200px" } },
      [el("option", { value: "", text: "- add a condition -" })].concat((EN.conditions || [])
        // Vacuum is applied from the Hazard dropdown now (Environmental >
        // Vacuum), which brings its clock with it and adds this same condition.
        // Leaving it here too would be two doors into one state, and only one of
        // them would start the breath clock. Drowning goes the other way: it is
        // a condition, it is offered here, and applying it starts ITS clock.
        .filter(function (c) { return c.name !== "Vacuum"; })
        .map(function (c) {
          /* A lineage feature saying "immune to Frightened" annotates the option, it does
             not remove it. The GM may have a reason the sheet cannot see, and a picker that
             refused would be wrong more often than the rule is. Say it and let them choose. */
          var imm = eng.immunitiesFor ? eng.immunitiesFor(ch, c.name) : [];
          return el("option", { value: c.name, disabled: activeConditionNames(ch).indexOf(c.name) !== -1,
            text: c.name + (imm.length ? "  (immune: " + imm[0].source + ")" : "") });
        })));
    /* A "?" beside the picker that follows the selection: with a condition picked it peeks that
       entry before you apply it, with none it peeks the whole Conditions Library. */
    var condChipBox = el("span", { style: { display: "inline-flex" } });
    function paintCondChip() {
      clear(condChipBox);
      var v = condSel.value;
      var c = EN.ui.ruleChip(v ? cxCond(v) : "ref-conds", { title: v || "Conditions" });
      if (c) condChipBox.appendChild(c);
    }
    condSel.addEventListener("change", paintCondChip);
    paintCondChip();
    var active = activeConditionNames(ch).map(function (name) {
      var info = (EN.conditions || []).find(function (x) { return x.name === name; });
      var lv = LEVELED[name];
      var lvl = lv ? condLevel(ch, name) : 0;
      var stage = lv && lv.names ? lv.names[lvl - 1] : null;
      var severe = lv && lv.severeAt && lvl >= lv.severeAt;
      var open = !!_open["cond-" + name];
      var title = name + (lv ? " " + lvl + (stage ? " · " + stage : "") : "");
      var rightKids = [];
      if (lv) {
        rightKids.push(el("span.help", { style: { margin: 0 }, text: lv.label + ":" }));
        rightKids.push(el("div.stepper", { style: { marginTop: 0 }, onclick: function (e) { e.stopPropagation(); } }, [
          el("button", { onclick: function () { setCondLevel(name, lvl - 1); } }, "−"),
          el("span.mono", { style: { fontSize: "14px", minWidth: "20px", textAlign: "center", color: severe ? "var(--danger)" : "var(--warn)" }, text: String(lvl) }),
          el("button", { disabled: lvl >= lv.max, onclick: function () { setCondLevel(name, lvl + 1); } }, "+")
        ]));
      }
      var immune = eng.immunitiesFor ? eng.immunitiesFor(ch, name) : [];
      if (immune.length) rightKids.unshift(el("span.chip", {
        style: { fontSize: "9px", color: "var(--success)", borderColor: "var(--success)" },
        title: immune.map(function (r) { return r.source; }).join(", ") + " says you cannot take this condition. Applied anyway, because the table outranks the sheet." },
        "IMMUNE"));
      rightKids.push(el("button.btn.sm.danger", { style: { padding: "1px 8px" }, onclick: function (e) { e.stopPropagation(); setCondLevel(name, 0); } }, "✕ Remove"));
      // the name peeks its Conditions Library entry; the rest of the header still toggles the card
      var titleKids = [cxLink(cxCond(name), name)].concat(title.length > name.length ? [document.createTextNode(title.slice(name.length))] : [])
        .concat([document.createTextNode(" "), el("span.collapse-caret", { text: open ? "▾" : "▸" })]);
      return el("div.feature", { style: { borderLeftColor: severe ? "var(--danger)" : "var(--warn)" } }, [
        el("h4", { style: { cursor: "pointer" }, onclick: function () { _open["cond-" + name] = !open; EN.app.render(); } }, [
          el("span", null, titleKids),
          el("span", { style: { display: "flex", alignItems: "center", gap: "8px" } }, rightKids)
        ]),
        !open ? el("p.help", { style: { margin: 0, color: "var(--text2)" }, text: condSummary(name, lv, lvl, info, d) }) : null,
        !open && COND_META[name] ? el("p.help", { style: { margin: "4px 0 0" }, html: "⏱ " + COND_META[name][0] + " &nbsp;·&nbsp; <span style='color:var(--success)'>✓ End:</span> " + COND_META[name][1] }) : null,
        // Drowning moved here from the hazards panel, so it brings its breath
        // clock with it: the held-breath rounds, the escalating Body Save, and
        // the Wound on a failure. Built by the SAME breathRow() that renders
        // Vacuum, off the same shared spec, so the two cannot drift apart.
        drowningClock(name, d, fx),
        /* Each track states its OWN severe sentence, because this banner renders for any
           LEVELED condition and the two do not agree: Fatigue turns severe at 4 of 6 and
           needs medical, mystical or technological treatment, while Strain turns severe at
           5 of 5, which is Collapse. The old copy hardcoded Fatigue's threshold AND its
           recovery route, so a Strain 5 character was told they were at "level 4+" and
           pointed at a treatment that has nothing to do with Strain. A track with no
           severeNote renders nothing rather than inventing one. */
        severe && lv.severeNote
          ? el("p.help", { style: { margin: "4px 0 0", color: "var(--danger)" }, text: lv.severeNote })
          : null,
        // the entry in full, the other conditions it names linked to theirs
        info && open ? EN.ui.ruleText(el("p"), info.text || info.summary || "", { conditions: true, self: [cxCond(name), "ref-conds"] }) : null
      ]);
    });
    /* The two Status Change dropdowns that sit beside the conditions one. Both
       are built from EN.statusChanges, which is a registry rather than a
       hardcoded list, so a new hazard type or a new bonus appears here with no
       edit to this file. Both behave exactly like the conditions dropdown:
       pick, hit the ONE shared + APPLY, and the entry joins the panel while the
       dropdown snaps back to its placeholder ready for the next one. */
    function statusSelect(menu) {
      if (!menu) return null;
      var opts = [el("option", { value: "", text: menu.placeholder })];
      /* An option that comes with held content (the Ripper's Hot-Wires, `heldWith:
         "the_ripper"`) leaves the menu while that subclass is held, unless this character
         already has it applied, in which case it stays listed (disabled, as applied
         options are) beside the block that shows it. The author's decision 3, 2026-10-16. */
      function offered(o) {
        /* A consumable whose item the Player's Handbook gear list does not print (the Combat
           Stim Pack; gear is held unless that list or a class chapter names it) is offered only
           to a character who owns one or already has it applied. The data row stays, so
           flipping holds.toolkit brings it back for everyone. */
        if (o.kind === "consumable" && EN.launch && EN.launch.isToolkit && EN.launch.isToolkit("item", o.name)) {
          return statusApplied(ch, o) || (ch.equipment || []).some(function (e) {
            return e && e.name === o.name && !(e.qty != null && e.qty <= 0);
          });
        }
        if (!o.heldWith || !(EN.launch && EN.launch.isHeld)) return true;
        return !EN.launch.isHeld("subclass", o.heldWith) || statusApplied(ch, o);
      }
      menu.groups.forEach(function (g) {
        var gOpts = (g.options || []).filter(offered);
        if (!gOpts.length) return;
        opts.push(el("optgroup", { label: g.name }, gOpts.map(function (o) {
          // a consumable only the Game Master's Toolkit prints says so, as every picker marks Toolkit gear
          return el("option", { value: o.key, disabled: statusApplied(ch, o), text: o.name + (o.kind === "consumable" && EN.ui.heldSuffix ? EN.ui.heldSuffix("item", o.name) : "") });
        })));
      });
      return el("select", { style: { width: "auto", minWidth: "170px" } }, opts);
    }
    var SC = EN.statusChanges || null;
    var hazSel = SC ? statusSelect(SC.hazard) : null;
    var bonusSel = SC ? statusSelect(SC.bonus) : null;

    /* ONE apply button for all three dropdowns. It reads whichever ones carry a
       selection, applies each, and resets each. Applying two at once is not a
       special case worth forbidding: the player picked both, so both land. */
    var applyBtn = el("button.btn.sm.primary", { onclick: function () {
      var v = condSel.value;
      var applied = 0;
      if (v) {
        addCondition(v);   // Strain included: it is the one Strain value (see addCondition)
        condSel.value = "";
        paintCondChip();
        applied++;
      }
      [hazSel, bonusSel].forEach(function (sel) {
        if (!sel || !sel.value) return;
        var opt = SC && SC.get(sel.value);
        sel.value = "";
        if (!opt) return;
        applyStatusChange(opt);
        applied++;
      });
      // Every dropdown resets to its default option whether or not anything was
      // applied, so the header never sits on a stale selection.
      if (hazSel) hazSel.value = "";
      if (bonusSel) bonusSel.value = "";
      if (applied) EN.app.render();
    } }, "+ APPLY");
    var hazBlocks = hazardBlocks(ch, d, fx);
    var bonusKids = bonusBlocks(ch, d);
    var condKids = active.length ? active : [];
    // The empty state has to speak for the whole panel now, not just for
    // conditions, or an empty sheet reads "No active conditions" while three
    // dropdowns sit above it offering two other kinds of thing.
    var nothingAtAll = !condKids.length && !fx.derived.length && !hazBlocks.count && !bonusKids.length;

    sectionEls.conditions = EN.ui.panel("Status Changes", statusBadge(ch, hazBlocks.count, fx.derived.length),
      (nothingAtAll ? [el("p.help", { style: { margin: 0 }, text: "Nothing applied. Add a condition, a hazard or a bonus above." })] : condKids)
     .concat(fx.derived.map(function (dc) {
        var info = (EN.conditions || []).find(function (x) { return x.name === dc.name; });
        return el("div.feature", { style: { borderLeftColor: "var(--danger)" } }, [
          el("h4", null, [
            el("span", null, [cxLink(cxCond(dc.name), dc.name), document.createTextNode(" "),
              el("span.chip", { style: { fontSize: "9px", color: "var(--danger)", borderColor: "var(--danger)" }, text: "AUTO · " + dc.from })]),
            el("span.src", { text: "clears when the source drops" })
          ]),
          info ? el("p.help", { style: { margin: 0 }, text: info.summary || "" }) : null
        ]);
      })).concat(hazBlocks.kids).concat(bonusKids),
      { corners: true, headerRight: [condSel, condChipBox, hazSel, bonusSel, applyBtn].filter(Boolean) });

    /* ---------- Environmental Hazards ----------------------------------------
       Every number rendered here comes off d.hazard (EN.engine.hazardStats),
       the one resolver. Nothing in this block re-reads raw hazard storage to
       decide which exposure is live, whether a suit holds vacuum, or which
       mitigation is on: that would be the second resolver the Trauma Rig work
       already paid to delete once. Writes go back through store.update and are
       then re-derived, so what you see is always what the engine believes. */
    /* The standalone Environmental Hazards panel is retired. Hazards are Status
       Changes, and they now render inside that one panel beside the conditions
       and the bonuses, which is the whole point of the rework: one place to
       look for every temporary state. The layout slot stays so any saved
       arrangement referencing it keeps working; it just renders nothing. */
    sectionEls.hazards = null;

    /* saving throws + senses */
    var passives = ["perception", "investigation", "intuition", "systems"].map(function (k) {
      var s = d.skills.find(function (x) { return x.key === k; });
      if (!s) return null;
      /* s.passive is the base score; a Skill Focus is narrow, so each named one is a
         conditional line under it ("16 vs access-control systems (Focus)"), never folded in */
      var fl = (s.passiveFocus || []).map(function (pf) {
        return el("div.passive-focus", { style: { color: "var(--gold)", fontSize: "12px", textAlign: "right", marginTop: "2px" },
          title: "Skill Focus: " + s.name + " (" + pf.aspect + "). Adds your Caliber to this Passive Check only when the check concerns that aspect.",
          text: eng.fmtPassiveFocus(pf) });
      });
      return el("div.passive-row", { "data-skill": s.key, style: { padding: "6px 4px", borderBottom: "1px solid rgba(35,48,68,.5)" } }, [
        el("div.row.between", null, [
          el("span", { text: "Passive " + s.name }),
          el("span.mono.passive-base", { style: { color: "var(--accent)", fontSize: "17px" }, text: s.passive })
        ])
      ].concat(fl));
    });
    /* special senses granted by active features (lineage / class / subclass) */
    /* Special senses come from engine.senseGrants, the one table. This file used to carry
       its own copy, as did the print sheet and the PDF, and they had drifted apart. */
    var senseRows = [];
    eng.senseGrants((d.features || []).map(function (f) { return f.name; })).forEach(function (g) {
      var f = (d.features || []).find(function (x) { return x.name === g.feature; }) || { name: g.feature };
      senseRows.push(el("div", { style: { padding: "6px 4px", borderBottom: "1px solid rgba(35,48,68,.5)" } }, [
        el("div.row.between", null, [
          el("span", null, [document.createTextNode(g.sense),
            el("span.chip", { title: f.text || "", style: { fontSize: "9px", color: "var(--gold)", borderColor: "var(--gold)", marginLeft: "6px" }, text: f.name.toUpperCase() })]),
          el("span.mono", { style: { color: "var(--gold)", fontSize: "15px" }, text: g.range })
        ]),
        g.note ? el("p.help", { style: { margin: "2px 0 0" }, text: g.note }) : null
      ]));
    });
    if (senseRows.length) {
      passives.push(el("div.section-title", null, [document.createTextNode("Special Senses"), el("span.line")]));
      passives = passives.concat(senseRows);
    }
    sectionEls.senses = EN.ui.panel("Senses", "10 + MOD + PROF + CALIBER IN A FOCUS (±5 EDGE/SNAG)", passives, { corners: true });

    /* ACTIONS, tabbed, like a play-sheet */
    var C = EN.combat || {};
    var _FM = featsFor(ch, d);
    var kept = _FM.kept;
    var expanded = _FM.expanded;
    var activeFeats = _FM.activeFeats;
    var passiveFeats = _FM.passiveFeats;

    /* shared across the Weapons tab, Defend section, and Loadout count */
    // GROUP_CAT is at file level (CHECK AND ATTACK CONTEXTS, above render)
    // ch.equippedWeapons holds entry ids (each a specific owned instance); the
    // Attacks list, ammo, and hit math are all per weapon TYPE, so resolve to
    // deduped catalog names here once and let everything downstream work with
    // plain names as before.
    var equippedNames = [];
    (ch.equippedWeapons || []).forEach(function (key) {
      var e = (ch.equipment || []).find(function (x) { return (x.id || x.name) === key && x.qty > 0; });
      if (e && equippedNames.indexOf(e.name) === -1) equippedNames.push(e.name);
    });
    /* ONE ROW PER EQUIPPED PIECE, which is a different list from the deduped names above.
       Brandon's ruling of 2026-08-12 made mods, grip and magazine per ENTRY, so two
       equipped Quarterstaffs are two weapons with two builds and the panel has to be able
       to show both. `label` only grows a number when a name actually repeats, so the
       ordinary one-of-each loadout reads exactly as it always did.
       equippedNames survives for the one consumer that genuinely wants names: the reorder
       arrows (whose index feeds moveWeaponName and must match the stored array). The Parry
       source list moved to these rows (16 October handoff): with Oomph and grip per entry,
       two copies of one weapon can parry with different dice. */
    var equippedRows = equippedRowsFor(ch);
    var realWeaponRows = equippedRows.filter(function (r) { return !eng.isUnarmedAugmentName(r.it.name); });
    /* THE NAMES THAT ACTUALLY PRODUCE A WEAPON ROW, which is not the same question as
       "what is equipped". Anything asking "am I armed" has to ask this one.

       The row loop drops a name for two reasons, and a count that asks neither is
       wrong in two ways: an unarmed AUGMENT (Knuckles, Shock Gloves) improves the
       punch rather than being a weapon of its own, and a name the catalog cannot
       resolve renders nothing at all. Counting either produced the L6 symptom, a tab
       reading WEAPONS (2) above zero rows with the "no weapons equipped" hint
       suppressed. Defining the list as "names that produce a row" makes the count
       truthful by construction rather than by coincidence.

       DISPLAY ONLY, and this is the one way to get the fix badly wrong: the augments
       must stay in `ch.equippedWeapons`, because `engine.unarmedGearOnHands` reads
       that array to decide whether Knuckles steps the die at all. Filtering them out
       at a write site would silently stop the augment augmenting, which is the entire
       reason it is equipped.

       The reorder arrows deliberately keep using `equippedNames`: their index is fed
       to `moveWeaponName`, which swaps one slot of the raw stored array, so an index
       from a filtered list would move the wrong slot. That coupling is a separate
       pre-existing wrinkle and is left alone rather than half-changed. */
    var realWeaponNames = equippedNames.filter(function (n) {
      var w = findWeapon(n);
      return !!w && !eng.isUnarmedAugmentName(w.name);
    });
    var augmentNames = equippedNames.filter(function (n) {
      var w = findWeapon(n);
      return !!w && eng.isUnarmedAugmentName(w.name);
    });

    /* ---- ABILITIES tab: the class resource fuel + active, triggerable abilities ---- */
    function abilitiesKids() {
      var kids = [];
      // Shaper: the Flow Reservoir + saved Resonant Patterns sit at the very top,
      // so a Shaper can track FP/Strain and invoke patterns without leaving Play.
      if (d.flow) {
        var fCur = (ch.flow.current != null) ? eng.clamp(ch.flow.current, 0, d.flow.max) : d.flow.max;
        var fStrain = eng.strainOf(ch);   // the one Strain value (2026-10-24 rulings, item 8)
        kids.push(el("div.section-title", { dataset: { cls: "shaper" } }, [EN.classIdentity.mark("shaper"), document.createTextNode("Flow Reservoir"), el("span.line"),
          el("span.mono", { style: { fontSize: "10px", color: "var(--text3)", marginLeft: "6px" }, text: "DC " + d.flow.dc + " · " + d.flow.attributeName }) ]));
        kids.push(el("div.row.between.wrap", { style: { alignItems: "center" } }, [
          el("div.mono", { style: { fontSize: "22px", color: resourceColor("Flow") }, html: fCur + " <span style='font-size:13px;color:var(--text3)'>/ " + d.flow.max + " FP · Attack " + eng.fmtMod(d.flow.attackBonus) + "</span>" }),
          plusMinus(function () { flowStep(ch, d, -1); }, function () { flowStep(ch, d, 1); })
        ]));
        kids.push(segBar(fCur, d.flow.max, resourceColor("Flow")));
        kids.push(el("div.row.wrap", { style: { gap: "10px", marginTop: "8px", alignItems: "center" } }, [
          // Strain and Breakflow peek their condition entries, Overdraw and Free-Shaping The Flow's panels
          el("span.help", { style: { margin: 0 } }, [cxLink(cxCond("Strain"), "Strain"), document.createTextNode(":")]),
          pips(fStrain, 5, resourceColor("Flow"), function (n) {
            // the Flow tab's hand-set rule: lowering a Stage clears the partial points, 5 is Breakflow
            store.update(function (c) { eng.setStrainStage(c, n); });
          }),
          fStrain >= 5 ? el("span", { style: { color: "var(--danger)", fontFamily: "var(--mono)", fontSize: "12px" } }, ["⚡ ", cxLink(cxCond("Breakflow"), "BREAKFLOW")])
                       : el("span.help", { style: { margin: 0, fontSize: "10.5px" } }, ["5 → ", cxLink(cxCond("Breakflow"), "Breakflow"), " · ",
                           cxLink("fl-overdraw", "Overdraw"), " & ", cxLink("fl-shaping", "Free-Shaping"), " in the Flow tab"])
        ]));
        kids.push(el("div.section-title", null, [document.createTextNode("My Patterns"), el("span.line")]));
        kids.push((EN.flowView && EN.flowView.myPatternsInline) ? EN.flowView.myPatternsInline(ch, d) : el("p.help", { style: { margin: 0 }, text: "Saved patterns appear here." }));
      }
      // combat actions reference sits at the top, above the resource tracker
      if ((C.commonActions || []).length) {
        var acOpen = !!_open["actions-in-combat"];
        kids.push(el("div.section-title.clickable", {
          title: acOpen ? "Hide the action list" : "Tap for the list of combat actions",
          onclick: function () { _open["actions-in-combat"] = !acOpen; EN.app.render(); }
        }, [document.createTextNode("Actions in Combat"), el("span.line"), el("span.collapse-caret", { style: { marginLeft: "4px" }, text: acOpen ? "▾" : "▸" })]));
        // one link per action, each peeking its own Action Economy entry
        if (acOpen) kids.push(el("p.help", { style: { marginBottom: "6px" } }, (C.commonActions || []).reduce(function (acc, a, i) {
          if (i) acc.push(", ");
          acc.push(cxLink("ref-actions/" + cxSlug(a.name), a.name));
          return acc;
        }, []).concat([cxHas("ref-actions") ? ". Tap one for its rule." : ", full rules in the Codex tab."])));
      }
      var rName = d.resource ? d.resource.name.toUpperCase() : null;
      var resourceFeats = rName ? activeFeats.filter(function (f) { return f.chip && f.chip.toUpperCase().indexOf(rName) !== -1; }) : [];
      var otherFeats = rName ? activeFeats.filter(function (f) { return !f.chip || f.chip.toUpperCase().indexOf(rName) === -1; }) : activeFeats;

      /* HARDWARE-DEPENDENT ABILITIES.

         A Codebreaker's Bandwidth abilities run through a Smartdeck and a Stitcher's Triage
         Protocols run through a Trauma Rig. resourceFeats is already exactly that set: the
         abilities whose cost chip names the class resource. Without the hardware they cannot
         fire, so listing them ready-to-use is a lie the sheet tells every turn.

         Two different failures, two different treatments:

           MISSING   the abilities come OUT of the list and a loud block stands in their place.
                     Deliberately not a clean collapse. The hole should be visible, sized like
                     what is gone, and it says how many went with it.
           BRICKED   the hardware is present and dead. Everything stays listed and the card,
                     the pool and the abilities all grey out together, matching the dead look
                     the #GRID tab already wears at full damage. */
      var _dep = hardwareDepFor(ch, d);
      var _dead = !!(_dep && _dep.state === "bricked");

      function featNode(f) {
        var uses = f.uses ? {
          max: f.uses.max, recharge: f.uses.recharge,
          spent: featUsesSpent(ch, f),
          onSet: function (n) { setFeatUses(f, n); }
        } : null;
        var onUse = null, canUse = false;
        if (d.resource && f.chip && f.chip.toUpperCase().indexOf(rName) !== -1) {
          var moxieCost = parseInt(f.chip, 10) || 1;
          canUse = rCur >= moxieCost;
          onUse = (function (cost) {
            return function () { resourceStep(ch, d, -cost); };
          })(moxieCost);
        }
        var entry = actionEntry(f.id, f.name, f.cost, f.src, f.text, f.limited, f.chip, uses, onUse, canUse, f.requirements);
        if (f.key === SPITE_KEY && d.resource && rCur >= d.resource.max) {
          entry.classList.add("ab-blocked", "spite-blocked");
          entry.style.opacity = ".55";
          entry.appendChild(el("p.help.spite-block", { style: { margin: "4px 0 0", fontSize: "10.5px" },
            text: "Can't use Spite now: your Overdrive is " + rCur + " / " + d.resource.max + ", and Spite can't take you past your maximum." }));
        }
        // the Sourcerer's Scrap Companion carries its builder and tracker under the ability (js/companion.js)
        if (f.name === "Scrap Companion" && EN.companion) return el("div", null, [entry, EN.companion.card(ch, d)]);
        return entry;
      }
      /* pushFeat stays a one-argument wrapper on purpose. Several call sites are
         forEach(pushFeat), which would hand a second parameter the array index, so the
         builder is split out instead of given an optional target. */
      function pushFeat(f) { kids.push(featNode(f)); }

      if (d.resource) {
        var rCur = resourceNow(ch, d);   // clamped to the maximum, unless Maximum Overdrive holds it past
        var _odOn = maxOverdriveOn(ch), rMax = d.resource.max;
        var _over = Math.max(0, rCur - rMax);

        /* Build the pool's rows ONCE, then decide where they land. A class whose hardware
           produces the pool gets them rendered INSIDE that device's card, because a Smartdeck
           and its Bandwidth are one object and two stacks of spacing made them read as two.
           Everyone else gets them on their own, exactly as before. */
        var resKids = [];
        resKids.push(el("div.section-title", { dataset: { cls: ch.class } }, [EN.classIdentity.mark(ch.class), document.createTextNode(d.resource.name), el("span.line")]));
        resKids.push(el("div.row.between.wrap", { style: { alignItems: "center" } }, [
          el("div.mono.res-count", { style: { fontSize: "20px", color: resourceColor(d.resource.name) },
            html: (_over ? "<span class='od-over' style='color:var(--gold);text-shadow:0 0 10px var(--gold)' title='Past your maximum: lost when the encounter ends'>" + rCur + "</span>" : rCur) +
                  " <span style='font-size:12px;color:var(--text3)'>/ " + d.resource.max +
                  (_over ? " · <span style='color:var(--gold)'>+" + _over + " OVERFLOW, lost when the encounter ends</span>" : "") +
                  " · " + d.resource.attributeName + " · refresh on rest</span>" }),
          // the sheet's own + stops at the maximum; it never takes away overflow already held
          plusMinus(function () { resourceStep(ch, d, -1); }, function () { resourceStep(ch, d, 1); })
        ]));
        resKids.push(segBar(Math.min(rCur, rMax), d.resource.max, resourceColor(d.resource.name)));
        if (_odOn) {
          var _woundUsed = !!(ch.resources && ch.resources.maxOdWound);
          var _odGain = maxOverdriveGain;
          var _odBtn = function (cls, label, title, on, fn) {
            return el("button.btn.sm." + cls, { type: "button", title: title, disabled: !on,
              style: { fontSize: "9.5px", color: on ? "#FF7A00" : "var(--text4)", borderColor: on ? "#FF7A00" : "var(--border2)" },
              onclick: function () { if (on) fn(); } }, label);
          };
          resKids.push(el("div.max-od", { style: { marginTop: "8px" } }, [
            el("div.row.wrap", { style: { gap: "6px", alignItems: "center" } }, [
              el("span.chip", { style: { fontSize: "9.5px", color: "#FF7A00", borderColor: "#FF7A00" },
                title: "Fury Level 9: gain 1 Overdrive on a Natural 20 attack roll, or once per round when an Enemy's attack deals you Wound damage. It can pass your maximum; the extra is lost when the encounter ends." },
                "MAXIMUM OVERDRIVE"),
              _odBtn("mod-nat20", "NAT 20 ATTACK +1", "A Critical Success (Natural 20) on an attack roll: gain 1 Overdrive. No limit per round.", true,
                function () { _odGain(false); }),
              _odBtn("mod-wound", _woundUsed ? "WOUND HIT · USED THIS ROUND" : "WOUND HIT +1",
                _woundUsed ? "Already gained from a Wound hit this round. NEW ROUND resets it." : "An Enemy's attack dealt you Wound damage: gain 1 Overdrive. Once per round; Vitality or Vigor damage alone doesn't count.",
                !_woundUsed, function () { _odGain(true); }),
              _odBtn("mod-round", "NEW ROUND", "A new round: the Wound trigger is ready again", _woundUsed,
                function () { maxOdNewRound(); }),
              _odBtn("mod-end", "END ENCOUNTER: SHED OVERFLOW", "The encounter is over: Overdrive above your maximum is lost (no damage), and the Wound trigger resets",
                _over > 0 || _woundUsed, function () { maxOdEndEncounter(d); })
            ])
          ]));
        }
        // Stitcher: the Triage Save DC every Protocol save lands against, plus the Rig tier
        // feeding its Output Bonus. Both come off the derived record.
        if (d.triage) {
          var signed = function (n) { return (n >= 0 ? "+" : "") + n; };
          resKids.push(el("div.row.wrap", { style: { gap: "8px", alignItems: "center", marginTop: "6px" } }, [
            el("span.chip", { style: { fontSize: "9.5px", color: resourceColor("Triage"), borderColor: resourceColor("Triage") },
                              title: "Triage Save DC: 8 + your Tech Modifier + your Rig's Output Bonus" },
               "TRIAGE SAVE DC " + d.triage.saveDC),
            el("span.help", { style: { margin: 0, fontSize: "10.5px" },
                              text: (d.triage.scrapRig ? "Scrap Rig" : (d.triage.rigLabel || "no Rig recorded")) +
                                    " · Output Bonus " + signed(d.triage.outputBonus) +
                                    " · Tech " + signed(d.triage.techMod) })
          ]));
          if (d.triage.scrapRig) resKids.push(el("p.help", { style: { margin: "4px 0 0", fontSize: "10.5px" },
            text: "Scrap Rig: Snag on all Triage healing and attack rolls, and every Swift Action Protocol costs an Action." }));
        }

        var _cardKids = [];
        if (d.triage) traumaRigKids(d, resKids).forEach(function (k) { _cardKids.push(k); });
        else if ((d.grid || {}).isCodebreaker) smartdeckKids(d, ch, resKids).forEach(function (k) { _cardKids.push(k); });
        else resKids.forEach(function (k) { _cardKids.push(k); });
        // bricked: the card and the pool inside it go dead together
        if (_dead) _cardKids.forEach(function (k) { if (k.classList) k.classList.add("rig-dead"); });
        _cardKids.forEach(function (k) { kids.push(k); });

        if (_dep && _dep.state === "missing" && resourceFeats.length) {
          kids.push(el("div.gear-gone", null, [
            el("div.gg-title", { text: "⚠ " + _dep.title }),
            el("p.gg-say", { text: _dep.say }),
            el("div.gg-count", { text: resourceFeats.length + " " + d.resource.name + " " +
              (resourceFeats.length === 1 ? "ability is" : "abilities are") + " unavailable until " +
              (_dep.stowed ? "you take your " + _dep.what + " out." : "a " + _dep.what + " is equipped.") }),
            _dep.stowed
              ? el("button.btn.sm.take-out", { style: { color: "var(--warn)", borderColor: "var(--warn)" },
                  title: "Take it out of the " + _dep.stowed.gearName + " (" + _dep.stowed.action + "). Its Load doesn't change.",
                  onclick: function () { store.update(function (c) { eng.setInHand(c, _dep.deckKey, true); }); toast("Your " + _dep.what + " is out (" + _dep.stowed.action + ")."); } },
                  "RACKED · TAKE OUT (" + _dep.stowed.action.toUpperCase() + ")")
              : el("button.btn.sm", { style: { color: "var(--danger)", borderColor: "var(--danger)" },
              title: "Open the Stash and equip one",
              onclick: function () { if (EN.inventoryView.openStash) EN.inventoryView.openStash(_dep.cat); EN.app.gotoTab("gear"); } },
              "⇒ EQUIP A " + _dep.what.toUpperCase())
          ]));
        } else {
          // bricked keeps them listed, greyed, so you can see what you have lost
          resourceFeats.map(featNode).forEach(function (k) {
            if (_dead && k.classList) k.classList.add("rig-dead");
            kids.push(k);
          });
        }
      }
      // A Trauma Rig is ordinary gear anyone can buy, so a non-Stitcher who owns one
      // gets the object's block (tier, Output Bonus, Mod Slots, traits, Medical
      // Baseline, its #GRID node and its Integrity track) with no class resource
      // attached: no Triage Save DC, no Triage pool, no Protocols, no Scrap Rig.
      if (!d.triage && d.rig && (d.rig.rigTier || (d.rig.ownedRigs || []).length)) {
        traumaRigKids(d).forEach(function (k) { kids.push(k); });
      }
      /* The same rule from the other side: a Smartdeck is ordinary gear anyone can buy, so a
         non-Codebreaker who owns or is running one gets the object's own block with no class
         resource attached. A Codebreaker never reaches here, because their deck is already
         folded into the Bandwidth card above and showing it twice would be worse than not
         showing it at all. */
      if (!(d.grid || {}).isCodebreaker) {
        var _gv = EN.gridView || {};
        var _od = _gv.ownedRigRows ? _gv.ownedRigRows(ch) : { smartdecks: [], buddies: [] };
        if ((d.grid || {}).deck || _od.smartdecks.length || _od.buddies.length) {
          smartdeckKids(d, ch).forEach(function (k) { kids.push(k); });
        }
      }
      if (otherFeats.length) {
        kids.push(el("div.section-title", null, [document.createTextNode("Abilities"), el("span.line")]));
        otherFeats.forEach(pushFeat);
      } else if (!resourceFeats.length) {
        kids.push(el("div.section-title", null, [document.createTextNode("Abilities"), el("span.line")]));
        kids.push(el("p.help", { style: { margin: 0 }, text: "No active abilities yet. Resource abilities you pick on #PRINT show up here, ready to fire." }));
      }
      return kids;
    }

    /* ---- FEATURES tab: "what does my character have" ----
       Auto-built passive features (read-only rules text, player-annotatable) plus
       manual GM/player entries. Computed and custom features live in one place. */
    function annot(name) { return (ch.featureAnnotations || {})[name] || {}; }
    function setAnnot(name, patch, silent) { setFeatureAnnot(name, patch, silent); }
    function flagBtn(glyph, on, title, onclick) {
      return el("button", { title: title, onclick: function (e) { e.stopPropagation(); onclick(); },
        style: { background: on ? "var(--accent)" : "transparent", color: on ? "var(--bg)" : "var(--text3)",
                 border: "1px solid " + (on ? "var(--accent)" : "var(--border2)"), borderRadius: "3px",
                 minWidth: "22px", height: "20px", lineHeight: "1", fontSize: "11px", cursor: "pointer", padding: "0 3px", flex: "0 0 auto" } }, glyph);
    }
    function featureRefEntry(f) {
      // collapse + note-open state keyed by the stable feature name (not the positional id),
      // so open cards don't carry over to a different feature when the list order/length changes
      var a = annot(f.name), id = "feat-" + f.name, open = !!_open[id], noteOpen = !!_open["note-" + f.name];
      var controls = el("div.row", { style: { gap: "4px", flex: "0 0 auto" }, onclick: function (e) { e.stopPropagation(); } }, [
        flagBtn("☆", !!a.important, a.important ? "Unmark important" : "Mark important", function () { setAnnot(f.name, { important: !a.important }); }),
        flagBtn("⇧", !!a.pinned, a.pinned ? "Unpin" : "Pin to top", function () { setAnnot(f.name, { pinned: !a.pinned }); }),
        flagBtn("✎", noteOpen || !!a.note, "Personal note", function () { _open["note-" + f.name] = !noteOpen; EN.app.render(); }),
        flagBtn("⊘", false, "Hide from the list", function () { setAnnot(f.name, { hidden: true }); })
      ]);
      return el("div.feature", { style: { borderLeftColor: a.important ? "var(--gold)" : "var(--border2)" } }, [
        el("h4", { style: { cursor: "pointer", flexWrap: "wrap", gap: "6px" }, onclick: function () { _open[id] = !open; EN.app.render(); } }, [
          el("span", null, EN.ui.nameCaret(f.name, open).concat([
            a.pinned ? el("span.chip", { style: { marginLeft: "8px", fontSize: "9px", color: "var(--accent)", borderColor: "var(--accent)" }, text: "PINNED" }) : null,
            el("span.chip", { style: { marginLeft: "6px", fontSize: "9px", color: "var(--text3)", borderColor: "var(--border2)" }, text: "PASSIVE" })])),
          el("span", { style: { display: "flex", alignItems: "center", gap: "8px", marginLeft: "auto" } }, [el("span.src", { text: f.src }), controls])
        ]),
        open ? EN.ui.renderText(f.text || "", {}) : null,
        (!noteOpen && a.note) ? el("p.help", { style: { margin: "4px 0 0", color: "var(--accent)" }, text: "✎ " + a.note }) : null,
        noteOpen ? el("div", { style: { margin: "6px 0 2px" } }, [
          el("textarea", { value: a.note || "", placeholder: "Your note on this feature…",
            oninput: function () { var v = this.value; setAnnot(f.name, { note: v }, true); },
            style: { width: "100%", minHeight: "52px", fontSize: "12px" } })
        ]) : null
      ]);
    }
    function customFeatureEditor(cf, i) {
      var key = cf.id || i;
      function fld(k, label, ph, area) {
        return el("div.field", { style: { marginBottom: "6px" } }, [
          el("label.fl", { style: { margin: "0 0 2px" }, text: label }),
          el(area ? "textarea" : "input", { value: cf[k] || "", placeholder: ph || "",
            oninput: function () { var v = this.value; store.update(function (c) { if (c.customFeatures[i]) c.customFeatures[i][k] = v; }, { silent: true }); },
            style: area ? { width: "100%", minHeight: "54px", fontSize: "12px" } : { width: "100%", fontSize: "12px" } })
        ]);
      }
      var adv = !!_open["cfadv-" + key];
      return el("div.feature", { style: { borderLeftColor: "var(--accent)" } }, [
        fld("name", "Name", "Street Saint"),
        fld("source", "Source", "Faction Perk"),
        fld("effect", "Effect", "What it does…", true),
        fld("note", "Player note", "Only works in Warrens districts.", true),
        el("div.section-title.clickable", { onclick: function () { _open["cfadv-" + key] = !adv; EN.app.render(); } },
          [document.createTextNode("Ability-like fields (optional)"), el("span.line"), el("span.collapse-caret", { style: { marginLeft: "4px" }, text: adv ? "▾" : "▸" })]),
        adv ? el("div.grid2", null, [
          fld("category", "Category", "Maneuver / Protocol / Boon"),
          fld("action", "Activation", "Swift Action / Impulse Action"),
          fld("cost", "Resource cost", "1 Moxie / 2 FP"),
          fld("uses", "Uses / recharge", "2 per Long Rest"),
          fld("range", "Range", "6 spaces"),
          fld("duration", "Duration", "1 minute")
        ]) : null,
        el("div.row", { style: { gap: "6px", marginTop: "8px", justifyContent: "flex-end" } }, [
          el("button.btn.sm.primary", { onclick: function () { _open["cfedit-" + key] = false; EN.app.render(); } }, "✓ DONE")
        ])
      ]);
    }
    function customFeatureCard(cf, i) {
      var key = cf.id || i;
      if (_open["cfedit-" + key]) return customFeatureEditor(cf, i);
      var id = "cf-" + key, open = !!_open[id];
      var chips = [];
      function ch_(text, color) { if (text) chips.push(el("span.chip", { style: { fontSize: "9px", color: color, borderColor: color }, text: text })); }
      ch_(cf.category, "var(--flow)"); ch_(cf.action, "var(--accent)"); ch_(cf.cost, "var(--gold)");
      ch_(cf.uses, "var(--text2)"); ch_(cf.range && "Range " + cf.range, "var(--text2)"); ch_(cf.duration, "var(--text2)");
      return el("div.feature", { style: { borderLeftColor: "var(--gold)" } }, [
        el("h4", { style: { cursor: "pointer", flexWrap: "wrap", gap: "6px" }, onclick: function () { _open[id] = !open; EN.app.render(); } }, [
          el("span", null, EN.ui.nameCaret(cf.name || "Untitled Feature", open).concat([
            el("span.chip", { style: { marginLeft: "6px", fontSize: "9px", color: "var(--gold)", borderColor: "var(--gold)" }, text: "CUSTOM" })])),
          el("span.src", { text: cf.source || "" })
        ]),
        open && chips.length ? el("div.row.wrap", { style: { gap: "5px", margin: "2px 0 6px" } }, chips) : null,
        open && cf.effect ? el("p", { text: cf.effect }) : null,
        open && cf.note ? el("p.help", { style: { margin: "4px 0 0", color: "var(--accent)" }, text: "✎ " + cf.note }) : null,
        open ? el("div.row", { style: { gap: "6px", marginTop: "8px", justifyContent: "flex-end" } }, [
          el("button.btn.sm", { onclick: function () { _open["cfedit-" + key] = true; EN.app.render(); } }, "✎ EDIT"),
          el("button.btn.sm.danger", { onclick: function () { store.update(function (c) { c.customFeatures.splice(i, 1); }); } }, "✕ DELETE")
        ]) : null
      ]);
    }
    function featuresKids() {
      var kids = [];
      var visible = [], hidden = [];
      passiveFeats.forEach(function (f) { (annot(f.name).hidden ? hidden : visible).push(f); });
      visible.sort(function (a, b) {
        var aa = annot(a.name), bb = annot(b.name);
        return ((bb.pinned ? 2 : 0) + (bb.important ? 1 : 0)) - ((aa.pinned ? 2 : 0) + (aa.important ? 1 : 0));
      });
      kids.push(el("div.section-title", null, [document.createTextNode("Class & Build Features"), el("span.line")]));
      kids.push(el("p.help", { style: { margin: "0 0 6px" }, text: "Auto-built from your class, subclass, species, lineage, and background. Star, pin, annotate, or hide any of them; the rules text stays as written." }));
      if (visible.length) visible.forEach(function (f) { kids.push(featureRefEntry(f)); });
      else kids.push(el("p.help", { style: { margin: 0 }, text: "No passive features yet." }));
      if (hidden.length) {
        kids.push(el("div.section-title.clickable", {
          onclick: function () { _featShowHidden = !_featShowHidden; EN.app.render(); } },
          [document.createTextNode("Hidden (" + hidden.length + ")"), el("span.line"), el("span.collapse-caret", { style: { marginLeft: "4px" }, text: _featShowHidden ? "▾" : "▸" })]));
        if (_featShowHidden) hidden.forEach(function (f) { kids.push(featureRefEntry(f)); });
      }
      kids.push(el("div.section-title", null, [document.createTextNode("Custom Features"), el("span.line")]));
      var customs = ch.customFeatures || [];
      if (customs.length) customs.forEach(function (cf, i) { kids.push(customFeatureCard(cf, i)); });
      else kids.push(el("p.help", { style: { margin: 0 }, text: "Track GM boons, faction perks, story rewards, homebrew traits, and one-off rulings here." }));
      kids.push(el("button.btn.sm", { style: { marginTop: "8px", borderStyle: "dashed", color: "var(--accent)", borderColor: "var(--accent)" },
        onclick: function () {
          store.update(function (c) {
            c.customFeatures = c.customFeatures || [];
            var nid = "cf_" + Date.now().toString(36);
            c.customFeatures.push({ id: nid, name: "", source: "", effect: "", note: "", category: "", action: "", cost: "", uses: "", range: "", duration: "" });
            _open["cfedit-" + nid] = true;
          });
        } }, "＋ Add a Feature"));
      return kids;
    }

    /* ---- WEAPONS tab: equipped-weapon attacks (behavior unchanged) ---- */
    // Scoundrel Gambits ride on attack rolls, ability checks AND saving throws, so
    // this lives at render scope where both the Attacks panel and Defense panel see it.
    function moxieFlags() { return moxieFlagsFor(ch, d); }
    /* Saving throws open the roll tray pre-loaded with the attribute modifier, the class Save
       Focus Caliber, and any condition delta, so a save is one tap rather than mental
       arithmetic. The SAVES column and the Wound damage Body Save prompt both roll through
       this; `extra` lets the prompt add its DC and its own id to the tray context. */
    /* A Short or Long Rest in Breakflow restores no FP (inBreakflow, shortRest, longRest). The
       book's rest lists say "Regain FP", so while it holds the popover says why this one won't. */
    function restBreakflowLine(withStrain) {
      if (!d.flow || !inBreakflow(ch)) return null;
      /* The Long Rest popover also says why Strain stays: the book's Strain-in-Breakflow sentence. */
      return el("p", { dataset: { restBreakflow: "1" }, style: { margin: 0, fontSize: "11.5px", lineHeight: "1.45", color: "var(--warn)" } }, [
        "In ", cxLink(cxCond("Breakflow"), "Breakflow"), ": this rest restores no FP. You can't recover FP until Breakflow ends, and a rest alone can't end it."
          + (withStrain ? " While you're in Breakflow, only Breakflow Restoration or Rough Restoration lowers your Strain." : "")]);
    }
    function rollSave(a, extra) { openRollTray(saveCtxFor(ch, d, fx, a, extra)); }
    function weaponsKids() {
      var kids = [];
      var atkSnag = fx.snagAtk ? "Active condition · Snag on all attack rolls" : null;
      // the weapon math is at file level (CHECK AND ATTACK CONTEXTS, above render); these hand it this render's ch, d and fx
      function weaponHit(it, key) { return weaponHitFor(ch, d, it, key); }
      function throwHit(h) { return throwHitFor(h); }
      function attackCtx(it, h, wk) { return attackCtxFor(ch, d, fx, it, h, wk); }
      function simpleAttackCtx(name, subtype, mods, opts) { return simpleAttackCtxFor(ch, d, name, subtype, mods, opts); }
      function damageCtx(it, h, wk) { return damageCtxFor(ch, d, it, h, wk); }
      // ch.equippedWeapons holds ids, not names; move the first id that
      // resolves to wname past its neighboring array slot (the same
      // one-slot-per-equipped-weapon assumption the display order relies on).
      function moveWeaponName(wname, dir) {
        store.update(function (c) {
          var a = c.equippedWeapons || [], j = -1;
          for (var k = 0; k < a.length; k++) {
            var e = (c.equipment || []).find(function (x) { return (x.id || x.name) === a[k]; });
            if (e && e.name === wname) { j = k; break; }
          }
          var t = j + dir;
          if (j === -1 || t < 0 || t >= a.length) return;
          var tmp = a[j]; a[j] = a[t]; a[t] = tmp;
        });
      }
      function reorderArrows(wname, wi) {
        return el("div", { style: { display: "flex", flexDirection: "column", gap: "1px", flex: "0 0 auto" } }, [
          el("button", { title: "Move up", disabled: wi === 0,
            onclick: function () { moveWeaponName(wname, -1); },
            style: { background: "transparent", border: "none", color: wi === 0 ? "var(--text4)" : "var(--text3)", cursor: wi === 0 ? "default" : "pointer", fontSize: "9px", lineHeight: "1", padding: "1px 3px" } }, "▲"),
          el("button", { title: "Move down", disabled: wi === equippedNames.length - 1,
            onclick: function () { moveWeaponName(wname, 1); },
            style: { background: "transparent", border: "none", color: wi === equippedNames.length - 1 ? "var(--text4)" : "var(--text3)", cursor: wi === equippedNames.length - 1 ? "default" : "pointer", fontSize: "9px", lineHeight: "1", padding: "1px 3px" } }, "▼")
        ]);
      }
      /* A stat that rolls something renders as a pressable key; a stat that is
         just a number (Reach, Range) stays plain text. */
      /* `types` (the DMG box only) are the weapon's damage types, drawn as the author's icons
         BESIDE the key rather than inside it, so a tap on the dice still rolls damage and a tap
         on an icon peeks that type's Codex entry. The icons carry no text, so the box reads
         exactly as it did ("DMG" over "1d8 +3"). */
      function statBox(label, value, color, title, onClick, kind, types) {
        if (physicalDice()) onClick = null;   // real dice: the number is just a number
        var typeEl = null;
        if (types && types.length) {
          typeEl = el("span.dmg-types", { style: { fontSize: "15px", color: color || "var(--text)", marginLeft: "3px" } });
          // one at a time, so two types sit side by side with nothing between them, and an
          // "X or Y" keeps its "or"
          types.forEach(function (t) { EN.ui.damageText(typeEl, String(t).trim()); });
        }
        if (!onClick) {
          return el("div", { title: title || "",
            style: { textAlign: "center", flex: "0 0 auto", minWidth: "44px" } }, [
            el("div", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--text3)" }, text: label }),
            el("span.mono", { style: { fontSize: "15px", color: color || "var(--text)" }, text: value }),
            typeEl
          ]);
        }
        return el("div.statwrap", { title: title || "" }, [
          el("div.lbl", { text: label }),
          el("span.mono.statkey", { style: { color: color || "var(--text)" }, onclick: onClick, text: value }),
          typeEl
        ]);
      }
      realWeaponRows.forEach(function (row, wi) {
        var it = row.it, wname = row.name, wKey = row.key;
        if (!it) return;
        // Knuckles and Shock Gloves augment the punch rather than being weapons of
        // their own. Their catalog damage is a legacy of the old replace-the-die
        // model, so a row here would offer a strictly worse 1d4 attack beside the
        // stepped unarmed strike they are the reason for. The strike row and the
        // STRIKE picker already account for them.
        if (eng.isUnarmedAugmentName(it.name)) return;
        // A Launcher Shell in the magazine sets what the launcher deals and which traits it carries
        // (W1); from here down `it` is the launcher as it fires that shell. Same name, so the tray
        // still finds the weapon, its magazine and its mods.
        if (it.group === "Launcher" && it.ammo != null) it = shellItem(it, readAmmo(ch, it, wKey).ammoType);
        var h = weaponHit(it, wKey), norm = normalizeWeapon(it);
        // resolved once per row and used by both the REACH box and the traits line,
        // so the number and the chips cannot disagree. Ranged weapons come back
        // `melee: false` and nothing below touches them.
        var wr = eng.weaponReach(ch, it, wKey);
        var snagWhy = atkSnag || (h.tier === "untrained" ? "Untrained with " + h.cat + "; attacks roll with Snag" : null);
        /* ONE damage rating, the one this weapon is actually dealing. A Versatile
           weapon used to print both dice ("1d8 (1d10)") and leave the player to work
           out which applied; it has one at a time, and which one is a fact about the
           grip. The rest of the damage string (the type, any rider) is unchanged. */
        var grip = eng.weaponGrip(ch, it, wKey);
        var dmgActive = grip.dice
          ? norm.damageDisplay.replace(/^\s*\d+d\d+(\s*\(\d+d\d+\))?/, grip.dice)
          : norm.damageDisplay;
        var noDmg = dealsNoDamage(it, h);   // a Smoke Shell or Smoke Grenade: nothing to roll
        var shellNote = it.shell ? "Loaded: " + it.shell + ". " : "";
        var dmgTip = shellNote + (noDmg
          ? "Deals no damage; the effect is the point. Targets save as the effect says."
          : h.indirect
          ? dmgActive + " on hit · indirect delivery adds no attribute Modifier · Tap to roll damage"
          : dmgActive + " " + eng.fmtMod(h.mod) + " (" + h.attrName + ") on hit · Tap to roll damage")
          + (grip.why ? "\n" + grip.why : "");
        // DMG box shows the dice plus the attribute modifier the roll adds (e.g. "1d4 +3");
        // indirect weapons (thrown explosives) show the dice alone.
        var dmgDisplay = dmgActive + (h.indirect ? "" : " " + eng.fmtMod(h.mod));
        // the types the DMG box draws as icons beside its key (the tray opens with the same list)
        var dmgTypes = parseDamage(it.damage).types;
        var hitTip = "d20 + " + h.attrName + " Modifier (" + eng.fmtMod(h.mod) + ")"
          + (h.prof ? " + Weapon Proficiency Bonus (" + eng.fmtMod(h.prof) + ")" : " (untrained, Snag)")
          + (h.focus ? " + Caliber from " + h.cat + " (" + h.focus.aspect + ") Focus (" + eng.fmtMod(h.focusCal) + ", outside the +15 static cap)" : "");
        var subtype = (h.melee ? "Melee" : h.thrownItem ? "Thrown" : "Ranged") + " Weapon · " + h.cat;
        var isRanged = !h.melee && !h.thrownItem && it.ammo != null;
        /* The crit range this weapon rolls on right now: 20, one wider for Precision Frame in a mode that
           has it, one wider again for a Specialization naming the weapon. One chip per source, each
           saying what the range comes to, so the number and its reasons sit together. */
        var critR = weaponCrit(ch, it, wKey, h);
        var critChips = critR.sources.map(function (s) {
          return el("span.chip", { title: s.why + ". Critical hit on a roll of " + critR.min + "-20, stacking with the other crit range sources.",
            style: { fontSize: "9px", color: "var(--flow)", borderColor: "var(--flow)" } },
            (s.key === "pf" ? "PRECISION FRAME" : "SPEC") + " · CRIT RANGE +1");
        });

        /* Racked in a Holster, Scabbard, Back Scabbard or Weapon Sling: "Draw it as part of your first
           attack each encounter; Quick Draw doesn't stack." A weapon with Quick Draw gets no chip. */
        var drawGear = (wKey && eng.rackState) ? eng.rackState(ch).byItem[wKey] : null;
        /* A weapon Racked in ordinary Carry Gear is stowed: no attack until it is taken out (Free Action
           for a Light weapon or anything Load 1 or less, else Swift). A Holster, Scabbard, Back Scabbard
           or Sling draws it with the first attack (DRAWS FREE below), so those are never blocked. */
        var wEntry = wKey ? eng.findEntry(ch, wKey) : null;
        var wStow = (wEntry && eng.stowedInfo) ? eng.stowedInfo(ch, wEntry) : null;
        var stowBlocked = !!(wStow && !wStow.freeDraw);
        var drawIt = drawGear ? eng.catalogItem(drawGear.name) : null;
        /* r57: Deep Pockets' own Quick Draw (not the weapon trait of the same name): "whenever you draw a
           concealed weapon and attack with it on the same turn, you gain Edge on that first attack roll". */
        var dpChip = (wEntry && eng.isConcealed && eng.isConcealed(ch, wEntry) && eng.concealInfo(ch, wEntry).smuggler)
          ? el("span.chip.dp-draw", { title: "Deep Pockets: draw this concealed weapon and attack with it on the same turn, and that first attack roll has Edge. It can set up your Cheap Shot from a seemingly unarmed position.",
              style: { fontSize: "9px", color: "var(--gold)", borderColor: "var(--gold)" } }, "◌ CONCEALED · EDGE ON THE DRAW") : null;
        var drawChip = (drawIt && drawIt.freeDraw && (it.traits || []).indexOf("Quick Draw") === -1)
          ? el("span.chip.free-draw", { title: "Racked in your " + drawGear.name + ": draw it as part of your first attack each encounter, not a separate action. Quick Draw doesn't stack.",
              style: { fontSize: "9px", color: "var(--success)", borderColor: "var(--success)" } }, "DRAWS FREE · " + drawGear.name.toUpperCase()) : null;
        var head = el("div.row", { style: { gap: "8px", alignItems: "center", flexWrap: "wrap", marginBottom: "2px" } }, [
          equippedNames.length > 1 ? reorderArrows(wname, wi) : null,
          // row.label, not it.name: two equipped copies of one weapon are two rows with two
          // builds, and two identical headers over different numbers is the confusing part.
          // The label is the bare name whenever the name does not repeat.
          el("span", { title: it.desc || "", style: { fontWeight: 600, fontSize: "14px" }, text: row.label }),
          snagWhy ? snagChip(snagWhy) : null,
          h.focus ? el("span.chip", { title: "Skill Focus: " + h.cat + " (" + h.focus.aspect + ")" + (h.focus.granted ? " · Free overlap Focus" : "") + ". Adds Caliber (" + eng.fmtMod(h.focusCal) + ") to attack rolls with this weapon type, outside the +15 static cap.",
            style: { fontSize: "9px", color: "var(--gold)", borderColor: "var(--gold)" } }, "FOCUS +" + h.focusCal) : null
        ].concat(critChips).concat([drawChip, dpChip,
          el("span", { style: { fontSize: "10px", color: "var(--text3)", flex: "1 1 auto" }, text: subtype }),
          // real dice roll on the table, but the magazine is still the app's job; a Jammed firearm can't fire
          (physicalDice() && isRanged && !stowBlocked && !(isJammed(ch, jamKeyOf(wKey, it.name)) && !/Bowfire/i.test(h.cat || ""))) ? el("button.btn.sm", {
            title: "Spend this weapon's ammo for one use; roll the dice yourself",
            style: { color: "var(--ember)", borderColor: "var(--ember)", flex: "0 0 auto" },
            onclick: function () { fireWeapon(wKey); } }, "FIRE") : null
        ]));

        var rowKids = [head];

        if (isRanged) {
          var st = readAmmo(ch, it, wKey);
          var selCost = costFor(it, st.mode);
          var canAny = st.cur >= minFireCost(it);   // any mode could fire?
          var canSel = st.cur >= selCost;           // the selected mode can fire?
          var hitCell;
          var wJamKey = jamKeyOf(wKey, it.name);
          if (isJammed(ch, wJamKey) && !/Bowfire/i.test(h.cat || "")) {   // Weapon Jam: no HIT until cleared
            hitCell = el("div.jam-cell", { style: { textAlign: "center", flex: "0 0 auto", minWidth: "56px" } }, [
              el("div", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--warn)" }, text: "JAMMED" }),
              el("button.btn.sm.jam-clear", { title: "Clear the Jam: a Swift Action", style: { color: "var(--warn)", borderColor: "var(--warn)", padding: "1px 7px" },
                onclick: function () { setJammed(wJamKey, false); toast(it.name + " cleared (Swift Action)."); } }, "CLEAR · SWIFT")
            ]);
          } else if (!canAny) {   // magazine can't pay even the cheapest mode → Reload affordance
            hitCell = el("div", { style: { textAlign: "center", flex: "0 0 auto", minWidth: "56px" } }, [
              el("div", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--text3)" }, text: "HIT" }),
              el("button.btn.sm", { style: { color: "var(--warn)", borderColor: "var(--warn)", padding: "1px 7px" }, onclick: function () { reloadWeapon(wKey); } }, "⟳ RELOAD")
            ]);
          } else {   // can fire something; grey the number when the SELECTED mode is unaffordable
            hitCell = physicalDice()
              ? statBox("HIT", eng.fmtMod(h.total), canSel ? "var(--ember)" : "var(--danger)", hitTip)
              : el("div.statwrap", { title: hitTip + " \u00b7 Roll to hit (" + st.mode + " \u00b7 \u2212" + selCost + ")",
                  style: { opacity: canSel ? 1 : 0.5 } }, [
                  el("div.lbl", { text: "HIT" }),
                  el("span.mono.statkey", { style: { color: canSel ? "var(--ember)" : "var(--danger)" },
                    onclick: function () { openRollTray(attackCtx(it, h, wKey)); }, text: eng.fmtMod(h.total) })
                ]);
          }
          var pct = st.cap > 0 ? Math.round(st.cur / st.cap * 100) : 0;
          var ammoCell = el("div", { style: { flex: "1 1 120px", minWidth: "110px" } }, [
            el("div.row.between", { style: { alignItems: "baseline" } }, [
              el("span", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--text3)" }, text: "AMMO" }),
              el("span.mono", { style: { fontSize: "12px", color: st.cur === 0 ? "var(--danger)" : "var(--text2)" }, text: st.cur + " / " + st.cap + (it.ammoUnit ? " " + it.ammoUnit : "") })
            ]),
            magBar(st.cur, st.cap, st.cur === 0)
          ]);
          rowKids.push(el("div.row.wrap", { style: { gap: "12px", alignItems: "center", marginTop: "6px" } }, [
            statBox("RANGE", norm.rangeDisplay, "var(--gold)", it.range || ""),
            hitCell,
            statBox("DMG", dmgDisplay, "var(--accent)", dmgTip, noDmg ? null : function () { openDmgTray(damageCtx(it, h, wKey)); }, "dmg", dmgTypes),
            ammoCell
          ]));

          // controls: fire-mode selector, ammo-type dropdown, reload
          var controls = [];
          if (st.modes.length > 1) {
            controls.push(el("select", { style: { fontSize: "11px", width: "auto" }, onchange: function () { writeAmmo(wKey, { mode: this.value }); } },
              st.modes.map(function (m) { return el("option", { value: m, selected: m === st.mode, title: weaponTraitTip(m), text: m + " · −" + MODE_COST[m] }); })));
          } else if (st.modes.length === 1) {
            controls.push(el("span.chip", { title: weaponTraitTip(st.modes[0]), style: { fontSize: "9.5px", color: "var(--gold)", borderColor: "var(--gold)" } }, st.modes[0].toUpperCase() + " · −" + MODE_COST[st.modes[0]]));
          } else {
            controls.push(el("span.chip", { style: { fontSize: "9.5px", color: "var(--gold)", borderColor: "var(--gold)" } }, "FIRE · −" + implicitCost(it)));
          }
          var ammoOpts = ammoTypeOptions(ch, it);
          if (ammoOpts.indexOf(st.ammoType) === -1) ammoOpts.push(st.ammoType);   // keep the loaded type selectable even if its stash ran out
          if (st.next && ammoOpts.indexOf(st.next) === -1) ammoOpts.push(st.next);
          var nextLoad = st.next || st.ammoType;
          if (ammoOpts.length > 1) {
            /* Every pick waits for RELOAD (W2, ruling 5, for Launcher Shells; the author's answer 2 of
               24 October 2026 for every weapon): the magazine's rounds stay what they are, so the row
               keeps their damage and traits, and the stash is charged only when the reload actually
               loads the new type. Plentiful Standard ammo costs nothing to load. */
            controls.push(el("select", { title: "Loaded ammunition (Reload to apply)", style: { fontSize: "11px", width: "auto" }, onchange: function () {
                var v = this.value;
                writeAmmo(wKey, { nextType: v === st.ammoType ? null : v });
              } },
              ammoOpts.map(function (o) { return el("option", { value: o, selected: o === nextLoad, text: o + (o !== "Standard" && ownedQty(ch, o) <= 0 ? " (none in stash)" : "") }); })));
          }
          controls.push(el("button.btn.sm", {
            title: shellRow(nextLoad) ? "Load the " + nextLoad + "s you own, up to " + st.cap + (st.next && shellRow(st.ammoType) && st.cur ? "; the " + st.cur + " loaded go back to the stash" : "")
              : "Reload to " + st.cap + (it.ammoUnit ? " " + it.ammoUnit : ""),
            style: { color: "var(--text2)", padding: "2px 8px" }, onclick: function () { reloadWeapon(wKey); } }, "⟳ RELOAD"));
          rowKids.push(el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginTop: "6px" } }, controls));

          // status sub-row: loaded special round/munition effect + (future) mods
          var statusChips = [];
          if (st.ammoType !== "Standard" && st.ammoType !== baseFeedName(it)) {
            var a = ammoCatalog().concat(munitions()).find(function (x) { return x.name === st.ammoType; });
            statusChips.push(el("span.chip", { title: a ? (a.effect || a.desc || "") : "", style: { fontSize: "9px", color: "var(--flow)", borderColor: "var(--flow)" } }, "◆ " + st.ammoType));
          }
          if (st.next) statusChips.push(el("span.chip", { "data-next-load": st.next, title: "Picked for the next RELOAD. The magazine still fires what is in it.",
            style: { fontSize: "9px", color: "var(--gold)", borderColor: "var(--gold)" } }, "NEXT RELOAD · " + st.next));
          if (statusChips.length) rowKids.push(el("div.row.wrap", { style: { gap: "6px", marginTop: "6px" } }, statusChips));
        } else {
          // melee / thrown: Range · Hit · Damage (no ammo). HIT opens the roll tray.
          /* REACH is the one number on this row a character feature can move, so it
             comes from the engine's resolver rather than from the catalog string.
             The tooltip breaks it down, because "REACH 5" on a Quarterstaff is
             otherwise unexplainable next to a trait chip that says Reach 2. */
          var reachTip = wr.melee && (wr.bonus || wr.capped)
            ? "Melee range is the adjacent space, plus 1 space per point of Reach.\n"
              + (wr.base ? it.name + " has Reach " + wr.base + ".\n" : it.name + " has no Reach of its own.\n")
              + wr.sources.map(function (s) { return "+" + s.spaces + " " + s.label; }).join("\n")
              + (wr.capped ? "\n\n" + wr.capped + " point" + (wr.capped > 1 ? "s" : "") + " wasted: "
                  + (wr.flexible ? "a flexible weapon" : "a rigid weapon") + " caps at Reach " + wr.cap + "." : "")
              + "\nReaches " + wr.total + " spaces."
            : (it.range || "");
          /* THROW (core-01). A melee weapon with the Thrown trait rolls its throw on the higher of Body and
             Agility, out to its thrown range, and its damage adds that same modifier. HIT stays the swing,
             so the two can differ: a Hatchet with Body 10 and Agility 16 swings at +0 and throws at +3.
             THROW DMG only appears when the throw deals something other than the DMG box beside it. */
          var throwBoxes = [];
          if (h.throwInfo) {
            var ti = h.throwInfo, hT = throwHit(h);
            var throwTip = "d20 + " + ti.attrName + " Modifier (" + eng.fmtMod(ti.mod) + ", the higher of Body and Agility)"
              + (h.prof ? " + Weapon Proficiency Bonus (" + eng.fmtMod(h.prof) + ")" : " (untrained, Snag)")
              + (h.focus ? " + Caliber from " + h.cat + " (" + h.focus.aspect + ") Focus (" + eng.fmtMod(h.focusCal) + ")" : "")
              + " against Defense, out to " + (ti.range || "the weapon's thrown range") + ".";
            var throwDice = grip.baseDice ? norm.damageDisplay.replace(/^\s*\d+d\d+(\s*\(\d+d\d+\))?/, grip.baseDice) : norm.damageDisplay;
            var throwDmgDisplay = throwDice + " " + eng.fmtMod(ti.mod);
            throwBoxes.push(statBox("THROWN RNG", ti.range || "", "var(--gold)", "The Thrown trait's range, normal / long. An attack at long range rolls with Snag."));
            throwBoxes.push(physicalDice()
              ? statBox("THROW", eng.fmtMod(ti.total), "var(--ember)", throwTip)
              : el("div.statwrap", { title: "Roll the throw \u00b7 " + throwTip }, [
                  el("div.lbl", { text: "THROW" }),
                  el("span.mono.statkey", { style: { color: "var(--ember)" },
                    onclick: function () { openRollTray(attackCtx(it, hT, wKey)); }, text: eng.fmtMod(ti.total) })
                ]));
            if (throwDmgDisplay !== dmgDisplay) {
              throwBoxes.push(statBox("THROW DMG", throwDmgDisplay, "var(--accent)",
                throwDice + " " + eng.fmtMod(ti.mod) + " (" + ti.attrName + ") on a thrown hit, held in one hand \u00b7 Tap to roll damage",
                function () { openDmgTray(damageCtx(it, hT, wKey)); }, "dmg", dmgTypes));
            }
          }
          rowKids.push(el("div.row.wrap", { style: { gap: "14px", alignItems: "center", marginTop: "6px" } }, [
            statBox(h.melee ? "REACH" : "RANGE", (wr.melee ? String(wr.total) : norm.rangeDisplay),
              wr.bonus ? "var(--flow)" : "var(--gold)", reachTip),
            physicalDice()
              ? statBox("HIT", eng.fmtMod(h.total), "var(--ember)", hitTip)
              : el("div.statwrap", { title: "Roll to hit \u00b7 " + hitTip }, [
                  el("div.lbl", { text: "HIT" }),
                  el("span.mono.statkey", { style: { color: "var(--ember)" },
                    onclick: function () { openRollTray(attackCtx(it, h, wKey)); }, text: eng.fmtMod(h.total) })
                ]),
            statBox("DMG", dmgDisplay, "var(--accent)", dmgTip, noDmg ? null : function () { openDmgTray(damageCtx(it, h, wKey)); }, "dmg", dmgTypes)
          ].concat(throwBoxes)));
        }

        /* traits line. The catalog's own "Reach 2" chip stays exactly as printed,
           because that is the weapon's trait and it is true; the character's bonus
           rides beside it as its own chip naming its sources, the same shape the
           unarmed strike's "+1 reach" chip uses. Rewriting the trait chip instead
           would make the row claim the weapon has a Reach it does not have. */
        /* The grip control. A real button when the choice exists, because it changes
           the damage the row above is advertising; a plain chip when a Two-Handed
           trait or an Extended Shaft has taken the choice away, saying which, so a
           player whose Versatile die vanished after a bench visit can see why. */
        var gripEl = grip.canToggle
          ? el("button.btn.sm", { title: grip.why + "\nTap to switch grip.",
              style: { padding: "1px 8px", fontSize: "10.5px",
                       color: grip.twoHanded ? "var(--accent)" : "var(--text3)",
                       borderColor: grip.twoHanded ? "var(--accent)" : "var(--border2)" },
              onclick: (function (k, now) { return function () { setWeaponGrip(k, !now); }; })(wKey, grip.twoHanded) },
              grip.twoHanded ? "TWO-HANDED · " + grip.versatile : "ONE-HANDED · " + grip.baseDice)
          : (grip.versatile && grip.forcedBy
              ? el("span.chip", { title: grip.why, style: { color: "var(--warn)", borderColor: "var(--warn)" } },
                  "TWO-HANDED ONLY · " + grip.versatile)
              : null);
        // at the cap, the chip peeks Reach Caps (Attack Resolution); the tooltip keeps the sources
        var reachChip = (wr.melee && (wr.bonus || wr.capped))
          ? cxChip(wr.capped ? "ref-attack/reach-caps" : null,
              wr.bonus ? ("+" + wr.bonus + " reach" + (wr.capped ? " · AT CAP" : "")) : "REACH AT CAP",
              wr.capped ? "var(--warn)" : "var(--flow)",
              wr.sources.map(function (s) { return "+" + s.spaces + " " + s.label; }).join("\n")
                + (wr.capped ? "\n\n" + String((EN.combat || {}).reachCapText || "").split("\n\n")[0] : "")
                + "\nReaches " + wr.total + " spaces in total.",
              { fontSize: "" })
          : null;
        /* A weapon forced into two hands has lost its Versatile trait, not just the
           use of it, so the trait chip goes too and the warn chip stands in its place.
           Leaving "Versatile (1d10)" up beside "TWO-HANDED ONLY" would advertise a
           one-handed die the weapon can no longer be held for. */
        var traitChips = norm.traits.filter(function (t) {
          return !(grip.forcedBy && grip.versatile && /^Versatile\s*\(/i.test(String(t)));
        });
        /* A feature that lets this weapon attack off a better attribute renders HERE, on the
           weapon, and is a TOGGLE rather than a note. Both offers are "you may", and First
           Do No Harm also turns on the target being organic, so the sheet cannot decide for
           you; but once you say it applies, the sheet should do the arithmetic. Off by
           default, because assuming a conditional benefit is the worse error.
           Switching it on changes the attack modifier, the damage modifier and the roll
           tray, because weaponHit resolved them from the same answer. */
        var offerChips = (h.offers || []).map(function (o) {
          var on = h.offerOn && h.offerOn.feature === o.feature;
          var hitOn = o.mod + h.prof + h.focusCal;
          var hitOff = h.baseMod + h.prof + h.focusCal;
          return el("button.chip", {
            title: o.feature + ": you may use your " + o.attrName + " modifier instead of "
                   + h.baseAttrName + " for the attack and damage rolls"
                   + (o.when ? ", " + o.when : "") + "."
                   + "\n" + (on ? "ON: this weapon is using " + o.attrName + ", HIT "
                                  + eng.fmtMod(hitOn) + " and damage " + eng.fmtMod(o.mod)
                                  + ". Click to turn it off."
                              : "OFF: this weapon is using " + h.baseAttrName + ", HIT "
                                  + eng.fmtMod(hitOff) + " and damage " + eng.fmtMod(h.baseMod)
                                  + ". Click to apply the feature.")
                   + "\n" + "The sheet cannot tell"
                   + (o.when ? " whether " + o.when.replace(/^against /, "the target is ") : " whether this applies")
                   + ", so this is yours to declare.",
            style: { cursor: "pointer",
                     color: on ? "var(--bg)" : "var(--gold)",
                     background: on ? "var(--gold)" : "transparent",
                     borderColor: "var(--gold)" },
            onclick: function () { toggleAttackOffer(wKey, o.feature); } },
            (on ? "\u2713 " : "") + o.attrName.toUpperCase() + " " + eng.fmtMod(hitOn)
              + " / " + eng.fmtMod(o.mod) + " \u00b7 " + o.feature.toUpperCase());
        });
        rowKids.push(el("div.row.wrap", { style: { gap: "5px", marginTop: "9px", paddingTop: "8px",
          borderTop: "1px solid rgba(35,48,68,.6)" } },
          traitChips.map(wTraitChip).concat(offerChips).concat([reachChip, oomphChip(grip), gripEl].filter(Boolean))));

        /* The On Hit line a weapon prints besides its damage: a grenade's save ("Each target in the area makes
           an Agility Save vs your Weapon Save DC..."), or the effect of the Launcher Shell in the magazine.
           The data stores both without the "On Hit:" label they print under, so it is put back here. A
           Signature Weapon's own effect is drawn just below, with its lock status. */
        var rowEffect = it.signature ? null : (it.shell ? (shellRow(it.shell) || {}).effect : it.effect);
        if (rowEffect) rowKids.push(el("p.help", { dataset: { weaponEffect: it.shell || it.name },
          style: { margin: "6px 0 0", fontSize: "11px", color: "var(--text2)" }, text: "On Hit: " + rowEffect }));

        // Signature Weapons: the FULL effect always shows (the base attack works at any tier), and
        // a locked one adds a single status line from the engine. Only the On Hit riders are locked
        // until a Weapon Focus names this specific weapon.
        if (it.signature && it.effect) {
          var sigStatus = eng.signatureStatus(ch, it);
          rowKids.push(el("p.help", { style: { margin: "6px 0 0", fontSize: "11px", color: "var(--accent)" }, text: it.effect }));
          if (sigStatus) rowKids.push(el("p.help", { style: { margin: "3px 0 0", fontSize: "11px", color: "var(--warn)" },
            title: "Weapon Proficiency alone keeps a Signature Weapon's On Hit riders locked. A Weapon Focus naming this weapon unlocks them.",
            text: "🔒 " + sigStatus }));
        }

        // installed Workbench Parts (Mods + Accessories) for this weapon
        var wpLo = (ch.weaponParts || {})[wKey];
        if (wpLo && EN.weaponParts) {
          var wpKeys = ["targeting", "output", "core", "handling"].map(function (s) { return wpLo[s]; }).filter(Boolean).concat(wpLo.utility || []);
          var wpChips = wpKeys.map(function (k) {
            var p = EN.weaponParts.byKey[k]; if (!p) return null;
            // a grant that rolls dice is a damage readout, its type the icon, as Inventory's MODS chip shows it
            var chip = el("span.chip", { title: p.name + ": " + p.effect, style: { fontSize: "8.5px", color: "var(--ember)", borderColor: "var(--ember)" } });
            var g = p.grants || p.name;
            /* A Part with an install-time choice (High-Tension Assembly: Oomph +1 or Armor
               Piercing 1) shows the option this weapon carries, not both. The bench sets it. */
            if (p.choice && eng.weaponPartChoice) {
              var pc = eng.weaponPartChoice(ch, wKey, p);
              var po = (p.choice.options || []).filter(function (o) { return o.value === pc; })[0];
              if (po) g = po.label;
            }
            if (EN.ui.damageText && /\d+d\d+/.test(g)) EN.ui.damageText(chip, g); else chip.appendChild(document.createTextNode(g));
            return chip;
          }).filter(Boolean);
          if (wpChips.length) rowKids.push(el("div.row.wrap", { style: { gap: "5px", marginTop: "4px", alignItems: "center" } },
            [el("span", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--text3)" }, text: "MODS" })].concat(wpChips)));
        }

        // same card treatment the Abilities list uses, with the left rail keyed to
        // what kind of weapon it is so the list reads at a glance
        var railColor = it.signature ? "var(--flow)"
                      : isRanged ? "var(--gold)"
                      : h.thrownItem ? "var(--ember)"
                      : "var(--accent)";
        var kicking = _recoil === wKey;
        if (kicking) _recoil = null;
        var wCardEl = el("div.feature" + (kicking ? ".recoil" : ""), { style: { borderLeftColor: railColor } }, rowKids);
        if (stowBlocked) {
          // "RACKED · TAKE OUT" stands where the action was: every HIT / THROW key on the card
          var takeOut = function () {
            return el("button.btn.sm.take-out", { type: "button", title: "Stowed in your " + wStow.gearName + ". Take it out (" + wStow.action + ") before you attack; its Load doesn't change.",
              style: { color: "var(--warn)", borderColor: "var(--warn)", padding: "1px 7px", fontSize: "9.5px" },
              onclick: function () { store.update(function (c) { eng.setInHand(c, wKey, true); }); toast(it.name + " taken out of the " + wStow.gearName + " (" + wStow.action + ")."); } },
              "RACKED · TAKE OUT (" + wStow.action.toUpperCase() + ")");
          };
          Array.prototype.slice.call(wCardEl.querySelectorAll(".statwrap")).forEach(function (sw) {
            var lbl = sw.querySelector(".lbl"), key = sw.querySelector(".statkey");
            if (lbl && key && /^(HIT|THROW)$/.test((lbl.textContent || "").trim())) key.parentNode.replaceChild(takeOut(), key);
          });
          wCardEl.classList.add("stowed");
          wCardEl.dataset.stowed = wStow.gearName;
          if (!wCardEl.querySelector(".take-out")) rowKids.length && wCardEl.appendChild(el("div.row", { style: { marginTop: "6px" } }, [takeOut()]));
        } else if (wEntry && eng.rackState(ch).byItem[wKey] && !wStow) {
          // out of ordinary Carry Gear: still Racked for Load, in hand for use
          var pb = eng.rackState(ch).byItem[wKey];
          if (!(eng.catalogItem(pb.name) || {}).freeDraw) wCardEl.appendChild(el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginTop: "6px" } }, [
            el("span.help", { style: { margin: 0, fontSize: "10.5px" }, text: "In hand, out of your " + pb.name + "." }),
            el("button.btn.sm.put-back", { type: "button", style: { fontSize: "9.5px" }, onclick: function () { store.update(function (c) { eng.setInHand(c, wKey, false); }); } }, "PUT BACK")]));
        }
        kids.push(wCardEl);
      });
      /* Unarmed strike. Once anything replaces, steps, rides on or LENGTHENS the
         strike it is a real attack you carry and the row is always listed; with
         nothing on it at all it is the bare fallback, so it only shows with no weapon
         in hand.

         `reach` is the term this gate was missing (L5). Canopy Reach adds a space of
         reach and nothing else, so a Verdine Arboreal holding a Longsword had the one
         benefit their lineage feature grants rendered nowhere: the STRIKE picker's own
         guard counts reach, but the picker lives inside this block and never ran. The
         row it now draws is a flat-1 punch beside a real weapon, which looks thin, but
         it carries the `+1 reach` chip and that chip is the only place the feature
         surfaces on this tab.

         The fallback term is `realWeaponNames`, not `equippedNames`: holding only a
         pair of Knuckles is not holding a weapon. That term is belt and braces here,
         since an augment also pushes an increase and the gate is already true. */
      var _UA = unarmedAttackFor(ch, d, fx, realWeaponNames.length > 0);
      if (_UA) {
        // the damage readout shows its types as icons; the formula and the strike's note stay words
        var luNote = [document.createTextNode("d20 + " + _UA.attrLabel + " + Simple Weapons Proficiency Bonus \u00b7 "),
          EN.ui.damageText(el("span.dmg-readout"), _UA.dmgText),
          document.createTextNode((_UA.note ? " \u00b7 " + _UA.note : "") + (_UA.untrained ? " \u00b7 Untrained (Simple Weapons): Snag" : ""))];
        kids.push(attackRow(_UA.name, eng.fmtMod(_UA.hit), luNote, "var(--ember)", _UA.snag,
          function () { openRollTray(_UA.ctx()); }, unarmedPicker(_UA.strike, _UA.base)));
      }
      /* The empty state, and it needs two branches now that it can actually appear
         for someone holding something. Telling a player who just pressed EQUIP on
         their Knuckles to go press EQUIP is worse than the wrong count it replaced:
         the Inventory toast literally said "Knuckles equipped; it's live in the
         Attacks list". So when the only things in hand are augments, say what they
         are and point at the row they improved. */
      if (!realWeaponNames.length) {
        kids.push(el("p.help", { style: { margin: "4px 0 6px" }, text: augmentNames.length
          ? augmentNames.join(" and ") + (augmentNames.length > 1 ? " augment" : " augments")
            + " your unarmed strike rather than being a weapon in their own right, so there is no separate row: the strike above already counts them. Hit ⚔ EQUIP on an actual weapon in Stash → Gear to list one here."
          : "No weapons equipped; hit ⚔ EQUIP on a weapon in Stash → Gear to list it here." }));
      }
      specialAttacksFor(ch, d).forEach(function (a) {
        kids.push(attackRow(a.name, eng.fmtMod(a.hit), a.note, a.color, null,
          function () { openRollTray(simpleAttackCtx(a.name, a.subtype, a.mods, {})); }));
      });
      if (ch.class === "scoundrel") {
        var csdie = d.caliber + "d6";
        kids.push(el("div", { style: { padding: "8px 4px", borderBottom: "1px solid rgba(35,48,68,.5)" } }, [
          el("div.row", { style: { gap: "8px", alignItems: "center", flexWrap: "wrap" } }, [
            el("span", { style: { fontWeight: 600, fontSize: "14px" }, text: "Cheap Shot" }),
            el("span.chip", { style: { fontSize: "9px", color: "var(--flow)", borderColor: "var(--flow)" }, text: "SCOUNDREL" }),
            el("span", { style: { fontSize: "10px", color: "var(--text3)", flex: "1 1 auto" }, text: "Bonus Damage · Once per Turn" })
          ]),
          el("div.row.wrap", { style: { gap: "14px", alignItems: "center", marginTop: "6px" } }, [
            el("div", { title: "Extra damage on qualifying attack; scales with Caliber", style: { textAlign: "center", flex: "0 0 auto", minWidth: "44px" } }, [
              el("div", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--text2)" }, text: "BONUS DMG" }),
              el("span.mono", { style: { fontSize: "15px", color: "var(--accent)" }, text: csdie })
            ]),
            el("span.help", { style: { margin: 0, flex: 2 }, text: "Requires one of: Edge on the attack roll; another conscious enemy of the target is within 1 space of it, and you don't have Snag on the roll; or at least 1 Moxie spent this round. Sidearm, Simple, or Light Melee only." })
          ])
        ]));
      }
      return kids;
    }

    /* ---- LOADOUT tab: a filtered view of Inventory (what's on you for the scene) ---- */
    function loadoutKids() {
      var kids = [];
      // Load console: the Loadout tier is DECLARED (the chips below set it) and picks the Load Budget
      var enc = d.encumbrance || {};
      var EE = R.encumbrance || {};
      var bands = enc.bands || {};
      var stateDef = (EE.states || {})[enc.state] || {};
      var stateColor = enc.state === "overloaded" ? "var(--danger)" : enc.state === "encumbered" ? "var(--warn)" : "var(--success)";
      var tierDef = (EE.loadouts || []).find(function (t) { return t.key === enc.tier; });
      var tierColor = enc.tier === "light" ? "var(--success)" : enc.tier === "standard" ? "var(--accent)" : enc.tier === "heavy" ? "var(--warn)" : "var(--danger)";
      // the two state definitions are the book's own wording (Encumbrance States); Overloaded is a Haul, not a band
      var whenLine = function (k) { var sd = (EE.states || {})[k]; return sd && sd.when ? "\n" + sd.name + ": " + sd.when : ""; };
      // the formula is read from the rule data (EN.rules.encumbrance), the copy the Codex shows;
      // its first sentence is the formula itself. The literal is only a fallback.
      var thFormula = EE.formula || String(EE.threshold || "").split(/\.\s/)[0] || "Encumbrance Threshold = 6 + Body Modifier, adjusted by Size, minimum 3";
      var thTip = thFormula + " = " + enc.base
        + ((enc.steps || []).map(function (s) { return "\n+" + s.value + "  " + s.label; }).join(""))
        + "\nThreshold " + enc.threshold + " → Light ≤ " + bands.light + " · Standard ≤ " + bands.standard + " · Heavy ≤ " + bands.heavy
        + whenLine("unencumbered") + whenLine("encumbered")
        + "\n\nLoad guide:\n" + ((EE.loadTable || []).map(function (r) { return r.load + "  " + r.items; }).join("\n"))
        + "\n\n" + (EE.notes || "");
      var loadOpen = !!_open["load-console"];
      /* Optional rule (Settings): with Encumbrance off there is no Load, Loadout or Budget to show.
         A Haul still applies, so its picker and any state it sets stay. */
      if (!enc.enabled) kids.push(el("div.load-off", { style: { padding: "9px 11px", border: "1px solid " + (enc.state === "unencumbered" ? "var(--border)" : stateColor), borderRadius: "4px", background: "rgba(0,0,0,.15)", margin: "2px 0 10px" } }, [
        el("div.row.wrap", { style: { gap: "10px", alignItems: "center" } }, [
          el("span.mono", { style: { fontSize: "11px", color: "var(--text3)", letterSpacing: ".08em" }, text: "ENCUMBRANCE OFF" }),
          el("span.help", { style: { margin: 0, fontSize: "10.5px" }, text: "An optional rule, switched off at this table. Gear carries no Load." }),
          el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em", marginLeft: "auto" }, text: "HAUL" }),
          el("select", { style: { fontSize: "11px", width: "auto" }, title: "A Haul (body, crate, machine) still sets your state with Encumbrance off.",
            onchange: function () { var v = this.value; store.update(function (c) { c.haul = v; }); } },
            (EE.hauls || []).map(function (h) { return el("option", { value: h.key, selected: enc.haul === h.key, text: h.name, title: h.hint }); })),
          enc.state !== "unencumbered" ? el("span.chip", { title: stateDef.effect || "", style: { fontSize: "9px", color: stateColor, borderColor: stateColor } }, (stateDef.name || enc.state || "").toUpperCase()) : null,
          enc.noDash ? el("span.chip", { style: { fontSize: "9px", color: "var(--danger)", borderColor: "var(--danger)" } }, "NO DASH") : null
        ])
      ]));
      else kids.push(el("div", { style: { padding: "9px 11px", border: "1px solid " + (enc.state === "unencumbered" ? "var(--border)" : stateColor), borderRadius: "4px", background: "rgba(0,0,0,.15)", margin: "2px 0 10px" } }, [
        el("div.row.wrap", { style: { gap: "10px", alignItems: "center", cursor: "pointer" },
          title: loadOpen ? "Tap to collapse" : "Tap for the band scale and hauls",
          onclick: function () { _open["load-console"] = !loadOpen; EN.app.render(); } }, [
          el("span.mono", { title: thTip, style: { fontSize: "18px", color: "var(--text)" },
            html: "LOAD " + enc.current + " <span style='font-size:12px;color:var(--text3)'>/ " + enc.budget + "</span>" }),
          /* Packed It keeps its own total: "Note dropped items beside it, because Packed It still counts
             them." LOAD is what you carry now (drops subtract, Encumbrance reads it); PACKED IT is
             everything revealed this run against the same Load Budget (drops do not subtract). */
          (enc.dropped > 0) ? el("span.mono", { dataset: { packedIt: "1" }, title: "Packed It still counts what you dropped: " + enc.revealed + " revealed against a Load Budget of " + enc.budget,
            style: { fontSize: "12px", padding: "1px 6px", border: "1px solid " + (enc.revealed > enc.budget ? "var(--warn)" : "var(--border2)"), borderRadius: "3px", color: enc.revealed > enc.budget ? "var(--warn)" : "var(--text2)" },
            text: "PACKED IT " + enc.revealed + " / " + enc.budget }) : null,
          el("span.collapse-caret", { text: loadOpen ? "▾" : "▸" }),
          // the Threshold, bands and hauls live in a tooltip here, which a phone never shows; the "?" peeks them
          EN.ui.ruleChip("sk-load", { title: "Encumbrance & Load" }),
          el("span.chip", { title: tierDef ? tierDef.effect : "Past any plausible loadout; this belongs on a cart, dolly, vehicle, or exoframe.",
            style: { fontSize: "9px", color: tierColor, borderColor: tierColor } }, (tierDef ? tierDef.name : enc.tier).toUpperCase() + " LOADOUT"),
          el("span.chip", { title: stateDef.effect || "", style: { fontSize: "9px", color: stateColor, borderColor: stateColor } }, (stateDef.name || enc.state || "").toUpperCase()),
          enc.speedDelta ? el("span.mono", { style: { fontSize: "11px", color: stateColor }, text: "SPD " + enc.speedDelta }) : null,
          // Overloaded and any drag both bar Dash; the app has no Dash button to grey out, so it is said here
          enc.noDash ? el("span.chip", { title: enc.dragging ? "While dragging, pushing, or pulling you can't Dash." : "While Overloaded you can't use Dash.",
            style: { fontSize: "9px", color: "var(--danger)", borderColor: "var(--danger)" } }, "NO DASH") : null,
          enc.haul !== "none" ? el("span.chip", { title: "Active Haul; expand to change it", style: { fontSize: "9px", color: "var(--warn)", borderColor: "var(--warn)" } }, "HAULING") : null
        ]),
        // the Loadout you declared for the run; it sets the Load Budget
        loadOpen ? el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginTop: "7px" } },
          [el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em", minWidth: "58px" }, text: "LOADOUT" })].concat(
            (EE.loadouts || []).map(function (t) {
              var on = enc.tier === t.key;
              var cap = enc.threshold + t.delta;
              return el("span.chip", { title: t.effect + " (click to declare)",
                style: { fontSize: "9px", cursor: "pointer", color: on ? tierColor : "var(--text4)", borderColor: on ? tierColor : "var(--border)" },
                onclick: function () { store.update(function (c) { c.loadout = t.key; }); } },
                (on ? "● " : "") + t.name.toUpperCase() + " ≤ " + cap);
            }),
            [el("span.help", { style: { margin: 0, fontSize: "10px", color: "var(--text4)" }, text: "declared at the start of the job" })])) : null,
        loadOpen ? el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginTop: "6px" } }, [
          el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em", minWidth: "58px" }, text: "HAUL" }),
          el("select", { style: { fontSize: "11px", width: "auto" }, title: "A Haul (body, crate, machine) does not count as carried Load; it sets your state directly.",
            onchange: function () { var v = this.value; store.update(function (c) { c.haul = v; }); } },
            (EE.hauls || []).map(function (h) { return el("option", { value: h.key, selected: enc.haul === h.key, text: h.name, title: h.hint }); }))
        ]) : null,
        // the dropped items, noted beside the Load carried now; each row can be undone, and a new job clears the list
        loadOpen && enc.dropped > 0 ? el("div", { dataset: { droppedList: "1" }, style: { marginTop: "7px", display: "flex", flexDirection: "column", gap: "3px" } },
          [el("div.row.wrap", { style: { gap: "6px", alignItems: "center" } }, [
            el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em" }, text: "DROPPED (PACKED IT STILL COUNTS THEM)" }),
            el("button.btn.sm", { dataset: { clearDropped: "1" }, title: "A new job starts a new Packed It count: forget every dropped item", style: { fontSize: "9px" },
              onclick: function (ev) { if (ev && ev.stopPropagation) ev.stopPropagation(); store.update(function (c) { c.loadDropped = []; }); } }, "CLEAR (NEW JOB)")
          ])].concat((enc.droppedItems || []).map(function (di) {
            return el("div.row", { dataset: { droppedRow: di.name }, style: { gap: "8px", alignItems: "center", fontSize: "11.5px" } }, [
              el("span", { text: di.name }),
              el("span.mono", { style: { color: "var(--text3)" }, text: "⚖ " + di.load }),
              // PICK UP: the Inventory's own pick-up (it returns Carried; Packed It still counts it once)
              (function () {
                var row = (ch.loadDropped || [])[di.index];
                var can = !!row && typeof row === "object" && ((row.unit && typeof row.unit === "object" && typeof row.unit.name === "string") || (row.key && eng.findEntry(ch, row.key)));
                return can && EN.inventoryView && EN.inventoryView.pickUpDropped
                  ? el("button.btn.sm", { dataset: { pickUpDropped: String(di.index) }, title: "Pick it back up: it returns Carried, and Packed It still counts it once", style: { fontSize: "9px" },
                      onclick: function (ev) { if (ev && ev.stopPropagation) ev.stopPropagation(); EN.inventoryView.pickUpDropped(di.index); } }, "PICK UP")
                  : null;
              })(),
              el("button.btn.sm", { dataset: { undoDropped: String(di.index) }, title: "Undo this row: it stops counting toward Packed It", style: { fontSize: "9px", padding: "0 5px" },
                onclick: function (ev) { if (ev && ev.stopPropagation) ev.stopPropagation(); store.update(function (c) { if (Array.isArray(c.loadDropped)) c.loadDropped.splice(di.index, 1); }); } }, "✕")
            ]);
          }))) : null,
        loadOpen && enc.tier === "light" && enc.state === "unencumbered" ? el("p.help", { style: { margin: "7px 0 0", fontSize: "10.5px", color: "var(--success)" }, text: (tierDef && tierDef.effect) || "" }) : null,
        loadOpen && enc.state !== "unencumbered" ? el("p.help", { style: { margin: "7px 0 0", fontSize: "10.5px", color: stateColor }, text: stateDef.effect || "" }) : null,
        // dragging one body is Encumbered with a different Speed rule, so the state's "Speed -2" needs its rider
        loadOpen && enc.haul === "dragone" ? el("p.help", { style: { margin: "4px 0 0", fontSize: "10.5px", color: stateColor },
          text: ((EE.hauls || []).filter(function (h) { return h.key === "dragone"; })[0] || {}).hint || "" }) : null
      ]));
      var owned = (ch.equipment || []).filter(function (e) { return e.qty > 0; });
      var inScene = owned.filter(function (e) { return isEquippedAny(ch, entryKey(e)) || carryStatus(ch, entryKey(e)) !== "stashed"; });
      var racks = eng.rackState(ch);
      var slotConflicts = eng.slotConflicts ? eng.slotConflicts(ch) : {};
      var nCarried = 0, nWorn = 0, nEquipped = 0, nRacked = 0, nHeavy = 0, nConcealed = 0;
      inScene.forEach(function (e) {
        var it = invItem(e.name), cs = carryStatus(ch, entryKey(e));
        if (eng.isConcealed && eng.isConcealed(ch, e)) nConcealed++;   // r57: its own count; it layers on the others
        // equipped wins; an equipped item is never also tallied as carried/worn
        if (isEquippedAny(ch, entryKey(e))) nEquipped++;
        else if (cs === "carried") nCarried++;
        else if (cs === "worn") nWorn++;
        else if (cs === "racked") nRacked++;
        if (it && isHeavy(it)) nHeavy++;
      });
      // add-to-loadout pop-out lives at the TOP so the whole loadout can be
      // managed from here without scrolling past every section
      var stashOnly = owned.filter(function (e) { return !isEquippedAny(ch, entryKey(e)) && carryStatus(ch, entryKey(e)) === "stashed"; });
      kids.push(el("div.row.wrap", { style: { gap: "8px", alignItems: "center", margin: "2px 0 8px" } }, [
        el("div.pop-anchor", { style: { position: "relative" } }, [
          el("button.btn.sm" + (stashOnly.length ? ".primary" : ""), { disabled: !stashOnly.length,
            title: stashOnly.length ? "Add stashed gear to your loadout" : "Everything you own is already in your loadout",
            onclick: function () { var was = _pops.addgear; closePops(); _pops.addgear = !was; EN.app.render(); } }, "＋ ADD TO LOADOUT"),
          _pops.addgear ? el("div", { style: { position: "absolute", left: 0, top: "calc(100% + 6px)", zIndex: 30, width: "280px", maxHeight: "300px", overflowY: "auto",
            background: "var(--bg1)", border: "1px solid var(--accent)", borderRadius: "6px", padding: "8px", boxShadow: "0 8px 24px rgba(0,0,0,.5)" } },
            [el("p.help", { style: { margin: "0 0 6px", fontSize: "10.5px" }, text: "Tap an item to add it as Carried; fine-tune its status on its row after." }),
             /* Packed It: "If it fits in your remaining Load Budget". The room counts everything revealed
                this run, dropped items included. An item that would not fit is marked, not blocked. */
             el("p.help", { dataset: { packedRoom: String(enc.packedRoom) }, style: { margin: "0 0 6px", fontSize: "10.5px", color: enc.packedRoom < 0 ? "var(--warn)" : "var(--text2)" },
               text: "Load Budget room (Packed It): " + enc.packedRoom + " of " + enc.budget + (enc.dropped > 0 ? ", counting " + enc.dropped + " dropped" : "") + "." })]
            .concat(stashOnly.map(function (e) {
              var addLoad = (eng.entryUnitLoad ? eng.entryUnitLoad(ch, e, { worn: false }) : 0) * (e.qty || 1);
              var over = addLoad > enc.packedRoom;
              return el("button.btn.sm", { dataset: over ? { overBudget: "1" } : null,
                title: over ? "Load " + addLoad + " is over your remaining Load Budget (" + enc.packedRoom + ")" : "Load " + addLoad,
                style: { display: "block", width: "100%", textAlign: "left", marginBottom: "3px", color: over ? "var(--warn)" : "" },
                onclick: function () { setCarry(entryKey(e), "carried"); } },
                e.name + (e.qty > 1 ? " ×" + e.qty : "") + " · Load " + addLoad + (over ? " · over your remaining Load Budget" : ""));
            }))) : null
        ]),
        el("p.help", { style: { margin: 0, flex: "1 1 auto" }, text: "What you brought to the scene. "
          + nEquipped + " equipped · " + nCarried + " carried" + (nWorn ? " · " + nWorn + " worn" : "") + (nRacked ? " · " + nRacked + " racked" : "") + (nConcealed ? " · " + nConcealed + " concealed" : "") + (nHeavy ? " · " + nHeavy + " heavy" : "") + "." })
      ]));
      // expendables used down to 0 (ch.spentGear): gray rows at 0 in the section they were carried in, with RESTOCK
      var spent = (Array.isArray(ch.spentGear) ? ch.spentGear : []).filter(function (x) { return x && x.name; }).map(function (x) { return { __spent: true, name: x.name, carry: x.carry }; });
      if (!inScene.length && !spent.length) {
        kids.push(el("p.help", { style: { margin: "0 0 6px", color: "var(--text3)" }, text: "Nothing in your loadout yet. Equip something in Gear, or use ＋ ADD TO LOADOUT above." }));
      } else {
        // a validly racked item renders NESTED under its Carry Gear, not in the flat lists
        function isNested(e) { return !!racks.byItem[entryKey(e)]; }
        var carried = inScene.filter(function (e) { return !isEquippedAny(ch, entryKey(e)) && carryStatus(ch, entryKey(e)) === "carried" && !isNested(e); });
        var worn = inScene.filter(function (e) { return !isEquippedAny(ch, entryKey(e)) && carryStatus(ch, entryKey(e)) === "worn" && !isNested(e); });
        var equipped = inScene.filter(function (e) { return isEquippedAny(ch, entryKey(e)) && !isNested(e); });
        // racked items whose Carry Gear is missing or over capacity: still on-person, no break
        var strays = inScene.filter(function (e) { return !isEquippedAny(ch, entryKey(e)) && carryStatus(ch, entryKey(e)) === "racked" && !isNested(e); });
        carried = carried.concat(spent.filter(function (x) { return x.carry !== "worn"; }));
        worn = worn.concat(spent.filter(function (x) { return x.carry === "worn"; }));
        function pushRow(e) {
          if (e.__spent) { kids.push(spentRow(e)); return; }
          kids.push(loadoutRow(e, false, slotConflicts));
          (racks.byGear[entryKey(e)] || []).forEach(function (child) { kids.push(loadoutRow(child, true, slotConflicts)); });
        }
        function section(label, items) {
          if (!items.length) return;
          var id = "loadout-sec:" + label;
          var open = _open[id] !== false;   // expanded by default; stays collapsed once tapped closed
          kids.push(el("div.section-title.clickable", {
            title: open ? "Collapse " + label : "Expand " + label,
            onclick: function () { _open[id] = !open; EN.app.render(); } }, [
            document.createTextNode(label),
            el("span.collapse-caret", { text: open ? "▾" : "▸" }),
            el("span.mono", { style: { fontSize: "10px", color: "var(--text3)" }, text: "(" + items.length + ")" }),
            el("span.line")
          ]));
          if (open) items.forEach(pushRow);
        }
        section("Carried", carried);
        section("Worn", worn);
        section("On-Person", equipped);
        section("Racked Adrift", strays);
        if (strays.length) kids.push(el("p.help", { style: { margin: "2px 0 6px", color: "var(--warn)", fontSize: "10.5px" }, text: "These are marked Racked but their Carry Gear is not on-person, does not fit them, or is over capacity; they carry full Load until re-racked." }));
        var conflictSlots = Object.keys(slotConflicts);
        if (conflictSlots.length) {
          kids.push(el("p.help", { style: { margin: "2px 0 6px", color: "var(--warn)", fontSize: "10.5px" },
            text: "Body Slot conflict: " + conflictSlots.map(function (s) { return s + " " + slotConflicts[s].active.length + "/" + slotConflicts[s].capacity; }).join(", ")
              + ". Click ⚠ SLOT CONFLICT on an item below to bench it and free the slot." }));
        }
      }
      return kids;
    }
    function usedCard(name) {
      var res = EN.consume && EN.consume.last(name);
      if (!res) return null;
      return el("div.lo-used", { dataset: { loUsed: name } }, [
        el("div.lo-used-h", null, [el("span", { text: res.who === "other" ? "USED ON SOMEONE ELSE" : "USED" }), el("span", { style: { flex: "1 1 auto" } }),
          el("button.btn.sm.ghost", { type: "button", title: "Close", dataset: { loUsedClose: "1" }, onclick: function (ev) { ev.stopPropagation(); EN.consume.dismiss(); EN.app.render(); } }, "\u2715")]),
        el("div.lo-used-b", null, res.lines.map(function (t) { return EN.ui.ruleText(el("p", null), t, { conditions: true, used: {} }); })),
        res.actions && res.actions.length ? el("div.row.wrap", { style: { gap: "6px", marginTop: "6px" } }, res.actions.map(function (a) {
          return el("button.btn.sm", { type: "button", title: a.title || "", dataset: { loUsedAct: a.label }, onclick: function (ev) { ev.stopPropagation(); a.run(); } }, a.label);
        })) : null
      ]);
    }
    // USE opens the piece's tray (js/consume.js): the player rolls, and ON ME or ON SOMEONE ELSE is chosen there
    function useBtn(key, e, it) {
      var IC = EN.inventoryView && EN.inventoryView.core;
      if (!IC || !IC.isExpendable || !IC.isExpendable(it)) return null;
      var sp = EN.consume && EN.consume.spec(e.name);
      return el("button.btn.sm.primary.lo-use", { type: "button", dataset: { loUse: key },
        title: (sp && sp.act ? sp.act + ". " : "") + "Use one" + (e.qty > 1 ? " (" + e.qty + " on hand)" : ": it's the last one"),
        onclick: function (ev) { if (ev && ev.stopPropagation) ev.stopPropagation(); if (EN.consume) EN.consume.open(key); else IC.useOne(key); } }, "USE");
    }
    // a piece used down to 0: gray, x0, RESTOCK opens the Gray Market on it; CLEAR takes the row away
    /* a piece used down to 0: its row gray at x0, RESTOCK opens the Gray Market on it, CLEAR takes the row away. What the last use
       did sits under it, in full colour (the gray is the row's, not the result's). */
    function spentRow(x) {
      var IC = EN.inventoryView.core;
      var row = el("div.feature.lo-row.lo-spent", { dataset: { loSpent: x.name } }, [
        el("div.row", { style: { gap: "8px", alignItems: "center", flexWrap: "wrap" } }, [
          el("span.lo-name", { style: { fontWeight: 600, fontSize: "13px" }, text: x.name }),
          el("span.mono.lo-zero", { text: "\u00d70" }),
          el("span", { style: { flex: "1 1 auto" } }),
          el("button.btn.sm.primary", { type: "button", dataset: { loRestock: x.name }, title: "Buy more: the Gray Market, on the shelf that sells it", onclick: function () { IC.openMarketOn(x.name); } }, "RESTOCK"),
          el("button.btn.sm.ghost", { type: "button", dataset: { loClear: x.name }, title: "Take this row off the Loadout", onclick: function () { if (EN.consume.last(x.name)) EN.consume.dismiss(); IC.clearSpent(x.name); } }, "CLEAR")
        ])
      ]);
      var card = usedCard(x.name);
      return card ? el("div.lo-spent-wrap", null, [row, card]) : row;
    }
    function loadoutRow(e, nested, slotConflicts) {
      var it = invItem(e.name), key = entryKey(e);
      var equipped = isEquippedAny(ch, key), eqLabel = equipLabel(ch, key);
      var cs = carryStatus(ch, key);
      var racks = eng.rackState(ch);
      var rackedGear = racks.byItem[key] || null;
      var isGear = eng.isCarryGear(it);
      // slot-bearing gear that isn't armor/shield/focus (those equip through
      // their own dedicated field) gets a Wear toggle; only "worn" competes
      // for its Body Slot, so a spare merely Carried never does.
      var mySlots = it && eng.itemSlots ? eng.itemSlots(it) : [];
      // r55: a slotless item tagged wearable (the Whisperlink, the Hazmat Suit) is worn too, with no Body Slot
      var wearable = eng.isWearable ? eng.isWearable(it) : (mySlots.length > 0 && it && it.kind !== "armor" && it.kind !== "shield" && it.kind !== "focus");
      var chips = [];
      if (eqLabel) chips.push(el("span.chip", { style: { fontSize: "9px", color: "var(--accent)", borderColor: "var(--accent)" }, text: eqLabel.toUpperCase() }));
      // r57: hidden on your person; the hover says how well
      var concealedNow = !!(eng.isConcealed && eng.isConcealed(ch, e)), cInfo = concealedNow ? eng.concealInfo(ch, e) : null;
      if (concealedNow) chips.push(el("span.chip.concealed-chip", { title: cInfo.note, style: { fontSize: "9px", color: "var(--gold)", borderColor: "var(--gold)" },
        text: cInfo.deepPockets ? "◌ CONCEALED · PAT-DOWN PROOF" : "◌ CONCEALED" }));
      var concealCtl = (eng.canConceal && eng.canConceal(ch, e)) ? el("button.btn.sm.conceal-btn" + (concealedNow ? ".primary" : ""), {
        title: concealedNow ? "Concealed. " + cInfo.note + " Click to stop hiding it." : "Hide it on your person. It keeps its Load and its place. " + eng.concealInfo(ch, e).note,
        style: { fontSize: "10px" }, onclick: function () { toggleConceal(key); } }, concealedNow ? "✓ CONCEALED" : "CONCEAL") : null;
      /* r55: the engine decides what is worn (isWornEntry: a carried-worn Worn-trait item and an equipped
         Worn weapon included, which this row used to miss), and the Load chip shows the break only when
         the worn number is really lower than the unworn one, so armor (no break) never claims one. */
      var wornNow = eng.isWornEntry ? eng.isWornEntry(ch, e) : (ch.equippedArmor === key || (ch.rig && ch.rig.key === key));
      var baseLd = eng.entryUnitLoad ? eng.entryUnitLoad(ch, e, { worn: wornNow }) : 0;
      var wornArmor = wornNow && eng.entryUnitLoad && baseLd < eng.entryUnitLoad(ch, e, { worn: false });
      // one rack slot holds one item: a racked entry's TOTAL drops by 1, min 0
      var ldTotal = Math.max(0, baseLd * e.qty - (rackedGear ? 1 : 0));
      if (isGear) {
        var gearIt = invItem(e.name);
        var held = (racks.byGear[key] || []).length;
        var gearWorn = cs === "worn";
        chips.push(el("span.chip", { title: (gearWorn ? "" : "Wear it to use its racks. ") + ((gearIt && gearIt.effect) || "Carry Gear"), style: { fontSize: "9px", color: "var(--flow)", borderColor: "var(--flow)" }, text: "⧉ RACKS " + held + "/" + eng.rackLimit(gearIt) + (gearWorn ? "" : " (not worn)") }));
        // Carry Gear is Load 0, and a 0 shows no Load chip (r51)
      } else if ((ldTotal > 0 || rackedGear) && d.encumbrance && d.encumbrance.enabled) {
        chips.push(el("span.chip", { title: "Load " + ldTotal + (rackedGear ? " (reduced by 1 while Racked in the " + rackedGear.name + ")" : "") + (wornArmor ? " (reduced by 1 while Worn, min 0)" : "") + (e.qty > 1 && !rackedGear ? " (" + baseLd + " each)" : "") + "; spends your Load Budget while on-person",
          style: { fontSize: "9px", color: (rackedGear || wornArmor) ? "var(--success)" : "var(--text2)", borderColor: (rackedGear || wornArmor) ? "var(--success)" : "var(--border2)" },
          text: "⚖ " + ldTotal + (rackedGear ? " ⧉" : "") }));
      }
      if (it) {
        if (isHeavy(it)) chips.push(el("span.chip", { title: "Heavy Item; bulky, slot-limited, or cumbersome", style: { fontSize: "9px", color: "var(--ember)", borderColor: "var(--ember)" }, text: "HEAVY" }));
        if (isRestricted(it)) chips.push(el("span.chip", { title: "Legality: " + it.legality, style: { fontSize: "9px", color: it.legality === "Contraband" ? "var(--danger)" : "var(--ember)", borderColor: it.legality === "Contraband" ? "var(--danger)" : "var(--ember)" }, text: it.legality.toUpperCase() }));
        if (isLimitedUse(it)) chips.push(el("span.chip", { title: "Counted / limited-use; track every unit", style: { fontSize: "9px", color: "var(--gold)", borderColor: "var(--gold)" }, text: "LIMITED" }));
        if (mySlots.length) {
          var slotLabel = Array.isArray(it.slot) ? it.slot.join(" + ") : it.slot;
          chips.push(el("span.chip", { title: "Body slot: " + slotLabel, style: { fontSize: "9px", color: "var(--flow)", borderColor: "var(--flow)" }, text: "◧ " + slotLabel }));
          // only a genuinely-worn item ever enters the active/inert tally, so
          // the bench toggle only ever matters (and only ever shows) here.
          if (cs === "worn") {
            var isInert = !!(ch.slotInert && ch.slotInert[key]);
            var conflicted = !isInert && mySlots.some(function (s) { return slotConflicts && slotConflicts[s]; });
            if (isInert) {
              chips.push(el("span.chip", { title: "Benched: not counted toward, or benefiting from, its Body Slot. Click to reactivate.",
                style: { fontSize: "9px", color: "var(--text3)", borderColor: "var(--border2)", cursor: "pointer" },
                onclick: function () { toggleSlotInert(key); } }, "INERT"));
            } else if (conflicted) {
              chips.push(el("span.chip", { title: "This Body Slot is over capacity. Click to bench this item and free it up for another.",
                style: { fontSize: "9px", color: "var(--warn)", borderColor: "var(--warn)", cursor: "pointer" },
                onclick: function () { toggleSlotInert(key); } }, "⚠ SLOT CONFLICT"));
            }
          }
        }
      }
      var wearBtn = wearable ? el("button.btn.sm", { title: mySlots.length
          ? (cs === "worn" ? "Take it off; it stays Carried and keeps costing Load, but frees its Body Slot" : "Wear it; it competes for its Body Slot")
          : (cs === "worn" ? "Take it off; it stays Carried, and its benefits stop until you wear it again" : "Wear it; it takes no Body Slot, and its benefits apply only while worn"),
        style: { fontSize: "10px" }, onclick: function () { toggleWorn(key); } }, cs === "worn" ? "✓ WORN" : "WEAR") : null;
      // status control: equipped gear keeps its static tag (managed in Inventory)
      // plus a rack selector; everything else folds Racked targets into the
      // carry select ("racked|<gearKey>" values)
      var targets = it && !isGear ? eng.rackTargets(ch, e) : [];
      var statusCtrl;
      if (equipped) {
        // racking keeps carry status and the rack target in lockstep so an
        // unequipped item stays visibly racked (or visibly not) afterward;
        // a stale assignment renders as "adrift" so it can always be cleared
        var staleKey = !rackedGear ? (ch.racked || {})[key] : null;
        statusCtrl = el("div.row", { style: { gap: "6px", alignItems: "center" } }, [
          el("span.mono", { title: "Equipped items are managed in Gear", style: { fontSize: "10px", color: "var(--text3)", letterSpacing: ".06em" }, text: "ON-PERSON" }),
          (targets.length || rackedGear || staleKey) ? el("select", { title: "Rack this in worn Carry Gear (Load reduced by 1, and a Holster, Scabbard, Back Scabbard or Weapon Sling draws it free on your first attack each encounter)",
            style: { fontSize: "11px", width: "auto" },
            onchange: function () { var v = this.value; store.update(function (c) {
              c.racked = c.racked || {}; c.carry = c.carry || {};
              if (c.inHand) delete c.inHand[key];
              if (v) { c.racked[key] = v; c.carry[key] = "racked"; }
              else { delete c.racked[key]; if (c.carry[key] === "racked") c.carry[key] = "carried"; }
            }); } },
            [el("option", { value: "", selected: !rackedGear && !staleKey, text: "not racked" })].concat(targets.map(function (g) {
              var gk = entryKey(g);
              return el("option", { value: gk, selected: !!(rackedGear && entryKey(rackedGear) === gk) || staleKey === gk, text: "⧉ " + g.name });
            })).concat(staleKey && !targets.some(function (g) { return entryKey(g) === staleKey; })
              ? [el("option", { value: staleKey, selected: true, text: "⧉ racked (adrift)" })] : [])) : null,
          concealCtl
        ]);
      } else if (cs === "worn") {
        // worn is exclusive with Carried/Racked (one carry status per item), so
        // taking it off (falling back to Carried) is the only control needed here
        statusCtrl = el("div.row", { style: { gap: "6px", alignItems: "center" } }, [wearBtn, concealCtl]);
      } else {
        var opts = [["stashed", "Stashed"], ["carried", "Carried"]].map(function (o) {
          return el("option", { value: o[0], selected: cs === o[0] && !(cs === "racked"), text: o[1] });
        }).concat(targets.map(function (g) {
          var gk = entryKey(g);
          var on = cs === "racked" && (ch.racked || {})[key] === gk;
          return el("option", { value: "racked|" + gk, selected: on, text: "⧉ Racked: " + g.name });
        }));
        // keep a stale racked target selectable so the row shows the truth
        if (cs === "racked" && !rackedGear) opts.push(el("option", { value: "racked|" + ((ch.racked || {})[key] || ""), selected: true, text: "⧉ Racked (adrift)" }));
        var dropdown = el("select", { title: "Carry status; Racked stows it in worn Carry Gear for 1 less Load", style: { fontSize: "11px", width: "auto" },
          onchange: function () { setCarry(key, this.value); } }, opts);
        statusCtrl = el("div.row", { style: { gap: "6px", alignItems: "center" } }, [wearBtn, dropdown, concealCtl]);
      }
      /* Tap the card to read what the item is (the author, 31 Oct 2026): its description, effect,
         type and traits, folded under the row. The row's own controls (status picker, WEAR, the
         slot chips) keep their taps; only a tap on the name or empty space toggles. */
      var descId = "lo-desc:" + key, descOpen = !!_open[descId];
      var descKids = [];
      if (descOpen) {
        var lo = { conditions: true, used: {} };
        // the gear catalog first, then the engine's whole catalog (Parts, armor Mods, vehicles register there)
        var di = it || (eng.catalogItem ? eng.catalogItem(e.name) : null);
        var line = function (label, color, text) {
          if (!text) return;
          descKids.push(EN.ui.ruleText(el("p.help", { style: { margin: "4px 0 0", color: color } }), (label ? label + ": " : "") + text, lo));
        };
        if (di && di.desc) descKids.push(EN.ui.ruleText(el("p.lo-desc", { style: { margin: "6px 0 0", fontSize: "12px" } }), di.desc, lo));
        if (di) {
          line(/^Effect/.test(di.effect || "") ? "" : "Effect", "var(--accent)", di.effect);
          line("Grants", "var(--accent)", di.grants);
          line("Feeds", "var(--gold)", di.feeds);
          line("Fits", "var(--warn)", di.fits && !/^Any\b/i.test(String(di.fits)) ? di.fits : null);
          line("Activation", "var(--accent)", di.activation);
          line("Limitation", "var(--warn)", di.limitation);
          line("Drawback", "var(--danger)", di.drawback);
          line("Synergy", "var(--flow)", di.synergy);
          line("Powered Benefits", "var(--gold)", di.poweredBenefits);
          if (di.damage && di.damage !== "0") line("Damage", "var(--text2)", di.damage + (di.range ? " · Range " + di.range : ""));
          line("Type", "var(--text2)", di.type);
          if (Array.isArray(di.traits) && di.traits.length) line("Traits", "var(--gold)", di.traits.join(", "));
        }
        if (!descKids.length) descKids.push(el("p.help", { style: { margin: "6px 0 0", color: "var(--text3)" }, text: "No description on file for this item." }));
      }
      return el("div.feature.lo-row", { dataset: { loKey: key }, title: descOpen ? "Tap to fold the description" : "Tap to read what this is",
        style: { cursor: "pointer", borderLeftColor: equipped ? "var(--accent)" : cs === "worn" ? "var(--gold)" : rackedGear ? "var(--flow)" : "var(--border2)", marginLeft: nested ? "26px" : "0" },
        onclick: function (ev) {
          var t = ev && ev.target;
          if (t && t.closest && t.closest("button, select, option, input, a, .chip")) return;
          _open[descId] = !descOpen; EN.app.render();
        } }, [
        el("div.row", { style: { gap: "8px", alignItems: "center", flexWrap: "wrap" } }, [
          nested ? el("span.mono", { title: "Racked inside the item above", style: { fontSize: "11px", color: "var(--flow)" }, text: "⧉" }) : null,
          el("span.lo-name", { style: { fontWeight: 600, fontSize: "13px" } }, EN.ui.nameCaret(e.name, descOpen)),
          e.qty > 1 ? el("span.mono", { style: { fontSize: "11px", color: "var(--text3)" }, text: "×" + e.qty }) : null,
          el("span", { style: { flex: "1 1 auto" } }),
          // an expendable is spent by using it, and does what it says (19 Nov 2026, js/consume.js)
          useBtn(key, e, it),
          statusCtrl
        ]),
        chips.length ? el("div.row.wrap", { style: { gap: "5px", marginTop: "6px" } }, chips) : null
      ].concat(descKids).concat([usedCard(e.name)]));
    }

    /* ---- NOTES tab: freeform, shared with the #PRINT Identity notes ---- */
    function notesKids() {
      return [
        el("p.help", { style: { margin: "2px 0 8px" }, text: "Freeform space tied to this Freelancer. Shared with the Notes field on the #PRINT Identity step." }),
        el("textarea", {
          value: (ch.identity && ch.identity.notes) || "",
          placeholder: "Origin details, Facets, Core Sparks, Tethers, Fault Lines, contacts, debts, critical injuries, reputation, faction standing, mission leads, custom rulings, unresolved complications…",
          oninput: function () { var v = this.value; store.update(function (c) { c.identity = c.identity || {}; c.identity.notes = v; }, { silent: true }); },
          style: { width: "100%", minHeight: "320px", fontSize: "13px", lineHeight: "1.6", resize: "vertical" }
        })
      ];
    }

    /* ---- the five-tab nav + active tab body ---- */
    function loadoutCount() {
      return (ch.equipment || []).filter(function (e) { return e.qty > 0 && (isEquippedAny(ch, entryKey(e)) || carryStatus(ch, entryKey(e)) !== "stashed"); }).length;
    }
    /* All, Weapons, Abilities, Features, then Loadout and Notes (19 Nov 2026, the author's order). All is the three play pages in
       one scroll, in that order, each under its own heading. */
    var TAB_DEFS = [
      { key: "all", label: "All", count: null },
      // the badge counts WEAPONS, so it counts the rows this tab will actually draw
      // for one. It used to count everything equipped, which read WEAPONS (2) over an
      // empty list for a character holding Knuckles and Shock Gloves.
      { key: "weapons", label: "Weapons", count: realWeaponRows.length },
      { key: "abilities", label: "Abilities", count: activeFeats.length },
      { key: "features", label: "Features", count: passiveFeats.length + (ch.customFeatures || []).length },
      { key: "loadout", label: "Loadout", count: loadoutCount() },
      { key: "notes", label: "Notes", count: null }
    ];
    var navRow = el("div.row.wrap.view-nav", { style: { gap: "6px", marginBottom: "10px" } }, TAB_DEFS.map(function (t) {
      return el("button.btn.sm" + (_panelTab === t.key ? ".primary" : ""), { dataset: { actTab: t.key }, onclick: function () { _panelTab = t.key; EN.app.render(); } },
        t.label + (t.count != null ? " (" + t.count + ")" : ""));
    }));
    function allKids() {
      var out = [];
      [["weapons", weaponsKids], ["abilities", abilitiesKids], ["features", featuresKids]].forEach(function (g) {
        var def = TAB_DEFS.filter(function (t) { return t.key === g[0]; })[0];
        out.push(el("div.act-all-h", { dataset: { actAll: g[0] } }, [el("span", { text: def.label + (def.count != null ? " (" + def.count + ")" : "") }), el("span.line")]));
        out.push(el("div.act-all-g", { dataset: { actGroup: g[0] } }, g[1]()));
      });
      return out;
    }
    var bodyKids = _panelTab === "all" ? allKids()
      : _panelTab === "features" ? featuresKids()
      : _panelTab === "weapons" ? weaponsKids()
      : _panelTab === "loadout" ? loadoutKids()
      : _panelTab === "notes" ? notesKids()
      : abilitiesKids();
    // pin the nav row; everything below scrolls together as one well that fills the panel
    sectionEls.actions = EN.ui.panel("Actions", _panelTab.toUpperCase(),
      [navRow, el("div.actions-frame", null, [el("div.actions-scroll", null, bodyKids)])],
      { corners: true });
    sectionEls.actions.classList.add("fill-col");
    sectionEls.actions.setAttribute("data-panel", "actions");   // showAttacks scrolls to it
    sectionEls.actions.dataset.tour = "sheet-actions";            // the guided tour points here (js/tour.js)
    if (sectionEls.actions.bodyEl) sectionEls.actions.bodyEl.classList.add("fill-body");

    /* ---- DEFEND, its own always-visible section (kept out of the tabs per the play spec).
       Active Defenses are Impulse maneuvers; each row shows the live value for THIS
       character and only lists defenses the character can actually use right now. ---- */
    function defendPanel() {
      var kids = [];
      var _DM = defenseModelFor(ch, d, dg, realWeaponRows);
      var markShieldWear = _DM.markShieldWear;
      var markArmorDR = _DM.markArmorDR;
      var defSpec = _DM.defSpec;
      var DEF_LIVE = _DM.DEF_LIVE;
      DEF_LIVE.Block.extra = (dg.shield || (dg.armor && dg.armorBaseDR)) ? el("div", null, [
                     dg.shield ? el("div.row.wrap", { style: { gap: "6px", marginTop: "6px", alignItems: "center" } }, [
                       // the Wear Threshold and what 0 boxes means are Shield Durability, under Active Defenses
                       el("span.mono", { style: { fontSize: "10px", color: "var(--text3)", letterSpacing: ".1em" } }, [cxLink("ref-def/shield-durability", "DURABILITY")]),
                       el("span.mono", { style: { fontSize: "12px", color: dg.shieldAlive ? "var(--text2)" : "var(--danger)" },
                         text: "□".repeat(dg.shieldBoxesLeft) + "■".repeat(dg.shieldSpent) }),
                       el("button.btn.sm", { disabled: !dg.shieldAlive, title: "Mark 1 Durability box (a Blocked hit at or above the Wear Threshold, or a Blocked critical)",
                         style: { color: "var(--danger)", borderColor: "var(--danger)" }, onclick: function () { markShieldWear(1); } }, "− WEAR"),
                       dg.shieldSpent > 0 ? el("button.btn.sm", { title: "Restore 1 box (Repair Project)", onclick: function () { markShieldWear(-1); } }, "+ REPAIR") : null
                     ]) : null,
                     // Armor Integrity, the same track one mechanic over: a suit loses DR
                     // and is repaired back toward its printed value, never past it.
                     (dg.armor && dg.armorBaseDR) ? el("div.row.wrap", { style: { gap: "6px", marginTop: "6px", alignItems: "center" } }, [
                       el("span.mono", { style: { fontSize: "10px", color: "var(--text3)", letterSpacing: ".1em" }, text: "PLATING" }),
                       el("span.mono", { style: { fontSize: "12px", color: dg.armorBreached ? "var(--danger)" : (dg.armorDRLost ? "var(--warn)" : "var(--text2)") },
                         title: dg.armor.name + ": current DR out of the suit's printed base",
                         text: dg.armorDR + " / " + dg.armorBaseDR + " DR  " + "□".repeat(Math.max(0, dg.armorBaseDR - dg.armorDRLost)) + "■".repeat(dg.armorDRLost) }),
                       dg.armorGuard ? el("span.chip", { title: ((EN.crafting || {}).armorRepair || {}).qualityText || "", style: { fontSize: "9px", color: "var(--success)", borderColor: "var(--success)" } }, "PLATE SEATED") : null,
                       el("button.btn.sm", { disabled: dg.armorBreached, title: "Lose 1 DR until repaired (Demolition Engine on worn armor, a Hand Razors crit, a caustic environment)",
                         style: { color: "var(--danger)", borderColor: "var(--danger)" }, onclick: function () { markArmorDR(1); } }, "− DR"),
                       dg.armorDRLost > 0 ? el("button.btn.sm", { title: "Undo one point of DR loss. This is a misclick fix, not a repair: repairs are shop or bench work on the Impact Table.",
                         style: { color: "var(--text3)" }, onclick: function () { markArmorDR(-1); } }, "↶ UNDO") : null,
                       dg.armorDRLost > 0 ? el("button.btn.sm", { title: "Open the Impact Table and repair this suit", style: { color: "var(--success)", borderColor: "var(--success)" },
                         onclick: function () { if (EN.inventoryView.openBench) EN.inventoryView.openBench("armor"); EN.app.gotoTab("gear"); } }, "→ REPAIR") : null
                     ]) : null
                   ]) : null;
      /* "How Active Defenses work" collapsible spans full width above the columns. Its three
         blocks are Active Defenses' entries in the Codex (Defense, Active Defense Rules,
         Conditions and Defense), so once those resolve it is one line of links rather than a
         second copy of the prose. Any block whose entry does not resolve still prints here. */
      var defOpen = !!_open["defend-rules"];
      kids.push(el("div.section-title.clickable", {
        title: defOpen ? "Hide the Active Defense rules" : "Tap for how Active Defenses work",
        onclick: function () { _open["defend-rules"] = !defOpen; EN.app.render(); }
      }, [document.createTextNode("How Active Defenses work"), el("span.line"), el("span.collapse-caret", { style: { marginLeft: "4px" }, text: defOpen ? "▾" : "▸" })]));
      if (defOpen) {
        var DEF_RULES = [
          { a: "ref-def/defense", label: "Defense", text: C.defense, style: { margin: "0 0 4px", color: "var(--text2)", whiteSpace: "pre-wrap" } },
          { a: "ref-def/active-defense-rules", label: "Active Defense Rules", text: C.activeDefenseRules, style: { margin: "0 0 4px", whiteSpace: "pre-wrap" } },
          { a: "ref-def/conditions-and-defense", label: "Conditions and Defense", text: C.defenseNotes ? "Conditions: " + C.defenseNotes : "", style: { margin: "0 0 6px", color: "var(--warn)" } }
        ].filter(function (r) { return r.text; });
        var defLinks = DEF_RULES.filter(function (r) { return cxHas(r.a); });
        if (defLinks.length) kids.push(el("p.help", { style: { margin: "0 0 6px" } }, ["The rules in full: "].concat(defLinks.reduce(function (acc, r, i) {
          if (i) acc.push(" · ");
          acc.push(cxLink(r.a, r.label));
          return acc;
        }, []))));
        DEF_RULES.forEach(function (r) { if (!cxHas(r.a)) kids.push(el("p.help", { style: r.style, text: r.text })); });
      }

      // LEFT column: saving throws. Each row is a button that opens the roll tray (rollSave,
      // at render scope so the Wound damage save prompt rolls through the same one).
      var savesCol = el("div", { style: { flex: "0 0 auto", borderRight: "1px solid rgba(35,48,68,.6)", paddingRight: "12px", marginRight: "4px" } }, [
        el("div", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".14em", color: "var(--text3)", fontWeight: 700, marginBottom: "3px" } }, "SAVES"),
        el("div", { style: { fontSize: "9.5px", color: "var(--text4)", marginBottom: "5px" } }, "tap to roll"),
        el("div", { style: { display: "flex", flexDirection: "column", gap: "3px" } }, R.attributes.map(function (a) {
          var sv = d.saves[a.key];
          var svSnag = fx.snagSave[a.key];
          var autoFail = fx.autoFailBodAgiSaves && (a.key === "BOD" || a.key === "AGI");
          var bonus = sv.bonus + fx.saveDelta;
          return el("div.row", {
            title: autoFail ? a.name + " saves automatically fail while this condition holds" : "Roll a " + a.name + " Save",
            style: { gap: "7px", alignItems: "center", cursor: autoFail ? "not-allowed" : "pointer",
                     padding: "3px 6px", borderRadius: "4px", border: "1px solid var(--border)",
                     background: "var(--bg2)", opacity: autoFail ? .55 : 1 },
            onclick: function () { if (!autoFail) rollSave(a); }
          }, [
            el("span.mono", { style: { fontSize: "11px", color: "var(--text3)", minWidth: "26px" }, text: a.key }),
            sv.focus ? el("span.badge", { style: { color: "var(--flow)", fontSize: "8px" }, text: "FOCUS" }) : null,
            autoFail ? el("span.chip", { style: { fontSize: "8px", color: "var(--danger)", borderColor: "var(--danger)" }, text: "AUTO-FAIL" })
                     : (svSnag ? snagChip("Condition · Snag on " + a.name + " saves") : null),
            el("span", { style: { flex: 1 } }),
            el("span.mono", { style: { fontSize: "13px", fontWeight: 600, color: fx.saveDelta ? "var(--warn)" : "var(--accent)" },
              title: fx.saveDelta ? "includes " + eng.fmtMod(fx.saveDelta) + " from conditions" : null, text: eng.fmtMod(bonus) })
          ]);
        }))
      ]);

      // RIGHT column: loadout chips + active defense maneuvers
      var defKids = [];
      defenseLoadoutEls().forEach(function (elm) { defKids.push(elm); });
      var SHAPER_ONLY = { Resurge: true, Siphon: true };
      (C.activeDefenses || []).forEach(function (def) {
        if (SHAPER_ONLY[def.name] && ch.class !== "shaper") return;
        var L = DEF_LIVE[def.name] || { avail: true, req: "", summary: "" };
        if (!L.avail) return;
        var id = "def-" + def.name, open = !!_open[id];
        var fp = /FP/.test(def.cost || "");
        var head = el("div.row.wrap", {
          style: { gap: "9px", alignItems: "center", cursor: "pointer", padding: "7px 4px", borderBottom: "1px solid rgba(35,48,68,.5)" },
          onclick: function () { _open[id] = !open; EN.app.render(); }
        }, [
          // a 52px name column put the caret 15-32px past the last letter but a constant 9px
          // from the ROLL button, so it read as the button's. Nested, it belongs to the name again.
          // the name peeks the maneuver's Active Defenses entry; the rest of the row toggles it
          el("span", { style: { fontWeight: 600, minWidth: "66px" } }, cxCaret("ref-def/" + cxSlug(def.name), def.name, open)),
          el("button.btn.sm", { title: "Resolve " + def.name + " against an incoming hit",
            style: { flex: "0 0 auto", color: "var(--accent)", borderColor: "var(--accent)" },
            onclick: function (e) { e.stopPropagation(); openDefTray(defSpec(def.name)); } },
            def.name === "Dodge" ? "USE" : "ROLL"),
          el("span.chip", { title: def.cost, style: { fontSize: "9px", color: fp ? "var(--flow)" : "var(--accent)", borderColor: fp ? "var(--flow)" : "var(--accent)" } }, fp ? "IMPULSE · 1 FP" : "IMPULSE"),
          el("span", { style: { flex: 1, minWidth: "100px", fontSize: "11.5px", color: "var(--text2)" }, text: L.summary })
        ]);
        var dkids = [head];
        if (open) dkids.push(el("p.help", { style: { margin: "4px 0 8px 18px", whiteSpace: "pre-wrap" }, text: def.text }));
        if (open && L.extra) dkids.push(el("div", { style: { margin: "0 0 8px 18px" } }, [L.extra]));
        defKids.push(el("div", null, dkids));
      });
      var defensesCol = el("div", { style: { flex: 1, minWidth: 0 } }, defKids);

      kids.push(el("div", { style: { display: "flex", gap: "0", alignItems: "flex-start" } }, [savesCol, defensesCol]));
      return EN.ui.panel("Defense", "SAVES · ACTIVE DEFENSES · IMPULSE", kids, { corners: true });
    }
    sectionEls.defend = defendPanel();

    /* gear proficiencies; mirrors the #PRINT "Skills & Proficiencies" combined pane
       (minus Skills, which have their own panel here, and Saves) */
    var TIER_LABEL = { untrained: "Untrained", proficient: "Proficient", expertise: "Expert", mastery: "Mastery" };
    var profSrc = eng.grantSourceMap(ch);
    function srcTitle(sources, viaTP) {
      var parts = (sources || []).filter(function (x, i, a) { return a.indexOf(x) === i; });
      if (viaTP) parts.push("Training Points");
      return parts.length ? "Source: " + parts.join(" + ") : "Training Points";
    }
    function gearChips(bucket, color) {
      return (R.gear[bucket] || []).map(function (cat) {
        var tier = eng.effectiveGearTier(ch, bucket, cat);
        if (tier === "untrained") return null;
        var viaTP = R.profOrder.indexOf(eng.gearFloorTier(ch, bucket, cat)) < R.profOrder.indexOf(tier) || !profSrc.gear[bucket + "|" + cat];
        return el("span.chip", { title: srcTitle(profSrc.gear[bucket + "|" + cat], viaTP) + " · " + TIER_LABEL[tier],
          style: { fontSize: "10.5px", color: color, borderColor: color } },
          [cat, bucket === "tools" && EN.ui.heldChip ? EN.ui.heldChip("tool", cat) : null]);
      }).filter(Boolean);
    }
    function profRowIf(label, chips) {
      if (!chips || !chips.length) return null;
      // fixed label column + chip column, so wrapped chips align instead of staggering under the label
      return el("div", { style: { display: "grid", gridTemplateColumns: "78px 1fr", columnGap: "8px", alignItems: "center", marginBottom: "8px" } }, [
        el("span", { style: { fontFamily: "var(--disp)", fontSize: "10px", letterSpacing: ".14em", textTransform: "uppercase", color: "var(--text3)" }, text: label }),
        el("div.row.wrap", { style: { gap: "6px" } }, chips)
      ]);
    }
    function fsParentLabel(f) {
      if (f.type && f.type !== "skill") return f.parent;
      var sk = R.skillByKey[f.parent || f.skill];
      return sk ? sk.name : (f.parent || f.skill);
    }
    var focusChips = (ch.skillFocuses || []).map(function (f) {
      return el("span.chip", { title: f.granted ? "Free Skill Focus from an overlapping Background/Class grant" : "Skill Focus (Training Points)",
        style: { fontSize: "10.5px", color: f.granted ? "var(--gold)" : "var(--accent)", borderColor: f.granted ? "var(--gold)" : "var(--accent)", borderStyle: "dashed" } },
        // a blank aspect is pending and counts for nothing until named (engine focusNamed)
        fsParentLabel(f) + (f.aspect && String(f.aspect).trim() ? " (" + f.aspect + ")" : " (name the aspect on #PRINT)") + (f.granted ? " · FREE" : ""));
    });
    var specChips = (ch.specializations || []).map(function (f) {
      return el("span.chip", { title: "Specialization (Training Points)", style: { fontSize: "10.5px", color: "var(--flow)", borderColor: "var(--flow)", borderStyle: "dashed" } },
        fsParentLabel(f) + (f.aspect ? " (" + f.aspect + ")" : ""));
    });
    var profRows = [
      profRowIf("Weapons", gearChips("weapons", "var(--ember)")),
      profRowIf("Armor", gearChips("armor", "var(--text2)")),
      profRowIf("Tools", gearChips("tools", "var(--flow)")),
      profRowIf("Vehicles", gearChips("vehicles", "var(--success)")),
      // Languages (31 Oct 2026): Common Trade, the species tongue, then what was learned (the #PRINT Advance step adds more)
      profRowIf("Languages", (eng.languages ? eng.languages(ch) : []).map(function (l) {
        var learned = l.source === "training" || l.source === "downtime";
        return el("span.chip.lang-chip", { title: (l.source === "common" ? "Everyone speaks it" : l.source === "species" ? "Species language" : l.source === "downtime" ? "Learned in Downtime" : "Learned with a Training Point") + (l.understandOnly ? " · understand only (GM's call)" : ""),
          style: { fontSize: "10px", color: "var(--text2)", borderColor: "var(--border2)", borderStyle: learned ? "dashed" : "solid" } }, l.name + (l.understandOnly ? " · UNDERSTAND ONLY" : ""));
      }).concat(eng.speciesLanguageOwed && eng.speciesLanguageOwed(ch) ? [el("span.chip", { style: { fontSize: "10px", color: "var(--warn)", borderColor: "var(--warn)" } }, "HUMAN TONGUE: NOT CHOSEN")] : [])),
      profRowIf("Focus", focusChips),
      profRowIf("Spec", specChips)
    ].filter(Boolean);
    sectionEls.profs = EN.ui.panel("Proficiencies & Training", "GEAR YOU RUN CLEAN",
      profRows.length ? profRows : [el("p.help", { style: { margin: 0 }, text: "No gear proficiencies yet; grant them via Class/Background or Training Points." })],
      { corners: true });

    /* ---- assemble the modular layout from the saved order ----
       6-column grid; each section spans 1-6 columns (−/+ in its header).
       Dense auto-flow lets later sections backfill row holes, and rows
       stretch to equal height so nothing leaves ragged gaps. */
    var layout = loadLayout();
    /* The Vitality panel is the rail's (see `railed`, above): the columns it held go to the panel placed before it, when the
       two fit one row, so the Attribute Matrix it sat beside by default runs the row's width and nothing is pulled up into a
       gap. This render only, and not while the layout is being edited (widths saved there are the real ones): the saved layout
       keeps Vitality's place and width for a skin that draws it. */
    if (railed && !_editMode) {
      var vAt = -1;
      layout.forEach(function (slot, i) { if (slot.key === "vitality") vAt = i; });
      if (vAt > 0 && sectionEls[layout[vAt - 1].key] && layout[vAt - 1].w + layout[vAt].w <= 6) layout[vAt - 1] = { key: layout[vAt - 1].key, w: layout[vAt - 1].w + layout[vAt].w };
    }
    var container = el("div.modgrid6" + (_editMode ? "" : ".compact-heads"));
    var wrapEls = [];

    layout.forEach(function (slot) {
      var p = sectionEls[slot.key];
      if (!p) return;
      var wrap = el("div", { style: { gridColumn: "span " + slot.w, minWidth: 0 } }, [p]);
      var head = p.querySelector(".panel-h");
      if (head) {
        // at 2/6 or narrower there's no room for the header sub-label; fold it into the title tooltip
        if (slot.w <= 2) {
          var tag = head.querySelector(".tag");
          if (tag) {
            tag.style.display = "none";
            var h3 = head.querySelector("h3");
            if (h3 && !h3.title) h3.title = tag.textContent;
          }
        }
        if (_editMode) {
          var handle = el("span.drag-handle", { title: "Drag to rearrange", style: { color: "var(--accent)", fontSize: "14px", cursor: "grab" }, text: "⠿" });
          var sizeBtn = function (glyph, delta, title) {
            var next = slot.w + delta;
            var enabled = next >= 1 && next <= 6;
            return el("button", {
              title: title, disabled: !enabled,
              onclick: function () { slot.w = Math.max(1, Math.min(6, slot.w + delta)); saveLayout(layout); EN.app.render(); },
              style: { background: "transparent", border: "1px solid " + (enabled ? "var(--accent)" : "var(--border2)"), color: enabled ? "var(--accent)" : "var(--text4)",
                       borderRadius: "3px", width: "18px", height: "18px", lineHeight: "1", fontSize: "11px",
                       cursor: enabled ? "pointer" : "default", opacity: enabled ? 1 : .4, padding: 0, flex: "0 0 auto" }
            }, glyph);
          };
          var widthCtrls = [
            sizeBtn("−", -1, "Narrower (current: " + slot.w + "/6)"),
            el("span.mono", { title: "Panel width · " + slot.w + " of 6 columns", style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".05em" }, text: slot.w + "/6" }),
            sizeBtn("+", 1, "Wider (current: " + slot.w + "/6)")
          ];
          var hasRight = Array.prototype.some.call(head.children, function (c) { return c.style && c.style.marginLeft === "auto"; });
          head.appendChild(el("div", { style: { marginLeft: hasRight ? "0" : "auto", display: "flex", gap: "4px", alignItems: "center", flex: "0 0 auto", paddingLeft: "8px" } }, widthCtrls.concat([handle])));
          wrap._dragHandle = handle;
        }
      }
      wrap._slot = slot;
      wrapEls.push(wrap);
      container.appendChild(wrap);
    });

    if (_editMode) {
      wrapEls.forEach(function (wrap) {
        var handle = wrap._dragHandle;
        if (!handle) return;
        handle.addEventListener("pointerdown", function (e) {
          if (e.button !== 0 || _drag) return;
          e.preventDefault();
          handle.style.cursor = "grabbing";
          var rect = wrap.getBoundingClientRect();
          var titleText = (wrap.querySelector(".panel-h h3") || {}).textContent || wrap._slot.key;
          var ghost = document.createElement("div");
          ghost.style.cssText = [
            "position:fixed",
            "top:" + rect.top + "px", "left:" + rect.left + "px",
            "width:" + rect.width + "px", "height:44px",
            "display:flex", "align-items:center", "padding:0 12px",
            "background:var(--bg2,#0e0e1a)", "border:1px solid var(--accent)",
            "box-shadow:0 8px 32px rgba(0,220,180,0.25)",
            "border-radius:4px", "pointer-events:none", "z-index:9999",
            "font-family:var(--mono)", "font-size:11px", "letter-spacing:.1em",
            "color:var(--accent)", "user-select:none", "transition:none"
          ].join(";");
          ghost.textContent = titleText.toUpperCase();
          document.body.appendChild(ghost);
          var ph = document.createElement("div");
          ph.style.cssText = [
            "grid-column:span " + wrap._slot.w,
            "min-width:0", "min-height:60px",
            "border:1px dashed var(--accent)",
            "border-radius:4px",
            "background:rgba(0,220,180,0.04)",
            "box-sizing:border-box"
          ].join(";");
          var srcIdx = wrapEls.indexOf(wrap);
          container.insertBefore(ph, wrap);
          wrap.style.display = "none";
          wrapEls.splice(srcIdx, 1, ph);
          _drag = {
            sourceWrap: wrap, handle: handle, ph: ph, ghost: ghost,
            wrapEls: wrapEls, container: container, layout: layout,
            currentIdx: srcIdx,
            offX: e.clientX - rect.left, offY: e.clientY - rect.top
          };
          document.addEventListener("pointermove", _onDragMove);
          document.addEventListener("pointerup", _onDragUp);
          document.addEventListener("pointercancel", _onDragCancel);
        });
      });
    }

    blocks.push(container);

    mount.appendChild(el("div", null, blocks));
    mountTrays(mount);
    // the view is in the page now: fit any open popover before anything looks at it (see popFit)
    fitPops();
  }

  // layout customization (drag/width/attribute-view controls): surfaced from
  // #GRIDOS's settings tray, but only while the Freelancer tab is active, since
  // the layout it edits is this tab's own panel arrangement.
  function isLayoutEditMode() { return _editMode; }
  function resetLayout() { try { localStorage.removeItem(LAYOUT_KEY); localStorage.removeItem(LAYOUT_KEY_V1); } catch (e) {} }
  return { render: render, isLayoutEditMode: isLayoutEditMode, setLayoutEditMode: setEditMode, resetLayout: resetLayout,
           diceMode: diceMode, setDiceMode: setDiceMode,
           // the attack-row trait matcher, read-only, so a check can hold it to traitLookup
           traitInfo: traitInfo,
           // a weapon as it fires what is loaded in it: a Launcher with a Launcher Shell in the
           // magazine takes the shell's damage and traits (W1). The print sheet and the PDF read this,
           // so paper and the Weapons tab cannot disagree (audit RV-CODE-2). Read-only.
           loadedWeapon: function (ch, it, key) {
             return (ch && it && it.group === "Launcher" && it.ammo != null) ? shellItem(it, readAmmo(ch, it, key).ammoType) : it;
           },
           // state only, no render: a swipe committing to another tab closes the popovers the way
           // a rail tap would, and the render that follows is the tab change's own
           closePops: closePops,
           // Equipping a weapon in Inventory turns the Actions panel to its Weapons list, so the
           // Freelancer tab opens on it (31 Oct 2026). State only; the next render draws it.
           setPanelTab: function (k) { _panelTab = k; },
           // ATTACKS ›: the Freelancer tab, the Weapons list, scrolled into view
           showAttacks: function () {
             _panelTab = "weapons";
             EN.app.gotoTab("combat");
             EN.ui.scrollUnderChrome(document.querySelector('#view [data-panel="actions"]'));
           },
           /* THE RULES SIDE OF THIS TAB, for a second set of screens (#GRIDeck P0, 14 Nov 2026). Every name is a
              function this file already had; nothing here is a copy. Readers take (ch, d) or (ch, d, fx); the
              writers act on the active record through store.update, as they always have, so a viewed sheet or a
              locked record refuses them in the one place it always did. The trays keep their state here: a
              caller opens one with a context from skillCtx, saveCtx, attackCtx or damageCtx, and mounts them
              into whatever it drew with mountTrays. */
           core: {
             state: state, condEffects: condEffects, speedPath: speedPath, inBreakflow: inBreakflow,
             skillSnagWhy: skillSnagWhyFor, skillCtx: skillCtxFor, saveCtx: saveCtxFor, moxieFlags: moxieFlagsFor,
             equippedRows: equippedRowsFor, findWeapon: findWeapon, weaponHit: weaponHitFor, throwHit: throwHitFor,
             attackCtx: attackCtxFor, simpleAttackCtx: simpleAttackCtxFor, damageCtx: damageCtxFor,
             weaponCrit: weaponCrit, readAmmo: readAmmo, parseDamage: parseDamage, dealsNoDamage: dealsNoDamage,
             applyDamage: applyDamage, applyHeal: applyHeal, healWounds: healWounds,
             openShortRest: openShortRest, shortRest: shortRest, spendResilience: spendResilience,
             longRest: longRest, downtimeRest: downtimeRest, advanceDowntime: advanceDowntime,
             setCondLevel: setCondLevel, applyStatusChange: applyStatusChange, clearStatusChange: clearStatusChange,
             setCarry: setCarry, toggleConceal: toggleConceal, toggleWorn: toggleWorn, toggleSlotInert: toggleSlotInert,
             reloadWeapon: reloadWeapon, setJammed: setJammed, writeAmmo: writeAmmo, fireWeapon: fireWeapon,
             openRollTray: openRollTray, openDmgTray: openDmgTray, openDefTray: openDefTray, mountTrays: mountTrays,
             /* P2 (15 Nov 2026), what the status bar of that skin works with: Vigor and a new condition (the
                writes above setCondLevel), the conditions on a record as the Status Changes card lists them,
                the Wound damage Body Save prompts waiting on it, and what the rest popovers read. */
             gainVigor: gainVigor, clearVigor: clearVigor, addCondition: addCondition,
             segBar: segBar,   // a pool of points as one segment per point (the class resource, the Flow Reservoir)
             activeConditions: activeConditionNames, condLevel: condLevel, condSummary: condSummary, condAnchor: cxCond,
             leveled: LEVELED, condMeta: COND_META,
             woundSaves: woundSavesFor, dismissWoundSave: dismissWoundSave,
             restInfo: rcRest, feralBonus: feralMetabolismBonus,
             shortBegan: function (rec) { return (_shortBegin && _shortBegin.rec === rec) ? _shortBegin.rd : null; },
             /* RAIL PARITY (15 Nov 2026): what the Vitality panel and the rest popovers said and linked, for Classic's status
                rail, which stands in for them (js/rail_hud.js): the book's Wound save and Stabilize wording, a "Rules:" line,
                and the book's own Short and Long Rest lists. */
             woundSaveRule: rcWoundSave, stabilizeTitle: rcStabilizeTitle, rulesLine: cxRulesLine, restBook: restBookFor, pips: pips,
             icons: { shortRest: ICON_SHORT_REST, longRest: ICON_LONG_REST, downtime: ICON_DOWNTIME },
             /* P3 (15 Nov 2026), what the Sheet of that skin is drawn from: the models lifted from render (the stat strip, the
                defensive loadout, Active Defenses, the feature list, the hardware a class resource runs through, the unarmed
                strike and the two attacks that are no weapon), the small writes the tab's controls call, and the weapon
                helpers its Weapons list reads. */
             statModel: statModelFor, defenseLoadout: defenseLoadoutFor, defenseModel: defenseModelFor, feats: featsFor, hardwareDep: hardwareDepFor,
             unarmedAttack: unarmedAttackFor, specialAttacks: specialAttacksFor,
             featUsesSpent: featUsesSpent, setFeatUses: setFeatUses, resourceNow: resourceNow, resourceStep: resourceStep, flowNow: flowNow, flowStep: flowStep,
             maxOverdriveOn: maxOverdriveOn, maxOverdriveGain: maxOverdriveGain, maxOdNewRound: maxOdNewRound, maxOdEndEncounter: maxOdEndEncounter,
             setWeaponGrip: setWeaponGrip, toggleAttackOffer: toggleAttackOffer, setDeathSaves: setDeathSaves, stabilize: stabilize,
             setInitAttr: setInitAttr, setFeatureAnnot: setFeatureAnnot, setInHand: setInHand, settleWoundSave: settleWoundSave,
             normalizeWeapon: normalizeWeapon, shellItem: shellItem, shellRow: shellRow, isJammed: isJammed, jamKeyOf: jamKeyOf,
             costFor: costFor, minFireCost: minFireCost, implicitCost: implicitCost, modeCost: MODE_COST, ammoTypeOptions: ammoTypeOptions, ownedQty: ownedQty,
             traitInfo: traitInfo, physicalDice: physicalDice, costAnchor: COST_ANCHOR, spiteKey: SPITE_KEY
           } };
})();
