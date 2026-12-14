/* ===========================================================================
   ELYSIUM NIGHTS · The #GRID (hacking) data
   Nodes, scanning, ciphers, firewalls, IC, devices, LinkDeath, and the gear
   a Codebreaker / Standard User runs. Transcribed from "The #GRID" (Part 2).
   Prices in Glimmer (𝒢). The #GRID tab reads these tables; the engine derives
   the live Cipher Attack / Save DC / Link math from the character. The rules
   prose renders in the Codex chapter The #GRID (js/codex_grid.js), on both
   desktops; the catalogs (ciphers, rigs, mods) stay on the tab and in the gray
   market. Burner Relays are sold there too since 29 Oct 2026, their card numbers composed from relays below.
   23 October 2026 handoff (costly success): the Active Scanning and Cipher Attack formulas add
   Device Bonus (the Cipher Save DC does not); Black Sun opens with its Cipher Attack and always
   triggers Alert; Hardline Tap no longer carries the Link marker.
   =========================================================================== */
window.EN = window.EN || {};

EN.grid = {
  intro: "The #GRID is the city's shared network of devices, vehicles, sensors, servers, and cyberware. Every connected object throws a digital reflection of itself into the #GRID as a Node. Inside each Node live elements: personas, scripts, programs, and data caches.",

  coreConcepts: [
    { term: "Node", summary: "The digital representation of a device, system, or network segment." },
    { term: "Element", summary: "Anything inside a Node: Personas, programs, IC, anomalies, or data caches." },
    { term: "Link", summary: "A live connection between your device and a Node. A cipher marked ⇋ only works through an active Link." },
    { term: "Cipher", summary: "Illegal hardware modules that let you breach, subvert, or weaponize Nodes." },
    { term: "System Integrity", summary: "How much more damage a Node can take. At 0, the Node is Bricked." },
    { term: "Firewall", summary: "A Node's armor. Its threshold subtracts from every incoming cipher damage roll." },
    { term: "Stability Check", summary: "The save that determines whether you keep your Links online under disruption." },
    { term: "LinkDeath", summary: "The violent severing of a Link instead of a clean close, with psychic backlash." },
    { term: "Cascade Failure", summary: "One involuntary disconnect dragging more Links down with it. Multi-Link only." }
  ],

  /* ---- Nodes (Tier → Security Rating / Cipher Save Bonus / System Integrity) ---- */
  nodeTiers: [
    { tier: "Rudimentary", t: 0, security: 10, saveBonus: 3, integrity: null },
    { tier: "Standard",    t: 1, security: 12, saveBonus: 4, integrity: null },
    { tier: "Improved",    t: 2, security: 14, saveBonus: 5, integrity: 20 },
    { tier: "Advanced",    t: 3, security: 16, saveBonus: 6, integrity: 30 },
    { tier: "Premium",     t: 4, security: 18, saveBonus: 7, integrity: 35 },
    { tier: "Elite",       t: 5, security: 20, saveBonus: 8, integrity: 40 },
    { tier: "Apex",        t: 6, security: 21, saveBonus: 9, integrity: 50 }
  ],
  nodeAttributes: "When a device or vehicle connects to the #GRID, it projects a Node. Security Rating is the DC of your Cipher Attack or Quick Hack. Cipher Save Bonus is the Node's bonus to resist save-based ciphers. System Integrity is how much more damage the Node can take; at 0, the Node is Bricked.",
  hardenedNote: "A Hardened Node adds its Tier as a flat bonus to its Cipher Save Bonus (a Hardened Apex Node has +14 to saves). It applies only to Improved [1] Nodes and up; Tier runs Improved 1, Advanced 2, Premium 3, Elite 4, Apex 5. Reserve this trait for genuinely high-stakes targets: corporate vaults, military mainframes, Pre-Collapse black boxes.",
  lowSecurityNote: "Rudimentary Nodes are the floor of the #GRID: security cameras, cheap smartlocks, and disposable consumer devices. They have no Integrity and no Firewall: a single successful Cipher Attack or Quick Hack bricks, controls, or disables them outright. Standard Nodes (civilian vehicles, commercial smartguns) still lack Integrity, and a successful hit still takes them down, but a Firewall might stand in the way. By default, flip a coin on whether the owner paid for one.",
  /* PHB:9094. The Device Bonus is not a Quick Hack extra: it applies to the Cipher Attack too.
     The book's "(see Smartdeck table for values per tier)" is left out; the tier values are on
     the Smartdeck's gray market card. */
  /* The Quick Hack list (Player's Handbook, 13 Dec 2026): Codebreakers know every one; anyone else knows only the ones a Talent teaches. */
  quickHackList: {
    intro: "Codebreakers know every Quick Hack below. Anyone else knows only the ones a Talent teaches. Each takes one Action, rolls d20 + Tech Modifier + Systems Proficiency Bonus + Device Bonus against the Node's Security Rating, and reaches 12 spaces.",
    columns: ["Quick Hack", "Type", "Effect"],
    rows: [
    { name: "Blackout", tag: "basic", text: "A light, screen, or camera goes dark until the end of your next turn. A dark camera records nothing." },
    { name: "Lockout", tag: "basic", text: "A door, gate, or lock opens or seals, and stays that way until someone with access resets it." },
    { name: "Jam", tag: "basic", text: "The Target can't send or receive comms until the end of its next turn." },
    { name: "Readout", tag: "diagnostic", text: "Learn a Node's Tier, its System Integrity, and one active Link on it." },
    { name: "Stall", tag: "Engineering", text: "A vehicle, lift, or machine stops for one round. A drone is Staggered until the end of its next turn." },
    { name: "Overclock", tag: "Engineering", text: "An ally's drone, smartgun, or cyberlimb gains Edge on its next roll." },
    { name: "Static Veil", tag: "sensory", text: "Cameras and sensors in a 2-space area read static until the end of your next turn. Anyone inside is Hidden from them." },
    { name: "Spoof", tag: "sensory", text: "One sensor sees what you tell it for 1 minute: an empty hall, a friendly ID." }
    ]
  },
  quickHackNote: "A Quick Hack is a single-action d20 hack made under fire, no cipher behind it: same formula as a Cipher Attack. Your Smartdeck's Device Bonus applies to both. Burner Relays and B&E Buddies use their own baked-in Attack Bonus instead of yours.",

  elements: [
    { kind: "Personas", text: "Player avatars and NPC user presence (Standard Users; Power Users like Codebreakers, Sourcerers, #GRID Guardians)." },
    { kind: "Scripts", text: "Constructs (bots, IC), Anomalies (rogue AIs, Flow echoes), Programs (software, daemons)." },
    { kind: "Caches", text: "Files, Logs, Settings." }
  ],

  /* ---- Scanning & Detection ---- */
  scanIntro: "You can't Link, breach, or target a Node you haven't found. Any Node loud enough to broadcast is already on your map, no roll required.\n\nPassive: for anything quieter, compare your Passive Systems (10 + Tech Modifier + Systems Proficiency Bonus, plus any always-on scanning gear) against the Node's Scan DC. Meet or beat it and you clock the Node. This is the default, and most scenes never need more.\n\nActive: when a Node hides better than your Passive can reach, or you suspect something is there, you sweep for it. Out of combat, a Systems (Tech) Dice Pool against the Node's Scan Snag. Under fire, a single Systems check or Quick Hack (d20 + Tech Modifier + Systems Proficiency Bonus + Device Bonus) against the Scan DC, which costs your Action.\n\nMeet the Scan DC or clear the Scan Snag and the Node surfaces. Miss and it stays hidden until something changes: better gear, a better angle, or a reason for the GM to let you try again.",
  scanDcNote: "A Node's Scan DC measures concealment, not power. Assign a Scan DC only to Nodes that are hidden on purpose or strange by nature. Everything else broadcasts.",
  /* Concealment measures how hidden a node is, not how powerful: a Standard smartwatch can be
     Ghosted, an Apex server can sit wide open. Only nodes hidden on purpose (or strange by
     nature) are concealed at all; everything else broadcasts.

     TWO COLUMNS, one per branch, added 2026-09-18. `dc` is what a d20 beats, used by the passive
     check and by a Quick Hack under fire. `snag` is what an out-of-combat Dice Pool is built
     against, and it is NOT derived from the DC: this is a ladder with its own named tiers, so it
     takes one Snag Die per tier in the tier's order, which is the carve-out the Converting a Flat
     DC rule states. Ghosted is the fourth tier and takes 4, where the general formula would read
     its DC 21 as 3. Leaving 5 as headroom is deliberate. */
  scanning: [
    { quality: "Broadcasting",   dc: "none", snag: "none", reads: "Wants to be found: consumer gear, public infrastructure, anything advertising a service. Detected automatically." },
    { quality: "Obscured",       dc: 12,     snag: 1,      reads: "Not hidden on purpose, just lost in the noise." },
    { quality: "Masked",         dc: 15,     snag: 2,      reads: "Wearing another object's face." },
    { quality: "Stealth-Routed", dc: 18,     snag: 3,      reads: "Actively dodging: decoy beacons, bounced signals, corporate concealment." },
    { quality: "Ghosted",        dc: 21,     snag: 4,      reads: "Pre-Collapse black boxes, Flow-shrouded Nodes, things that went dark on purpose." }
  ],
  /* What helps, what hurts: each grants Edge or Snag on the scan, never a DC shift. */
  scanMods: [
    { name: "High Interference", condition: "RF noise, Flow storms, active jamming",       d20: "Snag", pool: "+1 Snag Die" },
    { name: "Clear Space",       condition: "Few competing signals, open sight lines",     d20: "Edge", pool: "+1 Edge Die" },
    { name: "Familiar Ground",   condition: "Maps or prior intel on the Target",           d20: "Edge", pool: "+1 Edge Die" },
    { name: "Specialized Gear",  condition: "A Flow-tuned scanner, a dedicated signal rig", d20: "Edge", pool: "+1 Edge Die" }
  ],
  scanCapNote: "Modifier Stack Cap: situational Edge caps at +2 Edge Dice on a Dice Pool scan. On a d20 or Passive scan, Edge doesn't stack: a second source adds nothing. Gear built to ignore this cap, like the Sweep Suite Plug-In, says so in its own text.",

  /* ---- Links ---- */
  /* PHB:9180-9193. The two Sourcerer sentences sit under their steps in the book. */
  linkEstablish: "1. Identify the target Node within your breach cipher's listed Range. A Sourcerer uses Sprite Tether's range. 2. Roll a Cipher Attack vs. the Node's Security Rating. A Sourcerer rolls a Flow Attack. 3. On success you establish a Link; it persists until severed.",
  linkLimits: "Standard Users: 1 active Link at a time; opening a new Link closes the old one. Sourcerers: maximum active Links equal to Caliber, held open by sprites instead of hardware. Codebreakers: maximum active Links equal to 2 × Caliber; at Level 9 the SysAdmin (Root Access) feature removes the cap entirely, bounded only by Stability Checks. The more Links you hold, the worse a failed Stability Check becomes.",
  stabilityCheck: "A Stability Check is the save that decides whether your Links hold. Whenever you take damage from any source while holding one or more Links (gunfire, a blast wave, an IC Counterattack you intercepted, or LinkDeath feedback itself), make a Body or Wits Save, DC 10 or half the total damage taken that turn, whichever is higher.\n\nSuccess: your Links hold and nothing else happens. Failure: one Link of your choice is torn away, and that severance is a LinkDeath graded by the margin of this same check; there is no second roll, and your remaining Links hold, for the moment.\n\nIf the damage knocks you Unconscious outright, skip the check: falling Unconscious severs every Link on its own terms. In a forced disconnect those Links are gone regardless, and even a pass only softens the landing. Closing a Link voluntarily never requires a roll and carries no backlash of any kind.",

  /* ---- Ciphers ---- */
  cipherAnatomy: "Every cipher lists these. Linking: if marked ⇋, it requires an active Link. Activation: Action, Swift Action, or Impulse Action. Range / Area: as listed. Components: voice, gestures, keyed input, plus any required physical modules. Runtime: instant, round-based, or scene-based. Type: Breach, Utility, Combat, Defensive, Control, Detection. Attack / Save: whether you roll a Cipher Attack or the Node makes a Cipher Saving Throw.",
  cipherAttackFormula: "Cipher Attack: d20 + Tech Modifier + Systems Proficiency Bonus + Device Bonus vs. Node's Security Rating.",
  cipherSaveFormula: "Cipher Save DC: 8 + Tech Modifier + Systems Proficiency Bonus. Nodes resist save-based ciphers with d20 + Cipher Save Bonus.",
  cipherOutcomes: "Node fails its save: cipher takes full effect. Node succeeds: cipher is resisted, and IC automatically retaliates.",
  cipherComplexityNote: "Complexity runs 0 to 5. Standard Users run Complexity 0; Complexity 1+ is Power User territory, and a Codebreaker's Smartdeck sets their ceiling. The one exception is a B&E Buddy's baked-in suite, which runs at the Buddy's own tier in anyone's hands. Casting cost (Codebreaker): Complexity 0 free; 1 to 3 cost 1 Bandwidth; 4 to 5 cost 2 Bandwidth; Signature ciphers a flat 1 Bandwidth. A deck with the Quantum Core trait runs Complexity 4 and 5 for 1 Bandwidth instead of 2.",
  cipherDamage: [
    { complexity: "Standard", c: 0, roll: "1d6" },
    { complexity: "Improved", c: 1, roll: "2d6" },
    { complexity: "Advanced", c: 2, roll: "3d6" },
    { complexity: "Premium",  c: 3, roll: "4d6" },
    { complexity: "Elite",    c: 4, roll: "5d6" },
    { complexity: "Apex",     c: 5, roll: "6d6" }
  ],
  cipherDamageNote: "Combat ciphers roll damage by Complexity. Subtract the target Node's Firewall Damage Threshold (if any) from the roll; whatever remains comes off the Node's System Integrity. A roll reduced to 0 or less is discarded entirely. At 0 System Integrity the Node is Bricked. A Node with no System Integrity (N/A) is Bricked by any cipher damage that gets past its Firewall.",
  minionRule: "Rudimentary and Standard Nodes ignore the Firewall-threshold rule: they have no Integrity to whittle down, so any successful cipher hit bricks them outright.",

  /* ---- Firewalls (node armor) ---- */
  firewalls: [
    { tier: "Standard", price: 400,  securityBonus: 2, threshold: 2 },
    { tier: "Improved", price: 800,  securityBonus: 3, threshold: 3 },
    { tier: "Advanced", price: 1200, securityBonus: 4, threshold: 4 },
    { tier: "Premium",  price: 1800, securityBonus: 5, threshold: 5 },
    { tier: "Elite",    price: 2500, securityBonus: 6, threshold: 6 },
    { tier: "Apex",     price: 3500, securityBonus: 7, threshold: 7 }
  ],
  firewallNote: "Firewalls are armor, not Integrity. Security Bonus adds to the Node's Security Rating. The Damage Threshold subtracts from every incoming cipher damage roll before it touches System Integrity. Damage reduced to 0 or less is discarded.",

  /* ---- Intrusion Countermeasures ---- */
  icIntro: "IC are scripts that live inside Nodes. When a Node resists a cipher, whether by succeeding its Cipher Saving Throw or by turning aside a Cipher Attack that missed its Security Rating, the resident IC triggers one response. Higher tiers gain additional response types; the GM selects which fires based on the situation. No additional dice are needed to determine whether IC triggers.",
  ic: [
    { tier: "Basic",      price: 300,  detection: 1, responses: ["Alert"] },
    { tier: "Advanced",   price: 600,  detection: 2, responses: ["Alert", "Analyze"] },
    { tier: "Adaptive",   price: 900,  detection: 3, responses: ["Alert", "Analyze", "Counterattack"] },
    { tier: "Aggressive", price: 1300, detection: 4, responses: ["Alert", "Analyze", "Counterattack", "Lockdown"] }
  ],
  icCounter: [ { tier: "Adaptive", dmg: "3d6" }, { tier: "Aggressive", dmg: "4d6" } ],
  icDetectionNote: "Detection Bonus applies to IC's contested Wits-based checks against your Stealth, Systems, or Flow tricks (flat in combat; Edge Dice in Dice Pools).",
  icResponses: [
    { name: "Alert", text: "The IC silently logs the breach attempt and your digital signature. You aren't notified. The GM tracks the trace, potentially advancing a security clock, dispatching a #GRID Guardian, or triggering physical response forces." },
    { name: "Analyze", text: "The Node's Cipher Save Bonus increases by +2 against this specific hacker for the rest of the scene. The bonus stacks if Analyze triggers again." },
    { name: "Counterattack", text: "Hostile code fires back down the cipher's attack vector. Roll damage by IC tier (Adaptive 3d6, Aggressive 4d6). It normally hits your Smartdeck or B&E Buddy: subtract that device's Firewall Damage Threshold (if any), and the remainder comes off its System Integrity. A Codebreaker may intercept the hit personally instead. A Sourcerer has no device to eat the hit and no Firewall to reduce it: take the rolled damage as unreduced Psychic damage, then make a Stability Check as normal." },
    { name: "Lockdown", text: "(Aggressive only) The IC traps you inside the compromised Node. You cannot voluntarily disconnect for 1d4 rounds, AND a #GRID Guardian is dispatched. You choose:\n\nWait it out: remain trapped, hoping to escape before the Guardian arrives. Other ciphers still function, but every action draws further attention.\n\nCut bait and run: force-sever every Link you hold to escape, the locked Node and all the rest. This is a forced disconnect and triggers LinkDeath immediately." }
  ],
  interceptionNote: "Codebreaker Damage Interception: when an IC Counterattack triggers, a Codebreaker may choose, before the damage is rolled, to intercept the hit personally instead of letting their Smartdeck eat it. Either way the damage is rolled once and reduced by the deck's Firewall Damage Threshold (if any). Let the deck eat it: the remainder subtracts from the Smartdeck's System Integrity. Intercept: the remainder lands on you as Psychic damage, and you must then make a Stability Check to maintain your Links.",

  /* ---- Devices & System Integrity ---- */
  durabilityNote: "Smartdecks and B&E Buddies track System Integrity like any Node, and damage subtracts from it. Unlike Rudimentary and Standard infrastructure, a device never bricks on a single hit. Cipher damage tests the device's Firewall first (if it has one) and the remainder comes off System Integrity; physical damage ignores Firewalls and lands at full value. At 0 Integrity the device is Bricked, completely inoperative: all active Links sever immediately, triggering LinkDeath as a forced disconnect, and it must be repaired before it can be used again.",
  /* FG-07. Two Handbook passages (Your Deck Is a Node, Mounted Firewalls), trimmed. The book's
     "Two rules keep gear from playing by infrastructure rules" bullets are the durabilityNote
     above, so deckNode stops before them and takes the passage's last sentence. */
  deckNode: "Every powered device you carry projects a Node of its own. A device's Node takes its Security Rating and Cipher Save Bonus from the Node Attributes table at the device's own tier. A Standard Smartdeck projects a Tier 0 Node (Security Rating 12, Cipher Save Bonus +4); an Apex deck projects a Tier 5 Node (Security Rating 21, +9). B&E Buddies do the same at their tiers. This is the Security Rating the deck's own traits defend (Encrypted Comms), the Node an enemy Codebreaker has to breach to reach your hardware, and the signature IC logs when an Alert fires against you. Its System Integrity, though, is its own, listed on its equipment table. What an enemy who breaches your deck's Node can reach from there is the GM's call.",
  mountedFirewall: "A Smartdeck can mount one Firewall from the Firewall table. It costs no Mod Slot, just the Glimmer. Its Security Bonus adds to the Deck-Node's Security Rating. Its Damage Threshold subtracts from every incoming cipher damage roll, IC Counterattacks included, and is the number a Codebreaker subtracts when they intercept an IC Counterattack personally.\n\nA Firewall can't stop LinkDeath feedback: that surge comes up the Links you opened yourself, inside the wall.\n\nA B&E Buddy can't mount a Firewall. A Burner Relay's Node lives for the moment it fires and matters to nobody.",

  /* The two repair paths, one row each, so the Codex can address each by name (the Bricked
     condition cites "Field Repair (Partial)" in The #GRID, which is gd-repair/field-repair-partial).
     It was one string, `repair`, that nothing rendered; the words are unchanged. */
  repairs: [
    { name: "Downtime Repair (full restore)", text: "During 8 hours of Downtime, restore a device to full System Integrity at 𝒢10 per 5 Integrity restored (round up); a Bricked device also needs replacement parts at 𝒢100 × (Tier+1)." },
    { name: "Field Repair (Partial)", text: "With 1 hour of work and a successful Engineering Dice Pool check, restore 5 System Integrity per successful Edge die, up to the device's missing total. Field repair can't recover a Bricked device. Only Downtime can do that. This is the one exception to the general Bricked condition, which allows partial field repair everywhere else." }
  ],

  /* ---- LinkDeath ---- */
  linkDeathIntro: "LinkDeath is a Link torn away instead of closed cleanly. A Link severs involuntarily in one of two ways: a failed Stability Check tears away one Link of your choice, or a forced disconnect rips away every Link involved at once (your deck is Bricked while you hold Links, a device you are Linked to is physically destroyed, or you 'cut bait and run' to escape a Lockdown). Either way, the price is paid per Link.",
  /* FG-09. PHB:9521 (Forced Disconnects), PHB:9537 (the single grading check) and the Falling
     Unconscious paragraph. Three kinds of severance, three paragraphs: a failed Stability Check
     (graded by its own margin), falling Unconscious (the one that spills past the deck in full),
     and a forced disconnect (through the deck first, then one Stability Check that only grades). */
  linkDeathResolution: "Every Link severed involuntarily deals 2d6 Psychic damage in feedback; when several go at once, roll 2d6 per severed Link as one pool. The margin of the failed Stability Check grades the landing. Failed by 4 or less, the soft landing: take half the feedback and be Dazed until the end of your next turn. Failed by 5 or more, the hard landing: take the full feedback and fall Unconscious (at the end of each of your turns while Unconscious, make a Wits Save against the same DC to wake, Dazed until the end of your next turn).\n\nFalling Unconscious while linked: falling Unconscious for any reason severs every Link you still hold, and every one of them still discharges its feedback. Roll 2d6 per severed Link as one pool. Your Smartdeck stands in the way first: the pool subtracts from its remaining System Integrity, and no Firewall applies. If the deck hits 0 it is Bricked, and every point beyond what it absorbed spills into you as Psychic damage, in full, with no check to soften it. A deckless user takes the whole pool.\n\nForced disconnects (your deck is Bricked while you hold any active Links, a device you are Linked to is physically destroyed, or you cut bait and run to escape a Lockdown) tear away every Link involved at once, with no check to save them. Roll the feedback as one pool, 2d6 Psychic damage per Link severed. Your Smartdeck stands in the way first: the pool subtracts from its remaining System Integrity, and no Firewall applies. A deck already Bricked has nothing left to give, so that trigger spends the whole pool on you by default. A deckless user takes the full pool. Then make a single Stability Check against what is left. It can't save the Links; it only grades the landing. Pass, or fail by 4 or less: the soft landing, half the surviving feedback and Dazed until the end of your next turn. Fail by 5 or more: the hard landing, the full surviving feedback and you fall Unconscious. If the disconnect tore away only some of your Links, the feedback can cascade into the survivors.",
  cascadeFailure: "A Cascade Failure is one involuntary disconnect dragging more Links down with it. Feedback is damage, and you are still Linked: each severed Link's feedback adds to the turn's damage total and immediately forces a fresh Stability Check for the Links you have left, at the higher DC that total now sets. Every failure tears away another Link and deals its own feedback. A cascade ends one of three ways: you pass a check and the survivors hold, you run out of Links, or you fall Unconscious and everything left discharges at once.",
  standardUserLinkDeath: "Standard Users don't connect deeply enough to take Psychic damage from a disconnect. When a Standard User suffers LinkDeath, the feedback hits the B&E Buddy instead: roll it and subtract it from the Buddy's System Integrity. However hard the landing, the user is Dazed until the end of their next turn, takes no personal damage, and never falls Unconscious from the disconnect. If the feedback zeroes the Buddy it is Bricked and the rest of the surge dissipates; a Standard User doesn't run deep enough for the spill to reach them.",
  sourcererLinkDeath: "As an Impulse Action when LinkDeath lands on them, a Sourcerer may take 1 Wound to ground the feedback through their resonance: treat their landing as a soft landing (half the Psychic damage, Dazed until the end of their next turn) no matter how hard the severance hit. If something else has already dropped them and the severance fires while they are going down, they may still spend the Impulse and the Wound to ground the backlash to that same soft tier. It spares them the feedback; it doesn't undo the wound that put them there.",
  guardians: "#GRID Guardians are elite corporate counter-hackers with admin access over entire Node clusters, not scripts. If a Guardian tracks your digital signature, they can send armed physical security teams to your exact location.",

  /* ---- Repertoire economy ---- */
  repertoireNote: "A Repertoire is everything a Codebreaker has ready to fire: the ciphers they can load into a Smartdeck or Burner Relay.\n\nAcquire it clean: integrate any cipher in the Cipher Library by spending the Material Cost and 8 uninterrupted hours of Downtime. No Dice Pool checks required.\n\nCraft it: the materials cost half (the Craft column). It is a Project on the Dice Pool Method. Primary Skill: Systems (Tech) or Engineering (Tech). Kit: Codebreaker Suite, with the Smartdeck Peripheral Kit helping. Project Tier scales to Complexity: 0 to 1 Simple, 2 to 3 Standard, 4 to 5 Advanced. Salvaging code from a spent Burner Relay or a scavenged cipher can cut the materials further. A Failure burns the interval and the parts. A Mixed Result lands a flawed cipher (a reduced Cipher Save DC, or an Alert that trips on first use each scene) until you tear it down and rebuild it. A Critical Failure is a genuine setback.\n\nBurn a Relay: no skill, no integration, no Downtime. A Burner Relay fires a cipher once and dies.\n\nInventing a wholly new cipher is a Prototype-tier Project, worked out with the GM.\n\nBack up your Repertoire regularly. Doing so removes the need for new Downtime integration if the live copy is lost; the Recovery column is the cost. Slotted ciphers remain usable until the deck is lost or Bricked.",
  /* Six tiers, Standard [0] through Apex [5]. craft = half materials as a Project,
     material = Acquire Clean (no roll), recovery = restore from backup. */
  cipherCosts: [
    { tier: "Standard", cx: 0, craft: 25,  material: 50,  recovery: 10 },
    { tier: "Improved", cx: 1, craft: 50,  material: 100, recovery: 20 },
    { tier: "Advanced", cx: 2, craft: 75,  material: 150, recovery: 30 },
    { tier: "Premium",  cx: 3, craft: 100, material: 200, recovery: 40 },
    { tier: "Elite",    cx: 4, craft: 150, material: 300, recovery: 50 },
    { tier: "Apex",     cx: 5, craft: 250, material: 500, recovery: 60 }
  ],

  /* ============================ EQUIPMENT ============================ */
  /* Smartdecks · the Codebreaker's Power-User rig. Mod Slots = Tier; System
     Integrity is listed per tier (gear runs tougher than infrastructure).
     maxComplexity is the book's MAX COMPLEXITY column, 1 2 3 4 5 5 (PHB:9834): Tier + 1, or the
     top of the library, whichever comes first, so the Apex deck stops at 5 and never reads 6.
     The gray market cards (tail of this file) compose their numbers from these rows. */
  smartdecks: [
    { tier: "Standard", t: 0, price: 450,   deviceBonus: 0, trait: "Hacking Tool",              modSlots: 0, integrity: 20, maxComplexity: 1 },
    { tier: "Improved", t: 1, price: 1200,  deviceBonus: 1, trait: "Encrypted Comms",           modSlots: 1, integrity: 30, maxComplexity: 2 },
    { tier: "Advanced", t: 2, price: 3000,  deviceBonus: 1, trait: "Trace-Resistant Signature", modSlots: 2, integrity: 35, maxComplexity: 3 },
    { tier: "Premium",  t: 3, price: 6500,  deviceBonus: 2, trait: "Encrypted Channel",          modSlots: 3, integrity: 40, maxComplexity: 4 },
    { tier: "Elite",    t: 4, price: 11000, deviceBonus: 2, trait: "Adaptive Buffer",            modSlots: 4, integrity: 50, maxComplexity: 5 },
    { tier: "Apex",     t: 5, price: 18000, deviceBonus: 3, trait: "Quantum Core",               modSlots: 5, integrity: 55, maxComplexity: 5 }
  ],
  smartdeckTraitNote: "A Smartdeck is the Codebreaker's rig: every roll through the deck is still your Tech and your Systems training, with the hardware adding its Device Bonus. Governing Skill: Systems (Tech or Wits). Tech runs the load-bearing math (Bandwidth, Cipher Attacks, Cipher Save DC, Links); Wits applies to general Systems checks made through the deck.\n\nMax Complexity is Tier + 1, or the top of the library, whichever comes first: the deck can't execute a cipher above it. Your Repertoire can hold anything you can pay for; the deck decides what actually runs. To fire above your ceiling, slot the cipher into a Burner Relay and roll for it.\n\nMod Slots equal Tier, and each mod install or swap takes 1 hour of Downtime. You can own as many decks as you can pay for, but only one is live at a time, and every roll that runs through a deck runs through that one. When you upgrade, the old deck's mods can be reseated at 1 hour each, and your Repertoire restores from backup.\n\nEach Smartdeck has the trait on its tier row, and keeps all lower traits too (an Apex deck has every trait).",
  smartdeckTraits: [
    { name: "Hacking Tool", text: "Baseline Smartdeck capability. The deck can execute Power User ciphers up to its Max Complexity, maintain Links, and provide its listed Device Bonus to Cipher Attacks. Every Smartdeck has this trait." },
    { name: "Encrypted Comms", text: "Voice, text, and data are encrypted by default. Tracking, intercepting, or decrypting requires a Systems check vs. the deck's Security Rating." },
    { name: "Trace-Resistant Signature", text: "IC rolls its contested checks against you with Snag. It still logs a trace, but the trace points somewhere fuzzy." },
    { name: "Encrypted Channel", text: "Immune to passive Alert traces: the deck doesn't register in the slow corporate dragnets. Active hostile code still finds you." },
    { name: "Adaptive Buffer", text: "Stability Check DCs against you are reduced by 2." },
    /* The Bandwidth discount is THIS TRAIT'S rule, not a
       property of the Apex tier. An Apex deck gets it because an Apex deck carries Quantum
       Core, which is a different sentence with the same effect today and a different one the
       moment anything else grants the trait. */
    { name: "Quantum Core", text: "Once per scene, reroll a failed Cipher Attack. Ciphers of Complexity 4 or 5 cost 1 Bandwidth instead of 2." }
  ],

  /* B&E Buddy · the Standard-User rig. System Integrity is listed per tier. */
  buddies: [
    { tier: "Standard", t: 0, price: 250, attack: 3, saveDc: 11, maxNode: 0, integrity: 15 },
    { tier: "Improved", t: 1, price: 500, attack: 5, saveDc: 13, maxNode: 1, integrity: 20 },
    { tier: "Advanced", t: 2, price: 900, attack: 7, saveDc: 15, maxNode: 2, integrity: 30 }
  ],
  buddyNote: "A B&E Buddy is a handheld rig for anyone who never trained as a Power User. User Type: Standard User; anyone who can hold it can run it. It fires with its own baked-in Attack Bonus and Save DC; your training never enters into it. Governing Skill: Systems (Tech), for scans and general checks run through the Buddy. Buddy-Node: it projects a Node at the Buddy's own tier.\n\nSuite only: a Buddy runs its baked-in Cipher Suite and nothing else; it can't execute Repertoire ciphers, mount a Firewall, or take hardware mods.\n\nCipher Complexity: each suite cipher's Complexity matches the tier of the Buddy in use (Standard 0, Improved 1, Advanced 2), and the tier modifier applies as a flat bonus to whatever the cipher does (Save DC, duration, scanning bonus).\n\nHardware Lockout: attempting to breach a Premium or higher Node makes the Buddy audibly spark and refuse the connection, taking 5 System Integrity damage from the rejection; the hack fails before it can begin.",
  buddyCiphers: [
    { name: "Node Sweeper", type: "Utility", activation: "1 Action", range: "Self (Area 6 radius)", text: "Sweep the area for devices and Nodes. Automatically reveals every hidden Node whose Scan DC is 12 + (3 × the Buddy's Tier) or lower: Obscured for a Standard [0] Buddy, Masked for an Improved [1], Stealth-Routed for an Advanced [2]. More deeply hidden Nodes still require an active Systems (Tech) scan against their Scan DC. No Cipher Save is involved." },
    { name: "Access Spike", type: "Breach", activation: "1 Action", range: "12 spaces", text: "Cipher Attack vs. Node Security Rating. On hit, establish a Link (lasts 8 hours)." },
    { name: "Access Override ⇋", type: "Utility", activation: "1 Action", range: "Touch (Linked)", text: "Target an electronic lock on a Linked Node. Node rolls Cipher Save vs. the Buddy's DC. • **Fail:** Lock or unlock the mechanism. • **Success:** Lock resists; IC retaliates." },
    { name: "Hijack Stream ⇋", type: "Detection", activation: "1 Action", range: "12 spaces", text: "Intercept video/audio from a Linked device. Node rolls Cipher Save vs. the Buddy's DC. • **Fail:** Clone or reroute the feed. • **Success:** Access denied; IC retaliates." },
    { name: "Data Probe ⇋", type: "Detection", activation: "1 Action", range: "Self (via Link)", text: "Probe a Linked Node for files/logs/configs. Grants Edge on Investigation or Systems searches." },
    { name: "Data Extraction ⇋", type: "Utility", activation: "1 Swift Action", range: "Touch", text: "Copy identified files from a Linked Node. Node rolls Cipher Save vs. the Buddy's DC. • **Fail:** Clean copy, no trace. • **Success:** You still get the data, but IC retaliates and leaves a forensic trail." }
  ],

  /* Burner Relays · disposable single-shot, anyone can fire. */
  relays: [
    { tier: "Standard", t: 0, price: 100,  saveDc: 13, attack: 5,  maxNode: 0 },
    { tier: "Improved", t: 1, price: 200,  saveDc: 15, attack: 7,  maxNode: 1 },
    { tier: "Advanced", t: 2, price: 350,  saveDc: 17, attack: 9,  maxNode: 2 },
    { tier: "Premium",  t: 3, price: 500,  saveDc: 18, attack: 10, maxNode: 3 },
    { tier: "Elite",    t: 4, price: 750,  saveDc: 19, attack: 11, maxNode: 4 },
    { tier: "Apex",     t: 5, price: 1000, saveDc: 21, attack: 12, maxNode: 5 }
  ],
  /* FG-11. PHB:9617-9627 and the Codebreaker Special paragraph (PHB:9702). The Dice Pool bands
     are the book's: a Dice Pool fails at a margin of -1 to -2 and crit-fails at -3 or worse, a
     tighter scale than the d20's -1 to -4 and -5 or worse. */
  relayNote: "A Burner Relay is disposable, overclocked, and single-shot. Anyone can fire one; after it fires, both the Relay and the cipher are gone. If the cipher's Complexity exceeds what you could normally run (Complexity 0 for a Standard User, your deck's Max Complexity for a Codebreaker), roll a Systems (Tech) check, DC 10 + cipher Complexity (or Snag Dice equal to cipher Complexity out of combat).\n\nSuccess: full power.\n\nFailure (margin -1 to -4 on a d20, or -1 to -2 on a Dice Pool): Save DC and Attack Bonus reduced by 2 (or 2 fewer Edge Dice).\n\nCritical Failure (Nat 1, margin -5 or worse on a d20, or -3 or worse on a Dice Pool): the Relay sparks and dies instantly, cipher lost.\n\nCodebreaker Special: extract a cipher from an unused Relay into your Repertoire during Downtime. Once extracted, the Relay is empty. If a Codebreaker slots a Repertoire cipher into a Relay and fires it, that instance is consumed.",

  /* Smartdeck hardware modifications. avail/legal drive the gray-market listing. */
  mods: [
    { key: "heatsinks",   name: "Reinforced Heatsinks", price: 600,  slots: 1, type: "System Integrity", avail: "Uncommon", legal: "Restricted",
      text: "Repurposed gaming-rig cooling: aluminum fins, copper piping, thermal paste applied with a steady hand. Increases the deck's System Integrity by +15. Once per deck.", bonus: { integrity: 15 } },
    { key: "sweep",       name: "Sweep Suite Plug-In", price: 800,  slots: 1, type: "Scanning", avail: "Uncommon", legal: "Restricted",
      text: "Military-grade detection libraries. Edge on all Scanning checks, and on Systems checks made to detect hidden, camouflaged, or hardened Nodes. Doesn't interact with the Modifier Stack Cap." },
    { key: "burnnotice",  name: "Burn Notice Module", price: 900,  slots: 1, type: "Trace Evasion", avail: "Rare", legal: "Contraband",
      text: "If the deck is Bricked by a LinkDeath failure (including Cascade), it wipes its memory and routes a false ping; the enemy Node rolls with Snag to trace your physical location." },
    { key: "icebreaker",  name: "IC-Breaker Algorithm", price: 1200, slots: 1, type: "Failure Mitigation", avail: "Rare", legal: "Contraband",
      text: "On a critical failure (margin -5 or worse on d20, or -3 or worse on a Dice Pool) of a Systems check to breach a Node, spend 5 System Integrity from the Smartdeck to downgrade it to a standard Failure, preventing immediate lockout." },
    { key: "coprocessor", name: "Overclocked Coprocessor", price: 1500, slots: 1, type: "Action Economy", avail: "Rare", legal: "Contraband",
      text: "As an Impulse Action, spend 1 Bandwidth to accelerate one Cipher by one step (Action→Swift, Swift→Impulse). No per-encounter limit." },
    { key: "trigger",     name: "Trigger Cache", price: 1800, slots: 1, type: "Bandwidth", avail: "Rare", legal: "Contraband",
      text: "A pre-loaded volatile memory bank that buffers your most-used routines into a hot pipeline. At the start of each combat encounter, gain 2 Temporary Bandwidth. These Temporary Bandwidth points can take your available Bandwidth above its normal maximum. Any unspent temporary points expire at the end of the encounter. The cache is fragile: if your deck is Bricked at any point, the Temporary Bandwidth is lost immediately." },
    { key: "redline",     name: "Redline Lattice", price: 2800, slots: 2, type: "Multi-Link", avail: "Rare", legal: "Contraband",
      text: "Maintain one additional active Link beyond your normal maximum. Downside: Stability Check DCs against you +2, and any Alert response upgrades to also include Analyze, even from Basic IC.", bonus: { links: 1 } },
    { key: "crown",       name: "Crown Spike Array", price: 3500, slots: 2, type: "Offensive Multi-Target", avail: "Rare", legal: "Contraband",
      text: "As an Action, cast one cipher and apply it to two Linked Nodes simultaneously, paying its Bandwidth cost once (both save independently). Downside: IC Counterattack damage against you is rolled twice, taking the higher total (damage rolls never take Edge), and you land in corporate threat databases fast." },
    { key: "predator",    name: "Predator Stack", price: 4000, slots: 2, type: "Offensive Bonus", avail: "Rare", legal: "Contraband",
      text: "+2 to Cipher Attack rolls against Advanced or higher Nodes, and +1 to your Cipher Save DC against the same. Downside: each successful breach of an Advanced+ Node leaves a forensic hash; gain 1 Heat with that Node's owning faction." }
  ]
};

/* Surface the hardware mods in the gray market (gear catalog), single source of
   truth: the mechanics live in EN.grid.mods, the storefront listing is derived
   from them. grid.js (data) loads after gear_tools.js, so the catalog exists. */
(function () {
  if (!EN.gearCatalog || !EN.gearCatalog.tools || !EN.grid) return;
  var items = EN.gearCatalog.tools.items;
  (EN.grid.mods || []).forEach(function (m) {
    if (items.some(function (i) { return i.name === m.name; })) return;   // idempotent
    items.push({
      name: m.name, bucket: "rigs", group: "Hardware Mods", modKey: m.key,
      price: m.price, availability: m.avail || "Rare", legality: m.legal || "Restricted",
      effect: "Smartdeck mod · " + m.type + " · " + m.slots + (m.slots === 1 ? " slot" : " slots") + ". Install on the #GRID tab.",
      desc: m.text
    });
  });
})();

/* Surface the rig numbers on the gray market cards, composed from the tier tables (FG-01).
   The nine Smartdeck and B&E Buddy rows in gear_tools.js carry no `effect` of their own: this
   file loads after it, so the card reads the same numbers the engine does and the two can never
   drift apart again (the hand-typed strings had every Integrity wrong, the Apex deck at
   Complexity 0-6 and every Buddy's Node Tier one step high). PHB:9834 and PHB:9840 for the
   Smartdecks, PHB:9731 and PHB:9733 for the Buddies. The card prints "Integrity", the book's
   word, not "HP". A Smartdeck's trait is its own tier row's trait; the lower ones are implied. */
(function () {
  if (!EN.gearCatalog || !EN.gearCatalog.tools || !EN.grid) return;
  function slots(n) { return n + (n === 1 ? " mod slot" : " mod slots"); }
  function rowFor(list, tier) {
    for (var i = 0; i < (list || []).length; i++) if (list[i].tier === tier) return list[i];
    return null;
  }
  EN.gearCatalog.tools.items.forEach(function (it) {
    if (!it || !it.deckType || !it.deckTier) return;
    var r;
    if (it.deckType === "smartdeck") {
      r = rowFor(EN.grid.smartdecks, it.deckTier);
      if (r) it.effect = "+" + r.deviceBonus + " Device Bonus · Integrity " + r.integrity + " · " + slots(r.modSlots)
        + " · runs Complexity 0-" + r.maxComplexity + ". Trait: " + r.trait + ".";
    } else if (it.deckType === "buddy") {
      r = rowFor(EN.grid.buddies, it.deckTier);
      if (r) it.effect = "+" + r.attack + " atk · DC " + r.saveDc + " · Integrity " + r.integrity + " · max Tier " + r.maxNode + " Nodes.";
    }
  });
  // Burner Relays: their own baked-in numbers, single-shot, loaded with a cipher of the matching Complexity
  EN.gearCatalog.tools.items.forEach(function (it) {
    if (!it || !it.relayTier) return;
    var r = rowFor(EN.grid.relays, it.relayTier);
    if (r) it.effect = "+" + r.attack + " atk · DC " + r.saveDc + " · max Tier " + r.maxNode + " Nodes · single-shot, loaded with a Complexity " + r.t + " cipher.";
  });
})();

/* ============================ CIPHER LIBRARY ============================
   The acquirable ciphers (Complexity 1-5). The universal suite that ships with
   every rig lives in EN.grid.buddyCiphers: Complexity 0 on a Smartdeck, and on a
   B&E Buddy the same six ciphers run at the Buddy's own tier. cat = Offense /
   Manipulation / Protection; link = the ⇋ "requires an active Link" flag;
   signature = the tier's flat-1-Bandwidth signature cipher. */
EN.grid.cipherTierNames = ["Standard", "Improved", "Advanced", "Premium", "Elite", "Apex"];

/* A Trauma Rig is powered gear, so like a Smartdeck it projects a #GRID node at
   its own tier. Derived here rather than in the Stitcher data because the shared
   Standard-to-Apex tier scale lives in EN.grid, and this file loads after the
   class data. Bracket notation matches how EN.vehicles states a Node Tier. */
((EN.traumaRigs && EN.traumaRigs.tiers) || []).forEach(function (r) {
  var nm = EN.grid.cipherTierNames[r.t] || EN.grid.cipherTierNames[0];
  r.nodeTierName = nm;
  r.nodeTier = nm + " [" + r.t + "]";
});
/* `activation` is the action cost, and it was `exec` until 2026-09-18. Part 2 renamed the
   printed label from "Execution:" to "Activation:" because it collided with the Operator's
   class resource, which was then also called Execution (renamed Discipline on 5 Nov 2026). The app never printed the
   old label, so nothing visible was wrong, but the key now matches both the book and the gear
   side, where `it.activation` has always been the action-cost field (inventory.js renders it
   under an "Activation:" heading). One name for one idea across both halves of the catalog.
   Never persisted: a save stores cipher NAMES, so this rename carries no migration. */
EN.grid.ciphers = [
  /* ---- Complexity 1 · Improved ---- */
  { name: "Logic Bomb", cx: 1, cat: "Offense", sub: "Combat", activation: "1 Action", range: "12 spaces", runtime: "Instant", signature: true,
    text: "Inject malicious code into a target Node. Cipher Attack vs. Security Rating. On hit, roll **2d6 damage**. Subtract the Node's Firewall Damage Threshold (if any); the remainder comes off its System Integrity. **Signature:** Costs 1 Bandwidth regardless of Complexity." },
  { name: "Shrapnel Code", cx: 1, cat: "Offense", sub: "Combat", activation: "1 Action", range: "Area 6 cone", runtime: "Instant",
    text: "Spray corrupted code in a cone. Each Node in the cone rolls Cipher Save vs. your DC. Roll 2d6 damage once; every Node that fails subtracts its own Firewall Damage Threshold from that roll and takes the remainder to its System Integrity." },
  { name: "Hardline Tap", cx: 1, cat: "Offense", sub: "Breach", activation: "1 Action", range: "Touch", runtime: "Link lasts 8 hours",
    text: "Establish a Link to a Node by physically interfacing with a wired access port. Cipher Attack vs. Security Rating, made with Edge. Wired Links can't be detected by passive scans and are immune to Alert traces while you remain physically connected." },
  { name: "Spoof Persona", cx: 1, cat: "Manipulation", sub: "Utility", activation: "1 Action", range: "Self (via Link)", runtime: "10 minutes", link: true,
    text: "Forge your digital signature inside a Linked Node, appearing as a legitimate user. Node rolls Cipher Save vs. your DC. On failure, IC and Guardians treat you as authorized for the duration. On success, your signature is flagged and Alert triggers automatically." },
  { name: "Cold Boot", cx: 1, cat: "Manipulation", sub: "Control", activation: "1 Action", range: "Touch (Linked)", runtime: "Instant", link: true,
    text: "Force a hard restart on a Linked Node. Node rolls Cipher Save vs. your DC. On failure, the Node reboots for 1d4 rounds, during which all IC is offline and all elements within are disabled. The Link breaks cleanly when reboot completes." },
  { name: "Tracker Scrub", cx: 1, cat: "Manipulation", sub: "Utility", activation: "1 Action", range: "Self (via Link)", runtime: "Instant", link: true,
    text: "Erase your access logs from a Linked Node. Node rolls Cipher Save vs. your DC. On failure, all evidence of your presence in the Node's logs is wiped. On success, the logs harden against tampering, and the Node's IC gains Edge on its contested checks against you from then on." },
  { name: "Hotwire", cx: 1, cat: "Manipulation", sub: "Control", activation: "1 Action", range: "Touch (Linked)", runtime: "Instant", link: true,
    text: "The street version of taking the controls, and the first taste of a protocol you will spend a career perfecting. Force a Linked device to perform a single basic action you dictate, right now. Node rolls Cipher Save vs. your DC. On failure, the device does one thing it is built to do and you have the authority to command: a turret takes one shot at a Target you pick, a door cycles, a parked car lurches forward a few spaces, a drone moves its Speed. One command, then your grip slips and the device belongs to its owner again. On success, the command is refused and IC retaliates." },
  { name: "Live Tap", cx: 1, cat: "Manipulation", sub: "Utility", activation: "1 Action", range: "Self (via Link)", runtime: "1 scene", link: true,
    text: "Where Hijack Stream grabs a feed and runs, Live Tap settles in to listen. Open a quiet channel into a Linked Node carrying audio or video and ride it live for the rest of the scene. Node rolls Cipher Save vs. your DC. On failure, you see and hear everything the Node does, in real time, hands-free, while you get on with other work. On success, the feed catches you in it and Alert triggers. The tap rides one Node. Move it and you cast again." },
  { name: "Firewall Patch", cx: 1, cat: "Protection", sub: "Defensive", activation: "1 Swift Action", range: "Touch (Linked friendly Node)", runtime: "1 scene", link: true,
    text: "Bolster a Linked allied Node's defenses. Increase the Node's Firewall Damage Threshold by 1 for the remainder of the scene. Useful for protecting your own gear or temporarily fortifying compromised infrastructure." },
  { name: "Bounce Routing", cx: 1, cat: "Protection", sub: "Defensive", activation: "1 Impulse Action", range: "Self", runtime: "Instant",
    text: "When you would be detected by an Alert response, you may invoke Bounce Routing. The Alert is rerouted through dummy Nodes; the trace continues, but it logs an incorrect signature. The GM doesn't advance whatever clock or response the Alert would have triggered." },

  /* ---- Complexity 2 · Advanced ---- */
  { name: "Daisy Chain", cx: 2, cat: "Offense", sub: "Breach", activation: "1 Action", range: "Self (via existing Link)", runtime: "Persistent", link: true, signature: true,
    text: "From a Linked Node, automatically establish a new Link to any Node directly networked to it. The new Link costs no additional Cipher Attack roll, but counts against your maximum Links. Can't chain into a Hardened Node. **Signature:** Costs 1 Bandwidth regardless of Complexity." },
  { name: "Brute Force", cx: 2, cat: "Offense", sub: "Combat", activation: "1 Action", range: "12 spaces", runtime: "Instant",
    text: "Hammer a Node with raw processing pressure. Cipher Attack vs. Security Rating. On hit, roll **3d6 damage**. This damage **ignores the Firewall Damage Threshold entirely**, but only **half the roll (rounded down)** comes off the Node's System Integrity." },
  { name: "Smartgun Hijack", cx: 2, cat: "Offense", sub: "Combat", activation: "1 Action", range: "12 spaces", runtime: "1 round", link: true,
    text: "You graduate from one stolen trigger pull to holding the weapon outright. Target a Linked smartgun, smartweapon, or networked turret. Node rolls Cipher Save vs. your DC. On failure, the weapon is slaved to you until the start of your next turn: it fires at targets you choose, using its own attack bonus, and it won't turn on your crew no matter who has hands on it. Its owner can try to wrest it back on their turn with a contested Systems check, and until they win that contest the gun answers to you. On success, the weapon shakes off the intrusion and IC retaliates." },
  { name: "Feedback Loop", cx: 2, cat: "Manipulation", sub: "Control", activation: "1 Action", range: "Touch (Linked)", runtime: "1 scene", link: true,
    text: "Seize a Linked surveillance Node and feed it its own past. Node rolls Cipher Save vs. your DC. On failure, for the rest of the scene anyone watching sees a recorded loop instead of live activity, and you and your crew don't register on that feed. On success, the picture stutters in a way a watching guard will notice, and Alert triggers automatically." },
  { name: "Puppet Vehicle", cx: 2, cat: "Manipulation", sub: "Control", activation: "1 Action", range: "Touch (Linked vehicle)", runtime: "1 minute", link: true,
    text: "Seize control of a Linked vehicle's primary systems. Vehicle rolls Cipher Save vs. your DC. On failure, you can steer, accelerate, brake, or open doors as if you were the driver. The vehicle's actual driver can attempt to wrest control back on their turn with a contested Piloting or Systems check." },
  { name: "Echo Capture", cx: 2, cat: "Manipulation", sub: "Utility", activation: "1 Swift Action", range: "Self (via Link)", runtime: "Instant", link: true,
    text: "Capture a snapshot of a Linked Node's recent activity. You receive a complete log of every cipher cast, command issued, and connection made through the Node in the last 10 minutes. Useful for piecing together what happened before you arrived." },
  { name: "Blackout", cx: 2, cat: "Manipulation", sub: "Control", activation: "1 Action", range: "Touch (Linked #GRID Node)", runtime: "1 scene", link: true,
    text: "Find the Node that feeds power and networked light to a block, and tell it to stop. Node rolls Cipher Save vs. your DC. On failure, an Area 4 zone around the Node goes dark for the scene: lights die, and anything leaning on Cyberoptics or a networked sight loses its reference and rolls attacks with **Snag**. The dark falls on everyone, your crew included, so bring your own way to see. On success, the lights gutter and hold, and Alert triggers." },
  { name: "Static Cling", cx: 2, cat: "Protection", sub: "Defensive", activation: "1 Action", range: "12 spaces", runtime: "1 scene", link: true,
    text: "Lash a Node you want kept alive to a second Linked Node that can afford to bleed. Choose one Linked Node to protect and one to serve as the buffer. While the bond holds, any damage the protected Node takes is split evenly between the two (rounded down, minimum 1 to each). When the buffer is Bricked, the bond ends and the protected Node stands on its own again. A buffer you don't control rolls a Cipher Save vs. your DC to refuse the bond; Nodes you or your crew control come quietly. Good for keeping a drive, a drone, or an objective Node breathing while something else takes the hits meant for it." },
  { name: "Decoy Persona", cx: 2, cat: "Protection", sub: "Defensive", activation: "1 Action", range: "Self (via Link)", runtime: "1 hour", link: true,
    text: "Spawn a false Persona inside a Linked Node that mimics your own digital signature. Any IC retaliation directed at you in this Node targets the Decoy instead, until the Decoy is destroyed (treat as a Tier 1 Node with no Firewall and 1 System Integrity)." },

  /* ---- Complexity 3 · Premium ---- */
  { name: "Glitchstorm", cx: 3, cat: "Offense", sub: "Combat", activation: "1 Action", range: "12 spaces, Area 4 sphere", runtime: "Instant",
    text: "Flood an area with corrupted code. All Nodes in the radius roll Cipher Save vs. your DC. Roll 4d6 damage once; every Node that fails subtracts its own Firewall Damage Threshold from that roll and takes the remainder to its System Integrity. Excellent for clearing camera clusters or networked turret nests." },
  { name: "Cascade Worm", cx: 3, cat: "Offense", sub: "Breach", activation: "1 Action", range: "Self (via Link)", runtime: "Persistent", link: true,
    text: "Deploy a self-replicating worm through your Linked Node and into every Node directly networked to it. The primary Node and one networked Node per Caliber you possess receive a Link to you automatically (no Cipher Attack roll). These chained Links count toward your maximum Links." },
  { name: "Puppet String", cx: 3, cat: "Manipulation", sub: "Control", activation: "1 Action", range: "Touch (Linked)", runtime: "1 minute", link: true, signature: true,
    text: "The whole hand on the strings, not one finger on a trigger. Seize direct control of any Linked Node's primary function: a weapon, a vehicle, a lock, a drone, a fabricator, or the strange one-off device the lower ciphers never had a name for. Node rolls Cipher Save vs. your DC. On failure, you operate the device as its authorized operator for the full minute, issuing whatever commands it can take, not a single action but the run of it (drive the car and work its systems, walk the turret and fire it, seal a room and decide whose badge its locks still answer to). Because you are rooted this deep, the owner wrests back with **Snag** on the contested Systems check, and must spend their Action to make the attempt. On success, the Node throws you out and IC retaliates. **Signature:** Costs 1 Bandwidth regardless of Complexity." },
  { name: "Identity Mirror", cx: 3, cat: "Manipulation", sub: "Utility", activation: "1 Action", range: "Touch (Linked)", runtime: "1 scene", link: true,
    text: "Copy a Target Persona's full digital signature from a Linked Node. For the remainder of the scene, you can adopt that Persona's appearance to any system that authenticates via the Node's network. Authorized doors open, badges register, and security feeds confirm you are the copied target." },
  { name: "Dead Zone", cx: 3, cat: "Manipulation", sub: "Control", activation: "1 Action", range: "Touch (Linked Node)", runtime: "1 scene", link: true,
    text: "Turn a Linked Node into a wall of noise across every wireless band. For the rest of the scene, an Area 4 zone around the Node is dead air. No new wireless Link forms inside it, and any hostile wireless Link already reaching in (an enemy hacker's, a rigged drone's, a smartgun's targeting feed) must succeed on a Cipher Save vs. your DC at the start of each of its owner's turns or drop. Networked weapons and remote drones caught inside go inert until they leave. You and allies you name are cut a clean channel through the noise; your own signatures pass. Wired Links (Hardline Tap) ignore the zone on both sides. The hard answer to a rigger who thought distance kept them safe." },
  { name: "Phantom Shell", cx: 3, cat: "Protection", sub: "Defensive", activation: "1 Swift Action", range: "Self", runtime: "1 round", link: true,
    text: "Wrap your digital presence in a decoy shell. Until the start of your next turn, IC Counterattacks targeting you must first roll vs. your Cipher Save DC. On failure, the Counterattack hits the shell instead and is wasted entirely." },
  { name: "Hotpatch", cx: 3, cat: "Protection", sub: "Defensive", activation: "1 Action", range: "Touch (Linked friendly Node or device)", runtime: "Instant", link: true,
    text: "You don't only break Nodes. Sometimes you keep one breathing. Restore **System Integrity equal to 5 × your Tech Modifier (minimum 5)** to a Linked allied Node or device (a Smartdeck, B&E Buddy, or drone). This can't bring back something already at zero: Bricked Nodes and devices still require standard repair. Usable once per scene per Target." },

  /* ---- Complexity 4 · Elite ---- */
  { name: "System Cascade", cx: 4, cat: "Offense", sub: "Combat", activation: "1 Action", range: "Self (via Link)", runtime: "Instant", link: true, signature: true,
    text: "Detonate corrupted code through a Linked Node and into every Node it is networked to. The primary Node takes **5d6 damage**. Every Node directly networked to it takes **3d6 damage**, rolled once and applied to each. Both resolve as normal cipher damage: subtract each Node's own Firewall Damage Threshold, and the remainder comes off its System Integrity. **Signature:** Costs 1 Bandwidth regardless of Complexity." },
  { name: "Backtrace", cx: 4, cat: "Offense", sub: "Breach", activation: "1 Action", range: "Self (via Link)", runtime: "Instant", link: true,
    text: "Someone is working against you in the wire. Work back harder. When a hostile operator is reaching into a Node you are Linked to (a Guardian on the floor, an enemy Codebreaker sharing the space, a trace you have spotted), choose one: pin their physical location and hand it to your crew for the scene, turning a Guardian's favorite escalation back on them; or force that operator to make a Cipher Save vs. your DC and, on a failure, sever one of their active Links and deal them the standard LinkDeath feedback for the dropped connection. Against a Guardian, a severed Link buys seconds. Seconds are sometimes the whole job." },
  { name: "Ghost in the Machine", cx: 4, cat: "Manipulation", sub: "Utility", activation: "1 Action", range: "Self (via Link)", runtime: "1 hour", link: true,
    text: "Embed a persistent backdoor in a Linked Node. Even if your Link is severed, you can re-establish it as a Swift Action with no Cipher Attack roll for the duration. The backdoor is hidden from passive scans but can be detected by an active Systems check (DC equal to your Cipher Save DC)." },
  { name: "IC Inversion", cx: 4, cat: "Manipulation", sub: "Control", activation: "1 Action", range: "Touch (Linked)", runtime: "1 scene", link: true,
    text: "Subvert a Linked Node's Intrusion Countermeasures. Node rolls Cipher Save vs. your DC with Snag. On failure, the Node's IC treats other users (including its owner) as hostile intruders for the duration. Watching a corporate Guardian get Counterattacked by their own network is its own reward." },
  { name: "Deep Sync", cx: 4, cat: "Protection", sub: "Defensive", activation: "1 Swift Action", range: "Self", runtime: "1 scene",
    text: "You sink into a hardened sync state, runtime braced against the feedback you know is coming. While Deep Sync holds, you roll every **Stability Check with Edge**. If you intercept an IC Counterattack, the Psychic damage is reduced by your deck's **Firewall Damage Threshold a second time** (in addition to the standard interception reduction). The deck runs cold and quiet while it lasts. You stop flinching at the code." },

  /* ---- Complexity 5 · Apex ---- */
  { name: "Black Sun", cx: 5, cat: "Offense", sub: "Combat", activation: "1 Action", range: "Self (via Link)", runtime: "Instant", link: true, signature: true,
    text: "The legendary cipher. Make a Cipher Attack vs. the Linked Node's Security Rating. On a hit, roll **6d6 damage** and subtract the Linked Node's Firewall Damage Threshold. If any damage remains, the Node loses **System Integrity equal to half its maximum System Integrity (rounded down)** instead of the rolled damage. A successful Black Sun against a damaged Apex Node can brick it in a single strike. Using Black Sun automatically triggers Alert on the Node, hit or miss. **Signature:** Costs 1 Bandwidth regardless of Complexity." },
  { name: "Soul Transcription", cx: 5, cat: "Manipulation", sub: "Utility", activation: "1 Action (sustained 1 minute)", range: "Touch (Linked)", runtime: "Permanent", link: true,
    text: "Make a complete digital copy of a Linked Node, including every element inside it (Personas, Scripts, Caches). The copy exists as a static snapshot in your Repertoire and can be analyzed at leisure during Downtime. If used on a Node containing an AI Persona, the GM determines whether the copy \"wakes up.\" This rarely ends well." },
  { name: "Override Reality", cx: 5, cat: "Manipulation", sub: "Control", activation: "1 Action", range: "Self (via Link)", runtime: "1 round", link: true,
    text: "For one round, you rewrite the rules of a Linked Node. Within that Node, you may declare one fundamental change to its function (e.g., \"this turret targets its own faction,\" \"this door is open to me but locked to everyone else,\" \"this security camera shows last week's footage\"). Node rolls Cipher Save vs. your DC. On failure, the change holds for one round. On success, IC triggers Lockdown automatically regardless of IC tier." },
  { name: "Severance", cx: 5, cat: "Protection", sub: "Defensive", activation: "1 Impulse Action", range: "Self", runtime: "Instant",
    text: "When you would suffer **LinkDeath**, when your deck would be **Bricked**, or when **Lockdown** catches you, you cut your consciousness clear of the stream a half-second before the feedback lands. The triggering effect is negated outright: no Psychic damage, no System Integrity loss, your Links hold (or, against Lockdown, you disconnect freely and the Lockdown ends). One clean exit, once a scene, for the three worst things the #GRID can do to you." }
];

/* Surface the cipher library in the gray market, derived from EN.grid.ciphers
   (single source of truth). Complexity 0 ships free with every rig, so only the
   acquirable Complexity 1-5 ciphers are sold here, priced at the Acquire-Clean
   Material Cost by tier. */
(function () {
  if (!EN.gearCatalog || !EN.gearCatalog.tools || !EN.grid) return;
  var items = EN.gearCatalog.tools.items;
  var PRICE = { 1: 100, 2: 150, 3: 200, 4: 300, 5: 500 };
  var AVAIL = { 1: "Uncommon", 2: "Uncommon", 3: "Rare", 4: "Rare", 5: "Rare" };
  var LEGAL = { 1: "Restricted", 2: "Contraband", 3: "Contraband", 4: "Contraband", 5: "Contraband" };
  (EN.grid.ciphers || []).forEach(function (cy) {
    if (items.some(function (i) { return i.name === cy.name && i.bucket === "ciphers"; })) return;   // idempotent
    var tier = EN.grid.cipherTierNames[cy.cx] || ("CX " + cy.cx);
    items.push({
      name: cy.name, bucket: "ciphers", group: tier + " (Complexity " + cy.cx + ")", cipher: true, cx: cy.cx,
      price: PRICE[cy.cx] || 100, availability: AVAIL[cy.cx] || "Rare", legality: LEGAL[cy.cx] || "Contraband",
      effect: cy.cat + " (" + cy.sub + ") · " + cy.activation + " · " + cy.range + (cy.signature ? " · Signature (flat 1 BW)" : "") + (cy.link ? " · needs Link" : ""),
      desc: cy.text
    });
  });
})();
