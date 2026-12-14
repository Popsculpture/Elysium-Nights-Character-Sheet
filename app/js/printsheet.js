/* ===========================================================================
   ELYSIUM NIGHTS - Printable Hardcopy ("Freelancer Field Dossier")
   A full character record: five sections, each its own print page, rendered as
   an on-screen preview overlay that prints clean via @media print. Auto-filled
   from EN.engine.derive(ch). EN vocabulary only; no D&D terms; no em/en dashes.
     01 Front Sheet      - combat: stats, attributes, survival, skills, saves, senses, attacks, defend, conditions, proficiencies
     02 Talents & Lineage- abilities at a glance + talents + lineage + universal upgrades
     03 Gear & Holdings  - currency, inventory, equipped state
     04 Profile          - where you came from, appearance, contacts, inner profile, Cred / Heat
     05 Systems          - Flow, Cyberware, #GRID (only the panels a build uses)
   =========================================================================== */
window.EN = window.EN || {};

EN.printSheet = (function () {
  var el = EN.ui.el, store = EN.store, eng = EN.engine;
  function sgn(n) { return eng.fmtMod(n); }
  function txt(v) { return (v == null || v === "") ? "" : String(v); }

  /* A wallet figure, grouped and pinned to en-US so a printed sheet matches the book's own
     examples whatever locale the machine runs: a German default would render 1.234,56 and
     disagree with every price in the manuscript. Fractions print at exactly two places or
     not at all, the book subdividing Glimmer twice by a hundred (100 Flickers to a Gleam,
     100 Gleams to a Glow), so two places is the currency's own precision while a whole
     balance stays "GLM 1,234" rather than padding it with a meaningless ".00".

     Deliberately a second copy of pdfexport.js's money(), following this codebase's
     convention that each view module carries its own small helpers rather than sharing a
     utils file (combat.js and printsheet.js already each keep their own weaponHit and
     findWeapon). The two are the same document in two media, so a change to one belongs in
     the other. */
  function money(v) {
    var n = Number(v);
    if (!isFinite(n)) n = 0;
    return n % 1
      ? n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  }

  /* ---- small builders ---- */
  function sect(title, right) {
    return el("div.ps-sect", null, [el("span", { text: title }), right ? el("span.ps-sect-r", { text: right }) : null]);
  }
  function field(label, value, opts) {
    opts = opts || {};
    return el("div.ps-field" + (opts.cls || ""), { style: opts.style || null },
      [el("div.ps-fl", { text: label }), el("div.ps-fv", { text: txt(value) })]);
  }
  function stat(label, value, sub) {
    return el("div.ps-stat", null, [
      el("div.ps-fl", { text: label }),
      el("div.ps-statv", { text: txt(value) }),
      sub ? el("div.ps-statn", { text: sub }) : null
    ]);
  }
  function chip(t, cls) { return el("span.ps-chip" + (cls || ""), { text: t }); }
  function pips(filled, total, shape) {
    var r = el("div.ps-pips");
    for (var i = 0; i < total; i++) r.appendChild(el("span.ps-pip" + (shape ? "." + shape : "") + (i < filled ? ".on" : "")));
    return r;
  }
  /* The Fatigue level the sheet holds: the Fatigue condition and its level (nothing writes ch.fatigue;
     gaining Fatigue, from 0 Vitality or anywhere else, raises conditionLevels.Fatigue). */
  function fatigueLevel(ch) {
    return (ch.conditions || []).indexOf("Fatigue") !== -1 ? ((ch.conditionLevels || {}).Fatigue || 1) : 0;
  }
  function writeLine(label) {
    return el("div.ps-wl", null, [label ? el("span.ps-fl", { text: label }) : null, el("span.ps-wl-line")]);
  }
  function pblock(label, value, tall) {
    return el("div.ps-block" + (tall ? ".ps-block-tall" : ""), null, [
      el("div.ps-fl", { text: label }),
      value ? el("div.ps-block-v", { text: txt(value) }) : null
    ]);
  }
  function note(t, cls) { return el("p.ps-note" + (cls || ""), { text: t }); }
  function col(kids, cls) { return el("div.ps-col" + (cls || ""), null, kids); }
  function cols(a, b) { return el("div.ps-cols", null, [col(a), col(b)]); }

  function pageHead(title, tag, ch) {
    var serial = "ID." + ((ch.meta && ch.meta.id) ? ch.meta.id.replace(/[^a-z0-9]/gi, "").slice(-6).toUpperCase() : "000000");
    return el("div.ps-head", null, [
      el("div", null, [el("div.ps-kicker", { text: "ELYSIUM NIGHTS" }), el("div.ps-title", { text: title })]),
      el("div.ps-head-r", null, [
        el("div.ps-barcode"),
        el("div.ps-tagrow", null, [el("span.ps-tag", { text: "#PRINT" }), el("span.ps-serial", { text: serial }), el("span.ps-serial", { text: tag }),
          // the opt-in Edit freely switch (builder.js), on every page where a GM reviewing the sheet sees it
          ch && ch.editFreely === true ? el("span.ps-tag.ps-flag", { text: "EDIT FREELY" }) : null])
      ])
    ]);
  }
  function page(title, tag, ch, body) {
    var kids = [el("span.ps-frame")];
    ["tl", "tr", "bl", "br"].forEach(function (c) { kids.push(el("span.ps-corner.ps-" + c)); });
    kids.push(pageHead(title, tag, ch));
    kids.push(el("div.ps-rule"));
    body.forEach(function (b) { if (b) kids.push(b); });
    kids.push(el("div.ps-foot", { text: "// UNAUTHORIZED EDITS ARE LOGGED AND PROSECUTED · #MINT" }));
    return el("div.sheet-page", null, kids);
  }

  /* ---- ability snippets: tags (action / cost / uses) + a one-line brief ---- */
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
    if (/as an Action|use your Action|takes an Action|spend (?:an|your) Action|standard Action|as a single Action|take the Attack Action/i.test(text)) return "Action";
    /* Special is tested AFTER the generic Action branch, matching combat.js, so a text
       naming both resolves the same way in all three renderers. */
    if (/Special Action/i.test(text)) return "Special";
    return "Passive";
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
  /* Identical to combat.js parseUses ON PURPOSE, character for character, so a diff of the two
     files shows any future drift immediately. This copy had drifted three ways and every one of
     them cost a printed sheet something: it lacked the optional "combat" before the recharge, so
     Multi-Thread Processing's "Once per combat encounter" printed no tracker at all; it lacked the
     "per Long Rest equal to your Caliber" pattern entirely, so Redundant Systems printed none
     either; and it returned the raw regex match as the recharge, so eleven abilities read "scene"
     and "encounter" in the pip tooltip where the sheet says "Scene" and "Encounter". */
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
  function costTag(text) {
    var m = (text || "").match(/(\d+)\s*(Bandwidth|Flow Points?|FP|Overdrive|Moxie|Leverage|Discipline|Triage|Grit)\b/i);
    if (!m) return null;
    var r = m[2].toLowerCase();
    var abbr = r.indexOf("bandwidth") === 0 ? "BW" : (r.indexOf("flow") === 0 || r === "fp") ? "FP" : m[2].slice(0, 3).toUpperCase();
    return m[1] + " " + abbr;
  }
  /* How much of a brief this medium has room for, and the reason it is a NAMED constant.
     The print sheet's brief column measures 464.9px and fits about 82 characters a line at
     10px, so 116 is one line and two fifths. pdfexport.js caps at 160 because its column is
     532pt and fits about 122 characters at 8pt, which is one line and a third. Same intent,
     two column widths, and the numbers differ only because the columns do.

     Do NOT unify them. Measured 2026-09-07: 116 in the PDF would cut it to 0.95 of a line and
     truncate briefs it has room for; 160 here would take this column to 1.94 lines and roughly
     double a section whose own comment says it is capped to keep to one page. It lives here as
     a name rather than a literal inside autoBrief because, buried in a function duplicated
     across three renderers, a bare 116 beside a bare 160 read as drift, and a sweep of those
     duplicates flagged it as a bug it is not. */
  var BRIEF_CAP = 116;
  function autoBrief(text) {
    if (!text) return "";
    var t = text.replace(/\s+/g, " ").trim();
    var parts = t.split(/\.\s+/);
    var kw = /\b(gain|add|spend|roll|reroll|Edge|Snag|DC|damage|Resist|Immun|Advantage|reduce|deal|ignore|Speed|Defense|Vitality|Wound|Vigor|FP|Bandwidth|d4|d6|d8|d10|d12|d20|once per|\+\d)/i;
    var pick = parts.find(function (s) { return kw.test(s); }) || parts[0] || t;
    pick = pick.trim().replace(/[.]+$/, "");
    if (pick.length > BRIEF_CAP) pick = pick.slice(0, BRIEF_CAP - 2).replace(/\s+\S*$/, "") + "...";
    return pick;
  }
  function briefFor(f) { var b = EN.briefs && EN.briefs[f._base || f.name]; return b || autoBrief(f.text); }
  function talentFeatures(ch) {
    var TAL = Array.isArray(EN.talents) ? EN.talents : [];
    return (ch.talents || []).map(function (tk) {
      var t = TAL.find(function (x) { return x.key === tk || x.name === tk; });
      return t ? { name: t.name, text: t.text || t.desc || "", source: "Talent", level: 0 } : null;
    }).filter(Boolean);
  }
  // merged, deduped feature list shared by the front sheet and page 2. Tiered upgrade
  // chains - a base ability ("Cheap Shot") plus "Base (variant)" rows ("Cheap Shot (2d6)"
  // ... "(5d6)") - collapse to one entry: the base text, relabeled to the highest tier.
  function gatherFeatures(ch, d) {
    var feats = (d.features || []).concat(talentFeatures(ch));
    if (ch.class === "codebreaker") {
      var EX = (EN.classes && EN.classes.codebreaker && EN.classes.codebreaker.extra && EN.classes.codebreaker.extra.gridExploits) || [];
      feats = feats.concat(EX.map(function (x) { return { name: x.name, text: (x.action ? x.action + ". " : "") + (x.text || ""), source: "Signature Exploit", level: 0 }; }));
    }
    feats = feats.filter(function (f) { return !/^(Universal Upgrade|Subclass Feature)$/.test(f.name) && !/Subclass( Capstone)?$/.test(f.name); });
    // the Sourcerer's built Scrap Companion prints ahead of its rules text (js/companion.js)
    if (EN.companion) feats = feats.map(function (f) {
      return f.name === "Scrap Companion" ? { name: f.name, text: EN.companion.summary(ch, d) + "\n\n" + f.text, source: f.source, level: f.level, kind: f.kind, action: f.action } : f;
    });
    function base(n) { return n.replace(/\s*\([^)]*\)\s*$/, "").trim(); }
    var present = {}; feats.forEach(function (f) { present[f.name] = true; });
    var top = {}; // base name -> highest-level variant reached
    feats.forEach(function (f) {
      var b = base(f.name);
      if (b !== f.name && present[b]) { var c = top[b]; if (!c || (f.level || 0) >= (c.level || 0)) top[b] = { name: f.name, level: f.level || 0 }; }
    });
    return feats.filter(function (f) { var b = base(f.name); return !(b !== f.name && present[b]); }) // drop intermediate variant rows
      .map(function (f) { return top[f.name] ? { name: top[f.name].name, _base: f.name, text: f.text, source: f.source, level: f.level } : f; }); // show top tier, keep base brief
  }
  // currency abbreviation matching costTag()'s output (Moxie->MOX, Flow->FP, Bandwidth->BW)
  function resAbbr(name) {
    var r = (name || "").toLowerCase();
    if (r.indexOf("bandwidth") === 0) return "BW";
    if (r.indexOf("flow") === 0 || r === "fp") return "FP";
    return (name || "RES").slice(0, 3).toUpperCase();
  }
  // active abilities that spend the class resource, for the front-sheet quick reference:
  //   (1) the named options the resource is spent on - e.g. Scoundrel Gambits - parsed
  //       from the resource feature, picking up each one's action type ("(Impulse Action)");
  //   (2) named features that actively spend it ("As an Action, you spend 2 Moxie": Cripple,
  //       Pressure), but NOT passive riders (Fight Dirty) or triggers ("have spent ... Moxie").
  // Returns [name, cost, actionType] rows.
  function actLabel(s) {
    if (/Impulse/i.test(s)) return "Impulse";
    if (/Swift/i.test(s)) return "Swift";
    if (/Free/i.test(s)) return "Free";
    if (/Action/i.test(s)) return "Action";
    return "";
  }
  function resourceSpenders(ch, d, feats) {
    var res = d.resource || d.flow;
    if (!res || !res.name) return [];
    var rname = res.name, abbr = resAbbr(rname), seen = {}, rows = [];
    function add(name, cost, act) { var k = name.toLowerCase(); if (seen[k]) return; seen[k] = 1; rows.push([name, cost, act || ""]); }
    var resFeat = (d.features || []).find(function (f) { return f.name === rname; });
    var defCost = (((resFeat && resFeat.text) || res.fuels || "").match(/costs?\s+(\d+)\s/i) || [])[1] || "1";
    // (1) the Gambits this character has learned, and none until any are chosen
    // one source of truth: the engine already handles the classes that know
    // every ability, which these local copies used to get wrong
    var gl = eng.chosenResourceAbilities ? eng.chosenResourceAbilities(ch)
           : (eng.gambitList ? eng.gambitList(ch) : []);
    if (gl.length) {
      var pick = gl;
      pick.forEach(function (g) { add(g.name, (g.cost || defCost) + " " + abbr, actLabel(g.action)); });
    }
    // (2) named features that actively spend the resource. Classify by the clause that
    // actually spends it - not stray action-type mentions elsewhere in the effect text
    // (e.g. Fight Dirty's "cannot take Impulse Actions") - so passive riders drop out.
    var spend = new RegExp("spend(?:s|ing)?\\s+\\d+\\s+" + rname, "i");
    (feats || []).forEach(function (f) {
      var t = f.text || "";
      if (f.name === rname || !spend.test(t)) return;
      var clause = t.split(/\.\s+/).find(function (s) { return spend.test(s); }) || t;
      var act = actionCost(clause);
      if (act === "Passive") return;
      add(f.name, costTag(t) || (defCost + " " + abbr), act);
    });
    return rows;
  }

  /* ---- weapon / item lookup ---- */
  var GROUP_CAT = { Simple: "Simple Weapons", Martial: "Martial Weapons", Sidearm: "Sidearms", Longarm: "Longarms", Heavy: "Heavy Weapons", Launcher: "Explosive Launchers", Thrown: "Thrown Weapons", Bowfire: "Bowfire Weapons" };
  function allGear() {
    var g = EN.gearCatalog || {};
    return [].concat((g.melee && g.melee.items) || [], (g.ranged && g.ranged.items) || [], (g.signature && g.signature.items) || [],
      (g.signature && g.signature.munitions) || [], (g.ammo && g.ammo.items) || [], (g.armor && g.armor.items) || [], (g.tools && g.tools.items) || []);
  }
  function findWeapon(name) {
    var g = EN.gearCatalog || {};
    return [].concat((g.melee && g.melee.items) || [], (g.ranged && g.ranged.items) || [], (g.signature && g.signature.items) || []).find(function (w) { return w.name === name; });
  }
  // ch.equippedWeapons holds equipment-entry ids (each a specific owned
  // instance); the Attacks list is per weapon TYPE, so resolve to deduped
  // catalog names once here.
  /* ONE ROW PER EQUIPPED PIECE. It used to dedupe to catalog names, because the Attacks
     list was "per weapon TYPE"; since 2026-08-12 mods, grip and magazine are per ENTRY, so
     two equipped Longswords can print two different attack profiles and the sheet is what
     the table is played from. `label` only numbers a name that actually repeats.
     equippedWeaponNames stays for the Equipped / Worn line, which genuinely wants names. */
  function equippedWeaponRows(ch) {
    var out = [];
    (ch.equippedWeapons || []).forEach(function (key) {
      var e = (ch.equipment || []).find(function (x) { return (x.id || x.name) === key; });
      if (!e || !(e.qty > 0)) return;
      var w = findWeapon(e.name);
      if (!w) return;
      out.push({ key: (e.id || e.name), name: e.name, w: w });
    });
    var total = {};
    out.forEach(function (r) { total[r.name] = (total[r.name] || 0) + 1; });
    var seen = {};
    out.forEach(function (r) {
      if (total[r.name] > 1) { seen[r.name] = (seen[r.name] || 0) + 1; r.label = r.name + " " + seen[r.name]; }
      else r.label = r.name;
    });
    return out;
  }
  function equippedWeaponNames(ch) {
    var out = [];
    (ch.equippedWeapons || []).forEach(function (key) {
      var e = (ch.equipment || []).find(function (x) { return (x.id || x.name) === key; });
      if (e && e.qty > 0 && out.indexOf(e.name) === -1) out.push(e.name);
    });
    return out;
  }
  /* The unarmed strike as an Attacks-table row, or nothing.
     Neither export knew the strike existed, so a Freelancer whose whole offence is
     Butcher Spurs or a stepped punch printed a blank Attacks table. The row mirrors
     what the Freelancer tab draws: the resolved die (or the flat 1), the replacer's
     name when one is picked, Simple Weapons proficiency on the attack, Body or the
     better of Body and Agility on a Finesse strike, and the riders and reach that
     ride along. Same gate as the on-screen row, so paper and screen agree about when
     the strike is worth listing. */
  function unarmedAttackRow(ch, d) {
    var u = d.unarmed;
    if (!u) return [];
    /* findWeapon, NOT catItem. This gate asks "is a real weapon in your hands", and catItem
       searches the whole catalog: armor, tools, ammo and munitions all resolve through it, so
       an equipped entry naming any of those counted as being armed and suppressed this row.
       The decisive argument is not that pdfexport.js does it the other way, it is that
       equippedWeaponRows twenty lines up ALSO uses findWeapon and drops whatever it cannot
       resolve. With catItem here the two disagreed inside one file: a character with armor
       marked as an equipped weapon printed no weapon row, because the Attacks table refused
       it, and no unarmed row either, because this gate had counted it. An empty Attacks
       section, on the sheet they play from. */
    var realWeapons = equippedWeaponNames(ch).filter(function (n) {
      var it = findWeapon(n);
      return !!it && !(eng.isUnarmedAugmentName && eng.isUnarmedAugmentName(it.name));
    });
    if (!(u.replacers.length || u.increases.count || u.riders.length || u.reach.spaces || !realWeapons.length)) return [];
    var fin = !!(u.traits && /Finesse/.test(u.traits));
    var attr = fin ? Math.max(d.attributes.BOD.mod, d.attributes.AGI.mod) : d.attributes.BOD.mod;
    var tier = eng.effectiveGearTier(ch, "weapons", "Simple Weapons");
    var prof = ((EN.rules.profTiers || {})[tier] || {}).d20 || 0;
    var name = u.replacer ? u.replacer.source : "Unarmed Strike";
    var dmg = (u.die || u.flat) + " " + u.type + " " + sgn(attr);
    (u.riders || []).forEach(function (r) { dmg += " + " + r.damage + (r.when ? " " + r.when : ""); });
    var notes = [];
    if (u.traits) notes.push(u.traits);
    if (u.reach.spaces) notes.push("+" + u.reach.spaces + " reach (" + u.reach.sources.join(", ") + ")");
    /* Oomph (Unarmed), worded as the weapon rows word it: the screen's OOMPH row says where the
       steps came from and how many were lost past 1d12, and paper said neither. */
    if (u.increases && u.increases.count) {
      notes.push("Oomph +" + u.increases.count + " (" + (u.increases.sources || []).map(function (s) { return s.label; }).join(", ") + ")"
        + (u.oomph && u.oomph.lost ? ", " + u.oomph.lost + " lost past 1d12" : ""));
    }
    if (u.note) notes.push(u.note);
    if (tier === "untrained") notes.push("Untrained (Simple Weapons): Snag");
    return [[name, sgn(attr + prof), dmg, notes.join(" · ")]];
  }
  function catItem(name) { return allGear().find(function (i) { return i.name === name; }); }
  // detail lines for one catalog item, driven by whichever fields it carries
  // (weapon: damage/range/traits; armor: DR; tool/kit: effect/basic/proficient; tonic: desc/effect)
  // `drState` is the engine's armorState for THIS entry when the caller has one:
  // armor DR is mutable and per piece, so a damaged suit must print the DR it
  // actually defends with, not the catalog's base. `shState` is shieldState for the
  // same entry, and it is here for the same reason: Durability boxes are per piece
  // and mutable, and printing only the armor half told half the truth.
  // `grip` is the engine's weaponGrip for this weapon, and it is here for the same
  // reason drState is: which die a Versatile weapon deals is a mutable fact about
  // how it is being held, and the catalog string names two dice without saying which.
  function gearDetailLines(it, drState, shState, grip, picks) {
    var lines = [], stat = [];
    if (it.damage && grip && grip.versatile && grip.forcedBy) {
      stat.push("Damage " + (it.damage || "").replace(/^\s*\d+d\d+/, grip.dice)
        + " (two-handed only, " + grip.forcedBy + ")");
    } else if (it.damage && grip && grip.versatile) {
      stat.push("Damage " + (it.damage || "").replace(/^\s*\d+d\d+/, grip.baseDice + " (" + grip.versatile + ")")
        + (grip.twoHanded ? ", held two-handed" : ", held one-handed"));
    } else if (it.damage && grip && grip.dice && grip.printedDice && grip.dice !== grip.printedDice) {
      // Oomph stepped a one-grip weapon's die: print the die it rolls, as the Attacks row does
      stat.push("Damage " + (it.damage || "").replace(/^\s*\d+d\d+/, grip.dice));
    } else if (it.damage) stat.push("Damage " + it.damage);
    if (it.range) stat.push("Range " + it.range);
    if (it.ammo != null) stat.push("Ammo " + it.ammo);
    if (it.dr != null) stat.push((drState && drState.base && drState.lost > 0)
      ? "DR " + drState.current + " of " + drState.base + " (" + drState.lost + " lost, until repaired)"
      : "DR " + it.dr);
    /* The acquire-time damage type, here for the same reason drState is: it is a mutable fact
       about THIS copy that the catalog string cannot state. It prints for a stashed suit too,
       because the choice is the copy's and the sheet is the copy that leaves the app; the
       Resistances section above only ever shows the suit you are wearing. */
    if (it.resistPick) stat.push((picks && picks.length) ? "Resistance " + picks.join(", ") : "Resistance not chosen");
    // At 0 boxes an EMITTER goes dark rather than being destroyed, and the rules go out
    // of their way to say so: it is not destroyed, it can come back, and it leaves no
    // salvage, where a physical shield is beyond repair and its wreck is salvage. The
    // sheet is the copy that leaves the app, so it has to draw the same line the Block
    // row does. `emitter` is on the resolver's record for exactly this.
    if (shState && shState.boxesMax) stat.push(shState.spent > 0
      ? "Durability " + shState.left + " of " + shState.boxesMax
        + (shState.destroyed ? (shState.emitter ? " (dark)" : " (destroyed)") : " (" + shState.spent + " marked)")
      : "Durability " + shState.boxesMax);
    if (it.feeds) stat.push("Feeds " + it.feeds);
    // a forced grip has taken the Versatile trait off this weapon, so it does not
    // get listed among the traits it still has
    var gTraits = (it.traits || []).filter(function (t) {
      return !(grip && grip.forcedBy && grip.versatile && /^Versatile\s*\(/i.test(String(t)));
    });
    if (gTraits.length) stat.push(gTraits.join(", "));
    if (it.skill) stat.push("Skill: " + it.skill);
    if (stat.length) lines.push(el("div.ps-invstat", { text: stat.join("  ·  ") }));
    if (it.desc) lines.push(el("div.ps-invdesc", { text: it.desc }));
    [["effect", "Effect"], ["basic", "Basic"], ["proficient", "Proficient"]].forEach(function (k) {
      if (it[k[0]]) lines.push(el("div.ps-invkv", null, [el("span.ps-fl", { text: k[1] }), el("span.ps-invkv-v", { text: it[k[0]] })]));
    });
    return lines;
  }
  function weaponHit(ch, d, w, key) {
    var melee = w._melee || w.group === "Simple" || w.group === "Martial";
    var thrown = (w.traits || []).some(function (t) { return /^Thrown/.test(t); });
    var finesse = (w.traits || []).some(function (t) { return /^Finesse/.test(t); });
    var bod = d.attributes.BOD.mod, agi = d.attributes.AGI.mod;
    var useAgi = melee ? (finesse && agi > bod) : (thrown ? agi >= bod : true);
    var mod = useAgi ? agi : bod;
    /* ...and then the attribute a feature lets this weapon attack off, if the player has
       switched it on. combat.js has always applied this and these two copies never did, so a
       Stitcher with First Do No Harm who picked Tech for a Light weapon read one number on the
       Weapons tab and a lower one on every page they printed: +5 on screen, +3 on paper, the
       gap being Tech minus the weapon's default attribute and widening as Tech grows. The
       resolver validates the stored pick on read, so a feature since retrained away, or an
       attribute that is no longer the better one, quietly falls back to the default here just
       as it does on screen. `mod` is still the honest default at this point, which is exactly
       the baseMod the resolver wants to compare against. */
    var offerOn = eng.activeAttackAttr ? eng.activeAttackAttr(ch, d, w, key, mod) : null;
    if (offerOn) mod = offerOn.mod;
    var cat = GROUP_CAT[w.group], tier = cat ? eng.effectiveGearTier(ch, "weapons", cat) : "untrained";
    var prof = ((EN.rules.profTiers || {})[tier] || {}).d20 || 0;
    // Caliber from a Weapon Focus naming this weapon type (outside the +15 cap)
    var focusCal = cat && eng.weaponFocus && eng.weaponFocus(ch, cat, w.name) ? (d.caliber || 1) : 0;
    /* An OBJECT, not the attack number alone, because the damage modifier is the same
       attribute resolution and splitting it into a second helper is how the copies in this
       file drifted from combat.js in the first place. Indirect delivery (an Explosive trait)
       adds no attribute modifier to damage, matching combat.js's dmgMod. */
    var indirect = (w.traits || []).some(function (t) { return /^Explosive/.test(t); });
    /* A melee weapon with the Thrown trait throws on the higher of Body and Agility (PHB 6731, audit
       core-01), the same resolution as combat.js weaponHit's throwInfo: an offered attribute the
       player switched on counts if it is higher, and the throw's damage adds that same modifier. */
    var throwInfo = null;
    if (melee && thrown) {
      var tMod = Math.max(bod, agi), tAttr = agi > bod ? "Agility" : "Body";
      if (offerOn && offerOn.mod > tMod) { tMod = offerOn.mod; tAttr = offerOn.attrName; }
      var tr = (w.traits || []).map(function (t) { return String(t).match(/^Thrown\s*\((\d+)\s*\/\s*(\d+)\)/); }).filter(Boolean)[0];
      throwInfo = { hit: tMod + prof + focusCal, mod: tMod, attrName: tAttr, range: tr ? tr[1] + "/" + tr[2] : "" };
    }
    return { hit: mod + prof + focusCal, dmgMod: indirect ? 0 : mod, indirect: indirect, throwInfo: throwInfo };
  }
  /* The launcher as it fires the shell in its magazine (W1), from the Weapons tab's own resolver. */
  function loadedWeapon(ch, w, key) {
    return (EN.combatView && EN.combatView.loadedWeapon) ? EN.combatView.loadedWeapon(ch, w, key) : w;
  }
  /* The throw of a Thrown melee weapon, as a note, when it reads differently from the swing on the
     row (core-01): "Throw +3, 1d6 +3 (Agility), 4/12". The die is the one-handed one. */
  function throwNote(wh, g, w, dmg) {
    var ti = wh.throwInfo; if (!ti) return null;
    var tDice = (g && g.baseDice) || (String(w.damage || "").match(/^\s*(\d+d\d+)/) || [])[1] || "";
    var swingDice = (String(dmg).match(/^\s*(\d+d\d+)/) || [])[1] || "";
    if (ti.hit === wh.hit && ti.mod === wh.dmgMod && tDice === swingDice) return null;
    return "Throw " + sgn(ti.hit) + ", " + tDice + " " + eng.fmtMod(ti.mod) + " (" + ti.attrName + ")" + (ti.range ? ", " + ti.range : "");
  }

  /* ---- special senses granted by features ---- */
  function proficientCats(ch, bucket) {
    return ((EN.rules.gear || {})[bucket] || []).filter(function (cat) { return eng.effectiveGearTier(ch, bucket, cat) !== "untrained"; });
  }
  /* The book tag the app's COMPANION chip carries (EN.ui.heldChip), as print text: Freelancer's
     Companion content says so on paper whether or not Supplemental content is on. */
  function bookTag(kind, key) {
    var L = EN.launch;
    return L && L.isCompanion && key && L.isCompanion(kind, key) ? " (COMPANION)" : "";
  }
  function featBookTag(ch, f) {
    return f.kind === "subclass" ? bookTag("subclass", ch.subclass)
         : f.kind === "lineage" ? bookTag("lineage", ch.lineage)
         : f.kind === "talent" ? bookTag("talent", f._base || f.name) : "";
  }
  // Proficiencies & Training rows (weapons/armor/tools/vehicles + skill foci/specializations)
  function proficiencyRows(ch) {
    var rows = [];
    [["Weapons", "weapons"], ["Armor", "armor"], ["Tools", "tools"], ["Vehicles", "vehicles"]].forEach(function (p) {
      var cats = proficientCats(ch, p[1]);
      if (cats.length) rows.push(el("div.ps-proc", null, [el("span.ps-fl", { text: p[0] }), el("span.ps-proc-v", { text: cats.map(function (c) { return c + (p[1] === "tools" ? bookTag("tool", c) : ""); }).join(", ") })]));
    });
    /* Languages, the fifth row (the printed sheets' page 2 row, formerly "Other"; 31 Oct 2026). Always printed,
       since everyone has Common Trade. The PDF's proficiencyLines carries the same row; change one, change both. */
    var langs = eng.languages ? eng.languages(ch).map(eng.languageLabel) : [];
    if (eng.speciesLanguageOwed && eng.speciesLanguageOwed(ch)) langs.push("Human tongue not chosen");
    if (langs.length) rows.push(el("div.ps-proc", null, [el("span.ps-fl", { text: "Languages" }), el("span.ps-proc-v", { text: langs.join(", ") })]));
    function fsLabel(f) {
      var parent = f.parent || f.skill;
      var name = (f.type && f.type !== "skill") ? parent : ((EN.rules.skillByKey[parent] || {}).name || parent);
      // a blank aspect is a pending Focus that counts for nothing yet (engine focusNamed)
      return name + (f.aspect && String(f.aspect).trim() ? " (" + f.aspect + ")" : " (aspect not yet named)") + (f.granted ? " [free]" : "");
    }
    var foci = (ch.skillFocuses || []).map(fsLabel);
    if (foci.length) rows.push(el("div.ps-proc", null, [el("span.ps-fl", { text: "Focus" }), el("span.ps-proc-v", { text: foci.join(", ") })]));
    var specs = (ch.specializations || []).map(fsLabel);
    if (specs.length) rows.push(el("div.ps-proc", null, [el("span.ps-fl", { text: "Spec" }), el("span.ps-proc-v", { text: specs.join(", ") })]));
    return rows;
  }

  /* =======================================================================
     SECTION 01 - FRONT SHEET
     ======================================================================= */
  function frontSheet(ch, d) {
    var id = ch.identity || {}, body = [];
    var classLine = [d.classInfo ? d.classInfo.name : "-", d.subclassInfo ? d.subclassInfo.name + bookTag("subclass", d.subclassInfo.key) : null].filter(Boolean).join(" · ");
    var speciesLine = [d.speciesInfo ? d.speciesInfo.name : "-", d.lineageInfo ? d.lineageInfo.name + bookTag("lineage", d.lineageInfo.key) : null].filter(Boolean).join(" · ");
    // a campaign that has chosen its Advancement Type decides (js/campaigns.js); otherwise the sheet's own switch does
    var progression = (EN.campaigns && EN.campaigns.usesXp ? EN.campaigns.usesXp(ch) : ch.useXp) ? ("XP " + (d.xp || 0) + (d.xpForNext ? " / " + d.xpForNext : "")) : ("Milestones " + ((ch.milestones && ch.milestones.major) || 0) + " maj, " + ((ch.milestones && ch.milestones.minor) || 0) + " min");

    body.push(el("div.ps-grid2", null, [field("Handle / alias", id.handle || ch.name), field("Name on record", ch.name)]));
    body.push(el("div.ps-row", null, [
      field("Class · level", classLine + " · L" + d.level, { style: { flex: "3 1 0" } }),
      field("Lineage", speciesLine, { style: { flex: "2 1 0" } }),
      field("Cal", d.caliber, { style: { flex: "0 0 40px" } }),
      field("Size", d.size || "-", { style: { flex: "0 0 70px" } })
    ]));
    body.push(el("div.ps-row", null, [
      field("Background", d.backgroundInfo ? d.backgroundInfo.name + bookTag("background", d.backgroundInfo.key) : "-", { style: { flex: "2 1 0" } }),
      field("Progression", progression, { style: { flex: "2 1 0" } })
    ]));

    // top stat strip
    var dg = d.defenseGear || {};
    body.push(el("div.ps-statrow", { style: { margin: "10px 0 4px" } }, [
      stat("DEF", d.defense, (d.defenseAttr === "BOD" ? "Body" : "Agility") + (dg.shield ? " +shield" : "")),
      // d.armorDR is already the worn suit's CURRENT DR; the sublabel names the
      // damage so the sheet does not read as a suit that was always this weak
      stat("DR", d.armorDR || 0, dg.armor ? (dg.armor.name + (dg.armorDRLost ? " · " + dg.armorDR + " of " + dg.armorBaseDR : "")) : "no armor"),
      stat("SPD", d.speed, "spaces"),
      /* eng.initiative with no condition delta. A printed sheet is a snapshot of the CHARACTER,
         so Drowsy's -2 does not belong on it, but the lineage grant and the chrome bonus do.
         This line printed the attribute modifier alone until 2026-08-31. */
      (function () { var i = EN.engine.initiative(d, 0); return stat("INIT", sgn(i.total), i.attrName); })()
    ]));

    // attribute matrix - compact horizontal strip directly under the stat strip
    body.push(sect("Attribute Matrix"));
    var attrStrip = el("div.ps-attr-strip");
    (EN.rules.attributes || []).forEach(function (a) {
      var A = d.attributes[a.key];
      attrStrip.appendChild(el("div.ps-attrc", { title: A.cyberBonus ? "includes +" + A.cyberBonus + " from chrome" : "" }, [
        el("div.ps-attrc-n", { text: a.name }),
        el("div.ps-attrc-v", { text: A.score + (A.cyberBonus ? "*" : "") }),
        el("div.ps-attrc-m", { text: sgn(A.mod) })
      ]));
    });
    body.push(attrStrip);
    // blank/write-in table: header row + prefilled rows + blank rows up to minRows
    function wtable(headers, rows, minRows, clsName) {
      var t = el("table.ps-tbl.ps-tbl-w" + (clsName || ""));
      t.appendChild(el("tr", null, headers.map(function (h) { return el("th", { text: h }); })));
      var n = 0;
      (rows || []).forEach(function (r) { t.appendChild(el("tr", null, r.map(function (c) { return el("td", { text: c == null ? "" : String(c) }); }))); n++; });
      for (; n < (minRows || 0); n++) t.appendChild(el("tr", null, headers.map(function () { return el("td", { html: "&nbsp;" }); })));
      return t;
    }

    /* ===== LEFT column: Skills, Versatile, Saves, Conditions, Senses ===== */
    var L = [sect("Skills", "d20 bonus · Snag = untrained")];
    var sk2 = el("div.ps-sk2");
    (d.skills || []).forEach(function (s) {
      sk2.appendChild(el("div.ps-skrow", null, [
        el("span.ps-sk-a", { text: s.attr }),
        el("span.ps-sk-n", { text: s.name }),
        s.untrained ? chip("Snag", ".ps-chip-snag") : (s.focus ? chip("Focus", ".ps-chip-box") : null),
        el("span.ps-sk-b", { text: sgn(s.total) })
      ]));
    });
    L.push(sk2);
    var V = ch.versatile || {};
    L.push(sect("Versatile Skills"));
    ["insight", "performance", "intimidation"].forEach(function (k) {
      var s = V[k] || {};
      L.push(el("div.ps-skrow", null, [
        el("span.ps-sk-n", { text: k.charAt(0).toUpperCase() + k.slice(1) }),
        el("span.ps-sk-a", { text: s.attr || "__" }),
        el("span.ps-sk-b2", { text: s.skill || "__________" })
      ]));
    });
    L.push(sect("Saves", "d20 + MOD + Caliber (Focus)"));
    var sv = el("table.ps-tbl");
    sv.appendChild(el("tr", null, ["SAVE", "FOCUS", "BONUS"].map(function (h) { return el("th", { text: h }); })));
    (EN.rules.attributes || []).forEach(function (a) {
      var S = d.saves[a.key] || {};
      sv.appendChild(el("tr", null, [el("td", { text: a.name }), el("td", { text: S.focus ? "FOCUS" : "" }), el("td", { text: sgn(S.bonus != null ? S.bonus : d.attributes[a.key].mod) })]));
    });
    L.push(sv);
    L.push(sect("Conditions & Fatigue"));
    // Strain is one value (ruling 8, 24 October 2026): it prints on the Flow track, never as a condition
    var active = (ch.conditions || []).filter(function (n) { return n !== "Strain"; });
    L.push(el("div.ps-block", null, [active.length ? el("div.ps-block-v", { text: active.join(", ") }) : null]));
    L.push(el("div.ps-surv-row", { style: { marginTop: "6px" } }, [el("span.ps-fl", { text: "FATIGUE" }), pips(fatigueLevel(ch), 6, "")]));
    L.push(sect("Senses", "10 + MOD + PROF (+/- 5 Edge/Snag)"));
    ["perception", "investigation", "intuition", "systems"].forEach(function (k) {
      var s = (d.skills || []).find(function (x) { return x.key === k; });
      if (!s) return;
      L.push(el("div.ps-skrow", null, [el("span.ps-sk-n", { text: "Passive " + s.name }), el("span.ps-sk-b", { text: s.passive })]));
      // s.passive is the base; each narrow Skill Focus prints as its own conditional line
      (s.passiveFocus || []).forEach(function (pf) {
        L.push(el("div.ps-skrow.ps-passive-focus", null, [el("span.ps-sk-b2", { text: eng.fmtPassiveFocus(pf) })]));
      });
    });
    // one table, in the engine; this file's copy had drifted from the app's
    var special = eng.senseGrants((d.features || []).map(function (f) { return f.name; })).map(function (g) {
      return el("div.ps-skrow", null, [el("span.ps-sk-n", { text: g.sense }), el("span.ps-sk-a", { text: g.feature }), el("span.ps-sk-b2", { text: g.range })]);
    });
    if (special.length) { L.push(sect("Special Senses")); special.forEach(function (r) { L.push(r); }); }

    /* ===== RIGHT column: Vitality & Wounds, Attacks, Abilities, Proficiencies ===== */
    var R = [sect("Vitality & Wounds", "Vigor to Vitality to Wounds")];
    // 2-column grid: left = Vigor / Vitality / Death Saves, right = Resilience / Wounds.
    // boxes read "current / max"; the write box is current, the printed box is max.
    var vw = el("div.ps-vw");
    vw.appendChild(el("div.ps-vw-cell", null, [
      el("span.ps-fl", { text: "VIGOR" }), el("span.ps-box.ps-write")
    ]));
    vw.appendChild(el("div.ps-vw-cell", null, [
      el("span.ps-fl", { text: "RESILIENCE d" + (d.resilienceDie || "?") }), pips(0, d.resilienceMax, "dot")
    ]));
    vw.appendChild(el("div.ps-vw-cell", null, [
      el("span.ps-fl", { text: "VITALITY" }), el("span.ps-box.ps-write"), el("span.ps-vw-sl", { text: "/" }), el("span.ps-box", { text: d.vitalityMax })
    ]));
    vw.appendChild(el("div.ps-vw-cell", null, [
      el("span.ps-fl.ps-emb", { text: "WOUNDS" }), el("span.ps-box.ps-write"), el("span.ps-vw-sl", { text: "/" }), el("span.ps-box", { text: d.woundsMax })
    ]));
    vw.appendChild(el("div.ps-vw-cell.ps-vw-span", null, [
      el("span.ps-fl", { text: "DEATH SAVES" }), el("span.ps-fl.ps-acc", { text: "S" }), pips((ch.deathSaves && ch.deathSaves.s) || 0, 3, "dot"), el("span.ps-fl.ps-emb", { text: "F" }), pips((ch.deathSaves && ch.deathSaves.f) || 0, 3, "dot")
    ]));
    R.push(vw);
    /* Attacks table (equipped weapons auto-filled, blank rows for the rest).

       Two corrections that have to land together, or the sheet gets worse rather
       than better. An unarmed AUGMENT is filtered OUT: Knuckles printed as
       "Knuckles | +5 | 1d4 Bludgeoning", a strictly worse attack than the punch it
       improves, and the app deliberately suppresses that same row on screen. And the
       unarmed strike is printed IN: neither export read `d.unarmed` at all, so a
       bare-handed or augment-only Freelancer exported a blank Attacks table. Filtering
       without adding would have left them with nothing at all.

       `equippedWeaponNames` itself is deliberately not filtered: the Equipped / Worn
       line further down is right to say the Knuckles are on you. It is the attack
       PROFILE that was the lie, not the presence. */
    /* Damage-type Resistance, Vulnerability and Immunity. It has to be on the paper copy
       because it changes every incoming damage number and nothing else on the sheet says
       it: a suit's Sealed trait, a Toxin Filter and a Talent all grant one silently. */
    /* A conditional Resistance (Street Scrapper's Upgrade, against improvised weapons) turns on
       what hits you, so it prints as a note, never a chip: the author's decision 5, 2026-10-16. */
    var resNotes = d.resistNotes || [];
    if ((d.resistances || []).length || resNotes.length) {
      R.push(sect("Resistances"));
      if ((d.resistances || []).length) R.push(el("div.row.wrap", { style: { gap: "6px" } }, d.resistances.map(function (r) {
        return chip(r.type + " " + r.level.toUpperCase() + " (" + r.sources.join(", ") + ")", ".ps-chip-box");
      })));
      resNotes.forEach(function (n) { R.push(note(n.label + ": " + n.text)); });
    }

    R.push(sect("Attacks"));
    var atkRows = equippedWeaponRows(ch)
      .filter(function (r) { return !(eng.isUnarmedAugmentName && eng.isUnarmedAugmentName(r.w.name)); })
      .map(function (r) {
        var wKey = r.key, w = loadedWeapon(ch, r.w, wKey);   // a Launcher Shell in the magazine sets damage and traits (W1)
        // the weapon's own traits, plus the reach the CHARACTER adds to it. The
        // traits list prints the catalog's "Reach 1"; a Verdine Arboreal actually
        // reaches further than that and the printed sheet is what they play from.
        var notes = (w.traits || []).slice();
        if (w.shell) notes.unshift("Loaded: " + w.shell);
        var wr = eng.weaponReach ? eng.weaponReach(ch, w, wKey) : null;
        if (wr && wr.melee && wr.note) notes.push(wr.note);
        // the damage this weapon is actually dealing, for the grip it is being held in.
        // Printing "1d8 (1d10)" left the player to work out which applied at the table.
        var g = eng.weaponGrip ? eng.weaponGrip(ch, w, wKey) : null;
        var dmg = w.damage || "";
        if (g && g.versatile && g.forcedBy) {
          /* Forced into two hands, so the Versatile trait is gone, not merely unused:
             ONE die, and the trait chip goes with it. Same edit the weapon row makes. */
          dmg = dmg.replace(/^\s*\d+d\d+/, g.dice);
          notes = notes.filter(function (t) { return !/^Versatile\s*\(/i.test(String(t)); });
          notes.push("two-handed only (" + g.forcedBy + ")");
        } else if (g && g.versatile) {
          /* Both dice, in the book's own "1d8 (1d10)" order, because paper has no
             toggle: a player who switches grips mid-fight needs the other number
             printed in front of them. The stored grip still rides along as a note. */
          dmg = dmg.replace(/^\s*\d+d\d+/, g.baseDice + " (" + g.versatile + ")");
          notes.push(g.twoHanded ? "held two-handed (" + g.versatile + ")"
                                 : "held one-handed (" + g.baseDice + ")");
        }
        /* Oomph (16 October handoff): weaponGrip's dice are already stepped, so the row prints
           the die this weapon rolls (a Greatsword with a Weighted Head prints 2d8, not the
           catalog 2d6). A one-grip weapon takes its stepped die here; the Versatile branches
           above already print the stepped pair. The note names where the step came from. */
        if (g && !g.versatile && g.dice && g.printedDice && g.dice !== g.printedDice) dmg = dmg.replace(/^\s*\d+d\d+/, g.dice);
        if (g && g.oomph && g.oomph.sources && g.oomph.sources.length && g.printedDice) {
          notes.push("Oomph +" + g.oomph.total + " (" + g.oomph.sources.map(function (s) { return s.label; }).join(", ") + ")"
            + (g.oomph.partsCapped ? ", Parts capped at +1" : "")
            + (g.oomph.lost ? ", " + g.oomph.lost + " lost past 1d12" : ""));
        }
        /* A Part with an install-time choice (High-Tension Assembly: Oomph +1 or Armor Piercing
           1) set to Armor Piercing adds no Oomph source, so without this the choice reached the
           screen's MODS chip and never reached paper. */
        ((g && g.oomph && g.oomph.choices) || []).forEach(function (c) {
          if (c.choice === "ap") notes.push("Armor Piercing 1 (" + c.name + ")");
        });
        /* the attribute modifier the damage roll actually adds. The exported rows used to
           print the catalog string bare, so a Fury swinging a Maul read "2d6 Bludgeoning" on
           paper where the screen read "2d6 +5": the sheet you play from omitted the single
           number you add to every damage roll. Inserted after the dice, ahead of the type, so
           a Versatile row already rewritten to "1d8 (1d10)" keeps its shape and gains the
           modifier once. */
        var wh = weaponHit(ch, d, w, wKey);
        // a Smoke Shell, or a Smoke Grenade (an indirect "0", as combat.js dealsNoDamage reads it): the effect is the point
        if ((w.shell || wh.indirect) && /^\s*0\s*$/.test(w.damage || "")) dmg = "No damage";
        else if (wh.indirect) notes.push("indirect: no attribute Modifier");
        else dmg = dmg.replace(/^(\s*\d+d\d+(?:\s*\([^)]*\))?)/, "$1 " + eng.fmtMod(wh.dmgMod));
        var tn = throwNote(wh, g, w, dmg);
        if (tn) notes.push(tn);
        return [r.label, sgn(wh.hit), dmg, notes.join(", ")];
      });
    atkRows = atkRows.concat(unarmedAttackRow(ch, d));
    R.push(wtable(["Name", "Atk Bonus / DC", "Damage & Type", "Notes"], atkRows, Math.max(6, atkRows.length + 2), ".ps-tbl-atk"));
    // Abilities table (blank write-in; resource tracker in the header)
    var resLabel = d.resource ? (d.resource.name.toUpperCase() + " MAX " + d.resource.max) : (d.flow ? "FLOW FP MAX " + d.flow.max : "");
    var trackPips = d.resource ? pips(0, Math.min(d.resource.max, 12), "dot") : null;
    R.push(el("div.ps-sect", null, [
      el("span", { text: "Abilities" }),
      el("span.ps-sect-track", null, [resLabel ? el("span.ps-fl", { text: resLabel }) : null, trackPips].filter(Boolean))
    ]));
    // auto-fill with the active abilities that spend the class resource (e.g. Moxie),
    // capped to keep the section on one page; pad with blank rows for write-ins.
    var spenders = resourceSpenders(ch, d, gatherFeatures(ch, d)).slice(0, 10);
    R.push(wtable(["Name", "Cost", "Action Type"], spenders, 10, ".ps-tbl-abl"));
    // (Proficiencies & Training now lives on page 2, under Universal Upgrades.)

    body.push(cols(L, R));
    return page("FREELANCER FIELD DOSSIER", "01 · FRONT", ch, body);
  }

  /* =======================================================================
     SECTION 02 - TALENTS & LINEAGE (abilities at a glance)
     ======================================================================= */
  /* B1, 28 Oct 2026 creation playtest: a pick-from resource list (Scoundrel Gambits, Fury
     Overdrive Maneuvers, Hustler Leverage Abilities, Stitcher Triage Protocols) prints ONLY the
     options the character knows, read from eng.chosenResourceAbilities, the same source as the
     live Abilities list. A knows-all list (Operator Calls, Codebreaker Exploits) is left as it
     was. Each known option is a row of its own beside the pool's own row, as on screen. */
  function abilityActKey(a) {
    a = String(a || "");
    if (/Special/i.test(a)) return "Special";
    if (/Complex/i.test(a)) return "Complex";
    if (/Impulse/i.test(a)) return "Impulse";
    if (/Swift/i.test(a)) return "Swift";
    if (/Free/i.test(a)) return "Free";
    if (/Action/i.test(a)) return "Action";
    return null;
  }
  function knownPickFeatures(ch) {
    var cls = EN.classes && EN.classes[ch && ch["class"]];
    var res = cls && cls.resource;
    if (!res || !res.learn || res.learn.knowsAll || !eng.chosenResourceAbilities) return [];
    var src = res.name + " " + (res.abilityNoun || "Ability");
    return eng.chosenResourceAbilities(ch).map(function (a) {
      var f = { name: a.name, text: a.text || "", source: src, level: 0, _resAbility: true };
      var act = abilityActKey(a.action);
      if (act) f.action = act;
      return f;
    });
  }
  function abilitiesBlocks(ch, d) {
    var out = [];
    var feats = gatherFeatures(ch, d);
    var haveName = {}; feats.forEach(function (f) { haveName[f.name] = true; });
    feats = feats.concat(knownPickFeatures(ch).filter(function (f) { return !haveName[f.name]; }));
    if (!feats.length) { out.push(note("No features yet.")); return out; }
    var ACT_OVERRIDE = { Bandwidth: "Passive", Overdrive: "Passive", Leverage: "Passive", Moxie: "Passive", Discipline: "Passive", Triage: "Passive", Reservoir: "Passive", "Core Channeling": "Passive", "Reality Fracture": "Swift" };
          /* The book prints seven action types and this renderer used to carry five, folding
         Complex into Action and having no Special branch at all, so a Special Action
         ability landed in PASSIVE through the `|| groups.Passive` fallback and told the
         player it costs nothing. Two lineage features reach this: Survivor's Wrath (The
         Hulsk) and Probability Nudge (Grinlings). The vocabulary now matches combat.js.
         Empty groups are skipped below, so the two additions cost a reader nothing until
         a character actually holds one. */
      var groups = { Passive: [], Action: [], Swift: [], Impulse: [], Free: [], Complex: [], Special: [] };
    // f.action is the data's own tag and outranks both the name map and the prose parse
    feats.forEach(function (f) { f._act = f.action || ACT_OVERRIDE[f.name] || actionCost(f.text); (groups[f._act] || groups.Passive).push(f); });
    function snipRow(f) {
      var cost = f._act !== "Passive" ? costTag(f.text) : null, uses = f.noTracker ? null : parseUses(f.text, d); // noTracker: the data says this feature has no per-scene use tracker (A Sucker Born Every Minute, PHB:3470)
      var row = el("div.ps-snip", null, [
        el("span.ps-snip-n", { text: f.name }),
        cost ? el("span.ps-snip-cost", { text: cost }) : null,
        el("span.ps-snip-b", { text: briefFor(f) }),
        el("span.ps-snip-src", { text: (f.source || "") + featBookTag(ch, f) + (f.level ? " · L" + f.level : "") })
      ]);
      if (uses) { var u = el("span.ps-snip-uses", { title: uses.max + " / " + uses.recharge }); for (var i = 0; i < Math.min(uses.max, 6); i++) u.appendChild(el("span.ps-pip")); row.appendChild(u); }
      return row;
    }
    [["Passive", "PASSIVE"], ["Action", "ACTION"], ["Swift", "SWIFT ACTION"], ["Impulse", "IMPULSE · REACTION"], ["Free", "FREE ACTION"], ["Complex", "COMPLEX ACTION"], ["Special", "SPECIAL ACTION"]].forEach(function (g) {
      var arr = groups[g[0]]; if (!arr.length) return;
      out.push(el("div.ps-snip-gh", { text: g[1] + " · " + arr.length }));
      arr.forEach(function (f) { out.push(snipRow(f)); });
    });
    return out;
  }
  function talentsLineage(ch, d) {
    var body = [sect("Abilities at a Glance", "track uses")];
    abilitiesBlocks(ch, d).forEach(function (b) { body.push(b); });
    // universal upgrades chosen
    var uu = ch.universalUpgrades || {};
    var uuKeys = Object.keys(uu);
    if (uuKeys.length) {
      body.push(el("div.ps-rule.ps-faint"));
      body.push(sect("Universal Upgrades"));
      uuKeys.sort(function (a, b) { return Number(a) - Number(b); }).forEach(function (lv) {
        var u = uu[lv] || {};
        var talName = function (k) { var t = (EN.talents || []).find(function (x) { return x.key === k || x.name === k; }); return t ? t.name : (k || ""); };
        /* An attr slot has been {attrs:[key,key]} since the two-pick shape landed; reading
           only the legacy u.attr printed a bare "+1 Attribute" on every modern record and
           named nothing. Both shapes are read here, and a Talent that raises an Attribute
           now says which, so a printed sheet does not leave that argument on the table. */
        var attrName = function (k) { var a = (EN.rules.attributes || []).find(function (x) { return x.key === k; }); return a ? a.name : k; };
        var attrWhat = function () {
          var keys = (u.attrs && u.attrs.length) ? u.attrs.filter(Boolean) : (u.attr ? [u.attr] : []);
          if (!keys.length) return "+1 Attribute";
          if (keys.length === 2 && keys[0] === keys[1]) return "+2 " + attrName(keys[0]);
          return keys.map(function (k) { return "+1 " + attrName(k); }).join(", ");
        };
        var talWhat = function (k) {
          var ck = EN.engine.canonTalentKey ? EN.engine.canonTalentKey(k) : k;
          var raised = (ck && EN.engine.talentAttr) ? EN.engine.talentAttr(ch, ck) : null;
          return talName(k) + bookTag("talent", k) + (raised ? " (+1 " + attrName(raised) + ")" : "");
        };
        var what = u.type === "attr" ? attrWhat()
          : u.type === "talent" ? ("Talent: " + talWhat(u.talent))
          : u.type === "talentUpgrade" ? ("Talent Upgrade: " + talName(u.talent) + bookTag("talent", u.talent)
              // an Upgrade held below its Level stays listed, switched off (ruling, 28 October 2026)
              + (function () { var off = EN.engine.upgradeSwitchedOffAt ? EN.engine.upgradeSwitchedOffAt(ch, lv) : null; return off ? " (switched off: needs Level " + off.needs + ")" : ""; })())
          // the builder stores the pick as u.evolution (decision 13: the line used to print blank)
          : u.type === "evolution" ? ("Lineage Evolution: " + (u.evolution || u.feature || u.name || ""))
          : (u.name || u.type || "choice");
        body.push(el("div.ps-skrow", null, [el("span.ps-sk-a", { text: "L" + lv }), el("span.ps-sk-n", { text: what })]));
      });
    }
    // proficiencies & training (relocated from the front sheet)
    var prof = proficiencyRows(ch);
    if (prof.length) {
      body.push(el("div.ps-rule.ps-faint"));
      body.push(sect("Proficiencies & Training"));
      prof.forEach(function (r) { body.push(r); });
    }
    return page("TALENTS & LINEAGE", "02 · PROGRESSION", ch, body);
  }

  /* =======================================================================
     SECTION 03 - GEAR & HOLDINGS
     ======================================================================= */
  function gearHoldings(ch, d) {
    var body = [];
    /* Both wallets print as CODE then figure, the notation the book gives them, matching
       the fillable PDF exactly. Glimmer used to carry a bare "G ", a stand-in letter from
       the days when nothing could draw the mark, which is now the only place one survived:
       the app renders the real characters as outlines everywhere else.

       AND THE NEXUS BOX WAS ALWAYS BLANK. ch.nexus is a real stored balance, seeded and
       type-guarded in store.js beside ch.glimmer, but this cell was a hardcoded &nbsp; and
       never read it, the same omission the PDF's Nexus field carried. It is read now, which
       also retires the one-off ps-write-fv class: that existed only to hold an empty box
       open, and duplicated a min-height .ps-fv already sets. */
    body.push(el("div.ps-row", null, [
      field("Glimmer",      "GLM " + money(ch.glimmer), { style: { flex: "1 1 0" } }),
      field("Nexus Tokens", "NXT " + money(ch.nexus),   { style: { flex: "1 1 0" } })
    ]));

    // equipped loadout summary
    var dg = d.defenseGear || {};
    var loadout = [];
    equippedWeaponNames(ch).forEach(function (n) { loadout.push(chip(n, ".ps-chip-box")); });
    if (dg.armor) loadout.push(chip("Armor: " + dg.armor.name, ".ps-chip-box"));
    // Shield Durability travels with the sheet the way armor DR does. It is the same
    // mechanic and it was on neither the print sheet nor the PDF, so a shield one box
    // from the scrap heap left the app looking untouched.
    if (dg.shield) loadout.push(chip("Shield: " + dg.shield.name
      + (dg.shieldSpent > 0 ? " (" + dg.shieldBoxesLeft + " of " + dg.shieldBoxesMax + " boxes)" : ""), ".ps-chip-box"));
    if (dg.focus) loadout.push(chip("Focus: " + dg.focus.name, ".ps-chip-box"));
    body.push(sect("Equipped / Worn"));
    body.push(loadout.length ? el("div.ps-chiprow", null, loadout) : note("Nothing equipped."));

    // inventory - one detailed block per item (description + mechanical stats)
    body.push(sect("Inventory", "item detail"));
    var entries = (ch.equipment || []).filter(function (e) { return e.qty > 0; });
    if (!entries.length) body.push(note("Stash empty."));
    else {
      entries.forEach(function (e) {
        var it = catItem(e.name);
        var key = e.id || e.name;
        var worn = (ch.equippedWeapons || []).indexOf(key) !== -1 || eng.isSlotEquipped(ch, key);
        /* Availability is held (16 October handoff): the sheet prints it only while
           EN.launch.showAvailability() says so. The data stays on the item. */
        var showAvail = !(EN.launch && EN.launch.showAvailability) || EN.launch.showAvailability();
        var tags = it ? [it.group || it.kind || it.bucket, it.legality, showAvail ? it.availability : null].filter(Boolean).join(" · ") : "";
        // r55: worn gear applies only while worn, so the sheet says worn / racked / carried, not just "stash"
        var cs = (ch.carry || {})[key];
        var where = worn ? "equipped" : cs === "worn" ? "worn" : cs === "racked" ? "racked" : cs === "carried" ? "carried" : "stash";
        if (eng.isConcealed && eng.isConcealed(ch, e)) where += ", concealed";   // r57
        var meta = ["x" + e.qty, where].concat(tags ? [tags] : []).join(" · ");
        var block = el("div.ps-invitem", null, [
          el("div.ps-invhead", null, [el("span.ps-invname", { text: e.name + bookTag("item", e.name) }), el("span.ps-invmeta", { text: meta })])
        ]);
        if (it) gearDetailLines(it, eng.armorState ? eng.armorState(ch, key) : null,
                                eng.shieldState ? eng.shieldState(ch, key) : null,
                                eng.weaponGrip ? eng.weaponGrip(ch, it, key) : null,
                                eng.armorResistPicks ? eng.armorResistPicks(ch, key, it) : null).forEach(function (l) { block.appendChild(l); });
        else block.appendChild(el("div.ps-invdesc.ps-dim", { text: "No catalog entry - note details by hand." }));
        body.push(block);
      });
    }

    // chrome stash (uninstalled)
    var stash = (ch.cyberStash || []);
    if (stash.length) {
      body.push(sect("Chrome Stash", "uninstalled"));
      stash.forEach(function (cw) { body.push(el("div.ps-skrow", null, [el("span.ps-sk-n", { text: cw.name || cw.base }), el("span.ps-sk-a", { text: cw.zone || "" }), el("span.ps-sk-b2", { text: (cw.sp || 0) + " SP" })])); });
    }

    // Encumbrance is an optional rule (Settings): off, the sheet has no Load box
    if (!d.encumbrance || d.encumbrance.enabled !== false) {
      body.push(el("div.ps-rule.ps-faint"));
      body.push(sect("Load / Carry"));
      body.push(note("Encumbrance is tracked at the table per the rulebook; note carried bulk here."));
      body.push(el("div.ps-block.ps-block-tall"));
    }
    return page("GEAR & HOLDINGS", "03 · GEAR", ch, body);
  }

  /* =======================================================================
     SECTION 04 - PROFILE
     ======================================================================= */
  // the contacts the sheet prints: every one not Burned, in the order the record holds them,
  // with the disposition and state named as the Social tab names them: from the book's data
  // (EN.social), the literals only a fallback
  function ctLabels() {
    var L = { allied: "Allied", friendly: "Friendly", neutral: "Neutral", wary: "Wary", hostile: "Hostile",
              open: "Open", strained: "Strained", locked: "Locked" }, S = EN.social || {};
    ((S.factionStanding && S.factionStanding.ladder) || []).concat((S.pressureStates && S.pressureStates.states) || [])
      .forEach(function (r) { if (r && r.key && r.name) L[r.key] = r.name; });
    return L;
  }
  function contactRows(ch) {
    var list = (ch.face && Array.isArray(ch.face.contacts)) ? ch.face.contacts : [], CT_LABEL = ctLabels();
    return list.filter(function (c) { return c && c.state !== "burned"; }).map(function (c) {
      return { name: txt(c.name) || "Unnamed contact", work: txt(c.work), why: txt(c.why),
               standing: (CT_LABEL[c.disposition] || "Neutral") + " / " + (CT_LABEL[c.state] || "Open") };
    });
  }
  function profile(ch, d) {
    var id = ch.identity || {}, body = [];
    body.push(pblock("Concept", id.concept, false));
    // origin and backstory are one field (the old Backstory & Motivation folded into it, 31 Oct 2026)
    body.push(sect("Where You Came From"));
    body.push(pblock("", id.whereFrom, true));
    if (id.handleStory) body.push(pblock("How you got your Handle", id.handleStory, false));
    body.push(sect("Appearance"));
    body.push(pblock("", id.appearance, true));
    body.push(sect("Inner Profile", "pure story"));
    body.push(el("div.ps-grid2", null, [pblock("Facets", id.facets, true), pblock("Core Sparks", id.coreSparks, true)]));
    body.push(el("div.ps-grid2", null, [pblock("Tethers", id.tethers, true), pblock("Fault Lines", id.faultLines, true)]));
    /* The Social tab's Contacts (ch.face.contacts): one row per contact the Freelancer can
       still reach, so a Burned one is left off. Name and work, disposition and state, and why
       they pick up; then two blank lines to write in the ones made at the table. The PDF's
       contactList table is the same list (pdfexport.js); change one, change the other. */
    body.push(sect("Contacts & Crews"));
    contactRows(ch).forEach(function (c) {
      body.push(el("div.ps-skrow.ps-ctrow", null, [
        el("span.ps-sk-n", { text: c.name + (c.work ? " · " + c.work : "") }),
        el("span.ps-sk-b2.ps-ct-st", { text: c.standing })
      ]));
      if (c.why) body.push(el("div.ps-ct-why", { text: c.why }));
    });
    body.push(writeLine(""));
    body.push(writeLine(""));
    body.push(sect("Notes"));
    body.push(pblock("", id.notes, true));
    // Cred / Heat standing tracks (table-tracked; write-in)
    body.push(sect("Standing", "Cred · Heat"));
    body.push(el("div.ps-surv-row", null, [el("span.ps-fl", { text: "CRED" }), pips(0, 10, "dot")]));
    body.push(el("div.ps-surv-row", null, [el("span.ps-fl.ps-emb", { text: "HEAT" }), pips(0, 10, "dot")]));
    return page("PROFILE", "04 · PROFILE", ch, body);
  }

  /* =======================================================================
     SECTION 05 - SYSTEMS (Flow / Cyberware / #GRID; only what the build uses)
     ======================================================================= */
  function chromeBlock(ch, d) {
    var installed = (eng.installedCyberware ? eng.installedCyberware(ch) : (ch.cyberware || []));
    var tax = d.chromeTax || { total: 0, index: 0, resDiePenalty: 0, fpPenalty: 0 };
    var out = [
      sect("Cybernetic Frame", "Static " + tax.total + " SP"),
      el("div.ps-statrow", null, [
        stat("STATIC", tax.total, "total SP"),
        stat("CHROME TAX", "T" + (tax.index || 0), tax.resDiePenalty ? "-" + tax.resDiePenalty + " RD / FP" + (tax.held ? " (restored on Long Rest)" : "") : "safe"),
        stat("INSTALLED", installed.length, "pieces")
      ])
    ];
    if (!installed.length) { out.push(note("No chrome installed.")); return el("div", null, out); }
    // installed chrome grouped by Interface Zone, each with its full description
    var ZONES = ["Neural", "Core", "Integument", "Arms", "Legs", "Hardware"];
    ZONES.forEach(function (z) {
      var inZone = installed.filter(function (cw) { return cw.zone === z; });
      if (!inZone.length) return;
      out.push(el("div.ps-snip-gh", { text: z.toUpperCase() + " · " + inZone.length }));
      inZone.forEach(function (cw) {
        var meta = [cw.tier, cw.side ? "Side " + cw.side : null, (cw.sp || 0) + " SP"].filter(Boolean).join(" · ");
        var block = el("div.ps-invitem", null, [
          el("div.ps-invhead", null, [el("span.ps-invname", { text: cw.name || cw.base || "Chrome" }), el("span.ps-invmeta", { text: meta })])
        ]);
        if (cw.base && cw.base !== cw.name) block.appendChild(el("div.ps-invstat", { text: cw.base }));
        var cwDesc = eng.cyberDesc ? eng.cyberDesc(cw) : cw.desc;
        var cwEffect = eng.cyberEffect ? eng.cyberEffect(cw) : cw.effect;
        if (cwDesc) block.appendChild(el("div.ps-invdesc", { text: cwDesc }));
        if (cwEffect) block.appendChild(el("div.ps-invkv", null, [el("span.ps-fl", { text: "Effect" }), el("span.ps-invkv-v", { text: cwEffect })]));
        // the Handbook's "Prerequisite For" spec line (the Datajack), read live from the catalog like the Effect
        // above: a saved implant carries no catalog prose, so cw.prereqFor is never the source
        var cwDef = eng.cyberDef ? eng.cyberDef(cw) : null;
        if (cwDef && cwDef.prereqFor) block.appendChild(el("div.ps-invkv", null, [el("span.ps-fl", { text: "Prerequisite For", style: { flex: "0 0 auto", whiteSpace: "nowrap" } }), el("span.ps-invkv-v", { text: cwDef.prereqFor })]));
        // the tier rider amends the effect above, so it prints with it or the sheet states the wrong rule
        var cwTier = eng.cyberTierNote ? eng.cyberTierNote(cw.key, cw.tier) : "";
        if (cwTier) block.appendChild(el("div.ps-invkv", null, [el("span.ps-fl", { text: "Tier" }), el("span.ps-invkv-v", { text: cwTier })]));
        // scaled to the piece's tier (+1 Brandware, +2 Blackware, none at Streetware), the same figure the attributes carry
        var cwEnh = eng.cyberEnhLabel ? eng.cyberEnhLabel(cw) : cw.enhancement;
        if (cwEnh && cwEnh !== "None") block.appendChild(el("div.ps-invkv", null, [el("span.ps-fl", { text: "Enhance" }), el("span.ps-invkv-v", { text: cwEnh })]));
        out.push(block);
      });
    });
    return el("div", null, out);
  }
  function strainStageCount() { return ((EN.flow && EN.flow.strainTrack) || []).length || 5; }
  function flowSystem(ch, d) {
    var f = d.flow; if (!f) return null;
    var out = [sect("Flow Reservoir", f.attributeName + " · Overdraw at 0 FP")];
    out.push(el("div.ps-statrow", null, [
      stat("FP MAX", f.max, "(Cal x3) + mod"),
      stat("FLOW SAVE DC", f.dc, "enemy saves"),
      stat("FLOW ATK", sgn(f.attackBonus), "d20 + this"),
      // the Strain Track has five Stages (Ripple to Collapse), read off the data, not six
      stat("STRAIN", "0 to " + strainStageCount(), "track in play")
    ]));
    out.push(el("div.ps-surv-row", { style: { marginTop: "4px" } }, [el("span.ps-fl", { text: "FP NOW" }), el("span.ps-box.ps-write") , el("span.ps-fl", { text: "STRAIN" }), pips(eng.strainOf ? eng.strainOf(ch) : 0, strainStageCount(), "dot")]));
    out.push(sect("Known Resonances", "Kinetic · Thermal · EM · Visceral · Spatial · Cognitive · Temporal"));
    var res = el("div.ps-rep"); for (var i = 0; i < 5; i++) res.appendChild(writeLine("")); out.push(res);
    out.push(el("div.ps-grid2", null, [pblock("Counter Flow", null, false), pblock("Static Zones", null, false)]));
    out.push(note("Invocation = Resonance + Intent + Delivery + Force + Duration. Spend FP; Overdraw costs 1d4 Vitality per FP and calls for a Breakflow Check."));
    return el("div", null, out);
  }
  function gridSystem(ch, d) {
    var g = d.grid; if (!g) return null;
    if (g.userType !== "Power User" && !(ch.grid && ch.grid.deckType)) return null;
    var deck = g.deck;
    var out = [sect("#GRID Rig", g.userType)];
    out.push(el("div.ps-statrow", null, [
      stat("CIPHER ATK", sgn(g.effectiveAttack), "vs Security"),
      stat("SAVE DC", g.effectiveSaveDC, "node saves"),
      // the same caption the #GRID tab builds, so it adds up to the number (TAL-02)
      stat("LINKS", g.unlimitedLinks ? "no cap" : g.maxLinks, g.unlimitedLinks ? "SysAdmin"
        : (g.isCodebreaker ? "2 x Caliber" : g.isSourcerer ? "Caliber" : "Standard User")
          + (g.modLinks ? " +" + g.modLinks : "") + (g.linkBonus ? " +" + g.linkBonus + " Parallel Processing" : "")),
      stat("STABILITY", "DC " + g.stabilityDcBase, "or half dmg")
    ]));
    out.push(el("div.ps-row", null, [
      field("Smartdeck / Buddy", deck ? deck.tier + (deck.type === "buddy" ? " Buddy" : " Deck") : "-", { style: { flex: "2 1 0" } }),
      field("Device", deck ? sgn(deck.deviceBonus) : "-", { style: { flex: "0 0 54px" } }),
      field("Integrity", deck ? deck.maxIntegrity : "-", { style: { flex: "0 0 54px" } }),
      field("Bandwidth", g.bandwidthMax != null ? g.bandwidthMax : "-", { style: { flex: "0 0 70px" } })
    ]));
    if (deck && deck.traits && deck.traits.length) out.push(el("div.ps-chiprow", null, deck.traits.map(function (t) { return chip(t); })));
    if (deck && (deck.mods || []).length) {
      // the live deck's own loadout, derived; deckMods is keyed by entry now
      var mods = (EN.grid.mods || []).filter(function (m) { return deck.mods.indexOf(m.key) !== -1; });
      out.push(el("div.ps-chiprow", null, mods.map(function (m) { return chip(m.name, ".ps-chip-box"); })));
    }
    out.push(sect("Repertoire", "cipher · CX · cost"));
    // A1, 29 October: the Ciphers known, from the same source as the #PRINT review, then write-in lines
    var gear = EN.builder && EN.builder.classGear ? EN.builder.classGear(ch, d) : null;
    var rep = el("div.ps-rep"), n = 0;
    ((gear && gear.ciphers) || []).forEach(function (c) {
      rep.appendChild(el("div.ps-wl.ps-rep-cipher", null, [el("span.ps-fv", { text: c.name + (c.start ? " (starting)" : "") }), el("span.ps-wl-line"),
        el("span.ps-fv", { text: "CX " + c.cx + " · " + c.bw + " BW" })])); n++;
    });
    if (gear && gear.suite && gear.suite.length) {
      rep.appendChild(el("div.ps-wl.ps-rep-suite", null, [el("span.ps-fv", { text: "Off the rack: " + gear.suite.join(", ") }), el("span.ps-wl-line"),
        el("span.ps-fv", { text: "CX 0 · free" })])); n++;
    }
    for (; n < 8; n++) rep.appendChild(writeLine(""));
    out.push(rep);
    return el("div", null, out);
  }
  // A1: the Stitcher's Trauma Rig, beside the Triage Protocols the abilities page already lists
  function rigSystem(ch, d) {
    var gear = EN.builder && EN.builder.classGear ? EN.builder.classGear(ch, d) : null;
    if (!gear || gear.cls !== "stitcher" || !gear.rig) return null;
    var r = gear.rig;
    return el("div.ps-rig", null, [
      sect("Triage Rig", r.state === "live" ? "worn" : (r.state === "owned" ? "owned, not worn" : "comes with your starting kit")),
      el("div.ps-row", null, [
        field("Rig", r.name, { style: { flex: "3 1 0" } }),
        field("Tier", r.tier, { style: { flex: "0 0 54px" } }),
        field("Integrity", r.integrity, { style: { flex: "0 0 54px" } }),
        field("Output", sgn(r.outputBonus || 0), { style: { flex: "0 0 54px" } })
      ]),
      gear.protocols && gear.protocols.length ? note("Triage Protocols known: " + gear.protocols.map(function (p) { return p.name; }).join(", ") + ".") : null
    ]);
  }
  function systems(ch, d) {
    var blocks = [];
    var flow = flowSystem(ch, d); if (flow) blocks.push(flow);
    var installed = (eng.installedCyberware ? eng.installedCyberware(ch) : (ch.cyberware || []));
    if (installed.length) { if (blocks.length) blocks.push(el("div.ps-rule.ps-faint")); blocks.push(chromeBlock(ch, d)); }
    var grid = gridSystem(ch, d); if (grid) { if (blocks.length) blocks.push(el("div.ps-rule.ps-faint")); blocks.push(grid); }
    var rig = rigSystem(ch, d); if (rig) { if (blocks.length) blocks.push(el("div.ps-rule.ps-faint")); blocks.push(rig); }
    if (!blocks.length) return null;   // build uses no systems - omit the page
    return page("SYSTEMS", "05 · SYSTEMS", ch, blocks);
  }

  /* ---- overlay control ---- */
  function close() { var o = document.getElementById("print-overlay"); if (o) o.parentNode.removeChild(o); document.removeEventListener("keydown", onKey); }
  function onKey(e) { if (e.key === "Escape") close(); }
  function open() {
    var ch = store.active();
    if (!ch) { EN.ui.toast("No #PRINT on file."); return; }
    // a locked Freelancer would print wrong numbers: its pack is not loaded here (js/store.js)
    if (ch.meta && store.isLocked && store.isLocked(ch.meta.id)) { EN.ui.toast("Print and PDF are off for this Freelancer until the Freelancer's Companion loads."); return; }
    close();
    var d = eng.derive(ch);
    var pages = [frontSheet(ch, d), talentsLineage(ch, d), gearHoldings(ch, d), profile(ch, d), systems(ch, d)].filter(Boolean);
    var bar = el("div.print-bar", null, [
      el("span.print-bar-t", { text: "⎙ HARDCOPY PREVIEW" }),
      el("span.print-bar-s", { text: (ch.name || "Unnamed") + " · " + pages.length + " pages · Letter" }),
      el("span", { style: { flex: 1 } }),
      el("button.btn.sm.primary", { onclick: function () { window.print(); } }, "⎙ PRINT / SAVE PDF"),
      el("button.btn.sm", { onclick: function () { EN.pdfExport.download(store.active()); } }, "✎ FILLABLE PDF"),
      el("button.btn.sm", { onclick: close }, "✕ CLOSE")
    ]);
    var ov = el("div#print-overlay", null, [bar, el("div.print-scroll", null, pages)]);
    document.body.appendChild(ov);
    document.addEventListener("keydown", onKey);
  }

  return { open: open, close: close };
})();
