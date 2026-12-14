/* ===========================================================================
   ELYSIUM NIGHTS · Codex chapter: The Flow
   The Flow rules in full, for both desktops, rendered from EN.flow (app/data/flow.js),
   which is also what the Flow tab's tools read. Before this chapter the only home of
   these rules was the Flow tab's reference panel, which draws for an attuned Shaper
   alone, so a GM or an Unattuned player could never read Strain, Overdraw, Breakflow
   or Ritual Recovery. The tab now keeps its working tools and links here.
     flow: "The Flow", order 70, audience "both", panel ids "fl-"
   The Basics keeps its primer (bx-flow); this chapter is the full text. Panel
   fl-advanced (Advanced Techniques) is EN.flow.advancedTechniques, the Handbook's Resonance
   Synthesis and Master Forging pairs. Nothing is
   written here that the data does not say: every rule line is a field of EN.flow
   (or EN.basics.flow.check, the one Flow Attribute Check text), and the only words of
   this file's own are headings and the small pointers between panels. The rule text
   is trimmed to what a player acts on; worked examples are left out.
   The API is documented in the header of app/js/codex.js.
   =========================================================================== */
window.EN = window.EN || {};

(function () {
  if (!EN.codexView || !EN.codexView.register) return;
  var CV = EN.codexView;

  function F() { return EN.flow || null; }
  function has(field) { return function () { var f = F(); return !!(f && f[field]); }; }
  function byKey(list, key) { return (list || []).filter(function (x) { return x.key === key; })[0] || null; }
  // the subclass a Unique Resonance belongs to, by its own name ("The Sourcerer")
  function subclassName(key) {
    var cls = (EN.classes || {}).shaper || {}, sc = (cls.subclasses || []).filter(function (s) { return s.key === key; })[0];
    return (sc && sc.name) || key;
  }
  EN.codexView.register({ id: "flow", title: "The Flow", order: 70, audience: "both", panels: [

    /* ---- 1 · the words and the three numbers -------------------------------- */
    { id: "fl-core", title: "Core Concepts & Formulas", tag: "RESERVOIR · ATTACK · SAVE DC", order: 10, when: has("coreConcepts"), build: function (ctx, K) {
      var f = F(), B = (EN.basics || {}).flow;
      var extra = { "Reservoir": f.reservoirFormula };
      return [
        K.subTitle("Core Concepts"),
        K.el("div", null, f.coreConcepts.map(function (c) { return K.ruleBlock(c.term, c.text, extra[c.term] || null); })),
        f.unattunedRule ? K.ruleBlock("Unattuned", f.unattunedRule) : null,
        f.clankersRule ? K.ruleBlock("Clankers and the Flow", f.clankersRule) : null,
        K.subTitle("Rolling with the Current"),
        K.ruleBlock("Flow Attack", f.checkNote, f.flowAttackFormula),
        K.ruleBlock("Flow Save DC", f.saveNotation, f.saveDcFormula),
        f.mirrorRule ? K.ruleBlock("The Mirror Rule", f.mirrorRule) : null,
        f.criticals ? K.ruleBlock("Criticals", f.criticals) : null,
        // the one Flow Attribute Check text, the Basics primer's own
        B && B.check ? K.ruleBlock("Flow Attribute Check", B.check, f.flowAttackFormula) : null
      ];
    } },

    /* ---- 2 · the Order of Shaping ------------------------------------------- */
    { id: "fl-shaping", title: "The Order of Shaping", tag: "INTENT AND FORCE · DELIVERY · DURATION", order: 20, when: has("costRows"), build: function (ctx, K) {
      var f = F();
      function fp(n) { return n ? "+" + n : "0"; }
      // the two dormant Deliveries' own rules: the last line of the Directed and Focused descriptions
      function lastLine(key) { var b = byKey(f.delivery, key); return b ? String(b.desc).split("\n").pop() : null; }
      var instant = byKey(f.duration, "instant");
      return [
        f.shapingRules ? K.ruleBlock("Shaping", f.shapingRules) : null,
        f.whenToRoll ? K.ruleBlock("When to Roll", f.whenToRoll, null, { conditions: true }) : null,
        K.entry("intent-and-force", "Intent and Force", [
          K.subTitle("1 · Intent and Force"),
          f.costRowsIntro ? K.proseBlock(f.costRowsIntro) : null,
          K.refTable(["Intent and Force", "FP", "What It Does"], f.costRows.map(function (r) {
            return [r.name + (r.minLevel > 1 ? " (Level " + r.minLevel + ")" : ""), fp(r.fp), r.desc];
          }), [0])
        ]),
        K.entry("delivery", "Delivery", [
          K.subTitle("2 · Delivery"),
          f.deliveryIntro ? K.proseBlock(f.deliveryIntro) : null,
          K.refTable(["Delivery", "Band", "Reaches", "Scaling"], f.deliveryTable.map(function (r) {
            return [r.name, r.band + ", " + (r.fp ? "+" + r.fp : "0") + " FP", r.reaches, r.scaling];
          }), [0])
        ]),
        K.entry("duration", "Duration", [
          K.subTitle("3 · Duration"),
          f.durationIntro ? K.proseBlock(f.durationIntro) : null,
          K.refTable(["Duration", "FP", "Lasts", "Upkeep"], f.durationTable.map(function (r) { return [r.name, String(r.fp), r.lasts, r.upkeep]; }), [0])
        ]),
        instant ? K.ruleBlock("Instant", instant.desc) : null,
        K.entry("other-costs", "Other Costs", [
          K.subTitle("Other Costs"),
          K.refTable(["Other Cost", "FP", "Notes"], f.otherCostsTable.map(function (r) { return [r.name, String(r.fp), r.notes]; }), [0])
        ]),
        lastLine("directed") ? K.ruleBlock("Imbue", lastLine("directed").replace(/^Imbue: /, "")) : null,
        lastLine("focused") ? K.ruleBlock("Sigil", lastLine("focused").replace(/^Sigil: /, "")) : null,
        f.precisionShaping ? K.ruleBlock("Precision Shaping", f.precisionShaping.desc, "+" + f.precisionShaping.fp + " FP") : null,
        f.obstructionsRule ? K.ruleBlock("Obstructions", f.obstructionsRule) : null,
        f.scalingNote ? K.ruleBlock("Scaling", f.scalingNote) : null,
        f.zonesRule ? K.ruleBlock("Zones", f.zonesRule) : null,
        f.resonantPatterns ? K.ruleBlock("Resonant Patterns", f.resonantPatterns) : null,
        K.seeAlso("Objects caught in an area:", [["ref-cover/effects-and-objects", "Effects and Objects"]]),
        K.seeAlso("Each Resonance's Empowered Effects:", [["fl-resonances", "Resonances"]]),
        K.seeAlso("Holding an effect past this turn:", [["fl-sustain", "Sustained Effects"]]),
        K.seeAlso("A second Resonance in one Invocation:", [["fl-advanced/layered-force", "Layered Force"]])
      ];
    } },

    /* ---- 3 · the Resonances ---------------------------------------------------
       All of them, the Unique one included and marked as its subclass's: the Flow tab's
       builder lists only the Resonances a character could hold, but a rulebook (and a GM
       facing a Sourcerer) reads the whole list. Each Empowered Effect is a named line, so it
       is an anchor of its own ("fl-resonances/gravity-pin"). */
    { id: "fl-resonances", title: "Resonances", tag: function () { var f = F(); return ((f && f.resonances) || []).length + " RESONANCES"; }, order: 30, when: has("resonances"), build: function (ctx, K) {
      var f = F();
      var out = [];
      if (f.saveNotation) out.push(K.note(f.saveNotation));
      if (f.resonanceUnlockNote) out.push(K.ruleBlock("Resonance Unlocks", f.resonanceUnlockNote));
      if (f.damageChoiceNote) out.push(K.ruleBlock("Two Damage Types", f.damageChoiceNote));
      f.resonances.forEach(function (r) {
        var how = r.resolution === "save"
          ? "Flow Save DC" + (r.saveAttr && r.saveAttr !== "varies" ? " (" + r.saveAttr + ")" : "")
          : "Flow Attack vs Defense";
        var lines = [r.plain + " Focus: " + r.focus + ". Resolves with a " + how + "."];
        [r.damageNote, r.armorNote, r.targeting, r.stabilityNote, r.ruleNote, r.special].forEach(function (t) { if (t) lines.push(t); });
        lines.push("Base: " + r.base);
        if ((r.empowered || []).length) {
          lines.push("Empowered Effects:");
          r.empowered.forEach(function (e) { lines.push("- " + e.name + (e.unlock ? " (Level " + e.unlock + ")" : "") + ": " + (e.sustain ? "Sustainable. " : "") + e.text); });
        }
        var extra = "L" + r.unlock + (r.unique ? " · UNIQUE: " + subclassName(r.unique).toUpperCase() : "") + " · " + r.damage;
        out.push(K.ruleBlock(r.name, lines.join("\n"), extra, { conditions: true }));
      });
      return out;
    } },

    /* ---- 4 · Sustain ---------------------------------------------------------- */
    { id: "fl-sustain", title: "Sustained Effects", tag: "UPKEEP · CAPACITY · COMPATIBILITY", order: 40, when: has("sustainCompat"), build: function (ctx, K) {
      var f = F(), sus = byKey(f.duration, "sustain"), fd = f.focusDisruption;
      return [
        sus ? K.ruleBlock("Sustain", sus.desc, "+1 FP / MINUTE") : null,
        f.sustainCapacity ? K.ruleBlock("Sustain Capacity", f.sustainCapacity, null, { conditions: true }) : null,
        f.shakingItOff ? K.ruleBlock("Shaking It Off", f.shakingItOff, null, { conditions: true }) : null,
        f.conditionDuration ? K.ruleBlock("Condition Durations", f.conditionDuration, null, { conditions: true }) : null,
        fd ? K.ruleBlock("Focus Disruption", fd.text, fd.save) : null,
        K.entry("sustain-compatibility", "Sustain Compatibility", [
          K.subTitle("Sustain Compatibility"),
          K.refTable(["Resonance", "Empowered Effect", "Sustain", "Notes"], f.sustainCompat.map(function (s) {
            return [s.resonance, s.effect, s.allowed ? "Yes" : "No", s.notes];
          }), [1, 2])
        ])
      ];
    } },

    /* ---- 5 · the Strain track ------------------------------------------------- */
    { id: "fl-strain", title: "The Strain Track", tag: "FIVE STAGES", order: 50, when: has("strainTrack"), build: function (ctx, K) {
      var f = F();
      return [
        K.entry("strain-stages", "Strain Stages", [
          f.strainNote ? K.proseBlock(f.strainNote) : null,
          K.refTable(["Stage", "Name", "Symptoms", "Effect"], f.strainTrack.map(function (s) { return [String(s.stage), s.name, s.symptoms || "", s.penalty]; }), [0, 1])
        ]),
        K.seeAlso("How Strain builds:", [["fl-overdraw/strain", "Strain"], ["fl-overdraw/backlash", "Backlash"]]),
        K.seeAlso("Clearing it:", [["fl-recovery", "Ritual Recovery"], ["fl-breakflow/breakflow-restoration", "Breakflow Restoration"]]),
        K.seeAlso("The condition:", [["ref-conds/strain", "Strain"]])
      ];
    } },

    /* ---- 6 · Overdraw ----------------------------------------------------------- */
    { id: "fl-overdraw", title: "Overdraw", tag: "PAST AN EMPTY RESERVOIR", order: 60, when: has("overdraw"), build: function (ctx, K) {
      var o = F().overdraw;
      return [
        K.ruleBlock("Vitality Loss", o.vitalityLoss),
        K.ruleBlock("Strain", o.strain),
        /* Backlash: a failed Flow check against something that pushes back. The Cleansing Project is
           the usual case (its table sends Backlash to the Lead Shaper), so Anomaly links there */
        o.backlash ? K.ruleBlock("Backlash", o.backlash, null, { terms: { "Anomaly": "fl-dist-cleanse/the-cleansing-project" } }) : null,
        K.seeAlso("What each Stage does:", [["fl-strain", "The Strain Track"]])
      ];
    } },

    /* ---- 7 · Breakflow and coming back from it ---------------------------------- */
    { id: "fl-breakflow", title: "Breakflow & Restoration", tag: "SEVERED FROM THE CURRENT", order: 70, when: has("breakflow"), build: function (ctx, K) {
      var f = F(), b = f.breakflow, r = f.breakflowRestoration;
      return [
        b.triggers ? K.ruleBlock("Triggers", b.triggers) : null,
        K.ruleBlock("Breakflow Check", b.check, "DC " + b.dcFormula),
        K.ruleBlock("In Breakflow", b.onFailure, null, { conditions: true }),
        // the two routes are named lines, so each is an anchor of its own (full-restoration, rough-restoration)
        r ? K.ruleBlock("Breakflow Restoration", r.intro + "\n- " + r.full + "\n- " + r.rough) : null,
        // the Handbook's Disturbed Ground run-in follows Rough Restoration, so point at it from here (both desktops)
        K.seeAlso("In a Flow Disturbance:", [["fl-dist/disturbed-ground", "Disturbed Ground"]]),
        K.seeAlso("The condition:", [["ref-conds/breakflow", "Breakflow"]])
      ];
    } },

    /* ---- 8 · Ritual Recovery ---------------------------------------------------- */
    { id: "fl-recovery", title: "Ritual Recovery", tag: "ONCE PER 24 HOURS", order: 80, when: has("ritualRecovery"), build: function (ctx, K) {
      var rr = F().ritualRecovery;
      return [
        K.ruleBlock("The Ritual", rr.note),
        K.entry("time-and-snag-dice", "Time and Snag Dice by Stage", [
          K.subTitle("Time and Snag Dice by Stage"),
          K.refTable(["Stage", "Time per Stage", "Snag Dice"], rr.byStage.map(function (s) { return [s.stage + " · " + s.name, s.time, String(s.snag)]; }), [0])
        ]),
        K.entry("outcomes", "Outcomes", [
          K.subTitle("Outcomes"),
          K.refTable(["Margin", "Result", "Effect"], rr.outcomes.map(function (o) { return [o.margin, o.result, o.text]; }), [0, 1])
        ]),
        rr.cooperative ? K.ruleBlock("Cooperative Recovery", rr.cooperative) : null,
        K.seeAlso("Out of Breakflow:", [["fl-breakflow/breakflow-restoration", "Breakflow Restoration"]])
      ];
    } },

    /* ---- 8b · Advanced Techniques --------------------------------------------------
       The Handbook's "Master Forging and Advanced Techniques" (PHB:8800-8890), after The Ritual
       of Alignment. Two groups the Shaper unlocks, a group heading over each pair, and one entry
       per technique ("fl-advanced/flow-linking"). The Shaper's Resonance Synthesis and Master
       Forging features name them, and those names link here through the terms below. */
    { id: "fl-advanced", title: "Advanced Techniques", tag: "RESONANCE SYNTHESIS · LAYERED FORCE · MASTER FORGING", order: 85, when: has("advancedTechniques"), build: function (ctx, K) {
      var out = [];
      F().advancedTechniques.forEach(function (g) {
        out.push(K.subTitle(g.levelLabel + ": " + g.name));
        g.techniques.forEach(function (t) {
          out.push(K.ruleBlock(t.name, t.text, (g.levelLabel + " · " + t.cost).toUpperCase()));
        });
      });
      out.push(K.seeAlso("The FP they spend and the Strain they can cost:", [["fl-overdraw", "Overdraw"], ["fl-strain", "The Strain Track"]]));
      return out;
    } }
  ] });

  /* Pointer terms: the names the data, the conditions and the class text use for these
     panels. The chapter title "The Flow" and the panel titles link on their own; these are
     the other spellings ("the Flow chapter" in the Breakflow condition, "Breakflow Check"
     in the Strain track). Strain and Breakflow on their own stay the conditions' words. */
  CV.terms({
    "Flow chapter": "fl-core",
    "Clankers and The Flow": "fl-core/clankers-and-the-flow",
    "Order of Shaping": "fl-shaping",
    "Free-Shaping": "fl-shaping",
    "Precision Shaping": "fl-shaping/precision-shaping",
    "Layered Force": "fl-advanced/layered-force",
    "Empowered Pair": "fl-shaping/intent-and-force",
    "Intent and Force": "fl-shaping/intent-and-force",
    "Flow Attribute Check": "fl-core/flow-attribute-check",
    "Sustain Compatibility": "fl-sustain/sustain-compatibility",
    "Focus Disruption": "fl-sustain/focus-disruption",
    "Strain track": "fl-strain",
    "Strain Track": "fl-strain",
    "Breakflow Check": "fl-breakflow/breakflow-check",
    "Breakflow Checks": "fl-breakflow/breakflow-check",
    "Breakflow Restoration": "fl-breakflow/breakflow-restoration",
    "Rough Restoration": "fl-breakflow/rough-restoration",
    /* the Shaper's two Advanced Technique features and the four techniques they unlock (the panel
       title "Advanced Techniques" links on its own); the two group names have no entry of their
       own, so they open the panel, where each is a heading over its pair */
    "Resonance Synthesis": "fl-advanced",
    "Master Forging": "fl-advanced",
    "Flow Linking": "fl-advanced/flow-linking",
    "Resonance Amplification": "fl-advanced/resonance-amplification",
    "Cooperative Channeling": "fl-advanced/cooperative-channeling",
    "Sustained Fields": "fl-advanced/sustained-fields",
    "Sustained Field": "fl-advanced/sustained-fields"
  });

  /* ===========================================================================
     FLOW DISTURBANCES (Codex Phase 2): the Anomalies, Severity, detection, the
     Cleansing Project, Counter Flow, the Focal Anchor and repairing a Null Scar,
     rendered from EN.flow.disturbances (app/data/flow.js, which names its source
     lines in the book). Five panels for both desktops and one for the Admin
     desktop (Placing an Anomaly), which reads the GM's own data: the Breakflow
     Bleed Set Piece (EN.gmBook.hazards), a GM site that sends a reader here.
       fl-dist          Flow Disturbances (core concepts, the six Anomalies). The Handbook prints
                        no Core Concepts or Gameplay Summary here, so the app keeps both and tags
                        them APP SUMMARY (author ruling 10); the Clankers line is no longer drawn.
       fl-dist-detect   Detecting and Analyzing
       fl-dist-cleanse  Cleansing & Counter Flow (with the Ritual Chorus)
       fl-dist-anchor   Inside a Null Scar: The Focal Anchor
       fl-dist-repair   Repairing a Null Scar
       fl-dist-gm       Placing an Anomaly (audience gm)
     The words are the data's; this file adds only headings, chip text and the
     small pointers between panels.
     =========================================================================== */
  function D() { var f = F(); return (f && f.disturbances) || null; }
  function hasD(field) { return function () { var d = D(); return !!(d && d[field]); }; }
  // "- Name: text" lines, so each item is a named line (an anchor of its own)
  function named(list, nameKey) {
    return (list || []).map(function (x) { return "- " + x[nameKey || "name"] + ": " + x.text; }).join("\n");
  }
  function paras(arr, K) { return (arr || []).map(function (t) { return K.proseBlock(t); }); }
  function outcomeTable(K, rows) {
    return K.refTable(["Margin", "Result", "Progress"], rows.map(function (o) { return [o.margin, o.result, o.text]; }), [0, 1]);
  }
  // the GM's own data, for the Admin-only panel
  function gmBleed() {
    var H = EN.gmBook && EN.gmBook.hazards, items = (H && H.setPieces && H.setPieces.items) || [];
    return byKey(items, "bleed");
  }

  /* MOVED TO THE GAME MASTER'S TOOLKIT (2026-10-16 handoff, section 8): Repairing a Null
     Scar (the Reconstruction Ritual and the Scar Size table, fl-dist-repair) is an audience
     "gm" panel, and the GM advice paragraphs inline in the player panels render on the Admin
     desktop only, as plain prose or as run-in cards with no GM label (batches 44 to 50). The
     Freelancer desktop names no pointer to fl-dist-repair, so no label is left behind as dead text. */
  function admin(ctx) { return !!(ctx && ctx.portal === "admin"); }
  // the tag for a block the app keeps although the Handbook doesn't print it (author ruling 10, 19 October 2026)
  var APP_SUMMARY = "APP SUMMARY";

  CV.addPanels("flow", [

    /* ---- 9 · the Anomalies -------------------------------------------------- */
    { id: "fl-dist", title: "Flow Disturbances", tag: "ANOMALIES · SEVERITY 1 TO 5", order: 90, when: hasD("classifications"), build: function (ctx, K) {
      var d = D();
      return [
        K.proseBlock(d.intro),
        K.subTitle("Core Concepts"),
        /* the Handbook prints no Core Concepts here (PHB:8893-8959 goes from the intro to the
           classifications), so these stay as the app's own summary and say so on each entry
           (author ruling 10): the tag travels with an entry into a peek or a link */
        d.coreConcepts.map(function (c) { return K.ruleBlock(c.term, c.text, APP_SUMMARY); }),
        K.subTitle("Anomaly Classifications"),
        d.classifications.map(function (a) { return K.ruleBlock(a.name, a.effect); }),
        // the Null Scar Severity table (13 Dec 2026 books): Severity 1 to 5, and the Flow-rich Severity 0 line
        d.severityTable ? K.entry("null-scar-severity", "Null Scar Severity", [
          K.subTitle("Null Scar Severity"),
          K.proseBlock(d.severityTable.intro),
          K.refTable(d.severityTable.columns, d.severityTable.rows.map(function (r) {
            return [r.severity + " · " + r.name, r.looks, String(r.progress), String(r.snag), String(r.dc)];
          }), [0]),
          K.proseBlock(d.severityTable.flowRich)
        ]) : null,
        // the Handbook's run-in under Rough Restoration, a player rule, so both desktops; the tag names that section (no GM label)
        d.disturbedGround ? K.ruleBlock("Disturbed Ground", d.disturbedGround, "BREAKFLOW RESTORATION") : null,
        K.seeAlso("A Flow-rich area is Anomaly Severity 0:", [["fl-breakflow/full-restoration", "Full Restoration"], ["fl-recovery", "Ritual Recovery"]]),
        K.seeAlso("Finding and clearing one:", [["fl-dist-detect", "Detecting and Analyzing"], ["fl-dist-cleanse", "Cleansing & Counter Flow"]]),
        K.seeAlso("Inside a Null Scar:", [["fl-dist-anchor", "The Focal Anchor"]].concat(admin(ctx) ? [["fl-dist-repair", "Repairing a Null Scar"]] : []))
      ];
    } },

    /* ---- 10 · finding one ---------------------------------------------------- */
    { id: "fl-dist-detect", title: "Detecting and Analyzing", tag: "PASSIVE · ACTIVE · MEDITATION", order: 100, when: hasD("detection"), build: function (ctx, K) {
      var t = D().detection;
      return [
        K.proseBlock(t.intro),
        t.methods.map(function (m) { return K.ruleBlock(m.name, m.text, m.mode.toUpperCase()); }),
        K.seeAlso("What the Severity sets:", [["fl-dist-cleanse/the-cleansing-project", "The Cleansing Project"], ["fl-dist-cleanse/counter-flow", "Counter Flow"]])
      ];
    } },

    /* ---- 11 · clearing one ---------------------------------------------------- */
    { id: "fl-dist-cleanse", title: "Cleansing & Counter Flow", tag: "PROJECT · d20 · RITUAL CHORUS", order: 110, when: hasD("cleansing"), build: function (ctx, K) {
      var d = D(), c = d.cleansing, cf = d.counterFlow;
      return [
        K.subTitle("Cleansing and Repair"),
        K.proseBlock(c.intro),
        K.ruleBlock("The Cleansing Project", c.project + "\n" + named(c.rules), "DICE POOL"),
        K.entry("resolving-cleansing-intervals", "Resolving Cleansing Intervals", [
          K.subTitle("Resolving Cleansing Intervals"),
          K.proseBlock(c.intervals),
          outcomeTable(K, c.outcomes),
          K.proseBlock(c.complete)
        ]),
        cf ? K.ruleBlock("Counter Flow", cf.intro + "\n" + named(cf.rules), "d20 METHOD") : null,
        d.ritualChorus ? K.ruleBlock("Ritual Chorus", d.ritualChorus) : null,
        // the Toolkit's Anomalies at the Table: each run-in is its own card, Admin only (no wrapper, no GM label)
        admin(ctx) ? (d.gmGuidance || []).map(function (g) { return K.ruleBlock(g.label, g.text); }) : null,
        // not printed in the Handbook either, so the app's summary carries the same tag as the Core Concepts
        (d.summary || []).length ? K.ruleBlock("Gameplay Summary", named(d.summary, "label"), APP_SUMMARY) : null,
        K.seeAlso("The Strain it costs:", [["fl-strain", "The Strain Track"], ["fl-overdraw/backlash", "Backlash"], ["fl-recovery", "Ritual Recovery"]]),
        K.seeAlso("How a Dice Pool runs:", [["rz-pool", "Dice Pools"], ["rz-margin", "Success Margin & Consequence"]])
      ];
    } },

    /* ---- 12 · the Focal Anchor ------------------------------------------------- */
    { id: "fl-dist-anchor", title: "Inside a Null Scar: The Focal Anchor", tag: "DEFENSE 14 · VITALITY 15 × SEVERITY", order: 120, when: hasD("focalAnchor"), build: function (ctx, K) {
      var d = D(), fa = d.focalAnchor, id = fa.identify, de = fa.destroy;
      return [
        paras(fa.intro, K),
        K.ruleBlock("Identifying the Anchor", id.text + "\n- DC: " + id.dc + "\n- On Success: " + id.onSuccess, "ACTION"),
        K.ruleBlock("Destroying the Anchor", de.text + "\n- Defense: " + de.defense + "\n- Vitality: " + de.vitality + "\n- Immunities: " + de.immunities),
        K.ruleBlock("When the Anchor Falls", fa.falls.text + "\n" + K.bullets(fa.falls.effects)),
        K.proseBlock(fa.closing),
        // the Toolkit's Anomalies paragraph (Breakflow and Strain), Admin only, plain prose (no label, no box)
        admin(ctx) && d.nullScarGuidance ? K.proseBlock(d.nullScarGuidance) : null,
        admin(ctx) ? K.seeAlso("Making it permanent:", [["fl-dist-repair", "Repairing a Null Scar"]]) : null,
        K.seeAlso("The Anomaly itself:", [["fl-dist/null-scar", "Null Scar"]])
      ];
    } },

    /* ---- 13 · repairing a Null Scar ---------------------------------------------- */
    { id: "fl-dist-repair", title: "Repairing a Null Scar", tag: "THE RECONSTRUCTION RITUAL", audience: "gm", order: 130, when: hasD("repair"), build: function (ctx, K) {
      var r = D().repair;
      return [
        paras(r.intro, K),
        K.ruleBlock("Establishing Anchors", r.anchors.text + "\n- Mechanics: " + r.anchors.mechanics + "\n- Failure: " + r.anchors.failure, "d20 METHOD"),
        K.ruleBlock("The Reconstruction Ritual", r.ritual.text),
        K.ruleBlock("The Null Scar Project", named(r.ritual.rules), "DICE POOL"),
        K.entry("scar-size", "Scar Size", [
          K.subTitle("Scar Size"),
          K.refTable(["Scar Size", "Target Progress", "Residual Severity (on Completion)"], r.sizes.map(function (s) {
            return [s.size + " (" + s.scale + ")", String(s.target), s.residual];
          }), [0])
        ]),
        K.entry("resolving-null-intervals", "Resolving Null Intervals", [
          K.subTitle("Resolving Null Intervals"),
          K.proseBlock(r.intervals),
          outcomeTable(K, r.outcomes)
        ]),
        K.subTitle("Outcome and Aftermath"),
        K.ruleBlock("On Completion", K.bullets(r.completion), "TARGET PROGRESS REACHED"),
        K.ruleBlock("On Ritual Collapse", K.bullets(r.collapse), "CRITICAL FAILURE"),
        // the Toolkit's Running the Repair: each run-in is its own card (no wrapper, no GM label, no new heading)
        (r.gmGuidance || []).map(function (g) { return K.ruleBlock(g.label, g.text); }),
        K.seeAlso("A window, not a repair:", [["fl-dist-anchor", "The Focal Anchor"]])
      ];
    } },

    /* ---- 14 · the GM's side: where the book puts one ---------------------------
       Admin only. Nothing here is new text: the Set Piece is the GM data's own copy,
       shown here because it sends its reader to this chapter for the rules. */
    { id: "fl-dist-gm", title: "Placing an Anomaly", tag: "SET PIECE", audience: "gm", order: 140,
      when: function () { return !!(D() && gmBleed()); },
      build: function (ctx, K) {
        var sp = gmBleed();
        if (!sp) return [];
        return [
          K.ruleBlock(sp.name, sp.text, "SET PIECE · GRADE " + sp.grade),
          K.seeAlso("An Incursion's object anchor runs as a Focal Anchor:", [["gms-incursion/the-anchor", "The anchor"], ["fl-dist-anchor", "The Focal Anchor"]]),
          K.seeAlso("Pricing and running it as a hazard:", [["gmh-pricing", "Pricing Hazards"], ["gmh-count", "How Many Hazards"]])
        ];
      } }
  ]);

  /* Pointer terms for the disturbances: the book's names for the Anomalies and the
     procedures, singular and plural, matched in any case. "Flow Disturbances" (also
     the fl-dist panel title) links every citation of the book's section, in the GM
     data, the Bestiary, the gear and the lineages. */
  CV.terms({
    "Flow Disturbances": "fl-dist",
    "Flow Disturbance": "fl-dist",
    "Anomaly Classifications": "fl-dist",
    "Severity Rating": "fl-dist/severity-rating",
    "Anomaly Severity": "fl-dist/severity-rating",
    "Echo Field": "fl-dist/echo-field",
    "Echo Fields": "fl-dist/echo-field",
    "Static Zone": "fl-dist/static-zone",
    "Static Zones": "fl-dist/static-zone",
    "Resonant Storm": "fl-dist/resonant-storm",
    "Resonant Storms": "fl-dist/resonant-storm",
    "Corrupted Signature": "fl-dist/corrupted-signature",
    "Flow Parasite": "fl-dist/flow-parasite",
    "Null Scar": "fl-dist/null-scar",
    "Null Scars": "fl-dist/null-scar",
    "Resonance Sense": "fl-dist-detect/resonance-sense",
    "Focused Tuning": "fl-dist-detect/focused-tuning",
    "Echo Listening": "fl-dist-detect/echo-listening",
    "Cleansing Project": "fl-dist-cleanse/the-cleansing-project",
    "Harmonic Realignment Project": "fl-dist-cleanse/the-cleansing-project",
    "Counter Flow": "fl-dist-cleanse/counter-flow",
    "Counter Progress": "fl-dist-cleanse/counter-flow",
    "Ritual Chorus": "fl-dist-cleanse/ritual-chorus",
    "Focal Anchor": "fl-dist-anchor",
    "Reconstruction Ritual": "fl-dist-repair/the-reconstruction-ritual",
    "Anchor Nodes": "fl-dist-repair/establishing-anchors"
  });
})();
