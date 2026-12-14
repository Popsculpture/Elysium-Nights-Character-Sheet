/* ===========================================================================
   ELYSIUM NIGHTS · Gear catalog: Ranged Weapons + Ammo
   Extracted verbatim from "Gear and Equipment" (Part 3). Prices in Glimmer (𝒢)
   and assume purchase in a major district. Standard ammo carries the legality
   of the weapon it feeds. Mystech ammunition is not vendor stock.
   2026-10-17 rulings, section 3: Toxin Rounds' Synergy reads "On a Critical hit, the
   target also gains 1 level of Fatigue." (crits add no extra dice); the variants
   sentence stays. The Player's Handbook prints it (batch 45, PHB 9322).
   =========================================================================== */
window.EN = window.EN || {};
EN.gearCatalog = EN.gearCatalog || {};

EN.gearCatalog.ranged = {
  intro: "In Elysium, the gap between you and trouble is the only currency that buys you time. Ranged weapons are what you spend to keep that gap honest.",
  saveDcNote: "Weapon Save DC (Range): whenever a firing mode or shell forces a saving throw, the DC is 8 + your Agility Modifier + your Caliber. A Thrown weapon uses the higher of your Body or Agility Modifier instead.",
  // The range bands, which the Inventory's RNG chip used to state only as a hover title.
  rangeNote: "A weapon's range is printed as normal / long, in spaces. An attack beyond normal range, up to long range, rolls with Snag. You can't attack a Target beyond long range.",
  groupIntros: {
    "Sidearm": "Compact firearms built for the quick draw. Pistols, revolvers, machine pistols, tasers. Less range and less raw output than a longarm, but they fit where longarms can't, and they decide whether you make it to the door.",
    "Longarm": "Two hands, two points of stability, two reasons the bullet goes where you wanted it to. Rifles, carbines, shotguns. Longarms own the open ground, where distance is the best armor you have.",
    "Heavy": "The platforms that win ground through sheer volume, or punch through walls a rifle bounces off. You give up mobility and you give up subtlety. What you get back is the kind of fire that ends arguments about whether a position can be held.",
    "Launcher": "Grenade launchers. The hardware that lets you clear a fortified position from somewhere the people inside can't easily shoot back. Reach traded for portability, payload traded for finesse. The ammunition is the cost. The collateral is the receipt.",
    "Thrown": "Balanced canisters, fused charges, throwable payloads tuned so the next throw lands like the last one. Grenades, flashbangs, EMP packs, smoke. Silent delivery instead of a report that brings half the building down on you.",
    "Bowfire": "Tension instead of powder. No flash, no thunder, no muzzle signature. They reward the patient and the precise, and they are quiet enough that the second body never knows the first one fell."
  },

  items: [
    /* ---- Sidearms ---- */
    { name: "Dart Gun", group: "Sidearm", price: 400, damage: "1d4 Toxic", ammo: 6, range: "4 / 12",
      traits: ["Light", "Single Shot", "Silent", "Delivery"], availability: "Uncommon", legality: "Restricted",
      desc: "A compact launcher that trades stopping power for the quiet, precise delivery of whatever is loaded in the dart. Fires dart-compatible Specialty Ammo such as Toxin Rounds and Neural Disruptor Darts." },
    { name: "Ghost Gun", group: "Sidearm", price: 450, damage: "1d8 Ballistic", ammo: 10, range: "5 / 15",
      traits: ["Semi-Automatic", "Concealable", "Unregistered"], availability: "Common", legality: "Contraband",
      desc: "Polymer frame, polymer slide, polymer almost-everything. No serial, no markings, no broker who will admit to selling it. You carry one because the alternative is being traceable." },
    { name: "Machine Pistol", group: "Sidearm", price: 550, damage: "1d6 Ballistic", ammo: 20, range: "6 / 18",
      traits: ["Compact", "Semi-Automatic", "Burst Fire", "Full-Auto"], availability: "Uncommon", legality: "Restricted",
      desc: "A handgun wired for frantic strings of fire. Empties a magazine in the time it takes to commit. Best held in two hands. Worst handled by anyone who watched too many old action films." },
    { name: "Magnum Pistol", group: "Sidearm", price: 550, damage: "1d10 Ballistic", ammo: 7, range: "6 / 18",
      traits: ["Semi-Automatic", "Armor Piercing 1", "High Recoil"], availability: "Uncommon", legality: "Restricted",
      desc: "Oversized rounds in a reinforced frame. The recoil rearranges your shoulder if you don't brace right. The hit on the other end rearranges the target." },
    { name: "Pistol", group: "Sidearm", price: 400, damage: "1d8 Ballistic", ammo: 12, range: "6 / 18",
      traits: ["Semi-Automatic", "Reliable"], availability: "Common", legality: "Licensed",
      desc: "Standard duty sidearm. Issued to corp security, patrol officers, freelance protection details, and anyone respectable enough to need one and unremarkable enough to want a permit." },
    { name: "Pocket Pistol", group: "Sidearm", price: 250, damage: "1d6 Ballistic", ammo: 8, range: "4 / 12",
      traits: ["Light", "Concealable", "Semi-Automatic"], availability: "Common", legality: "Licensed",
      desc: "Tiny, concealable, stamped with whatever cheap branding moved units that month. The kind of gun you carry knowing it probably won't solve the problem on the first shot." },
    { name: "Revolver", group: "Sidearm", slots: 2, price: 450, damage: "1d10 Ballistic", ammo: 6, range: "5 / 15",
      traits: ["Single Shot", "Reliable"], availability: "Common", legality: "Licensed",
      desc: "A wheel gun. Six rounds, no jams, no software. The mechanics of a revolver haven't meaningfully changed in two centuries, which is the point." },
    { name: "Taser", group: "Sidearm", price: 200, damage: "1d6 Electric", ammo: 4, range: "3 / 6",
      traits: ["Nonlethal", "Single Shot"], availability: "Common", legality: "Licensed",
      desc: "A close-range electric sidearm built to drop targets without killing them. Two prongs, one charge, one chance to make the cuffs reach." },

    /* ---- Longarms ---- */
    { name: "Assault Rifle", group: "Longarm", price: 750, damage: "1d10 Ballistic", ammo: 30, range: "16 / 48",
      traits: ["Two-Handed", "Semi-Automatic", "Burst Fire", "Full-Auto"], availability: "Uncommon", legality: "Restricted",
      desc: "The default answer for balancing rate of fire, range, and control. Corp security teams field them by the truckload, gang lieutenants want them, and most freelance crews end up owning at least one whether they meant to or not." },
    { name: "Battle Rifle", group: "Longarm", price: 800, damage: "1d12 Ballistic", ammo: 20, range: "16 / 48",
      traits: ["Two-Handed", "Semi-Automatic", "High Recoil"], availability: "Uncommon", legality: "Restricted",
      desc: "A heavier rifle firing larger rounds, meant for open streets and exterior work. Kicks like it was built before ergonomics. Drops what it hits." },
    { name: "Carbine", group: "Longarm", price: 600, damage: "1d10 Ballistic", ammo: 30, range: "12 / 36",
      traits: ["Two-Handed", "Semi-Automatic"], availability: "Common", legality: "Licensed",
      desc: "A trimmed rifle for urban work, vehicles, and tight interiors. Legal in most districts with the right paperwork, which is the part most people skip." },
    { name: "Combat Shotgun", group: "Longarm", price: 800, damage: "2d6 Ballistic", ammo: 8, range: "6 / 16",
      traits: ["Two-Handed", "Spread", "Close Quarters", "Semi-Automatic", "Burst Fire"], availability: "Uncommon", legality: "Restricted",
      desc: "A semi-automatic scattergun that clears rooms in a heartbeat. Loud enough to bring everyone running and decisive enough that it doesn't matter." },
    { name: "Dart Rifle", group: "Longarm", price: 550, damage: "1d6 Toxic", ammo: 5, range: "12 / 36",
      traits: ["Two-Handed", "Scoped", "Single Shot", "Silent", "Delivery"], availability: "Uncommon", legality: "Restricted",
      desc: "A scoped, two-handed frame that puts the same payload as the dart gun across a room. Fires dart-compatible Specialty Ammo such as Toxin Rounds and Neural Disruptor Darts." },
    { name: "Marksman Rifle", group: "Longarm", price: 850, damage: "1d10 Ballistic", ammo: 10, range: "20 / 60",
      traits: ["Two-Handed", "Single Shot", "Scoped", "Reliable"], availability: "Uncommon", legality: "Restricted",
      desc: "A precision rifle built for trained shooters. Iron sights would do. The optic does better. Standard kit for corp overwatch teams and the kind of Freelancer who gets paid to make one shot count." },
    { name: "Shotgun", group: "Longarm", price: 600, damage: "2d6 Ballistic", ammo: 6, range: "5 / 12",
      traits: ["Two-Handed", "Spread", "Close Quarters", "Pump Action", "Single Shot"], availability: "Common", legality: "Licensed",
      desc: "A pump-action staple of farmhouses, corner stores, and armored trucks. Slower than its semi-auto cousin, easier to find, and harder to argue with in a doorway." },
    { name: "SMG", group: "Longarm", price: 600, damage: "1d8 Ballistic", ammo: 30, range: "8 / 24",
      traits: ["Two-Handed", "Compact", "Semi-Automatic", "Burst Fire", "Full-Auto"], availability: "Uncommon", legality: "Restricted",
      desc: "A compact automatic weapon that bridges the gap between pistol and rifle. Easy to vehicle-carry, easy to room-clear, easy to empty into a wall by accident if you skipped the range time." },

    /* ---- Heavy Weapons ---- */
    { name: "Assault Cannon", group: "Heavy", price: 1800, damage: "2d10 Ballistic", ammo: 20, range: "30 / 80",
      traits: ["Two-Handed", "Burst Fire", "Full-Auto", "Armor Piercing 2", "High Recoil", "Siege"], availability: "Rare", legality: "Restricted",
      desc: "A shoulder-fired brute meant to punch holes in vehicles and fortified positions. You feel it through the bones. Whatever you hit feels it more." },
    { name: "Heavy Machinegun", group: "Heavy", price: 1600, damage: "2d10 Ballistic", ammo: 100, range: "24 / 72",
      traits: ["Heavy", "Two-Handed", "Full-Auto", "Crew Served", "Setup", "Siege"], availability: "Uncommon", legality: "Restricted",
      desc: "A crew-served gun built to dominate open ground and lanes of approach. You set it down. It stops being a weapon and starts being terrain." },
    { name: "High-Precision Cannon", group: "Heavy", price: 2000, damage: "2d12 Ballistic", ammo: 5, range: "40 / 160",
      traits: ["Two-Handed", "Single Shot", "Scoped", "Slow", "Armor Piercing 3", "Setup"], availability: "Rare", legality: "Restricted",
      desc: "A long-barreled, high-power rifle built for single perfect shots. Slow to load, slow to set up, slow to move. Fast in the way that matters." },
    { name: "Light Machinegun", group: "Heavy", price: 1000, damage: "1d10 Ballistic", ammo: 60, range: "16 / 48",
      traits: ["Heavy", "Two-Handed", "Burst Fire", "Full-Auto", "Setup", "Suppressive"], availability: "Uncommon", legality: "Restricted",
      desc: "A portable belt-fed weapon that turns a single soldier into a suppression platform. You can sprint with it, badly. You can also make a hallway uninhabitable." },
    { name: "Medium Machinegun", group: "Heavy", price: 1300, damage: "2d8 Ballistic", ammo: 80, range: "20 / 60",
      traits: ["Heavy", "Two-Handed", "Burst Fire", "Full-Auto", "Crew Served", "Setup", "Suppressive"], availability: "Uncommon", legality: "Restricted",
      desc: "A heavier weapon sized for bipods, tripods, and vehicle mounts. The gun that anchors a defensive line. Two people to feed it properly. Three if anyone wants to live through the engagement." },
    { name: "Rotary Cannon", group: "Heavy", price: 2200, damage: "2d8 Ballistic", ammo: 100, range: "24 / 72",
      traits: ["Full-Auto", "Crew Served", "Setup", "Suppressive"], availability: "Rare", legality: "Restricted",
      desc: "A multi-barrel monster that sprays rounds like a fire hose. Not a weapon for the careful. A weapon for the moment when careful stopped being an option." },

    /* ---- Explosive Launchers ---- */
    { name: "Grenade Launcher", group: "Launcher", price: 1000, damage: "2d8 Force", ammo: 6, range: "12 / 24",
      traits: ["Explosive (Area 3 Sphere)", "Arc", "Single Shot"], availability: "Uncommon", legality: "Restricted",
      desc: "A compact launcher that lobs small explosive shells over cover. Best fired in volleys, into rooms you didn't need intact anyway." },
    { name: "Missile Launcher", group: "Launcher", price: 2000, damage: "3d10 Force", ammo: 1, range: "40 / 120",
      traits: ["Explosive (Area 5 Sphere)", "Guided", "Single Shot"], availability: "Rare", legality: "Contraband",
      desc: "A guided weapon designed to chase targets that try to run or dodge. Expensive to fire. Cheaper than the asset that walks away if you don't." },
    { name: "Rocket Launcher", group: "Launcher", price: 1600, damage: "3d8 Force and Fire", ammo: 1, range: "30 / 60",
      traits: ["Explosive (Area 4 Sphere)", "Single Shot", "Disposable"], availability: "Rare", legality: "Contraband",
      desc: "A simple, brutal tube made to fire, hit, and be discarded in a doorway. One shot. One refund on whatever was on the other side." },

    /* ---- Thrown Weapons ---- */
    /* The On Hit clause was missing entirely, which left this the only EMP payload in the book with
       no save, no DC and no duration: the Pulse trait alone says "on a failed save" without naming
       the save or how long the result lasts. Ruling M9 (2026-07-28) states the grenade gained the
       Tech Save and the stated duration, and the manuscript prints them, so this is restoring a
       recorded ruling the data lost rather than authoring one.

       Deliberately NOT carrying the "living targets take half" sentence its two siblings carry.
       M9 is explicit that flesh is covered by the Pulse trait's automatic halving, so repeating it
       here would state the same rule twice. The flat DC 13 on EMP Rounds against the Weapon Save DC
       here is also M9's, and deliberate: cartridge ammo uses flat DCs, thrown and launched ordnance
       scales with the user.

       Verbatim but for the first letter, which the book leaves lowercase because it runs on from an
       "On Hit:" label this field does not have.

       RULED 2026-09-19, and the answer was a new condition rather than a rename. All six timed
       sites now apply Glitched, which self-clears; Bricked keeps its repair-only meaning. This
       entry also lost its device-or-person branch: it was one of five sites that paired a mistimed
       Breached onto augmented targets, and that branch folded into Glitched rather than getting a
       timed variant of its own, so one outcome now covers both. */
    { name: "EMP Grenade", group: "Thrown", price: 175, damage: "2d6 Electric and Tech", ammo: 1, range: "4 / 12",
      traits: ["Explosive (Area 2 Sphere)", "Thrown (4/12)", "Pulse"], availability: "Uncommon", legality: "Restricted",
      desc: "A compact charge tuned to fry circuits instead of flesh. Rough on the people. Devastating on the people's gear.",
      effect: "Devices, drones, and augmented targets in the area make a Tech Save vs your Weapon Save DC or gain Glitched until the end of their next turn, matching the EMP Round and EMP Shell." },
    /* The On Hit lines the Handbook prints under the Flashbang and both Frag Grenades (PHB 12601 to
       12605), which these three rows were missing (audit 19 October 2026, weapons W3). Transcribed;
       the "On Hit:" label is left off for the same reason the EMP Grenade's is. */
    { name: "Flashbang", group: "Thrown", price: 100, damage: "1d4 Sonic", ammo: 1, range: "4 / 12",
      traits: ["Explosive (Area 3 Sphere)", "Nonlethal", "Thrown (4/12)"], availability: "Common", legality: "Licensed",
      desc: "A nonlethal grenade that turns light and sound into weapons. Standard issue for breach teams that want hostages who can still walk to the door.",
      effect: "Each target in the area makes an Agility Save vs your Weapon Save DC or is Blinded and Deafened until the end of its next turn." },
    { name: "Frag Grenade Mk I", group: "Thrown", price: 150, damage: "2d6 Ballistic and Force", ammo: 1, range: "4 / 12",
      traits: ["Explosive (Area 2 Sphere)", "Thrown (4/12)"], availability: "Common", legality: "Licensed",
      desc: "A basic fragmentation grenade. Cheap, widely distributed, packs a kill zone the size of a small room. The standard answer to the question \"is anyone behind that wall.\"",
      effect: "Each target in the area makes an Agility Save vs your Weapon Save DC, taking full damage on a failure and half on a success." },
    { name: "Frag Grenade Mk II", group: "Thrown", price: 200, damage: "2d8 Ballistic and Force", ammo: 1, range: "4 / 12",
      traits: ["Explosive (Area 3 Sphere)", "Thrown (4/12)"], availability: "Uncommon", legality: "Restricted",
      desc: "An upgraded frag with more shrapnel and a wider kill zone. Costs more, kills more, leaves less to identify afterward.",
      effect: "Each target in the area makes an Agility Save vs your Weapon Save DC, taking full damage on a failure and half on a success." },
    { name: "Smoke Grenade", group: "Thrown", price: 75, damage: "0", ammo: 1, range: "4 / 12",
      traits: ["Explosive (Area 3 Sphere)", "Obscuring", "Thrown (4/12)"], availability: "Common", legality: "Licensed",
      desc: "A canister that trades damage for cover and confusion. The cleanest extraction tool nobody talks about until they need it." },

    /* ---- Bowfire ---- */
    { name: "Compound Bow", group: "Bowfire", slots: 5, price: 350, damage: "1d10 Piercing", ammo: 1, range: "16 / 48",
      traits: ["Two-Handed", "Single Shot", "Silent", "Scoped", "Armor Piercing 1"], availability: "Uncommon", legality: "Restricted",
      desc: "A modern bow with cams, cables, and an integrated optic. The cam system stores more energy than the draw suggests. The optic does the rest. Built for the shooter who wants the precision of a rifle without the muzzle flash." },
    { name: "Crossbow", group: "Bowfire", slots: 5, price: 300, damage: "1d12 Piercing", ammo: 1, range: "20 / 60",
      traits: ["Two-Handed", "Single Shot", "Silent", "Slow", "Armor Piercing 2"], availability: "Uncommon", legality: "Restricted",
      desc: "A mechanically drawn bow mounted to a stock. Slow to reload, slower than slow if you haven't practiced it, but the bolt hits like a rifle round and punches through plate that would shrug off a normal arrow." },
    { name: "Hand Crossbow", group: "Bowfire", slots: 4, price: 180, damage: "1d6 Piercing", ammo: 1, range: "8 / 24",
      traits: ["One-Handed", "Single Shot", "Silent", "Concealable"], availability: "Common", legality: "Licensed",
      desc: "A wrist-or-hip-friendly crossbow built for single opportunistic shots. Slides under a coat, into a sleeve, into the inside pocket of a jacket. The kind of weapon you carry to a meeting where the rest of your hardware wouldn't be welcome." },
    { name: "Recurve Bow", group: "Bowfire", slots: 2, price: 200, damage: "1d8 Piercing", ammo: 1, range: "12 / 36",
      traits: ["Two-Handed", "Quick Nock", "Silent"], availability: "Common", legality: "Licensed",
      desc: "A classic bow design with smooth draw and clean release. In trained hands the cycle is faster than any mechanical bow: nock, draw, loose, nock again before the first arrow has landed. Older than any city law about owning one." },
    { name: "Slingshot", group: "Bowfire", slots: 1, load: 1, price: 15, damage: "1d4 Bludgeoning", ammo: 1, range: "6 / 18",
      traits: ["Single Shot", "Light", "Silent"], availability: "Common", legality: "Legal",
      desc: "A simple frame and band that can shatter glass or crack bones in trained hands. Costs less than a meal. Sometimes solves the same problem." }
  ],

};

/* ---------------------------------------------------------------------------
   Ammo. Plentiful: track only the loaded magazine; restock between contracts.
   Counted: track each unit from purchase to spend. Standard ammo carries the
   legality of the weapon it feeds.
--------------------------------------------------------------------------- */
EN.gearCatalog.ammo = {
  intro: "Talk is cheap in Elysium. Lead is not. The right round seated in the right chamber at the right second: that is the thin margin between finishing the contract and bleeding out behind a dumpster while the city bills your estate for the cleanup.",
  mystechNote: "Mystech rounds are etched, tuned, or quenched so they carry Flow current down the barrel. You can't buy them at a gun store. They are almost always Contraband. All of them are Counted, tracked one round at a time, and they come in small lots.\n\nBacklash (all Mystech rounds). A Mystech round leaves a resonance signature when it fires. Until the end of the scene, you read as Flow-touched to shrines, Shapers, Flow-sensitive trackers, and any #GRID system tuned to watch for it. On a Natural 1 on the attack roll, the discharge flares back through the weapon. You take 1d4 Resonant damage, or, if you have a Flow Reservoir, you lose 1d4 Flow Points instead. If that loss takes your Reservoir below 0, standard Overdraw rules apply.",
  // PHB:8908-8914, Tracking Ammunition, trimmed from the book's words (the author's answer 4, 24 October 2026)
  trackingNote: "Ammunition sorts into two buckets: Plentiful rounds you don't count and Counted rounds you do.\n\nPlentiful. Standard ammunition for Sidearms, Longarms, and Bowfire weapons. During a fight, track only the magazine, drum, or quiver currently loaded, and reload from your spares as the action allows. Between contracts, assume you restock to full. Arrows and bolts can also be recovered after a fight with a moment's effort, at the GM's discretion.\n\nCounted. Standard ammunition for Heavy Weapons and Explosive Launchers, plus every kind of Specialty Ammo. Track each unit individually, from the moment you buy it to the moment you spend it. When it is gone, it stays gone until you arrange a formal resupply.\n\nStandard ammo carries the legality of the weapon it feeds. If the gun is Restricted or Contraband, so is the ammo.",
  /* PHB Specialty Ammo: the spending rules the market line leaves out. The Codex prints them under
     the Specialty line in the Specialty Ammo entry. */
  specialtyNote: "By default, each shot spends one unit of specialty ammo.\n- Multi-round modes: you spend specialty rounds equal to the rounds fired, 3 for Burst Fire or 8 for Full-Auto, and the effect applies to each Target the attack hits.\n- Saves: when a firing mode resolves with a save instead of an attack roll, a Target counts as hit only if it fails the save and takes the weapon's damage. This includes a Burst Fire spillover Target, a Target that fails against Full-Auto Saturate, or a Suppressed Target caught breaking cover.\n- A Target that succeeds on its save gains no specialty effect and takes no damage of the specialty kind, even if it still takes half damage from Saturate. A Target left only Suppressed by Full-Auto Suppress also gains no specialty effect.\n- Loading: you can't use specialty ammo with a firing mode unless you have enough specialty rounds loaded to pay its full ammunition cost. You may mix standard and specialty rounds in the same magazine, provided you track their loading order.",
  /* One line per ammo group, keyed by the items' `group`. These were typed inline in the
     Inventory market; they live here now so the market and the Codex read one copy. Mystech
     ammunition's own note is mystechNote above. */
  groupIntros: {
    "Plentiful": "Plentiful ammo is standard ammunition you track only by the loaded magazine. Restock to full between contracts. Prices are for the listed quantities.",
    "Counted": "Counted ammo is heavy, expensive, watched, and scarce. Track each unit from purchase to spend.",
    "Specialty": "Specialty ammo changes what a round does, and all of it is Counted: Load it, Declare it before the attack, Apply its effect when the attack resolves.",
    "Launcher Shell": "Launcher shells are Counted rounds fired from a Grenade Launcher. Unless noted, they use its normal range (12 / 24) and arc over cover. Targets in the area make an Agility Save vs your Weapon Save DC for half or no effect, as each shell describes."
  },

  items: [
    /* ---- Standard · Plentiful ---- */
    { name: "Pistol Ammo", group: "Plentiful", price: 15, unit: "per 12", availability: "Common", legality: "As weapon",
      feeds: "Pistols, machine pistols, SMGs, and revolvers (by speedloader). A reload runs anywhere from 6 to 30 rounds, depending on the weapon." },
    { name: "Rifle Ammo", group: "Plentiful", price: 25, unit: "per 30", availability: "Common", legality: "As weapon",
      feeds: "Carbines, assault rifles, battle rifles, and marksman rifles." },
    { name: "Shotgun Shells", group: "Plentiful", price: 20, unit: "per 20", availability: "Common", legality: "As weapon",
      feeds: "Pump and combat shotguns. A box of 20, buckshot or slugs." },
    { name: "Arrows and Bolts", group: "Plentiful", price: 25, unit: "per 20", availability: "Common", legality: "As weapon",
      feeds: "Bows and crossbows. A bundle of 20, recoverable after a fight with a moment's work." },
    { name: "Taser Cartridges", group: "Plentiful", price: 25, unit: "per 4", availability: "Common", legality: "As weapon",
      feeds: "The Taser. A pack of four single-use prong cartridges." },
    { name: "Darts", group: "Plentiful", price: 20, unit: "per 6", availability: "Common", legality: "As weapon",
      feeds: "Dart guns and rifles. Six toxin-tipped darts per tube." },

    /* ---- Standard · Counted ---- */
    { name: "Machinegun Belt", group: "Counted", price: 60, unit: "per 100", availability: "Uncommon", legality: "As weapon",
      feeds: "Light, medium, and heavy machineguns. A linked belt of 100 rounds; track per belt." },
    { name: "Cannon Rounds", group: "Counted", price: 200, unit: "per 20", availability: "Uncommon", legality: "As weapon",
      feeds: "The Assault Cannon, High-Precision Cannon, and Rotary Cannon. A lot of 20 heavy ballistic rounds; track per round." },
    { name: "Grenade Shells", group: "Counted", price: 120, unit: "per 6", availability: "Uncommon", legality: "As weapon",
      feeds: "The Grenade Launcher. A 6-shot bandolier of standard frag shells; track per shell. Specialty shells cost more." },
    { name: "Rocket", group: "Counted", price: 200, unit: "each", availability: "Uncommon", legality: "As weapon",
      feeds: "The Rocket Launcher. One high-explosive round; track per rocket." },
    { name: "Missile", group: "Counted", price: 300, unit: "each", availability: "Uncommon", legality: "As weapon",
      feeds: "The Missile Launcher. One guided round; track per missile." },

    /* ---- Specialty Ammo (all Counted: Load it, Declare it, Apply it) ---- */
    { name: "Armor Piercing Rounds", group: "Specialty", price: 100, unit: "per 10", availability: "Uncommon", legality: "Restricted",
      feeds: "Ballistic Sidearms, Longarms, Heavy Weapons", traits: ["Armor Piercing 2"],
      desc: "Hardened penetrator cores in a lighter jacket. They shed velocity faster than standard rounds. What they reach, they go through.",
      effect: "Attacks with this ammo gain Armor Piercing 2. The damage type remains Ballistic." },
    { name: "EMP Rounds", group: "Specialty", price: 140, unit: "per 10", availability: "Uncommon", legality: "Restricted",
      feeds: "Ballistic Sidearms, Longarms (no Shotguns)", traits: ["Pulse"],
      desc: "Rounds built around a one-shot pulse charge. Barely a sting against someone who is all meat. Brutal against anyone running on chrome.",
      effect: "Against living targets without significant cybernetics, the damage is halved, counts as Electric only, and carries no additional effect. On Hit (Machinery): Against devices, drones, cyberware, powered armor, and smart weapons, treat the damage as Electric and Tech. If the target takes damage, it makes a Tech Save (DC 13). On a failure, it gains Glitched until the end of its next turn." },
    { name: "Explosive Rounds", group: "Specialty", price: 200, unit: "per 5", availability: "Rare", legality: "Restricted",
      feeds: "Longarms (no Full-Auto), Assault Cannons", traits: ["Explosive (Area 1 Sphere)"],
      desc: "Micro-charges that punch in, then detonate. Banned in roughly every district that has a city council. Available in roughly every district that has a war.",
      effect: "Counts as Explosive and Area 1 Sphere for interactions with cover and objects. The primary target takes an extra 1d6 Fire and Force damage. Area Effect: Each target within 1 space of the primary target must make a DC 12 Body Save. On a failure, they take the same Fire and Force damage as the primary target." },
    { name: "Hollow Point Rounds", group: "Specialty", price: 80, unit: "per 10", availability: "Common", legality: "Licensed",
      feeds: "Ballistic Sidearms, Longarms", traits: ["Expanding"],
      desc: "Rounds machined to bloom on impact. Devastating against an exposed target, nearly wasted against a plate carrier. That is the trade you load.",
      effect: "If the target has no armor DR and the attack deals any Wound damage, it deals +1 additional Wound damage.",
      limitation: "If the target has armor DR 2 or higher, the attack can't gain extra Wound damage from critical hits or abilities that add bonus Wound on top of normal damage. Those effects still apply to Vitality as usual. The damage type remains Ballistic." },
    { name: "Incendiary Rounds", group: "Specialty", price: 120, unit: "per 10", availability: "Uncommon", legality: "Restricted",
      feeds: "Ballistic Sidearms, Longarms, Shotguns, Bows, Crossbows", traits: ["Incendiary"],
      desc: "Rounds packed with a compound that lights on impact. They set targets, fuel, and anything flammable between you and them alight.",
      effect: "Add 1d4 Fire damage (total damage counts as the weapon's normal type and Fire). The target makes a DC 12 Body Save. On a failure, they gain Burning (1d6 Fire at the start of their turn) for 1d4 rounds or until extinguished.",
      synergy: "Can ignite environmental hazards, and deals double damage to the Integrity of flammable Cover." },
    { name: "Neural Disruptor Darts", group: "Specialty", price: 150, unit: "per 6", availability: "Uncommon", legality: "Restricted",
      feeds: "Dart Guns, Dart Rifles", traits: ["Delivery"],
      desc: "Darts loaded with a cocktail tuned to switch a mind off without switching the body off permanently. The clean way to take someone alive, in theory.",
      effect: "Damage type becomes Toxic and Psychic. The target makes a DC 13 Body or Mystique Save. On a failure, they gain Drowsy. If they are already Drowsy, they instead fall Unconscious for 1d4 rounds or until damaged.",
      limitation: "Firing or carrying this ammo in corporate or high-security districts triggers an immediate lethal response from law enforcement." },
    { name: "Rubber Rounds", group: "Specialty", price: 40, unit: "per 10", availability: "Common", legality: "Licensed",
      feeds: "Ballistic Sidearms, Longarms, Shotguns", traits: ["Nonlethal", "Concussive"],
      desc: "Dense polymer slugs meant to bruise, break, and put down without punching through. The corporate answer to a crowd that has gotten ideas.",
      effect: "The weapon gains the Nonlethal trait, and its damage type becomes Bludgeoning. On a hit, the target makes a DC 12 Body Save. On a failure, they are Staggered until the end of their next turn.",
      limitation: "Against a target with armor DR 3 or higher, or any vehicle or hardened construct, the rounds bounce: the attack deals no damage and applies no effect." },
    { name: "Shock Rounds", group: "Specialty", price: 120, unit: "per 10", availability: "Uncommon", legality: "Restricted",
      feeds: "Ballistic Sidearms, Longarms, Shotguns", traits: ["Shock"],
      desc: "Conductive rounds that dump a charge into whatever they hit. Built to drop a body without the certainty of a kill, and to make cyberware stutter.",
      effect: "On Hit (Organic): Damage type becomes Electric. A living or cyber-augmented target makes a DC 12 Body Save. On a failure, they are Staggered until the end of their next turn. On Hit (Machinery): A device, drone, or powered armor makes the save with Snag. A drone, vehicle, or heavily cybernetic enemy already suffering Glitched also makes the save with Snag." },
    { name: "Smart Rounds", group: "Specialty", price: 250, unit: "per 5", availability: "Rare", legality: "Restricted",
      feeds: "Ballistic Sidearms, Longarms", traits: ["Guided"],
      desc: "Self-correcting rounds with micro-fins and a lock-and-replay package lifted from guided ordnance ten times their size. Fire one round to tag the target. Every round after bends the air to reach the same place: around the cover, past the dodge, whether or not the gun is still pointed their way.",
      effect: "Lock-On: the first hit paints the target until the end of your next turn (one painted target at a time). While painted, your Smart Round attacks against it ignore Half/Three-Quarter Cover and the target's Agility to Defense, don't suffer long-range Snag, and deal +1d6. The lock shot gains no Replay benefit. Useless against Total Cover. Lock-On: The first time you hit a target with a Smart Round, that target becomes painted until the end of your next turn. You can have only one painted target at a time. Hitting a different target with a Smart Round shifts the lock to the new target. Hitting your current painted target with another Smart Round refreshes the duration. Replay: While a target is painted, your Smart Round attacks against it ignore the Defense bonus from Half and Three-Quarter Cover, ignore the target's Agility Modifier to Defense, don't suffer Snag at long range, and deal an extra 1d6 damage. The round corrects in flight: around the cover, past the dodge, into the gap.",
      limitation: "The lock shot is a normal attack and gains no Replay benefit. You have to land the first one the hard way. Smart Rounds offer nothing against a target in Total Cover, where there is no trajectory left to curve." },
    { name: "Spike Rounds", group: "Specialty", price: 250, unit: "per 5", availability: "Rare", legality: "Contraband",
      feeds: "Ballistic Sidearms, Longarms", traits: ["Intrusion"],
      desc: "Rounds with a data-fang in the tip: a single-use intrusion package that rides the impact into a target's cyberware or a machine's housing. The bullet is almost an afterthought. The payload is the point.",
      effect: "On Hit (Cyberware or Machinery): Against a target with significant cyberware, a drone, or a smart device, the round deals its normal Ballistic damage and delivers a digital payload. The target makes a Tech Save (DC 14). On a failure, they gain Breached, and any ally currently jacked into the #GRID may immediately attempt a follow-up intrusion against that target's system as if they had already established a Link.",
      limitation: "Against a purely organic target, there is nothing for the payload to talk to. The round deals normal damage and nothing else." },
    { name: "Toxin Rounds", group: "Specialty", price: 120, unit: "per 10", availability: "Uncommon", legality: "Contraband",
      feeds: "Bows, Crossbows, Dart weapons, payload firearms", traits: ["Delivery"],
      desc: "Hollow rounds and bolt-tips filled with whatever the chemist owed you. Slower than a bullet to the heart, and a great deal more frightening to watch arrive.",
      effect: "Damage type becomes the weapon's normal type and Toxic. The target makes a DC 13 Body Save. On a failure, they gain Poisoned for 1 minute.",
      synergy: "On a Critical hit, the target also gains 1 level of Fatigue. The GM may allow variants that substitute Paralyzed or Drowsy for Poisoned." },
    { name: "Tracer Rounds", group: "Specialty", price: 60, unit: "per 10", availability: "Common", legality: "Licensed",
      feeds: "Ballistic Sidearms, Longarms, Machineguns", traits: ["Tracing"],
      desc: "Rounds that burn a bright line through the air and tag what they touch. Makes the next shot easier for everyone on your side. Makes you the easiest thing in the room to find.",
      effect: "The first time you hit a Target each round with tracer ammo, that Target is Traced until the start of your next turn. While Traced, you and your allies gain Edge on ranged attack rolls against that Target.",
      drawback: "Attacks using tracer ammo lose the Silent trait. Any enemy attempting a Perception check to locate your position gains Edge." },
    { name: "Whisper Rounds", group: "Specialty", price: 90, unit: "per 10", availability: "Uncommon", legality: "Restricted",
      feeds: "Ballistic Sidearms, Longarms (no Heavy)", traits: ["Silent"],
      desc: "Subsonic loads that trade the crack of a round breaking the sound barrier for a sound nobody two rooms over will file as a gunshot.",
      effect: "The weapon gains the Silent trait while firing this ammo.",
      limitation: "The rounds carry less energy. Halve the weapon's long-range band (round down) while Whisper Rounds are loaded. They pair best with a weapon that already has a suppressor or the Silent trait, where there is nothing left to give away." },

    /* ---- Specialty Launcher Shells (Grenade Launcher; arc over cover, Agility save vs Weapon Save DC) ----
       `damage` is the Damage column of the Handbook's shell table (PHB 12873 to 12875; the Thermobaric
       Shell's is GM Toolkit 6805). Combat's launcher row takes the loaded shell's damage and traits in
       place of the launcher's own 2d8 Force; a Smoke Shell deals 0 and so has no damage roll. */
    { name: "Concussion Shell", group: "Launcher Shell", price: 50, unit: "each", availability: "Uncommon", legality: "Restricted",
      feeds: "Grenade Launcher", damage: "1d8 Force", traits: ["Explosive (Area 3 Sphere)", "Nonlethal", "Concussive"],
      desc: "A pressure charge that hammers the air instead of filling it with shrapnel. Built to drop a room full of people without painting the walls.",
      effect: "Targets make an Agility Save vs your Weapon Save DC. On a failure, they take full damage, are knocked Prone, and are Staggered until the end of their next turn. On a success, half damage and no conditions." },
    { name: "Incendiary Shell", group: "Launcher Shell", price: 70, unit: "each", availability: "Uncommon", legality: "Restricted",
      feeds: "Grenade Launcher", damage: "2d6 Fire", traits: ["Explosive (Area 3 Sphere)", "Incendiary", "Persistent"],
      desc: "A thermal charge that turns the impact zone into a problem that lasts.",
      effect: "Agility Save vs your Weapon Save DC for half damage. The area becomes a burning zone (Persistent) until the end of the encounter or until extinguished. Anyone that enters or starts its turn in the zone takes 1d6 Fire." },
    { name: "Gas Shell", group: "Launcher Shell", price: 70, unit: "each", availability: "Uncommon", legality: "Restricted",
      feeds: "Grenade Launcher", damage: "1d4 Toxic", traits: ["Explosive (Area 3 Sphere)", "Persistent", "Obscuring"],
      desc: "A canister payload that bursts into a cloud nobody wants to breathe.",
      effect: "The area fills with a lingering cloud (Persistent, lightly Obscuring) until the end of the encounter or until dispersed. Anyone that enters or starts its turn in the cloud makes a Body Save vs your Weapon Save DC or gains Poisoned until it leaves and saves at the start of its next turn." },
    { name: "Smoke Shell", group: "Launcher Shell", price: 40, unit: "each", availability: "Common", legality: "Licensed",
      feeds: "Grenade Launcher", damage: "0", traits: ["Explosive (Area 4 Sphere)", "Obscuring"],
      desc: "The cleanest tool in the bandolier. Puts a wall of gray exactly where you need it, two blocks further than you could throw it.",
      effect: "The area becomes heavily Obscuring until the end of the encounter or until dispersed by wind or force." },
    { name: "EMP Shell", group: "Launcher Shell", price: 80, unit: "each", availability: "Uncommon", legality: "Restricted",
      feeds: "Grenade Launcher", damage: "2d6 Electric and Tech", traits: ["Explosive (Area 3 Sphere)", "Pulse"],
      desc: "A pulse charge that barely touches the meat and ruins everything else.",
      effect: "Against living targets without significant cybernetics, the damage is halved, counts as Electric only, and carries no further effect. Devices, drones, cyberware, powered armor, and smart weapons in the area take full damage and make a Tech Save vs your Weapon Save DC. On a failure, they gain Glitched until the end of their next turn." },
    { name: "Thermobaric Shell", group: "Launcher Shell", price: 100, unit: "each", availability: "Rare", legality: "Contraband",
      feeds: "Grenade Launcher", damage: "3d6 Fire and Force", traits: ["Explosive (Area 3 Sphere)", "Pressure"],
      desc: "A fuel-air charge that breathes in the room before it breathes out fire. In open ground it is brutal. Behind a closed door it is a war crime with a serial number.",
      effect: "Agility Save vs your Weapon Save DC for half damage. In a sealed room the Pressure trait turns the walls against everyone inside." },

    /* ---- Mystech ----
       Never inert. Runs on the Mystech Availability scale, always Counted, and
       every round carries Backlash. See EN.gearCatalog.ammo.mystechNote. */
    { name: "Hex-Etched Rounds", group: "Mystech", price: 600, unit: "per 3", availability: "Legendary", legality: "Contraband", counted: true,
      feeds: "Ballistic Sidearms, Longarms", traits: ["Sticky", "Backlash"],
      desc: "Rounds carved with a decay sigil so fine it looks like a fingerprint. The sigil keeps working after the round stops. Flesh, bone, ceramic plate, it doesn't matter to the etching: it just keeps unraveling the pattern it landed in, and the wound forgets how to be whole.",
      effect: "On Hit: The attack's damage type becomes Entropy. Sticky: Vitality lost to this attack can't be healed by standard Medkits, the Visceral Patch, or swift Resilience Die spends. Restoring it requires a Long Rest or specialized Flow mending." },
    { name: "Resonant Rounds", group: "Mystech", price: 750, unit: "per 3", availability: "Legendary", legality: "Contraband", counted: true,
      feeds: "Ballistic Sidearms, Longarms", traits: ["Armor Bypass", "Backlash"],
      desc: "Rounds tuned to the frequency that the Flow hates to hear. They ignore armor the way a sound ignores a wall, and against anyone carrying a current inside them, they set that current ringing until it shakes something loose.",
      effect: "On Hit: The attack's damage type becomes Resonant. Resonant Armor Bypass: This attack ignores standard Armor DR unless the armor has Resonant Plating. Strain Feedback: A target with a Flow Reservoir makes a Flow Attribute Save (DC 13). On a failure, it gains 1 Stage of Strain." },
    { name: "Genesis Rounds", group: "Mystech", price: 1200, unit: "per 3", availability: "Mythical", legality: "Contraband", counted: true,
      feeds: "Ballistic Sidearms, Longarms", traits: ["Mutating", "Backlash"],
      desc: "Rounds quenched in raw potential, the stuff the Flow uses before it decides what a thing is going to be. They don't tear. They *add*. What grows out of the entry wound is never useful and never stops at once.",
      effect: "On Hit: The attack's damage type becomes Genesis. Mutating: On a hit, the target gains one stack of the Mutating condition (see the Conditions chapter)." }
  ]
};
