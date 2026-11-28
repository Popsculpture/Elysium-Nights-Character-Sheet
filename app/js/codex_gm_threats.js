/* ===========================================================================
   ELYSIUM NIGHTS · Codex chapter: Running Threats (Game Master)
   The Game Master's Toolkit chapter Threats, and the rules prose the Bestiary
   prints around its statblocks, for the Admin desktop. Rendered from
   EN.threats (app/data/threats.js) and EN.bestiary (app/data/bestiary.js),
   which are also what the Threat Builder, the Table's Solo helper and the
   Bestiary tab read, so the Codex and the tools cannot drift.
     gm-threats: "Running Threats", order 200, audience "gm", panel ids "gmt-"
   audience "gm": rendered, searchable and peekable on the Admin desktop only.
   Panels, in order: gmt-grades, gmt-array, gmt-designations, gmt-roles,
   gmt-abilities (the Ability Menu, its intro first), gmt-damage-effects (the
   Appendix: Optional Damage Effects, all of it; the Ability Menu's Dangerous
   Habits and the Movement panel mv-optfx link it), gmt-reading (Reading a
   Threat Stat Block, the Toolkit's sample and its reading), gmt-conventions, gmt-solos,
   gmt-rivals (Enemy Freelancers and Named Rivals; the Heat tab's Bounty text
   points at it), gmt-bestiary and gmt-statblocks (Bestiary Statblocks: every
   Toolkit statblock, each anchored by the slug of its name, which the
   threat's name links to across the Admin Codex).

   THE WORKING TABLES STAY WHERE THEY ARE. The builder, the resolver
   (EN.gmEngine) and the Table read the array, the Designation and Role numbers,
   the initiative maps and the Bestiary's entries from their data; the panels
   below read the same objects and copy nothing. The statblocks print here
   with the Bestiary tab's own card (EN.gmView.entryCard), so the two cannot
   drift; the Species Templates' traits and the Hostile Vehicles' profiles
   stay on the Bestiary tab.

   Nothing is written here that the data does not say. The only words of this
   file's own are headings, column names and the short pointers between panels.
   Secret GM material (EN.gmBook.heat.gmOnly, the Watchfire's hidden Heat,
   Octothorpe) never enters the Codex, and nothing in this chapter reads it.
   The API is documented in the header of app/js/codex.js.
   =========================================================================== */
window.EN = window.EN || {};

(function () {
  if (!EN.codexView || !EN.codexView.register) return;

  function T() { return EN.threats || null; }
  function B() { return EN.bestiary || null; }
  function hasT(field) { return function () { var t = T(); return !!(t && t[field]); }; }
  function fmt(n) { return (n > 0 ? "+" : "") + n; }
  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  // a multiplier as the card prints it: "x2", "x0.6"
  function times(m) { return "x" + m; }
  // a Role's multiplier as the Roles table reads it: 0.75 is "-25%", 1.25 is "+25%"
  function pct(m) { var n = Math.round((m - 1) * 100); return (n > 0 ? "+" : "") + n + "%"; }
  function byGrade(map) {
    return [1, 2, 3, 4, 5].map(function (g) { return own(map, g) ? map[g] : "?"; }).join(" / ");
  }
  function nameOf(list, key) {
    var x = (list || []).filter(function (d) { return d && d.key === key; })[0];
    return x ? x.name : key;
  }

  /* What a Role changes, read off its fields. Absent is neutral (the resolver
     reads it that way too), so Gunhand reads "No adjustment". */
  function roleAdjust(r) {
    var bits = [];
    if (typeof r.vitalityMult === "number") bits.push(pct(r.vitalityMult) + " Vitality");
    if (typeof r.defense === "number") bits.push("Defense " + fmt(r.defense));
    if (typeof r.speed === "number") bits.push("Speed " + r.speed);
    if (typeof r.damageMult === "number") bits.push(pct(r.damageMult) + " damage");
    if (typeof r.damageMultOneAttack === "number") bits.push(pct(r.damageMultOneAttack) + " damage on one attack");
    if (typeof r.saveDC === "number") bits.push("Save DC " + fmt(r.saveDC));
    return bits.length ? bits.join(", ") : "No adjustment";
  }

  /* A convention is prose with its rule in the first sentence ("Vitality only."),
     which becomes the entry's name; the rest of the paragraph is its text, so
     every word of the data is printed once. */
  function splitLead(s) {
    var m = String(s || "").match(/^([^.]+)\.\s*([\s\S]*)$/);
    return m ? { name: m[1], text: m[2] } : { name: String(s || ""), text: "" };
  }

  EN.codexView.register({ id: "gm-threats", title: "Running Threats", order: 200, audience: "gm", panels: [

    /* ---- the Grade and the working band ------------------------------------- */
    { id: "gmt-grades", title: "Grades & the Working Band", tag: "GRADE 1 TO 5", order: 10, when: hasT("grades"), build: function (ctx, K) {
      var t = T();
      return [
        t.gradeIntro ? K.proseBlock(t.gradeIntro) : null,
        K.el("div", null, t.grades.map(function (g) { return K.ruleBlock("Grade " + g.g, g.reads, "Matched crew: " + g.crew); })),
        t.workingBand ? K.ruleBlock("Working Band", t.workingBand) : null
      ];
    } },

    /* ---- the Standard Threat Array ------------------------------------------ */
    { id: "gmt-array", title: "The Standard Threat Array", tag: "BY GRADE", order: 20, when: hasT("array"), build: function (ctx, K) {
      var t = T();
      return [
        t.arrayIntro ? K.proseBlock(t.arrayIntro) : null,
        K.entry("attack-defense-and-vitality", "Attack, Defense and Vitality", [
          K.subTitle("Attack, Defense and Vitality"),
          K.refTable(["Grade", "Attack", "Save DC", "Defense", "Vitality", "DR"], t.array.map(function (r) {
            return ["G" + r.g, fmt(r.attack), String(r.dc), String(r.defense), String(r.vitality), r.drLow + " to " + r.drHigh];
          }), [0])
        ]),
        K.entry("damage-saves-and-xp", "Damage, Saves and XP", [
          K.subTitle("Damage, Saves and XP"),
          K.refTable(["Grade", "Damage a Round", "Attacks", "Strong Save", "Weak Save", "XP"], t.array.map(function (r) {
            return ["G" + r.g, "~" + r.damage, r.attacks, fmt(r.strong), fmt(r.weak), String(r.xp)];
          }), [0])
        ]),
        // the book's two paragraphs under the table, trimmed (EN.threats.arrayNotes)
        (t.arrayNotes || []).map(function (p) { return K.proseBlock(p); })
      ];
    } },

    /* ---- Designations: the blurbs and the modifiers -------------------------- */
    { id: "gmt-designations", title: "Designations", tag: "MINION · STANDARD · ELITE · SOLO", order: 30, when: hasT("designations"), build: function (ctx, K) {
      var t = T();
      function vit(d) {
        if (d.vitalityByGrade) return byGrade(d.vitalityByGrade) + " by Grade";
        return typeof d.vitalityMult === "number" ? times(d.vitalityMult) : "as the Array";
      }
      function dmg(d) {
        if (typeof d.damageMultLow === "number") return times(d.damageMultLow) + " to " + times(d.damageMultHigh);
        return typeof d.damageMult === "number" ? times(d.damageMult) : "as the Array";
      }
      function xp(d) { return d.xpByGrade ? byGrade(d.xpByGrade) : "as the Array"; }
      var solo = t.designations.filter(function (d) { return d.key === "solo"; })[0];
      var minion = t.designations.filter(function (d) { return d.key === "minion"; })[0];
      return [
        t.designationsIntro ? K.proseBlock(t.designationsIntro) : null,
        K.el("div", null, t.designations.map(function (d) { return K.ruleBlock(d.name, d.blurb || ""); })),
        K.entry("designation-modifiers", "Designation Modifiers", [
          K.subTitle("Designation Modifiers"),
          K.refTable(["Designation", "Vitality", "Defense", "Save DC", "Damage", "XP by Grade"], t.designations.map(function (d) {
            return [d.name, vit(d), typeof d.defense === "number" ? fmt(d.defense) : "+0", typeof d.dc === "number" ? fmt(d.dc) : "+0", dmg(d), xp(d)];
          }), [0])
        ]),
        minion && minion.noDefensiveImpulse ? K.note("A Minion's Vitality is its own number by Grade, not a share of the Array's, and a Minion gets no defensive Impulse.") : null,
        solo && solo.surgesByGrade ? K.note("A Solo also carries Surges (" + byGrade(solo.surgesByGrade) + " a round by Grade), one defensive Impulse per Freelancer turn, Unshakable, a Breakpoint below half Vitality, and one findable weakness: see Running Solos.") : null
      ];
    } },

    /* ---- Roles --------------------------------------------------------------- */
    { id: "gmt-roles", title: "Roles", tag: "WHAT IT DOES WITH ITS NUMBERS", order: 40, when: hasT("roles"), build: function (ctx, K) {
      var t = T();
      return [
        t.rolesIntro ? K.note(t.rolesIntro) : null,
        K.el("div", null, t.roles.map(function (r) { return K.ruleBlock(r.name, r.text, roleAdjust(r), { conditions: true }); })),
        // the Bestiary Index's line, which is what the builder's None Role means
        t.noRole ? K.note(t.noRole.text) : null
      ];
    } },

    /* ---- the Ability Menu, by Role ------------------------------------------- */
    { id: "gmt-abilities", title: "The Ability Menu", tag: "BY ROLE", order: 45, when: hasT("abilityGroups"), build: function (ctx, K) {
      var t = T();
      return [t.abilityIntro ? K.proseBlock(t.abilityIntro) : null].concat(t.abilityGroups.map(function (grp) {
        var label = grp.role === "anything" ? "Any Role" : nameOf(t.roles, grp.role);
        return [K.subTitle(label)].concat((grp.abilities || []).map(function (a) {
          // a menu ability that shares a Freelancer ability's name says whose it is ("Threat ability, Bruiser")
          return K.ruleBlock(a.name, a.text, a.source ? (a.cost ? a.cost + " · " : "") + a.source : (a.cost || null), { conditions: true });
        }));
      }));
    } },

    /* ---- the Appendix: Optional Damage Effects ---------------------------------
       The whole page, in its four groups: the intro, Using Damage Effects, and every Effect
       as an entry of its own (slug of its name: gmt-damage-effects/ignite), with its damage
       type as the tag. The Dangerous Habits ability above links here, and so does the
       Movement chapter's mv-optfx, which reads two of these rows. */
    { id: "gmt-damage-effects", title: "Optional Damage Effects", order: 47, when: hasT("optionalDamageEffects"),
      tag: function () { var D = T() && T().optionalDamageEffects; return D ? D.effects.length + " EFFECTS · BY DAMAGE TYPE" : ""; },
      build: function (ctx, K) {
        var D = T().optionalDamageEffects, out = [];
        if (D.intro) out.push(K.proseBlock(D.intro));
        // the player rule these riders sit on top of (its link left with the cut intro sentence)
        if (D.intro && K.seeAlso) out.push(K.seeAlso("The damage types themselves:", [["ref-dmg", "Damage Types"]]));
        if (D.using) out.push(K.ruleBlock(D.using.name, D.using.lead + "\n" + K.bullets(D.using.steps), null, { conditions: true }));
        (D.groups || []).forEach(function (g) {
          var list = (D.effects || []).filter(function (e) { return e.group === g.key; });
          if (!list.length) return;
          out.push(K.subTitle(g.name));
          list.forEach(function (e) { out.push(K.ruleBlock(e.name, e.text, e.type.toUpperCase(), { conditions: true })); });
        });
        return out;
      } },

    /* ---- Reading a Threat Stat Block: the Toolkit's sample and its line-by-line reading ---- */
    { id: "gmt-reading", title: "Reading a Threat Stat Block", tag: "LINE BY LINE", order: 48, when: hasT("readingStatBlock"), build: function (ctx, K) {
      var t = T(), R = t.readingStatBlock;
      var sample = K.el("div.feature", { dataset: { gmReadingSample: "1" } }, [K.el("h4", { text: "Sample: " + (R.sample[0] || "").split(".")[0] })].concat(
        R.sample.map(function (l) { return K.el("p", { style: { margin: "0 0 3px", fontFamily: "var(--mono)", fontSize: "12px" }, text: l }); })));
      return [sample, K.proseBlock(R.lead)].concat(R.lines.map(function (l) {
        return K.ruleBlock(l.name, l.savesRule ? t.savesRule : l.text, null, { conditions: true });
      }));
    } },

    /* ---- the Threat Conventions and the optional Morale rule ------------------ */
    { id: "gmt-conventions", title: "Threat Conventions", tag: "EVERY THREAT · MORALE", order: 50, when: hasT("conventions"), build: function (ctx, K) {
      var t = T();
      return [
        K.el("div", null, t.conventions.map(function (c) {
          var s = splitLead(c);
          return K.ruleBlock(s.name, s.text, null, { conditions: true });
        })),
        // an optional rule (Settings): off, the conventions end without it
        t.morale && (!EN.launch || !EN.launch.rule || EN.launch.rule("morale")) ? K.ruleBlock("Morale (optional rule)", t.morale, null, { conditions: true, slug: "morale" }) : null
      ];
    } },

    /* ---- Threat initiative and Running Solos ---------------------------------- */
    { id: "gmt-solos", title: "Initiative & Running Solos", tag: "INITIATIVE · SURGES · BREAKPOINT", order: 60,
      when: function () { var t = T(); return !!(t && (t.runningSolos || t.initiative)); }, build: function (ctx, K) {
      var t = T(), I = t.initiative, R = t.runningSolos;
      var out = [];
      if (I) {
        var rows = [["Base", "Grade " + fmt(I.base)]];
        Object.keys(I.byDesignation || {}).forEach(function (k) { rows.push([nameOf(t.designations, k), fmt(I.byDesignation[k])]); });
        Object.keys(I.byRole || {}).forEach(function (k) { rows.push([nameOf(t.roles, k), fmt(I.byRole[k])]); });
        out.push(K.entry("threat-initiative", "Threat Initiative", [
          K.subTitle("Threat Initiative"),
          K.refTable(["Initiative", "Adjustment"], rows, [0]),
          // the "Initiative" alias peeks the Freelancer roll (Caliber plus a modifier), which threats do not use
          K.note("A threat's Initiative is the Base plus its Designation's and Role's adjustments, rolled as d20 plus the number.", { self: "ref-round/combat-sequence" }),
          I.note ? K.proseBlock(I.note) : null
        ]));
      }
      if (R) {
        out.push(K.subTitle(R.title || "Running Solos"));
        if (R.intro) out.push(K.proseBlock(R.intro));
        (R.rules || []).forEach(function (r) { out.push(K.ruleBlock(r.name, r.text, r.tag ? "(" + r.tag + ")" : null, { conditions: true })); });
        if (R.building) out.push(K.ruleBlock(R.building.name, R.building.text + (t.budget && t.budget.soloNote ? " " + t.budget.soloNote : ""), null, { conditions: true }));
      }
      return out;
    } },

    /* ---- Enemy Freelancers and Named Rivals ---------------------------------------
       The section after Running Solos: the other crew as threats, the recurring rival, and the
       run-in "Threats and the crew's toys." The Heat tab's Bounty text points here. */
    { id: "gmt-rivals", title: "Enemy Freelancers and Named Rivals", tag: "RIVAL CREWS · NAMED RIVALS", order: 65, when: hasT("rivals"), build: function (ctx, K) {
      var R = T().rivals, toys = R.crewToys;
      return [
        K.proseBlock((R.paragraphs || []).join("\n"), { conditions: true }),
        toys ? K.ruleBlock(String(toys.name || "").replace(/[.:]\s*$/, ""), toys.text, null, { conditions: true }) : null
      ];
    } },

    /* ---- the Bestiary's rules prose ------------------------------------------
       The chapter intro, the category intros, the hunt procedure, the Species
       Templates' rule and the Hostile Vehicles' rule. The statblocks, the
       templates' traits and the vehicle profiles are catalogs: they stay on the
       Bestiary tab. */
    { id: "gmt-bestiary", title: "The Bestiary", tag: "INTRO · HUNTS · TEMPLATES · VEHICLES", order: 70,
      when: function () { return !!B(); }, build: function (ctx, K) {
      var b = B(), out = [];
      var intro = b.intro || [];
      if (intro[0]) out.push(K.ruleBlock("Using the Bestiary", intro[0]));
      if (intro[1]) out.push(K.ruleBlock("Variants", intro.slice(1).join("\n\n")));
      if ((b.categories || []).length) {
        out.push(K.subTitle("The Categories"));
        b.categories.forEach(function (c) { if (c.intro) out.push(K.ruleBlock(c.name, c.intro)); });
      }
      var H = b.huntProcedure;
      if (H) {
        // each beat is a named line, so "gmt-bestiary/signs" opens the one beat
        var lines = [H.lead || ""].concat((H.beats || []).map(function (x) { return "- " + x.name + ": " + x.text; }));
        if (H.closing) lines.push(H.closing);
        out.push(K.subTitle("Cryptid Hunts"));
        out.push(K.ruleBlock(H.title || "Running a hunt", lines.join("\n")));
      }
      var S = b.speciesTemplates;
      if (S) {
        out.push(K.subTitle("Species Templates"));
        out.push(K.ruleBlock(S.title || "Species Templates", (S.intro || []).concat(S.footer ? [S.footer] : []).join("\n\n")));
      }
      var V = b.vehicles;
      if (V) {
        out.push(K.subTitle("Hostile Vehicles"));
        // the Threat pilots rule is a named line, "gmt-bestiary/threat-pilots"
        out.push(K.ruleBlock(V.title || "Hostile Vehicles", (V.intro || []).join("\n\n") +
          ((V.rules || []).length ? "\n" + V.rules.map(function (r) { return "- " + r.name + ": " + r.text; }).join("\n") : "")));
      }
      if (out.length) out.push(K.note("The statblocks are in Bestiary Statblocks, below. The templates' traits and the vehicle profiles are on the Threats tab's Bestiary page."));
      return out;
    } },

    /* ---- the Toolkit's statblocks ----------------------------------------------
       Every Bestiary entry of the Toolkit's six categories, in the Bestiary tab's
       order (category, then the entries before any run-in, then each subgroup),
       each an entry anchored by the slug of its name (gmt-statblocks/street-ganger).
       The card is the Bestiary tab's own (EN.gmView.entryCard), ADD buttons and
       Species picker included; the index pass draws the bare block, so the search
       reads the statblock and not the buttons. A Quick-Start entry merged into
       EN.bestiary is left out: its chapter has its own panel, qs-threats. */
    { id: "gmt-statblocks", title: "Bestiary Statblocks", order: 75,
      tag: function () { return toolkitEntries().length + " STATBLOCKS"; },
      when: function () { return toolkitEntries().length > 0; }, build: function (ctx, K) {
      var b = B(), G = EN.gmView || {}, out = [];
      function card(e) {
        var c;
        if (!ctx.indexing && G.entryCard) c = G.entryCard(e);
        else if (G.entryBody) c = K.el("div.feature", null, G.entryBody(e));
        else c = K.ruleBlock(e.name, e.identity || "");
        return K.entry(null, e.name, [c]);
      }
      toolkitCategories().forEach(function (c) {
        var ents = toolkitEntries().filter(function (e) { return e.category === c.key; });
        if (!ents.length) return;
        var groups = (b.subgroups || []).filter(function (g) { return g.category === c.key; });
        var known = {};
        groups.forEach(function (g) { known[g.key] = true; });
        out.push(K.subTitle(c.name));
        ents.filter(function (e) { return !e.subgroup || !own(known, e.subgroup); }).forEach(function (e) { out.push(card(e)); });
        groups.forEach(function (g) {
          var members = ents.filter(function (e) { return e.subgroup === g.key; });
          if (!members.length) return;
          out.push(K.subTitle(g.name));
          members.forEach(function (e) { out.push(card(e)); });
        });
      });
      return out;
    } }
  ] });

  /* ---- a Toolkit threat's name links to its statblock ---------------------------
     Each name (and its plural) is a Codex term for gmt-statblocks/<slug>, so it
     links wherever the Admin Codex prints it: the Heat sources, the encounter
     example, the GM Flow panels. On the Freelancer desktop the anchor does not
     exist and the name prints as plain text. Left out:
       - a name that already means something else (an earlier alias wins:
         "#GRID Guardian" is the #GRID rule of that name);
       - the single words that are also rules in the Handbook's own chapters
         (an Echo is a Flow Disturbance, a Gremlin and a Nixie are Synthetica):
         gmx-sources links "Echoes" through EN.gmStatblocks.terms() instead.
     The Corpsec Sergeant is the Corpsec Officer's printed variant, so it points
     at the officer's block. */
  var AMBIGUOUS = ["Echo", "Gremlin", "Nixie", "Afterimage", "Unmade"];
  function toolkitCategories() {
    var b = B();
    return ((b && b.categories) || []).filter(function (c) { return c && c.key !== "quickstart"; });
  }
  function toolkitEntries() {
    var b = B(), keys = {};
    toolkitCategories().forEach(function (c) { keys[c.key] = true; });
    return ((b && b.entries) || []).filter(function (e) { return e && own(keys, e.category); });
  }
  function cxSlug(s) {
    if (EN.codexView.slug) return EN.codexView.slug(s);
    return String(s).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }
  function statblockAnchor(name) { return "gmt-statblocks/" + cxSlug(name); }
  function plural(n) {
    if (/\b(Crew|Chassis)$/.test(n)) return null;
    if (/man$/.test(n)) return n.replace(/man$/, "men");
    if (/[^aeiou]y$/.test(n)) return n.replace(/y$/, "ies");
    return n + "s";
  }
  (function () {
    var have = EN.codexView.terms(), map = {};
    function haveTerm(k) { return Object.keys(have).some(function (h) { return h.toLowerCase() === k.toLowerCase(); }); }
    toolkitEntries().forEach(function (e) {
      if (AMBIGUOUS.indexOf(e.name) !== -1) return;
      [e.name, plural(e.name)].forEach(function (k) {
        if (k && !haveTerm(k)) map[k] = statblockAnchor(e.name);
      });
    });
    if (toolkitEntries().some(function (e) { return e.name === "Corpsec Officer"; })) {
      ["Corpsec Sergeant", "Corpsec Sergeants"].forEach(function (k) { if (!haveTerm(k)) map[k] = statblockAnchor("Corpsec Officer"); });
    }
    EN.codexView.terms(map);
  })();
  /* The words a passage uses for a Toolkit threat where its name alone would
     mislead elsewhere, for one linkify call (opts.terms). gmx-sources passes it:
     a shrine sends "Echoes", a gang "a Shotcaller". Only threats in the data. */
  function statblockTerms() {
    var names = {}, out = {};
    toolkitEntries().forEach(function (e) { names[e.name] = true; });
    [["Echoes", "Echo"], ["Shotcaller", "Ganger Shotcaller"],
     ["Interdiction Units", "Homeward Interdiction Unit"], ["Ferrymen", "Ferryman"], ["Sump Rats", "Sump Rat Pump Crew"]
    ].forEach(function (p) { if (own(names, p[1])) out[p[0]] = statblockAnchor(p[1]); });
    return out;
  }
  EN.gmStatblocks = { anchor: statblockAnchor, terms: statblockTerms };

  /* The names the book and the GM data use for these panels. Each is a phrase,
     matched in any case. "Threat Conventions" and "The Standard Threat Array"
     are panel titles already; the array is also cited without its article. */
  EN.codexView.terms({
    "Standard Threat Array": "gmt-array",
    "working band": "gmt-grades/working-band",
    "Running Solos": "gmt-solos",
    "Building a Solo": "gmt-solos/building-a-solo",
    "Designation Modifiers": "gmt-designations/designation-modifiers",
    "Ability Menu": "gmt-abilities",
    "Optional Damage Effects appendix": "gmt-damage-effects",
    "Cryptids of Elysium": "gmt-bestiary/running-a-hunt",
    "Running a hunt": "gmt-bestiary/running-a-hunt",
    "Species Templates": "gmt-bestiary/species-templates",
    "Hostile Vehicles": "gmt-bestiary/hostile-vehicles",
    "Threat pilots": "gmt-bestiary/threat-pilots"
  });
})();
