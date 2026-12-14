/* ===========================================================================
   ELYSIUM NIGHTS · Gear catalog: Melee Weapons
   Extracted verbatim from "Gear and Equipment" (Part 3). Prices in Glimmer (𝒢)
   and assume purchase in a major district. Availability: Common / Uncommon /
   Rare. Legality: Legal / Licensed / Restricted / Contraband.
   =========================================================================== */
window.EN = window.EN || {};
EN.gearCatalog = EN.gearCatalog || {};

/* RENAMED CATALOG WEAPONS. ch.equipment[n].name stores the catalog name verbatim and every
   resolver matches it exactly, so combat.js drops an equipped weapon it cannot find: no attack
   row, no damage, no error. weaponAmmo and weaponGrip are keyed by the same name. */
EN.gearCatalog.weaponRenames = [
  { oldName: "Stun Baton", name: "Shock Baton" }
];

/* RENAMED CATALOG ITEMS THAT ARE NOT WEAPONS, 2026-09-28: a shield and two devices whose names
   the book respelled. Same failure and same fix as the table above, and store.js reads both
   tables into one map. Each row also needs the definition itself renamed, in this commit. */
EN.gearCatalog.itemRenames = [
  { oldName: "Hardlight Barrier", name: "Hard-Light Barrier" },
  { oldName: "Gridline Cable", name: "#GRIDline Cable" },
  { oldName: "Gridline Lumen Cable", name: "#GRIDline Lumen Cable" },
  // 29 Oct 2026 handoff (Worn items and new Carry Gear): the Sheath is now the Scabbard
  { oldName: "Sheath", name: "Scabbard" },
  // 13 Dec 2026 books: "ICE" is "IC" everywhere. The deck mod is a gray-market item that a save holds by
  // name in ch.equipment (the installed loadout, ch.grid.deckMods, holds the key "icebreaker" and needs no row)
  { oldName: "ICE-Breaker Algorithm", name: "IC-Breaker Algorithm" }
];

EN.gearCatalog.melee = {
  intro: "Some fights end with sirens and a clean exit. More end at arm's length, in a service corridor or a back alley, with one of these in your hand. Melee weapons are what you reach for when distance has already collapsed.",
  saveDcNote: "Weapon Save DC (Melee): whenever a melee weapon forces a saving throw, the DC is 8 + your Body Modifier + your Caliber.",
  simpleIntro: "Clubs, kitchen blades, hatchets, short spears. The gear that ends up in a fight because it was already in the room, in the toolbelt, or in the kitchen drawer.",
  martialIntro: "Swords, axes, polearms, the heavier melee work that rewards a few years of drill over a few minutes of swinging.",

  items: [
    /* ---- Simple ---- */
    { name: "Baton", group: "Simple", price: 20, damage: "1d6 Bludgeoning", range: "Melee",
      traits: ["Light", "Nonlethal"], availability: "Common", legality: "Legal",
      desc: "A length of solid composite, weighted at one end. Designed to put people on the floor without putting them in the morgue. Standard kit for bouncers, private security, and patrol officers across every district." },
    { name: "Dagger", group: "Simple", price: 25, damage: "1d4 Piercing", range: "Melee or thrown 4 / 12",
      traits: ["Light", "Finesse", "Thrown (4/12)"], availability: "Common", legality: "Legal",
      desc: "A proper combat blade, balanced for the hand and balanced for the throw. The serious cousin of a kitchen knife, sold in a sheath instead of a drawer." },
    { name: "Hammer", group: "Simple", price: 20, damage: "1d6 Bludgeoning", range: "Melee or thrown 4 / 12",
      traits: ["Light", "Thrown (4/12)"], availability: "Common", legality: "Legal",
      desc: "A workshop hammer. Ends up in fights because it was already in the hand when the fight started. Throws like a brick with a handle, which is sometimes enough." },
    { name: "Hatchet", group: "Simple", price: 30, damage: "1d6 Slashing", range: "Melee or thrown 4 / 12",
      traits: ["Light", "Thrown (4/12)"], availability: "Common", legality: "Legal",
      desc: "A camping tool, a wood-splitter, a backpack mainstay. Light enough to throw, heavy enough to bite when it lands." },
    { name: "Knife", group: "Simple", price: 10, damage: "1d4 Slashing", range: "Melee or thrown 4 / 12",
      traits: ["Light", "Finesse", "Thrown (4/12)", "Concealable"], availability: "Common", legality: "Legal",
      desc: "Every kitchen has one. Every pocket can hold one. The most common weapon in Elysium, and the one most underestimated when it slides out of a sleeve." },
    /* The book row, 16 October handoff: "Knuckles | Augments unarmed strikes | Light, Concealable,
       Oomph +1 (Unarmed) | Restr." The trait carries the rule now, so the die-step effect prose is
       retired; the engine reads the Oomph off this traits array (engine.js oomphTraits), which is
       also how it knows Knuckles augment a punch rather than being a weapon of their own. */
    { name: "Knuckles", group: "Simple", price: 15, damage: "Augments unarmed strikes", range: "Melee",
      traits: ["Light", "Concealable", "Oomph +1 (Unarmed)", "Worn"], availability: "Common", legality: "Restricted",
      desc: "Composite or alloy bands that turn a punch into a hospital visit. Easy to hide. Harder to explain when a patrol officer flips your jacket open." },
    // The Reach tag is what Staff & Spear Master, the Extended Shaft and the racks key on
    // (EN.engine.hasReachTag), read off the traits and range line; no flag is kept here.
    // Two-Handed removed 2026-08-11 to match the manuscript. It contradicted Versatile:
    // a Two-Handed weapon is always in two hands, so the 1d6 one-handed die could never
    // be rolled and the Versatile trait bought nothing. Verified in both places the book
    // prints its traits, the melee table row and the Quarterstaff entry.
    { name: "Quarterstaff", group: "Simple", load: 2, price: 60, damage: "1d6 Bludgeoning", range: "Melee (Reach 1)",
      traits: ["Reach 1", "Versatile (1d8)"], availability: "Common", legality: "Legal",
      desc: "A length of tough wood or composite pole, hip-high to head-high depending on the wielder. Street monks, crowd-control drills, and old-school brawlers all swear by it for reach and discipline." },
    { name: "Shock Gloves", group: "Simple", price: 100, damage: "Unarmed + 1d4 Electric", range: "Melee",
      traits: ["Light", "Nonlethal", "Shock", "Worn"], availability: "Uncommon", legality: "Restricted",
      desc: "Reinforced gloves wired to a discharge core in the cuff. Your fists hit normally. The charge does the rest, and the lights in the room flicker once when it does.",
      effect: "Augments unarmed strikes. On a hit, you deal your normal unarmed strike damage plus an additional 1d4 Electric damage." },
    { name: "Snap-Blades", group: "Simple", price: 150, damage: "1d6 Slashing", range: "Melee",
      traits: ["Light", "Finesse", "Concealable", "Worn"], availability: "Uncommon", legality: "Restricted",
      desc: "Hidden blades that ride along the forearm until a flick of the wrist sends them out. Quiet to carry, and a bad answer to a casual search." },
    { name: "Spear", group: "Simple", price: 40, damage: "1d6 Piercing", range: "Melee (Reach 1) or thrown 4 / 12",
      traits: ["Reach 1", "Thrown (4/12)", "Versatile (1d8)"], availability: "Common", legality: "Legal",
      desc: "A full-length shaft with a reinforced point. As old as war itself, still good at it, and still cheap enough that you can lose three in an alley and not feel it." },
    { name: "Shock Baton", group: "Simple", price: 120, damage: "1d6 Electric", range: "Melee",
      traits: ["Nonlethal", "Shock"], availability: "Uncommon", legality: "Restricted",
      desc: "A baton wrapped around a powered shock core. Standard issue for security teams that would rather walk arrests in than carry corpses out. The hum gives it away across a quiet room." },

    /* ---- Martial ---- */
    { name: "Axe", group: "Martial", price: 100, damage: "1d10 Slashing", range: "Melee",
      traits: ["Heavy", "Versatile (1d12)"], availability: "Common", legality: "Licensed",
      desc: "A combat axe, head-heavy and built to bite. One-handed when you need a free hand for a sidearm or a doorframe. Two-handed when you need the bite to count." },
    { name: "Greatsword", group: "Martial", price: 180, damage: "2d6 Slashing", range: "Melee",
      traits: ["Heavy", "Two-Handed"], availability: "Uncommon", legality: "Licensed",
      desc: "A long two-handed blade meant for open spaces and decisive swings. People step back from it before the swing even starts." },
    { name: "Halberd", group: "Martial", price: 120, damage: "1d10 Slashing", range: "Melee (Reach 1)",
      traits: ["Heavy", "Reach 1", "Two-Handed"], availability: "Common", legality: "Licensed",
      desc: "A two-handed polearm with a chopping head, a spike, and a hook. Designed in another century for breaking armor. Redesigned in this one for breaking exosuits." },
    { name: "Katana", group: "Martial", price: 200, damage: "1d8 Slashing", range: "Melee",
      traits: ["Finesse", "Quick Draw", "Versatile (1d10)"], availability: "Uncommon", legality: "Licensed",
      desc: "A curved single-edge blade, often customized to show lineage or faction. Light in the hand to favor speed, weighted toward the tip to favor the cut. The kind of weapon that gets drawn once per fight, because once is usually enough." },
    { name: "Longsword", group: "Martial", price: 150, damage: "1d8 Slashing", range: "Melee",
      traits: ["Defensive", "Versatile (1d10)"], availability: "Uncommon", legality: "Licensed",
      desc: "The straight-bladed sword of disciplined fighters. Cross-guard for parrying, balanced for both edge and point, built to last a long career and several owners after. Practiced hands work it as easily on defense as on offense." },
    { name: "Maul", group: "Martial", price: 140, damage: "2d6 Bludgeoning", range: "Melee",
      traits: ["Heavy", "Two-Handed"], availability: "Common", legality: "Licensed",
      desc: "A two-handed sledge built purely to smash whatever stands in front of it. Subtle as a freight elevator. Effective for the same reason." },
    { name: "Rapier", group: "Martial", price: 90, damage: "1d8 Piercing", range: "Melee",
      traits: ["Finesse"], availability: "Uncommon", legality: "Licensed",
      desc: "A narrow thrusting sword. Built for precision instead of brute force, and for the kind of fight where one hand is busy holding something else: a drink, a knife, a railing, a stolen file." },
    { name: "Saber", group: "Martial", price: 70, damage: "1d6 Slashing", range: "Melee",
      traits: ["Light", "Finesse"], availability: "Common", legality: "Licensed",
      desc: "A light, curved blade meant for fast cuts and quicker repositioning. Cavalry weapon by heritage, dueling sword by habit." },
    { name: "Shortsword", group: "Martial", price: 60, damage: "1d6 Piercing", range: "Melee",
      traits: ["Light", "Finesse"], availability: "Common", legality: "Licensed",
      desc: "A compact fighting blade. Quick from the draw, comfortable in tight quarters, easily paired with a second weapon or a free hand." },
    { name: "Warhammer", group: "Martial", price: 100, damage: "1d8 Bludgeoning", range: "Melee",
      traits: ["Armor Piercing 1", "Versatile (1d10)"], availability: "Common", legality: "Licensed",
      desc: "A reinforced head on a fighting haft, built to dent plate and crack exosuit ceramic. The bludgeon that beats armor for a living." },
    // flexible: a lash, not a shaft. Reach caps higher for these than for a rigid
    // weapon; see EN.combat.reachCap. A data flag rather than a name or desc match,
    // so adding another flexible weapon is one field and not a regex.
    { name: "Whip", group: "Martial", price: 50, damage: "1d4 Slashing", range: "Melee (Reach 2)", flexible: true,
      traits: ["Finesse", "Reach 2"], availability: "Common", legality: "Licensed",
      desc: "A long lash of braided polymer, weighted for cutting arcs and distance control. Doesn't kill quickly. Sometimes that's the point." }
  ]

};
