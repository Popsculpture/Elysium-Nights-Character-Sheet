/* ===========================================================================
   ELYSIUM NIGHTS · Codex chapter: Gear & Chrome
   The rules that live inside the gear catalogs, gathered where a reader can
   find them: the trait glossaries, the weapon and ammunition notes, armor and
   shields, customization, crafting and repair, and cybernetics. The CATALOGS
   themselves (every weapon, part, mod and implant) stay in the Inventory;
   this chapter carries only the rules those catalogs are played by.
     gear: "Gear & Chrome", order 90, audience "both", panel ids "gr-"
   Everything below is read out of the data files the Inventory runs on
   (EN.gearCatalog, EN.weaponParts, EN.armorMods, EN.crafting, EN.cyberware),
   so the tab and the Codex can never state different rules. Rule text that
   used to be typed inline in inventory.js was moved into those files first.

   ANCHORS other files use (the promised ones are marked *):
     gr-traits *              the glossary
     gr-traits/<slug(key)> *  a WEAPON trait, keyed as in EN.gearCatalog.weaponTraits
                              ("gr-traits/armor-piercing-x", "gr-traits/full-auto")
     gr-traits/<slug(key)>    an ARMOR or shield trait whose name no weapon trait
                              uses ("gr-traits/bulky", "gr-traits/off-hand")
     gr-traits/armor-<slug>   an armor trait that shares its name with a weapon
                              trait (Light, Wear X): the two are worded differently
                              for a shield, so both get an entry. Concealable, Heavy
                              and Worn have ONE entry, the book's, and an armor chip
                              falls back to it (r7)
     gr-weapons *, gr-armor, gr-custom *, gr-craft *, gr-chrome *
     gr-craft/armor-repair *
   TOOLKIT GEAR (2026-10-16 handoff, section 6; the Player's Handbook gear list rule since
   round 2): the Signature Weapons chapter and the Blackware and Prototype cyberware tiers are
   gear the Player's Handbook doesn't print (the book leaves them to the Game Master's
   Toolkit). The Mystech Armor intro and the Mystech Ammunition note are the Handbook's own
   text (PHB Armor and Defensive Gear; PHB Mystech Ammunition), so both show on both desktops
   since r7. While
   EN.launch.holds.toolkit is on, the Freelancer desktop leaves them out (toolkitOff below);
   the Admin desktop keeps them. Flipping the hold off restores them on both.
   PROJECT TIERS (r5, D4): the Player's Handbook table carries Tier, Target Progress, Required
   Skill Tier and Typical Time Segment; the Difficulty and Examples columns are the GM Toolkit's
   Project Tiers table, so they show on the Admin desktop only (ctx.portal === "admin", which also
   drives the search index and the peek). EN.crafting.tiers keeps both halves whole. The rest of
   the Toolkit's Bench Work follows the same rule (r7): the table's framing line, Common Pairings,
   the missing-kit options and Finish, Flaws, and Upgrades print on Admin only.
   EN.gearCodex.traitAnchor(printed, armorFirst) turns a trait as a catalog
   prints it ("Armor Piercing 2", "Thrown (4/12)", "Wear 12") into its anchor,
   through the one matcher in data/gear_traits.js. The Inventory's trait chips
   use it; any other trait chip can too.
   =========================================================================== */
window.EN = window.EN || {};

(function () {
  if (!EN.codexView || !EN.codexView.register) return;
  var CV = EN.codexView, slug = CV.slug, el = EN.ui.el;

  function G() { return EN.gearCatalog || {}; }
  function weaponTraits() { return G().weaponTraits || null; }
  function armorTraits() { return (G().armor && G().armor.traits) || null; }
  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }

  /* An armor trait's entry slug: its own slug, unless a weapon trait already has that name. */
  function armorSlug(key) { return (own(weaponTraits(), key) ? "armor-" : "") + slug(key); }
  function traitAnchor(printed, armorFirst) {
    var look = G().traitLookup ? G().traitLookup(printed, armorFirst) : null;
    if (!look) return null;
    return "gr-traits/" + (look.armor ? armorSlug(look.key) : slug(look.key));
  }
  EN.gearCodex = { traitAnchor: traitAnchor, armorSlug: armorSlug };

  /* "Weapon Save DC (Melee): whenever..." printed under the heading "Weapon Save DC (Melee)"
     would say its own name twice, so a note that opens with its heading loses that opening. */
  function afterLabel(text, label) {
    text = String(text || "");
    if (text.indexOf(label + ":") !== 0) return text;
    text = text.slice(label.length + 1).trim();
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  function plus(n) { return n > 0 ? "+" + n : String(n); }
  /* True when this desktop leaves a Toolkit block out: the Freelancer desktop, while the
     toolkit hold is on. With a kind and an id it asks EN.launch about that one entry. */
  function toolkitOff(ctx, kind, id) {
    var L = EN.launch;
    if (!L || (ctx && ctx.portal === "admin")) return false;
    if (kind) return typeof L.isToolkit === "function" && !!L.isToolkit(kind, id);
    return !!(L.holds && L.holds.toolkit);
  }

  /* ---- Weapon & Armor Traits ------------------------------------------------ */
  var traitsPanel = { id: "gr-traits", title: "Weapon & Armor Traits", order: 10,
    tag: function () { return (Object.keys(weaponTraits() || {}).length + Object.keys(armorTraits() || {}).length) + " TRAITS"; },
    when: function () { return !!weaponTraits(); },
    build: function (ctx, K) {
      var W = weaponTraits(), A = armorTraits(), kids = [];
      // a glossary reads alphabetically; the data keeps Tracing where Marking used to sit
      kids.push(K.subTitle("Weapon Traits"));
      Object.keys(W).sort(function (a, b) { return a.localeCompare(b); }).forEach(function (k) {
        kids.push(K.ruleBlock(k, W[k], null, { conditions: true }));
      });
      if (A) {
        kids.push(K.subTitle("Armor & Shield Traits"));
        // the book's own order: the armor traits, then the shield traits
        Object.keys(A).forEach(function (k) {
          var shared = own(W, k);
          kids.push(K.ruleBlock(k, A[k], shared ? "on armor and shields" : null, { slug: armorSlug(k), conditions: true }));
        });
      }
      return kids;
    } };

  /* ---- Weapons & Ammunition ----------------------------------------------- */
  var weaponsPanel = { id: "gr-weapons", title: "Weapons & Ammunition", tag: "SAVE DC · RANGE · AMMO", order: 20,
    when: function () { return !!(G().melee || G().ranged || G().ammo); },
    build: function (ctx, K) {
      var g = G(), kids = [];
      if (g.melee && g.melee.saveDcNote) kids.push(K.ruleBlock("Weapon Save DC (Melee)", afterLabel(g.melee.saveDcNote, "Weapon Save DC (Melee)")));
      if (g.ranged && g.ranged.saveDcNote) kids.push(K.ruleBlock("Weapon Save DC (Range)", afterLabel(g.ranged.saveDcNote, "Weapon Save DC (Range)")));
      if (g.ranged && g.ranged.rangeNote) kids.push(K.ruleBlock("Range", g.ranged.rangeNote));
      /* Firing Modes is four traits, defined in the glossary with their ammo costs, so this
         entry is only the way in: one link per mode, never a second copy of the text. */
      var modes = (g.firingModes || []).filter(function (m) { return own(weaponTraits(), m); });
      if (modes.length) {
        var line = el("p");
        modes.forEach(function (m, i) {
          if (i) line.appendChild(document.createTextNode(" · "));
          line.appendChild(K.link("gr-traits/" + slug(m), m));
        });
        /* the book's Weapon Jam rule closes the entry (PHB Gear Traits, Firing Modes) */
        // a Settings switch stays for a table that drops it: off, Firing Modes ends at the mode list
        var jamNote = g.firingModesNote && (!EN.launch || !EN.launch.rule || EN.launch.rule("weaponJam")) ? g.firingModesNote : "";
        var jam = jamNote ? K.linkify(el("p"), jamNote, { conditions: true }) : null;
        var modesIntro = g.firingModesIntro ? K.linkify(el("p"), g.firingModesIntro, { conditions: true }) : null;
        kids.push(K.entry("firing-modes", "Firing Modes", [el("h4", { text: "Firing Modes" }), modesIntro, line, jam],
          { tag: "div.feature", text: (g.firingModesIntro ? g.firingModesIntro + " " : "") + modes.join(", ") + (jamNote ? ". " + jamNote : "") }));
      }
      var am = g.ammo;
      if (am) {
        kids.push(K.subTitle("Ammunition"));
        if (am.trackingNote) kids.push(K.ruleBlock("Tracking Ammunition", am.trackingNote));
        var gi = am.groupIntros || {};
        [["Plentiful", "Plentiful Ammo"], ["Counted", "Counted Ammo"], ["Specialty", "Specialty Ammo"], ["Launcher Shell", "Launcher Shells"]].forEach(function (p) {
          // the Specialty line is the market's too; the spending rules below it are the Codex's
          if (gi[p[0]]) kids.push(K.ruleBlock(p[1], gi[p[0]] + (p[0] === "Specialty" && am.specialtyNote ? "\n" + am.specialtyNote : "")));
        });
        // the Handbook prints the Mystech Ammunition section (PHB 12898, with Backlash), so it shows on
        // both desktops (r7, ruling 11); the Mystech rounds themselves stay held
        if (am.mystechNote) kids.push(K.ruleBlock("Mystech Ammunition", am.mystechNote));
      }
      var sg = g.signature;
      if (sg && sg.usingNote && !toolkitOff(ctx)) {
        kids.push(K.subTitle("Signature Weapons"));
        kids.push(K.ruleBlock("Using a Signature Weapon", sg.usingNote));
      }
      return kids;
    } };

  /* ---- Armor & Shields: the catalog's own intros, which carry rules ------- */
  var armorPanel = { id: "gr-armor", title: "Armor & Shields", tag: "DR · BLOCK · WARD", order: 30,
    when: function () { return !!G().armor; },
    build: function (ctx, K) {
      var A = G().armor, kids = [];
      if (A.intro) kids.push(K.proseBlock(A.intro));
      var gi = A.groupIntros || {};
      // every group intro, the Mystech Armor one included: it is the Handbook's own text (r7)
      Object.keys(gi).forEach(function (k) { if (gi[k]) kids.push(K.ruleBlock(k, gi[k])); });
      return kids;
    } };

  /* ---- Weapon & Armor Customization ---------------------------------------- */
  function WP() { return EN.weaponParts || {}; }
  function AM() { return EN.armorMods || {}; }
  var customPanel = { id: "gr-custom", title: "Weapon & Armor Customization", tag: "PARTS · SLOTS · ARMOR MODS", order: 40,
    when: function () { return !!(EN.weaponParts || EN.armorMods); },
    build: function (ctx, K) {
      var kids = [], wp = WP(), am = AM();
      if (EN.weaponParts) {
        kids.push(K.subTitle("Weapon Parts"));
        if ((wp.slots || []).length) {
          kids.push(K.entry("weapon-slots", "Weapon Slots", [
            el("h4", { text: "Weapon Slots" }),
            (wp.rules || {}).slots ? K.proseBlock(wp.rules.slots) : null,
            K.refTable(["Slot", "Firearm", "Melee", "Bow"], wp.slots.map(function (s) {
              return [s.name + (s.capacity ? " (holds " + s.capacity + ")" : ""), s.firearm || "", s.melee || "", s.bow || ""];
            }), [0])
          ], { tag: "div.feature" }));
        }
        var byGroup = wp.slotCountByGroup || {};
        // the Signature profile goes with the Signature Weapons chapter on the Freelancer side
        var sigOff = toolkitOff(ctx) && !!(EN.launch.toolkit && EN.launch.toolkit.signature);
        var profiles = (wp.profiles || []).filter(function (p) { return p.count != null && !(p.key === "signature" && sigOff); });
        if (Object.keys(byGroup).length || profiles.length) {
          kids.push(K.entry("slot-count", "Slot Count", [
            el("h4", { text: "Slot Count" }),
            (wp.rules || {}).slotCount ? K.proseBlock(wp.rules.slotCount) : null,
            Object.keys(byGroup).length ? K.refTable(["Weapon Type", "Slots"], Object.keys(byGroup).map(function (k) { return [k, String(byGroup[k])]; }), [1]) : null,
            profiles.length ? K.refTable(["Frame Profile", "Slots"], profiles.map(function (p) { return [p.name, String(p.count)]; }), [1]) : null
          ], { tag: "div.feature" }));
        }
        var r = wp.rules || {};
        // the book's "The Utility Exception" paragraph (23 Oct 2026 handoff, section 7): both Utility Parts count against the Slot Count
        if (r.utility) kids.push(K.ruleBlock("The Utility Exception", r.utility));
        if (r.install) kids.push(K.ruleBlock("Installing Parts", r.install));
        if (r.fabrication) kids.push(K.ruleBlock("Fabrication", r.fabrication));
        if (r.legality) kids.push(K.ruleBlock("Part Legality", r.legality));
        if (r.commissions) kids.push(K.ruleBlock("High-Scrutiny Commissions", r.commissions));
        // the Parts' own rules line, "Oomph +1 from hardware" (2026-10-16 handoff)
        if (r.dieStep) kids.push(K.ruleBlock(r.dieStepHead || "Oomph +1 from hardware", r.dieStep));
        if (r.stabilized) kids.push(K.ruleBlock("Stabilized Sources", r.stabilized));
        if (r.flatBonus) kids.push(K.ruleBlock("Flat Bonuses", r.flatBonus));
        if (r.exclusions) kids.push(K.ruleBlock("Mutual Exclusions", r.exclusions));
      }
      if (EN.armorMods) {
        kids.push(K.subTitle("Armor Mods"));
        var ar = am.rules || {};
        if (ar.host) kids.push(K.ruleBlock("Hosting Armor Mods", ar.host));
        if (ar.flatDR) kids.push(K.ruleBlock("Flat DR from Mods", ar.flatDR));
        if (ar.resistance) kids.push(K.ruleBlock("Resistance from Mods", ar.resistance));
        if (ar.legality) kids.push(K.ruleBlock("Mod Legality", ar.legality));
        // the Handbook's Mystech Augments intro and its "Flow gear" rule: both desktops (r7)
        var myc = (am.categories || []).filter(function (c) { return c.key === "mystech"; })[0];
        if (myc && myc.blurb) kids.push(K.ruleBlock("Mystech Augments", myc.blurb));
        if (ar.mystech) kids.push(K.ruleBlock("Mystech Mods", ar.mystech));
      }
      if (kids.length && CV.has("ref-vehicles/how-vehicle-mods-work")) {
        kids.push(el("p", { style: { margin: "6px 0 0", fontSize: "12.5px", fontStyle: "italic", color: "var(--text3)" } },
          ["Vehicle Mods: ", K.link("ref-vehicles/how-vehicle-mods-work", "How Vehicle Mods Work"), ", under Vehicles."]));
      }
      return kids;
    } };

  /* ---- Crafting & Repair ------------------------------------------------------ */
  function CR() { return EN.crafting || {}; }
  /* Which Dice Pool margins land on each Work Interval outcome, read off the bench's own
     marginToOutcomeKey so the table is the rule the Fabrication bench actually runs. */
  function marginBands() {
    var f = CR().marginToOutcomeKey;
    if (typeof f !== "function") return {};
    var LO = -10, HI = 10, out = {}, run = null;
    function close() {
      if (!run) return;
      out[run.key] = run.lo === LO ? plus(run.hi) + " or less" : run.hi === HI ? plus(run.lo) + " or more"
        : run.lo === run.hi ? plus(run.lo) : plus(run.lo) + " to " + plus(run.hi);
    }
    for (var m = LO; m <= HI; m++) {
      var k = f(m);
      if (run && run.key === k) { run.hi = m; continue; }
      close();
      run = { key: k, lo: m, hi: m };
    }
    close();
    return out;
  }
  var craftPanel = { id: "gr-craft", title: "Crafting & Repair", tag: "PROJECTS · WORK INTERVALS · ARMOR REPAIR", order: 50,
    when: function () { return !!EN.crafting; },
    build: function (ctx, K) {
      var C = CR(), kids = [], r = C.rules || {};
      var tiers = ((EN.rules || {}).profTiers) || {};
      var snag = C.snagForTier || {};
      kids.push(K.subTitle("Projects"));
      if (r.procedure) kids.push(K.ruleBlock("Project Procedure", r.procedure));
      /* Difficulty, Examples and the rest of the Toolkit's Bench Work are GM Toolkit text: Admin
         desktop only, no GM label. */
      var gmCols = !!(ctx && ctx.portal === "admin");
      if ((C.tiers || []).length) {
        kids.push(K.entry("project-tiers", "Project Tiers", [
          el("h4", { text: "Project Tiers" }),
          r.tiers ? K.proseBlock(r.tiers) : null,
          K.refTable(["Tier", "Target Progress", "Required Skill Tier", "Base Snag Dice", "Typical Time Segment"].concat(gmCols ? ["Difficulty", "Examples"] : []), C.tiers.map(function (t) {
            // the book's printed cells ("10+", "Expertise or Mastery"); the tier name is the fallback
            return [t.name, t.targetText != null ? t.targetText : (t.target == null ? "GM Defined" : String(t.target)),
                    t.skillText || (tiers[t.skillTier] || {}).name || t.skillTier || "",
                    snag[t.key] == null ? "" : String(snag[t.key]), t.time || ""].concat(gmCols ? [t.difficulty || "", t.examples || ""] : []);
          }), [0, 1]),
          gmCols && C.tierNote ? K.note(C.tierNote) : null
        ], { tag: "div.feature" }));
      }
      if (r.workInterval) kids.push(K.ruleBlock("Work Intervals", r.workInterval));
      if ((C.outcomes || []).length) {
        var bands = marginBands(), hasBands = Object.keys(bands).length > 0;
        kids.push(K.entry("work-interval-outcomes", "Work Interval Outcomes", [
          el("h4", { text: "Work Interval Outcomes" }),
          r.outcomes ? K.proseBlock(r.outcomes) : null,
          K.refTable(hasBands ? ["Pool Margin", "Outcome", "Progress"] : ["Outcome", "Progress"], C.outcomes.map(function (o) {
            var row = [o.name, o.note || String(o.progress)];
            return hasBands ? [bands[o.key] || ""].concat(row) : row;
          }), hasBands ? [1] : [0])
        ], { tag: "div.feature" }));
      }
      // GM Toolkit, Bench Work, Finish, Flaws, and Upgrades: the pattern of results shapes the finished item
      var fin = C.finish;
      if (gmCols && fin && (fin.bands || []).length) {
        kids.push(K.entry("finish-flaws-and-upgrades", "Finish, Flaws, and Upgrades", [
          el("h4", { text: "Finish, Flaws, and Upgrades" }),
          K.proseBlock([fin.lead].concat(fin.bands.map(function (b) { return "- " + b.name + ": " + b.text; })).concat([fin.tail]).join("\n"))
        ], { tag: "div.feature" }));
      }
      if (r.untrained) kids.push(K.ruleBlock("Untrained Crafters", r.untrained));
      if (r.focus) kids.push(K.ruleBlock("Skill Focus and Specialization", r.focus));
      if ((C.kinds || []).length) {
        kids.push(K.subTitle("Kinds of Project"));
        C.kinds.forEach(function (k) { kids.push(K.ruleBlock(k.name, k.desc)); });
      }
      var kc = C.kitCategories || {};
      if ((C.craftSkills || []).length) {
        kids.push(K.entry("craft-skills", "Craft Skills", [
          el("h4", { text: "Craft Skills" }),
          C.craftSkillsNote ? K.proseBlock(C.craftSkillsNote) : null,
          el("p", { text: C.craftSkills.join(", ") }),
          Object.keys(kc).length ? K.refTable(["Tool Category", "Serves"], Object.keys(kc).map(function (k) { return [k, kc[k]]; }), [0]) : null
        ], { tag: "div.feature" }));
      }
      // GM Toolkit, Bench Work, Common Pairings
      if (gmCols && (C.pairings || []).length) {
        kids.push(K.entry("common-pairings", "Common Pairings", [
          el("h4", { text: "Common Pairings" }),
          K.refTable(["Project Type", "Primary Skill", "Typical Kits"], C.pairings.map(function (p) { return [p.type, p.skill, p.kits]; }), [0])
        ], { tag: "div.feature" }));
      }
      kids.push(K.subTitle("Crafting Rules"));
      if (r.emergency) kids.push(K.ruleBlock("Emergency Fixes", r.emergency));
      if (r.materials) kids.push(K.ruleBlock("Materials", r.materials));
      if (r.kits) kids.push(K.ruleBlock("Kits", r.kits));
      // GM Toolkit, Bench Work: what the GM can do when a demanding Project has no suitable kit
      var mk = C.missingKits;
      if (gmCols && mk && (mk.options || []).length) {
        kids.push(K.entry("missing-kits", "Without Suitable Kits", [
          el("h4", { text: "Without Suitable Kits" }),
          K.proseBlock([mk.lead].concat(mk.options.map(function (o) { return "- " + o; })).join("\n"))
        ], { tag: "div.feature" }));
      }
      if (r.oneProjectPerMod) kids.push(K.ruleBlock("One Project per Mod", r.oneProjectPerMod));
      if (r.overEngineering) kids.push(K.ruleBlock("Over-Engineering", r.overEngineering));
      if (r.flowBound) kids.push(K.ruleBlock("Flow-Bound Crafting", r.flowBound));
      var AR = C.armorRepair;
      if (AR) {
        kids.push(K.subTitle("Armor Repair"));
        kids.push(K.ruleBlock("Armor Repair", [AR.intro, AR.shopText, AR.benchText, AR.breachedText, AR.leasedText, AR.qualityText]
          .filter(Boolean).join("\n\n")));
      }
      return kids;
    } };

  /* ---- Cybernetics & Chrome Tax ------------------------------------------------ */
  function CW() { return EN.cyberware || null; }
  var chromePanel = { id: "gr-chrome", title: "Cybernetics & Chrome Tax", tag: "STATIC · THRESHOLDS · TIERS", order: 60,
    when: function () { return !!CW(); },
    build: function (ctx, K) {
      var W = CW(), kids = [];
      if (W.intro) kids.push(K.proseBlock(W.intro));
      var z = W.zones || {};
      if (Object.keys(z).length) {
        kids.push(K.entry("interface-zones", "Interface Zones", [
          el("h4", { text: "Interface Zones" }),
          K.refTable(["Zone", "Covers"], Object.keys(z).map(function (k) { return [z[k].label || k, z[k].blurb || ""]; }), [0]),
          W.zonesNote ? K.proseBlock(W.zonesNote) : null
        ], { tag: "div.feature" }));
      }
      if ((W.thresholds || []).length) {
        kids.push(K.entry("the-chrome-tax", "The Chrome Tax", [
          el("h4", { text: "The Chrome Tax" }),
          W.taxNote ? K.proseBlock(W.taxNote) : null,
          K.refTable(["Threshold", "Total Static", "Name", "Effects"], W.thresholds.map(function (t) {
            // the penalty lines plus the tier's named extras (each Threshold keeps the extras below it, `stackNote`)
            var fx = (t.effects || []).concat(t.extra || []);
            return ["T" + t.index, t.max === Infinity ? t.min + "+" : t.min + " to " + t.max, t.name, fx.length ? fx.join("; ") : "None"];
          }), [0, 1]),
          W.stackNote ? K.proseBlock(W.stackNote) : null
        ], { tag: "div.feature" }));
      }
      if (W.platformNote) kids.push(K.ruleBlock("Platform Mod Slots", W.platformNote));
      var q = W.qualityTiers || {};
      if (Object.keys(q).length) {
        kids.push(K.subTitle("Quality Tiers"));
        if (W.qualityIntro) kids.push(K.proseBlock(W.qualityIntro));
        // Blackware and Prototype are Toolkit tiers; the Admin desktop keeps all four
        Object.keys(q).forEach(function (k) { if (!toolkitOff(ctx, "cyberTier", k)) kids.push(K.ruleBlock(k, q[k])); });
        if (W.enhancementNote) kids.push(K.ruleBlock("Enhancement Bonuses", W.enhancementNote));
      }
      return kids;
    } };

  EN.codexView.register({ id: "gear", title: "Gear & Chrome", order: 90, audience: "both",
    panels: [traitsPanel, weaponsPanel, armorPanel, customPanel, craftPanel, chromePanel] });

  /* Pointer terms: the names the data and the app use for these rules. "Encumbrance and Load"
     is the build chapter's, and the Firing Modes alias is how combat.js's "(see Firing Modes)"
     on Suppressive Fire finds its way here. */
  EN.codexView.terms({
    "Weapon Traits": "gr-traits",
    "Armor Traits": "gr-traits",
    "Firing Modes": "gr-weapons/firing-modes",
    "Signature Weapon": "gr-weapons/using-a-signature-weapon",
    "Signature Weapons": "gr-weapons/using-a-signature-weapon",
    "Weapon Parts": "gr-custom",
    "Armor Mods": "gr-custom/hosting-armor-mods",
    "Crafting and Projects": "gr-craft",
    "Crafting & Projects": "gr-craft",
    "Work Interval": "gr-craft/work-intervals",
    "Work Intervals": "gr-craft/work-intervals",
    "Over-Engineering": "gr-craft/over-engineering",
    "Armor Repair": "gr-craft/armor-repair",
    "Cybernetics": "gr-chrome",
    "Chrome Tax": "gr-chrome/the-chrome-tax",
    "Static Threshold": "gr-chrome/the-chrome-tax",
    "Interface Zone": "gr-chrome/interface-zones",
    "Interface Zones": "gr-chrome/interface-zones"
  });
})();
