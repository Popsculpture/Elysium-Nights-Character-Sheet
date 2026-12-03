/* ===========================================================================
   ELYSIUM NIGHTS · Character Builder
   The foundation tab: create a Freelancer and level them 1 -> 10.
   Reads/writes EN.store; derives via EN.engine.
   =========================================================================== */
window.EN = window.EN || {};

EN.builder = (function () {
  var el = EN.ui.el, clear = EN.ui.clear, toast = EN.ui.toast;
  var R = EN.rules, eng = EN.engine, store = EN.store;

  var STEPS = [
    { key: "identity",  n: "01", t: "Identity" },
    { key: "attributes",n: "02", t: "Attributes" },
    { key: "species",   n: "03", t: "Species" },
    { key: "background",n: "04", t: "Background" },
    { key: "class",     n: "05", t: "Class" },
    { key: "advance",   n: "06", t: "Advance" },
    { key: "dossier",   n: "07", t: "#PRINT" }
  ];
  var _step = 0;
  var _intake = false;   // show the register-or-import gate even when records already exist
  var _collapsed = {};   // {sectionId: true}, UI-only collapse state (persists across re-renders)
  var _dismissed = {};   // {sectionId: dismissKey}, attention markers the player has dismissed
  var _progFilter = "both"; // "both" | "class" | "subclass": progression feature filter
  var _certifiedFor = null; // #PRINT confirmation: meta.id of the record the player has certified for filing (scoped so it never leaks across characters)

  // Advance-tab sections default to COLLAPSED: a section is collapsed unless the
  // player has explicitly expanded it (_collapsed[id] === false).
  function isCollapsed(id) { return _collapsed[id] !== false; }
  function toggleCollapse(id) { _collapsed[id] = isCollapsed(id) ? false : true; EN.app.render(); }
  function setCollapsed(ids, state) { ids.forEach(function(id) { _collapsed[id] = state; }); EN.app.render(); }
  function cycleProgFilter() { _progFilter = _progFilter === "both" ? "class" : _progFilter === "class" ? "subclass" : "both"; EN.app.render(); }
  // a dismissible "attention" dot; dismissKey ties dismissal to a state (e.g. level)
  function attnDot(id, dismissKey, title) {
    return el("span.attn-dot", { title: title || "New options or unspent points, click to dismiss",
      onclick: function (e) { e.stopPropagation(); _dismissed[id] = dismissKey; EN.app.render(); } });
  }
  function attnShown(id, need, dismissKey) { return !!need && _dismissed[id] !== dismissKey; }

  /* The launch lineup (data/launch.js). Every picker below lists the Player's Handbook's options,
     the Freelancer's Companion's while the Supplemental content setting is on, and the
     character's OWN current pick whatever it is, so a saved character keeps it: marked COMPANION
     for Companion content, HELD for content in neither book. The data arrays are never filtered:
     this is the listing layer only. */
  function offered(kind, key, current) { return !EN.launch || EN.launch.offer(kind, key, current); }
  function heldTag(kind, key) { return EN.ui.heldChip ? EN.ui.heldChip(kind, key) : null; }
  /* The last line of a picker while the Freelancer's Companion pack is not loaded on this device
     (js/packs.js): only where the pack would add options (a lineage of this species, a subclass of
     this class, any Background or Talent), so it never points at nothing. It opens Settings, where
     // CONTENT has the way in. */
  function companionPointer(kind, scope) {
    if (!EN.packs || EN.packs.loaded("EN1101")) return null;
    var C = EN.launch && EN.launch.companion;
    if (!C) return null;
    function inScope(map) { return Object.keys(map || {}).some(function (k) { return map[k] === scope; }); }
    var adds = kind === "lineage" ? inScope(C.lineageSpecies)
             : kind === "subclass" ? inScope(C.subclassClass)
             : (C[kind] || []).length > 0;
    if (!adds) return null;
    function go() { if (EN.settings && EN.settings.open) EN.settings.open(); }
    return el("p.help.companion-pointer", {
      role: "button", tabindex: "0", title: "Open Settings", dataset: { companionPointer: kind },
      style: { margin: "8px 0 0", color: "var(--text4)", cursor: "pointer" },
      onclick: go, onkeydown: function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } },
      text: EN.packs && EN.packs.status && EN.packs.status("EN1101") === "unheld"
        ? "More in the Freelancer's Companion, in playtest for the Play tester role."
        : "More in the Freelancer's Companion. Jack in to unlock."
    });
  }
  function heldText(kind, key) { return EN.ui.heldSuffix ? EN.ui.heldSuffix(kind, key) : ""; }

  // Collapsible panel with optional attention dot in the header.
  function collapsiblePanel(id, title, tag, bodyChildren, opts) {
    opts = opts || {};
    var collapsed = isCollapsed(id);
    var head = [el("h3", { text: title }), el("span.collapse-caret", { text: collapsed ? "▸" : "▾" })];
    if (tag) head.push(el("span.tag", { text: tag }));
    // opts.rule: a Codex anchor; its "?" chip peeks the rule without toggling the panel
    if (opts.rule) head.push(EN.ui.ruleChip(opts.rule));
    head.push(el("span.attn-spacer"));
    if (attnShown(id, opts.attention, opts.dismissKey)) head.push(attnDot(id, opts.dismissKey, opts.attentionTitle));
    var node = el("div.panel", opts.tour ? { dataset: { tour: opts.tour } } : null, [
      el("div.panel-h.clickable", { onclick: function () { toggleCollapse(id); } }, head),
      el("div.panel-b", collapsed ? { style: { display: "none" } } : null, bodyChildren)
    ]);
    if (opts.corners) ["tl", "tr", "bl", "br"].forEach(function (c) { node.appendChild(el("span.corner." + c)); });
    return node;
  }

  // Collapsible .feature entry (used for Universal Upgrade / Awakening slots).
  function collapsibleEntry(id, opts) {
    var collapsed = isCollapsed(id);
    var left = el("span", { style: { display: "flex", alignItems: "center", gap: "6px" } }, [
      document.createTextNode(opts.title), el("span.collapse-caret", { text: collapsed ? "▸" : "▾" })
    ]);
    var rightKids = [el("span.src", { text: opts.summary })];
    if (attnShown(id, opts.attention, opts.dismissKey)) rightKids.push(attnDot(id, opts.dismissKey, opts.attentionTitle));
    var right = el("span", { style: { display: "flex", alignItems: "center", gap: "8px" } }, rightKids);
    var node = el("div.feature", { class: opts.gold ? "lineage" : "", style: { borderLeftColor: opts.filled ? (opts.gold ? "var(--gold)" : "var(--accent)") : "var(--border2)" } }, [
      el("h4", { style: { cursor: "pointer" }, onclick: function () { toggleCollapse(id); } }, [left, right])
    ]);
    if (!collapsed && opts.body) node.appendChild(opts.body);
    return node;
  }

  /* ---------- skill grant parsing ---------- */
  function skillKey(name) {
    if (!name) return null;
    var s = R.skillByName[String(name).trim().toLowerCase()];
    return s ? s.key : null;
  }
  function parseSkillGrants(arr) {
    var granted = [], choices = [];
    (arr || []).forEach(function (entry) {
      var k = skillKey(entry);
      if (k) { granted.push(k); return; }
      if (/choose/i.test(entry) || /\(/.test(entry)) {
        var inside = (entry.match(/\(([^)]*)\)/) || [])[1] || entry.replace(/.*choose\s+\w+/i, "");
        var opts = inside.split(/,|\bor\b/).map(function (x) { return skillKey(x); }).filter(Boolean);
        if (opts.length) choices.push({ raw: entry, options: opts });
      }
    });
    return { granted: granted, choices: choices };
  }

  /* ---------- vitals strip (live readout) ---------- */
  function vitalsStrip(d) {
    var items = [
      ruleStat(EN.ui.stat("LVL", d.level, "CAL " + d.caliber), ".s", "bx-caliber", "CAL"),
      EN.ui.stat("DEF", d.defense, d.defenseAttr === "BOD" ? "BODY" : "AGI"),
      ruleStat(EN.ui.stat("SPD", d.speed, "spaces"), ".k", "bx-space", "SPD"),
      ruleStat(EN.ui.stat("VIT", d.vitalityMax != null ? d.vitalityMax : "-", d.classInfo ? "max" : "pick class"), ".k", "rc-vitality/calculating-vitality", "VIT"),
      ruleStat(EN.ui.stat("WND", d.woundsMax, "= Body"), ".k", "rc-vitality/calculating-wounds", "WND"),
      ruleStat(EN.ui.stat("RES", d.resilienceDie ? "d" + d.resilienceDie : "-", "dice"), ".k", "rc-resilience", "RES")
    ];
    if (d.resource) items.push(ruleStat(EN.ui.stat(d.resource.name.toUpperCase(), d.resource.max, d.resource.attributeName),
      ".k", resourceAnchor(d.resource.name), d.resource.name.toUpperCase()));
    if (d.flow) items.push(ruleStat(EN.ui.stat("FLOW", d.flow.max, "DC " + d.flow.dc, true), ".k", "fl-core", "FLOW"));
    return el("div.stat-row", { dataset: { tour: "print-vitals" } }, items);   // the heading after it brings its own gap
  }
  /* The word `word` inside a stat's label (sel ".k") or caption (".s") becomes a Codex link,
     so the strip's own numbers lead to the rule behind them. A label whose rule does not
     resolve stays plain text (EN.ui.ruleLink falls back), so nothing else changes. */
  /* Where a class resource's link lands: The Basics, Class Resources (bx-res), which carries every
     class's resource row. The Codex used to hold one "sk-resources/<resource>" entry per class;
     the Handbook prints no per-class resource blocks any more (author's ruling 4, 19 October), so
     the one panel that explains the resources is the target for all seven. */
  function resourceAnchor() {
    return "bx-res";
  }
  function ruleStat(node, sel, anchor, word) {
    var part = node.querySelector(sel), txt = part ? part.textContent : "";
    var at = txt.indexOf(word);
    if (at < 0) return node;
    EN.ui.clear(part);
    if (at) part.appendChild(document.createTextNode(txt.slice(0, at)));
    part.appendChild(EN.ui.ruleLink(anchor, word));
    if (at + word.length < txt.length) part.appendChild(document.createTextNode(txt.slice(at + word.length)));
    return node;
  }

  /* ---------- STEP 1: IDENTITY ---------- */
  function stepIdentity(ch) {
    function txt(field, label, ph, area, tall, tour) {
      var node = el(area ? "textarea" : "input", {
        type: "text", value: (ch.identity[field] || ""), placeholder: ph || "", dataset: tour ? { tour: tour } : null,
        style: tall ? { minHeight: "160px" } : null,
        oninput: function (e) { store.update(function (c) { c.identity[field] = e.target.value; }, { silent: true }); }
      });
      return el("div.field", null, [el("label.fl", { text: label }), node]);
    }
    // First Name, Handle, and Last Name all feed the composed full-display
    // name (First "Handle" Last), so each one recomputes ch.name and pokes
    // the banner directly (store.update runs silent to keep the caret alive).
    // Only the name is rewritten while typing; a full repaint would derive the whole sheet on
    // every keystroke to recompute a class that cannot have changed. The header shows the name
    // either as a span or, on the skin that has room, as this same switcher, so both are updated.
    function bannerSync() {
      var c = store.active();
      var n = document.querySelector("#active-name .an-name");
      if (n) n.textContent = (c.name || "NO FREELANCER").toUpperCase();
      var sel = document.querySelector("#active-name select");
      var opt = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex] : null;
      if (opt && opt.value === c.meta.id) {
        opt.text = (c.name || "Unnamed") + " · L" + (c.level || 1);
        if (EN.app.fitRecordPick) EN.app.fitRecordPick();   // the header sizes that control to its label
      }
      if (!n && !opt) EN.app.paintActiveName();
    }
    function nameFieldNode(field, ph) {
      return el("input", {
        type: "text", value: ch[field] || "", placeholder: ph,
        oninput: function (e) {
          var v = e.target.value;
          store.update(function (c) { c[field] = v; c.name = EN.store.composeFullName(c.firstName, (c.identity && c.identity.handle) || "", c.lastName); }, { silent: true });
          bannerSync();
        }
      });
    }
    var handleNode = el("input", {
      type: "text", value: ch.identity.handle || "", placeholder: "Street handle / alias…",
      oninput: function (e) {
        var v = e.target.value;
        store.update(function (c) { c.identity.handle = v; c.name = EN.store.composeFullName(c.firstName, v, c.lastName); }, { silent: true });
        bannerSync();
      }
    });
    return el("div", null, [
      EN.ui.panel("Freelancer Profile", "IDENTITY.SYS", [
        el("div.grid3", { dataset: { tour: "identity-names" } }, [
          el("div.field", null, [el("label.fl", { text: "First Name" }), nameFieldNode("firstName", "First name…")]),
          el("div.field", null, [el("label.fl", { text: "Handle" }), handleNode]),
          el("div.field", null, [el("label.fl", { text: "Last Name" }), nameFieldNode("lastName", "Last name…")])
        ]),
        el("p.help", { style: { margin: "6px 0 10px" }, text: 'Full name displays as First "Handle" Last.' }),
        txt("handleStory", "How you got your Handle (optional)", "Who first called you that, and why it stuck…", true, false, "identity-handle-story"),
        el("p.help", { style: { margin: "-4px 0 10px" }, text: "A Handle is optional at Level 1. Leave it blank if you like, and add it once your Freelancer earns one in play." }),
        txt("concept", "Concept, the one-line pitch", "An ex-corporate Stitcher with a stolen triage rig…", true, false, "identity-concept"),
        // one field for origin and backstory (the author, 31 Oct 2026; the separate Backstory &
        // Motivation folds into it, store.js normalize)
        txt("whereFrom", "Where You Came From", "Where you grew up (a Burbclave, the Warrens, a void station, a corporate creche), who you were before the job, what broke, what you're after now, and what you won't do to get it…", true, true, "identity-origin")
      ], { corners: true }),
      el("div", { style: { height: "16px" } }),
      EN.ui.panel("Inner Profile", "PURE STORY · NO MECHANICS", [
        el("p.help", { text: "Keeps your Freelancer from collapsing into a meme with a gun. No bonuses, just truth." }),
        el("div", { style: { height: "10px" } }),
        el("div.grid2", null, [
          txt("facets", "Facets, habits & tells", R.innerProfile.facets, true),
          txt("coreSparks", "Core Sparks, what drives you", R.innerProfile.coreSparks, true),
          txt("tethers", "Tethers, who you won't abandon", R.innerProfile.tethers, true),
          txt("faultLines", "Fault Lines, fears & hard limits", R.innerProfile.faultLines, true)
        ]),
        txt("appearance", "Appearance & style", "Neon rain, scavenged chrome, biometric tattoos…", true),
        txt("notes", "Notes", "", true, false, "identity-notes")
      ], { tour: "identity-inner-profile" })
    ]);
  }

  /* ---------- STEP 2: ATTRIBUTES ---------- */
  function stepAttributes(ch, d) {
    var method = ch.attributeMethod || "pointbuy";
    function setMethod(m) {
      store.update(function (c) {
        c.attributeMethod = m;
        if (m === "pointbuy") { R.attributes.forEach(function (a) { c.attributes[a.key] = 10; }); }
        if (m === "array" || m === "overclocked") { R.attributes.forEach(function (a) { c.attributes[a.key] = 10; }); c.arrayAssign = {}; }
      });
    }
    var methodRow = el("div.row.wrap", { dataset: { tour: "attr-method" }, style: { marginBottom: "14px" } }, [
      ["pointbuy", "Point Buy"], ["array", "Standard Array"], ["manual", "Manual/Roll"], ["overclocked", "Overclocked Array"]
    ].map(function (m) {
      /* Overclocked Array is the author's own addition (4 July): no Handbook method matches it.
         It stays, and says so on the button and on the first line of its own panel. */
      return el("button.btn.sm" + (method === m[0] ? ".primary" : ""),
        { title: m[0] === "overclocked" ? "Not a Handbook method" : null, onclick: function () { setMethod(m[0]); } }, m[1]);
    }));

    var info;
    if (method === "pointbuy") {
      var pb = eng.pointBuySpent(ch.attributes);
      info = el("div.row.wrap", { style: { gap: "16px", marginBottom: "12px" } }, [
        el("span.chip" + (pb.remaining < 0 || !pb.valid ? "" : ".on"), { text: "POINTS: " + pb.remaining + " / " + R.pointBuy.pool }),
        el("span.help", { text: "Costs: 11-13 = 1 ea · 14-15 = 2 ea · 16 = 3 · the Flaw: drop ONE attribute to 8 for +2 points · cap 16." })
      ]);
    } else if (method === "array") {
      var legacyN = arrayLegacyCount(ch);
      info = el("div.row.wrap", { style: { gap: "8px", marginBottom: "12px" } },
        [el("span.help", { text: "Assign each value once:" })].concat(
          arrayRemaining(ch).map(function (v) { return el("span.chip", { text: String(v) }); }),
          legacyN ? [el("span.help", { style: { flex: "1 1 100%" }, text: legacyN + " score" + (legacyN > 1 ? "s were" : " was") + " assigned from the earlier array and read \"(old array)\". The scores are unchanged; pick from the current array to replace them." })] : []
        ));
    } else if (method === "overclocked") {
      var ocNotHandbook = el("p.help", { style: { flex: "1 1 100%", margin: "0 0 6px" }, text: "Overclocked Array is not a Handbook method." });
      info = ocPickTotals(ch)
        ? el("div.row.wrap", { style: { gap: "8px", marginBottom: "12px" } },
            [ocNotHandbook, el("span.help", { text: "Line locked in. Assign each value once:" })].concat(
              arrayRemaining(ch).map(function (v) { return el("span.chip", { text: String(v) }); })
            ))
        : el("div", null, [ocNotHandbook, el("p.help", { text: "Roll 36 scores into a 6x6 matrix below, then choose one complete row, column, or diagonal as your final attribute array. A high-powered generation method for heroic characters; GM approval applies." })]);
    } else {
      info = el("p.help", { text: "Type scores directly (range 1-20), or roll 4d6-drop-lowest groups below and apply one. Rolling is an optional, GM-approved rule; it creates outliers the bounded math isn't tuned for." });
    }

    var cells = R.attributes.map(function (a) {
      var score = ch.attributes[a.key];
      var m = R.modifier(score);
      var ctrl;
      if (method === "overclocked" && !ocPickTotals(ch)) {
        // no line chosen yet; assignment opens once a row/column/diagonal is locked in
        ctrl = el("div.mono", { title: "Pick a full row, column, or diagonal from the matrix below first",
          style: { fontSize: "10px", color: "var(--text4)", letterSpacing: ".06em", padding: "6px 0" }, text: "AWAITING LINE" });
      } else if (method === "array" || method === "overclocked") {
        ctrl = el("select", {
          onchange: function (e) { assignArray(ch, a.key, e.target.value === "" ? null : Number(e.target.value)); }
        }, [el("option", { value: "", text: "-" })].concat(arrayOptions(ch, a.key).map(function (o) {
          return el("option", { value: o.v, text: o.legacy ? o.v + " (old array)" : String(o.v), selected: o.sel, disabled: o.disabled });
        })));
      } else {
        var lo = method === "pointbuy" ? R.pointBuy.minStart : 1;
        var hi = method === "pointbuy" ? R.pointBuy.maxStart : R.hardCapMax;
        ctrl = el("div.stepper", null, [
          el("button", { disabled: !canStep(ch, a.key, -1, method), onclick: function () { stepAttr(ch, a.key, -1, method); } }, "−"),
          el("input", { type: "number", value: score, min: lo, max: hi, onchange: function (e) { setAttr(ch, a.key, Number(e.target.value), method); } }),
          el("button", { disabled: !canStep(ch, a.key, 1, method), onclick: function () { stepAttr(ch, a.key, 1, method); } }, "+")
        ]);
      }
      /* The sources of every point added on top of the base score, from the engine's one
         enumeration. This used to walk ch.universalUpgrades here, which was a second
         answer to a question effectiveAttributes was already answering, and it went
         quietly wrong the moment Talents started bumping attributes too. */
      var srcs = eng.attrBumpSources(ch)[a.key] || [];
      var bump = srcs.length > 0;
      var bumpTitle = bump ? srcs.map(function (x) {
        return "+1 " + (x.kind === "talent" ? x.name : "Universal Upgrade") + " (Level " + x.level + ")";
      }).join("; ") : "";
      // a.desc is the book's longer description where the data carries one (Mystique, Presence)
      var tip = a.name + ": " + a.blurb + (a.desc ? "\n" + a.desc : "");
      return el("div.attr-cell", { title: bump ? tip + "\n" + bumpTitle : tip }, [
        el("div.abbr", { text: a.abbr }),
        el("div.mod", { text: eng.fmtMod(d.attributes[a.key].mod) }),
        // text and a child, not innerHTML: `score` is read straight off the record, and a file imported by hand can hold markup there
        el("div.s.mono", null, ["score " + score + (bump ? " " : ""), bump ? el("span.cyan", { text: "▲" }) : null]),
        ctrl
      ]);
    });

    return el("div", null, [
      EN.ui.panel("Attribute Matrix", "BIOMETRIC PROFILE", [
        methodRow, info, el("div.attr-grid", { dataset: { tour: "attr-grid" } }, cells),
        EN.ui.ruleText(el("p.help", { style: { marginTop: "12px" } }), "Modifier = ⌊(score − 10) / 2⌋. Increases from Universal Upgrades and from Talents that raise an Attribute (▲) are applied on top; hover a score to see which. Both are chosen in the Advance step."),
        method === "manual" ? rollGroupsSection(ch) : method === "overclocked" ? overclockedSection(ch) : null
      ], { corners: true })
    ]);
  }
  // 9 is not a legal point-buy score (the Flaw drops straight from 10 to 8)
  function pbSkip9(val, dir) { return val === 9 ? val + (dir < 0 ? -1 : 1) : val; }
  function canStep(ch, key, dir, method) {
    var s = ch.attributes[key] + dir;
    if (method === "pointbuy") {
      s = pbSkip9(s, dir);
      if (s < R.pointBuy.minStart || s > R.pointBuy.maxStart) return false;
      var test = Object.assign({}, ch.attributes); test[key] = s;
      var pb = eng.pointBuySpent(test);
      return pb.remaining >= 0 && pb.valid;
    }
    return s >= 1 && s <= R.hardCapMax;
  }
  function stepAttr(ch, key, dir, method) {
    var next = ch.attributes[key] + dir;
    if (method === "pointbuy") next = pbSkip9(next, dir);
    setAttr(ch, key, next, method);
  }
  function setAttr(ch, key, val, method) {
    var lo = method === "pointbuy" ? R.pointBuy.minStart : 1;
    var hi = method === "pointbuy" ? R.pointBuy.maxStart : R.hardCapMax;
    val = eng.clamp(val || lo, lo, hi);
    if (method === "pointbuy") {
      val = pbSkip9(val, 1);
      var test = Object.assign({}, ch.attributes); test[key] = val;
      var pb = eng.pointBuySpent(test);
      if (pb.remaining < 0) { toast("Not enough points."); return; }
      if (!pb.valid) { toast("Only one attribute can take the Flaw (a score of 8)."); return; }
    }
    store.update(function (c) { c.attributes[key] = val; });
  }
  // the six values being assigned: the Standard Array, or the Overclocked
  // Array's picked line (empty until a row/column/diagonal is locked in)
  function attrValuePool(ch) {
    if ((ch.attributeMethod || "pointbuy") === "overclocked") return ocPickTotals(ch) || [];
    return R.standardArray.slice();
  }
  function arrayRemaining(ch) {
    var pool = attrValuePool(ch);
    Object.keys(ch.arrayAssign || {}).forEach(function (k) {
      var v = ch.arrayAssign[k]; var i = pool.indexOf(v); if (i !== -1) pool.splice(i, 1);
    });
    return pool;
  }
  function arrayOptions(ch, key) {
    var pool = attrValuePool(ch);
    var current = (ch.arrayAssign || {})[key];
    var counts = {}; pool.forEach(function (v) { counts[v] = (counts[v] || 0) + 1; });
    var used = {}; Object.keys(ch.arrayAssign || {}).forEach(function (k) { var v = ch.arrayAssign[k]; used[v] = (used[v] || 0) + 1; });
    var uniq = Array.from(new Set(pool)).sort(function (a, b) { return b - a; });
    var opts = uniq.map(function (v) {
      var avail = (counts[v] || 0) - (used[v] || 0) + (current === v ? 1 : 0);
      return { v: v, sel: current === v, disabled: avail <= 0 };
    });
    /* A record saved under an earlier Standard Array can hold a value the current pool does not
       (the old array had two 10s). It used to render as a blank "-" although the score was intact.
       Shown as a selected, read-only "(old array)" option instead; choosing anything else replaces it. */
    if (typeof current === "number" && uniq.indexOf(current) === -1) {
      opts.push({ v: current, sel: true, disabled: true, legacy: true });
    }
    return opts;
  }
  // attributes whose saved assignment came from an earlier array
  function arrayLegacyCount(ch) {
    var pool = attrValuePool(ch);
    return Object.keys(ch.arrayAssign || {}).filter(function (k) { var v = ch.arrayAssign[k]; return typeof v === "number" && pool.indexOf(v) === -1; }).length;
  }
  function assignArray(ch, key, val) {
    store.update(function (c) {
      c.arrayAssign = c.arrayAssign || {};
      if (val == null) { delete c.arrayAssign[key]; c.attributes[key] = 10; }
      else { c.arrayAssign[key] = val; c.attributes[key] = val; }
    });
  }

  /* ---- Dice roller (Manual/Roll): 4d6 drop lowest × 6, banked as groups ---- */
  var DICE_STYLES = {
    neon:  { label: "Neon Cyan",   color: "var(--accent)" },
    ember: { label: "Corp Ember",  color: "var(--ember)" },
    flow:  { label: "Flow Violet", color: "var(--flow)" },
    gold:  { label: "Glimmer Gold", color: "var(--gold)" }
  };
  var _diceStyle = (function () { try { return localStorage.getItem("en_dice_style") || "neon"; } catch (e) { return "neon"; } })();
  var _animGroup = null;

  function roll4d6() { return [0, 0, 0, 0].map(function () { return 1 + Math.floor(Math.random() * 6); }); }
  function droppedIndex(dice) { return dice.indexOf(Math.min.apply(null, dice)); }
  function slotTotal(slot) { var s = slot.dice.slice().sort(function (a, b) { return a - b; }); return s[1] + s[2] + s[3]; }
  function newRollGroup() {
    return {
      id: "rg_" + Math.random().toString(36).slice(2, 9),
      slots: [0, 1, 2, 3, 4, 5].map(function () { return { dice: roll4d6() }; }),
      assign: [null, null, null, null, null, null]
    };
  }

  var ROLL_GROUP_CAP = 6;

  /* What the table's rule actually compares: the total, and how many of the six beat the 10 every
     attribute starts at. Shared by the roll groups and the Overclocked matrix so the two can never
     drift apart on what "best" means. Null for a malformed set, which a hand-edited or imported
     record can carry and which must not take the render down. */
  function sixStats(slots) {
    if (!Array.isArray(slots) || slots.length !== 6) return null;
    var sum = 0, above = 0;
    for (var i = 0; i < 6; i++) {
      var slot = slots[i];
      if (!slot || !Array.isArray(slot.dice) || slot.dice.length !== 4) return null;
      var t = slotTotal(slot);
      sum += t;
      if (t > 10) above++;
    }
    return { sum: sum, above: above };
  }
  /* The strongest banked group, or null when there is nothing to choose between. Strictly better
     only, so the first group wins a tie, and since new groups are unshifted that is the newest;
     a genuine tie is named on the chip rather than settled silently. */
  function bestRollGroup(groups) {
    groups = groups || [];
    if (groups.length < 2) return null;
    var scored = [];
    groups.forEach(function (g) {
      var st = g && sixStats(g.slots);
      if (st) scored.push({ id: g.id, sum: st.sum, above: st.above });
    });
    if (!scored.length) return null;
    var top = scored[0];
    scored.forEach(function (s) { if (s.sum > top.sum || (s.sum === top.sum && s.above > top.above)) top = s; });
    top.tied = scored.filter(function (s) { return s.id !== top.id && s.sum === top.sum && s.above === top.above; }).length;
    return top;
  }

  // the author's dice, replacing the ⚄ glyph; inline so it takes the button's own colour,
  // including the dark ink a solid-fill skin gives a .primary button
  // the author's warning triangle, replacing the ⚠ glyph on the record's own caution line
  var ICON_WARN = '<svg viewBox="0 0 512 463.43" fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" aria-hidden="true"><path d="M189.46 44.02c34.26-58.66 99.16-58.77 133.24.12l.97 1.81 175.27 304.4c33.71 56.4-1.2 113.76-66.17 112.96v.12H73.53c-.9 0-1.78-.04-2.66-.11-58.34-.79-86.64-54.22-61.9-106.84.39-.85.82-1.67 1.28-2.46l-.04-.03 179.3-309.94-.05-.03zm50.32 302.4c4.26-4.13 9.35-6.19 14.45-6.56 3.4-.24 6.8.29 9.94 1.48 3.13 1.19 6.01 3.03 8.39 5.41 6.92 6.91 8.72 17.38 4.64 26.16-2.69 5.8-7.08 9.7-12.11 11.78-3.03 1.27-6.3 1.84-9.56 1.76-3.27-.08-6.49-.82-9.41-2.18-5.02-2.33-9.3-6.43-11.7-12.2-2.65-6.36-2.27-12.96.63-19.15 1.15-2.46 2.75-4.81 4.73-6.5zm33.86-47.07c-.8 19.91-34.51 19.93-35.28-.01-3.41-34.1-12.13-110.53-11.85-142.58.28-9.87 8.47-15.72 18.94-17.95 3.23-.69 6.78-1.03 10.35-1.02 3.6.01 7.16.36 10.39 1.05 10.82 2.3 19.31 8.39 19.31 18.45l-.05 1-11.81 141.06z"/></svg>';
  // the author's redo arrow, for the reroll: a different gesture from the first throw, so a
  // different mark. Same style-block caveat as the dice, hence the rules on the path.
  var ICON_REDO = '<svg viewBox="0 0 122.04 122.88" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M117.31,9.3v39.28H78.03l-4.63,0l3.27-3.28l11.45-11.45c-0.75-0.73-1.54-1.44-2.36-2.11 c-1.08-0.88-2.22-1.72-3.38-2.48l0,0c-6.02-3.93-13.21-6.21-20.94-6.21l-0.01,0v-0.01c-10.59,0-20.18,4.3-27.12,11.24 c-6.94,6.94-11.24,16.53-11.24,27.11h0.01v0.05h-0.01c0,10.59,4.3,20.19,11.24,27.12c6.94,6.94,16.53,11.24,27.11,11.24v-0.01 l0.08,0v0.01c3.7,0,7.39-0.54,10.93-1.59v0c1.95-0.58,3.87-1.33,5.71-2.22c9.39-4.54,16.65-12.8,19.87-22.87l0.43-1.33l23.61,0 l-0.47,2.3l-0.01,0.06v0.01c-0.81,3.84-2.01,7.62-3.54,11.24v0.01c-1.5,3.55-3.37,6.98-5.52,10.19 c-11.02,16.43-29.78,27.26-51.05,27.26h-0.02v-0.01c-16.96,0-32.33-6.88-43.43-17.99v-0.01C6.89,93.77,0.02,78.42,0.01,61.47 l-0.01,0v-0.05l0.01,0c0-16.96,6.88-32.32,18-43.43l0,0C29.11,6.89,44.46,0.02,61.41,0.01V0l0.06,0v0.01 c8.71,0,17.01,1.83,24.51,5.1c1.21,0.53,2.43,1.1,3.6,1.71c5.48,2.83,10.47,6.46,14.83,10.74l9.61-9.61l3.27-3.27V9.3L117.31,9.3 L117.31,9.3z"/></svg>';
  var ICON_DICE = '<svg viewBox="0 0 118.91 122.88" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M6.41,23.43l49.53,20.15c1.57,0.64,4.17,1.04,5.74,0.4l52.42-21.41c1.57-0.64-0.02-3.49-1.62-4.05L59.62,0 c-0.4-0.14-10.33,3.48-11.72,3.97L4.79,19.38C3.12,19.97,4.26,22.55,6.41,23.43L6.41,23.43z M116.87,94.34l-51.73,28.06 c-1.49,0.81-3.56,0.69-3.56-1.01l-0.01-66.03c0-1.7,0.14-3.36,1.7-4.03l51.92-22.12c1.56-0.66,3.73-0.07,3.72,1.62l-0.34,59.48 C118.56,92,118.36,93.53,116.87,94.34L116.87,94.34z M104.99,71.09c3.52,1.5,4.55,6.77,2.28,11.78c-2.26,5-6.96,7.84-10.48,6.34 c-3.52-1.5-4.55-6.77-2.28-11.78C96.78,72.43,101.47,69.59,104.99,71.09L104.99,71.09z M86.22,57.28c3.65,1.55,4.7,7.01,2.36,12.19 c-2.34,5.18-7.2,8.12-10.85,6.57c-3.65-1.55-4.7-7.01-2.36-12.19C77.71,58.66,82.57,55.72,86.22,57.28L86.22,57.28z M1.81,93.89 l51.26,27.75c1.49,0.81,3.56,0.69,3.56-1.01l0.01-65.42c0-1.7-0.14-3.36-1.7-4.03L3.72,29.22C2.16,28.55,0,29.15,0,30.85 l0.11,59.02C0.11,91.56,0.32,93.08,1.81,93.89L1.81,93.89z M6.91,75.74c3.21-2.04,7.99,0.29,10.66,5.2s2.24,10.56-0.97,12.6 c-3.21,2.04-7.99-0.29-10.66-5.2C3.27,83.42,3.7,77.78,6.91,75.74L6.91,75.74z M22.06,64.37c3.4-2.06,8.45,0.29,11.28,5.26 c2.83,4.97,2.38,10.67-1.02,12.73c-3.4,2.06-8.45-0.29-11.28-5.26C18.2,72.14,18.66,66.44,22.06,64.37L22.06,64.37z M38.12,52.37 c3.42-2.07,8.51,0.29,11.36,5.26c2.85,4.97,2.39,10.68-1.03,12.74c-3.42,2.07-8.51-0.29-11.36-5.26 C34.24,60.14,34.7,54.44,38.12,52.37L38.12,52.37z M59.16,15.48c6.04,0,10.93,2.34,10.93,5.22c0,2.88-4.89,5.22-10.93,5.22 c-6.03,0-10.93-2.34-10.93-5.22C48.23,17.82,53.13,15.48,59.16,15.48L59.16,15.48z"/></svg>';
  function iconLabel(icon, text) { return [el("span", { html: icon }), document.createTextNode(" " + text)]; }

  function rollGroupsSection(ch) {
    var style = DICE_STYLES[_diceStyle] || DICE_STYLES.neon;
    var groups = ch.rollGroups || [];
    var full = groups.length >= ROLL_GROUP_CAP;
    var head = el("div.row.wrap", { style: { gap: "10px", alignItems: "center", margin: "16px 0 4px" } }, [
      el("div.section-title", { style: { margin: 0, flex: 1, minWidth: "200px" } }, [document.createTextNode("Dice Roll Groups (4d6, drop the lowest)"), el("span.line")]),
      el("span.chip", { style: { color: full ? "var(--gold)" : "var(--text3)", borderColor: full ? "var(--gold)" : "var(--border2)" },
        text: groups.length + " / " + ROLL_GROUP_CAP }),
      /* The button stays live at the cap rather than going disabled, because a dead button
         explains nothing: the press is what earns the sentence telling you to delete one. */
      el("button.btn.sm.primary", { title: full ? "The bank is full; delete a group to roll another" : "Throw 6 × 4d6 into a new banked group",
        onclick: function () {
          if ((store.active().rollGroups || []).length >= ROLL_GROUP_CAP) {
            toast("That is all " + ROLL_GROUP_CAP + " groups. Delete one before rolling another.");
            return;
          }
          var g = newRollGroup();
          _animGroup = g.id;
          store.update(function (c) { c.rollGroups = c.rollGroups || []; c.rollGroups.unshift(g); });
          // the mark compares groups, so it waits for the new one's dice the way the matrix does
          animateDiceRoll(g, function () { EN.app.render(); });
          _animGroup = null;
        } }, iconLabel(ICON_DICE, "ROLL GROUP"))
    ]);
    var body = [head,
      el("p.help", { style: { marginBottom: "8px" }, text: "Bank up to " + ROLL_GROUP_CAP + " roll groups, assign each value to an Attribute, then apply one group to your scores."
        + (groups.length > 1 ? " ▲ marks the strongest group banked, on the same rule the matrix uses: highest total, ties to the one with more scores above 10." : "") })];
    if (!groups.length) body.push(el("div.muted-box", { text: "No banked rolls yet; hit ROLL GROUP to throw 6 × 4d6." }));
    // no mark over spinning dice, and none at all until there is something to compare against
    var top = _animGroup ? null : bestRollGroup(groups);
    groups.forEach(function (g) { body.push(rollGroupBox(ch, g, style, top && top.id === g.id ? top : null)); });
    return el("div", null, body);
  }

  function rollGroupBox(ch, g, style, top) {
    var animating = g.id === _animGroup;
    var assignedKeys = g.assign.filter(Boolean);
    var complete = assignedKeys.length === 6;
    var slots = g.slots.map(function (slot, i) {
      var total = slotTotal(slot);
      var drop = droppedIndex(slot.dice);
      var dice = slot.dice.map(function (v, di) {
        return el("span.die" + (animating ? ".rolling" : (di === drop ? ".dropped" : "")), {
          dataset: animating ? { die: "1", final: String(v), dropped: di === drop ? "1" : "" } : null,
          style: { color: style.color, borderColor: style.color },
          text: animating ? "?" : String(v)
        });
      });
      var sel = el("select", { style: { marginTop: "6px", padding: "3px 24px 3px 6px", fontSize: "12px" },
        onchange: function (e) { store.update(function (c) { var gg = (c.rollGroups || []).find(function (x) { return x.id === g.id; }); if (gg) gg.assign[i] = e.target.value || null; }); } },
        [el("option", { value: "", text: "-" })].concat(R.attributes.map(function (a) {
          var used = g.assign.indexOf(a.key) !== -1 && g.assign[i] !== a.key;
          return el("option", { value: a.key, selected: g.assign[i] === a.key, disabled: used, text: a.abbr });
        })));
      return el("div.roll-slot", null, [
        el("div.roll-total", { dataset: animating ? { tot: "1", final: String(total) } : null, style: { color: style.color }, text: animating ? "··" : String(total) }),
        el("div", { style: { margin: "5px 0 0" } }, dice),
        sel
      ]);
    });
    return el("div.roll-group", { dataset: { rg: g.id }, style: top ? { borderColor: "var(--gold)" } : null }, [
      el("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(96px, 1fr))", gap: "8px" } }, slots),
      el("div.row.wrap", { style: { gap: "8px", marginTop: "10px", justifyContent: "flex-end" } }, [
        top ? el("span.chip", { style: { marginRight: "auto", color: "var(--gold)", borderColor: "var(--gold)" },
          title: "The strongest group banked: " + top.sum + " total, " + top.above + " of six above 10"
            + (top.tied ? ". Tied outright with " + top.tied + " other group" + (top.tied > 1 ? "s" : "") : "")
            + ". The biggest total is not always the array you want, so read the spread before applying it.",
          text: "▲ HIGHEST · " + top.sum }) : null,
        el("button.btn.sm", { onclick: function () { store.update(function (c) { var gg = (c.rollGroups || []).find(function (x) { return x.id === g.id; }); if (gg) gg.assign = [null, null, null, null, null, null]; }); } }, "RESET"),
        el("button.btn.sm.danger", { onclick: function () { store.update(function (c) { c.rollGroups = (c.rollGroups || []).filter(function (x) { return x.id !== g.id; }); }); } }, "✕ DELETE"),
        el("button.btn.sm" + (complete ? ".primary" : ""), { disabled: !complete, title: complete ? "Set your six scores from this group" : "Assign all six values first",
          onclick: function () {
            store.update(function (c) { g.assign.forEach(function (a, i) { if (a) c.attributes[a] = slotTotal(g.slots[i]); }); });
            toast("Roll group applied to attributes.");
          } }, "APPLY SCORES")
      ])
    ]);
  }

  // brief scramble animation: dice flicker random faces, then settle on the real roll
  // `done` fires once the last total has settled. The banked groups do not pass one; the
  // Overclocked matrix does, because its highest-line mark must not appear over spinning dice.
  function animateDiceRoll(g, done) {
    if (EN.w98 && EN.w98.diceHold) { try { EN.w98.diceHold(); } catch (e) {} }
    var root = document.querySelector('[data-rg="' + g.id + '"]');
    if (!root) return;
    var dice = [].slice.call(root.querySelectorAll("[data-die]"));
    var totals = [].slice.call(root.querySelectorAll("[data-tot]"));
    var t = 0, dur = 700;
    var timer = setInterval(function () {
      t += 50;
      dice.forEach(function (d, i) {
        if (!d.isConnected) return;
        if (t < dur - (dice.length - i) * 4) { d.textContent = String(1 + Math.floor(Math.random() * 6)); return; }
        d.textContent = d.dataset.final;
        if (d.classList.contains("rolling")) {
          d.classList.remove("rolling");
          if (d.dataset.dropped) d.classList.add("dropped");
        }
      });
      totals.forEach(function (n) { if (n.isConnected && t < dur) n.textContent = String(3 + Math.floor(Math.random() * 16)); });
      if (t >= dur) {
        clearInterval(timer);
        totals.forEach(function (n) { if (n.isConnected) n.textContent = n.dataset.final; });
        if (done) done();
      }
    }, 50);
  }

  /* ---- Overclocked Array: 36 scores in a 6x6 matrix; the player takes one
     full row, column, or (table rule) main diagonal as their final array.
     Each cell is its own 4d6-drop-lowest roll, reusing the Manual/Roll dice,
     colors, and scramble animation. Individual cells are never selectable;
     the row/column/diagonal header buttons pick whole lines only. ---- */
  function ocLineIndices(kind, index) {
    var out = [], i;
    if (kind === "row") { for (i = 0; i < 6; i++) out.push(index * 6 + i); }
    else if (kind === "col") { for (i = 0; i < 6; i++) out.push(i * 6 + index); }
    else if (kind === "d1") { for (i = 0; i < 6; i++) out.push(i * 6 + i); }             // ↘ top-left to bottom-right
    else if (kind === "d2") { for (i = 0; i < 6; i++) out.push(i * 6 + (5 - i)); }       // ↙ top-right to bottom-left
    return out;
  }
  function ocPickTotals(ch) {
    var oc = ch.overclocked || {};
    if (!oc.pick || (oc.grid || []).length !== 36) return null;
    if ((oc.pick.kind === "d1" || oc.pick.kind === "d2") && !oc.allowDiagonals) return null;
    // a hand-edited/imported pick or grid must never crash the render or
    // yield a truthy-but-empty pool: unknown kinds and malformed slots read
    // as "no line picked" (migrate() also nulls out-of-range picks)
    var idx = ocLineIndices(oc.pick.kind, oc.pick.index);
    if (idx.length !== 6) return null;
    var totals = [];
    for (var i = 0; i < 6; i++) {
      var slot = oc.grid[idx[i]];
      if (!slot || !Array.isArray(slot.dice) || slot.dice.length !== 4) return null;
      totals.push(slotTotal(slot));
    }
    return totals;
  }
  function ocLineLabel(kind, index) {
    return kind === "row" ? "R" + (index + 1) : kind === "col" ? "C" + (index + 1) : kind === "d1" ? "⤡" : "⤢";
  }
  /* The single strongest line on the board, marked on its header so the eye has somewhere to
     start. Only lines that can actually be TAKEN are weighed, so a diagonal never wins while the
     table rule is off, and the mark moves the moment that rule is toggled.

     Exactly one line is ever marked, and sums tie often on a board this size. The table's rule
     breaks them: most scores above 10 takes it, 10 being the baseline every attribute starts at,
     so the line that raises the most of them wins. Should that tie too, the first line in this
     order takes it, rows then columns then diagonals, which is arbitrary but fixed, so the mark
     never wanders on its own between renders.

     Neither tie is swallowed. A line that only won on the tie-break says so in its tooltip, and
     one that is still tied after both names the line it is level with, because a lone ▲ on R1
     while C6 is worth exactly as much would be a quiet lie.

     Malformed slots are skipped the way ocPickTotals skips them, since a hand-edited or imported
     record must not take the render down. */
  function ocBestLine(oc) {
    var out = { key: null, sum: 0, above: 0, tied: [], brokeOver: [] };
    if ((oc.grid || []).length !== 36) return out;
    var kinds = [["row", 6], ["col", 6]];
    if (oc.allowDiagonals) { kinds.push(["d1", 1], ["d2", 1]); }
    // measure every line first, choose second: comparing as we go meant unwinding earlier ties
    // when a later line broke them, which is exactly the kind of bookkeeping that hides a bug
    var lines = [];
    kinds.forEach(function (k) {
      for (var n = 0; n < k[1]; n++) {
        var st = sixStats(ocLineIndices(k[0], n).map(function (i) { return oc.grid[i]; }));
        if (st) lines.push({ key: k[0] + ":" + n, label: ocLineLabel(k[0], n), sum: st.sum, above: st.above });
      }
    });
    if (!lines.length) return out;
    // strictly better only, so an equal line never displaces the earlier one and the order above
    // (rows, columns, diagonals) settles anything the table's rule cannot
    var top = lines[0];
    lines.forEach(function (l) { if (l.sum > top.sum || (l.sum === top.sum && l.above > top.above)) top = l; });
    out.key = top.key; out.sum = top.sum; out.above = top.above;
    lines.forEach(function (l) {
      if (l.key === top.key || l.sum !== top.sum) return;
      if (l.above === top.above) out.tied.push(l.label);
      else out.brokeOver.push(l.label);
    });
    return out;
  }
  // picking a different line (or clearing one) resets any values already
  // assigned to attributes, since the pool of six changes underneath them
  function ocClearAssignments(c) {
    Object.keys(c.arrayAssign || {}).forEach(function (k) { c.attributes[k] = 10; });
    c.arrayAssign = {};
  }
  function ocSetPick(ch, kind, index) {
    store.update(function (c) {
      var oc = c.overclocked;
      var same = oc.pick && oc.pick.kind === kind && oc.pick.index === index;
      oc.pick = same ? null : { kind: kind, index: index };
      ocClearAssignments(c);
    });
  }
  function ocRoll() {
    var slots = []; for (var i = 0; i < 36; i++) slots.push({ dice: roll4d6() });
    var id = "oc_" + Math.random().toString(36).slice(2, 9);
    _animGroup = id;
    store.update(function (c) {
      c.overclocked.grid = slots;
      c.overclocked.rollId = id;
      c.overclocked.pick = null;
      ocClearAssignments(c);
    });
    /* The mark waits for the dice. Nothing re-renders while the scramble runs (it mutates the
       cells in place), so the settle is the cue: _animGroup is already back to null by then, and
       the render it asks for is the first one that knows which line won. */
    animateDiceRoll({ id: id }, function () { EN.app.render(); });
    _animGroup = null;
  }
  /* The live matrix's pip updater, replaced on every render. Registered once here rather than per
     render, since turning a phone can take the matrix from overflowing to fitting and back, and a
     pip pointing at nothing is worse than no pip. A stale reference just measures a detached node. */
  var _ocFit = null;
  window.addEventListener("resize", function () { if (_ocFit) _ocFit(); });

  function overclockedSection(ch) {
    var style = DICE_STYLES[_diceStyle] || DICE_STYLES.neon;
    var oc = ch.overclocked || { grid: [], pick: null, allowDiagonals: false };
    var hasGrid = (oc.grid || []).length === 36;
    var animating = hasGrid && oc.rollId && oc.rollId === _animGroup;
    var pickedIdx = {};
    if (oc.pick && hasGrid && !((oc.pick.kind === "d1" || oc.pick.kind === "d2") && !oc.allowDiagonals)) {
      ocLineIndices(oc.pick.kind, oc.pick.index).forEach(function (i) { pickedIdx[i] = true; });
    }
    var head = el("div.row.wrap", { style: { gap: "10px", alignItems: "center", margin: "16px 0 4px" } }, [
      el("div.section-title", { style: { margin: 0, flex: 1, minWidth: "220px" } }, [document.createTextNode("Overclocked Array (6 × 6 matrix · 4d6, drop the lowest)"), el("span.line")]),
      el("button.btn.sm", { title: "Table rule: the two main diagonals become valid picks. Rows and columns are always valid.",
        style: { color: oc.allowDiagonals ? "var(--gold)" : "var(--text4)", borderColor: oc.allowDiagonals ? "var(--gold)" : "var(--border)" },
        onclick: function () {
          store.update(function (c) {
            var o = c.overclocked;
            o.allowDiagonals = !o.allowDiagonals;
            if (!o.allowDiagonals && o.pick && (o.pick.kind === "d1" || o.pick.kind === "d2")) { o.pick = null; ocClearAssignments(c); }
          });
        } }, (oc.allowDiagonals ? "✓ " : "") + "DIAGONALS: TABLE RULE"),
      el("button.btn.sm.primary", { title: hasGrid ? "Clear this matrix and roll a fresh 36" : "Roll 36 scores (6 × 6, each 4d6 drop the lowest)",
        // two gestures, two marks: the dice for the first throw, the redo arrow for doing it again
        onclick: ocRoll }, hasGrid ? iconLabel(ICON_REDO, "REROLL MATRIX") : iconLabel(ICON_DICE, "ROLL 36"))
    ]);
    var body = [head,
      el("p.help", { style: { marginBottom: "8px" }, text: "Choose one COMPLETE line as your final six-score array: click a row (R) or column (C) header" + (oc.allowDiagonals ? ", or a diagonal (⤡ ⤢)" : "") + ". Individual scores can't be cherry-picked. Rows and columns are always valid; diagonals may be enabled by table preference." + (hasGrid ? " ▲ marks the highest-scoring line on offer, ties going to the line with more scores above 10; the biggest total is not always the array you want, so read the spread before taking it." : "") })];
    if (!hasGrid) {
      body.push(el("div.muted-box", { text: "No matrix yet; hit ROLL 36 to throw 36 × 4d6 into the grid." }));
      return el("div", null, body);
    }
    /* No mark over spinning dice: the answer is not knowable to the player yet, and gold arriving
       on a line whose numbers are still scrambling reads as a glitch rather than as a result. */
    var best = animating ? { key: null, sum: 0, above: 0, tied: [], brokeOver: [] } : ocBestLine(oc);
    var bestIdx = {};
    if (best.key) {
      var bk = best.key.split(":");
      ocLineIndices(bk[0], Number(bk[1])).forEach(function (i) { bestIdx[i] = true; });
    }
    function lineBtn(kind, index, label, title) {
      var on = oc.pick && oc.pick.kind === kind && oc.pick.index === index;
      var top = best.key === kind + ":" + index;
      // gold only while unpicked: a selected line already wears .primary, and colouring it twice
      // would leave the strongest line looking unlike every other selected line
      var st = { minWidth: "34px", padding: "3px 6px", fontSize: "10px" };
      if (top && !on) { st.color = "var(--gold)"; st.borderColor = "var(--gold)"; }
      return el("button.btn.sm" + (on ? ".primary" : ""),
        { title: title + (top ? " · highest total on the board at " + best.sum
              + (best.brokeOver.length ? ", level with " + best.brokeOver.join(" and ") + " on total and taken on " + best.above + " scores above 10" : "")
              + (best.tied.length ? ", tied outright with " + best.tied.join(" and ") : "") : "")
            + (on ? " (selected; click to clear)" : ""),
          style: st,
          onclick: function () { ocSetPick(ch, kind, index); } }, (on ? "● " : "") + (top ? "▲" : "") + label);
    }
    function spacer() { return el("div"); }
    var cells = [];
    // header row: D1 corner, C1..C6, D2 corner
    cells.push(oc.allowDiagonals ? lineBtn("d1", 0, "⤡", "Main diagonal, top-left to bottom-right") : spacer());
    for (var cI = 0; cI < 6; cI++) cells.push(lineBtn("col", cI, "C" + (cI + 1), "Take column " + (cI + 1) + " as your array"));
    cells.push(oc.allowDiagonals ? lineBtn("d2", 0, "⤢", "Main diagonal, top-right to bottom-left") : spacer());
    // data rows: R label + 6 cells + trailing spacer
    oc.grid.forEach(function (slot, i) {
      var r = Math.floor(i / 6);
      if (i % 6 === 0) cells.push(lineBtn("row", r, "R" + (r + 1), "Take row " + (r + 1) + " as your array"));
      var total = slotTotal(slot), drop = droppedIndex(slot.dice);
      var inPick = !!pickedIdx[i];
      // the strongest line's own cells, but only until something is picked: after that the pick
      // owns the accent and everything else is dimmed anyway, so a second highlight is just noise
      var inTop = !oc.pick && !!bestIdx[i];
      var dice = slot.dice.map(function (v, di) {
        return el("span.die" + (animating ? ".rolling" : (di === drop ? ".dropped" : "")), {
          dataset: animating ? { die: "1", final: String(v), dropped: di === drop ? "1" : "" } : null,
          style: { color: style.color, borderColor: style.color, width: "13px", height: "13px", fontSize: "8.5px", margin: "0 .5px" },
          text: animating ? "?" : String(v)
        });
      });
      cells.push(el("div.roll-slot", { style: { padding: "6px 4px 5px",
          borderColor: inPick ? "var(--accent)" : inTop ? "var(--gold)" : "var(--border)",
          boxShadow: inPick ? "0 0 9px var(--accent)" : "none", opacity: oc.pick && !inPick ? .45 : 1 } }, [
        el("div.roll-total", { dataset: animating ? { tot: "1", final: String(total) } : null,
          style: { color: inPick ? "var(--accent)" : style.color, fontSize: "19px" }, text: animating ? "··" : String(total) }),
        el("div", { style: { margin: "3px 0 0" } }, dice)
      ]));
      if (i % 6 === 5) cells.push(spacer());
    });
    /* On a phone the matrix is wider than the screen and scrolls sideways, and nothing about it
       said so. These two pips do, in the swipe indicator's vocabulary, and they report the
       scroller's actual position rather than just "this scrolls": no pip at an end already
       reached. data-rg stays on the scroller itself, since animateDiceRoll looks the grid up by
       that attribute and then queries its descendants. */
    var ocGrid = el("div", { dataset: { rg: oc.rollId || "oc" },
      style: { display: "grid", gridTemplateColumns: "auto repeat(6, 1fr) auto", gap: "6px", alignItems: "center", justifyItems: "stretch" },
      onscroll: function () { ocFitPips(); } }, cells);
    var pipL = el("span.oc-pip.oc-pip-l", { text: "«" });
    var pipR = el("span.oc-pip.oc-pip-r", { text: "»" });
    /* Overflow alone is not the question, being able to DO anything about it is. Classic and '98
       let the columns squeeze instead of scrolling, and still measure a few pixels wider than the
       box from layout rounding, which was enough to light a pip pointing at nothing. So this asks
       what swipe.js asks before it yields a drag: is this thing actually scrollable, and is there
       real room left in that direction. */
    function ocFitPips() {
      var ox = "";
      try { ox = window.getComputedStyle(ocGrid).overflowX; } catch (e) {}
      var scrollable = ox === "auto" || ox === "scroll" || ox === "overlay";
      var slack = scrollable ? ocGrid.scrollWidth - ocGrid.clientWidth : 0;
      var at = ocGrid.scrollLeft;
      pipL.classList.toggle("on", slack > 4 && at > 4);
      pipR.classList.toggle("on", slack > 4 && at < slack - 4);
    }
    /* Measurable only once the view is mounted: el() builds detached nodes, where every width is
       zero. The grid is rebuilt every render and its scrollLeft starts at 0, so the first answer
       is always "there is more to the right", if it overflows at all. */
    _ocFit = ocFitPips;
    setTimeout(ocFitPips, 0);
    body.push(el("div.oc-scroll", null, [ocGrid, pipL, pipR]));
    var picked = ocPickTotals(ch);
    if (picked) {
      var pickName = oc.pick.kind === "row" ? "Row " + (oc.pick.index + 1) : oc.pick.kind === "col" ? "Column " + (oc.pick.index + 1) : oc.pick.kind === "d1" ? "Diagonal ⤡" : "Diagonal ⤢";
      body.push(el("div.row.wrap", { style: { gap: "8px", alignItems: "center", marginTop: "10px" } },
        [el("span.mono", { style: { fontSize: "10px", color: "var(--accent)", letterSpacing: ".1em" }, text: "FINAL ARRAY · " + pickName.toUpperCase() })]
        .concat(picked.map(function (v) { return el("span.chip.on", { text: String(v) }); }))
        .concat([el("span.help", { style: { margin: 0 }, text: "Assign each value to an Attribute with the dropdowns above." })])));
    }
    return el("div", null, body);
  }

  // Features selectable AT CREATION (Species tab) vs unlockable via Evolution (Advance tab)
  function creationFeatures(lin) {
    var set = (R.lineageCreationFeatures && R.lineageCreationFeatures[lin.key]) || null;
    if (!set) return lin.features || [];
    return (lin.features || []).filter(function (f) { return set.indexOf(f.name) !== -1; });
  }
  function evolutionFeatures(lin) {
    return (lin.features || []).filter(function (f) { return f.evolution !== false; });
  }

  /* ---------- STEP 3: SPECIES ---------- */
  function stepSpecies(ch) {
    var sp = eng.getSpecies(ch.species);
    var lin = eng.getLineage(ch.species, ch.lineage);
    var blocks = [];
    /* SPECIES AND LINEAGE LOCK AT FILING (author, 24 October 2026). Once a character has been
       through Submit & File (meta.filedAt), its species and lineage no longer change, with Edit
       freely on or off: a different species means a new character. It also closes the back door
       to the creation Lineage feature, which a species or lineage change used to clear and so
       reopen. Before filing every card stays open. The guard sits in the click handlers AND in
       the store.update callbacks (re-read off the live record), so a stale card cannot write. */
    var speciesLocked = isFiled(ch);
    var lockReason = "Filed: a different species means a new character.";

    blocks.push(EN.ui.sectionTitle("Choose a Species"));
    if (speciesLocked) blocks.push(el("p.help", { dataset: { speciesLock: "1" }, style: { margin: "0 0 8px", color: "var(--text3)" }, text: lockReason + " Species and lineage are settled once you Submit & File." }));
    blocks.push(el("div.card-grid", { dataset: { tour: "species-cards" } }, (EN.species || []).map(function (s) {
      return el("div.opt-card" + (ch.species === s.key ? ".sel" : ""), {
        dataset: speciesLocked ? { locked: "1" } : {}, title: speciesLocked ? lockReason : "",
        style: speciesLocked ? { cursor: "default", opacity: ch.species === s.key ? "1" : ".55" } : {},
        onclick: function () { if (speciesLocked) return; store.update(function (c) { if (isFiled(c)) return; if (c.species !== s.key) { c.species = s.key; c.lineage = null; c.lineageFeatures = []; c.size = null; c.speciesLanguage = null;
          // a learned tongue that is now the species' own (Root-code for a new Verdine) comes off, refunding its TP
          c.languages = (c.languages || []).filter(function (x) { return !(x && x.kind && x.kind === s.key); }); } }); }
      }, [
        el("span.check", { text: "◉ ONLINE" }),
        el("h4", { text: s.name }),
        el("div.sub", { text: (s.lineages || []).filter(function (l) { return offered("lineage", l.key, ch.lineage); })
          .map(function (l) { return l.name + heldText("lineage", l.key); }).join(" · ") }),
        el("p", { text: s.blurb || "" })
      ]);
    })));

    if (sp) {
      blocks.push(el("div", { style: { height: "18px" } }));
      blocks.push(EN.ui.sectionTitle(sp.name + " · Species Traits"));
      var t = sp.traits || {};
      blocks.push(el("div", { dataset: { tour: "species-traits" } }, [
        // the Size category comes from rules.js so there is one source of truth;
        // species.js carries only the height sentence, so the label prints once,
        // as the book has it: "Small to Medium: Humans range from 3 to 7 feet tall."
        sizeRow(ch, lin, ((R.speciesSizeDisplay || {})[sp.key] ? (R.speciesSizeDisplay[sp.key] + (t.size ? ": " + t.size : "")) : t.size)),
        traitLine("Languages", t.languages),
        languagePicker(ch),
        t.coreTrait ? feature(t.coreTrait.name, t.coreTrait.text, "species", "Core Trait") : null,
        t.secondaryTrait ? feature(t.secondaryTrait.name, t.secondaryTrait.text, "species", "Secondary Trait") : null
      ]));

      blocks.push(el("div", { style: { height: "18px" } }));
      /* 23 Oct: "Lineage sections no longer open with a one-line summary", so the card is the
         name alone. The lineage `description` stays in species.js; nothing renders it. */
      blocks.push(EN.ui.sectionTitle("Choose a Lineage"));
      if (speciesLocked) blocks.push(el("p.help", { dataset: { lineageLock: "1" }, style: { margin: "0 0 8px", color: "var(--text3)" }, text: "Filed: the lineage is settled with the species." }));
      blocks.push(el("div.card-grid", null, (sp.lineages || []).filter(function (l) { return offered("lineage", l.key, ch.lineage); }).map(function (l) {
        return el("div.opt-card" + (ch.lineage === l.key ? ".sel" : ""), {
          dataset: speciesLocked ? { locked: "1" } : {}, title: speciesLocked ? lockReason : "",
          style: speciesLocked ? { cursor: "default", opacity: ch.lineage === l.key ? "1" : ".55" } : {},
          onclick: function () { if (speciesLocked) return; store.update(function (c) { if (isFiled(c)) return; if (c.lineage !== l.key) { c.lineage = l.key; c.lineageFeatures = []; c.size = null; c.heightFt = null; } }); }
        }, [el("span.check", { text: "◉" }), el("h4", null, [document.createTextNode(l.name), heldTag("lineage", l.key)])]);
      })));
      if (!speciesLocked) blocks.push(companionPointer("lineage", sp.key));
    }

    if (lin) {
      blocks.push(el("div", { style: { height: "18px" } }));
      blocks.push(EN.ui.sectionTitle("Lineage Feature, choose one"));
      if (lin.featuresNote) blocks.push(el("p.help", { style: { marginBottom: "8px" }, text: lin.featuresNote }));
      var chosen = ch.lineageFeatures || [];
      /* The Lineage feature picked at creation is not one "gained this way" (a Lineage Talent or
         the Awakening Milestone), so it is not retrained: once filed it is locked, with Edit
         freely on or off (author, 24 October 2026). Before filing it stays open. */
      var creationLocked = isFiled(ch) && chosen.length > 0;
      if (creationLocked) blocks.push(el("p.help", { style: { margin: "0 0 8px", color: "var(--text3)" }, text: "Picked at creation and settled when filed. The Lineage feature you start with is not retrained; Lineage Evolutions on the Advance step are." }));
      blocks.push(el("div", { dataset: { tour: "lineage-features" } }, creationFeatures(lin).map(function (f) {
        var on = chosen.indexOf(f.name) !== -1;
        return el("div.feature.lineage", { dataset: creationLocked ? { locked: "1" } : {}, style: { cursor: creationLocked ? "default" : "pointer", opacity: on ? "1" : ".82", borderLeftColor: on ? "var(--gold)" : "var(--border2)" },
          onclick: function () { if (creationLocked) return; store.update(function (c) { c.lineageFeatures = on ? [] : [f.name]; }); } }, [
          el("h4", null, [document.createTextNode(f.name), el("span.src", { text: on ? (creationLocked ? "● SETTLED" : "● SELECTED") : (creationLocked ? "" : "○ select") })]),
          el("p", { text: f.text })
        ]);
      })));
      blocks.push(el("p.help", { style: { marginTop: "8px" }, text: "Pick one now. Through Lineage Evolution (Advance step) you unlock more of your Lineage's Additive Features, and that pool also includes the core features in your Species chapter that you passed on at character creation." }));
    }
    return el("div", null, blocks);
  }
  /* LANGUAGES on the Species step (the Languages handoff, 31 Oct 2026). Humans choose one of four tongues,
     required before filing, and settled once filed (a filed Human who never picked can still pick here).
     A Chimera or an Outsider can name their dialect (optional). Verdine and Clankers need nothing: their
     tongue is fixed and derived (engine.languages). */
  function languagePicker(ch, opts) {
    opts = opts || {};
    var L = R.languages || {}, s = (L.species || {})[ch.species];
    if (!s) return null;
    if (s.choose) {
      var picked = ch.speciesLanguage, locked = isFiled(ch) && !eng.speciesLanguageOwed(ch);
      return el("div.lang-pick", { style: { margin: "4px 0 12px" } }, [
        opts.noIntro ? null : el("p.help", { style: { margin: "0 0 6px" }, text: L.speciesText || "" }),
        locked ? el("p.help", { style: { margin: "0 0 6px", color: "var(--text3)" }, text: "Picked at creation and settled when filed." }) : null
      ].concat((L.human || []).map(function (h) {
        var on = picked === h.name;
        // already learned with a TP or in Downtime: not offered again as the species tongue (refund it first)
        var learned = !on && eng.learnedLanguages(ch).some(function (x) { return String(x.name || "").trim().toLowerCase() === h.name.toLowerCase(); });
        return el("div.feature.lang-opt", { dataset: learned ? { lang: h.name, learned: "1" } : { lang: h.name }, title: learned ? "Already learned (Advance step, Languages). Refund it there to take it as your species tongue." : "",
          style: { cursor: locked || learned ? "default" : "pointer", opacity: on ? "1" : learned ? ".5" : ".82", borderLeftColor: on ? "var(--gold)" : "var(--border2)" },
          onclick: function () { if (locked || learned) return; store.update(function (c) { if (isFiled(c) && !eng.speciesLanguageOwed(c) && c.speciesLanguage) return; c.speciesLanguage = on ? null : h.name; if (c.meta) delete c.meta.languagePromptSeen; }); } }, [
          el("h4", null, [document.createTextNode(h.name), el("span.src", { text: on ? (locked ? "● SETTLED" : "● SELECTED") : (locked ? "" : "○ select") })]),
          el("p", { text: h.text })
        ]);
      })));
    }
    if (s.dialect) {
      return el("div.lang-pick", { style: { margin: "4px 0 12px" } }, [
        el("label.fl", { text: "Name your " + (s.label || "dialect").toLowerCase() + " (optional)" }),
        el("input.lang-dialect", { type: "text", value: ch.speciesLanguage || "", placeholder: s.label || "Dialect",
          oninput: function (e) { var v = e.target.value; store.update(function (c) { c.speciesLanguage = v; }, { silent: true }); } })
      ]);
    }
    return null;
  }
  function traitLine(label, val) {
    if (!val) return null;
    return el("div", { style: { marginBottom: "8px" } }, [el("span.chip", { text: label }), el("span", { style: { marginLeft: "10px", color: "var(--text2)", fontSize: "14px" }, text: val })]);
  }
  // effective Size: derived from the chosen height, with a stored
  // ch.size honoured as a fallback for characters built before heights existed
  function effectiveSize(ch) {
    var h = eng.lineageHeightFt(ch);
    if (h != null) return eng.sizeFromHeightFt(h);
    var opts = ch.lineage && R.lineageSize ? R.lineageSize[ch.lineage] : null;
    // no height and no legal legacy pick means no Size; never invent one
    return (ch.size && opts && opts.indexOf(ch.size) !== -1) ? ch.size : null;
  }
  /* Size is derived, never picked: the player chooses a height inside their
     Lineage's printed range and the band decides the category. Harbingers have
     no variance (every one is exactly 6 ft), so their picker is locked. */
  /* The species' printed Size line stays on the page once a lineage is chosen (and with C2 a
     one-lineage species has one at once), and the lineage's height and Size picker sits under
     it, so the book line still prints exactly once. */
  function sizeRow(ch, lin, speciesDesc) {
    if (!lin) return traitLine("Size", speciesDesc);   // species-level flavor before a lineage is picked
    return el("div", null, [traitLine("Size", speciesDesc), heightSizeRow(ch, lin)]);
  }
  function heightSizeRow(ch, lin) {
    var band = (R.lineageHeight || {})[lin.key];
    var current = effectiveSize(ch);
    var kids = [el("span.chip", { text: "Your Size" }), solidChip(current || "choose a height", "var(--accent)"), EN.ui.ruleChip("ref-size")];
    if (!band) return el("div.row.wrap", { dataset: { tour: "species-height" }, style: { gap: "8px", alignItems: "center", marginBottom: "8px" } }, kids);

    var lbl = { fontSize: "10px", color: "var(--text3)", letterSpacing: ".08em" };
    if (band.fixed) {
      kids.push(el("span.mono", { dataset: { heightLock: "1" }, style: { fontSize: "10px", color: "var(--text3)" },
        text: "HEIGHT " + fmtFtIn(band.min) + " (" + ftToCm(band.min) + " cm), locked: every " + lin.name.replace(/s$/, "") + " is exactly " + band.min + " ft" }));
      return el("div.row.wrap", { dataset: { tour: "species-height" }, style: { gap: "8px", alignItems: "center", marginBottom: "8px" } }, kids);
    }
    /* C3: feet and inches, in 1-inch steps, plus a cm field. The record stores decimal feet
       (heightFt = feet + inches / 12), clamped to the lineage's printed range; a cm entry is
       converted and snapped to the nearest inch so all three fields always agree. The Size chip
       above redraws on every change, and a height exactly on a band edge takes the larger Size
       (engine.sizeFromHeightFt). */
    var h = eng.lineageHeightFt(ch);
    var totIn = h == null ? null : Math.round(h * 12);
    var minIn = Math.round(band.min * 12), maxIn = Math.round(band.max * 12);
    function setInches(n) {
      store.update(function (c) {
        if (n == null || isNaN(n)) { c.heightFt = null; return; }
        c.heightFt = eng.clamp(Math.round(n), minIn, maxIn) / 12;
        c.size = null;                       // derived from here on; drop the legacy pick
      });
    }
    var curFt = totIn == null ? null : Math.floor(totIn / 12), curIn = totIn == null ? null : totIn % 12;
    var ftOpts = [el("option", { value: "", text: "ft", selected: curFt == null })];
    for (var f = Math.floor(band.min); f <= Math.floor(band.max); f++) ftOpts.push(el("option", { value: String(f), text: f + " ft", selected: curFt === f }));
    var inOpts = [el("option", { value: "", text: "in", selected: curIn == null })];
    for (var i = 0; i < 12; i++) {
      var inRange = curFt == null || (curFt * 12 + i >= minIn && curFt * 12 + i <= maxIn);
      inOpts.push(el("option", { value: String(i), text: i + " in", selected: curIn === i, disabled: !inRange }));
    }
    kids.push(el("span.mono", { style: lbl, text: "HEIGHT" }));
    kids.push(el("select.mono", { "aria-label": "Height, feet", style: { width: "auto", padding: "4px" },
      onchange: function () {
        if (this.value === "") { setInches(null); return; }
        setInches(Number(this.value) * 12 + (curIn == null ? 0 : curIn));
      } }, ftOpts));
    kids.push(el("select.mono", { "aria-label": "Height, inches", style: { width: "auto", padding: "4px" },
      onchange: function () {
        if (this.value === "") return;
        setInches((curFt == null ? Math.floor(band.min) : curFt) * 12 + Number(this.value));
      } }, inOpts));
    kids.push(el("input.mono", { type: "number", "aria-label": "Height, centimetres", min: String(ftToCm(band.min)), max: String(ftToCm(band.max)), step: "1",
      value: h == null ? "" : String(ftToCm(h)), placeholder: "cm",
      style: { width: "70px", textAlign: "center", padding: "4px" },
      onchange: function () {
        var v = parseFloat(this.value);
        setInches(isNaN(v) ? null : v / 2.54);
      } }));
    kids.push(el("span.mono", { style: { fontSize: "10px", color: "var(--text4)" },
      text: "cm · range " + fmtFtIn(band.min) + " to " + fmtFtIn(band.max) + " (" + ftToCm(band.min) + " to " + ftToCm(band.max) + " cm)" }));
    return el("div.row.wrap", { dataset: { tour: "species-height" }, style: { gap: "8px", alignItems: "center", marginBottom: "8px" } }, kids);
  }
  function ftToCm(ft) { return Math.round(ft * 30.48); }
  function fmtFtIn(ft) { var t = Math.round(ft * 12); return Math.floor(t / 12) + " ft " + (t % 12) + " in"; }

  /* ---------- STEP 4: BACKGROUND ---------- */
  function stepBackground(ch) {
    var bg = eng.getBackground(ch.background);
    var blocks = [EN.ui.sectionTitle("Choose a Background")];
    blocks.push(el("div.card-grid", { dataset: { tour: "background-cards" } }, (EN.backgrounds || []).filter(function (b) { return offered("background", b.key, ch.background); }).map(function (b) {
      return el("div.opt-card" + (ch.background === b.key ? ".sel" : ""), {
        onclick: function () {
          store.update(function (c) { if (c.background !== b.key) { c.background = b.key; c.backgroundSkillChoice = null; c.backgroundProfChoices = []; pruneGrantedFocuses(c); } });
          if (pendingOverlaps(store.active()).length) toast("⚠ Overlapping training with your Class; claim your Free Skill Focus below.");
        }
      }, [
        el("span.check", { text: "◉" }), el("h4", null, [document.createTextNode(b.name), heldTag("background", b.key)]),
        el("div.sub", { text: "Skills: " + (b.skills && b.skills.granted || []).join(", ") }),
        el("p", { text: b.blurb || "" })
      ]);
    })));
    blocks.push(companionPointer("background"));

    if (bg) {
      blocks.push(el("div", { style: { height: "18px" } }));
      blocks.push(EN.ui.panel(bg.name, "BACKGROUND DOSSIER", [
        el("label.fl", { text: "Skills & Proficiencies" }),
        el("p.help", { style: { margin: "0 0 6px" }, text: "Dashed chips are background options; click one to lock in your pick." }),
        el("div", { dataset: { tour: "background-chips" } }, [bgSkillChipRow(ch, bg),
          (bg.proficiencies || []).length ? el("div", null, bg.proficiencies.map(function (p, idx) { return bgProfChipRow(ch, p, idx); })) : null]),
        bg.feature ? feature(bg.feature.name, bg.feature.text, "", "Background Feature") : null,
        bg.contacts ? bgContactsBlock(ch, bg) : null,
        el("div", { dataset: { tour: "background-prompts" } }, [
          bg.personalItem ? infoBlock("Personal Item", bg.personalItem) : null,
          (bg.hooks || []).length ? el("div", { style: { marginTop: "10px" } }, [el("label.fl", { text: "Backstory Hook" })].concat(
            bg.hooks.map(function (h) { return el("p.help", { text: h }); }))) : null])
      ]));
      blocks.push(overlapBox(ch));
    }
    return el("div", null, blocks);
  }
  /* The dossier's Contacts: the Background's own line, then a button to the quick card
     (EN.faceView.bgContactsDialog), which writes the same ch.face.contacts cards the Social
     tab's Contacts shows. The names already given are listed under it. */
  function bgContactsBlock(ch, bg) {
    var FV = EN.faceView || {}, have = FV.bgContactsSummary ? FV.bgContactsSummary(ch) : [];
    var want = FV.bgContactsTarget || 2;
    return el("div", { style: { marginTop: "10px" } }, [
      el("label.fl", { text: "Contacts" }),
      el("p", { style: { color: "var(--text2)", fontSize: "14px" }, text: bg.contacts }),
      have.length ? el("ul.bgct-list", null, have.map(function (c) {
        return el("li", null, [el("span", { style: { fontWeight: 600 }, text: c.name }), c.work ? el("span", { style: { color: "var(--text3)" }, text: " · " + c.work }) : null]);
      })) : null,
      FV.bgContactsDialog ? el("button.btn.sm" + (have.length < want ? ".primary" : ""), { dataset: { bgContact: "open", tour: "background-contacts" },
        onclick: function () { FV.bgContactsDialog(); } },
        have.length ? "✎ EDIT CONTACTS (" + have.length + " of " + want + ")" : "+ ADD YOUR CONTACTS") : null
    ]);
  }
  function infoBlock(label, text) {
    return el("div", { style: { marginTop: "10px" } }, [el("label.fl", { text: label }), el("p", { style: { color: "var(--text2)", fontSize: "14px" }, text: text })]);
  }

  /* ---- Background dossier chip rows (mirrors the class Starting Proficiencies) ---- */
  var GEAR_CHIP_COLORS = { weapons: "var(--ember)", armor: "var(--text2)", tools: "var(--flow)", vehicles: "var(--success)" };
  function gearBucketOf(name) {
    var low = String(name).toLowerCase();
    var buckets = ["weapons", "armor", "tools", "vehicles"];
    for (var i = 0; i < buckets.length; i++) {
      var list = R.gear[buckets[i]] || [];
      for (var j = 0; j < list.length; j++) { if (low.indexOf(list[j].toLowerCase()) !== -1) return buckets[i]; }
    }
    return null;
  }
  function rowLabel(text) {
    return el("span.row-label", { style: { fontFamily: "var(--disp)", fontSize: "10px", letterSpacing: ".14em", textTransform: "uppercase", color: "var(--text3)", minWidth: "62px", flex: "0 0 auto" }, text: text });
  }
  function solidChip(text, color) {
    return el("span.chip", { style: { fontSize: "10.5px", color: color, borderColor: color }, text: text });
  }
  // dup: the option is already granted by the other source (A5); the chip says so and stays pickable
  function pickChip(text, color, on, onPick, dup) {
    var tip = on ? "Selected" : "Click to select " + text;
    return el("span.chip", {
      title: dup ? tip + ". " + DUP_NOTE : tip,
      "aria-label": dup ? text + ". " + DUP_NOTE : null,
      dataset: dup ? { dup: "1" } : {},
      style: { fontSize: "10.5px", color: color, borderColor: color, cursor: "pointer",
               borderStyle: on ? "solid" : "dashed", opacity: on ? 1 : .55,
               boxShadow: on ? "0 0 9px " + color : "none" },
      onclick: onPick
    }, (on ? "✓ " : "") + (dup ? "⊕ " : "") + text);
  }
  // run a pick, then point the player at the aspect prompt if it made a new overlap
  function overlapAwarePick(mut) {
    var before = pendingOverlaps(store.active());
    store.update(mut);
    noteNewOverlaps(before);
  }
  function bgSkillChipRow(ch, bg) {
    var kids = [rowLabel("Skills")], anyDup = false;
    ((bg.skills && bg.skills.granted) || []).forEach(function (n) { kids.push(solidChip(n, "var(--accent)")); });
    if (bg.skills && bg.skills.choose) {
      kids.push(el("span", { style: { fontFamily: "var(--mono)", fontSize: "10px", color: "var(--text3)" }, text: "choose one:" }));
      bg.skills.choose.options.forEach(function (opt) {
        var k = skillKey(opt) || opt;
        var dup = alreadyFrom(ch, "skills", opt, "Class");
        if (dup) anyDup = true;
        kids.push(pickChip(opt, "var(--accent)", ch.backgroundSkillChoice === k,
          function () { overlapAwarePick(function (c) { c.backgroundSkillChoice = k; pruneGrantedFocuses(c); }); }, dup));
      });
    }
    if (anyDup) kids.push(el("div", { style: { flex: "1 1 100%" } }, [dupHelp()]));
    return el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginBottom: "6px" } }, kids);
  }
  // One background proficiency line, e.g. "Tools: Choose one (Systems Tools, Investigation Tools)"
  // or a fixed grant like "Medical Tools". Options may span buckets (weapon/vehicle mixes).
  function bgProfChipRow(ch, line, idx) {
    var label = /:/.test(line) ? line.split(":")[0].trim() : (gearBucketOf(line) || "Gear");
    var kids = [rowLabel(label)], anyDup = false;
    if (/choose/i.test(line)) {
      var inside = (line.match(/\(([^)]*)\)/) || [])[1] || "";
      var opts = inside.split(/,|\bor\b/).map(function (x) { return x.trim(); }).filter(Boolean);
      kids.push(el("span", { style: { fontFamily: "var(--mono)", fontSize: "10px", color: "var(--text3)" }, text: "choose one:" }));
      opts.forEach(function (o) {
        var color = GEAR_CHIP_COLORS[gearBucketOf(o)] || "var(--text2)";
        var dup = alreadyFrom(ch, null, o, "Class");
        if (dup) anyDup = true;
        kids.push(pickChip(o, color, ((ch.backgroundProfChoices || [])[idx]) === o,
          function () { overlapAwarePick(function (c) { c.backgroundProfChoices = c.backgroundProfChoices || []; c.backgroundProfChoices[idx] = o; pruneGrantedFocuses(c); }); }, dup));
      });
      if (anyDup) kids.push(el("div", { style: { flex: "1 1 100%" } }, [dupHelp()]));
    } else {
      var content = /:/.test(line) ? line.split(":").slice(1).join(":").trim() : line;
      content.split(",").map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (n) {
        kids.push(solidChip(n, GEAR_CHIP_COLORS[gearBucketOf(n)] || "var(--text2)"));
      });
    }
    return el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginBottom: "6px" } }, kids);
  }

  /* ---- Overlapping Starting Proficiencies --------------------------------
     Background and Class granting the same Skill or gear category yields the
     proficiency once (Proficient + Proficient = Proficient, never a tier
     raise) plus one Free Skill Focus per overlap, claimed right here. A
     granted Focus whose overlap disappears (the player re-picks a Background
     or Class choice slot) is pruned so detection re-runs cleanly. */
  function pruneGrantedFocuses(c) {
    if (!(c.skillFocuses || []).some(function (f) { return f.granted; })) return;
    var ov = eng.overlapGrants(c);
    c.skillFocuses = c.skillFocuses.filter(function (f) {
      if (!f.granted) return true;
      return ov.some(function (o) { return o.type === f.type && o.parent === f.parent; });
    });
  }
  /* A5: an overlap still owes the player a narrow aspect when its Free Skill Focus is missing,
     OR when it is there with a blank aspect. The blank one is what store.migrate writes for a
     save that made the duplicate pick before this prompt existed: the save is converted to the
     Free Skill Focus on load, and the aspect is asked for here exactly as for a new pick. */
  function grantedFocus(ch, o) {
    return (ch.skillFocuses || []).filter(function (f) { return f && f.granted && f.type === o.type && f.parent === o.parent; })[0] || null;
  }
  function pendingOverlaps(ch) {
    return eng.overlapGrants(ch).filter(function (o) {
      var g = grantedFocus(ch, o);
      return !g || !String(g.aspect || "").trim();
    });
  }
  /* Is this option already granted by the OTHER source (Background for a Class chip, Class for a
     Background chip)? Then picking it again is not blocked: it marks the chip, and the pick
     becomes a Free Skill Focus. Armor never makes one (it is never a Focus parent). */
  function gearCatOf(name, bucket) {
    var low = String(name).trim().toLowerCase();
    var buckets = bucket ? [bucket] : ["weapons", "tools", "vehicles"];
    for (var i = 0; i < buckets.length; i++) {
      var list = R.gear[buckets[i]] || [];
      for (var j = 0; j < list.length; j++) if (list[j].toLowerCase() === low) return { bucket: buckets[i], cat: list[j] };
    }
    return null;
  }
  function alreadyFrom(ch, bucket, option, other) {
    var src = eng.grantSourceMap(ch);
    if (bucket === "skills") { var k = skillKey(option); return !!k && (src.skills[k] || []).indexOf(other) !== -1; }
    if (bucket === "armor") return false;
    var g = gearCatOf(option, bucket || null);
    return !!g && (src.gear[g.bucket + "|" + g.cat] || []).indexOf(other) !== -1;
  }
  var DUP_NOTE = "Already have this: picking it again gives a Free Skill Focus.";
  function dupHelp() {
    return el("p.help.dup-note", { style: { margin: "0 0 6px", fontSize: "10.5px", color: "var(--gold)" }, text: "⊕ " + DUP_NOTE });
  }
  var _overlapAspect = {};   // "type|parent" -> live draft text in the claim input
  var _focusAspect = null;   // "type|parent" whose aspect input takes focus on the next render
  function noteNewOverlaps(before) {
    var now = pendingOverlaps(store.active());
    var fresh = now.filter(function (o) { return !before.some(function (b) { return b.type === o.type && b.parent === o.parent; }); });
    if (!fresh.length) return;
    _focusAspect = fresh[0].type + "|" + fresh[0].parent;
    toast("Free Skill Focus: name a narrow aspect of " + fresh[0].label + " in the box below.");
    EN.app.render();
  }
  function overlapBox(ch) {
    var overlaps = eng.overlapGrants(ch);
    if (!overlaps.length) return null;
    var open = pendingOverlaps(ch);
    /* A2, 29 October: a claimed overlap keeps its row, in the same place and at the same height,
       with the aspect shown read-only and CLAIMED where the button was. The row used to vanish on
       Enter, which pulled the whole page up and dropped the keyboard focus on the floor. The input
       keeps its aria-label, so app.js render() puts the focus back on it. */
    function claimedRow(o) {
      var f = (ch.skillFocuses || []).filter(function (x) { return x && x.granted && x.type === o.type && x.parent === o.parent; })[0];
      return el("div.overlap-claimed", { style: { marginTop: "10px", padding: "9px 11px", border: "1px solid var(--success)", borderRadius: "4px" } }, [
        el("p", { style: { margin: "0 0 7px", color: "var(--text2)", fontSize: "13px" },
          text: "Your Background and Class both trained you in " + o.label + ". Your Free Skill Focus is claimed." }),
        el("div.row.wrap", { style: { gap: "8px", alignItems: "center" } }, [
          el("input", { type: "text", readOnly: true, value: (f && f.aspect) || "", "aria-label": "Free Skill Focus aspect for " + o.label,
            style: { flex: "1 1 220px", padding: "4px 9px", fontSize: "13px", opacity: .8 } }),
          el("span.chip.on", { style: { fontSize: "10.5px" }, text: "✓ CLAIMED" })
        ])
      ]);
    }
    // the rule half is EN.rules.training.overlap.rule, the one copy the Codex prints too
    var kids = [EN.ui.ruleText(el("div"), "⚠ **OVERLAPPING TRAINING:** your Background and Class both trained you in **" +
      overlaps.map(function (o) { return o.label; }).join(", ") + "**. " + (((R.training || {}).overlap || {}).rule || ""))];
    overlaps.forEach(function (o) {
      if (!open.some(function (p) { return p.type === o.type && p.parent === o.parent; })) { kids.push(claimedRow(o)); return; }
      var k = o.type + "|" + o.parent;
      function claim() {
        var aspect = (_overlapAspect[k] || "").trim();
        if (!aspect) { toast("Name the Focus's narrow aspect first, e.g. " + focusAspectHint(o.type, o.parent) + "."); return; }
        delete _overlapAspect[k];
        store.update(function (c) {
          c.skillFocuses = c.skillFocuses || [];
          var g = grantedFocus(c, o);   // a converted older save's blank Focus takes the aspect
          if (g) g.aspect = aspect;
          else c.skillFocuses.push({ type: o.type, parent: o.parent, aspect: aspect, granted: true });
        });
        toast("Free Skill Focus claimed: " + o.label + " (" + aspect + ").");
      }
      var input = el("input", { type: "text", value: _overlapAspect[k] || "", placeholder: "narrow aspect: " + focusAspectHint(o.type, o.parent),
        "aria-label": "Free Skill Focus aspect for " + o.label, dataset: { overlapAspect: k },
        style: { flex: "1 1 220px", padding: "4px 9px", fontSize: "13px" },
        oninput: function (e) { _overlapAspect[k] = e.target.value; },
        onkeydown: function (e) { if (e.key === "Enter") { e.preventDefault(); claim(); } } });
      if (_focusAspect === k) {
        _focusAspect = null;
        // preventScroll: focusing must not move the page under the player (A2); the toast points here
        setTimeout(function () { if (document.body.contains(input)) try { input.focus({ preventScroll: true }); } catch (e) {} }, 0);
      }
      var converted = !!grantedFocus(ch, o);
      kids.push(el("div", { style: { marginTop: "10px", padding: "9px 11px", border: "1px dashed var(--gold)", borderRadius: "4px" } }, [
        el("p", { style: { margin: "0 0 7px", color: "var(--text2)", fontSize: "13px" },
          text: "Your Background and Class both trained you in " + o.label + ". Choose a narrow focus inside " + o.label + " to gain as a Free Skill Focus." +
            (converted ? " This record already made that pick, so the Free Skill Focus is on it; it only needs its aspect." : "") }),
        el("div.row.wrap", { style: { gap: "8px", alignItems: "center" } }, [
          input,
          el("button.btn.sm.primary", { onclick: claim }, "CLAIM FREE FOCUS")
        ])
      ]));
    });
    // always drawn (A2): the words change, the space does not
    kids.push(el("p.help.overlap-status", { style: { margin: "8px 0 0", color: open.length ? "var(--warn)" : "var(--success)" },
      text: open.length ? "Name the aspect and claim it to finish this step. You can edit it later on the Advance tab's Skill Loadout."
        : "All overlap Focuses claimed. Edit their aspects on the Advance tab's Skill Loadout." }));
    return el("div.muted-box", { dataset: { tour: "class-free-focus" }, style: { borderColor: "var(--warn)", color: "var(--warn)", textAlign: "left", margin: "14px 0 0" } }, kids);
  }

  // Dismissible warning box (Dossier): ACKNOWLEDGE hides it until its content
  // changes (the dismiss key is derived from what's being warned about).
  function dismissibleWarn(id, key, htmlText) {
    if (_dismissed[id] === key) return null;
    return el("div.muted-box", { style: { borderColor: "var(--warn)", color: "var(--warn)", textAlign: "left", margin: "14px 0 0" } }, [
      el("div", { html: htmlText }),
      el("div", { style: { marginTop: "8px", textAlign: "right" } }, [
        el("button.btn.sm", { style: { color: "var(--warn)", borderColor: "var(--warn)" },
          onclick: function () { _dismissed[id] = key; EN.app.render(); } }, "✓ ACKNOWLEDGE")
      ])
    ]);
  }

  // Combined Skills & Proficiencies summary (Background + Class grants/picks +
  // Advance-tab Training Point purchases), rendered as tiered chips.
  function skillProfSummary(ch, d) {
    var src = eng.grantSourceMap(ch);
    var dups = eng.duplicateGrants(ch);
    function srcTitle(sources, viaTP) {
      var parts = (sources || []).filter(function (s, i, a) { return a.indexOf(s) === i; });
      if (viaTP) parts.push("Training Points");
      return parts.length ? "Source: " + parts.join(" + ") : "Training Points";
    }
    // skills
    var skillChips = d.skills.filter(function (s) { return s.tier !== "untrained"; }).map(function (s) {
      var dup = dups.skills.indexOf(s.key) !== -1;
      var viaTP = R.profOrder.indexOf(s.storedTier || "untrained") > R.profOrder.indexOf(eng.skillFloorTier(ch, s.key));
      var c = el("span.chip", { title: srcTitle(src.skills[s.key], viaTP) + (dup ? ", overlap grant: the proficiency applies once and grants a Free Skill Focus" : ""),
        style: { fontSize: "10.5px", color: "var(--accent)", borderColor: "var(--accent)" } },
        (dup ? "⊕ " : "") + s.name + " · " + TIER_LABEL[s.tier]);
      return c;
    });
    // gear buckets
    function gearChips(bucket, color) {
      return (R.gear[bucket] || []).map(function (cat) {
        var tier = eng.effectiveGearTier(ch, bucket, cat);
        if (tier === "untrained") return null;
        var dup = dups.gear.indexOf(cat) !== -1;
        var viaTP = R.profOrder.indexOf(eng.gearFloorTier(ch, bucket, cat)) < R.profOrder.indexOf(tier) || !src.gear[bucket + "|" + cat];
        return el("span.chip", { title: srcTitle(src.gear[bucket + "|" + cat], viaTP) + (dup ? ", overlap grant: the proficiency applies once and grants a Free Skill Focus" : ""),
          style: { fontSize: "10.5px", color: color, borderColor: color } },
          [(dup ? "⊕ " : "") + cat + " · " + TIER_LABEL[tier], bucket === "tools" ? heldTag("tool", cat) : null]);
      }).filter(Boolean);
    }
    function rowIf(label, chips) {
      if (!chips || !chips.length) return null;
      return el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginBottom: "6px" } }, [rowLabel(label)].concat(chips));
    }
    // Languages (31 Oct 2026): Common Trade, the species tongue, then what was learned; a Human with no pick is flagged
    var langChips = eng.languages(ch).map(function (l) {
      var learned = l.source === "training" || l.source === "downtime";
      return el("span.chip.lang-chip", { title: (l.source === "common" ? "Everyone speaks it" : l.source === "species" ? "Species language" : l.source === "downtime" ? "Learned in Downtime" : "Learned with a Training Point") + (l.understandOnly ? " · understand only" : ""),
        style: { fontSize: "10.5px", color: "var(--text2)", borderColor: "var(--border2)", borderStyle: learned ? "dashed" : "solid" } }, l.name + (l.understandOnly ? " · UNDERSTAND ONLY" : ""));
    });
    if (eng.speciesLanguageOwed(ch)) langChips.push(el("span.chip", { title: "Choose it on the Species step", style: { fontSize: "10.5px", color: "var(--warn)", borderColor: "var(--warn)" } }, "HUMAN TONGUE: NOT CHOSEN"));
    // saves (class Save Focus)
    var saveChips = R.attributes.filter(function (a) { return d.saves[a.key].focus; }).map(function (a) {
      return el("span.chip", { title: "Saving Throw Focus · d20 + mod + Caliber", style: { fontSize: "10.5px", color: "var(--gold)", borderColor: "var(--gold)" } }, a.name);
    });
    // focuses & specializations from the Advance tab (and overlap grants)
    var focusChips = (ch.skillFocuses || []).map(function (f) {
      return el("span.chip", { title: f.granted ? "Free Skill Focus from an overlapping Background/Class grant (0 TP)" : "Skill Focus (Training Points)",
        style: { fontSize: "10.5px", color: f.granted ? "var(--gold)" : "var(--accent)", borderColor: f.granted ? "var(--gold)" : "var(--accent)", borderStyle: "dashed" } },
        parentLabel(f.type, f.parent) + (f.aspect ? " (" + f.aspect + ")" : "") + (f.granted ? " · FREE" : ""));
    });
    var specChips = (ch.specializations || []).map(function (f) {
      return el("span.chip", { title: "Specialization (Training Points)", style: { fontSize: "10.5px", color: "var(--flow)", borderColor: "var(--flow)", borderStyle: "dashed" } },
        parentLabel(f.type, f.parent) + (f.aspect ? " (" + f.aspect + ")" : ""));
    });
    var rows = [
      rowIf("Skills", skillChips),
      rowIf("Weapons", gearChips("weapons", "var(--ember)")),
      rowIf("Armor", gearChips("armor", "var(--text2)")),
      rowIf("Tools", gearChips("tools", "var(--flow)")),
      rowIf("Vehicles", gearChips("vehicles", "var(--success)")),
      rowIf("Languages", langChips),
      rowIf("Saves", saveChips),
      rowIf("Focus", focusChips),
      rowIf("Spec", specChips)
    ].filter(Boolean);
    if (!rows.length) rows = [el("p.help", { style: { margin: 0 }, text: "No skills or proficiencies yet; pick a Background and Class, then spend Training Points on the Advance tab." })];
    // unselected "choose one" options still waiting on the Background / Class tabs
    var pending = eng.pendingChoices(ch);
    var pendingBox = null;
    if (pending.length) {
      var bySource = {};
      pending.forEach(function (p) { (bySource[p.source] = bySource[p.source] || []).push(p.what); });
      var parts = Object.keys(bySource).map(function (s) { return "<b>" + s + " tab</b>: " + bySource[s].join(", "); });
      var pendKey = pending.map(function (p) { return p.source + ":" + p.what; }).join("|");
      pendingBox = dismissibleWarn("dossier-pending", pendKey,
        "⚠ <b>UNSELECTED OPTIONS</b>; you still have picks waiting. " + parts.join(" &nbsp;·&nbsp; ") + ". Head back to those tabs and click the dashed chips to lock them in.");
    }
    // overlap prompts: unresolved Free Skill Focus claims block sheet finalize
    var dupBox = pendingOverlaps(ch).length ? overlapBox(ch) : null;
    return EN.ui.panel("Skills & Proficiencies", "COMBINED · BACKGROUND + CLASS + ADVANCE", [
      el("p.help", { style: { margin: "0 0 8px" }, text: "Everything granted or purchased, at its effective tier. Hover a chip for its source. ⊕ marks an overlapping Background/Class grant; the proficiency applies once and the overlap grants a Free Skill Focus." })
    ].concat(rows).concat([pendingBox, dupBox]), { corners: true, tour: "print-skills" });
  }

  // Normalize attributePriorities (data is either ["Tech","Wits"] or
  // ["1. Agility (Primary): long description…", …]) into short labels + notes.
  function priorityParts(cls) {
    var entries = (cls && cls.attributePriorities) || [];
    var short = [], notes = [];
    entries.forEach(function (e) {
      var s = String(e).replace(/^\s*\d+\.\s*/, "");          // drop "1. "
      var label = s.split(":")[0].replace(/\s*\([^)]*\)\s*/g, "").trim();  // "Agility (Primary)" -> "Agility"
      if (label) short.push(label);
      if (/:/.test(s)) notes.push(s.trim());                  // descriptive entries become notes
    });
    // clean-array classes keep their separate notes field, if present
    if (!notes.length && cls && cls.attributePriorityNotes) notes = cls.attributePriorityNotes.slice();
    return { short: short, notes: notes };
  }

  /* ---------- Starting Gear Kit (Core Pack + Class Kit + Subclass Extra) ----
     Data in EN.kits; items price off the main gear catalogs by exact name and
     the 800 budget's leftover loads onto the Glimmer Stick as starting cash.
     Claiming writes real equipment entries (per-instance ids for non-stackable
     gear, pooled qty for consumables/ammo) and records exactly what it granted
     so UNDO can take every line and the Glimmer back. */
  function kitCatalogItem(name) {
    var g = EN.gearCatalog || {};
    var pools = [g.melee && g.melee.items, g.ranged && g.ranged.items,
                 g.signature && g.signature.items, g.signature && g.signature.munitions,
                 g.ammo && g.ammo.items, g.armor && g.armor.items, g.tools && g.tools.items];
    for (var i = 0; i < pools.length; i++) {
      var p = pools[i]; if (!p) continue;
      var f = p.find(function (x) { return x.name === name; });
      if (f) return f;
    }
    return null;
  }
  function kitPrice(entry) {
    var it = kitCatalogItem(entry.name);
    return (it && typeof it.price === "number" ? it.price : 0) * (entry.qty || 1);
  }
  // resolve the current class/subclass/picks into the full claimable kit
  function kitSelection(ch) {
    var K = EN.kits || {};
    var kit = (K.classKits || {})[ch.class];
    if (!kit) return null;
    var sk = ch.startingKit || { picks: {}, alt: false };
    var extraDef = ch.subclass ? (K.subclassExtras || {})[ch.subclass] : null;
    var altDef = ch.subclass ? (K.altPicks || {})[ch.subclass] : null;
    var useAlt = !!(sk.alt && altDef);
    var effExtra = useAlt ? altDef : extraDef;
    var replacedSlot = effExtra && effExtra.replacesSlot ? effExtra.replacesSlot : null;
    var items = [];
    (K.corePack && K.corePack.items || []).forEach(function (e) { items.push(e); });
    (kit.fixed || []).forEach(function (e) { items.push(e); });
    var allPicked = true;
    var slots = (kit.slots || []).map(function (slot) {
      var replaced = replacedSlot === slot.key;
      var pick = sk.picks[slot.key];
      pick = (pick === 0 || pick === 1) ? pick : null;
      if (!replaced) {
        if (pick == null) allPicked = false;
        else slot.options[pick].items.forEach(function (e) { items.push(e); });
      }
      return { def: slot, replaced: replaced, pick: pick };
    });
    var extraGlimmer = 0;
    if (effExtra) {
      if (effExtra.glimmer) extraGlimmer = effExtra.glimmer;
      (effExtra.items || []).forEach(function (e) { items.push(e); });
    }
    var cost = 0; items.forEach(function (e) { cost += kitPrice(e); });
    var leftover = (K.budget || 800) - cost + extraGlimmer;
    return { kit: kit, items: items, slots: slots, extraDef: extraDef, altDef: altDef, useAlt: useAlt,
             effExtra: effExtra, cost: cost, extraGlimmer: extraGlimmer, leftover: leftover,
             allPicked: allPicked, ready: allPicked && !!ch.subclass };
  }
  function kitNewEquipId() { return "eq_" + Math.random().toString(36).slice(2, 9); }
  /* THE CLASS ITEM THE KIT NOTE PROMISES (A1, 28 October 2026 handoff). The Handbook gives a
     Codebreaker "a Tier 0 (Standard) Smartdeck" at Level 1 and a Stitcher a Field Kit [0] Trauma
     Rig, both free with the class, and the Class Kit notes in app/data/kits.js say so. Nothing
     granted either: Nessa filed with no deck, "none jacked in", and 7 Bandwidth abilities dark.
     Claim Starting Kit now adds the item as one more Carried line and puts it in its slot (the
     deck jacked in, the Rig worn), the same way it wears the kit's armor. It is outside the 800
     budget: it never enters kitSelection's items, so the KIT TOTAL and the leftover on the
     Glimmer Stick are exactly what they were.

     ONE FREE COPY PER RECORD. The grant stamps a flag on the record (startingDeckGranted,
     startingRigGranted) and never grants while it is set, so a player who sells or loses the
     deck does not get a second one from a re-claim. UNDO CLAIM takes the item back with the rest
     of the kit and clears the flag only when it actually removed the item; a deck already sold
     stays counted. Records filed before this fix are repaired by store.js migrate() under the
     same flags. */
  var CLASS_ITEMS = {
    codebreaker: { name: "Standard Smartdeck", flag: "startingDeckGranted", slot: "deck", verb: "jacked in",
      live: function (c) { return (c.grid && c.grid.deckKey) || null; },
      ready: function (c) { var k = this.live(c); return !!k && eng.ownedDecks(c).some(function (o) { return o.key === k && o.type === "smartdeck"; }); } },
    stitcher: { name: "Field Kit [0]", flag: "startingRigGranted", slot: "rig", verb: "worn",
      live: function (c) { return (c.rig && c.rig.key) || null; },
      ready: function (c) { var k = this.live(c); return !!k && eng.ownedRigs(c).some(function (o) { return o.key === k; }); } }
  };
  CLASS_ITEMS.codebreaker.held = CLASS_ITEMS.stitcher.held = function (c) {
    var e = eng.findEntry(c, this.live(c));
    return !!(e && e.name === this.name);
  };
  function grantClassItem(c, granted) {
    var def = CLASS_ITEMS[c.class];
    if (!def || c[def.flag] || !kitCatalogItem(def.name)) return;
    var used = {};
    (c.equipment || []).forEach(function (x) { if (x && x.id) used[x.id] = true; });
    var id; do { id = kitNewEquipId(); } while (used[id]);
    c.equipment.push({ id: id, name: def.name, qty: 1 });
    c.carry[id] = "carried";
    granted.push({ key: id, qty: 1, classItem: def.flag });
    if (!def.ready(c)) EN.engine.setEquipSlot(c, def.slot, id);
    c[def.flag] = true;
  }
  function claimKit(ch) {
    var sel = kitSelection(ch);
    if (!sel || !sel.ready) { toast("Lock in your Subclass and pick every kit slot first."); return; }
    if (ch.startingKit.claimed) { toast("Kit already claimed; UNDO it first."); return; }
    if (sel.leftover < 0) { toast("This kit runs past the 𝒢" + ((EN.kits || {}).budget || 800) + " budget; check your picks."); return; }
    /* B2: the kit lands READY TO PLAY, not Stashed. Every line is marked Carried, the kit's armor
       is worn, and the kit's weapon is equipped: the one the player picked where the kit offers
       a choice (the Weapon slot, or a Subclass Extra that replaces it, like the Toxicologist's
       Dart Gun), otherwise the first weapon the kit holds. A shield or Warding Focus in the kit
       goes into its empty slot the same way. Nothing is ever stashed to make room: if Carried
       Load passes the Load Budget the panel says so and leaves the choice to the
       player. Only empty slots are filled, so gear the record already wears stays on. */
    var weaponFrom = null;
    sel.slots.forEach(function (s) { if (s.def.key === "weapon" && !s.replaced && s.pick != null) weaponFrom = s.def.options[s.pick].items; });
    if (!weaponFrom && sel.effExtra && sel.effExtra.replacesSlot === "weapon") weaponFrom = sel.effExtra.items || [];
    var weaponNames = (weaponFrom || []).filter(function (e) { return kitIsWeapon(e.name); }).map(function (e) { return e.name; });
    if (!weaponNames.length) {
      var firstW = sel.items.filter(function (e) { return kitIsWeapon(e.name); })[0];
      if (firstW) weaponNames = [firstW.name];
    }
    store.update(function (c) {
      var granted = [];
      c.equipment = c.equipment || [];
      c.carry = c.carry || {};
      c.equippedWeapons = c.equippedWeapons || [];
      var weaponDone = {};
      sel.items.forEach(function (entry) {
        var qty = entry.qty || 1;
        var it = kitCatalogItem(entry.name);
        var keys = [];
        if (EN.engine.isStackableName(entry.name)) {
          var e = c.equipment.find(function (x) { return x.name === entry.name && !x.id; });
          if (e) e.qty = (e.qty || 1) + qty;
          else c.equipment.push({ name: entry.name, qty: qty });
          granted.push({ key: entry.name, qty: qty });
          keys.push(entry.name);
        } else {
          for (var i = 0; i < qty; i++) {
            var inst = { id: kitNewEquipId(), name: entry.name, qty: 1 };
            c.equipment.push(inst);
            granted.push({ key: inst.id, qty: 1 });
            keys.push(inst.id);
          }
        }
        keys.forEach(function (k) {
          if (!c.carry[k] || c.carry[k] === "stashed") c.carry[k] = "carried";
          // the kit's Carry Gear goes on, so it can rack from the first scene (Carry Gear only works worn)
          if (it && it.bucket === "carry") c.carry[k] = "worn";
          /* r55: a slotless wearable (the kit's Whisperlink Earpiece) goes on as well, since its benefits
             apply only while worn and it competes for no Body Slot. Slotted gear stays Carried, so the
             kit never starts a Body Slot conflict. */
          else if (it && EN.engine.isWearable && EN.engine.isWearable(it) && !EN.engine.itemSlots(it).length) c.carry[k] = "worn";
          if (it && (it.kind === "armor" || it.kind === "shield" || it.kind === "focus")) {
            var slotGet = it.kind === "armor" ? c.equippedArmor : it.kind === "shield" ? c.equippedShield : c.equippedFocus;
            if (!slotGet) EN.engine.setEquipSlot(c, it.kind, k);
          }
          if (weaponNames.indexOf(entry.name) !== -1 && !weaponDone[entry.name] && c.equippedWeapons.indexOf(k) === -1) {
            c.equippedWeapons.push(k); weaponDone[entry.name] = true;
          }
        });
      });
      grantClassItem(c, granted);
      c.glimmer = (c.glimmer || 0) + sel.leftover;
      c.startingKit.claimed = true;
      c.startingKit.granted = granted;
      c.startingKit.glimmerGranted = sel.leftover;
      c.startingKit.claimedBudget = (EN.kits || {}).budget || 800;   // what the leftover was counted against
      c.startingKit.claimedClass = c.class;
      c.startingKit.claimedSubclass = c.subclass;
    }, { ledger: "Starting kit claimed: the leftover goes on your Glimmer Stick" });
    var enc = (eng.derive(store.active()) || {}).encumbrance || null;
    if (enc && !enc.enabled) enc = null;   // Encumbrance is off (Settings, Optional Rules)
    /* One name for one number (the author, 31 Oct 2026): the Load Budget, the declared Loadout's cap,
       which is what the Inventory and Freelancer readouts show. A new record's Standard Loadout makes it
       equal to the Encumbrance Threshold; a Light or Heavy one moves it 3 either way. */
    var loadLine = enc ? " Load " + enc.current + " of Load Budget " + enc.budget + "." : "";
    var over = enc && enc.current > enc.budget;
    var ciDef = CLASS_ITEMS[ch.class];
    var ciNow = ciDef ? store.active() : null;
    var ciLine = ciDef && ciNow && ciDef.held(ciNow) ? " " + ciDef.name + " " + ciDef.verb + "." : "";
    toast("Starting kit claimed: everything Carried, armor worn, " + (weaponNames.length ? weaponNames.join(" and ") + " equipped" : "no weapon in this kit") +
      ", and 𝒢" + sel.leftover + " on the Glimmer Stick." + ciLine + loadLine + (over ? " Over your Load Budget: nothing was stashed; stash something from Gear if you need to." : ""));
  }
  var KIT_WEAPON_GROUPS = { Simple: 1, Martial: 1, Sidearm: 1, Longarm: 1, Heavy: 1, Launcher: 1, Thrown: 1, Bowfire: 1 };   // inventory.js isWeapon
  function kitIsWeapon(name) { var it = kitCatalogItem(name); return !!(it && KIT_WEAPON_GROUPS[it.group]); }
  function undoKit(ch) {
    if (!ch.startingKit || !ch.startingKit.claimed) return;
    store.update(function (c) {
      (c.startingKit.granted || []).forEach(function (g) {
        if (!g || typeof g.key !== "string") return;   // tolerate a hand-edited save
        var e = (c.equipment || []).find(function (x) { return (x.id || x.name) === g.key; });
        if (!e) return;
        e.qty = (e.qty || 1) - (g.qty || 1);
        if (e.qty <= 0) {
          // the free class item came back with the kit, so a re-claim may grant it again (A1)
          if (g.classItem === "startingDeckGranted" || g.classItem === "startingRigGranted") delete c[g.classItem];
          c.equipment = c.equipment.filter(function (x) { return x !== e; });
          // clear any equip/carry state pointing at the removed entry
          if (c.equippedWeapons) c.equippedWeapons = c.equippedWeapons.filter(function (n) { return n !== g.key; });
          EN.engine.releaseEntry(c, g.key);
          if (c.carry) delete c.carry[g.key];
          if (c.racked) {
            delete c.racked[g.key];
            Object.keys(c.racked).forEach(function (k) {
              if (c.racked[k] === g.key) {
                delete c.racked[k];
                if (c.carry && c.carry[k] === "racked") c.carry[k] = "carried";
              }
            });
          }
          // magazine tracking is keyed by weapon NAME and shared across copies;
          // drop it only when no other copy of this weapon remains
          if (c.weaponAmmo && !(c.equipment || []).some(function (x) { return x.name === e.name && x.qty > 0; })) delete c.weaponAmmo[e.name];
        }
      });
      c.glimmer = Math.max(0, (c.glimmer || 0) - (c.startingKit.glimmerGranted || 0));
      c.startingKit.claimed = false;
      c.startingKit.granted = [];
      c.startingKit.glimmerGranted = 0;
      c.startingKit.claimedClass = null;
      c.startingKit.claimedSubclass = null;
    }, { ledger: "Starting kit returned (claim undone)" });
    toast("Starting kit returned: the gear and its Glimmer came back off the sheet.");
  }
  function startingKitPanel(ch, cls) {
    var K = EN.kits;
    if (!K || !K.classKits || !K.classKits[ch.class]) return null;
    var sel = kitSelection(ch);
    if (!sel) return null;
    var sk = ch.startingKit || { claimed: false, picks: {}, alt: false };
    var G = "𝒢";
    function itemChip(entry) {
      var it = kitCatalogItem(entry.name);
      var label = entry.label || (entry.name + (entry.qty > 1 ? " ×" + entry.qty : ""));
      return el("span.chip", { title: it ? (G + kitPrice(entry) + (it.desc ? " · " + it.desc : "")) : "Not in the gear catalog",
        style: { fontSize: "10.5px", color: it ? "var(--text2)" : "var(--danger)", borderColor: it ? "var(--border2)" : "var(--danger)" } }, label);
    }
    function kitRow(label, kids2) {
      return el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginBottom: "6px" } }, [rowLabel(label)].concat(kids2));
    }
    var kids = [];
    kids.push(el("p.help", { style: { margin: "0 0 8px" }, text: K.intro + " " + K.budgetNote }));
    kids.push(kitRow("Core Pack", K.corePack.items.map(itemChip)));
    kids.push(el("p.help", { style: { margin: "0 0 8px", fontSize: "10.5px" }, text: K.corePack.blurb }));
    if (sel.kit.note) kids.push(el("p.help", { style: { margin: "0 0 6px", color: "var(--text2)" }, text: sel.kit.note }));
    // A1: the free class item, shown as its own line so it plainly sits outside the budget
    var ci = CLASS_ITEMS[ch.class];
    if (ci) kids.push(kitRow("Class Item", [
      el("span.chip.class-item", { title: "Free with the class, not counted against the " + G + (K.budget || 800) + ". Claiming the kit adds it " + ci.verb + ".",
        style: { fontSize: "10.5px", color: "var(--gold)", borderColor: "var(--gold)" } }, ci.name + " · free"),
      ch[ci.flag] ? el("span.help", { style: { margin: 0, fontSize: "10.5px", color: "var(--success)" }, text: "✓ on your record" }) : null
    ]));
    if ((sel.kit.fixed || []).length) kids.push(kitRow("Class Kit", sel.kit.fixed.map(itemChip)));
    sel.slots.forEach(function (s) {
      if (s.replaced) {
        kids.push(kitRow(s.def.label, [el("span.help", { style: { margin: 0, fontSize: "10.5px", color: "var(--flow)" }, text: "replaced by your Subclass Extra" })]));
        return;
      }
      // a kit claimed before this slot existed (the Carry choice, 29 Oct 2026) keeps its gear; nothing is added or charged
      if (sk.claimed && s.pick == null) {
        kids.push(kitRow(s.def.label, [el("span.help.kit-slot-later", { style: { margin: 0, fontSize: "10.5px", color: "var(--text3)" },
          text: "Not part of your kit: this choice came after you claimed it. Buy one in the Gray Market if you want it." })]));
        return;
      }
      var chips = [el("span", { style: { fontFamily: "var(--mono)", fontSize: "10px", color: "var(--text3)" }, text: "choose one:" })]
        .concat(s.def.options.map(function (opt, oi) {
          var price = opt.items.reduce(function (a, e) { return a + kitPrice(e); }, 0);
          return pickChip(opt.label + " · " + G + price, "var(--gold)", s.pick === oi, function () {
            if (sk.claimed) { toast("Kit already claimed; UNDO it to change picks."); return; }
            store.update(function (c) { c.startingKit.picks[s.def.key] = oi; });
          });
        }));
      kids.push(kitRow(s.def.label, chips));
    });
    if (!ch.subclass) {
      kids.push(kitRow("Extra", [el("span.help", { style: { margin: 0, fontSize: "10.5px", color: "var(--warn)" }, text: "Pick a Subclass above to unlock its Extra." })]));
    } else {
      var ex = sel.effExtra;
      var exKids = !ex ? [el("span.help", { style: { margin: 0, fontSize: "10.5px" }, text: "No Extra listed for this subclass yet." })]
        : ex.glimmer ? [el("span.chip.on", { title: "Straight onto the Glimmer Stick", style: { fontSize: "10.5px" } }, ex.row || ("+" + G + ex.glimmer + " to the Glimmer Stick"))]
        : ex.items.map(itemChip);
      kids.push(kitRow("Extra", exKids));
      var exNote = (sel.useAlt && sel.altDef && sel.altDef.note) || (sel.extraDef && sel.extraDef.note);
      if (exNote) kids.push(el("p.help", { style: { margin: "0 0 6px", fontSize: "10.5px", color: "var(--text3)" }, text: exNote }));
      if (sel.altDef) {
        kids.push(kitRow("Alt Pick", [pickChip(sel.altDef.label, "var(--flow)", sel.useAlt, function () {
          if (sk.claimed) { toast("Kit already claimed; UNDO it to change picks."); return; }
          store.update(function (c) { c.startingKit.alt = !sel.useAlt; });
        })]));
      }
    }
    /* A claimed kit shows what it WAS: the leftover it actually put on the stick, against the budget
       of the day (a kit claimed before 29 Oct 2026 was counted against 𝒢700, and keeps that). */
    var shownCost = sel.cost, shownLeft = sel.leftover;
    if (sk.claimed) {
      shownLeft = sk.glimmerGranted || 0;
      shownCost = (sk.claimedBudget || 700) + (sel.extraGlimmer || 0) - shownLeft;
    }
    var budgetColor = shownLeft < 0 ? "var(--danger)" : "var(--success)";
    kids.push(el("div.row.wrap.kit-totals", { dataset: { tour: "kit-totals" }, style: { gap: "14px", alignItems: "center", margin: "8px 0 6px" } }, [
      // the kits' GM Guidance box moved to the Game Master's Toolkit (handoff 16 Oct, section 8),
      // so the player builder no longer carries it as this hover text; EN.kits.gmGuidance stays in the data
      el("span.mono", { style: { fontSize: "14px", color: "var(--text)" } }, "KIT TOTAL " + G + shownCost),
      el("span.mono", { style: { fontSize: "14px", color: budgetColor } },
        shownLeft >= 0 ? "LEFTOVER TO GLIMMER STICK " + G + shownLeft : "OVER BUDGET " + G + (-shownLeft)),
      sk.claimed && (sk.claimedBudget || 700) !== (K.budget || 800) ? el("span.help", { style: { margin: 0, fontSize: "10.5px" },
        text: "Claimed against the " + G + (sk.claimedBudget || 700) + " budget of the day." }) : null
    ]));
    if (sk.claimed) {
      var mismatch = sk.claimedClass !== ch.class || sk.claimedSubclass !== ch.subclass;
      var claimedClsName = (eng.getClass(sk.claimedClass) || {}).name || sk.claimedClass || "?";
      kids.push(el("div.row.wrap", { style: { gap: "8px", alignItems: "center" } }, [
        el("span.chip.on", { style: { fontSize: "10.5px" } }, "✓ KIT CLAIMED"),
        el("button.btn.sm.danger", { title: "Take back every granted line and the Glimmer that landed on the stick",
          onclick: function () { undoKit(ch); } }, "↩ UNDO CLAIM")
      ]));
      if (mismatch) kids.push(el("p.help", { style: { margin: "6px 0 0", color: "var(--warn)" },
        text: "⚠ Claimed as " + claimedClsName.replace(/^The\s+/, "") + "; UNDO the claim to take that gear back before claiming this kit." }));
      // B2: the Load the claimed kit puts on the character, against the Load Budget (the Inventory's number)
      var enc = eng.derive(ch).encumbrance;
      if (enc && enc.enabled) {
        var over = enc.current > enc.budget;
        kids.push(el("div.row.wrap.kit-load", { style: { gap: "14px", alignItems: "center", margin: "8px 0 0" } }, [
          el("span.mono", { style: { fontSize: "14px", color: over ? "var(--warn)" : "var(--text)" } },
            "LOAD CARRIED " + enc.current + " / LOAD BUDGET " + enc.budget),
          EN.ui.ruleChip("sk-load", { title: "Encumbrance & Load" })
        ]));
        if (over) kids.push(el("p.help.kit-over", { style: { margin: "4px 0 0", color: "var(--warn)" },
          text: "⚠ Carried Load is over your Load Budget. Nothing was stashed for you: decide what stays behind in Gear." }));
      }
    } else {
      kids.push(el("div.row.wrap", { style: { gap: "8px", alignItems: "center" } }, [
        el("button.btn.primary", { disabled: !sel.ready,
          title: sel.ready ? "Add every line as Carried, wear the kit's armor, equip its weapon, and load the leftover onto the Glimmer Stick" : "Pick a Subclass and every kit slot first",
          dataset: { tour: "claim-kit" }, onclick: function () { claimKit(ch); } }, "⛭ CLAIM STARTING KIT"),
        !sel.ready ? el("span.help", { style: { margin: 0, color: "var(--warn)" }, text: "Pick a Subclass and every slot first." }) : null
      ]));
    }
    return EN.ui.panel("Starting Gear Kit", G + (K.budget || 800) + " BUDGET · CORE PACK + CLASS KIT + SUBCLASS EXTRA", kids, { corners: true, tour: "gear-kit" });
  }

  /* A subclass feature that prints "You gain Proficiency in the Stealth or Acrobatics skill (your
     choice)" owes the player one answer. The engine resolves it (engine.subclassGrantChoices, read
     from the `grants` on the subclass's own feature rows, reached features only) and this asks it:
     a select per pending skillChoice writing ch.subclassSkillPicks[featureName]. The pick is a free
     "proficient" floor like a Class or Background skill, so it costs no Training Points. Silent
     when the subclass owes no choice. */
  function subclassGrantPicker(ch) {
    var choices = eng.subclassGrantChoices(ch);
    if (!choices.length) return null;
    return el("div", { style: { margin: "10px 0 0" } }, choices.map(function (g) {
      var sel = el("select", { style: { maxWidth: "210px" }, onchange: function (e) {
        var v = e.target.value || null;
        store.update(function (c) {
          c.subclassSkillPicks = c.subclassSkillPicks || Object.create(null);
          if (v) c.subclassSkillPicks[g.feature] = v;
          else delete c.subclassSkillPicks[g.feature];
        });
      } }, [el("option", { value: "", selected: !g.pick, text: "- choose a skill -" })].concat(
        g.options.map(function (o) { return el("option", { value: o.key, selected: g.pick === o.key, text: o.name }); })));
      return el("div", { style: { margin: "0 0 6px" } }, [
        el("div.row.wrap", { style: { gap: "8px", alignItems: "center" } }, [
          el("label.fl", { style: { margin: 0 }, text: g.feature + " · Proficient in" }), sel,
          g.pick ? null : el("span.chip", { style: { fontSize: "9px", color: "var(--warn)", borderColor: "var(--warn)" },
            title: g.feature + " grants Proficiency in one of these skills and you have not said which, so it is granting none." }, "UNCHOSEN")
        ]),
        el("p.help", { style: { marginTop: "4px" },
          text: g.pick ? "Free: it costs no Training Points." : g.feature + " grants Proficiency in one of these skills. Until you choose, it grants none." })
      ]);
    }));
  }

  /* ---------- STEP 5: CLASS ---------- */
  function stepClass(ch, d) {
    var clsKeys = ["codebreaker", "fury", "hustler", "operator", "scoundrel", "shaper", "stitcher"];
    var cls = eng.getClass(ch.class);
    // Classes of Elysium is the copy layer for this step: the card prints the class's
    // DESCRIPTION cell from the Handbook's table (EN.classPicker), selected or not, and falls
    // back to the chapter tagline only for a class the table does not carry. The old "Play a X if"
    // lines are gone: the Handbook no longer prints them.
    var PICK = EN.classPicker || { intro: [], classes: {} };
    var blocks = [EN.ui.sectionTitle("Choose a Class")];
    (PICK.intro || []).forEach(function (p, i) {
      blocks.push(el("p.help", { style: { margin: i ? "0 0 8px" : "0 0 6px", color: i ? "var(--text3)" : "var(--text2)" }, text: p }));
    });
    blocks.push(el("div.card-grid", { dataset: { tour: "class-cards" } }, clsKeys.map(function (k) {
      var c = eng.getClass(k); if (!c) return null;
      var pk = (PICK.classes || {})[k] || {};
      var sel = ch.class === k;
      return el("div.opt-card" + (sel ? ".sel" : ""), { dataset: { cls: k },
        onclick: function () {
          store.update(function (cc) { if (cc.class !== k) { cc.class = k; cc.subclass = null; cc.subclassSkillPicks = Object.create(null); cc.classSkillChoices = []; cc.classGearChoices = { weapons: [], armor: [], tools: [], vehicles: [] }; cc.gambits = []; cc.startingCiphers = []; if (cc.startingKit && !cc.startingKit.claimed) { cc.startingKit.picks = {}; cc.startingKit.alt = false; } pruneGrantedFocuses(cc); } });
          if (pendingOverlaps(store.active()).length) toast("⚠ Overlapping training with your Background; claim your Free Skill Focus below.");
        }
      }, [
        el("span.check", { text: "◉" }),
        el("h4", null, [EN.classIdentity.mark(k), el("span.cls-name", { text: c.name.replace(/^The\s+/, "") })]),
        el("div.sub", { text: (c.resource ? c.resource.name + " · " : "") + "d" + (R.classVitality[k] ? R.classVitality[k].die : "?") + " VIT" }),
        el("p", { style: { color: "var(--text2)" },
          text: pk.blurb || ((c.tagline || "").slice(0, 150) + ((c.tagline || "").length > 150 ? "…" : "")) })
      ]);
    })));

    if (cls) {
      var sub = eng.getSubclass(cls, ch.subclass);
      blocks.push(el("div", { style: { height: "18px" } }));

      // core traits panel
      var corePb = [];
      var prio = priorityParts(cls);
      corePb.push(el("div.row.wrap", { dataset: { tour: "class-core" }, style: { gap: "8px", marginBottom: "10px" } }, [
        el("span.chip.on", { text: "VIT " + (R.classVitality[ch.class].start) + " + Body" }),
        el("span.chip", { text: "RES d" + R.classVitality[ch.class].resilience }),
        prio.short.length ? el("span.chip", { text: "PRIORITY: " + prio.short.join(" › ") }) : null,
        cls.saveFocus ? el("span.chip.flow", { text: "SAVE FOCUS: " + cls.saveFocus }) : null,
        // Saving Throw Focus is read in the Basics' Caliber primer
        cls.saveFocus ? EN.ui.ruleChip("bx-caliber", { title: "Caliber and Saving Throw Focus" }) : null
      ]));
      if (prio.notes.length) {
        corePb.push(el("div", { style: { marginBottom: "6px" } }, [el("label.fl", { text: "Attribute Priorities" })].concat(
          prio.notes.map(function (n) { return el("p.help", { text: n }); }))));
      }
      if (cls.resource && ch.class !== "shaper") {
        // A Stitcher's chemistry lands against a derived Triage Save DC, so print it
        // with the pool rather than leaving the player to add the Rig's Output Bonus up.
        var resBody = (cls.resource.maxFormula ? "Max Pool = " + cls.resource.maxFormula + "\n\n" : "");
        if (d.triage) {
          resBody += "Triage Save DC = 8 + Tech Modifier + your Rig's Output Bonus = " + d.triage.saveDC +
            " (" + (d.triage.scrapRig ? "Scrap Rig" : (d.triage.rigLabel || "no Rig recorded")) +
            ", Output Bonus " + (d.triage.outputBonus >= 0 ? "+" : "") + d.triage.outputBonus + ")\n\n";
          // the rest of the Rig, so the printed record carries the whole item and not
          // just the one number the DC needs: slots equal the Tier, traits accumulate
          if (d.triage.rigTier) {
            resBody += "Triage Rig: " + d.triage.rigLabel + " · " + d.triage.modSlots + " Mod Slot" +
              (d.triage.modSlots === 1 ? "" : "s") + " · " + d.triage.maxIntegrity + " Integrity · counts as " +
              (/^[AEIOU]/.test(d.triage.medkitGrade || "") ? "an " : "a ") + d.triage.medkitGrade +
              (d.triage.nodeTier ? " · projects a " + d.triage.nodeTier + " #GRID node" : "") +
              "\nTraits: " + d.triage.traits.join(", ") + "\n\n";
          }
        }
        corePb.push(EN.classIdentity.dress(ruleHead(feature(cls.resource.cardTitle, resBody + (cls.resource.fuels || ""), "class", "Pool " + (d.resource ? d.resource.max : "")),
          resourceAnchor(cls.resource.name)), ch.class));
        var gp = resourcePicker(ch); if (gp) corePb.push(gp);
        var scp = startingCipherPicker(ch); if (scp) corePb.push(scp);
      }
      if (ch.class === "shaper" && d.flow) {
        corePb.push(EN.classIdentity.dress(ruleHead(feature(cls.resource.cardTitle, "Reservoir = (Caliber × 3) + " + d.flow.attributeName + " Modifier = " + d.flow.max + "\nFlow Save DC = 8 + " + d.flow.attributeName + " Mod + Caliber = " + d.flow.dc + "\n\n" + cls.resource.fuels, "flow", "Flow " + d.flow.max),
          "fl-core"), ch.class));
        var rp = resonancePicker(ch); if (rp) corePb.push(rp);
      }
      // starting proficiencies, color-coded chip rows
      var sp = cls.startingProficiencies || {};
      corePb.push(el("div", { dataset: { tour: "class-proficiencies" }, style: { marginTop: "6px" } }, [
        el("label.fl", { text: "Starting Proficiencies" }),
        el("p.help", { style: { margin: "0 0 6px" }, text: "Dashed chips are class options; click one to lock in your pick." }),
        profChipRow("Skills", sp.skills, "var(--accent)", { ch: ch, bucket: "skills" }),
        profChipRow("Weapons", sp.weapons, "var(--ember)", { ch: ch, bucket: "weapons" }),
        profChipRow("Armor", (sp.armor || []).concat(sp.shields || []), "var(--text2)", { ch: ch, bucket: "armor" }),
        profChipRow("Tools", sp.tools, "var(--flow)", { ch: ch, bucket: "tools" }),
        profChipRow("Saves", sp.saves, "var(--gold)")
      ]));
      blocks.push(EN.classIdentity.dress(EN.ui.panel(cls.name + " · Core Traits", "CLASS.SYS", corePb, { corners: true }), ch.class));
      blocks.push(overlapBox(ch));

      // subclass
      if ((cls.subclasses || []).length) {
        blocks.push(el("div", { style: { height: "16px" } }));
        blocks.push(EN.ui.sectionTitle("Subclass"));
        var subPick = ((PICK.classes || {})[ch.class] || {}).subs || {};
        blocks.push(el("div.card-grid", { dataset: { tour: "subclass-cards" } }, cls.subclasses.filter(function (s) { return offered("subclass", s.key, ch.subclass); }).map(function (s) {
          var sp = subPick[s.key] || {}, ssel = ch.subclass === s.key;
          return el("div.opt-card" + (ssel ? ".sel" : ""), {
            onclick: function () { store.update(function (c) { if (c.subclass !== s.key) c.subclassSkillPicks = Object.create(null); if (c.subclass !== s.key && c.startingKit && !c.startingKit.claimed) c.startingKit.alt = false; c.subclass = s.key; }); }
          }, [
            el("span.check", { text: "◉" }),
            el("h4", null, [document.createTextNode(s.name), heldTag("subclass", s.key)]),
            sp.flowAttribute ? el("div.sub", { text: "FLOW ATTRIBUTE · " + sp.flowAttribute.toUpperCase() }) : null,
            el("p", { style: { color: "var(--text2)" }, text: (s.description || "").slice(0, 180) })
          ]);
        })));
        blocks.push(companionPointer("subclass", ch.class));
        var sgPick = subclassGrantPicker(ch);
        if (sgPick) blocks.push(sgPick);
      }

      // class skill choices
      // (class skill/tool choices are picked directly on the Starting Proficiencies chips above)

      // Starting Gear Kit (Core Pack + Class Kit + Subclass Extra, 800 budget)
      var kitPanel = startingKitPanel(ch, cls);
      if (kitPanel) { blocks.push(el("div", { style: { height: "16px" } })); blocks.push(kitPanel); }

      // full class progression, all 10 levels as collapsible boxes (collapsed by default)
      blocks.push(el("div", { style: { height: "16px" } }));
      var progHead = EN.ui.sectionTitle("Class Progression · Level " + ch.level + " / 10");
      progHead.dataset.tour = "class-progression";
      blocks.push(progHead);
      (function() {
        var progIds = [];
        for (var k = 1; k <= R.maxLevel; k++) progIds.push("clsprog-" + k);
        var anyExpanded = progIds.some(function(id) { return !isCollapsed(id); });
        var filterColor = _progFilter === "class" ? "var(--accent)" : _progFilter === "subclass" ? "var(--flow)" : null;
        var filterStyle = { cursor: "pointer", whiteSpace: "nowrap", fontSize: "10px", flexShrink: "0" };
        if (filterColor) { filterStyle.color = filterColor; filterStyle.borderColor = filterColor; }
        blocks.push(el("div", { style: { display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" } }, [
          el("p.help", { style: { margin: 0, flex: "1" }, text: "Click a level to expand its features. Base class features are cyan; subclass features are purple. Set your level on the Advance tab." }),
          el("span.chip", { style: filterStyle, onclick: function() { cycleProgFilter(); } }, [document.createTextNode(_progFilter === "class" ? "CLASS" : _progFilter === "subclass" ? "SUBCLASS" : "BOTH")]),
          el("span.chip", { style: { cursor: "pointer", whiteSpace: "nowrap", fontSize: "10px", flexShrink: "0" }, onclick: function() { setCollapsed(progIds, anyExpanded); } }, [document.createTextNode(anyExpanded ? "COLLAPSE ALL" : "EXPAND ALL")])
        ]));
      })();
      for (var L = 1; L <= R.maxLevel; L++) {
        (function (L) {
          var id = "clsprog-" + L;
          var collapsed = isCollapsed(id);
          var active = L <= ch.level;
          var clsFeats = (cls.featuresByLevel && cls.featuresByLevel[String(L)]) || [];
          var subFeats = sub ? (sub.features || []).filter(function (x) { return (x.level || 1) === L; }) : [];
          var visCls = _progFilter === "subclass" ? [] : clsFeats;
          var visSub = _progFilter === "class" ? [] : subFeats;
          var featChips = visCls.map(function (f) {
            return el("span.chip", { style: { fontSize: "10px", color: "var(--accent)", borderColor: "var(--accent-dim)", opacity: active ? 1 : .7 }, text: f.name });
          }).concat(visSub.map(function (f) {
            return el("span.chip", { style: { fontSize: "10px", color: "var(--flow)", borderColor: "var(--flow)", opacity: active ? 1 : .7 }, text: f.name });
          }));
          var head = el("div.panel-h.clickable", { style: { flexWrap: "wrap", rowGap: "4px" }, onclick: function () { toggleCollapse(id); } }, [
            el("h3", { style: { color: active ? "var(--text)" : "var(--text3)" }, text: "Level " + L }),
            el("span.collapse-caret", { text: collapsed ? "▸" : "▾" })
          ].concat(featChips, [
            R.trainingPointLevels[L] ? el("span.chip", { style: { fontSize: "10px", color: "var(--warn)", borderColor: "var(--warn)" } },
              [document.createTextNode("+" + R.trainingPointLevels[L] + " "), EN.ui.ruleLink("sk-skills/training-points", "Training Points")]) : null,
            el("span.attn-spacer"),
            L === ch.level ? el("span.chip.on", { text: "● CURRENT" }) : (active ? null : el("span.chip", { text: "LOCKED" }))
          ]));
          var bodyKids = [];
          if (!visCls.length && !visSub.length) {
            var noMsg = (clsFeats.length || subFeats.length) ? "No " + (_progFilter === "class" ? "class" : "subclass") + " features at this level." : "No new features at this level.";
            bodyKids.push(el("p.help", { style: { margin: 0 }, text: noMsg }));
          }
          visCls.forEach(function (f) {
            if (cls.resource && f.name === cls.resource.name && (cls.resource.abilities || []).length) bodyKids.push(resourceFeatureView(f, cls.resource, !active));
            else bodyKids.push(progFeature(f, false, null, !active));
          });
          visSub.forEach(function (f) { bodyKids.push(progFeature(f, true, sub.name, !active)); });
          blocks.push(el("div.panel", { style: { marginBottom: "10px", opacity: active ? 1 : .72 } }, [
            head,
            el("div.panel-b", collapsed ? { style: { display: "none" } } : null, bodyKids)
          ]));
        })(L);
      }
    }
    return el("div", null, blocks);
  }
  // Starting-proficiency chip row: dim category label + color-coded chips.
  // "choose one (A, B, or C)" entries render their options as clickable dashed
  // chips; the pick is stored (skills -> classSkillChoices, gear -> classGearChoices)
  // and feeds the granted-proficiency floor.
  function profChipRow(label, arr, color, pick) {
    if (!arr || !arr.length) return null;
    var ch = pick && pick.ch, bucket = pick && pick.bucket;
    var kids = [el("span.row-label", { style: { fontFamily: "var(--disp)", fontSize: "10px", letterSpacing: ".14em", textTransform: "uppercase", color: "var(--text3)", minWidth: "62px", flex: "0 0 auto" }, text: label })];
    var chooseIdx = -1;
    function isPicked(idx, option) {
      if (!ch) return false;
      if (bucket === "skills") return (ch.classSkillChoices || [])[idx] === skillKey(option);
      return ((ch.classGearChoices && ch.classGearChoices[bucket]) || [])[idx] === option;
    }
    var anyDup = false;
    function pickOption(idx, option) {
      overlapAwarePick(function (c) {
        if (bucket === "skills") { c.classSkillChoices = c.classSkillChoices || []; c.classSkillChoices[idx] = skillKey(option); }
        else {
          c.classGearChoices = c.classGearChoices || {};
          var a = c.classGearChoices[bucket] = c.classGearChoices[bucket] || [];
          a[idx] = option;
        }
        pruneGrantedFocuses(c);   // a re-pick can create or dissolve an overlap
      });
    }
    arr.forEach(function (entry) {
      if (/choose/i.test(entry)) {
        chooseIdx++;
        var idx = chooseIdx;
        var inside = (entry.match(/\(([^)]*)\)/) || [])[1] || "";
        var opts = inside.split(/,|\bor\b/).map(function (x) { return x.trim(); }).filter(Boolean);
        kids.push(el("span", { style: { fontFamily: "var(--mono)", fontSize: "10px", color: "var(--text3)" }, text: "choose one:" }));
        opts.forEach(function (o) {
          var on = isPicked(idx, o);
          var dup = !!ch && alreadyFrom(ch, bucket, o, "Background");
          if (dup) anyDup = true;
          var tip = ch ? (on ? "Selected" : "Click to select " + o) : null;
          kids.push(el("span.chip", {
            title: dup ? tip + ". " + DUP_NOTE : tip,
            "aria-label": dup ? o + ". " + DUP_NOTE : null,
            dataset: dup ? { dup: "1" } : {},
            style: { fontSize: "10.5px", color: color, borderColor: color, cursor: ch ? "pointer" : "default",
                     borderStyle: on ? "solid" : "dashed", opacity: on ? 1 : .55,
                     boxShadow: on ? "0 0 9px " + color : "none" },
            onclick: ch ? function () { pickOption(idx, o); } : null
          }, (on ? "✓ " : "") + (dup ? "⊕ " : "") + o));
        });
      } else {
        kids.push(el("span.chip", { style: { fontSize: "10.5px", color: color, borderColor: color }, text: entry }));
      }
    });
    if (anyDup) kids.push(el("div", { style: { flex: "1 1 100%" } }, [dupHelp()]));
    return el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginBottom: "6px" } }, kids);
  }

  // Resource ability picker (Scoundrel Gambits, Fury Overdrive Maneuvers, Hustler Leverage,
  // Stitcher Triage Protocols): toggle chips to choose the abilities you know, capped to the
  // count unlocked by level. Classes that know their whole list (Codebreaker, Operator) show
  // every ability as a locked-on chip instead of a capped picker. Each chip shows its action type.
  function resourcePicker(ch) {
    var all = eng.resourceAbilities(ch);
    if (!all.length) return null;
    var res = eng.getClass(ch.class).resource;
    var noun = res.abilityNoun || "Ability", nounPl = res.abilityNounPlural || (noun + "s");
    function chip(g, on, dim, onclick) {
      return el("span.chip", {
        // a Fury Maneuver names its source ("Wrecker (Fury Maneuver, Action)"): the Bruiser's
        // threat ability shares that name, and a tooltip should never leave the two to a guess
        title: (g.key && /^fury\.maneuver\./.test(g.key)
                 ? g.name + " (Fury Maneuver" + (g.action ? ", " + (/Action$/.test(g.action) ? g.action : g.action + " Action") : "") + ") · "
                 : (g.action ? g.action + " · " : "")) + g.text,
        style: { fontSize: "10.5px", color: "var(--accent)", borderColor: "var(--accent)",
                 cursor: onclick ? (dim ? "not-allowed" : "pointer") : "default", borderStyle: on ? "solid" : "dashed",
                 opacity: on ? 1 : (dim ? .3 : .6), boxShadow: on ? "0 0 9px var(--accent)" : "none" },
        onclick: onclick
      }, [
        el("span", { text: (on ? "✓ " : "") + g.name }),
        g.action ? el("span", { style: { color: "var(--text3)", marginLeft: "5px", fontSize: "9px" }, text: g.action.replace(/ Action$/, "") }) : null
      ]);
    }
    // knows-all classes (Codebreaker, Operator) have no choice to make, so they get no picker
    // here; their full ability list already appears in the resource feature and Class Progression.
    if (res.learn && res.learn.knowsAll) return null;
    // pick classes: capped toggle chips
    var allowed = eng.resourcePicksAllowed(ch);
    var chosen = ch.gambits || [];
    var hint = ((res.learn && res.learn.picks) || []).map(function (p, i) { return (i ? "+" : "") + p.count + " at L" + p.level; }).join(", ");
    var head = el("div.row.wrap", { style: { gap: "8px", alignItems: "baseline", margin: "10px 0 6px" } }, [
      el("label.fl", { text: nounPl + " Known" }),
      el("span.chip" + (chosen.length >= allowed ? ".on" : ""), { style: { fontSize: "10px" }, text: chosen.length + " / " + allowed + " chosen" }),
      el("span", { style: { fontFamily: "var(--mono)", fontSize: "10px", color: "var(--text3)" }, text: hint + "; click to learn" })
    ]);
    var chipRow = el("div.row.wrap", { style: { gap: "6px" } });
    all.forEach(function (g) {
      // stored by the ability's stable key where it has one (the Fury's Maneuvers); a name
      // written before the key existed still counts as the same pick
      var gid = eng.resourceAbilityId(g);
      var on = chosen.indexOf(gid) !== -1 || chosen.indexOf(g.name) !== -1;
      var full = !on && chosen.length >= allowed;
      chipRow.appendChild(chip(g, on, full, function () {
        if (full) { toast("You know " + allowed + " " + nounPl + " at Level " + (ch.level || 1) + "."); return; }
        store.update(function (c) {
          c.gambits = c.gambits || [];
          var had = c.gambits.indexOf(gid) !== -1 || c.gambits.indexOf(g.name) !== -1;
          c.gambits = c.gambits.filter(function (x) { return x !== gid && x !== g.name; });
          if (!had) c.gambits.push(gid);
          if (c.meta && c.meta.maneuverRepick) delete c.meta.maneuverRepick;   // the player has picked again
        });
      }));
    });
    /* A save that held a "Wrecking Ball" with no date to tell which Maneuver it meant (store.js,
       the Fury keys pass): the pick was dropped rather than guessed, and this asks for it again. */
    var repick = (ch.meta && ch.meta.maneuverRepick) || null;
    var repickNote = repick && repick.length ? el("div.man-repick", {
      style: { margin: "0 0 8px", padding: "7px 10px", border: "1px solid var(--warn, var(--gold))", borderRadius: "4px", color: "var(--text2)", fontSize: "11.5px" }
    }, "⚠ Pick again: this save held an old Maneuver name with no date on it, and that name has meant two Maneuvers, Teardown (the melee strike) and Wrecker (the structure demolition). It was left out rather than guessed.") : null;
    return el("div", { dataset: { tour: "class-maneuvers" } }, [head, repickNote, chipRow]);
  }

  /* THE FOUR STARTING CIPHERS (A2, 28 October 2026 handoff). Handbook, Your Repertoire, as ruled
     28 October (handoff E): "You start with four Complexity 1 Ciphers of your choice. The six
     Complexity 0 Ciphers ship free with every Smartdeck, so they come with your deck and don't
     count toward the four." The app
     had no way to make that choice: the Repertoire said "0 ACQUIRED" and pointed at the gray
     market, whose Acquire-Clean price (Material Cost plus 8 hours of Downtime) is for Ciphers
     learned after creation.

     HOW THE PICKS ARE STORED. ch.startingCiphers is a list of Cipher NAMES, the same shape
     ch.gambits uses for Gambits Known, and nothing else: no equipment row, no Glimmer, no
     Downtime, no ledger line. The #GRID Repertoire reads the list beside the Ciphers bought in
     the gray market (equipment rows), so a pick is known the moment it is made. Keeping picks
     off the equipment list is deliberate: a row there could be fenced for Glimmer, and a free
     pick must not turn into cash. A Complexity 0 name is stored without the suite's Link mark.

     The six Complexity 0 Ciphers ship free with every Smartdeck (Cipher Library, Complexity 0)
     and are not picks: the picker shows them as shipping with the deck, never as choices, and
     the #GRID Repertoire lists them with the deck. Only Complexity 1 names count toward the four,
     so a Complexity 0 name an earlier build stored as a pick is not counted (store.js migrate()
     drops it); that record is owed a pick and #GRID asks for it.

     The Class step is not done, so the record cannot file, until all four are chosen: the same
     place the Class step's other owed picks hold it (stepComplete). On a FILED record the picks
     settle once the fourth is in, so the #GRID tab's catch-up prompt (A3) cannot be used to
     swap Ciphers later; Edit freely lifts that, as it does for every other settled pick. */
  var STARTING_CIPHERS = 4;
  function startingCipherPool() {
    var G = EN.grid || {};
    var c0 = (G.buddyCiphers || []).map(function (cy) {
      return { name: String(cy.name).replace(/\s*⇋\s*$/, ""), cx: 0, action: cy.activation || "", text: cy.text || "", ships: true };
    });
    var c1 = (G.ciphers || []).filter(function (cy) { return cy.cx === 1; }).map(function (cy) {
      return { name: cy.name, cx: 1, action: cy.activation || "", text: cy.text || "", signature: !!cy.signature };
    });
    return { c0: c0, c1: c1, all: c0.concat(c1) };
  }
  // the record's valid picks, in the order made (unknown names and repeats are ignored)
  function startingCiphers(ch) {
    var pool = startingCipherPool().c1.map(function (p) { return p.name; });
    var out = [];
    ((ch && ch.startingCiphers) || []).forEach(function (n) { if (pool.indexOf(n) !== -1 && out.indexOf(n) === -1) out.push(n); });
    return out;
  }
  function startingCiphersOwed(ch) {
    return !!ch && ch.class === "codebreaker" && startingCiphers(ch).length < STARTING_CIPHERS;
  }

  /* A1 (29 October 2026 handoff): THE CLASS HARDWARE AND ITS PICKS, READ ONCE. The #PRINT review,
     the printed hardcopy, the fillable PDF, the JSON export and the live #GRID Repertoire all list
     them from here, so the record a player certifies is the one they play.
       Codebreaker: the Smartdeck, then the Repertoire (Ciphers bought in the gray market plus the
         four starting picks, which never become rows), then the six Complexity 0 Ciphers that
         ship with the deck.
       Stitcher: the Trauma Rig, then the Triage Protocols chosen on Core Traits.
     The rig is the one jacked in or worn; failing that, the best one owned (marked not equipped);
     failing that, the free class item the starting kit still owes (marked as such). */
  function repertoireCiphers(ch) {
    var G = EN.grid || {}, byName = {}, seen = {};
    (G.ciphers || []).forEach(function (c) { byName[c.name] = c; });
    var starts = startingCiphers(ch);
    return ((ch && ch.equipment) || []).map(function (e) { return (e && e.qty > 0) ? byName[e.name] : null; })
      .concat(starts.map(function (n) { return byName[n] || null; }))
      .filter(function (cy) { if (!cy || seen[cy.name]) return false; seen[cy.name] = true; return true; })
      .sort(function (a, b) { return (a.cx - b.cx) || a.name.localeCompare(b.name); });
  }
  function classGear(ch, d) {
    if (!ch || (ch.class !== "codebreaker" && ch.class !== "stitcher")) return null;
    d = d || eng.derive(ch);
    var G = EN.grid || {}, def = CLASS_ITEMS[ch.class], out = { cls: ch.class, rig: null };
    if (ch.class === "codebreaker") {
      var deck = d.grid && d.grid.deck, od = (d.grid && d.grid.ownedDecks) || eng.ownedDecks(ch) || [];
      var src = deck ? { type: deck.type, row: { tier: deck.tier, t: deck.t, integrity: deck.maxIntegrity } , state: "live" }
        : od.length ? { type: od[0].type, row: od[0].row, state: "owned" }
        : { type: "smartdeck", row: (G.smartdecks || []).find(function (x) { return x.t === 0; }), state: ch[def.flag] ? "none" : "owed" };
      if (src.row && src.state !== "none") {
        var smart = src.type === "smartdeck";
        out.rig = { kind: smart ? "Smartdeck" : "B&E Buddy", name: src.row.tier + (smart ? " Smartdeck" : " B&E Buddy"),
          tier: src.row.t, maxComplexity: smart ? Math.min(5, src.row.t + 1) : null, integrity: src.row.integrity, state: src.state };
      }
      var dTier = deck ? deck.tier : (out.rig ? out.rig.name.split(" ")[0] : null);
      var cost = EN.gridView && EN.gridView.cipherCost;
      out.ciphers = repertoireCiphers(ch).map(function (cy) {
        return { name: cy.name, cx: cy.cx, bw: cost ? cost(cy, dTier) : (cy.cx > 0 ? 1 : 0), start: startingCiphers(ch).indexOf(cy.name) !== -1 };
      });
      out.suite = out.rig ? (G.buddyCiphers || []).map(function (cy) { return String(cy.name).replace(/\s*⇋\s*$/, ""); }) : [];
      out.startingChosen = startingCiphers(ch).length;
      out.startingOf = STARTING_CIPHERS;
    } else {
      var rs = d.rig || {}, or = eng.ownedRigs(ch) || [];
      var row = rs.rigKey ? eng.rigTierRow(rs.rigTier) : (or.length ? or[0].row : null);
      var key = rs.rigKey || (or.length ? or[0].key : null);
      var entry = key ? eng.findEntry(ch, key) : null;
      var state = rs.rigKey ? "live" : (or.length ? "owned" : (ch[def.flag] ? "none" : "owed"));
      if (!row && state === "owed") row = eng.rigTierRow("Field Kit");
      if (row && state !== "none") out.rig = { kind: "Triage Rig", name: entry ? entry.name : def.name, tier: row.t,
        maxComplexity: null, integrity: row.integrity, outputBonus: row.outputBonus || 0, state: state };
      var res = (eng.getClass(ch.class) || {}).resource || {};
      out.resourceName = res.name || "Triage";
      out.protocols = eng.chosenResourceAbilities(ch).map(function (a) { return { name: a.name, action: a.action || "", cost: a.cost }; });
    }
    return out;
  }
  // one line for the rig, the same words on the review, the hardcopy and the PDF
  function classGearRigLine(r) {
    if (!r) return "";
    var bits = [r.name, "Tier " + r.tier];
    if (r.maxComplexity != null) bits.push("runs up to Complexity " + r.maxComplexity);
    bits.push("Integrity " + r.integrity);
    if (r.outputBonus) bits.push("Output +" + r.outputBonus);
    if (r.state === "owed") bits.push("free, comes with your starting kit");
    else if (r.state === "owned") bits.push(r.kind === "Triage Rig" ? "owned, not worn" : "owned, not jacked in");
    return bits.join(" · ");
  }
  // the review's section: rig, then the picks (Ciphers or Triage Protocols)
  function classGearSection(ch, d, letter) {
    var g = classGear(ch, d);
    if (!g) return null;
    var cb = g.cls === "codebreaker";
    var kids = [el("p.rf-rig", { style: { margin: "0 0 8px", fontFamily: "var(--mono)", fontSize: "12px" },
      text: g.rig ? classGearRigLine(g.rig) : (cb ? "No Smartdeck on this record." : "No Triage Rig on this record.") })];
    var rows;
    if (cb) {
      rows = g.ciphers.map(function (c) {
        return el("tr.rf-cipher", { dataset: { cipher: c.name } }, [el("td", { text: c.name }), el("td", { text: "Complexity " + c.cx }),
          el("td.tot", { text: c.bw + " BW" }), el("td", null, [c.start ? el("span.badge", { style: { color: "var(--accent)" }, text: "STARTING" }) : null])]);
      });
    } else {
      rows = g.protocols.map(function (p) {
        return el("tr.rf-protocol", { dataset: { protocol: p.name } }, [el("td", { text: p.name }), el("td", { text: p.action }),
          el("td.tot", { text: p.cost != null ? p.cost + " " + g.resourceName : "" }), el("td")]);
      });
    }
    if (rows.length) kids.push(el("table.sktable.rf-picks", null, [el("tbody", null, rows)]));
    else kids.push(el("p.help", { style: { margin: "0", color: "var(--warn)" }, text: cb ? "No Ciphers chosen yet." : "No Triage Protocols chosen yet." }));
    if (cb && g.startingChosen < g.startingOf) kids.push(el("p.help", { style: { margin: "6px 0 0", color: "var(--warn)" },
      text: g.startingChosen + " / " + g.startingOf + " starting Ciphers chosen. Pick the rest on the Class step." }));
    if (cb && g.suite.length) kids.push(el("p.help.rf-suite", { style: { margin: "8px 0 0" },
      text: "Complexity 0, off the rack (on every Smartdeck and B&E Buddy; free, not one of your four): " + g.suite.join(", ") + "." }));
    var title = cb ? "Repertoire" : "Triage Protocols";
    var right = cb ? (g.ciphers.length + g.suite.length) + " KNOWN" : g.protocols.length + " KNOWN";
    return [EN.ui.sectionTitle(letter + " · RIG & " + title.toUpperCase()),
      el("div.rf-gear", null, [EN.ui.panel(g.rig ? g.rig.kind + " & " + title : title, right, kids)])];
  }
  // A1: the JSON export carries the same summary, read-only; importCharacter drops it
  function exportPayload(ch) {
    // a locked record (it uses a pack this device has not loaded) exports exactly as it is stored:
    // the summaries below are built from data this device does not have
    var id = ch && ch.meta && ch.meta.id;
    if (id && store.isLocked && store.isLocked(id)) return store.storedRecord(id);
    var extra = {};
    if (EN.theme && EN.theme.bundleFor) { var defs = EN.theme.bundleFor(ch); if (defs.length) extra.customThemes = defs; }
    var g = classGear(ch);
    if (g) extra.classGear = { note: "Read-only summary for people reading this file; the app rebuilds it on load.",
      rig: g.rig ? classGearRigLine(g.rig) : null,
      ciphers: g.ciphers ? g.ciphers.map(function (c) { return c.name + " (Complexity " + c.cx + ", " + c.bw + " BW)" + (c.start ? ", starting pick" : ""); }) : undefined,
      shipsWithSmartdeck: g.suite && g.suite.length ? g.suite : undefined,
      triageProtocols: g.protocols ? g.protocols.map(function (p) { return p.name; }) : undefined };
    /* a pick class's chosen abilities by display name (NEXT! with its punctuation), for people
       reading the file: a Fury's ch.gambits holds keys. Read-only, dropped again on import. */
    var res = (eng.getClass(ch["class"]) || {}).resource;
    if (!g && res && res.learn && !res.learn.knowsAll && eng.chosenResourceAbilities) {
      var known = eng.chosenResourceAbilities(ch);
      if (known.length) extra.abilitiesKnown = { note: "Read-only summary; the app reads ch.gambits.", resource: res.name,
        names: known.map(function (a) { return a.name; }) };
    }
    return Object.keys(extra).length ? Object.assign({}, ch, extra) : ch;
  }
  function startingCipherPicker(ch, opts) {
    if (!ch || ch.class !== "codebreaker") return null;
    opts = opts || {};
    var pool = startingCipherPool();
    var chosen = startingCiphers(ch);
    var settled = isFiled(ch) && chosen.length >= STARTING_CIPHERS && !editFreely(ch);
    function chip(p) {
      var on = chosen.indexOf(p.name) !== -1;
      var full = !on && chosen.length >= STARTING_CIPHERS;
      var color = p.cx === 0 ? "var(--gold)" : "var(--accent)";
      return el("span.chip.start-cipher", {
        dataset: { cipher: p.name, cx: String(p.cx) },
        title: (p.action ? p.action + " · " : "") + (p.ships ? "Off the rack: already on your Smartdeck. " : "") + p.text,
        style: { fontSize: "10.5px", color: color, borderColor: color,
                 cursor: settled || full ? "not-allowed" : "pointer", borderStyle: on ? "solid" : "dashed",
                 opacity: on ? 1 : (full ? .3 : .6), boxShadow: on ? "0 0 9px " + color : "none" },
        onclick: function () {
          if (settled) { toast("Your four starting Ciphers are settled on a filed record. Turn on Edit freely on #PRINT to change them."); return; }
          if (full) { toast("You start with " + STARTING_CIPHERS + " Ciphers. Drop one to pick another."); return; }
          store.update(function (c) {
            var list = startingCiphers(c);
            var i = list.indexOf(p.name);
            if (i >= 0) list.splice(i, 1); else list.push(p.name);
            c.startingCiphers = list;
          });
        }
      }, [
        el("span", { text: (on ? "✓ " : "") + p.name }),
        p.action ? el("span", { style: { color: "var(--text3)", marginLeft: "5px", fontSize: "9px" }, text: p.action.replace(/^1 /, "").replace(/ Action$/, "") }) : null,
        p.signature ? el("span", { style: { color: "var(--gold)", marginLeft: "5px", fontSize: "9px" }, text: "SIG" }) : null,
        on && p.ships ? el("span.ships-note", { style: { color: "var(--gold)", marginLeft: "5px", fontSize: "9px" }, text: "Off the rack: already on your deck" }) : null
      ]);
    }
    var done = chosen.length >= STARTING_CIPHERS;
    var head = el("div.row.wrap", { style: { gap: "8px", alignItems: "baseline", margin: "10px 0 6px" } }, [
      el("label.fl", { text: "Repertoire" }),
      el("span.chip.start-cipher-count" + (done ? ".on" : ""), { style: { fontSize: "10px", color: done ? null : "var(--warn)", borderColor: done ? null : "var(--warn)" },
        text: chosen.length + " / " + STARTING_CIPHERS + " chosen" }),
      el("span", { style: { fontFamily: "var(--mono)", fontSize: "10px", color: "var(--text3)" },
        text: "4 from Complexity 1; free, no Glimmer or Downtime; click to learn" })
    ]);
    function row(label, list) {
      return el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginBottom: "6px" } },
        [el("span", { style: { fontFamily: "var(--mono)", fontSize: "10px", color: "var(--text3)", minWidth: "92px" }, text: label })].concat(list.map(chip)));
    }
    var kids = [head];
    if (opts.intro) kids.push(el("p.help", { style: { margin: "0 0 6px" }, text: opts.intro }));
    kids.push(el("p.help.ships-with", { style: { margin: "0 0 6px", fontSize: "10.5px" },
      text: "The six Complexity 0 Ciphers ship free with your Smartdeck, so they come with your deck and don't count toward your four." }));
    // the suite, shown and never picked: solid chips with no click
    kids.push(el("div.row.wrap.ships-row", { style: { gap: "6px", alignItems: "center", marginBottom: "6px" } },
      [el("span", { style: { fontFamily: "var(--mono)", fontSize: "10px", color: "var(--text3)", minWidth: "92px" }, text: "CX 0 · off the rack" })].concat(
        pool.c0.map(function (p) {
          // B1: read through a Smartdeck, the Codebreaker's own DC and Attack, the Buddy's Tier as 0
          var _gd = null; try { _gd = eng.derive(ch).grid; } catch (e) { _gd = null; }
          var _tx = (EN.gridView && EN.gridView.suiteOnDeck && _gd)
            ? EN.gridView.suiteOnDeck(p, { cipherSaveDC: _gd.cipherSaveDC, effectiveAttack: _gd.deck && _gd.deck.type === "smartdeck" ? _gd.effectiveAttack : null }).text : p.text;
          return el("span.chip.ships-cipher", { dataset: { cipher: p.name, cx: "0" }, title: (p.action ? p.action + " · " : "") + "Off the rack: on every Smartdeck and B&E Buddy. Complexity 0. " + _tx,
            style: { fontSize: "10.5px", color: "var(--gold)", borderColor: "var(--gold)", cursor: "default" } }, "✓ " + p.name);
        }))));
    kids.push(row("CX 1 · pick four", pool.c1));
    /* A2, 29 October: the status line is ALWAYS drawn, in the same box, and only its words change.
       It used to be removed by the fourth pick, which lifted everything below it under the
       player's next click (the class skill and tool chips sit right underneath). */
    kids.push(el("p.help.start-cipher-status", { style: { margin: "0", fontSize: "10.5px", minHeight: "1.5em",
        color: settled ? "var(--text3)" : (done ? "var(--success)" : "var(--warn)") },
      text: settled ? "Settled on your filed record. Edit freely on #PRINT lifts it."
        : done ? STARTING_CIPHERS + " / " + STARTING_CIPHERS + " chosen. Click one to swap it."
        : "Pick all four before the record can file." }));
    return el("div.start-ciphers", null, kids);
  }

  // Shaper: elect known Base Resonances. Core Channeling grants 3 at L1; Resonance
  // Synthesis (L3) and Expanded Frequency (L5) each add one chosen Resonance, and
  // unlock Cognitive / Temporal as eligible picks. Stored on ch.resonances.
  function resonancePicker(ch) {
    var F = EN.flow; if (!F) return null;
    var level = ch.level || 1;
    // A Unique Resonance is granted by its subclass, never picked. It still counts
    // as one of the three known at Level 1, so it spends a slot: a Sourcerer gets
    // Synthetica for free and chooses only two more from the standard list.
    var granted = F.resonances.filter(function (r) { return r.unique && ch.subclass === r.unique; });
    var cap = 3 + (level >= 3 ? 1 : 0) + (level >= 5 ? 1 : 0) - granted.length;
    var known = ch.resonances || [];
    var pool = F.resonances.filter(function (r) { return !r.unique && r.unlock <= level; });
    var head = el("div.row.wrap", { style: { gap: "8px", alignItems: "baseline", margin: "10px 0 6px" } }, [
      el("label.fl", { text: "Base Resonances Known" }),
      el("span.chip" + (known.length >= cap ? ".on" : ""), { style: { fontSize: "10px" }, text: known.length + " / " + cap + " chosen" }),
      el("span", { style: { fontFamily: "var(--mono)", fontSize: "10px", color: "var(--text3)" },
        text: granted.length ? "3 at L1, +1 at L3, +1 at L5; " + granted[0].name + " is granted" : "3 at L1, +1 at L3, +1 at L5; click to learn" })
    ]);
    var chipRow = el("div.row.wrap", { style: { gap: "6px" } });
    granted.forEach(function (r) {
      chipRow.appendChild(el("span.chip", {
        title: r.focus + " · " + r.damage + " · Unique Resonance, granted by your subclass and not chosen. No other Shaper can learn it.",
        style: { fontSize: "10.5px", color: "var(--gold)", borderColor: "var(--gold)", cursor: "default",
                 boxShadow: "0 0 9px var(--gold)" }
      }, [el("span", { text: "◆ " + r.name })]));
    });
    pool.forEach(function (r) {
      var on = known.indexOf(r.key) !== -1, full = !on && known.length >= cap;
      chipRow.appendChild(el("span.chip", {
        title: r.focus + " · " + r.damage + (r.unlock > 1 ? " · eligible at L" + r.unlock : ""),
        style: { fontSize: "10.5px", color: "var(--flow)", borderColor: "var(--flow)",
                 cursor: full ? "not-allowed" : "pointer", borderStyle: on ? "solid" : "dashed",
                 opacity: on ? 1 : (full ? .3 : .65), boxShadow: on ? "0 0 9px var(--flow)" : "none" },
        onclick: function () {
          if (full) { toast("You know " + cap + " Resonances at Level " + level + "."); return; }
          store.update(function (c) { c.resonances = c.resonances || []; var i = c.resonances.indexOf(r.key); if (i >= 0) c.resonances.splice(i, 1); else c.resonances.push(r.key); });
        }
      }, [el("span", { text: (on ? "✓ " : "") + r.name })]));
    });
    return el("div", { style: { marginTop: "4px" } }, [head, chipRow]);
  }

  /* ---------- STEP 6: SKILLS (Training Point economy) ---------- */
  var TP = eng.tp;
  function stepInto(tier) { return TP.STEP_COST[tier] || 0; }
  function tierLevelReq(tier) { return TP.TIER_LEVEL_REQ[tier] || 1; }

  function raiseSkill(ch, key) {
    var b = eng.trainingBudget(ch);
    var eff = eng.effectiveSkillTier(ch, key);
    var idx = R.profOrder.indexOf(eff);
    if (idx >= R.profOrder.length - 1) { toast("Already at Mastery."); return; }
    var next = R.profOrder[idx + 1];
    if (ch.level < tierLevelReq(next)) { toast(R.profTiers[next].name + " requires level " + tierLevelReq(next) + "+."); return; }
    var cost = stepInto(next);
    if (b.remaining < cost) { toast("Need " + cost + " Training Points, " + b.remaining + " left."); return; }
    store.update(function (c) { c.proficiencies.skills = c.proficiencies.skills || {}; c.proficiencies.skills[key] = next; });
  }
  function lowerSkill(ch, key) {
    var floor = eng.skillFloorTier(ch, key);
    var eff = eng.effectiveSkillTier(ch, key);
    if (R.profOrder.indexOf(eff) <= R.profOrder.indexOf(floor)) {
      toast(floor === "proficient" ? "Proficiency is granted by your background/class; can't refund." : "Already Untrained."); return;
    }
    var prev = R.profOrder[R.profOrder.indexOf(eff) - 1];
    store.update(function (c) {
      c.proficiencies.skills = c.proficiencies.skills || {};
      if (prev === "untrained" && eng.skillFloorTier(c, key) !== "proficient") delete c.proficiencies.skills[key];
      else c.proficiencies.skills[key] = prev;
      var newIdx = Math.max(R.profOrder.indexOf(prev), R.profOrder.indexOf(floor));
      if (newIdx < R.profOrder.indexOf("expertise")) c.specializations = (c.specializations || []).filter(function (x) { return !(x.type === "skill" && x.parent === key); });
      if (newIdx < R.profOrder.indexOf("proficient")) c.skillFocuses = (c.skillFocuses || []).filter(function (x) { return !(x.type === "skill" && x.parent === key); });
    });
  }

  /* ---- Focus & Specialization purchases (four parent types) -------------
     type: "skill" | "weapons" | "vehicles" | "tools" (Armor is never a valid
     parent, so no armor row ever offers these). parent: a skill key or an
     R.gear category name. Multiple Focuses may sit on one parent as long as
     each names a clearly distinct aspect; exactly one Specialization per
     parent. A `granted` Focus is the Free Skill Focus from an Overlapping
     Starting Proficiency: 0 TP and valid from level 1. */
  function parentTier(ch, type, parent) {
    return type === "skill" ? eng.effectiveSkillTier(ch, parent) : eng.effectiveGearTier(ch, type, parent);
  }
  function parentLabel(type, parent) {
    if (type !== "skill") return parent;
    var sk = R.skillByKey[parent]; return sk ? sk.name : parent;
  }
  function focusAspectHint(type, parent) {
    // the Signature Weapons chapter moved to the Game Master's Toolkit (data/launch.js)
    if (type === "weapons") return (EN.launch && EN.launch.holds.toolkit && EN.launch.toolkit.signature)
      ? "a weapon type: Machine Pistol" : "a weapon type: Machine Pistol, or a named Signature Weapon";
    if (type === "vehicles") return "a vehicle type: Motorcycle, VTOL";
    if (type === "tools") return "a kind of work: Surgical Support, Demolitions";
    return R.focusExamples[parent] || "…";
  }
  function addFocus(ch, type, parent) {
    var existing = (ch.skillFocuses || []).filter(function (x) { return x.type === type && x.parent === parent; });
    if (existing.some(function (x) { return !(x.aspect || "").trim(); })) { toast("Name the existing Focus's aspect first; each Focus on a parent needs a clearly distinct aspect."); return; }
    if (ch.level < TP.FOCUS_LEVEL_REQ) { toast("Skill Focus requires level " + TP.FOCUS_LEVEL_REQ + "+ (Free overlap Focuses are the exception)."); return; }
    if (R.profOrder.indexOf(parentTier(ch, type, parent)) < R.profOrder.indexOf("proficient")) { toast("Be Proficient in " + parentLabel(type, parent) + " first."); return; }
    if (eng.trainingBudget(ch).remaining < TP.FOCUS_COST) { toast("Need " + TP.FOCUS_COST + " Training Point."); return; }
    store.update(function (c) { c.skillFocuses = c.skillFocuses || []; c.skillFocuses.push({ type: type, parent: parent, aspect: "", granted: false }); });
  }
  function removeFocus(ch, f) {
    store.update(function (c) { c.skillFocuses = (c.skillFocuses || []).filter(function (x) { return x !== f; }); });
  }
  function toggleSpec(ch, type, parent) {
    var has = (ch.specializations || []).some(function (x) { return x.type === type && x.parent === parent; });
    if (has) { store.update(function (c) { c.specializations = (c.specializations || []).filter(function (x) { return !(x.type === type && x.parent === parent); }); }); return; }
    if (ch.level < TP.SPEC_LEVEL_REQ) { toast("Specialization requires level " + TP.SPEC_LEVEL_REQ + "+."); return; }
    if (R.profOrder.indexOf(parentTier(ch, type, parent)) < R.profOrder.indexOf("expertise")) { toast("Need Expertise in " + parentLabel(type, parent) + " first."); return; }
    if (eng.trainingBudget(ch).remaining < TP.SPEC_COST) { toast("Need " + TP.SPEC_COST + " Training Point."); return; }
    store.update(function (c) { c.specializations = c.specializations || []; c.specializations.push({ type: type, parent: parent, aspect: "" }); });
  }
  function focusAspectInput(ch, listName, rec) {
    return el("input", { type: "text", value: rec.aspect || "", placeholder: "aspect: " + focusAspectHint(rec.type, rec.parent),
      style: { width: "220px", padding: "3px 8px", fontSize: "13px" },
      oninput: function (e) { var v = e.target.value; store.update(function (c) { var o = (c[listName] || []).find(function (x) { return x === rec; }); if (o) o.aspect = v; }, { silent: true }); } });
  }
  // the Focus/Spec purchase sub-row shared by skill rows and gear rows
  function focusSpecSub(ch, type, parent) {
    var tIdx = R.profOrder.indexOf(parentTier(ch, type, parent));
    var sub = [];
    var focuses = (ch.skillFocuses || []).filter(function (x) { return x.type === type && x.parent === parent; });
    var spec = (ch.specializations || []).find(function (x) { return x.type === type && x.parent === parent; });
    if (tIdx >= R.profOrder.indexOf("proficient")) {
      focuses.forEach(function (f) {
        sub.push(el("span.chip", { title: f.granted ? "Free Skill Focus from an overlapping Background/Class grant (0 TP, valid from level 1)" : "Skill Focus (1 TP): +Caliber on rolls inside the aspect",
          style: { color: "var(--gold)", borderColor: "var(--gold)", fontSize: "10px" } }, f.granted ? "FREE FOCUS" : "FOCUS"));
        sub.push(focusAspectInput(ch, "skillFocuses", f));
        sub.push(el("button.btn.sm.ghost", { title: f.granted ? "Drop this Free Focus (the overlap prompt reopens)" : "Refund this Focus",
          style: { padding: "2px 8px", color: "var(--text3)" }, onclick: function () { removeFocus(ch, f); } }, "✕"));
      });
      sub.push(el("button.btn.sm", { title: "Skill Focus · 1 TP · L3+ · adds Caliber to rolls inside a narrow aspect of " + parentLabel(type, parent),
        style: { color: "var(--gold)", borderColor: "var(--gold)" }, onclick: function () { addFocus(ch, type, parent); } }, "+ Focus · 1TP"));
    }
    if (tIdx >= R.profOrder.indexOf("expertise")) {
      sub.push(el("button.btn.sm" + (spec ? ".flow" : ""), { title: "Specialization · 1 TP · L6+ · one per parent · crit range +1 and +2 Edge Dice inside the aspect",
        onclick: function () { toggleSpec(ch, type, parent); } }, spec ? "✓ Spec" : "+ Spec · 1TP"));
      if (spec) sub.push(focusAspectInput(ch, "specializations", spec));
    }
    return sub.length ? el("div.row.wrap", { style: { gap: "8px", marginTop: "6px", alignItems: "center" } }, sub) : null;
  }

  // refund a skill down to a specific tier (used by the purchase log)
  function lowerSkillTo(ch, key, toTier) {
    store.update(function (c) {
      c.proficiencies.skills = c.proficiencies.skills || {};
      var floor = eng.skillFloorTier(c, key);
      if (toTier === "untrained" && floor !== "proficient") delete c.proficiencies.skills[key];
      else c.proficiencies.skills[key] = toTier;
      var newIdx = Math.max(R.profOrder.indexOf(toTier), R.profOrder.indexOf(floor));
      if (newIdx < R.profOrder.indexOf("expertise")) c.specializations = (c.specializations || []).filter(function (x) { return !(x.type === "skill" && x.parent === key); });
      if (newIdx < R.profOrder.indexOf("proficient")) c.skillFocuses = (c.skillFocuses || []).filter(function (x) { return !(x.type === "skill" && x.parent === key); });
    });
  }

  /* ---- Gear proficiencies (weapons / armor / tools / vehicles) ---------- */
  function gearUpgradable(bucket) { return R.gearUpgradable[bucket] !== false; }
  function ensureGear(c, bucket) { if (!c.proficiencies[bucket] || Array.isArray(c.proficiencies[bucket])) c.proficiencies[bucket] = {}; }
  function acquireGear(ch, bucket, cat) {
    if (eng.effectiveGearTier(ch, bucket, cat) !== "untrained") return;
    if (eng.trainingBudget(ch).remaining < 1) { toast("Need 1 Training Point."); return; }
    store.update(function (c) { ensureGear(c, bucket); c.proficiencies[bucket][cat] = "proficient"; });
  }
  function upgradeGear(ch, bucket, cat) {
    if (!gearUpgradable(bucket)) { toast("Armor proficiencies can't be upgraded to higher tiers."); return; }
    var idx = R.profOrder.indexOf(eng.effectiveGearTier(ch, bucket, cat));
    var next = R.profOrder[idx + 1];
    if (!next) { toast("Already at Mastery."); return; }
    if (ch.level < tierLevelReq(next)) { toast(TIER_LABEL[next] + " requires level " + tierLevelReq(next) + "+."); return; }
    var cost = stepInto(next);
    if (eng.trainingBudget(ch).remaining < cost) { toast("Need " + cost + " Training Points."); return; }
    store.update(function (c) { ensureGear(c, bucket); c.proficiencies[bucket][cat] = next; });
  }
  function refundGearTo(ch, bucket, cat, toTier) {
    store.update(function (c) {
      ensureGear(c, bucket);
      var floor = eng.gearFloorTier(c, bucket, cat);
      if (toTier === "untrained" && floor !== "proficient") delete c.proficiencies[bucket][cat];
      else c.proficiencies[bucket][cat] = toTier;
      // dropping the category strips its Focuses/Specialization, same as skills
      var newIdx = Math.max(R.profOrder.indexOf(toTier), R.profOrder.indexOf(floor));
      if (newIdx < R.profOrder.indexOf("expertise")) c.specializations = (c.specializations || []).filter(function (x) { return !(x.type === bucket && x.parent === cat); });
      if (newIdx < R.profOrder.indexOf("proficient")) c.skillFocuses = (c.skillFocuses || []).filter(function (x) { return !(x.type === bucket && x.parent === cat); });
    });
  }
  function refundGear(ch, bucket, cat) {
    var floor = eng.gearFloorTier(ch, bucket, cat), eff = eng.effectiveGearTier(ch, bucket, cat);
    if (R.profOrder.indexOf(eff) <= R.profOrder.indexOf(floor)) { toast(floor === "proficient" ? "Granted by class/background; can't refund." : "Untrained."); return; }
    refundGearTo(ch, bucket, cat, R.profOrder[R.profOrder.indexOf(eff) - 1]);
  }

  function gearRow(ch, bucket, cat) {
    var floor = eng.gearFloorTier(ch, bucket, cat);
    var eff = eng.effectiveGearTier(ch, bucket, cat);
    var idx = R.profOrder.indexOf(eff);
    var aboveFloor = idx > R.profOrder.indexOf(floor);
    var granted = floor === "proficient";
    var budget = eng.trainingBudget(ch);
    var right = [];
    if (aboveFloor) right.push(el("button.btn.sm.ghost", { title: "Refund one tier", style: { padding: "3px 8px", color: "var(--text3)" }, onclick: function () { refundGear(ch, bucket, cat); } }, "↩"));
    right.push(el("span", { style: { minWidth: "76px", textAlign: "right", fontFamily: "var(--disp)", letterSpacing: ".04em", fontWeight: eff === "mastery" ? "700" : "500", color: TIER_COLOR[eff] }, text: TIER_LABEL[eff] }));
    if (eff === "untrained") {
      var ok = budget.remaining >= 1;
      right.push(el("button.btn.sm" + (ok ? ".primary" : ""), { disabled: !ok, style: { minWidth: "138px" }, title: ok ? "Spend 1 TP" : "Need 1 TP", onclick: function () { acquireGear(ch, bucket, cat); } }, "ACQUIRE (1 TP)"));
    } else if (!gearUpgradable(bucket)) {
      right.push(el("span.help", { style: { margin: 0, minWidth: "138px", textAlign: "right" }, text: "- acquired -" }));
    } else {
      var next = R.profOrder[idx + 1];
      if (next) {
        var cost = stepInto(next), req = tierLevelReq(next);
        var blocked = ch.level < req || budget.remaining < cost;
        var why = ch.level < req ? (TIER_LABEL[next] + " requires level " + req + "+") : (budget.remaining < cost ? ("Need " + cost + " TP") : ("Spend " + cost + " TP"));
        right.push(el("button.btn.sm" + (blocked ? "" : ".primary"), { disabled: blocked, title: why, style: { minWidth: "138px" }, onclick: function () { upgradeGear(ch, bucket, cat); } }, UP_VERB[next] + " (" + cost + " TP)"));
      } else right.push(el("span.help", { style: { margin: 0, minWidth: "138px", textAlign: "right" }, text: "Max tier reached" }));
    }
    var head = el("div.row", { style: { gap: "10px", alignItems: "center" } }, [
      el("div", { style: { flex: 1, minWidth: "120px" } }, [el("span", { text: cat }), bucket === "tools" ? heldTag("tool", cat) : null, granted ? el("span.badge", { style: { marginLeft: "8px" }, title: "Granted free by class/background", text: "GRANTED" }) : null]),
      el("div.row", { style: { gap: "8px", alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" } }, right)
    ]);
    // Weapon, Tool, and Vehicle categories take Focus/Specialization like
    // skills do. Armor is never a valid parent, so armor rows never offer them.
    var subRow = bucket === "armor" ? null : focusSpecSub(ch, bucket, cat);
    return el("div", { style: { padding: "7px 2px", borderBottom: "1px solid rgba(35,48,68,.5)" } }, [head, subRow]);
  }
  // rule: an optional Codex anchor for a "?" chip on the heading
  function gearSection(ch, bucket, title, note, rule) {
    return [el("div.section-title", null, [document.createTextNode(title), rule ? EN.ui.ruleChip(rule, { title: title }) : null, el("span.line")]),
      note ? el("p.help", { style: { marginBottom: "4px" }, text: note }) : null
    ].concat(R.gear[bucket].filter(function (cat) {
      // a Freelancer's Companion Tool Category (Culinary Tools) is offered while Supplemental
      // content is on, and stays listed for a character who already has it
      return bucket !== "tools" || offered("tool", cat, eng.effectiveGearTier(ch, bucket, cat) !== "untrained" ? cat : null);
    }).map(function (cat) { return gearRow(ch, bucket, cat); }));
  }

  // Derive a granular, refundable ledger of every current TP expenditure.
  function buildPurchaseLog(ch) {
    var out = [];
    R.skills.forEach(function (s) {
      var fIdx = R.profOrder.indexOf(eng.skillFloorTier(ch, s.key));
      var eIdx = R.profOrder.indexOf(eng.effectiveSkillTier(ch, s.key));
      for (var i = fIdx + 1; i <= eIdx; i++) {
        (function (t, below) { out.push({ label: s.name + " → " + TIER_LABEL[t], cost: stepInto(t), refund: function () { lowerSkillTo(ch, s.key, below); } }); })(R.profOrder[i], R.profOrder[i - 1]);
      }
    });
    (ch.skillFocuses || []).forEach(function (f) {
      out.push({ label: parentLabel(f.type, f.parent) + " · Focus" + (f.aspect ? " (" + f.aspect + ")" : "") + (f.granted ? " · FREE, overlap grant" : ""),
        cost: f.granted ? 0 : TP.FOCUS_COST, refund: function () { removeFocus(ch, f); } });
    });
    (ch.specializations || []).forEach(function (sp) {
      out.push({ label: parentLabel(sp.type, sp.parent) + " · Specialization" + (sp.aspect ? " (" + sp.aspect + ")" : ""),
        cost: TP.SPEC_COST, refund: function () { store.update(function (c) { c.specializations = (c.specializations || []).filter(function (x) { return x !== sp; }); }); } });
    });
    // a language learned with a Training Point (one learned in Downtime costs none and is not a purchase)
    eng.learnedLanguages(ch).forEach(function (l) {
      if (l.via !== "tp") return;
      out.push({ label: (String(l.name || "").trim() || "Unnamed language") + " · Language", cost: TP.LANG_COST, refund: function () { removeLanguage(ch, l.id); } });
    });
    ["weapons", "armor", "tools", "vehicles"].forEach(function (bucket) {
      R.gear[bucket].forEach(function (cat) {
        var fIdx = R.profOrder.indexOf(eng.gearFloorTier(ch, bucket, cat));
        var eIdx = R.profOrder.indexOf(eng.effectiveGearTier(ch, bucket, cat));
        for (var i = fIdx + 1; i <= eIdx; i++) {
          (function (t, below) { out.push({ label: cat + " → " + TIER_LABEL[t], cost: stepInto(t), refund: function () { refundGearTo(ch, bucket, cat, below); } }); })(R.profOrder[i], R.profOrder[i - 1]);
        }
      });
    });
    return out;
  }
  /* LANGUAGES (the Languages handoff, 31 Oct 2026). Common Trade and the species tongue are fixed (derived);
     more are learned for 1 Training Point (any level) or four weeks of Downtime with a teacher, which costs no
     TP and is not tracked as an activity (the app keeps no Downtime activity log, so the player records it
     here). A tongue picked from the list carries its `kind`, so one that belongs to another body (Root-code,
     Machine Cant, a Chimera dialect, an Outsider tongue) gets the "understand only" toggle, on by default. */
  var _langPick = "";
  function languageOptions() {
    var L = R.languages || {};
    return (L.human || []).map(function (h) { return { name: h.name, kind: "humans" }; })
      .concat((L.bodyBound || []).map(function (b) { return { name: b.name, kind: b.kind }; }));
  }
  function addLanguage(ch, via) {
    var opt = languageOptions().filter(function (o) { return o.name === _langPick; })[0];
    var name = opt ? opt.name : "";
    if (opt && eng.languages(ch).some(function (l) { return l.name.toLowerCase() === name.toLowerCase(); })) { toast("You already know " + name + "."); return; }
    if (via === "tp") {
      if (ch.level < TP.LANG_LEVEL_REQ) { toast("A Language requires level " + TP.LANG_LEVEL_REQ + "+."); return; }
      if (eng.trainingBudget(ch).remaining < TP.LANG_COST) { toast("Need " + TP.LANG_COST + " Training Point."); return; }
    }
    store.update(function (c) {
      c.languages = Array.isArray(c.languages) ? c.languages : [];
      c.languages.push({ id: "lg_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: name, kind: opt ? opt.kind : null, via: via, understandOnly: true });
    });
    _langPick = "";
  }
  function removeLanguage(ch, id) {
    store.update(function (c) { c.languages = (c.languages || []).filter(function (x) { return x && x.id !== id; }); });
  }
  function languagesPanel(ch) {
    var L = R.languages || {}, list = eng.languages(ch), budget = eng.trainingBudget(ch);
    var rows = list.map(function (l) {
      var src = l.source === "common" ? "COMMON" : l.source === "species" ? "SPECIES" : l.source === "downtime" ? "DOWNTIME" : TP.LANG_COST + " TP";
      var rec = l.id ? (ch.languages || []).filter(function (x) { return x && x.id === l.id; })[0] : null;
      return el("div.row.lang-row", { dataset: { lang: l.name, src: l.source }, style: { gap: "8px", alignItems: "center", padding: "5px 9px", marginBottom: "3px", background: "var(--bg1)", border: "1px solid var(--border)", borderRadius: "3px", flexWrap: "wrap" } }, [
        rec ? el("input.lang-name", { type: "text", value: rec.name || "", placeholder: "Name the language", style: { flex: "1 1 160px", padding: "3px 8px", fontSize: "13px" },
                oninput: function (e) { var v = e.target.value; store.update(function (c) { var o = (c.languages || []).filter(function (x) { return x && x.id === rec.id; })[0];
                  if (!o) return; o.name = v;
                  // a typed name that matches a known tongue takes its kind, so Root-code typed by hand still gets "understand only"
                  var m = languageOptions().filter(function (x) { return x.name.toLowerCase() === v.trim().toLowerCase(); })[0];
                  o.kind = m ? m.kind : null; }, { silent: true }); },
                onchange: function () { EN.app.render(); } })
            : el("span", { style: { flex: "1 1 160px", color: "var(--text2)", fontSize: "13.5px" }, text: l.name }),
        el("span.badge", { title: l.source === "species" ? "Your species' language" : l.source === "common" ? "Everyone in Elysium speaks Common Trade" : l.source === "downtime" ? "Learned in four weeks of Downtime with a teacher" : "Learned with a Training Point", text: src }),
        rec && eng.canUnderstandOnly(ch, rec) ? el("label.lang-uo", { title: L.bodyText || "", style: { display: "flex", alignItems: "center", gap: "4px", fontSize: "11.5px", color: "var(--text2)" } }, [
          el("input", { type: "checkbox", checked: rec.understandOnly !== false, onchange: function (e) { var v = e.target.checked; store.update(function (c) { var o = (c.languages || []).filter(function (x) { return x && x.id === rec.id; })[0]; if (o) o.understandOnly = v; }); } }),
          document.createTextNode("understand only")]) : null,
        rec ? el("button.btn.sm.danger", { title: rec.via === "tp" ? "Refund this language (" + TP.LANG_COST + " TP)" : "Remove this language", style: { padding: "2px 9px" }, onclick: function () { removeLanguage(ch, rec.id); } }, "✕") : null
      ]);
    });
    var opts = [el("option", { value: "", text: "Type the name after adding" })].concat(languageOptions().map(function (o) {
      return el("option", { value: o.name, selected: _langPick === o.name, text: o.name });
    }));
    var tpBlocked = ch.level < TP.LANG_LEVEL_REQ || budget.remaining < TP.LANG_COST;
    var add = el("div.row.wrap", { style: { gap: "8px", alignItems: "center", marginTop: "8px" } }, [
      el("select.lang-choose", { style: { width: "auto", fontSize: "12px" }, onchange: function (e) { _langPick = e.target.value; } }, opts),
      el("button.btn.sm.lang-add-tp" + (tpBlocked ? "" : ".primary"), { disabled: tpBlocked, title: tpBlocked ? "Need " + TP.LANG_COST + " TP · " + budget.remaining + " left" : "Spend " + TP.LANG_COST + " Training Point",
        onclick: function () { addLanguage(store.active(), "tp"); } }, "+ LANGUAGE (" + TP.LANG_COST + " TP)"),
      el("button.btn.sm.lang-add-dt", { title: L.downtime + ": no Training Point. The app does not track Downtime activities, so record it here once it is done.",
        onclick: function () { addLanguage(store.active(), "downtime"); } }, "+ LEARNED IN DOWNTIME")
    ]);
    return collapsiblePanel("languages", "Languages", "COMMON TRADE · SPECIES · LEARNED", [
      el("p.help", { style: { margin: "0 0 6px" }, text: (L.commonText || "") + " " + (L.learn || "") })
    ].concat(rows).concat([add,
      el("p.help", { style: { margin: "8px 0 0", color: "var(--text3)" }, text: (L.bodyText || "") + " " + (L.translation || "") })
    ]), { corners: true });
  }
  function purchaseLogPanel(ch) {
    var entries = buildPurchaseLog(ch);
    var total = entries.reduce(function (a, e) { return a + e.cost; }, 0);
    var body;
    if (!entries.length) body = [el("p.help", { text: "No Training Point purchases yet. Acquire skills or gear above to populate the ledger." })];
    else body = entries.map(function (e) {
      return el("div.row", { style: { gap: "8px", alignItems: "center", padding: "5px 9px", marginBottom: "3px", background: "var(--bg1)", border: "1px solid var(--border)", borderRadius: "3px" } }, [
        el("span", { style: { flex: 1, color: "var(--text2)", fontSize: "13.5px" }, text: e.label }),
        el("span.badge", { text: e.cost + " TP" }),
        el("button.btn.sm.danger", { title: "Refund this purchase", style: { padding: "2px 9px" }, onclick: e.refund }, "✕")
      ]);
    });
    return collapsiblePanel("purchaseLog", "Purchase Log", "LEDGER · " + total + " TP SPENT", body, { corners: true });
  }

  function skillRow(ch, s) {
    var floor = eng.skillFloorTier(ch, s.key);
    var effIdx = R.profOrder.indexOf(s.tier);
    var aboveFloor = effIdx > R.profOrder.indexOf(floor);
    var next = R.profOrder[effIdx + 1];
    var budget = eng.trainingBudget(ch);

    // right cluster: [refund] [tier label] [upgrade button | "Max tier reached"]
    var right = [];
    if (aboveFloor) right.push(el("button.btn.sm.ghost", { title: "Refund one tier", style: { padding: "3px 8px", color: "var(--text3)" }, onclick: function () { lowerSkill(ch, s.key); } }, "↩"));
    right.push(el("span", { style: { minWidth: "76px", textAlign: "right", fontFamily: "var(--disp)", letterSpacing: ".04em", fontWeight: s.tier === "mastery" ? "700" : "500", color: TIER_COLOR[s.tier] }, title: s.profBonus ? "d20 " + eng.fmtMod(s.total) + " · passive " + s.passive + (s.passiveFocus || []).map(function (pf) { return " · " + eng.fmtPassiveFocus(pf); }).join("") : "", text: TIER_LABEL[s.tier] }));
    if (next) {
      var cost = stepInto(next), req = tierLevelReq(next);
      var blocked = ch.level < req || budget.remaining < cost;
      var why = ch.level < req ? (TIER_LABEL[next] + " requires level " + req + "+") : (budget.remaining < cost ? ("Need " + cost + " TP · " + budget.remaining + " left") : ("Spend " + cost + " TP"));
      right.push(el("button.btn.sm" + (blocked ? "" : ".primary"), { disabled: blocked, title: why, style: { minWidth: "138px" }, onclick: function () { raiseSkill(ch, s.key); } }, UP_VERB[next] + " (" + cost + " TP)"));
    } else {
      right.push(el("span.help", { style: { margin: 0, minWidth: "138px", textAlign: "right" }, text: "Max tier reached" }));
    }

    var head = el("div.row", { style: { gap: "10px", alignItems: "center" } }, [
      el("div", { style: { flex: 1, minWidth: "120px" } }, [
        el("span", { text: s.name }),
        el("span.att", { style: { marginLeft: "7px" }, text: "(" + s.attr + ")" }),
        s.granted ? el("span.badge", { style: { marginLeft: "8px" }, title: "Granted free by background/class", text: "GRANTED" }) : null
      ]),
      el("div.row", { style: { gap: "8px", alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" } }, right)
    ]);

    // Focus / Specialization appear only once requirements are met
    var subRow = focusSpecSub(ch, "skill", s.key);
    return el("div", { style: { padding: "8px 2px", borderBottom: "1px solid rgba(35,48,68,.5)" } }, [head, subRow]);
  }

  // Skills + gear + purchase log + versatile, as an array of blocks (merged
  // into the Advance step beneath Advancement Type).
  /* The price strip under TRAINING PTS, read from EN.rules.training.costs: the one copy of
     what a Training Point buys, which the Codex's Skills & Proficiencies prints in full. */
  function tpCostLine(color) {
    var costs = (R.training || {}).costs || [];
    var p = el("p.help", { style: { margin: 0, color: color } });
    costs.forEach(function (c, i) {
      if (i) p.appendChild(document.createTextNode("\u00a0|\u00a0 "));
      p.appendChild(el("b", { text: c.short }));
      p.appendChild(document.createTextNode(" " + c.tp + "TP \u00b7 " + (c.level > 1 ? "L" + c.level + "+" : "any")));
    });
    return p;
  }
  // "your first 5 arrive at level 3", from EN.rules.trainingPointLevels
  function firstTpText() {
    var lv = Object.keys(R.trainingPointLevels || {}).map(Number).sort(function (a, b) { return a - b; });
    return lv.length ? "No Training Points yet; your first " + R.trainingPointLevels[lv[0]] + " arrive at level " + lv[0] + "." : "No Training Points yet.";
  }
  function skillsBlocks(ch, d) {
    var b = d.trainingPoints;
    var overspent = b.remaining < 0;
    var tpKey = "L" + d.level;
    var T = R.training || {};
    return [
      collapsiblePanel("skillLoadout", "Skill Loadout", "PROFICIENCY MATRIX", [
        el("div.row.wrap", { style: { gap: "16px", alignItems: "center" } }, [
          EN.ui.stat("TRAINING PTS", b.remaining, "of " + b.total, false),
          el("div", { style: { flex: 1, minWidth: "220px" } }, [
            tpCostLine(overspent ? "var(--danger)" : "var(--text3)"),
            b.total === 0 ? el("p.help", { style: { color: "var(--warn)", margin: "4px 0 0" }, text: firstTpText() }) : null,
            overspent ? el("p.help", { style: { color: "var(--danger)", margin: "4px 0 0" }, text: "Over budget; refund some upgrades (↩)." }) : null
          ])
        ]),
        el("div.section-title", null, [document.createTextNode("Skill Tiers"), EN.ui.ruleChip("sk-skills/proficiency-tiers"), el("span.line")]),
        EN.ui.ruleText(el("p.help", { style: { marginBottom: "6px" } }), (T.grants ? T.grants + " " : "") + "Focus & Specialization buttons appear once a skill qualifies."),
        el("div", null, d.skills.map(function (s) { return skillRow(ch, s); }))
      ], { corners: true, attention: b.remaining > 0, dismissKey: tpKey, attentionTitle: "Unspent Training Points; click to dismiss", rule: "sk-skills/training-points", tour: "skill-loadout" }),
      el("div", { style: { height: "14px" } }),
      collapsiblePanel("gearProficiencies", "Gear Proficiencies", "WEAPONS · ARMOR · TOOLS · VEHICLES", [].concat(
        // "Vehicles" here is a proficiency bucket, not the Vehicles rules panel, so that one link is held back
        T.gearRule ? [EN.ui.ruleText(el("p.help"), T.gearRule, { self: ["ref-vehicles"] })] : [],
        gearSection(ch, "weapons", "Weapon Proficiencies", null),
        gearSection(ch, "armor", "Armor Proficiencies", T.armorNote || null),
        gearSection(ch, "tools", "Tool Proficiencies", null),
        gearSection(ch, "vehicles", "Vehicle Proficiencies", null, "vc-piloting/vehicle-proficiencies")
      ), { corners: true, attention: b.remaining > 0, dismissKey: tpKey, attentionTitle: "Unspent Training Points; click to dismiss", rule: "sk-skills/gear-proficiencies" }),
      el("div", { style: { height: "14px" } }),
      languagesPanel(ch),
      el("div", { style: { height: "14px" } }),
      purchaseLogPanel(ch),
      el("div", { style: { height: "14px" } }),
      collapsiblePanel("versatileSkills", "Versatile Skills", "DERIVED · NOT TRAINED DIRECTLY", [
        (EN.versatile || {}).rule ? EN.ui.ruleText(el("p.help"), EN.versatile.rule) : null,
        el("div.row.wrap", { style: { marginTop: "8px" } }, R.versatileSkills.map(function (v) { return el("span.chip", { title: v.desc, text: v.name }); }))
      ], { corners: true, rule: "sk-skills/versatile-skills" })
    ];
  }
  var TIER_LABEL = { untrained: "Untrained", proficient: "Proficient", expertise: "Expert", mastery: "Mastery" };
  var UP_VERB = { proficient: "ACQUIRE", expertise: "→ EXPERT", mastery: "→ MASTERY" };
  var TIER_COLOR = { untrained: "var(--text3)", proficient: "var(--text)", expertise: "var(--accent)", mastery: "var(--gold)" };

  /* The milestone pace is read, not retyped: EN.rules.milestonePace() reads the PHB pace the
     GM's Payroll keeps (EN.gmBook.payroll.milestones.levelUp), and the timing line is
     EN.rules.advancement.when. The words "Milestones" link to the Codex's Milestones entry. */
  function milestoneLine(p, lead, tail) {
    var pace = R.milestonePace ? R.milestonePace() : null;
    if (pace) EN.ui.ruleText(p, lead + pace + tail);
    EN.ui.ruleText(p, ((R.advancement || {}).when) || "");
    var chip = EN.ui.ruleChip("sk-advance/milestones");
    if (chip) { chip.style.marginLeft = "6px"; p.appendChild(chip); }
    return p;
  }
  // "Milestone default: ... +5 Training Points arrive at L3, L6, and L10. Update during downtime, never mid-firefight."
  function advanceHelp(p) {
    var pace = R.milestonePace ? R.milestonePace() : null;
    var by = R.trainingPointLevels || {};
    var lv = Object.keys(by).map(Number).sort(function (a, b) { return a - b; });
    var same = lv.every(function (l) { return by[l] === by[lv[0]]; });
    var tp = !lv.length ? "" : same
      ? "+" + by[lv[0]] + " Training Points arrive at " + lv.map(function (l) { return "L" + l; }).join(", ").replace(/, (L\d+)$/, ", and $1") + ". "
      : lv.map(function (l) { return "+" + by[l] + " Training Points at L" + l; }).join(", ") + ". ";
    return EN.ui.ruleText(p, (pace ? "Milestone default: level after " + pace + ". " : "") + tp + "Update during downtime, never mid-firefight.");
  }

  // Milestone tracker (shown in Milestone advancement mode)
  function milestoneTracker(ch) {
    var m = ch.milestones || { major: 0, minor: 0, notes: "" };
    function bump(field, delta) {
      store.update(function (c) {
        c.milestones = c.milestones || { major: 0, minor: 0, notes: "" };
        c.milestones[field] = Math.max(0, (c.milestones[field] || 0) + delta);
      });
    }
    function card(title, field, color, caption) {
      return el("div", { style: { flex: 1, minWidth: "220px", background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: "var(--r)", padding: "12px 14px", textAlign: "center" } }, [
        el("div.k", { style: { fontFamily: "var(--disp)", fontSize: "10px", letterSpacing: ".16em", textTransform: "uppercase", color: "var(--text3)" }, text: title }),
        el("div.stepper", { style: { marginTop: "6px" } }, [
          el("button", { disabled: (m[field] || 0) <= 0, onclick: function () { bump(field, -1); } }, "−"),
          el("span", { style: { fontFamily: "var(--mono)", fontSize: "28px", minWidth: "44px", textAlign: "center", color: color, textShadow: "0 0 14px " + color }, text: String(m[field] || 0) }),
          el("button", { onclick: function () { bump(field, 1); } }, "+")
        ]),
        el("p.help", { style: { color: color, marginTop: "6px", opacity: .75 }, text: caption })
      ]);
    }
    return el("div", null, [
      milestoneLine(el("p.help", { style: { marginTop: 0, marginBottom: "12px" } }), "Standard pacing: level up after **", "**. "),
      el("div.row.wrap", { style: { gap: "12px" } }, [
        card("Major Milestones", "major", "var(--accent)", "Major contract, vital asset secured, faction shift"),
        card("Minor Milestones", "minor", "var(--flow)", "Session goal, key lead, minor alliance")
      ]),
      el("div", { style: { marginTop: "12px" } }, [
        el("button.btn.sm", { onclick: function () { store.update(function (c) { c.milestones = c.milestones || {}; c.milestones.major = 0; c.milestones.minor = 0; }); toast("Milestone counters reset."); } }, "RESET MILESTONES")
      ]),
      el("div", { style: { marginTop: "12px" } }, [
        el("label.fl", { text: "Milestone Notes (preserved on reset)" }),
        el("textarea", { placeholder: "Track what happened this arc…", text: (m.notes || ""),
          oninput: function (e) { store.update(function (c) { c.milestones = c.milestones || { major: 0, minor: 0, notes: "" }; c.milestones.notes = e.target.value; }, { silent: true }); } })
      ])
    ]);
  }

  /* ---------- STEP 7: ADVANCE (leveling) ---------- */
  function stepAdvance(ch, d) {
    var cls = eng.getClass(ch.class);
    var blocks = [];
    // level control
    blocks.push(EN.ui.panel("Advancement", "LVL " + d.level + " · CALIBER " + d.caliber, [
      el("div.row.wrap.between", null, [
        el("div.row", null, [
          (function () {
            if (ch.level <= 1) return el("button.btn.sm", { disabled: true }, "− LEVEL");
            var lost = Object.keys(ch.universalUpgrades || {}).filter(function (k) { return Number(k) >= ch.level; }).length;
            return EN.ui.armButton("lvldown:" + ch.meta.id, {
              label: "− LEVEL",
              armedLabel: "DROP TO " + (ch.level - 1) + "?",
              title: "Levels only rise. This is a correction for a level entered by mistake.",
              armedTitle: "Drops to " + (ch.level - 1) + " and permanently deletes "
                + (lost ? lost + " Universal Upgrade pick" + (lost === 1 ? "" : "s") : "no picks")
                + (ch.level === 4 ? " and your Awakening Evolution" : "") + ". Stepping back up does not restore them.",
              onConfirm: function () { setLevel(ch, ch.level - 1, true); }
            });
          })(),
          el("div.stat", { style: { minWidth: "80px" } }, [el("div.k", { text: "LEVEL" }), el("div.v", { text: ch.level })]),
          el("button.btn.sm", { disabled: ch.level >= R.maxLevel, onclick: function () { setLevel(ch, ch.level + 1); } }, "+ LEVEL")
        ]),
        el("div.row.wrap", null, [
          el("span.chip", { text: "TRAINING PTS " + d.trainingPoints.total }),
          el("span.chip" + (d.flow ? ".flow" : ".on"), { text: d.resource ? d.resource.name + " " + d.resource.max : (d.flow ? "FLOW " + d.flow.max : "") })
        ])
      ]),
      advanceHelp(el("p.help", { style: { marginTop: "10px" } }))
    ], { corners: true }));

    // Advancement Type, mode toggle lives in the header (XP MODE / MILESTONE)
    blocks.push(el("div", { style: { height: "14px" } }));
    var advCollapsed = isCollapsed("advType");
    /* A campaign that has chosen its Advancement Type decides it (js/campaigns.js): the switch shows that type, can't be
       pressed, and says who set it. The sheet's own useXp is left alone underneath, so its choice is back when the
       character leaves. A campaign that has not chosen leaves the switch the player's own. */
    var camp = EN.campaigns, onXp = camp && camp.usesXp ? camp.usesXp(ch) : !!ch.useXp;
    var lockName = camp && camp.lockedBy ? camp.lockedBy(ch) : "";
    // ".lit" keeps the one in force filled while a campaign has both locked, so the switch still says which it is
    var modeToggle = el("div.row", { style: { gap: "4px" } }, [
      el("button.btn.sm" + (onXp ? ".primary.lit" : ""), { disabled: !!lockName, "data-adv": "xp", onclick: function (e) { e.stopPropagation(); store.update(function (c) { c.useXp = true; }); } }, "XP MODE"),
      el("button.btn.sm" + (!onXp ? ".primary.lit" : ""), { disabled: !!lockName, "data-adv": "milestone", onclick: function (e) { e.stopPropagation(); store.update(function (c) { c.useXp = false; }); } }, "MILESTONE")
    ]);
    var advTrack = onXp
      ? el("div.row.wrap", { style: { gap: "12px", alignItems: "flex-end" } }, [
          el("div.field", { style: { margin: 0, minWidth: "160px" } }, [el("label.fl", { text: "Current XP" }),
            el("input", { type: "number", value: ch.xp || 0, oninput: function (e) { store.update(function (c) { c.xp = Number(e.target.value) || 0; }, { silent: true }); } })]),
          d.xpForNext != null ? el("span.help", { text: "Next level at " + d.xpForNext + " XP" }) : el("span.help", { text: "Max level." })
        ])
      : milestoneTracker(ch);
    var advBody = lockName
      ? el("div", null, [el("p.help", { "data-adv": "locked", style: { marginTop: 0, marginBottom: "10px" }, text: "Set by your Admin for " + lockName + "." }), advTrack])
      : advTrack;
    var advPanel = el("div.panel", null, [
      el("div.panel-h.clickable", { onclick: function () { toggleCollapse("advType"); } }, [
        el("h3", { text: "Advancement Type" }), el("span.collapse-caret", { text: advCollapsed ? "▸" : "▾" }), EN.ui.ruleChip("sk-advance/levels-and-xp"), el("span.attn-spacer"), modeToggle
      ]),
      el("div.panel-b", advCollapsed ? { style: { display: "none" } } : null, [advBody])
    ]);
    ["tl", "tr", "bl", "br"].forEach(function (c) { advPanel.appendChild(el("span.corner." + c)); });
    blocks.push(advPanel);

    // merged Skills & Proficiencies content (Skill Loadout, Gear, Purchase Log, Versatile)
    blocks.push(el("div", { style: { height: "14px" } }));
    skillsBlocks(ch, d).forEach(function (n) { blocks.push(n); });

    // Talents, awarded as Universal Upgrades at levels 2, 4, 6, and 8
    blocks.push(el("div", { style: { height: "14px" } }));
    var uuHead = EN.ui.sectionTitle("Universal Upgrade"), uuChip = EN.ui.ruleChip("sk-advance/progression");
    if (uuChip) uuHead.insertBefore(uuChip, uuHead.lastChild);
    blocks.push(uuHead);
    // the picker's hint; its rule names (Universal Upgrade, Awakening Milestone) link to Advancement
    blocks.push(EN.ui.ruleText(el("p.help"), "At **levels 2, 4, 6, and 8** you gain a **Universal Upgrade**. Choose **+2 Attributes** (one by 2, or two by 1, max 20), **Gain Talent**, or **Gain Evolution** (unlock an Additive Feature from your Lineage). At **Level 4**, the **Awakening Milestone** grants one Lineage Evolution for free, on top of your Universal Upgrade. At Level 6+ a slot may instead upgrade a Talent you already have. Whenever you level, you may **retrain** one Talent or Lineage Evolution from an earlier level: one retrain per level, refilled with Talents only (two Talents, or a new Talent and its Upgrade at Level 6+). Until you Submit & File, every slot stays open."));
    blocks.push(editFreelyPanel(ch));
    var uuLevels = [2, 4, 6, 8];
    var anyUU = false;
    uuLevels.forEach(function (L) {
      if (L > ch.level) return;
      anyUU = true;
      var cur = (ch.universalUpgrades || {})[L];
      var mode = slotMode(ch, L);
      var offAt = eng.upgradeSwitchedOffAt ? eng.upgradeSwitchedOffAt(ch, L) : null;
      var summary = (mode === "retrain" ? "Retraining: " : "") + (cur ? (
        cur.type === "attr" ? attrUpgradeSummary(cur) :
        cur.type === "evolution" ? (cur.evolution ? cur.evolution + heldText("lineage", ch.lineage) : "Evolution, choose") :
        cur.type === "talentUpgrade" ? (cur.talent ? "Upgrade: " + talentName(cur.talent) + heldText("talent", cur.talent) + (offAt ? " \u00b7 switched off, needs Level " + offAt.needs : resistPendingIn(ch, cur) ? " \u00b7 choose a damage type" : "") : "Talent Upgrade, choose") :
        (cur.talent ? talentName(cur.talent) + heldText("talent", cur.talent) + (talentAttrPendingIn(ch, cur) ? " · choose an Attribute" : talentSavePendingIn(ch, cur) ? " · choose a Saving Throw Attribute" : "") : "Talent, choose")
      ) : (mode === "freed" ? "Emptied by retrain, refill" : "Unspent"));
      blocks.push(collapsibleEntry("uu-" + L, {
        title: "Level " + L + " · Universal Upgrade", summary: summary,
        attention: !cur || !!offAt || talentAttrPendingIn(ch, cur) || talentSavePendingIn(ch, cur) || resistPendingIn(ch, cur), dismissKey: "L" + d.level,
        attentionTitle: !cur ? "Unspent Universal Upgrade; click to dismiss"
                             : offAt ? "This Upgrade needs Level " + offAt.needs + " and is switched off; click to dismiss"
                             : resistPendingIn(ch, cur)
                               ? "This Upgrade grants Resistance to a damage type and you have not chosen which; click to dismiss"
                               : talentSavePendingIn(ch, cur) && !talentAttrPendingIn(ch, cur)
                                 ? "This Talent adds your Caliber to the saves of a second Attribute and you have not chosen which; click to dismiss"
                                 : "This Talent raises an Attribute and you have not chosen which; click to dismiss",
        filled: !!cur, body: universalUpgradePicker(ch, L)
      }));
      // Level 4 Awakening Milestone, a free, evolution-only bonus slot
      if (L === 4) {
        var awkMode = slotMode(ch, "awakening"), awkPick = eng.awakeningPick(ch), awkRaw = ch.awakeningEvolution;
        /* The Awakening slot holds an Evolution (a bare name, the shape every save has) or, once
           traded by a retrain, a standard Talent ({ type: "talent", talent }). engine.awakeningPick
           reads all of them; a Talent not chosen yet is { type: "talent", talent: null }. */
        var awkTalentMode = !!(awkRaw && typeof awkRaw === "object" && awkRaw.type === "talent");
        var awkEvo = awkPick && awkPick.type === "evolution" ? awkPick.evolution : null;
        var awkTal = awkTalentMode ? (awkRaw.talent || null) : null;
        var awkSlot = awkTal ? { type: "talent", talent: awkTal } : null;
        var awkKids = [];
        if (awkMode === "retrain" || awkMode === "freely" || (awkTalentMode && awkMode === "free")) awkKids.push(el("div.row.wrap", { style: { gap: "8px", marginBottom: "8px" } }, [
          // with Edit freely, a traded Talent refills with Talents only, so it never turns back into an Evolution
          (awkMode === "freely" && awkTalentMode) ? null : el("button.btn.sm" + (!awkTalentMode ? ".primary" : ""), { onclick: function () { store.update(function (c) { var a = c.awakeningEvolution; c.awakeningEvolution = (typeof a === "string") ? a : null; dropOrphanUpgrades(c); pruneTalentAttrPicks(c); }); } }, "GAIN EVOLUTION"),
          (awkMode === "retrain" || awkMode === "freely") ? el("button.btn.sm" + (awkTalentMode ? ".primary" : ""), { title: "Trade this Additive Feature for a standard Talent you meet the prerequisites for", onclick: function () { store.update(function (c) { var a = c.awakeningEvolution; c.awakeningEvolution = { type: "talent", talent: (a && typeof a === "object" && a.type === "talent" && a.talent) || null }; }); } }, "GAIN TALENT") : null
        ]));
        var awkBody = awkTalentMode
          ? talentPicker(ch, "awakening", awkTal, function (c, picked) { c.awakeningEvolution = { type: "talent", talent: picked }; })
          : evolutionSelect(ch, awkEvo, function (name) { store.update(function (c) { c.awakeningEvolution = name; }); });
        if (awkMode === "settled") lockPicker(awkBody);
        awkKids.push(awkBody);
        blocks.push(collapsibleEntry("uu-awakening", {
          title: "Level 4 · Awakening Milestone",
          summary: (awkMode === "retrain" ? "Retraining: " : "") + (awkTal ? talentName(awkTal) + heldText("talent", awkTal) + " (traded for a Talent)" + (talentAttrPendingIn(ch, awkSlot) ? " · choose an Attribute" : talentSavePendingIn(ch, awkSlot) ? " · choose a Saving Throw Attribute" : "")
                   : awkTalentMode ? "Talent, choose" : awkEvo ? awkEvo + heldText("lineage", ch.lineage) : "Free Evolution, choose"),
          attention: !awkPick || talentAttrPendingIn(ch, awkSlot) || talentSavePendingIn(ch, awkSlot), dismissKey: "L" + d.level,
          attentionTitle: !awkPick ? "Free Lineage Evolution unclaimed; click to dismiss" : "This Talent raises an Attribute and you have not chosen which; click to dismiss",
          filled: !!awkPick, gold: true,
          body: el("div", null, [
            EN.ui.ruleText(el("p.help", { style: { margin: "2px 0 8px" } }), "Total mastery of your nature; gain one Lineage Evolution for free, in addition to your Level 4 Universal Upgrade."),
            retrainNote(ch, "awakening", awkMode)
          ].concat(awkKids))
        }));
      }
    });
    if (ch.level < 2) blocks.push(el("div.muted-box", { text: "Your first Universal Upgrade arrives at Level 2." }));
    else if (!anyUU) blocks.push(el("div.muted-box", { text: "No Universal Upgrades available yet." }));

    return el("div", null, blocks);
  }
  /* LEVELS NEVER GO DOWN. Author ruling, 2026-08-30: levels and Caliber only ever rise, and
     the fallen-figure archetype runs on lost Cred and standing rather than lost Caliber. Caliber
     itself needs no guard because it is never stored, only derived from level, so the level is
     the single place the rule can be enforced.

     The guard lives HERE rather than on the button so that any future caller inherits it. A
     decrease still has to be reachable, because a mis-set level is a real thing that happens
     during character creation and the sheet would otherwise trap someone at a level they typed
     by accident. So it is a correction, not a progression: the caller has to ask for it, and
     the button arms first and names what it will destroy. That is not decoration. Lowering the
     level deletes every Universal Upgrade above it, prunes talent attribute picks and clears
     the Level 4 Awakening Evolution, and stepping back up does NOT restore them. */
  function setLevel(ch, lvl, correcting) {
    lvl = eng.clamp(lvl, 1, R.maxLevel);
    if (lvl < (ch.level || 1) && !correcting) {
      toast("Levels do not go down. Use CORRECT LEVEL if this one was entered by mistake.");
      return;
    }
    store.update(function (c) {
      c.level = lvl;
      // clean upgrade choices above the new level
      Object.keys(c.universalUpgrades || {}).forEach(function (k) { if (Number(k) > lvl) delete c.universalUpgrades[k]; });
      // a retrain logged at a level the correction removes goes with it; its swap stays as made
      if (c.retrains && typeof c.retrains === "object") Object.keys(c.retrains).forEach(function (k) { if (Number(k) > lvl) delete c.retrains[k]; });
      if (c.freelyFreed && typeof c.freelyFreed === "object") Object.keys(c.freelyFreed).forEach(function (k) { if (Number(k) > lvl) delete c.freelyFreed[k]; });
      dropOrphanUpgrades(c);
      pruneTalentAttrPicks(c);
      if (lvl < 4) c.awakeningEvolution = null;
    });
  }
  /* RETRAINING IS COUNTED. Author ruling, 24 October 2026, which supersedes the 1 August 2026
     decision to leave retraining ungated. The book: "Whenever you gain a new level, you may
     replace one Talent with another" and "It still counts as your one retrain, and you refill
     both slots: two Talents, or a new Talent and its Upgrade if you're Level 6 or higher." The
     Lineage path stays: "Lineage Additive Features gained this way function exactly like Talents
     for the purposes of Retraining. You may swap an Additive Feature for a different one from
     your Lineage, or trade it out for a standard Talent you meet the prerequisites for, whenever
     you level up." That swap is the level's one retrain.

     HOW IT IS STORED. ch.retrains = { "<character level>": { slot, was, freed, picks } }, one
     entry per level, written when the player presses RETRAIN. slot is the Universal Upgrade
     level ("2", "4", "6", "8") or "awakening"; was is the slot as it stood; freed holds every
     Upgrade slot the sweep emptied because its Talent left (dropOrphanUpgrades records them);
     picks snapshots the Attribute, Save and gear picks so UNDO RETRAIN can put them back.
     Before this ruling nothing was logged: a slot simply changed. So no save carries a history,
     and none is reconstructed: a saved character keeps every pick it has, and whatever entry
     its retrains field holds (an older or hand-made shape included) is read as "this level's
     retrain is spent" and never rewritten.

     WHICH SLOTS ARE GATED. Only after Submit & File (meta.filedAt): until then the build is
     still being made and every slot stays open. After it, a slot below the current level that
     holds a pick is SETTLED. The slot AT the current level is this level's own Universal
     Upgrade and stays open, as does an earlier slot that was never filled (filling it is not a
     retrain). A settled Talent or Lineage Evolution slot offers RETRAIN; a settled +2 Attributes
     slot does not, since the book retrains a Talent, and a settled Upgrade goes with its Talent.
     During the retrain the slot offers GAIN TALENT only, plus GAIN EVOLUTION when it held a
     Lineage Evolution; a freed Upgrade slot offers GAIN TALENT or the new Talent's Upgrade. No
     freed slot offers +2 ATTRIBUTES.

     EDIT FREELY (author, 24 October 2026). The 24 October ruling enforces the book by default;
     the 1 August 2026 usability decision ("a character sheet you cannot freely edit is worse to
     use than one that trusts you") lives on as this opt-in, per-character switch, ch.editFreely
     (default false; a save without the field reads as off). While it is on, the one-per-level
     count and the level-up timing are lifted: every settled Talent or Lineage Evolution slot,
     and the Awakening pick, is in mode "freely" and changes at any time, with no RETRAIN and no
     entry in ch.retrains, so nothing done with it counts toward a level's retrain. The printed
     consequences still apply: replacing an Upgraded Talent loses its Upgrade too (the same
     dropOrphanUpgrades sweep), and the emptied slot, logged in ch.freelyFreed as { was, by },
     refills with Talents only (GAIN TALENT, or the Upgrade of the Talent now in slot `by`). A
     settled +2 Attributes pick, an Upgrade on its own and the Lineage feature picked at
     creation stay locked either way, and so do the species and lineage themselves (author,
     24 October 2026: a different species means a new character; see stepSpecies). Turning it off undoes nothing: the picks stay as edited
     and the level's retrain is still unspent. The header, the Freelancer tab, the print sheet
     and the PDF show an EDIT FREELY chip while it is on, so a GM reviewing the sheet sees it. */
  var RETRAIN_PICK_MAPS = ["talentAttrPicks", "talentSavePicks", "talentGearPicks"];
  function isFiled(ch) { return !!(ch && ch.meta && ch.meta.filedAt); }
  function retrainAt(ch) {
    var r = ch && ch.retrains;
    return (r && typeof r === "object" && r[ch.level]) || null;
  }
  function slotHeld(u) {
    if (!u) return false;
    if (u.type === "talent" || u.type === "talentUpgrade") return !!u.talent;
    if (u.type === "evolution") return !!u.evolution;
    if (u.type === "attr") return u.attrs ? !!(u.attrs[0] || u.attrs[1]) : !!u.attr;
    return false;
  }
  function slotLabel(L) { return L === "awakening" ? "Level 4 Awakening Evolution" : "Level " + L + " slot"; }
  /* "free" (pick anything), "settled" (locked; RETRAIN may open it), "retrain" (this level's
     retrain, Talents or Lineage Evolutions only) or "freed" (emptied by it, Talents only). */
  function editFreely(ch) { return !!(ch && ch.editFreely === true); }
  // a slot emptied by an Edit freely change: { was, by } in ch.freelyFreed, while on or while still empty
  function freelyFreedAt(ch, L) {
    var m = ch && ch.freelyFreed;
    if (!m || typeof m !== "object" || !Object.prototype.hasOwnProperty.call(m, String(L))) return null;
    if (!editFreely(ch) && slotHeld((ch.universalUpgrades || {})[L])) return null;
    return m[String(L)] || {};
  }
  function slotMode(ch, L) {
    if (!isFiled(ch)) return "free";
    var isAwk = L === "awakening";
    var r = retrainAt(ch);
    if (r && r.slot != null && String(r.slot) === String(L)) return "retrain";
    // a slot the retrain emptied refills with Talents only, even this level's own slot
    if (!isAwk && r && r.freed && typeof r.freed === "object" && Object.prototype.hasOwnProperty.call(r.freed, String(L))) return "freed";
    // the same for a slot an Edit freely change emptied
    if (!isAwk && freelyFreedAt(ch, L)) return "freed";
    /* [RULING, 28 October 2026] an Upgrade held below its Level (an older save) is an illegal pick:
       the slot opens for the player to fix, and fixing it is not the level's retrain (no log entry) */
    if (!isAwk && eng.upgradeSwitchedOffAt && eng.upgradeSwitchedOffAt(ch, L)) return "fixup";
    if ((isAwk ? 4 : Number(L)) >= (ch.level || 1)) return "free";
    var held = isAwk ? !!eng.awakeningPick(ch) : slotHeld((ch.universalUpgrades || {})[L]);
    if (!held) return "free";
    /* EDIT FREELY lifts the timing and the count, nothing else: a settled Talent or Lineage
       Evolution (or the Awakening pick) opens without RETRAIN and without a log entry. A settled
       +2 Attributes pick and an Upgrade on its own stay settled, as with the switch off. */
    if (editFreely(ch)) {
      var u = isAwk ? { type: "evolution" } : (ch.universalUpgrades || {})[L];
      if (u && (u.type === "talent" || u.type === "evolution")) return "freely";
    }
    return "settled";
  }
  function startRetrain(L) {
    store.update(function (c) {
      if (!c.retrains || typeof c.retrains !== "object") c.retrains = {};
      if (c.retrains[c.level]) return;
      var picks = {};
      RETRAIN_PICK_MAPS.forEach(function (f) { if (c[f] && typeof c[f] === "object") picks[f] = JSON.parse(JSON.stringify(c[f])); });
      var was = L === "awakening" ? (c.awakeningEvolution || null) : ((c.universalUpgrades || {})[L] || null);
      c.retrains[c.level] = { slot: String(L), was: JSON.parse(JSON.stringify(was)), freed: {}, picks: picks };
    });
  }
  function setEditFreely(on) {
    store.update(function (c) {
      c.editFreely = !!on;
      // switched off: a freed slot already refilled is settled again; an empty one stays Talents-only
      if (!on && c.freelyFreed && typeof c.freelyFreed === "object") {
        Object.keys(c.freelyFreed).forEach(function (k) { if (slotHeld((c.universalUpgrades || {})[k])) delete c.freelyFreed[k]; });
      }
    });
  }
  function editFreelyPanel(ch) {
    var on = editFreely(ch);
    return el("div", { style: { margin: "0 0 12px", padding: "8px 10px", border: "1px dashed " + (on ? "var(--warn)" : "var(--border2)"), borderRadius: "4px" } }, [
      el("div.row.wrap", { style: { gap: "8px", alignItems: "center" } }, [
        el("button.btn.sm" + (on ? ".primary" : ""), { title: on ? "Turn Edit freely off: one retrain per level applies again. Nothing you changed is undone." : "Lift the one-retrain-per-level count and the level-up timing for this character",
          onclick: function () { setEditFreely(!on); } }, on ? "EDIT FREELY: ON" : "EDIT FREELY: OFF"),
        on ? el("span.chip.edit-freely", { style: { color: "var(--warn)", borderColor: "var(--warn)" }, text: "EDIT FREELY" }) : null
      ]),
      el("p.help", { style: { margin: "6px 0 0" }, text: on
        ? "On: any Talent or Lineage Evolution slot can change at any time, and changes don't use a level's retrain. Replacing an Upgraded Talent still loses its Upgrade, and an emptied slot still refills with Talents only. +2 Attributes, Upgrades on their own and your creation Lineage feature stay locked. The sheet, print and PDF show EDIT FREELY."
        : "Off (the Handbook's rule): one retrain per level once filed. Turn it on to change Talents and Lineage Evolutions at any time; the header, print and PDF will say EDIT FREELY." })
    ]);
  }
  function undoRetrain() {
    store.update(function (c) {
      var r = c.retrains && c.retrains[c.level];
      if (!r || r.slot == null) return;
      c.universalUpgrades = c.universalUpgrades || {};
      if (r.slot === "awakening") c.awakeningEvolution = r.was || null;
      else c.universalUpgrades[r.slot] = r.was || null;
      Object.keys(r.freed || {}).forEach(function (k) { c.universalUpgrades[k] = r.freed[k] || null; });
      Object.keys(r.picks || {}).forEach(function (f) {
        if (!c[f] || typeof c[f] !== "object") c[f] = {};
        Object.keys(r.picks[f] || {}).forEach(function (k) { if (!Object.prototype.hasOwnProperty.call(c[f], k)) c[f][k] = r.picks[f][k]; });
      });
      delete c.retrains[c.level];
      dropOrphanUpgrades(c);
      pruneTalentAttrPicks(c);
    });
  }
  // The Talent the retrain put in, which is the only Talent a freed slot may take the Upgrade of.
  function talentInSlot(ch, slot) {
    if (slot == null) return null;
    if (String(slot) === "awakening") { var at = awakeningTalent(ch); return at ? (eng.canonTalentKey(at) || at) : null; }
    var u = (ch.universalUpgrades || {})[slot];
    return u && u.type === "talent" && u.talent ? (eng.canonTalentKey(u.talent) || u.talent) : null;
  }
  function retrainedInTalent(ch) {
    var r = retrainAt(ch);
    return r ? talentInSlot(ch, r.slot) : null;
  }
  // the only Talent whose Upgrade a freed slot may take: the one that replaced the Upgraded Talent
  function freedOnlyTalent(ch, L) {
    var r = retrainAt(ch);
    if (r && r.freed && typeof r.freed === "object" && Object.prototype.hasOwnProperty.call(r.freed, String(L))) return retrainedInTalent(ch);
    var f = freelyFreedAt(ch, L);
    return f ? talentInSlot(ch, f.by) : null;
  }
  /* A settled picker stays on screen to be read, with its pick switched off: the first select
     (the Talent, Evolution or Upgrade itself), or both Attribute selects. A follow-up answer
     the pick still owes (a Talent's Attribute, an Upgrade's damage type) and Open
     Architecture's chrome toggles stay live, because they are not the retrainable choice. */
  function lockPicker(node, all) {
    var sels = node.querySelectorAll("select");
    Array.prototype.forEach.call(all ? sels : Array.prototype.slice.call(sels, 0, 1), function (x) { x.disabled = true; x.title = "Settled. RETRAIN opens it, once per level."; });
    return node;
  }
  function retrainNote(ch, L, mode) {
    var r = retrainAt(ch), lvl = L === "awakening" ? 4 : Number(L);
    var help = function (text, color) { return el("p.help", { style: { margin: "0 0 8px", color: color || "var(--text3)" }, text: text }); };
    if (mode === "free" || mode === "fixup") return null;
    if (mode === "retrain") {
      var evo = L === "awakening" || (r.was && r.was.type === "evolution");
      return el("div", null, [
        help("This is your one retrain for Level " + ch.level + ". "
          + (L === "awakening" ? "Swap this Additive Feature for a different one from your Lineage, or trade it for a standard Talent you meet the prerequisites for."
             : evo ? "Swap this Lineage Evolution for a different one from your Lineage, or trade it for a standard Talent you meet the prerequisites for."
                   : "Replace this Talent with another you meet the requirements for. If you had Upgraded it, that Upgrade slot empties too, and you refill it with a Talent or the new Talent's Upgrade.")
          + " A retrained slot can't become +2 Attributes.", "var(--warn)"),
        el("div", { style: { marginBottom: "8px" } }, [el("button.btn.sm", { title: "Put back what this slot held before the retrain and give the retrain back", onclick: function () { undoRetrain(); } }, "UNDO RETRAIN")])
      ]);
    }
    if (mode === "freed") {
      var byRetrain = r && r.freed && typeof r.freed === "object" && Object.prototype.hasOwnProperty.call(r.freed, String(L));
      return help((byRetrain ? "Emptied by your Level " + ch.level + " retrain" : "Emptied by an Edit freely change")
        + ", because the Talent it upgraded was replaced. Refill it with a Talent, or with the Upgrade of the new Talent. It can't become +2 Attributes.", "var(--warn)");
    }
    if (mode === "freely") {
      return help("Edit freely is on: change this " + (L === "awakening" ? "Awakening pick" : "slot") + " at any time. This doesn't use your Level " + ch.level + " retrain. "
        + "Replacing an Upgraded Talent loses its Upgrade too, and that slot refills with Talents only.", "var(--warn)");
    }
    // settled
    var u = L === "awakening" ? { type: "evolution" } : ((ch.universalUpgrades || {})[L] || {});
    var retrainable = u.type === "talent" || u.type === "evolution";
    if (!retrainable) {
      return help(u.type === "attr"
        ? "Taken at Level " + lvl + ". Attribute increases are not retrained; only a Talent or a Lineage Evolution can be."
        : "Taken at Level " + lvl + ". An Upgrade goes with its Talent: retrain that Talent and this slot empties for you to refill.");
    }
    if (r) {
      return help("Taken at Level " + lvl + ". Your one retrain for Level " + ch.level + " is spent"
        + (r.slot != null ? " (on the " + slotLabel(String(r.slot)) + ")" : "") + ". Your next retrain comes with your next level.");
    }
    return el("div", null, [
      help("Taken at Level " + lvl + ". Whenever you level you may retrain one Talent or Lineage Evolution; this would be your Level " + ch.level + " retrain."),
      el("div", { style: { marginBottom: "8px" } }, [el("button.btn.sm", { title: "Spend your Level " + ch.level + " retrain on this slot", onclick: function () { startRetrain(L); } }, "RETRAIN")])
    ]);
  }
  function universalUpgradePicker(ch, L) {
    var cur = (ch.universalUpgrades || {})[L];
    var mode = slotMode(ch, L), r = retrainAt(ch);
    var open = mode === "free" || mode === "fixup";
    var canEvo = open || (mode === "retrain" && r.was && r.was.type === "evolution") || (mode === "freely" && cur && cur.type === "evolution");
    var canUp = Number(L) >= 6 && (open || mode === "freed");
    var wrap = el("div", { style: { margin: "0 0 10px 14px", paddingLeft: "10px", borderLeft: "1px dashed var(--border2)" } });
    var offUp = eng.upgradeSwitchedOffAt ? eng.upgradeSwitchedOffAt(ch, L) : null;
    if (offUp) wrap.appendChild(el("p.help.upgrade-off", { style: { margin: "0 0 8px", color: "var(--warn)" },
      text: "Switched off: the " + offUp.name + " Upgrade needs Level " + offUp.needs + ", and this Level " + L + " slot is below it. "
        + "It stays on your sheet but does nothing until you reach Level " + offUp.needs + ". You can change this slot now"
        + (isFiled(ch) ? "; fixing it doesn't use your Level " + ch.level + " retrain." : ".") }));
    var note = retrainNote(ch, L, mode);
    if (note) wrap.appendChild(note);
    if (mode !== "settled") wrap.appendChild(el("div.row.wrap", { style: { gap: "8px", marginBottom: "8px" } }, [
      open ? el("button.btn.sm" + (cur && cur.type === "attr" ? ".primary" : ""), { onclick: function () { store.update(function (c) { var p = c.universalUpgrades[L]; var a = (p && p.attrs) || ["", ""]; c.universalUpgrades[L] = { type: "attr", attrs: [a[0] || "", a[1] || ""] }; dropOrphanUpgrades(c); pruneTalentAttrPicks(c); }); } }, "+2 ATTRIBUTES") : null,
      el("button.btn.sm" + (cur && cur.type === "talent" ? ".primary" : ""), { onclick: function () { store.update(function (c) { var p = c.universalUpgrades[L]; c.universalUpgrades[L] = { type: "talent", talent: (p && p.talent) || null }; dropOrphanUpgrades(c); }); } }, "GAIN TALENT"),
      canEvo ? el("button.btn.sm" + (cur && cur.type === "evolution" ? ".primary" : ""), { onclick: function () { store.update(function (c) { var p = c.universalUpgrades[L]; c.universalUpgrades[L] = { type: "evolution", evolution: (p && p.evolution) || null }; dropOrphanUpgrades(c); pruneTalentAttrPicks(c); }); } }, "GAIN EVOLUTION") : null,
      canUp ? el("button.btn.sm" + (cur && cur.type === "talentUpgrade" ? ".primary" : ""), { title: mode === "freed" ? "Refill this slot with the Upgrade of the Talent your retrain put in" : "Spend this slot to unlock the Upgrade of a Talent you already have", onclick: function () { store.update(function (c) { var p = c.universalUpgrades[L]; c.universalUpgrades[L] = { type: "talentUpgrade", talent: (p && p.type === "talentUpgrade" && p.talent) || null }; dropOrphanUpgrades(c); pruneTalentAttrPicks(c); }); } }, "UPGRADE TALENT") : null
    ]));
    var outer = wrap, body = el("div");
    outer.appendChild(body);
    wrap = body;
    if (cur && cur.type === "evolution") {
      wrap.appendChild(evolutionSelect(ch, cur.evolution, function (name) { store.update(function (c) { c.universalUpgrades[L] = { type: "evolution", evolution: name }; }); }));
    } else if (cur && cur.type === "talentUpgrade") {
      wrap.appendChild(talentUpgradePicker(ch, L, cur.talent, mode === "freed" ? (freedOnlyTalent(ch, L) || "~none~") : null));
    } else if (cur && cur.type === "attr") {
      var a = cur.attrs || ["", ""];
      function attrSelect(idx) {
        return el("select", { style: { maxWidth: "210px" }, onchange: function (e) {
          store.update(function (c) { var u = c.universalUpgrades[L]; var arr = (u.attrs || [a[0], a[1]]).slice(); arr[idx] = e.target.value; c.universalUpgrades[L] = { type: "attr", attrs: arr }; });
        } }, [el("option", { value: "", selected: !a[idx], text: "- choose an Attribute -" })].concat(
          R.attributes.map(function (at) { return el("option", { value: at.key, selected: a[idx] === at.key, text: at.name + " +1" }); })));
      }
      wrap.appendChild(el("div.row.wrap", { style: { gap: "8px", alignItems: "center" } }, [attrSelect(0), el("span.dim3", { text: "+" }), attrSelect(1)]));
      wrap.appendChild(el("p.help", { style: { marginTop: "4px" }, text: "Pick the same Attribute twice to raise it by 2, or two different Attributes for +1 each (max 20)." }));
    } else if (cur && cur.type === "talent") {
      /* If an EARLIER slot already holds this Talent, this slot is buying nothing: a
         Talent applies once, and the engine counts it once. Nothing else on the sheet
         shows that, and the picker allowed it until this was closed, so a character
         built before then can still be carrying one. Said here rather than in
         d.warnings, which renders under "INCOMPLETE:" and would call a complete record
         broken. The pick is left exactly as it is; re-picking it is the player's. */
      var dupe = (eng.duplicateTalentSlots ? eng.duplicateTalentSlots(ch) : [])
        .find(function (x) { return String(x.level) === String(L); });
      if (dupe) wrap.appendChild(el("p.help", { style: { margin: "0 0 6px", color: "var(--warn)" },
        text: "This slot is doing nothing: " + dupe.name + " is already taken at Level " + dupe.firstAt
            + ", and a Talent applies once. Pick something else here to get the choice back." }));
      wrap.appendChild(talentPicker(ch, L, cur.talent));
    }
    if (mode === "settled") lockPicker(body, !!(cur && cur.type === "attr"));
    return outer;
  }
  /* THE one clearer of Talent attribute picks, written as the invariant rather than as
     per-site bookkeeping: a pick may exist only for a Talent some slot still holds.
     Call it after ANY mutation of universalUpgrades and it is correct, which is why it
     sweeps rather than taking a key. A pick is a statement about a Talent the character
     HAS, so once no slot holds that Talent the pick is unattributable and is dropped, not
     carried across to whatever replaced it.
     The four ways a Talent can leave: swapped out in its own picker, the slot repointed
     at attributes, an evolution or an upgrade, and the level lowered past the slot. */
  /* Does this slot hold a Talent whose Attribute choice is still unanswered? A slot-shaped
     wrapper over the engine's talentAttrPending, so the summary and the attention dot ask
     the same question the picker answers. */
  function talentAttrPendingIn(ch, slot) {
    if (!slot || slot.type !== "talent" || !slot.talent) return false;
    var k = eng.canonTalentKey(slot.talent);
    return !!k && eng.talentAttrPending(ch, k);
  }
  /* The same question for an UPGRADE slot whose damage type is unanswered. It should have
     shipped with the picker on 2026-09-16 and did not, which left engine.resistPickPending
     exported with no caller in the app: the chip was inside the slot, so the one player who
     could see the warning was the one who had already opened the slot to read it. */
  function resistPendingIn(ch, slot) {
    if (!slot || slot.type !== "talentUpgrade" || !slot.talent) return false;
    var k = eng.canonTalentKey(slot.talent);
    return !!k && eng.resistPickPending(ch, k);
  }
  /* Hardened Survivor's second pick (PHB: "If the chosen Attribute is already one of your Saving
     Throw Focuses, choose a different Attribute for this benefit"), asked the same slot-shaped way. */
  function talentSavePendingIn(ch, slot) {
    if (!slot || slot.type !== "talent" || !slot.talent) return false;
    var k = eng.canonTalentKey(slot.talent);
    return !!k && eng.talentSavePending(ch, k);
  }
  /* [PRINTED] "If you replace a Talent that you have Upgraded, you lose both the base Talent and
     its Upgrade." THE one sweep of that rule, written as the invariant: a talentUpgrade slot may
     name only a Talent some type "talent" slot still holds. Call it after ANY mutation of
     universalUpgrades that can take a Talent out of a slot. There are five ways: the Talent is
     swapped in its own picker, or the slot is repointed at +2 ATTRIBUTES, GAIN TALENT, GAIN
     EVOLUTION or UPGRADE TALENT, or the level drops past the slot. The swept slot is set to null,
     which returns it to Unspent and so to selectable. A talentUpgrade slot with no Talent chosen
     yet is not an orphan and stays. Names and keys resolve the way engine.activeTalents does.
     While a retrain is open at this level (see slotMode), every slot the sweep empties is
     recorded in that retrain's `freed`, so the slot offers Talents only and UNDO RETRAIN can
     put it back. */
  function awakeningTalent(c) {
    var a = eng.awakeningPick ? eng.awakeningPick(c) : null;
    return a && a.type === "talent" && a.talent ? a.talent : null;
  }
  function dropOrphanUpgrades(c, freelyBy) {
    var ups = c.universalUpgrades || {}, held = Object.create(null);
    var open = isFiled(c) ? retrainAt(c) : null;
    if (open && (typeof open !== "object" || Array.isArray(open) || open.slot == null)) open = null;
    // an Edit freely change records what it empties in ch.freelyFreed instead, never in the retrain
    if (freelyBy != null) open = null;
    function keyOf(v) { return eng.canonTalentKey(v) || String(v); }
    Object.keys(ups).forEach(function (k) {
      var u = ups[k];
      if (u && u.type === "talent" && u.talent) held[keyOf(u.talent)] = 1;
    });
    if (awakeningTalent(c)) held[keyOf(awakeningTalent(c))] = 1;
    Object.keys(ups).forEach(function (k) {
      var u = ups[k];
      if (u && u.type === "talentUpgrade" && u.talent && !held[keyOf(u.talent)]) {
        if (open) {
          if (!open.freed || typeof open.freed !== "object") open.freed = {};
          if (!Object.prototype.hasOwnProperty.call(open.freed, k)) open.freed[k] = JSON.parse(JSON.stringify(u));
        } else if (freelyBy != null) {
          if (!c.freelyFreed || typeof c.freelyFreed !== "object") c.freelyFreed = {};
          c.freelyFreed[k] = { was: JSON.parse(JSON.stringify(u)), by: String(freelyBy) };
        }
        ups[k] = null;
      }
    });
  }
  /* Drops every pick that belongs to a Talent no slot holds any more: the Attribute picks, the
     Saving Throw picks (Hardened Survivor) and the gear category picks (Asphalt Rider, Junk
     Tinkerer). All three maps are statements about a Talent the character HAS. */
  function pruneTalentAttrPicks(c) {
    var held = Object.create(null);
    Object.keys(c.universalUpgrades || {}).forEach(function (lv) {
      var u = c.universalUpgrades[lv];
      if (!u || u.type !== "talent") return;
      var k = eng.canonTalentKey(u.talent);
      if (k) held[k] = 1;
    });
    var ak = awakeningTalent(c) && eng.canonTalentKey(awakeningTalent(c));
    if (ak) held[ak] = 1;
    ["talentAttrPicks", "talentSavePicks", "talentGearPicks"].forEach(function (field) {
      var map = c[field];
      if (!map || typeof map !== "object") return;
      Object.keys(map).forEach(function (k) { if (!held[k]) delete map[k]; });
    });
  }
  /* A slot can store a Talent by key OR by display name, which activeTalents has always
     accepted. This resolved by key only, so a name-stored slot summarised as the literal
     word "Talent". Routed through the engine's one canonicalizer. */
  function talentName(keyOrName) {
    var k = eng.canonTalentKey(keyOrName);
    var t = k ? (EN.talents || []).find(function (x) { return x.key === k; }) : null;
    return t ? t.name : "Talent";
  }

  // Lineage Evolution picker; works like the Talent picker, gated to your Lineage's
  // pool minus features you already have (the current slot's own pick stays selectable).
  function availableEvolutions(ch, currentName) {
    var lin = eng.getLineage(ch.species, ch.lineage);
    if (!lin) return [];
    var active = eng.activeLineageFeatures(ch);
    return (lin.features || []).filter(function (f) { return f.name === currentName || active.indexOf(f.name) === -1; });
  }
  function evolutionSelect(ch, currentName, onChoose) {
    var lin = eng.getLineage(ch.species, ch.lineage);
    var opts = availableEvolutions(ch, currentName);
    var sel = el("select", { onchange: function (e) { onChoose(e.target.value || null); } },
      [el("option", { value: "", text: lin ? "- choose a " + lin.name + " Evolution -" : "- select a Lineage first -" })].concat(
        opts.map(function (f) { return el("option", { value: f.name, selected: currentName === f.name, text: f.name }); })));
    var info = null;
    var f = lin && (lin.features || []).find(function (x) { return x.name === currentName; });
    if (f && f.name === "Open Architecture") {
      info = openArchitectureCard(ch, lin);
    } else if (f) {
      info = el("div.feature.lineage", { style: { marginTop: "8px" } }, [
        el("h4", null, [document.createTextNode(f.name), el("span.src", { text: (lin ? lin.name : "") + " Evolution" })]),
        el("p", { text: f.text })]);
    }
    return el("div", null, [sel, info]);
  }

  // Open Architecture, readable per-combo accordion with integration detection.
  // The lineage-feature half is auto-detected; the cyberware half is a manual
  // toggle until the Inventory tab tracks installed chrome.
  function toggleChrome(ch, cyberName) {
    store.update(function (c) {
      c.cyberware = c.cyberware || [];
      var i = c.cyberware.findIndex(function (cw) { return (cw && (cw.base || cw.name)) === cyberName || cw === cyberName; });
      /* L3, and Brandon's 2026-08-12 ruling promoted it from cosmetic to load-bearing.
         This record used to carry NO `key`, while every mechanical reader looks the piece
         up by key: engine.CYBER_UNARMED[cw.key] for the unarmed die, and the Synthetic
         Musculature integration test for `cw.key === "skeleton"`. The card's own chip reads
         `base || name` through installedCyberBases, so it lit up while the sheet granted
         nothing. Now that the integration GATE reads the key, a player who marks the
         skeleton here would see INTEGRATED and get no die at all. Resolved from the catalog
         by name, so the toggle mints the same shape the Chrome tab does. A name the catalog
         does not know still stores without a key, which is the honest outcome for a piece
         the rules do not carry. */
      if (i === -1) {
        var cat = ((EN.cyberware && EN.cyberware.items) || []).find(function (x) { return x && x.name === cyberName; });
        c.cyberware.push({ key: cat ? cat.key : undefined, base: cyberName, name: cyberName,
                           tier: null, zone: "Hardware", sp: 0, side: null, custom: true });
      }
      else c.cyberware.splice(i, 1);
    });
  }
  // a combo's cyberware string may be "X or Y"; match any installed base against the options
  function comboHasChrome(bases, cyberStr) {
    var opts = cyberStr.split(/\s+or\s+/);
    return bases.some(function (b) { return b === cyberStr || opts.indexOf(b) !== -1; });
  }
  function openArchitectureCard(ch, lin) {
    var oa = R.openArchitecture;
    var owned = eng.activeLineageFeatures(ch);
    var hasOA = owned.indexOf("Open Architecture") !== -1;
    var bases = eng.installedCyberBases(ch);
    var rows = oa.combos.map(function (combo) {
      var id = "oa-" + combo.key;
      var collapsed = isCollapsed(id);
      var hasFeat = owned.indexOf(combo.feature) !== -1;
      var hasChrome = comboHasChrome(bases, combo.cyberware);
      var integrated = hasOA && hasFeat && hasChrome;
      var head = el("div.row.wrap", { style: { gap: "8px", alignItems: "center", cursor: "pointer", padding: "7px 4px" },
        onclick: function () { toggleCollapse(id); } }, [
        el("span", { style: { flex: 1, minWidth: "150px", fontWeight: 600, color: integrated ? "var(--gold)" : "var(--text)" } },
          EN.ui.nameCaret(combo.feature + " + " + combo.cyberware, !collapsed)),
        el("span.chip" + (hasFeat ? ".on" : ""), { title: hasFeat ? "You have this Lineage Feature" : "Requires the " + combo.feature + " Lineage Feature", text: hasFeat ? "FEATURE ✓" : "NO FEATURE" }),
        el("button.btn.sm" + (hasChrome ? ".primary" : ""), { title: "Mark whether the matching cyberware is installed (manual until Gear tracks chrome)",
          onclick: function (e) { e.stopPropagation(); toggleChrome(ch, combo.cyberware); } }, hasChrome ? "✓ CHROME" : "+ CHROME"),
        integrated ? el("span.chip", { style: { color: "var(--gold)", borderColor: "var(--gold)", boxShadow: "0 0 10px rgba(255,207,92,.3)" }, text: "● INTEGRATED" }) : null
      ]);
      // the 23px hanging indent tracked a LEADING caret; the head's name now starts at 4px
      var body = collapsed ? null : el("p", { style: { padding: "0 4px 9px", margin: 0, color: "var(--text2)", fontSize: "13.5px", lineHeight: 1.45 }, text: combo.text });
      return el("div", { style: { borderBottom: "1px solid rgba(35,48,68,.5)", borderLeft: integrated ? "2px solid var(--gold)" : "2px solid transparent" } }, [head, body]);
    });
    return el("div.feature.lineage", { style: { marginTop: "8px" } }, [
      el("h4", null, [document.createTextNode("Open Architecture"), el("span.src", { text: (lin ? lin.name : "NextGen") + " Evolution" })]),
      el("p", { text: oa.intro }),
      el("p.help", { style: { margin: "6px 0 4px" }, text: oa.rule }),
      el("p.help", { style: { margin: "0 0 8px", color: "var(--warn)" }, text: "Your Lineage Features are detected automatically. Mark installed chrome with the + CHROME toggle; a pairing lights up INTEGRATED when both halves are present." }),
      el("div", null, rows)
    ]);
  }
  function attrUpgradeSummary(cur) {
    var a = (cur.attrs && cur.attrs.slice()) || (cur.attr ? [cur.attr, cur.amount > 1 ? cur.attr : null] : []);
    a = a.filter(Boolean);
    if (!a.length) return "+2 Attributes, choose";
    var counts = {}; a.forEach(function (k) { counts[k] = (counts[k] || 0) + 1; });
    return Object.keys(counts).map(function (k) { return "+" + counts[k] + " " + (R.attrByKey[k] ? R.attrByKey[k].name : k); }).join(" / ");
  }
  /* ---- Talent requirements -------------------------------------------------
     "You must meet all Attribute and Level requirements at the moment you
     select the Talent (or its Upgrade)." Twenty-five of the sixty-three talents
     carry a Prerequisite line, in a small number of stable shapes:

       "Character Level 4."                     level
       "Character Level 8, Tech 16+."           level + attribute
       "Agility 13 or higher."                  attribute
       "Tech or Wits 13 or higher."             either of two attributes
       "Character Level 8, Shaper."             class
       "Character Level 4, Codebreaker or Sourcerer."   either of two classes
       "Proficiency with Heavy Armor."          gear proficiency
       "The ability to shape Flow Invocations." capability, prose

     Level, attribute, class and named-armor proficiency are checked and BLOCK
     selection. Capability clauses ("the ability to..."), "at least one ranged
     weapon", "Unattuned Classes" and the "or possession of a combat-grade
     cybernetic" alternative are not reliably machine-checkable, so they are
     surfaced as advisories and never block: refusing a pick on a rule the app
     only half-understands is worse than letting the table decide. */
  var REQ_ATTR = { Body: "BOD", Agility: "AGI", Wits: "WIT", Tech: "TEC", Mystique: "MYS", Presence: "PRE" };
  // Sourcerer is a Shaper SUBCLASS, not a class, so it is matched on ch.subclass.
  // Mapping it to "shaper" would let a Harmonist qualify for Parallel Processing.
  var REQ_CLASS = { Codebreaker: "codebreaker", Fury: "fury", Hustler: "hustler", Operator: "operator",
                    Scoundrel: "scoundrel", Shaper: "shaper", Stitcher: "stitcher" };
  var REQ_SUBCLASS = { Sourcerer: "sourcerer" };
  function talentGate(ch, d, t) {
    var req = (t && t.requirements) || "";
    var out = { ok: true, unmet: [], advisory: [] };
    if (!req) return out;
    // "X, or Y" is a single alternative, not two clauses; the app cannot judge
    // the second half of these, so the whole line becomes advisory.
    if (/,\s*or\s/i.test(req)) { out.advisory.push(req.replace(/\.$/, "")); return out; }

    req.split(/,\s*/).forEach(function (raw) {
      var c = raw.replace(/\.$/, "").trim();
      if (!c) return;
      var m;
      if ((m = /^Character Level (\d+)$/i.exec(c))) {
        if ((ch.level || 1) < Number(m[1])) { out.ok = false; out.unmet.push("Level " + m[1]); }
        return;
      }
      // "Tech 16+" or "Tech or Wits 13 or higher"
      if ((m = /^([A-Za-z]+)(?:\s+or\s+([A-Za-z]+))?\s+(\d+)\s*(?:\+|or higher)$/i.exec(c))) {
        var keys = [m[1], m[2]].filter(Boolean).map(function (nm) { return REQ_ATTR[nm]; }).filter(Boolean);
        if (!keys.length) { out.advisory.push(c); return; }
        var need = Number(m[3]);
        /* Scored WITHOUT this Talent's own bump. Seven Talents gate on an attribute their
           own opening bullet raises (Close-Quarters Brawler, Blade Weaver, Augment
           Specialist, Crew Commander, Shadow Operative, Cold Reader, Pain Editor), so
           counting the point they grant would let a Talent prop up its own prerequisite:
           qualify because you have it, have it because you qualified.
           Subtracted from d.attributes rather than recomputed from effectiveAttributes,
           because d.attributes is the score the whole sheet uses and it also carries
           cyberware Enhancement Bonuses and the cap at 20. Recomputing would have made
           the gate quietly stricter for anyone with chrome.
           attrBumpSources is asked rather than talentAttr, because it counts only Talents
           the character actually HOLDS: browsing an unheld Talent in the picker must not
           subtract a point nobody has.
           Self-exclusion, not level ordering. Retraining is gated by the retrain log
           (slotMode, author ruling of 24 October 2026), not by the order of the slots, and
           a Talent taken in a later slot may legitimately open one retrained into an earlier
           slot. Another Talent's bump still counts, which is correct: Augment Specialist
           should open a Tech 16 Talent. */
        var mine = eng.attrBumpSources(ch);
        var scoreOf = function (k) {
          var sc = (d.attributes[k] && d.attributes[k].score) || 0;
          var own = (mine[k] || []).some(function (x) { return x.kind === "talent" && x.key === t.key; });
          return own ? sc - 1 : sc;
        };
        var best = Math.max.apply(null, keys.map(scoreOf));
        if (best < need) {
          out.ok = false;
          out.unmet.push([m[1], m[2]].filter(Boolean).join(" or ") + " " + need);
        }
        return;
      }
      if ((m = /^Proficiency with (Light Armor|Medium Armor|Heavy Armor|Physical Shields|Warding Foci)$/i.exec(c))) {
        var tier = eng.effectiveGearTier(ch, "armor", m[1]);
        if (!tier || tier === "untrained") { out.ok = false; out.unmet.push(m[1] + " Proficiency"); }
        return;
      }
      // one or two class or subclass names, e.g. "Shaper" or "Codebreaker or Sourcerer"
      var names = c.split(/\s+or\s+/).map(function (x) { return x.trim(); });
      if (names.length && names.every(function (x) { return REQ_CLASS[x] || REQ_SUBCLASS[x]; })) {
        var okClass = names.some(function (x) {
          return REQ_SUBCLASS[x] ? ch.subclass === REQ_SUBCLASS[x] : ch.class === REQ_CLASS[x];
        });
        if (!okClass) { out.ok = false; out.unmet.push(names.join(" or ")); }
        return;
      }
      out.advisory.push(c);
    });
    return out;
  }
  /* `write(c, picked)`, when given, stores the pick somewhere other than universalUpgrades[L]:
     the Awakening slot traded for a Talent passes one, with L "awakening". */
  function talentPicker(ch, L, current, write) {
    var d = eng.derive(ch);
    // group talents by category into <optgroup>s
    var cats = {};
    (EN.talents || []).forEach(function (t) { (cats[t.category || "Other"] = cats[t.category || "Other"] || []).push(t); });
    /* [PRINTED] "If you replace a Talent that you have Upgraded, you lose both
       the base Talent and its Upgrade." Without this sweep the Upgrade slot
       keeps pointing at a Talent you no longer own: it stops applying, but it
       still reads as a spent choice, so the pick is silently wasted. Clearing
       it also returns that slot to selectable.

       [RULING, 24 October 2026] The ruling enforces the book by default: retraining is
       gated and counted, one per level. The author decision of 2026-08-01 that left it
       ungated ("a character sheet you cannot freely edit is worse to use than one that
       trusts you") lives on as the opt-in, per-character Edit freely switch
       (ch.editFreely; author, 24 October 2026), which lifts the timing and the count and
       nothing else. The gate is slotMode and the log is ch.retrains, both above
       universalUpgradePicker. This picker only ever opens on a slot slotMode allows: a
       free slot, the one slot this level's retrain opened, a freed slot, or, with Edit
       freely on, any settled Talent or Lineage Evolution slot.

       [PRINTED, 23 Oct] "It still counts as your one retrain, and you refill both
       slots: two Talents, or a new Talent and its Upgrade if you're Level 6 or
       higher." The swept Upgrade slot is the second slot to refill, and the sweep
       records it in the retrain's `freed` so it offers Talents only. The sweep is
       dropOrphanUpgrades, shared with every other way a slot can stop holding a
       Talent. */
    var sel = el("select", { onchange: function (e) {
      var picked = e.target.value || null;
      store.update(function (c) {
        var freely = slotMode(c, L) === "freely";
        if (write) write(c, picked);
        else c.universalUpgrades[L] = { type: "talent", talent: picked };
        dropOrphanUpgrades(c, freely ? L : null);
        pruneTalentAttrPicks(c);
      });
    } }, [el("option", { value: "", text: "- choose a Talent -" })]);
    /* A Talent held in ANOTHER slot cannot be taken again. It is not a quantity you
       stack: taking it twice spends a level-up on nothing, and before this the engine
       counted it twice, so Street Scrapper in two slots punched 1d6 off a bare fist.
       talentUpgradePicker has always refused an Upgrade it had already taken
       (`uuUpgradesTaken`); this is the same rule for the base Talent.
       DISABLED with the reason rather than hidden, which is what this picker already
       does for a Talent whose requirements are unmet: a player who is looking for it
       should find out why it is unavailable, not wonder where it went. */
    var heldElsewhere = uuTalentsHeldElsewhere(ch, L);
    Object.keys(cats).forEach(function (cat) {
      var grp = el("optgroup", { label: cat });
      /* the launch lineup: a held Talent is listed only in the slot that already holds it
         (with " (held)" on its option), so every other slot lists the launch Talents alone */
      var shown = cats[cat].filter(function (t) { return offered("talent", t.key, current); });
      if (!shown.length) return;
      shown.forEach(function (t) {
        var g = talentGate(ch, d, t);
        // A talent already sitting in this slot stays selectable even if it no
        // longer qualifies, so a later edit elsewhere cannot strand a pick the
        // player cannot see or change.
        var dupeAt = current === t.key ? null : heldElsewhere[t.key];
        var blocked = (!g.ok && current !== t.key) || !!dupeAt;
        var why = dupeAt ? "already taken in the Level " + dupeAt + " slot; a Talent applies once"
                         : (!g.ok ? "Needs " + g.unmet.join(", ") : null);
        grp.appendChild(el("option", {
          value: t.key, selected: current === t.key, disabled: blocked,
          title: why || (t.requirements || ""),
          text: (dupeAt ? t.name + "  (already taken at Level " + dupeAt + ")"
              : blocked ? t.name + "  (needs " + g.unmet.join(", ") + ")" : t.name) + heldText("talent", t.key)
        }));
      });
      sel.appendChild(grp);
    });
    var info = null;
    var t = (EN.talents || []).find(function (x) { return x.key === current; });
    if (t) info = el("div.feature", { style: { marginTop: "8px" } }, [
      el("h4", null, [document.createTextNode(t.name), heldTag("talent", t.key), el("span.src", { text: t.category || "" })]),
      reqLine(ch, d, t),
      talentAttrPicker(ch, t),
      talentSavePicker(ch, t),
      talentGearPicker(ch, t),
      renderText(t.text)]);
    return el("div", null, [sel, companionPointer("talent"), info]);
  }
  /* The attribute half of a Talent, which the sheet promised and never delivered: 36 of the
     63 Talents open with "Increase your <ATTR> score by 1", and until this existed not one
     of them moved a score, whether it offered a choice or not.
     Three states, because the bullet has three shapes:
       one option   the Talent names the attribute, so there is nothing to choose and the
                    line just says what you got;
       two or three the bullet's own menu, in the order it prints them;
       any          "one Attribute score of your choice", so all six.
     The select imitates the +2 ATTRIBUTES dropdown above rather than inventing a control,
     and its blank option is a real state: no pick, no point. */
  function talentAttrPicker(ch, t) {
    var opts = eng.talentAttrOptions(t.key);
    if (!opts) return null;
    var cur = eng.talentAttr(ch, t.key);
    var names = function (k) { var a = R.attributes.find(function (x) { return x.key === k; }); return a ? a.name : k; };
    if (opts.length === 1) {
      return el("p.help", { style: { margin: "0 0 6px", color: "var(--success)" },
        text: "Raises " + names(opts[0]) + " by 1 (maximum 20). No choice to make." });
    }
    var sel = el("select", { style: { maxWidth: "210px" }, onchange: function (e) {
      var v = e.target.value || null;
      store.update(function (c) {
        c.talentAttrPicks = c.talentAttrPicks || Object.create(null);
        if (v) c.talentAttrPicks[t.key] = v;
        else delete c.talentAttrPicks[t.key];
      });
    } }, [el("option", { value: "", selected: !cur, text: "- choose an Attribute -" })].concat(
      opts.map(function (k) { return el("option", { value: k, selected: cur === k, text: names(k) + " +1" }); })));
    return el("div", { style: { margin: "0 0 8px" } }, [
      el("div.row.wrap", { style: { gap: "8px", alignItems: "center" } }, [
        el("label.fl", { style: { margin: 0 }, text: "Raises" }), sel,
        cur ? null : el("span.chip", { style: { fontSize: "9px", color: "var(--warn)", borderColor: "var(--warn)" },
          title: "This Talent grants +1 to an Attribute and you have not said which, so it is granting nothing." }, "UNCHOSEN")
      ]),
      el("p.help", { style: { marginTop: "4px" },
        text: cur ? "Applied to your sheet, to a maximum of 20."
                  : "This Talent raises one Attribute by 1. Until you choose, it raises none." })
    ]);
  }
  /* Hardened Survivor's SAVE half. The Talent adds "your Caliber to all Saving Throws you make using
     the chosen Attribute, as though it were one of your class Saving Throw Focuses", and "If the
     chosen Attribute is already one of your Saving Throw Focuses, choose a different Attribute for
     this benefit." Two states: the chosen Attribute is not a Focus, so the benefit lands on it and
     the line just says so; it is a Focus, so a select of the other Attributes writes
     ch.talentSavePicks. Only the SAVE benefit moves; the +1 to the score stays on the chosen
     Attribute (author's ruling, 19 October). Silent until an Attribute has been chosen. */
  function talentSavePicker(ch, t) {
    if (t.key !== "hardened-survivor") return null;
    var a = eng.talentAttr(ch, t.key);
    if (!a) return null;
    var names = function (k) { var x = R.attributes.filter(function (y) { return y.key === k; })[0]; return x ? x.name : k; };
    var opts = eng.talentSaveOptions(ch, t.key);
    if (!opts.length) {
      return el("p.help", { style: { margin: "0 0 8px", color: "var(--success)" },
        text: "Adds your Caliber to " + names(a) + " Saving Throws, as a Saving Throw Focus." });
    }
    var cur = eng.talentSaveAttr(ch, t.key);
    var sel = el("select", { style: { maxWidth: "210px" }, onchange: function (e) {
      var v = e.target.value || null;
      store.update(function (c) {
        c.talentSavePicks = c.talentSavePicks || Object.create(null);
        if (v) c.talentSavePicks[t.key] = v;
        else delete c.talentSavePicks[t.key];
      });
    } }, [el("option", { value: "", selected: !cur, text: "- choose an Attribute -" })].concat(
      opts.map(function (k) { return el("option", { value: k, selected: cur === k, text: names(k) + " saves" }); })));
    return el("div", { style: { margin: "0 0 8px" } }, [
      el("div.row.wrap", { style: { gap: "8px", alignItems: "center" } }, [
        el("label.fl", { style: { margin: 0 }, text: "Saving Throw Focus" }), sel,
        cur ? null : el("span.chip", { style: { fontSize: "9px", color: "var(--warn)", borderColor: "var(--warn)" },
          title: "Your chosen Attribute is already a Saving Throw Focus and you have not said which Attribute gets this benefit, so it is granting nothing." }, "UNCHOSEN")
      ]),
      el("p.help", { style: { marginTop: "4px" },
        text: "If the chosen Attribute is already one of your Saving Throw Focuses, choose a different Attribute for this benefit." }),
      cur ? el("p.help", { style: { margin: "0", color: "var(--success)" },
        text: "Adds your Caliber to " + names(cur) + " Saving Throws, as a Saving Throw Focus." }) : null
    ]);
  }
  /* The gear half of a Talent that grants Proficiency with one category of the player's choice:
     Asphalt Rider ("You gain Proficiency with one vehicle category of your choice.") and Junk
     Tinkerer ("Choose one Tool Category. You're Proficient with it"). The pick is a free
     "proficient" floor like a Class or Background grant, so it costs no Training Points and returns
     any already spent on that category. Same rules as the pickers above: the blank option is a
     real state and an unmade pick is marked, not silent. */
  function talentGearPicker(ch, t) {
    var bucket = eng.talentGearBucket(t.key);
    if (!bucket) return null;
    var opts = eng.talentGearOptions(t.key) || [];
    var cur = eng.talentGearPick(ch, t.key);
    var noun = bucket === "vehicles" ? "vehicle category" : "Tool Category";
    var sel = el("select", { style: { maxWidth: "230px" }, onchange: function (e) {
      var v = e.target.value || null;
      store.update(function (c) {
        c.talentGearPicks = c.talentGearPicks || Object.create(null);
        if (v) c.talentGearPicks[t.key] = v;
        else delete c.talentGearPicks[t.key];
      });
    } }, [el("option", { value: "", selected: !cur, text: "- choose a " + noun + " -" })].concat(
      // a Freelancer's Companion Tool Category (Culinary Tools) only while Supplemental content is on,
      // or when it is already this Talent's pick
      opts.filter(function (name) { return bucket !== "tools" || offered("tool", name, cur); })
        .map(function (name) { return el("option", { value: name, selected: cur === name, text: name + (bucket === "tools" ? heldText("tool", name) : "") }); })));
    return el("div", { style: { margin: "0 0 8px" } }, [
      el("div.row.wrap", { style: { gap: "8px", alignItems: "center" } }, [
        el("label.fl", { style: { margin: 0 }, text: "Proficient with" }), sel,
        cur ? null : el("span.chip", { style: { fontSize: "9px", color: "var(--warn)", borderColor: "var(--warn)" },
          title: "This Talent grants Proficiency with one " + noun + " and you have not said which, so it is granting none." }, "UNCHOSEN")
      ]),
      el("p.help", { style: { marginTop: "4px" },
        text: cur ? "You're Proficient with " + cur + ". It is free: it costs no Training Points, and any you already spent on it come back."
                  : "This Talent grants Proficiency with one " + noun + ". Until you choose, it grants none." })
    ]);
  }
  /* The requirement line reads differently depending on whether it is satisfied:
     green when met, red naming exactly what is short when not, and a neutral
     note for the clauses the app cannot judge. A selected-but-unqualified pick
     is possible (it stays selectable so an edit elsewhere cannot strand it), so
     this has to be able to say "you no longer meet this". */
  function reqLine(ch, d, t) {
    if (!t || !t.requirements) return null;
    var g = talentGate(ch, d, t);
    var color = g.ok ? "var(--success)" : "var(--danger)";
    var label = g.ok ? "Requires: " + t.requirements
                     : "Requires: " + t.requirements + "  (short: " + g.unmet.join(", ") + ")";
    return el("div", { style: { margin: "0 0 6px" } }, [
      el("p.help", { style: { margin: 0, color: color }, text: label }),
      g.advisory.length ? el("p.help", { style: { margin: "2px 0 0", color: "var(--text4)" },
        text: "Table call: " + g.advisory.join("; ") }) : null
    ]);
  }
  // Level 6+ slot: spend it to unlock the Upgrade of a Talent you already possess.
  function uuTalentsOwned(ch) {
    var u = ch.universalUpgrades || {}, o = [];
    Object.keys(u).forEach(function (k) { var x = u[k]; if (x && x.type === "talent" && x.talent) o.push(x.talent); });
    var at = awakeningTalent(ch);
    if (at) o.push(eng.canonTalentKey(at) || at);
    return o;
  }
  /* {talentKey: level} for every Talent held in a slot OTHER than this one, so the
     picker can refuse a second copy and name the slot that already has it. Same
     shape and same purpose as uuUpgradesTaken one function down, which has always
     done this for Upgrades. Null-prototype: it is keyed on talent keys out of a save
     file, and a Talent named "constructor" would otherwise read as already held. */
  function uuTalentsHeldElsewhere(ch, exceptL) {
    var u = ch.universalUpgrades || {}, o = Object.create(null);
    Object.keys(u).sort(function (a, b) { return (Number(a) || 0) - (Number(b) || 0); }).forEach(function (k) {
      if (String(k) === String(exceptL)) return;
      var x = u[k];
      if (!x || x.type !== "talent" || !x.talent) return;
      // keyed on the resolved KEY, because a slot can name a Talent by its display
      // name and the option values here are keys; engine.activeTalents accepts either
      // and this has to agree with it about what counts as the same Talent
      var t = (EN.talents || []).find(function (y) { return y.key === x.talent || y.name === x.talent; });
      var key = t ? t.key : x.talent;
      if (!o[key]) o[key] = Number(k) || 1;
    });
    var at = String(exceptL) === "awakening" ? null : awakeningTalent(ch);
    if (at) {
      var atRow = (EN.talents || []).find(function (y) { return y.key === at || y.name === at; });
      var atKey = atRow ? atRow.key : at;
      if (!o[atKey]) o[atKey] = 4;
    }
    return o;
  }
  function uuUpgradesTaken(ch, exceptL) {
    var u = ch.universalUpgrades || {}, o = [];
    Object.keys(u).forEach(function (k) { if (String(k) === String(exceptL)) return; var x = u[k]; if (x && x.type === "talentUpgrade" && x.talent) o.push(x.talent); });
    return o;
  }
  /* `only`, when given, limits the list to that one Talent: a slot freed by a retrain refills
     with "a new Talent and its Upgrade", so the only Upgrade it may take is the new Talent's. */
  function talentUpgradePicker(ch, L, current, only) {
    var d = eng.derive(ch);
    var owned = uuTalentsOwned(ch), taken = uuUpgradesTaken(ch, L);
    var eligible = (EN.talents || []).filter(function (t) {
      return owned.indexOf(t.key) !== -1 && /\*\*Upgrade/.test(t.text || "") && (taken.indexOf(t.key) === -1 || t.key === current)
        && (!only || t.key === only || t.key === current);
    });
    var sel = el("select", { onchange: function (e) { store.update(function (c) { c.universalUpgrades[L] = { type: "talentUpgrade", talent: e.target.value || null }; }); } },
      [el("option", { value: "", text: "- upgrade a Talent you have -" })].concat(
        eligible.map(function (t) {
          var g = talentGate(ch, d, t);
          /* an Upgrade unlocks at the level its Talent prints, read from the slot's level: Level 6+
             for most, Level 8+ for the Companion's Hardware Harmonizer and Resonant Recovery */
          var upLv = eng.talentUpgradeLevel ? eng.talentUpgradeLevel(t) : 6;
          if (upLv && Number(L) < upLv) g = { ok: false, unmet: ["Level " + upLv].concat(g.ok ? [] : g.unmet) };
          var blocked = !g.ok && current !== t.key;
          return el("option", { value: t.key, selected: current === t.key, disabled: blocked,
            title: blocked ? "Needs " + g.unmet.join(", ") : (t.requirements || ""),
            text: (blocked ? t.name + "  (needs " + g.unmet.join(", ") + ")" : t.name) + heldText("talent", t.key) });
        })));
    var info;
    if (only && !eligible.length) info = el("p.help", { style: { color: "var(--warn)" }, text: only === "~none~"
      ? "Pick the new Talent in the retrained slot first; this slot can then take its Upgrade, or GAIN TALENT for a second Talent."
      : "The new Talent has no Upgrade you can take here; use GAIN TALENT to refill this slot with a Talent." });
    else if (!owned.length) info = el("p.help", { style: { color: "var(--warn)" }, text: "Take a Talent in an earlier slot first; an Upgrade deepens a Talent you already possess." });
    else if (!eligible.length) info = el("p.help", { style: { color: "var(--warn)" }, text: "No upgradeable Talents available; you need one you have not already upgraded that lists an Upgrade." });
    else {
      var t = (EN.talents || []).find(function (x) { return x.key === current; });
      // show only the Level 6+ Upgrade rider; the player already owns the base talent
      var upText = t ? (eng.splitTalentText(t.text).upgrade || t.text) : "";
      info = t ? el("div.feature", { style: { marginTop: "8px" } }, [
        el("h4", null, [document.createTextNode(t.name + " · Upgrade"), el("span.src", { text: t.category || "" })]),
        reqLine(ch, d, t),
        renderText(upText),
        resistPicker(ch, t)
      ]) : null;
    }
    return el("div", null, [sel, info]);
  }

  /* The damage-type half of a Talent Upgrade, the sibling of talentAttrPicker above and built to
     the same three rules: the blank option is a real state, an unmade pick is marked rather than
     silent, and the help line states the CONSEQUENCE rather than the status. It lives here, on the
     Upgrade slot, rather than on the base Talent's slot, because the grant rides the Upgrade: a
     character holding Cyber-Reinforced Vitality without having bought its Upgrade has nothing to
     choose, and engine.resistPickOptions returns null for anything that is not a menu at all. */
  function resistPicker(ch, t) {
    var opts = eng.resistPickOptions(t.key);
    if (!opts || opts.length < 2) return null;
    var cur = eng.resistPick(ch, t.key);
    var sel = el("select", { style: { maxWidth: "210px" }, onchange: function (e) {
      var v = e.target.value || null;
      store.update(function (c) {
        c.resistPicks = c.resistPicks || Object.create(null);
        if (v) c.resistPicks[t.key] = v;
        else delete c.resistPicks[t.key];
      });
    } }, [el("option", { value: "", selected: !cur, text: "- choose a damage type -" })].concat(
      opts.map(function (dt) { return el("option", { value: dt, selected: cur === dt, text: dt }); })));
    return el("div", { style: { margin: "8px 0 0" } }, [
      el("div.row.wrap", { style: { gap: "8px", alignItems: "center" } }, [
        el("label.fl", { style: { margin: 0 }, text: "Resistant to" }), sel,
        cur ? null : el("span.chip", { style: { fontSize: "9px", color: "var(--warn)", borderColor: "var(--warn)" },
          title: "This Upgrade grants Resistance to a damage type and you have not said which, so it is granting none." }, "UNCHOSEN")
      ]),
      el("p.help", { style: { marginTop: "4px" },
        text: cur ? "Applied to your sheet; it shows in Damage Reduction and on the printed record."
                  : "This Upgrade grants Resistance to one damage type. Until you choose, it grants none." })
    ]);
  }

  /* ---------- STEP 8: DOSSIER (review) ---------- */
  function stepDossier(ch, d) {
    var blocks = [];
    // header card
    blocks.push(EN.ui.panel((ch.name || "UNNAMED FREELANCER").toUpperCase(), "#PRINT RECORD", [
      el("div.row.wrap", { style: { gap: "8px", marginBottom: "10px" } }, [
        d.speciesInfo ? el("span.chip.on", { text: d.speciesInfo.name + (d.lineageInfo ? " / " + d.lineageInfo.name : "") }) : null,
        d.lineageInfo ? heldTag("lineage", d.lineageInfo.key) : null,
        d.classInfo ? el("span.chip.on.cls-chip", { dataset: { cls: ch.class } }, [EN.classIdentity.mark(ch.class), document.createTextNode(d.classInfo.name.replace(/^The\s+/, "") + (d.subclassInfo ? " · " + d.subclassInfo.name : ""))]) : null,
        d.subclassInfo ? heldTag("subclass", d.subclassInfo.key) : null,
        d.backgroundInfo ? el("span.chip", { text: d.backgroundInfo.name }) : null,
        d.backgroundInfo ? heldTag("background", d.backgroundInfo.key) : null,
        d.size ? el("span.chip", { text: d.size + " Size" }) : null,
        el("span.chip", { text: "LVL " + d.level })
      ]),
      ch.identity.concept ? el("p", { style: { color: "var(--text2)" }, text: "“" + ch.identity.concept + "”" }) : null
    ], { corners: true, glow: true }));

    // official "review & certify" framing (medical / government form styling)
    blocks.push(el("div.certify-banner", null, [
      el("div.mono.cb-kick", { text: "◈ FORM RF-07 · FREELANCER REGISTRY FILING" }),
      el("p.cb-body", { html: "Review every section below, then certify and file. Filing enters this record into the Freelancer Registry and issues your <b>Identity Network Tag</b>. Corrections after filing require a re-verification request. Falsified records are prosecutable." })
    ]));

    blocks.push(EN.ui.sectionTitle("A · VITAL STATISTICS"));
    blocks.push(vitalsStrip(d));

    // attributes + saves
    blocks.push(EN.ui.sectionTitle("B · ATTRIBUTES & SAVING THROWS"));
    blocks.push(el("div.grid2", null, [
      EN.ui.panel("Attributes", null, [el("div.attr-grid", { style: { gridTemplateColumns: "repeat(3,1fr)" } }, R.attributes.map(function (a) {
        return el("div.attr-cell", null, [el("div.abbr", { text: a.abbr }), el("div.mod", { text: eng.fmtMod(d.attributes[a.key].mod) }), el("div.s.mono", { text: "score " + d.attributes[a.key].score })]);
      }))]),
      EN.ui.panel("Saving Throws", "d20 + MOD + CALIBER (focus)", [el("table.sktable", null, [el("tbody", null, R.attributes.map(function (a) {
        var s = d.saves[a.key];
        return el("tr", null, [el("td", { text: a.name }), el("td", null, [s.focus ? el("span.badge", { style: { color: "var(--flow)" }, text: "FOCUS" }) : null]), el("td.tot", { text: eng.fmtMod(s.bonus) })]);
      }))])])
    ]));

    // combined skills & proficiencies (Background + Class + Advance)
    blocks.push(EN.ui.sectionTitle("C · SKILLS & PROFICIENCIES"));
    blocks.push(skillProfSummary(ch, d));

    // warnings
    if (d.warnings.length) {
      blocks.push(el("div.muted-box", { style: { borderColor: "var(--warn)", color: "var(--warn)", marginTop: "14px" }, html: "INCOMPLETE: " + d.warnings.join(" · ") }));
    }

    // A1: the class rig and its picks, which the features below only describe in general
    var gearSec = classGearSection(ch, d, "D");
    if (gearSec) blocks = blocks.concat(gearSec);
    var L2 = gearSec ? ["E", "F"] : ["D", "E"];

    // features
    blocks.push(EN.ui.sectionTitle(L2[0] + " · FEATURES & ABILITIES (" + d.features.length + ")"));
    var fb = el("div.scroll-box");
    d.features.forEach(function (f) {
      if (f.name === "Open Architecture") fb.appendChild(heldFeature(ch, f, openArchitectureCard(ch, d.lineageInfo)));
      else if (f.name === "Scrap Companion" && EN.companion) fb.appendChild(heldFeature(ch, f, el("div", null, [
        feature(f.name, f.text, f.kind, f.source + " · L" + f.level), EN.companion.card(ch, d)])));
      else fb.appendChild(heldFeature(ch, f, feature(f.name, knownResourceText(ch, f), f.kind, f.source + " · L" + f.level)));
    });
    blocks.push(fb);

    // certification + filing
    blocks.push(EN.ui.sectionTitle(L2[1] + " · CERTIFICATION"));
    var recordComplete = stepComplete(ch, "dossier");
    if (!recordComplete) blocks.push(el("p.help", { style: { color: "var(--warn)", margin: "0 0 10px" }, text: d.warnings.length
      ? "Resolve the incomplete fields flagged above before this record can be certified and filed."
      : "One or more steps are still incomplete (check the step rail above). Every step must be complete before this record can be certified and filed." }));
    var certd = _certifiedFor === (ch.meta && ch.meta.id);
    blocks.push(el("label.certify-row" + (!recordComplete ? ".disabled" : (certd ? ".on" : "")), { dataset: { tour: "print-certify" } }, [
      el("input", { type: "checkbox", checked: certd, disabled: !recordComplete,
        onchange: function (e) { _certifiedFor = e.target.checked ? (ch.meta && ch.meta.id) : null; EN.app.render(); } }),
      el("span", { text: "I certify that the record above is accurate and complete, and I authorize its filing with the Freelancer Registry." })
    ]));
    blocks.push(el("p.help", { style: { margin: "2px 0 14px", fontSize: "11px" }, text: "Filing is confirmed with SUBMIT & FILE below and opens your live Freelancer sheet. You may also export, print, or revoke this record instead." }));

    // export
    blocks.push(el("div.row.wrap", null, [
      el("button.btn", { onclick: function () { exportChar(ch); } }, "⤓ EXPORT RECORD (.JSON)"),
      store.isLocked && store.isLocked(ch.meta && ch.meta.id)
        ? el("button.btn", { disabled: true, title: "Print and PDF are off for this Freelancer until the Freelancer's Companion loads." }, "⎙ PRINT HARDCOPY")
        : el("button.btn", { onclick: function () { EN.printSheet.open(); } }, "⎙ PRINT HARDCOPY"),
      /* REVOKE only makes sense for a record the player OWNS. An example is not in the roster,
         so store.remove(ch.meta.id) matched nothing and the button confirmed a permanent
         deletion and then silently did nothing at all, which reads as "I cannot delete my
         characters". An example has nothing to revoke, so it is offered adoption instead. */
      // another player's sheet (View sheet) has nothing to revoke and nothing to adopt
      (store.activeIsViewing && store.activeIsViewing()) ? null
      : store.activeIsExample && store.activeIsExample()
        ? el("button.btn", { style: { color: "var(--accent)", borderColor: "var(--accent)" },
            title: "Copy this example into your own roster as an editable record",
            onclick: function () {
              var made = store.adoptExample();
              if (made) { _step = 0; EN.ui.toast(made.name + " saved to your roster."); EN.app.render(); }
            } }, "⇒ SAVE AS MY OWN")
        : EN.ui.armButton("revoke:" + ch.meta.id, {
            small: false, label: "✕ REVOKE #PRINT",
            // jacked in, the record's row in the player's account goes too (js/cloud.js)
            armedLabel: cloudLinked(ch.meta.id) ? "SURE? REVOKE HERE AND IN YOUR ACCOUNT" : "SURE? REVOKE PERMANENTLY",
            title: "Revoke and permanently delete this record" + (cloudLinked(ch.meta.id) ? ", here and in your cloud account" : ""),
            onConfirm: function () { store.remove(ch.meta.id); toast("Record revoked."); EN.app.render(); }
          })
    ]));
    if (store.activeIsExample && store.activeIsExample()) {
      blocks.push(el("p.help", { style: { margin: "8px 0 0", fontSize: "11px", color: "var(--gold)" },
        text: "This is a pre-made example. It is not stored, so there is nothing to revoke: edits are live but reset when you reload. Save it as your own to keep changes." }));
    }
    return el("div", null, blocks);
  }
  /* B1: the class resource feature on the review lists only what the character KNOWS. The
     Moxie, Overdrive, Leverage and Triage features print the class's whole list after their
     intro (the data composes "intro + every ability"), and four classes learn a few of them:
     Scoundrel Gambits, Fury Overdrive Maneuvers, Hustler Leverage Abilities and Stitcher Triage
     Protocols. So the intro is kept and the list is rebuilt from the same source the live
     Abilities list reads, engine.chosenResourceAbilities. Codebreaker Exploits and Operator
     Calls are all known, so those features keep the full list. */
  function knownResourceText(ch, f) {
    var cls = eng.getClass(ch.class), res = cls && cls.resource;
    var all = (res && res.abilities) || [];
    if (!f || f.kind === "subclass" || !all.length || (res.learn && res.learn.knowsAll) || typeof f.text !== "string") return f && f.text;
    var cut = f.text.indexOf("\n\n**" + all[0].name);
    if (cut < 0) return f.text;
    var nounPl = res.abilityNounPlural || ((res.abilityNoun || "Ability") + "s");
    var known = eng.chosenResourceAbilities(ch);
    var allowed = eng.resourcePicksAllowed ? eng.resourcePicksAllowed(ch) : known.length;
    var lines = known.map(function (a) { return "**" + a.name + (a.action ? " (" + a.action + ")" : "") + ":** " + a.text; });
    var head = "**" + nounPl + " known (" + known.length + " of " + allowed + "):**";
    if (!known.length) lines = ["None chosen yet. Pick them under " + res.name + " on the Class step."];
    return f.text.slice(0, cut) + "\n\n" + head + "\n\n" + lines.join("\n\n");
  }
  // whether deleting this record also deletes its row in the player's cloud account (js/cloud.js)
  function cloudLinked(id) { return !!(EN.cloud && EN.cloud.linked && EN.cloud.linked(id)); }
  function exportChar(ch) {
    // bundle any custom palette this Freelancer wears so the file renders on a fresh device,
    // and the class hardware summary (A1) so the file says what the record certified
    var payload = exportPayload(ch);
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = (ch.name || "freelancer").replace(/[^\w]+/g, "_") + ".json";
    a.click();
    if (EN.w98 && EN.w98.moment) EN.w98.moment("file", { dir: "out" });
    toast("#PRINT record exported.");
  }

  // A stable-looking filing tag derived from the record id, shown on the
  // confirmation animation (cosmetic only).
  function recordRef(ch) {
    var id = (ch.meta && ch.meta.id) ? String(ch.meta.id) : "";
    var tag = id.replace(/[^a-z0-9]/gi, "").slice(-6).toUpperCase();
    while (tag.length < 6) tag = "0" + tag;
    return "TAG RF-" + tag;
  }
  // SUBMIT on the #PRINT step: play the "record filed" confirmation, then hand
  // the player their live Freelancer sheet.
  function submitRecord(ch) {
    _certifiedFor = null;                        // consumed; a return to #PRINT must re-certify
    /* C4: the full filing animation plays once, on a character's FIRST filing. Every re-filing
       after that plays the short version (about 2.5 seconds). Either can still be skipped with
       a tap or Escape. Read before the stamp below writes filedAt. */
    var firstFiling = !isFiled(ch);
    /* THE stamp the nav gate reads (app.js registered()): until this lands the
       Freelancer rail shows nothing but the gear. Written BEFORE the animation
       rather than in its onDone, so a reload mid-animation still comes back to
       a filed record. The store emits on this update, which re-renders the rail
       behind the overlay, so the tabs are already there when it lifts. On an
       example this only touches the in-memory copy, which is discarded on
       reload; harmless, since an example is registered regardless. */
    store.update(function (c) { c.meta.filedAt = Date.now(); });
    var name = (ch.name || "UNNAMED FREELANCER").toUpperCase();
    if (EN.ui.playFiled) EN.ui.playFiled({ name: name, ref: recordRef(ch), quick: !firstFiling, onDone:function () { EN.app.gotoTab("combat"); if (EN.w98 && EN.w98.moment) EN.w98.moment("filed"); } });
    else EN.app.gotoTab("combat");
  }

  var renderText = EN.ui.renderText;

  /* A Dossier feature that came from a Companion or held lineage, subclass or Talent carries the
     COMPANION or HELD chip beside its source tag. The engine stamps no key on a feature, so the source is read off
     its kind: a subclass or lineage feature belongs to the character's own subclass or
     lineage (Open Architecture pairings are kind "lineage" too), and a Talent by its name. */
  function heldFeature(ch, f, node) {
    var chip = f.kind === "subclass" ? heldTag("subclass", ch.subclass)
             : f.kind === "lineage" ? heldTag("lineage", ch.lineage)
             : f.kind === "talent" ? heldTag("talent", f.name) : null;
    var h4 = chip && node.querySelector("h4");
    if (h4) h4.insertBefore(chip, h4.querySelector(".src"));
    return node;
  }
  function feature(name, text, kind, src, locked) {
    var extra = (kind === "flow" || kind === "species" || kind === "lineage") ? kind : "";
    if (locked) extra += " locked";
    return el("div.feature", { class: extra.trim() }, [
      el("h4", null, [document.createTextNode(name), src ? el("span.src", { text: src }) : null]),
      renderText(text)
    ]);
  }

  // a feature card whose heading carries the Codex's "?" for the rule behind it (before
  // the source tag); with no Codex, or an anchor that does not resolve, it is left as it was
  function ruleHead(node, anchor) {
    var chip = EN.ui.ruleChip(anchor), h4 = node.querySelector("h4");
    if (!chip || !h4 || !h4.firstChild) return node;
    // the name and its chip travel together, so a heading that spreads name and source apart keeps them side by side
    var name = el("span", { style: { display: "inline-flex", alignItems: "center", gap: "8px" } });
    h4.insertBefore(name, h4.firstChild);
    name.appendChild(name.nextSibling);
    name.appendChild(chip);
    return node;
  }

  // Class Progression feature block, cyan for base class, purple for subclass
  // (with an inline "· Subclass Name" suffix, per the reference layout).
  // Features can include a `nested` array for embedded sub-panels (e.g., stat blocks).
  function progFeature(f, isSub, subName, locked) {
    var color = isSub ? "var(--flow)" : "var(--accent)";
    var node = el("div.feature" + (locked ? ".locked" : ""), { style: { borderLeftColor: color } }, [
      el("h4", null, [
        el("span", null, [
          el("span", { style: { color: locked ? "var(--text2)" : color }, text: f.name }),
          isSub && subName ? el("span", { style: { color: "var(--text3)", fontWeight: 400, fontSize: "11.5px", marginLeft: "8px", letterSpacing: ".04em" }, text: "· " + subName }) : null
        ])
      ]),
      renderText(f.text)
    ]);
    if (f.nested && f.nested.length) {
      f.nested.forEach(function (sub) {
        var n = feature(sub.name, sub.text, "", "", locked);
        n.style.marginTop = "10px";
        node.appendChild(n);
      });
    }
    return node;
  }

  // Resource feature with a structured ability list (Moxie Gambits, Overdrive Maneuvers, Triage
  // Protocols, ...): an intro line, then one spaced line per ability with its name (and action
  // type) in bold. Scoundrel supplies its own intro prose; other classes get a generated one.
  function resourceFeatureView(f, res, locked) {
    var color = locked ? "var(--text2)" : "var(--accent)";
    var node = el("div.feature" + (locked ? ".locked" : ""), { style: { borderLeftColor: color } }, [
      el("h4", null, [el("span", { style: { color: color }, text: f.name })]),
      el("p", { style: { margin: "0 0 8px" }, text: res.gambitsIntro || resourceIntro(res) })
    ]);
    (res.abilities || []).forEach(function (g) {
      node.appendChild(el("p", { style: { margin: "0 0 8px", lineHeight: "1.5" } }, [
        el("strong", { style: { color: locked ? "var(--text2)" : "var(--text)" }, text: g.name + (g.action ? " (" + g.action + ")" : "") + ": " }),
        document.createTextNode(g.text)
      ]));
    });
    return node;
  }
  // one-line intro for a resource ability list, built from its pool formula + learn rule
  function resourceIntro(res) {
    var noun = res.abilityNoun || "ability", nounPl = res.abilityNounPlural || (noun + "s");
    var parts = [];
    if (res.maxFormula) parts.push("Max " + res.name + " = " + res.maxFormula + ".");
    if (res.learn && res.learn.knowsAll) parts.push("You know every " + noun + " below.");
    else {
      var picks = (res.learn && res.learn.picks) || [];
      if (picks.length) {
        var s = "At Level " + picks[0].level + " you learn " + picks[0].count + " " + (picks[0].count === 1 ? noun : nounPl);
        picks.slice(1).forEach(function (p) { s += ", and " + p.count + " more at Level " + p.level; });
        parts.push(s + ". Unless an entry says otherwise, each costs 1 " + res.name + ".");
      }
    }
    return parts.join(" ");
  }

  /* ---------- main render ---------- */
  function render(mount) {
    var ch = store.active();
    clear(mount);
    /* The manager mounts BEFORE the early return, so it is reachable with an empty roster.
       That is exactly when it matters most: no records means no page to open it from, and
       import is the only way back in. It is fixed-position, so DOM order does not matter. */
    if (_mgrOpen) mount.appendChild(managerPanel());
    if (!ch || _intake) { mount.appendChild(rosterGate()); kbdWire(mount); return; }
    // C2: a choice with exactly one valid option is made for the player, and shows as chosen
    if (autoPick(ch)) ch = store.active();
    var d = eng.derive(ch);

    /* wizard rail. A tick means the step has been DONE. Advance at Level 1 has nothing to do
       (no Universal Upgrade slot, no Training Points yet), so it shows a neutral "Not yet"
       rather than a tick that claims work the player never did. */
    var rail = el("div.wizard-rail", { dataset: { tour: "wizard-rail" } }, STEPS.map(function (s, i) {
      var idle = s.key === "advance" && !advanceHasWork(ch, d);
      var done = !idle && stepComplete(ch, s.key);
      return el("div.wstep" + (i === _step ? ".active" : (done ? ".done" : (idle ? ".idle" : ""))), {
        dataset: { step: s.key },
        title: idle ? "Not yet: nothing to choose here at Level " + (ch.level || 1) + "." : null,
        onclick: function () { _step = i; EN.app.render(); } }, [
        el("div.n", { text: s.n }), el("div.t", { text: s.t }),
        idle ? el("div.ny", { text: "Not yet" }) : null
      ]);
    }));

    var body;
    var key = STEPS[_step].key;
    if (key === "identity") body = stepIdentity(ch);
    else if (key === "attributes") body = stepAttributes(ch, d);
    else if (key === "species") body = stepSpecies(ch);
    else if (key === "background") body = stepBackground(ch);
    else if (key === "class") body = stepClass(ch, d);
    else if (key === "advance") body = stepAdvance(ch, d);
    else body = stepDossier(ch, d);

    var isLast = _step === STEPS.length - 1;
    var recordComplete = stepComplete(ch, "dossier");            // every wizard step done (deeper than d.warnings)
    var canFile = recordComplete && _certifiedFor === (ch.meta && ch.meta.id);
    var primaryBtn = isLast
      ? el("button.btn.primary", { disabled: !canFile, title: canFile ? "File this record and open the Freelancer sheet" : (recordComplete ? "Certify the record below to file" : "Complete every step first"), onclick: function () { submitRecord(ch); } }, "◈ SUBMIT & FILE")
      : el("button.btn.primary", { dataset: { tour: "wizard-next" }, onclick: function () { _step = Math.min(STEPS.length - 1, _step + 1); EN.app.render(); } }, "NEXT ►");
    var foot = el("div.wizard-foot", null, [
      el("button.btn.ghost", { disabled: _step === 0, onclick: function () { _step = Math.max(0, _step - 1); EN.app.render(); } }, "◄ BACK"),
      el("span.help", { text: isLast ? (canFile ? "Ready to file · issues your Identity Network Tag" : (recordComplete ? "Certify the record below to file" : "Complete every step above to file")) : (STEPS[_step].n + " / " + STEPS.length + "  ·  " + STEPS[_step].t) }),
      primaryBtn
    ]);

    mount.appendChild(el("div", null, [
      el("div.row.between.wrap", { style: { marginBottom: "14px" } }, [
        el("div", null, [
          el("h1", { style: { fontSize: "22px", letterSpacing: ".06em" }, html: '#PRINT <span class="dim3" style="font-size:13px">// Personal Record &amp; Identity Network Tag</span>' }),
          el("div.mono.warn-line", { style: { fontSize: "10px", letterSpacing: ".1em", color: "var(--warn)", marginTop: "3px" } }, [
            el("span", { html: ICON_WARN }), document.createTextNode(" "),
            /* the phone drops the preamble and keeps the teeth; hidden in CSS rather than branched
               on here, so it stays right when the skin changes without a re-render */
            el("span.wl-full", { text: "VERIFIED IDENTITY RECORD · " }),
            document.createTextNode("UNAUTHORIZED EDITS ARE LOGGED AND PROSECUTED")
          ])
        ]),
        rosterSwitcher(ch)
      ]),
      rail, body, foot
    ]));
    kbdWire(mount);
  }

  /* C5, keyboard: the builder's picks are cards, chips and headers drawn as spans and divs with a
     click handler, which a keyboard cannot reach. Each clickable one gets tabindex 0 and the
     button role here, and ONE delegated listener on the mount turns Enter or Space on it into
     the click. Natively focusable controls are left alone. The focus itself survives the
     re-render a pick causes because app.js render() puts it back on the same control. */
  var KBD_SEL = ".opt-card, .wstep, .panel-h.clickable, .feature h4, .feature.lineage, span.chip, .attn-dot";
  function kbdWire(mount) {
    Array.prototype.forEach.call(mount.querySelectorAll(KBD_SEL), function (n) {
      if (n.hasAttribute("tabindex")) return;
      var clickable = /^(opt-card|wstep|panel-h)/.test(n.className) || n.classList.contains("attn-dot") || n.style.cursor === "pointer";
      if (!clickable || (n.dataset && n.dataset.locked)) return;
      n.setAttribute("tabindex", "0");
      n.setAttribute("role", "button");
      n.setAttribute("data-kbd", "1");
      if (n.classList.contains("sel") || n.classList.contains("active")) n.setAttribute("aria-pressed", "true");
    });
    if (mount.__kbdWired) return;
    mount.__kbdWired = true;
    mount.addEventListener("keydown", function (e) {
      var t = e.target;
      if (!t || !t.getAttribute || t.getAttribute("data-kbd") !== "1") return;
      if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
      e.preventDefault();
      t.click();
    });
  }

  /* C2: AUTO-SELECT A SINGLE OPTION. Any creation choice with exactly one valid option is made
     for the player and then shows as chosen, like Chimera's only Lineage (Ryn) while the
     Supplemental content setting keeps Hulsk and Skarn off the list. Only empty choices are
     filled, never a pick the player made, and nothing is touched once the record is filed
     (species and lineage lock there). Silent, because the render that called this is already
     drawing the result. Returns true when it wrote. */
  function autoPick(ch) {
    if (!ch || isFiled(ch)) return false;
    var writes = [];
    var sp = eng.getSpecies(ch.species), autoLin = null;
    if (sp && !ch.lineage) {
      var lins = (sp.lineages || []).filter(function (l) { return offered("lineage", l.key, ch.lineage); });
      if (lins.length === 1) {
        autoLin = lins[0].key;
        writes.push(function (c) { c.lineage = autoLin; c.lineageFeatures = []; c.size = null; c.heightFt = null; });
      }
    }
    var linKey = ch.lineage || autoLin;
    var lin = linKey ? eng.getLineage(ch.species, linKey) : null;
    if (lin && !(ch.lineageFeatures || []).length) {
      var fs = creationFeatures(lin);
      if (fs.length === 1) writes.push(function (c) { c.lineageFeatures = [fs[0].name]; });
    }
    var cls = eng.getClass(ch.class);
    if (cls && (cls.subclasses || []).length && !ch.subclass) {
      var subs = cls.subclasses.filter(function (s) { return offered("subclass", s.key, ch.subclass); });
      if (subs.length === 1) writes.push(function (c) { c.subclass = subs[0].key; c.subclassSkillPicks = Object.create(null); });
    }
    function chooseOpts(entry) {
      var inside = (String(entry).match(/\(([^)]*)\)/) || [])[1] || "";
      return inside.split(/,|\bor\b/).map(function (x) { return x.trim(); }).filter(Boolean);
    }
    if (cls && cls.startingProficiencies) {
      var spf = cls.startingProficiencies;
      [["skills", spf.skills], ["weapons", spf.weapons], ["armor", (spf.armor || []).concat(spf.shields || [])], ["tools", spf.tools]].forEach(function (pair) {
        var idx = -1;
        (pair[1] || []).forEach(function (entry) {
          if (!/choose/i.test(entry)) return;
          idx++;
          var i = idx, opts = chooseOpts(entry);
          if (opts.length !== 1) return;
          if (pair[0] === "skills") {
            if (!(ch.classSkillChoices || [])[i]) writes.push(function (c) { c.classSkillChoices = c.classSkillChoices || []; c.classSkillChoices[i] = skillKey(opts[0]); });
          } else if (!((ch.classGearChoices || {})[pair[0]] || [])[i]) {
            writes.push(function (c) { c.classGearChoices = c.classGearChoices || {}; var a = c.classGearChoices[pair[0]] = c.classGearChoices[pair[0]] || []; a[i] = opts[0]; });
          }
        });
      });
    }
    var bg = eng.getBackground(ch.background);
    if (bg && bg.skills && bg.skills.choose && (bg.skills.choose.options || []).length === 1 && !ch.backgroundSkillChoice) {
      var only = bg.skills.choose.options[0];
      writes.push(function (c) { c.backgroundSkillChoice = skillKey(only) || only; });
    }
    if (bg) (bg.proficiencies || []).forEach(function (line, idx) {
      if (!/choose/i.test(line)) return;
      var opts = chooseOpts(line);
      if (opts.length === 1 && !((ch.backgroundProfChoices || [])[idx])) writes.push(function (c) { c.backgroundProfChoices = c.backgroundProfChoices || []; c.backgroundProfChoices[idx] = opts[0]; });
    });
    var K = EN.kits || {}, kit = (K.classKits || {})[ch.class];
    if (kit && ch.startingKit && !ch.startingKit.claimed) (kit.slots || []).forEach(function (slot) {
      var pk = (ch.startingKit.picks || {})[slot.key];
      if ((slot.options || []).length === 1 && pk !== 0) writes.push(function (c) { c.startingKit.picks = c.startingKit.picks || {}; c.startingKit.picks[slot.key] = 0; });
    });
    if (!writes.length) return false;
    store.update(function (c) { writes.forEach(function (w) { w(c); }); pruneGrantedFocuses(c); }, { silent: true });
    return true;
  }

  // Does the Advance step have anything to choose yet? A Universal Upgrade slot opens at Level 2
  // and Training Points arrive at Level 3, so a Level 1 record has nothing to do there.
  function advanceHasWork(ch, d) {
    if ((ch.level || 1) >= 2) return true;
    return !!(d && d.trainingPoints && d.trainingPoints.total > 0);
  }

  // All level-driven elections on the Advance step made? (Universal Upgrade
  // slots at 2/4/6/8 fully chosen + the Level 4 Awakening evolution.)
  function advanceElectionsComplete(ch) {
    var uuLevels = [2, 4, 6, 8];
    for (var i = 0; i < uuLevels.length; i++) {
      var L = uuLevels[i];
      if (L > (ch.level || 1)) continue;
      var u = (ch.universalUpgrades || {})[L];
      if (!u) return false;
      if (u.type === "attr") {
        if (u.attrs) { if (!(u.attrs[0] && u.attrs[1])) return false; }
        else if (!u.attr) return false;   // legacy single-attr shape
      } else if (u.type === "talent") {
        if (!u.talent) return false;
        // a Talent whose Attribute is unchosen is a slot still owed an answer, exactly
        // like an attr slot missing one of its two picks above
        if (talentAttrPendingIn(ch, u) || talentSavePendingIn(ch, u)) return false;
      }
      // an Upgrade owed a damage type is a slot still owed an answer, exactly like the Talent above
      else if (u.type === "talentUpgrade") { if (!u.talent || resistPendingIn(ch, u)) return false; }
      else if (u.type === "evolution") { if (!u.evolution) return false; }
      else return false;
    }
    if ((ch.level || 1) >= 4) {
      var aw = eng.awakeningPick(ch);
      if (!aw) return false;
      if (aw.type === "talent") { var as = { type: "talent", talent: aw.talent }; if (talentAttrPendingIn(ch, as) || talentSavePendingIn(ch, as)) return false; }
    }
    return true;
  }
  function stepComplete(ch, key) {
    switch (key) {
      case "identity": return !!(ch.name || ch.identity.concept);
      case "attributes": return ch.attributeMethod === "manual" || (ch.attributeMethod === "pointbuy" ? true : Object.keys(ch.arrayAssign || {}).length === 6);
      case "species": return !!(ch.species && ch.lineage && (ch.lineageFeatures || []).length) && !(eng.speciesLanguageOwed(ch) && !isFiled(ch));   // a Human picks a tongue before filing; a filed record is only prompted (31 Oct 2026)
      case "background": return !!ch.background && !eng.pendingChoices(ch).some(function (p) { return p.source === "Background"; }) &&
        !pendingOverlaps(ch).length;
      case "class": return !!(ch.class && (!(eng.getClass(ch.class) || {}).subclasses || !((eng.getClass(ch.class) || {}).subclasses || []).length || ch.subclass)) &&
        !eng.pendingChoices(ch).some(function (p) { return p.source === "Class"; }) &&
        !startingCiphersOwed(ch) &&                    // A2: a Codebreaker's four starting Ciphers
        !pendingOverlaps(ch).length;
      case "advance": return advanceElectionsComplete(ch);
      case "dossier": return ["identity", "attributes", "species", "background", "class", "advance"].every(function (k) { return stepComplete(ch, k); });
      default: return false;
    }
  }

  /* ---------- roster controls ---------- */
  /* The select on its own, so the OS header's record slot can carry the same control this step
     does. Both of its view-bound branches route to #PRINT rather than assuming it is mounted:
     the intake gate and the manager overlay are both drawn by render() below, so from any other
     tab they would otherwise flip a flag and show nothing. From #PRINT that routing is the
     re-render the branch was already doing. */
  function switcherSelect(ch) {
    var roster = store.roster();
    var ids = Object.keys(roster);
    // roster[id].name should always be a string post-migrate, but the switcher
    // renders straight from localStorage-backed state, so guard here too rather
    // than let a corrupt/pre-schema record print "[object Object]" in the list.
    function labelFor(r) {
      var name = typeof r.name === "string" && r.name ? r.name : "Unnamed";
      var level = typeof r.level === "number" ? r.level : 1;
      // the campaign it sits in comes right after the name (js/campaigns.js)
      var camp = EN.campaigns && r.meta && r.meta.id ? EN.campaigns.recordCampaignName(r.meta.id) : "";
      return name + (camp ? " · " + camp : "") + " · L" + level;
    }
    /* The player's own records first, then the pre-made EXAMPLES. Examples are live but not
       owned: selecting one makes it active without touching the roster, and any edits die on
       reload. That is the point of them, and it is why they cannot be lost the way a real
       record can. */
    var exActive = store.activeIsExample && store.activeIsExample();
    var viewing = !!(store.activeIsViewing && store.activeIsViewing());
    var kids = ids.map(function (id) {
      return el("option", { value: id, selected: !exActive && !viewing && id === ch.meta.id, text: labelFor(roster[id]) });
    });
    // another player's sheet is in none of these lists, and the select must not claim a record that isn't open
    if (viewing) kids.unshift(el("option", { value: "", selected: true, disabled: true, text: "Viewing " + (typeof ch.name === "string" && ch.name ? ch.name : "a sheet") }));
    kids.push(el("option", { value: "__new", text: "+ Register New #PRINT" }));
    if ((EN.examples || []).length) {
      kids.push(el("optgroup", { label: "EXAMPLES (not saved)" }, EN.examples.map(function (x) {
        return el("option", { value: "__ex:" + x.key, selected: exActive && ch.meta.example === x.key,
          text: x.label + " · " + x.name });
      })));
    }
    kids.push(el("option", { value: "__manage", text: "⚙ Manage characters..." }));
    // stays live on a locked Freelancer (app.js lockedSheet), so the player can open another record
    return el("select", { style: { width: "auto", minWidth: "160px" }, "data-ro-keep": "1", onchange: function (e) {
      var v = e.target.value;
      if (v === "__new") { newRecord(); return; }
      // the manager draws over whichever tab is open (app.js mounts it), so it no longer jumps to #PRINT
      if (v === "__manage") { openManager(); return; }
      if (v.indexOf("__ex:") === 0) { store.setExample(v.slice(5)); _step = 0; EN.app.render(); return; }
      store.setActive(v); _step = 0; EN.app.render();
    } }, kids);
  }
  /* C1: NEW CHARACTER IN ONE STEP. The switcher's "+ Register New #PRINT" and the settings
     tray's REGISTER NEW #PRINT both create the record and open it on step 01 Identity. The
     register-or-import interstitial they used to open is gone for a player who already has a
     record (import lives in Manage characters); the empty-roster gate below stays, since with
     no record there is no wizard to open. */
  function newRecord() {
    _intake = false; _certifiedFor = null;
    store.createAndActivate("");
    _step = 0;
    EN.app.gotoTab("print");
    var first = document.querySelector('#view .wizard-rail ~ div input[type="text"]');
    if (first) try { first.focus(); } catch (e) {}
  }
  function rosterSwitcher(ch) {
    var exActive = store.activeIsExample && store.activeIsExample();
    return el("div.row", { style: { alignItems: "center", gap: "8px" } }, [
      el("label.fl", { style: { margin: 0 }, text: "On File" }), switcherSelect(ch),
      exActive ? el("span.chip", { style: { fontSize: "9px", color: "var(--gold)", borderColor: "var(--gold)" },
        title: "A pre-made example. Edits are live but are not saved, and reloading restores it." }, "EXAMPLE") : null,
      exActive ? el("button.btn.sm", { style: { color: "var(--accent)", borderColor: "var(--accent)" },
        title: "Copy this example into your own roster as an editable character",
        onclick: function () {
          var made = store.adoptExample();
          if (made) { _step = 0; EN.ui.toast(made.name + " saved to your roster."); EN.app.render(); }
        } }, "⇒ SAVE AS MY OWN") : null
    ]);
  }
  /* The pre-mades are offered on the gate as well as in the switcher, because the switcher needs
     a loaded character to render: with an empty roster the examples were unreachable, which
     is exactly backwards for the one screen a brand new player sees. Opening one does not touch
     the roster, so NO #PRINT ON FILE is still true afterwards and this gate comes straight back
     the moment the example is dropped. */
  /* Author's decision 1 (16 October 2026): the pre-mades that use held options stay openable,
     marked. COMPANION names the Freelancer's Companion lineage, subclass, Background or
     Talents they use (28 October 2026: the Companion prints every option the hold listed);
     HELD names any in neither book; TOOLKIT names owned gear the Player's Handbook gear list
     doesn't print (an item by name, or an installed weapon Part by key). HELD keeps its standard
     title and adds the names. TOOLKIT writes its own: the standard "Shown because you own it" is
     for the viewer's own inventory rows, and nobody owns a pre-made's gear before opening it. */
  function premadeMarks(x) {
    var p = x.patch || {}, L = EN.launch, out = [];
    if (!L || !EN.ui.heldChip) return out;
    // COMPANION names Freelancer's Companion picks; HELD names picks in neither book
    var held = [], comp = [];
    function mark(kind, key, label) {
      if (!key) return;
      var s = L.source ? L.source(kind, key) : (L.isHeld(kind, key) ? "held" : null);
      if (s === "companion") comp.push(label); else if (s === "held") held.push(label);
    }
    var lin = p.species && p.lineage ? eng.getLineage(p.species, p.lineage) : null;
    mark("lineage", p.lineage, (lin ? lin.name : p.lineage) + " (lineage)");
    var cls = p.class ? eng.getClass(p.class) : null, sub = cls && p.subclass ? eng.getSubclass(cls, p.subclass) : null;
    mark("subclass", p.subclass, (sub ? sub.name : p.subclass) + " (subclass)");
    var bg = p.background ? eng.getBackground(p.background) : null;
    mark("background", p.background, (bg ? bg.name : p.background) + " (Background)");
    Object.keys(p.universalUpgrades || {}).forEach(function (k) {
      var u = p.universalUpgrades[k];
      if (u && u.type === "talent") mark("talent", u.talent, talentName(u.talent) + " (Talent)");
    });
    var moved = [];
    (p.equipment || []).forEach(function (it) {
      if (it && it.name && L.isToolkit("item", it.name) && moved.indexOf(it.name) === -1) moved.push(it.name);
    });
    Object.keys(p.weaponParts || {}).forEach(function (wk) {
      var lo = p.weaponParts[wk] || {};
      Object.keys(lo).forEach(function (slot) {
        if (slot.charAt(0) === "_") return;
        [].concat(lo[slot] || []).forEach(function (pk) {
          if (typeof pk !== "string" || !L.isToolkit("part", pk)) return;
          var part = EN.weaponParts && EN.weaponParts.byKey && EN.weaponParts.byKey[pk];
          var nm = part ? part.name : pk;
          if (moved.indexOf(nm) === -1) moved.push(nm);
        });
      });
    });
    var style = { style: { marginLeft: "6px", verticalAlign: "middle" } };
    if (comp.length) { var c = EN.ui.heldChip("companion", undefined, style); c.title = "Uses " + comp.join(", ") + ". " + c.title; out.push(c); }
    if (held.length) { var h = EN.ui.heldChip("held", undefined, style); h.title = "Uses " + held.join(", ") + ". " + h.title; out.push(h); }
    if (moved.length) {
      var many = moved.length > 1, m = EN.ui.heldChip("toolkit", undefined, style);
      m.title = "Owns " + moved.join(", ") + ". " + (many ? "These aren't" : "It isn't") +
        " in the Player's Handbook gear list, so the market doesn't list " + (many ? "them" : "it") + ".";
      out.push(m);
    }
    return out;
  }
  function premadeGrid() {
    var xs = EN.examples || [];
    if (!xs.length) return null;
    return el("div.pm-wrap", null, [
      el("div.pm-sect", null, [el("span.line"), document.createTextNode("or open a pre-made Freelancer"), el("span.line")]),
      el("p.help", { style: { margin: "0 0 12px" },
        text: "Finished Freelancers, ready to play. They open live but are never saved: change whatever you like, and a reload restores the original. Press SAVE AS MY OWN to keep one." }),
      el("div.pm-grid", null, xs.map(function (x) {
        var marks = premadeMarks(x);
        // a Quick-Start pre-made (js/quickstart.js) says which book it came from
        if (x.book === "quickstart") marks.push(el("span.chip.held-chip", { title: "From the Quick-Start Rules", dataset: { held: "quickstart" },
          style: { marginLeft: "6px", verticalAlign: "middle", fontSize: "9px", color: "var(--accent)", borderColor: "var(--accent)" } }, "QUICK-START"));
        // the pre-made's own class for its mark (the Handbook pre-mades are keyed by class; the Quick-Start ones are not)
        var ck = EN.classIdentity.has(x.key) ? x.key : (x.patch && x.patch["class"]) || x.key;
        return el("button.pm-card", { title: "Open " + x.name, onclick: function () {
          // from Home (js/home.js) the pre-made opens on #PRINT, which leaves Home
          if (store.setExample(x.key)) { _intake = false; _step = 0; if (EN.app.leaveHome) EN.app.leaveHome({ tab: "print" }); else EN.app.render(); }
        } }, [
          el("span.pm-class", EN.classIdentity.has(ck) ? { dataset: { cls: ck } } : null, [EN.classIdentity.mark(ck), document.createTextNode(String(x.label || "").toUpperCase())].filter(Boolean).concat(marks)),
          el("span.pm-name", { text: x.name }),
          el("span.pm-blurb", { text: x.blurb || "" })
        ]);
      }))
    ]);
  }
  function rosterGate() {
    var hasExisting = !!store.active();   // reached via "+ Register" while records already exist
    // with nothing loaded this is Home (js/home.js, 2 Dec 2026): the same register, import, tour and pre-mades, and more
    if (!hasExisting && EN.home && EN.home.page) return EN.home.page();
    return el("div", { style: { textAlign: "center", paddingTop: "60px" } }, [
      el("h1", { style: { fontSize: "26px", marginBottom: "8px" }, text: hasExisting ? "NEW #PRINT" : "NO #PRINT ON FILE" }),
      el("p.help", { style: { marginBottom: "20px" }, text: "Register a new Freelancer to issue a verified #PRINT identity, or import an exported record (.JSON)." }),
      el("button.btn.primary", { dataset: { tour: "register-print" }, onclick: function () { _intake = false; store.createAndActivate(""); _step = 0; EN.app.render(); } }, "+ REGISTER NEW #PRINT"),
      // the guided tour (js/tour.js) offers itself here when it is switched on; nothing when it is off or removed
      EN.tour && EN.tour.gateButton ? EN.tour.gateButton() : null,
      el("div", { style: { height: "12px" } }),
      el("button.btn.ghost", { onclick: function () { importPrompt(); } }, "⤒ IMPORT RECORD (.JSON)"),
      premadeGrid(),
      hasExisting ? el("div", { style: { height: "20px" } }) : null,
      hasExisting ? el("button.btn.ghost", { style: { color: "var(--text3)", borderColor: "var(--border2)" }, onclick: function () { _intake = false; EN.app.render(); } }, "← BACK TO CURRENT #PRINT") : null
    ]);
  }
  /* ===== MANAGE #PRINT RECORDS ==========================================
     Everything that acts ACROSS characters lives here: pick, rename, export, delete, import,
     and the batch forms of export and delete. Every other surface in the app edits exactly one
     character, which is why none of this fitted on a page and why it is an overlay.

     Examples are listed but deliberately cannot be renamed, deleted or batch-selected: they are
     not in the roster, so there is nothing to act on. They are offered adoption instead. That is
     the same distinction that made REVOKE silently do nothing before this panel existed. */
  var _mgrOpen = false, _mgrSel = {}, _mgrNote = "";
  // a note, when there is one, reads at the top of the panel (the join card's "You're in...")
  function openManager(note) { _mgrOpen = true; _mgrSel = {}; _mgrNote = typeof note === "string" ? note : ""; EN.ui.disarm(); EN.app.render(); }
  function closeManager() { _mgrOpen = false; _mgrSel = {}; _mgrNote = ""; EN.ui.disarm(); EN.app.render(); }
  function managerOpen() { return _mgrOpen; }

  function mgrSelectedIds() {
    var roster = store.roster();
    return Object.keys(_mgrSel).filter(function (id) { return _mgrSel[id] && roster[id]; });
  }
  /* Batch export writes ONE file holding an array, not N downloads: browsers throttle or
     silently drop rapid repeat downloads, and a single bundle re-imports in one action.
     importPrompt accepts either shape. */
  function exportMany(ids) {
    var roster = store.roster();
    var payload = ids.map(function (id) { return exportPayload(roster[id]); });
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "elysium_records_" + payload.length + ".json";
    a.click();
    if (EN.w98 && EN.w98.moment) EN.w98.moment("file", { dir: "out" });
    toast(payload.length + " records exported.");
  }
  /* Rename writes firstName and lastName, never ch.name. migrate() recomposes the display name
     from those on every load, so a name written directly reverts on the next reload. Splitting
     on the first space is the same rule newCharacter() already uses to turn a typed name into
     fields, so this panel and the intake form agree. */
  function mgrRename(id, raw) {
    var parts = String(raw || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return;
    var first = parts[0], last = parts.slice(1).join(" ");
    var wasEx = !!(store.activeIsExample && store.activeIsExample());
    var was = store.active() && store.active().meta.id;
    store.setActive(id);
    store.update(function (c) {
      c.firstName = first; c.lastName = last;
      c.name = store.composeFullName(first, (c.identity && c.identity.handle) || "", last);
    }, { immediate: true });
    if (!wasEx && was && was !== id && store.roster()[was]) store.setActive(was);
  }

  function managerPanel() {
    var roster = store.roster();
    var ids = Object.keys(roster);
    var isEx = !!(store.activeIsExample && store.activeIsExample());
    var liveId = store.active() && store.active().meta.id;
    var sel = mgrSelectedIds();

    var camps = EN.campaigns && EN.campaigns.enabled() ? EN.campaigns : null;
    function metaOf(r, id) {
      var lvl = typeof r.level === "number" ? r.level : 1;
      var camp = camps ? camps.recordCampaignName(id) : "";
      return "L" + lvl + " · " + (r.class ? String(r.class).toUpperCase() : "NO CLASS") + (camp ? " · " + camp : "");
    }
    /* A character sits in one campaign at a time, so its Vitality, gear and Glimmer never have to
       agree with two tables, and picking another moves it as it is. The pick writes the row's
       campaign_id straight away (js/campaigns.js), never through the record. */
    function campaignPick(id) {
      if (!camps) return null;
      var cur = camps.recordCampaign(id) || "", lockedRec = !!(store.isLocked && store.isLocked(id));
      return el("select.mgr-camp", { "data-campaign-row": id, disabled: lockedRec, "aria-label": "Campaign",
        title: lockedRec ? EN.app.lockReason() : "Which campaign this Freelancer plays in",
        onchange: function (e) { camps.setRecord(id, e.target.value || null); } },
        [el("option", { value: "", selected: !cur, text: "No campaign" })].concat(camps.list().map(function (c) {
          return el("option", { value: c.id, selected: c.id === cur, text: c.name });
        })));
    }

    var rows = [];
    rows.push(el("div.mgr-sect", null, [document.createTextNode("Your records (" + ids.length + ")"), el("span.line")]));
    if (!ids.length) rows.push(el("p.help", { style: { margin: "2px 0 6px" }, text: "No records yet. Register one, or import a .json file." }));
    ids.forEach(function (id) {
      var r = roster[id];
      var live = !isEx && id === liveId;
      var lockWhy = camps && store.isLocked && store.isLocked(id);
      rows.push(el("div.mgr-row" + (live ? ".live" : "") + (lockWhy ? ".mgr-wrap" : ""), null, [
        el("input", { type: "checkbox", checked: !!_mgrSel[id], title: "Select for batch actions",
          onchange: function (e) { _mgrSel[id] = e.target.checked; EN.app.render(); } }),
        el("input.mgr-name", { value: typeof r.name === "string" ? r.name : "",
          title: "Rename. The first word becomes the first name, the rest the last name.",
          onchange: function (e) { mgrRename(id, e.target.value); EN.app.render(); } }),
        el("span.mgr-meta", EN.classIdentity.has(r.class) ? { dataset: { cls: r.class } } : null, [EN.classIdentity.mark(r.class), document.createTextNode(metaOf(r, id))].filter(Boolean)),
        campaignPick(id),
        live ? el("span.chip", { style: { fontSize: "9px", color: "var(--accent)", borderColor: "var(--accent)" } }, "LIVE")
             : el("button.btn.sm", { title: "Make this the live record", onclick: function () { store.setActive(id); _step = 0; closeManager(); } }, "OPEN"),
        el("button.btn.sm", { title: "Export this record as .json", onclick: function () { exportChar(roster[id]); } }, "⤓"),
        // jacked in, a character kept on this device only can still go up to the account (js/cloud.js)
        (EN.cloud && EN.cloud.localOnly && EN.cloud.localOnly(id))
          ? el("button.btn.sm", { "data-cloud-upload-row": id, style: { color: "var(--accent)", borderColor: "var(--accent)" },
              title: "Kept on this device only. Upload it to your account",
              onclick: function () { EN.cloud.upload([id]); } }, "⤒ UPLOAD")
          : null,
        EN.ui.armButton("del:" + id, {
          label: "✕", armedLabel: cloudLinked(id) ? "SURE? CLOUD TOO" : "SURE?",
          title: "Delete this record permanently" + (cloudLinked(id) ? ", here and in your cloud account" : ""),
          onConfirm: function () { store.remove(id); delete _mgrSel[id]; toast("Record deleted."); EN.app.render(); }
        }),
        lockWhy ? el("p.help.mgr-why", { text: EN.app.lockReason() }) : null
      ]));
    });

    /* YOUR CAMPAIGNS. Not jacked in there is nothing to pick from, so one line says what to do. */
    if (!camps) rows.push(el("p.help.mgr-camp-off", { style: { margin: "10px 0 2px" }, text: "Jack in to join campaigns." }));
    else {
      var joined = camps.list();
      rows.push(el("div.mgr-sect", null, [document.createTextNode("Your campaigns (" + joined.length + ")"), el("span.line")]));
      if (!joined.length) rows.push(el("p.help", { style: { margin: "2px 0 6px" }, text: "No campaigns yet. Follow an Admin's invite link, or start your own." }));
      joined.forEach(function (c) {
        rows.push(el("div.mgr-row", { "data-my-campaign": c.id }, [
          el("span", { style: { width: "13px", flex: "0 0 auto" } }),
          el("span.mgr-fixed", { text: c.name }),
          el("span.mgr-meta", { text: c.role === "admin" ? "ADMIN" : c.role === "coadmin" ? "CO-ADMIN" : "PLAYER" }),
          c.role === "admin"
            ? el("span.mgr-meta.mgr-nolv", { text: "Transfer leadership first" })
            : EN.ui.armButton("leave:" + c.id, { label: "LEAVE", armedLabel: "SURE? LEAVE",
                title: "Leave " + c.name + ". Your characters stay in your account, with no campaign.",
                onConfirm: function () {
                  camps.leave(c.id).then(function () { toast("You left " + c.name + "."); EN.app.render(); },
                    function (e) { console.warn("Could not leave", e); toast(camps.errText(e)); });
                } })
        ]));
      });
      rows.push(camps.newForm());
    }

    if ((EN.examples || []).length) {
      rows.push(el("div.mgr-sect", null, [document.createTextNode("Examples (not saved)"), el("span.line")]));
      EN.examples.forEach(function (x) {
        var liveEx = isEx && store.active().meta.example === x.key;
        rows.push(el("div.mgr-row" + (liveEx ? ".live" : ""), null, [
          el("span", { style: { width: "13px", flex: "0 0 auto" } }),
          el("span.mgr-fixed", { text: x.name }),
          el("span.mgr-meta", { text: "L" + ((x.patch && typeof x.patch.level === "number") ? x.patch.level : 1) + " · " + String(x.label || "").toUpperCase() }),
          liveEx ? el("span.chip", { style: { fontSize: "9px", color: "var(--gold)", borderColor: "var(--gold)" } }, "LIVE")
                 : el("button.btn.sm", { title: "Open this example", onclick: function () { store.setExample(x.key); _step = 0; closeManager(); } }, "OPEN"),
          el("button.btn.sm", { style: { color: "var(--accent)", borderColor: "var(--accent)" },
            title: "Hire this example: copy it into your roster as an editable record",
            onclick: function () {
              store.setExample(x.key);
              var made = store.adoptExample();
              if (made) { toast(made.name + " saved to your roster."); EN.app.render(); }
            } }, "⇒ HIRE")
        ]));
      });
    }

    var card = el("div.mgr-card", null, [
      el("div.mgr-head", null, [
        el("h3", { text: "Manage #PRINT records" }),
        el("span.mgr-count", { text: ids.length + " stored" + ((EN.examples || []).length ? " · " + EN.examples.length + " examples" : "") }),
        el("span", { style: { flex: "1 1 auto" } }),
        el("button.btn.sm", { onclick: closeManager }, "✕ CLOSE")
      ]),
      el("div.mgr-tools", null, [
        el("button.btn.sm", { title: "Import one record, or a bundle of them", onclick: function () { importPrompt(); } }, "⤒ IMPORT"),
        el("button.btn.sm", { disabled: !sel.length, title: "Export the selected records as one .json bundle",
          onclick: function () { exportMany(mgrSelectedIds()); } }, "⤓ EXPORT SELECTED" + (sel.length ? " (" + sel.length + ")" : "")),
        sel.length ? EN.ui.armButton("delbatch", {
          label: "✕ DELETE SELECTED (" + sel.length + ")",
          armedLabel: "SURE? DELETE " + sel.length + (sel.some(cloudLinked) ? " (CLOUD TOO)" : ""),
          title: "Delete every selected record" + (sel.some(cloudLinked) ? ", here and in your cloud account" : ""),
          onConfirm: function () {
            var picked = mgrSelectedIds();
            picked.forEach(function (id) { store.remove(id); delete _mgrSel[id]; });
            toast(picked.length + " records deleted."); EN.app.render();
          }
        }) : el("button.btn.sm.danger", { disabled: true, title: "Select records first" }, "✕ DELETE SELECTED"),
        el("span", { style: { flex: "1 1 auto" } }),
        ids.length ? el("button.btn.sm", { title: "Select or clear every stored record",
          onclick: function () { var all = sel.length === ids.length; ids.forEach(function (id) { _mgrSel[id] = !all; }); EN.app.render(); } },
          sel.length === ids.length ? "CLEAR ALL" : "SELECT ALL") : null
      ]),
      _mgrNote ? el("p.mgr-note", { role: "status", text: _mgrNote }) : null,
      el("div.mgr-list", null, rows)
    ]);
    var ov = el("div", { id: "mgr", onclick: function (e) { if (e.target === ov) closeManager(); } }, [card]);
    return ov;
  }

  function importPrompt() {
    var inp = el("input", { type: "file", accept: ".json", style: { display: "none" }, onchange: function (e) {
      var f = e.target.files[0]; if (!f) return; var r = new FileReader();
      r.onload = function () {
        try {
          var parsed = JSON.parse(r.result);
          // a bundle from EXPORT SELECTED is an array; a single record is an object
          var list = Array.isArray(parsed) ? parsed : [parsed];
          if (!list.length) { toast("That file holds no records."); return; }
          list.forEach(function (o) { store.importCharacter(o); });
          // from Home, the record just imported is where the player is going
          _intake = false; _step = 0;
          if (EN.app.onHome && EN.app.onHome()) EN.app.leaveHome({ portal: "freelancer" }); else EN.app.render();
          if (EN.w98 && EN.w98.moment) EN.w98.moment("file", { dir: "in" });
          toast(list.length === 1 ? "Imported." : "Imported " + list.length + " records.");
        } catch (err) { toast("Invalid file."); }
      };
      r.readAsText(f);
    } });
    document.body.appendChild(inp); inp.click(); setTimeout(function () { inp.remove(); }, 1000);
  }

  // Jump the wizard to the Advance step (used by the "#PRINT" tab).
  function openAdvance() { for (var i = 0; i < STEPS.length; i++) { if (STEPS[i].key === "advance") { _step = i; return; } } }
  // the guided tour (js/tour.js) moves the wizard by step key and asks which step is showing
  function goStep(key) { for (var i = 0; i < STEPS.length; i++) { if (STEPS[i].key === key) { if (_step !== i) { _step = i; EN.app.render(); } return true; } } return false; }
  function stepKey() { return (STEPS[_step] || {}).key || null; }

  return { render: render, openAdvance: openAdvance, goStep: goStep, stepKey: stepKey, switcherSelect: switcherSelect,
           // the settings tray's CHARACTERS section (31 Oct 2026) and app.js's off-#PRINT manager mount
           openManager: openManager, managerOpen: managerOpen, managerPanel: managerPanel,
           newRecord: newRecord, importPrompt: importPrompt, exportChar: exportChar,
           // Home (js/home.js) shows the same pre-made cards the gate always did
           premadeGrid: premadeGrid,
           // A2/A3: the #GRID tab's catch-up prompt draws this same picker
           startingCipherPicker: startingCipherPicker, startingCiphers: startingCiphers, startingCiphersOwed: startingCiphersOwed, languagePicker: languagePicker,
           // A1, 29 October: the class rig and picks, one source for every surface that lists them
           repertoireCiphers: repertoireCiphers, classGear: classGear, classGearRigLine: classGearRigLine, exportPayload: exportPayload };
})();
