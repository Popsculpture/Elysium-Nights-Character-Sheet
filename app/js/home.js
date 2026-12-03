/* ===========================================================================
   ELYSIUM NIGHTS · HOME (2 Dec 2026, the author's call)
   The page the app opens on when it has nowhere better to be: the old empty-roster gate ("NO #PRINT ON
   FILE"), grown into a front page. It shows
     - for a new player, with no Freelancer on file (builder.js rosterGate draws it as #PRINT's empty page);
     - on a new tab or window (app.js, at boot: a reload in the same tab keeps its place);
     - whenever the app has lost where it was (no Freelancer loaded);
     - from the #GRIDOS logo, the settings tray's // WORKSPACE, and '98's Start menu.
   What is on it: CONTINUE (the last Freelancer, or the Admin desktop when that is where this tab was),
   three cards (REGISTER NEW #PRINT, GAME MASTER, CAMPAIGNS), import and the tour, YOUR FREELANCERS, and the
   pre-mades (builder.js premadeGrid, the same cards the gate always had).

   '98: the same choices as a welcome screen in the style of a later Smartdeck's log-in (xpShow below),
   over the desktop rather than in a window: "To begin, click your Freelancer."

   Leaving goes through EN.app.leaveHome, so the tab's place is remembered and a reload stays put.
   No em or en dashes anywhere in this file (house style).
   =========================================================================== */
window.EN = window.EN || {};

EN.home = (function () {
  var el = EN.ui.el;
  var _camps = false;     // the CAMPAIGNS card is open
  var _xpPane = "main";   // '98: which list the welcome screen shows (main, campaigns, premades)

  function store() { return EN.store; }
  function C() { return EN.campaigns && EN.campaigns.enabled && EN.campaigns.enabled() ? EN.campaigns : null; }
  function B() { return EN.builder; }
  function leave(o) { EN.app.leaveHome(o || {}); }

  /* ---- what the page lists ---- */
  function recordName(r) { return r && typeof r.name === "string" && r.name.trim() ? r.name : "Unnamed Freelancer"; }
  function className(k) {
    if (!k) return "";
    // without the article some class names carry ("The Codebreaker"), so the list reads alike
    try { var c = EN.engine && EN.engine.getClass ? EN.engine.getClass(k) : null; if (c && c.name) return String(c.name).replace(/^the\s+/i, ""); } catch (e) {}
    return String(k).charAt(0).toUpperCase() + String(k).slice(1);
  }
  function recordMeta(r, id) {
    var bits = [];
    bits.push("L" + (typeof r.level === "number" ? r.level : 1));
    bits.push(r["class"] ? className(r["class"]).toUpperCase() : "NO CLASS YET");
    var camp = C() && id ? C().recordCampaignName(id) : "";
    if (camp) bits.push(camp);
    return bits.join("  ·  ");
  }
  // the roster, the one this tab was on first, then the most recently saved
  function records() {
    var roster = store().roster() || {}, cur = store().active();
    var curId = cur && cur.meta && !store().activeIsExample() ? cur.meta.id : null;
    return Object.keys(roster).map(function (id) { return { id: id, r: roster[id], cur: id === curId }; }).sort(function (a, b) {
      if (a.cur !== b.cur) return a.cur ? -1 : 1;
      return (Number(b.r.meta && b.r.meta.updatedAt) || 0) - (Number(a.r.meta && a.r.meta.updatedAt) || 0);
    });
  }
  // what CONTINUE goes back to, or null when there is nothing to go back to
  function continueTarget() {
    var S = store();
    if (EN.app.portal() === "admin") {
      var c = C(), pick = c ? c.pick() : "", camp = c && pick ? c.find(pick) : null;
      return { kind: "admin", kick: "CONTINUE ON THE ADMIN DESKTOP", name: camp ? camp.name : "This device's own desktop",
               meta: camp ? (camp.role === "admin" ? "ADMIN" : "CO-ADMIN") : "ADMIN DESKTOP" };
    }
    var ch = S.active();
    if (!ch || (S.activeIsViewing && S.activeIsViewing())) return null;
    var ex = S.activeIsExample();
    var tab = EN.app.homeReturnTab ? EN.app.homeReturnTab() : "";
    var where = tab && EN.app.tabLabel ? EN.app.tabLabel(tab) : "";
    return { kind: "freelancer", kick: ex ? "CONTINUE WITH THE PRE-MADE" : "CONTINUE", name: recordName(ch),
             meta: recordMeta(ch, ex ? null : ch.meta.id) + (where ? "  ·  " + where.toUpperCase() : ""), cls: ch["class"] };
  }

  /* ---- actions, shared by both looks ---- */
  function doContinue(t) { leave({ portal: t.kind === "admin" ? "admin" : "freelancer" }); }
  function doOpen(id) {
    store().setActive(id);
    leave({ portal: "freelancer" });
  }
  function doRegister() {
    if (B() && B().newRecord) B().newRecord();   // newRecord goes to #PRINT, which leaves Home
    else leave({ tab: "print" });
  }
  function doGm() { EN.app.enterAdmin(); }
  function doImport() { if (B() && B().importPrompt) B().importPrompt(); }
  function doRunCampaign(id) { EN.campaigns.setPick(id); leave({ portal: "admin" }); }
  function doPremade(key) { if (store().setExample(key)) leave({ tab: "print" }); }

  /* ---- icons (line drawings in the desktop's accent) ---- */
  var ICON = {
    print: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="6" y="5" width="24" height="30" rx="3" fill="none" stroke="currentColor" stroke-width="2"/>' +
      '<circle cx="18" cy="15" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 27c1.5-4 4-6 7-6s5.5 2 7 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M31 25v10M26 30h10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    gm: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4l14 8v16l-14 8-14-8V12z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M20 11l7.5 13h-15z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M20 4v7M6 12l6.5 12M34 12l-6.5 12M12.5 24L20 36l7.5-12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" opacity=".7"/></svg>',
    camps: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="13" r="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 33c0-6 4-10 9-10s9 4 9 10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="8.5" cy="17" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M2 31c0-4.5 2.6-7.5 6.5-7.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
      '<circle cx="31.5" cy="17" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M38 31c0-4.5-2.6-7.5-6.5-7.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };
  function icon(k) { return el("span.home-ic", { html: ICON[k] }); }

  /* ---- the page (Classic and #GRIDroid; '98 shows it in #PRINT's window when the roster is empty) ---- */
  function bigCard(key, ic, title, sub, onClick, extra) {
    return el("button.home-card", { type: "button", dataset: extra || { home: key }, onclick: onClick, "aria-expanded": key === "campaigns" ? String(_camps) : null },
      [icon(ic), el("b", { text: title }), el("small", { text: sub })]);
  }
  function campaignsBox() {
    var c = C(), kids = [el("div.land-h", { text: "CAMPAIGNS" })];
    if (!c) {
      var cloud = EN.cloud && EN.cloud.signInButtons && EN.cloud.client && EN.cloud.client();
      kids.push(el("p.help", { style: { margin: "0 0 10px" }, text: "Campaigns live on your Discord account: the tables you play at and the ones you run. Jack in to see them." }));
      kids.push(cloud ? el("div.land-jack", null, EN.cloud.signInButtons())
        : el("p.help", { style: { margin: 0 }, text: "Sign-in needs the hosted app, elysiumnightsrpg.com/app." }));
    } else {
      var list = c.list();
      if (!list.length) kids.push(el("p.help", { style: { margin: "0 0 8px" }, text: "You aren't in a campaign yet." }));
      list.forEach(function (cp) {
        var runs = cp.role === "admin" || cp.role === "coadmin";
        var mine = runs ? [] : records().filter(function (x) { return c.recordCampaign(x.id) === cp.id; });
        var acts = runs
          ? [el("button.btn.sm.primary", { type: "button", dataset: { homeCamp: "run" }, onclick: function () { doRunCampaign(cp.id); } }, "OPEN ADMIN DESKTOP ›")]
          : mine.length ? mine.map(function (x) {
              return el("button.btn.sm", { type: "button", dataset: { homeCamp: "open" }, title: "Open " + recordName(x.r), onclick: function () { doOpen(x.id); } }, recordName(x.r) + " ›");
            })
          : [el("span.help", { style: { margin: 0 }, text: "No Freelancer in it yet." }),
             el("button.btn.sm", { type: "button", dataset: { homeCamp: "manage" }, title: "Pick which campaign each Freelancer plays in",
               onclick: function () { if (B() && B().openManager) B().openManager(); } }, "MANAGE CHARACTERS")];
        kids.push(el("div.home-camp", { dataset: { homeCampId: cp.id } }, [
          el("span.land-name", null, [el("b", { text: cp.name }), el("small", { text: cp.role === "admin" ? "YOU RUN IT" : cp.role === "coadmin" ? "CO-ADMIN" : "CREW" })]),
          el("span.home-camp-acts", null, acts)]));
      });
    }
    kids.push(el("p.help", { style: { margin: "10px 0 0" }, text: "To join a table, open the invite link your Admin sends you." }));
    return el("div.land-box.home-camps", { dataset: { home: "camps-box" } }, kids);
  }
  function page() {
    var S = store(), recs = records(), empty = !recs.length;
    var kids = [];
    kids.push(el("div.home-kick", { text: "#GRIDOS  //  HOME" }));
    kids.push(el("h1.home-h", { text: empty ? "NO #PRINT ON FILE" : "WHERE TO?" }));
    kids.push(el("p.help.home-sub", { text: empty
      ? "Register a new Freelancer to issue a verified #PRINT identity, open a pre-made, or import an exported record (.JSON)."
      : "Pick up where you left off, or start something else." }));

    var t = continueTarget();
    if (t) {
      var mk = t.cls && EN.classIdentity && EN.classIdentity.has(t.cls) ? EN.classIdentity.mark(t.cls) : null;
      kids.push(el("button.home-cont", { type: "button", dataset: { home: "continue", kind: t.kind }, title: "Pick up where you left off", onclick: function () { doContinue(t); } }, [
        el("span.home-cont-txt", null, [el("small", { text: t.kick }), el("b", null, [mk, document.createTextNode(t.name)].filter(Boolean)), el("span", { text: t.meta })]),
        el("span.home-cont-go", { "aria-hidden": "true", text: "▸" })]));
    }

    var cards = [bigCard("register", "print", "REGISTER NEW #PRINT", "Build a Freelancer step by step", doRegister, { home: "register", tour: "register-print" })];
    if (EN.app.hasAdmin()) cards.push(bigCard("gm", "gm", "GAME MASTER", "Run the game for your players", doGm));
    cards.push(bigCard("campaigns", "camps", "CAMPAIGNS", "Join your GM's table or see yours", function () { _camps = !_camps; EN.app.render(); }));
    kids.push(el("div.home-cards" + (cards.length === 2 ? ".two" : ""), null, cards));
    if (_camps) kids.push(campaignsBox());

    kids.push(el("div.home-tools", null, [
      el("button.btn.ghost", { type: "button", dataset: { home: "import" }, onclick: doImport }, "⤒ IMPORT RECORD (.JSON)"),
      // the guided tour (js/tour.js) offers itself here when it is switched on; nothing when it is off or removed
      EN.tour && EN.tour.gateButton ? EN.tour.gateButton() : null
    ]));

    if (!empty) {
      kids.push(el("div.land-h", { text: "YOUR FREELANCERS" }));
      kids.push(el("div.home-list", { dataset: { home: "list" } }, recs.map(function (x) {
        var mk = x.r["class"] && EN.classIdentity && EN.classIdentity.has(x.r["class"]) ? EN.classIdentity.mark(x.r["class"]) : null;
        return el("button.home-row" + (x.cur ? ".cur" : ""), { type: "button", dataset: { homeRow: x.id }, title: "Open " + recordName(x.r), onclick: function () { doOpen(x.id); } }, [
          el("b", null, [mk, document.createTextNode(recordName(x.r))].filter(Boolean)),
          el("span.home-row-meta", { text: recordMeta(x.r, x.id) }),
          el("span.home-row-go", { text: x.cur ? "CURRENT ▸" : "OPEN ▸" })]);
      })));
    }
    var pm = B() && B().premadeGrid ? B().premadeGrid() : null;
    if (pm) kids.push(pm);
    return el("div.home", { dataset: { home: "page" } }, kids);
  }
  function draw(mount) { mount.appendChild(page()); }

  /* ====================================================================================
     '98: THE WELCOME SCREEN. A blue log-in screen over the whole desktop, in the style of the Smartdeck that came after
     '98: the brand and "To begin, click your Freelancer" on the left, a list of tiles on the right, Turn off at the
     foot. Every tile does what its card on the page above does. Escape, or Back to the desktop, leaves it.
     ==================================================================================== */
  var _xp = null, _xpKey = null;
  function xpPic(kind, cls) {
    var p = el("span.hx-pic" + (kind ? ".hx-" + kind : ""));
    if (cls && EN.classIdentity && EN.classIdentity.has(cls)) {
      var col = EN.classIdentity.colors[cls];
      p.style.background = "linear-gradient(135deg, " + col.second + ", #10122a 120%)";
      var i = document.createElement("img"); i.src = col.icon; i.alt = ""; i.draggable = false;
      p.appendChild(i);
    } else if (kind === "gm" || kind === "camps" || kind === "print") {
      p.innerHTML = ICON[kind];
    } else if (kind === "pm") {
      p.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M5 11h11l3 3h16v19H5z" fill="#ffd968" stroke="#8a6a10" stroke-width="1.6"/><path d="M5 16h30" stroke="#8a6a10" stroke-width="1.2"/></svg>';
    } else if (kind === "imp") {
      p.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="9" y="6" width="22" height="28" fill="#fff" stroke="#46608c" stroke-width="1.6"/><path d="M20 28V13M14 19l6-6 6 6" fill="none" stroke="#2a7a2a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    } else if (kind === "back") {
      p.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M24 10L14 20l10 10" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    return p;
  }
  function xpTile(o) {
    return el("button.hx-tile" + (o.cur ? ".cur" : ""), { type: "button", dataset: { hx: o.key || "" }, title: o.title || o.name, onclick: o.go }, [
      xpPic(o.kind, o.cls),
      el("span.hx-who", null, [el("b", { text: o.name }), o.sub ? el("small", { text: o.sub }) : null])]);
  }
  function xpTiles() {
    var out = [];
    if (_xpPane === "campaigns") {
      out.push(xpTile({ key: "back", kind: "back", name: "Back", go: function () { _xpPane = "main"; xpPaint(); } }));
      var c = C();
      if (!c) out.push(el("p.hx-note", { text: "Campaigns live on your Discord account. Jack in from the Control Panel to see them." }));
      else {
        var list = c.list();
        if (!list.length) out.push(el("p.hx-note", { text: "You aren't in a campaign yet. To join a table, open the invite link your Admin sends you." }));
        list.forEach(function (cp) {
          var runs = cp.role === "admin" || cp.role === "coadmin";
          if (runs) { out.push(xpTile({ key: "camp-run", kind: "gm", name: cp.name, sub: cp.role === "admin" ? "You run it" : "Co-Admin", go: function () { doRunCampaign(cp.id); } })); return; }
          var mine = records().filter(function (x) { return c.recordCampaign(x.id) === cp.id; });
          if (!mine.length) out.push(xpTile({ key: "camp-none", kind: "camps", name: cp.name, sub: "Crew. No Freelancer in it yet", go: function () { if (B() && B().openManager) { xpHideNow(); leave({ portal: "freelancer" }); B().openManager(); } } }));
          mine.forEach(function (x) { out.push(xpTile({ key: "camp-open", cls: x.r["class"], kind: "camps", name: recordName(x.r), sub: cp.name, go: function () { doOpen(x.id); } })); });
        });
      }
      return out;
    }
    if (_xpPane === "premades") {
      out.push(xpTile({ key: "back", kind: "back", name: "Back", go: function () { _xpPane = "main"; xpPaint(); } }));
      (EN.examples || []).forEach(function (x) {
        var ck = EN.classIdentity && EN.classIdentity.has(x.key) ? x.key : (x.patch && x.patch["class"]) || x.key;
        out.push(xpTile({ key: "pm", cls: ck, kind: "pm", name: x.name, sub: (x.label || "") + (x.book === "quickstart" ? " (Quick-Start)" : ""), go: function () { doPremade(x.key); } }));
      });
      return out;
    }
    var t = continueTarget();
    if (t && t.kind === "admin") out.push(xpTile({ key: "continue", kind: "gm", name: t.name, sub: "Admin desktop. Last open", cur: true, go: function () { doContinue(t); } }));
    records().forEach(function (x) {
      out.push(xpTile({ key: "rec", cls: x.r["class"], kind: "print", name: recordName(x.r), sub: recordMeta(x.r, x.id).replace(/  ·  /g, ", ") + (x.cur && EN.app.portal() !== "admin" ? ". Last open" : ""), cur: x.cur && EN.app.portal() !== "admin", go: function () { doOpen(x.id); } }));
    });
    out.push(el("div.hx-rule"));
    out.push(xpTile({ key: "register", kind: "print", name: "Register new #PRINT", sub: "Build a Freelancer step by step", go: doRegister }));
    if (EN.app.hasAdmin()) out.push(xpTile({ key: "gm", kind: "gm", name: "Game Master", sub: "Run the game for your players", go: doGm }));
    out.push(xpTile({ key: "campaigns", kind: "camps", name: "Campaigns", sub: "Join your GM's table or see yours", go: function () { _xpPane = "campaigns"; xpPaint(); } }));
    if ((EN.examples || []).length) out.push(xpTile({ key: "premades", kind: "pm", name: "Pre-made Freelancers", sub: "Ready to play, never saved", go: function () { _xpPane = "premades"; xpPaint(); } }));
    out.push(xpTile({ key: "import", kind: "imp", name: "Import a record", sub: ".JSON", go: doImport }));
    return out;
  }
  function xpPaint() {
    if (!_xp) return;
    var list = _xp.querySelector(".hx-list");
    EN.ui.clear(list);
    xpTiles().forEach(function (n) { list.appendChild(n); });
    list.scrollTop = 0;
  }
  function xpBadge() {
    var b = document.querySelector(".os-logo .os-badge svg");
    var s = el("span.hx-badge");
    if (b) s.appendChild(b.cloneNode(true));
    return s;
  }
  function xpShow() {
    if (_xp && _xp.parentNode) { xpPaint(); return; }
    _xpPane = "main";
    _xp = el("div#home-xp", { role: "dialog", "aria-modal": "true", "aria-label": "Welcome to #GRIDOS" }, [
      el("div.hx-top"),
      el("div.hx-mid", null, [
        el("div.hx-left", null, [
          el("div.hx-brand", null, [xpBadge(), el("span", null, [document.createTextNode("#GRID"), el("b", { text: "OS" })])]),
          el("div.hx-ed", { text: "Smartdeck Edition" }),
          el("p.hx-begin", { text: "To begin, click your Freelancer" })]),
        el("div.hx-div"),
        el("div.hx-right", null, [el("div.hx-list", { role: "list" })])]),
      el("div.hx-bot", null, [
        el("button.hx-off", { type: "button", dataset: { hx: "off" }, title: "Turn off #GRIDOS", onclick: function () {
          if (EN.w98 && EN.w98.shutDownDialog) EN.w98.shutDownDialog();
        } }, [el("span.hx-power", { "aria-hidden": "true", text: "⏻" }), document.createTextNode("Turn off #GRIDOS")]),
        el("div.hx-hint", null, [
          el("span", { text: "After you open a Freelancer, the Start menu's Documents lists them all." }),
          el("button.hx-back", { type: "button", dataset: { hx: "desk" }, onclick: function () { leave({}); } }, "Back to the desktop ›")])])
    ]);
    document.body.appendChild(_xp);
    xpPaint();
    _xpKey = function (e) {
      if (e.key !== "Escape" || !_xp) return;
      // a dialog of the desktop's own (Shut Down) answers its own Escape
      if (document.querySelector(".w98-modal")) return;
      e.preventDefault(); leave({});
    };
    document.addEventListener("keydown", _xpKey);
    setTimeout(function () { var f = _xp && _xp.querySelector(".hx-tile"); if (f) try { f.focus({ preventScroll: true }); } catch (e) {} }, 60);
  }
  function xpHideNow() {
    if (_xpKey) { document.removeEventListener("keydown", _xpKey); _xpKey = null; }
    if (_xp && _xp.parentNode) _xp.parentNode.removeChild(_xp);
    _xp = null;
  }

  return { draw: draw, page: page, xpShow: xpShow, xpHide: xpHideNow, xpOpen: function () { return !!(_xp && _xp.parentNode); },
           resetCampaigns: function () { _camps = false; } };
})();
