/* ===========================================================================
   ELYSIUM NIGHTS · Cybernetics catalog
   Transcribed from "Part 3 · Equipment → Cybernetics". Each piece lists an
   Interface Zone, an optional Enhancement bonus, a core Effect, and one row per
   manufacturing Tier (Streetware / Brandware / Blackware, or Prototype) carrying
   its own SP, price (Glimmer), and legality. SP feeds Total Static and the
   Chrome Tax thresholds. Zone anchors are approximate body coordinates on the
   Chrome-tab silhouette (viewBox 0 0 220 470).
   23 Oct 2026 handoff (Costly Success, the 23 October rulings): zones have no
   fixed capacity (`zonesNote`; the app never caps a zone), and Static Thresholds stack: each tier's named effects live in `extra`,
   its two penalty lines stay in `effects`, and `stackNote` is the book sentence.
   =========================================================================== */
window.EN = window.EN || {};

EN.cyberware = {
  intro: "Cybernetics are mass-produced inorganic hardware that replace living tissue. You get tactical advantages a flesh body cannot match, and Static, low-grade electromagnetic noise that grows with every piece of chrome.",

  /* Interface Zones + approximate silhouette anchor points */
  // anchors live in the background silhouette's coordinate space (viewBox 825 x 1970)
  zones: {
    Neural:     { label: "Neural",     blurb: "Brain, eyes, ears, spinal cord",   at: { x: 420, y: 135 } },
    Core:       { label: "Core",       blurb: "Heart, lungs, organs, torso",       at: { x: 420, y: 450 } },
    Integument: { label: "Integument", blurb: "Skin & skeletal structure",         at: { x: 420, y: 630 } },
    // front-facing body: the character's LEFT ("L") is on the VIEWER's right, and "R" on the viewer's left
    Arms:       { label: "Arms",       blurb: "Shoulders, hands, forearms", sided: true, at: { x: 416, y: 708 }, left: { x: 671, y: 709 }, right: { x: 160, y: 708 } },
    Legs:       { label: "Legs",       blurb: "Hips, thighs, feet",         sided: true, at: { x: 412, y: 1143 }, left: { x: 516, y: 1143 }, right: { x: 309, y: 1143 } },
    Hardware:   { label: "Hardware",   blurb: "External ports, concealed bays",    at: { x: 418, y: 301 } }
  },

  /* The Chrome Tax · Static Thresholds. index 0 = safe. Penalty value = index.
     `effects` holds the tier's two penalty lines; `extra` holds its named effects, which each higher
     Threshold keeps (the book's stacking sentence, `stackNote`). The engine builds the cumulative
     list the Chrome tab shows; the Codex table joins effects and extra in one cell. */
  thresholds: [
    { index: 0, min: 0,  max: 2,        name: "Safe Capacity",        effects: [] },
    { index: 1, min: 3,  max: 4,        name: "Minor Friction",       effects: ["−1 max Resilience Die", "−1 max Reservoir (FP)"] },
    { index: 2, min: 5,  max: 6,        name: "System Integration",   effects: ["−2 max Resilience Dice", "−2 max FP"],
      extra: ["Hardwired: targetable by Quick Hacks and system abilities; Snag on Saves vs EMP, digital viruses & Electromagnetic Invocations; no Machine Physiology immunities"] },
    { index: 3, min: 7,  max: 8,        name: "Visceral Rejection / Resonant Dissonance", effects: ["−3 max Resilience Dice", "−3 max FP"],
      extra: ["Resonant Feedback: failed Breakflow → 1d4 Electric per Threshold", "Healing Penalty: A Shaper must spend an Empowered Effect (1 FP) to use Visceral Resonance on you; the base 0 FP Patch effect automatically fails to penetrate your inorganic mass."] },
    { index: 4, min: 9,  max: 10,       name: "Biological / Mechanical Stagnation", effects: ["−4 max Resilience Dice", "−4 max FP"],
      extra: ["Maintenance Required: no natural Wound recovery on a Long Rest; Wounds must be treated via medical or engineering actions"] },
    { index: 5, min: 11, max: Infinity, name: "The Ghost Fades",       effects: ["−5 max Resilience Dice", "−5 max FP"],
      extra: ["Dead Battery: lose the free Resilience Die at 0 dice on a Short Rest"] }
  ],

  /* The book's Chrome Tax sentences, trimmed (23 Oct handoff, section 7; PHB The Chrome Tax and
     Calculating Thresholds). The Codex prints `zonesNote` after the Interface Zones table and
     `stackNote` under the Chrome Tax table. No zone cap is built: the limit is Static, plus common
     sense, and `anatomy` below is that common sense. */
  zonesNote: "Each piece of hardware specifies which of the six zones it occupies. Zones have no fixed capacity: install as much as you can stand, keep a running total in Total Static, and ignore the math until it matters. Static is the limit, plus common sense: you have one set of eyes, two arms, two legs, and one heart to replace.",
  /* The common sense of `zonesNote` ("one set of eyes, two arms, two legs, and one heart"), the
     author's ruling of 24 October 2026 (section 9, item 6): at most one Cyberoptics install, two
     Cyberarms, one Cyberlegs install (it replaces both legs, so it installs as a pair) and one
     Synthetic Heart. When the slot is full, installing a better version (a higher tier) replaces the
     installed one, which goes back to the Chrome Stash; anything else is blocked. A save that already
     holds more loads as is and is flagged on the Chrome tab, never auto-uninstalled. The Chrome tab
     (inventory.js cyberAnatomy) reads this table. */
  anatomy: {
    cyberoptics: { max: 1, part: "one set of eyes" },
    cyberarm:    { max: 2, part: "two arms" },
    cyberlegs:   { max: 1, part: "two legs", pair: true },
    synthHeart:  { max: 1, part: "one heart" }
  },
  stackNote: "Each Threshold keeps the extra effects of the Thresholds below it: Hardwired from Threshold 2 stays with you at 3, 4, and 5.",

  /* Two rules the Chrome tab stated only in its own UI (the gauge's caption and tooltip, and the
     Tech Bay's platform panel); they live here so the tab and the Codex read one copy. */
  taxNote: "Every piece of cyberware carries a Static Point (SP) cost based on how much of the body it replaces, and every installed piece adds its SP to your Total Static. The Chrome Tax is that one whole-body total, never counted per zone. Penalties land in steps, every time you cross a Static Threshold: the first at 3 SP, then one every 2 SP, up to Threshold 5.\nIf you uninstall cyberware, your Total Static decreases, and you may drop into a lower Threshold, recovering your lost maximums after a Long Rest. Clankers track Static too; see Clankers and Cyberware (Static).",
  platformNote: "A platform piece (a Cyberarm or Cyberleg) carries mod slots; each platform tier specifies how many. A compatible mod seated in a platform adds no SP to Total Static; the platform already paid it. A mod that is not compatible cannot occupy a slot and pays its full SP.",

  /* PHB Quality Tiers and Enhancement Bonuses: the Codex prints these around the tier entries. */
  qualityIntro: "Every piece of cyberware is built at a manufacturing tier. The same implant does the same job at every tier. Its tier tells you where it came from, what it can do, and what it costs you.",
  enhancementNote: "Some well-calibrated cyberware grants an Enhancement Bonus to the attribute named in its spec block. Enhancement Bonuses to the same attribute don't stack; use the highest one. An Enhancement Bonus counts toward your attribute total and can't raise an attribute above its normal maximum.",
  qualityTiers: {
    Streetware: "Streetware is the cheap shortcut from unlicensed clinics, harvested parts, and refurbished junk. Visible welds and scars; some pieces carry mechanical drawbacks. No Enhancement Bonus.",
    Brandware:  "Brandware is the standard, from licensed retailers and corp clinics: reliable, registered, warrantied. Grants the listed Enhancement (+1).",
    Blackware:  "Blackware is stolen, prototype, military, or experimental chrome. Higher SP and price, extra capabilities. Enhancement doubled (+2).",
    Prototype:  "Prototype is a singular tier of one-off Mystech builds, rarely for sale."
  },

  /* base pieces, `short` drives the market listing name "<Tier> <short>" */
  items: [
    /* ---------------- Neural ---------------- */
    { key: "datajack", short: "Datajack", name: "Neural Interface (Datajack)", zone: "Neural", enhancement: "None",
      desc: "A direct neural-to-machine port at the base of the skull. The backbone of half the chrome in a head; Smartlinks, Cyberoptic recording, vehicle rigging all route through it. A door that opens both ways. Without one you can't slave a drone or sink into full-immersion media.",
      // The Handbook's spec line, verbatim (round 2 rulings, section 5). Shown as "Prerequisite For:" on the market
      // card, the Chrome tab card and the print sheet. The Effect below has no Quick Hacks gate: the book's Effect
      // gives the port and "no longer require external interface gear to run programs".
      prereqFor: "Smartlink, Cyberoptic footage retrieval, and direct vehicle rigging. Wherever another implant or vehicle interface \"requires a neural port,\" this is that port.",
      effect: "A neural port for #GRID hardware, Smartdecks, drones, and compatible cyberware, and you no longer require external interface gear to run programs. Operates as Surface Link (conscious, silent comms within 20 spaces) or Full Immersion (body helpless, Prone, attacks vs you at Edge).",
      street: "No encryption, intercept/trace your traffic at Edge against you; visible scarring, Snag on passing as un-chromed.",
      black: "Encrypted & dark (intercept at Snag against you), no registered identity/log, and your Quick Hacks deal +1d4 on System Failure / Network Spread. Casual or passive inspection doesn't reveal that you are chromed at all; identifying the implant requires active, specialized examination.",
      tiers: [
        { tier: "Streetware", sp: 1, price: 600,   legality: "Legal" },
        { tier: "Brandware",  sp: 1, price: 3500,  legality: "Legal" },
        { tier: "Blackware",  sp: 2, price: 14000, legality: "Restricted" }
      ] },
    { key: "cyberoptics", short: "Cyberoptics", name: "Cyberoptics", zone: "Neural", enhancement: "+1 Wits",
      desc: "Replacement optical units that transcend organic vision. The most visible piece of common chrome, a statement of identity as much as a tactical investment.",
      effect: "Choose two modes (swap as a Free Action): Low-Light, Thermal, Telescopic Zoom (Edge vs distant), Threat Targeting (Edge on first attack/round), Visual Recording (1 hr, retrieved via datajack).",
      street: "One mode only, no Enhancement, swaps need a clinic; visibly mechanical → Snag on blending-in social checks.",
      black: "Three modes, and perceive Anomaly auras within 6 spaces (type + approximate Severity, no check).",
      tiers: [
        { tier: "Streetware", sp: 1, price: 1200,  legality: "Legal" },
        { tier: "Brandware",  sp: 1, price: 5500,  legality: "Licensed" },
        { tier: "Blackware",  sp: 2, price: 22000, legality: "Restricted" }
      ] },
    { key: "reflex", short: "Reflex Booster", name: "Reflex Booster", zone: "Neural", enhancement: "+1 Agility",
      desc: "A neural co-processor woven through the brainstem and upper spinal cord that cuts the lag between perception and action. Combat-focused Freelancers consider this the essential investment.",
      effect: "+2 Initiative and +1 Speed. Once per Encounter, spend a Swift Action to gain an additional Move or Swift Action this turn.",
      street: "No Enhancement; jittery, first time you take combat damage each session, Body Save DC 12 or take 1d4 Vitality as it misfires.",
      black: "+4 Initiative, +2 Speed, and once per Encounter (Impulse) fully evade one ranged hit.",
      tiers: [
        { tier: "Streetware", sp: 2, price: 2500,  legality: "Restricted", bonus: { speed: 1, init: 2 } },
        { tier: "Brandware",  sp: 2, price: 11000, legality: "Restricted", bonus: { speed: 1, init: 2 } },
        { tier: "Blackware",  sp: 3, price: 28000, legality: "Restricted", bonus: { speed: 2, init: 4 } }
      ] },
    { key: "disruption", short: "Disruption Lattice", name: "Disruption Lattice", zone: "Neural", enhancement: "None", mystech: true,
      desc: "Resonance-dampening circuitry through the upper spine and skull. Built to counter Shapers; it does not discriminate; it dampens the Flow for everyone near the wearer, including the wearer.",
      effect: "Passive Area 2 disruption field: all Invocations cost +1 FP, friend or foe, always on. Pulse (Impulse, 1/Short Rest, at any point outside your turn): each character within 3 spaces who is sustaining an Invocation must succeed on a Focus Check (a Flow Attribute or Body Save, DC 14), or every effect they're sustaining ends immediately.",
      street: "Field shrinks to Area 1, no Pulse; audible static → Snag on Stealth within 2 spaces of anyone.",
      black: "Area 3 field, Pulse up to 2/Short Rest, plus targeted suppression (Action, 3 charges/Long Rest): one Flow-user within 6 spaces shapes at +2 FP with Snag until the start of your next turn.",
      tiers: [
        { tier: "Streetware", sp: 2, price: 4000,  legality: "Restricted" },
        { tier: "Brandware",  sp: 2, price: 13000, legality: "Restricted" },
        { tier: "Blackware",  sp: 3, price: 32000, legality: "Restricted" }
      ] },
    { key: "resonanceCrown", short: "Resonance Crown", name: "Resonance Crown", zone: "Neural", enhancement: "+1 Mystique", mystech: true,
      desc: "A circlet of hand-tuned Mystech filaments in the skull's outer surface, visible as silver tracery along the brow. One of the few implants the Flow does not reject; it harmonizes chrome to the wearer's natural frequency.",
      effect: "Reduces the SP cost of up to 4 SP of your other cyberware by 1 each (min 1) for Threshold purposes. +1 FP at the end of a Short Rest. Choose the pieces when the Crown is installed; changing the selection takes 1 hour of Downtime meditation with a qualified artificer. One Crown only; cannot harmonize itself or the Disruption Lattice. Identifying Marks: The silver tracery is visible along the brow when the wearer concentrates or shapes an Invocation. Skilled observers (Awareness check, DC 15) can identify the Crown on sight. It can't be installed through unlicensed clinics; the technique requires a Mystech artificer with proper certification.",
      tiers: [
        { tier: "Prototype", sp: 1, price: 28000, legality: "Restricted" }
      ] },

    /* ---------------- Core ---------------- */
    { key: "synthHeart", short: "Synthetic Heart", name: "Synthetic Heart", zone: "Core", enhancement: "None",
      desc: "A fully replaced cardiac unit. It doesn't get tired, doesn't panic, and can be revved during combat. Wearers describe feeling calm in firefights.",
      effect: "1/Long Rest, when you'd drop to 0 Vitality, drop to 1 instead (not Bloodied) and gain +2 Speed next turn. Immune to Panic; Edge on Presence Saves vs Frightened and Shaken.",
      street: "Irregular rhythm, medical ID is automatic; Snag on Stealth vs heartbeat detection.",
      black: "Death-prevention twice/Long Rest, plus Stillness Mode (Action): appear dead to scans for up to 1 minute. While in it you take no Actions, Move Actions or Swift Actions and cannot use other cyberware, though you stay aware of your surroundings; exiting is a Free Action on your turn.",
      tiers: [
        { tier: "Streetware", sp: 2, price: 3500,  legality: "Restricted" },
        { tier: "Brandware",  sp: 2, price: 9500,  legality: "Licensed" },
        { tier: "Blackware",  sp: 3, price: 24000, legality: "Restricted" }
      ] },
    { key: "biomonitor", short: "Biomonitor", name: "Biomonitor", zone: "Core", enhancement: "None",
      desc: "An internal pharmacy and diagnostic suite in your torso, releasing precise doses of stims, painkillers, or stabilizers on trauma or command. The exec's daily chrome and the operator's emergency reserve.",
      effect: "1/Short Rest (Swift Action, on your turn): regain 1d6 Vitality; OR remove one stack of Bleeding or end the Burning or Poisoned condition; OR Edge on your next Body Save this round.",
      street: "Imprecise, each use roll 1d6; on a 1 the effect fails (use still spent).",
      black: "Twice/Short Rest, any combination of effects, and +2 Speed automatically on round 1 of any combat.",
      tiers: [
        { tier: "Streetware", sp: 1, price: 1800,  legality: "Restricted" },
        { tier: "Brandware",  sp: 1, price: 6500,  legality: "Licensed" },
        { tier: "Blackware",  sp: 2, price: 16000, legality: "Restricted" }
      ] },
    { key: "toxinFilter", short: "Toxin Filter", name: "Toxin Filter", zone: "Core", enhancement: "+1 Body",
      desc: "A synthetic liver-and-kidney system that scrubs poisons, drugs, biohazards, and Flow-tainted compounds. Far more common than people assume.",
      effect: "Resistance to Toxic damage; auto-succeed Body Saves vs mundane environmental contaminants; choose to resist or accept any voluntarily consumed drug.",
      street: "No Enhancement; cycles loudly, heard from 2 spaces in silence, Snag on Stealth there.",
      black: "Immunity to mundane toxins, Resistance to Radiation, and scrubs minor Resonant contamination within 1 hour.",
      tiers: [
        { tier: "Streetware", sp: 1, price: 2000,  legality: "Legal", bonus: { resist: ["Toxic"] } },
        { tier: "Brandware",  sp: 1, price: 5500,  legality: "Legal", bonus: { resist: ["Toxic"] } },
        { tier: "Blackware",  sp: 2, price: 15000, legality: "Licensed", bonus: { resist: ["Toxic", "Radiation"] } }
      ] },
    { key: "feedbackCore", short: "Resonance Feedback Core", name: "Resonance Feedback Core", zone: "Core", enhancement: "None", mystech: true,
      desc: "An implant in the upper torso that absorbs incoming Flow and re-emits it as raw resonance. The rare chrome that lets an Unattuned character interact with the Flow, not just resist it.",
      effect: "Taking Invocation damage grants a Feedback Charge (max 3). Discharge (Impulse): at any point outside your turn, spend 1 charge to make a melee or ranged attack within 6 that deals +1d6 Resonant on hit, resisted by nothing but specific Resonant-resistant materials. Surge (Action): spend 2 charges for an Area 3 sphere centered on yourself, Body Save DC 14 or 2d6 Resonant and pushed 1 space. Discharge Burst (Action): spend 3 charges for an Area 6 Cone, 4d6 Resonant with no save, then a 1-hour cooldown that generates no new charges. Charges expire in 10 min. Identifying Marks: A small ceramic plate is visible at the sternum, glowing faintly when the Core has stored charges. The glow is dim enough to be hidden under clothing but can be detected by Awareness checks (DC 12) in close quarters.",
      tiers: [
        { tier: "Prototype", sp: 2, price: 25000, legality: "Restricted" }
      ] },
    { key: "convergence", short: "Convergence Engine", name: "Convergence Engine", zone: "Core", enhancement: "None", mystech: true,
      desc: "An implant that is, by all measurable standards, both circuit and Flow construct at once. Should not exist; three are documented in Elysium. A campaign-level reward, not a purchase.",
      effect: "Unattuned: +1 Vitality max and Resistance to Resonant. Attuned: one implant counts as a Ritual Implement for Ritual Recovery and Breakflow Restoration and as your free hand for shaping, route Invocations through your chrome, and once/Long Rest bypass a Static Threshold (Total Static −2 SP for one combat, then gain 1 Stage of Strain). Does not stack with the Resonance Crown; a character can't have both installed. Identifying Marks: The Engine pulses with a slow, faintly blue glow visible beneath the skin of the chest. The pulse synchronizes with the wearer's heartbeat and intensifies when an Invocation is being channeled. The piece can't be hidden from Flow-based detection; any Shaper within 6 spaces of an active Convergence Engine senses it immediately as a third signature in the room, neither fully tech nor fully Flow.",
      /* The one split clause in the catalog. `unattuned` is read by cyberFlatBonuses and
         damageResistances in engine.js and applies only when the wearer has no Flow Attribute;
         the Attuned half above stays prose, being capabilities and a per-rest resource rather
         than numbers. The Engine's Restrictions say a character can't have both the Engine and
         the Resonance Crown installed, so the Inventory refuses the pair at install
         (inventory.js installFromStash) whichever half of the Engine is in play. */
      tiers: [
        { tier: "Prototype", sp: 3, price: 45000, legality: "Restricted",
          bonus: { unattuned: { vit: 1, resist: ["Resonant"] } } }
      ] },

    /* ---------------- Integument ---------------- */
    { key: "subdermal", short: "Subdermal Armor", name: "Subdermal Armor", zone: "Integument", enhancement: "+1 Body",
      desc: "Plates of ballistic-grade composite under the skin. The signature chrome of gangers and corp guards. It doesn't make you bulletproof; it turns lethal hits into survivable ones.",
      effect: "+1 DR against Ballistic, Piercing, Bludgeoning, Slashing, and Nonlethal. Stacks with worn armor.",
      street: "No Enhancement; rough alignment, close inspection (DC 12) spots the bulges and scar lines through clothing.",
      black: "+2 DR vs all physical, plus a reactive surface: first melee hit each combat reflects 1d4 of the same type back.",
      tiers: [
        { tier: "Streetware", sp: 2, price: 2800,  legality: "Licensed", bonus: { dr: 1 } },
        { tier: "Brandware",  sp: 2, price: 8500,  legality: "Licensed", bonus: { dr: 1 } },
        { tier: "Blackware",  sp: 3, price: 21000, legality: "Restricted", bonus: { dr: 2 } }
      ] },
    { key: "skeleton", short: "Reinforced Skeleton", name: "Reinforced Skeleton", zone: "Integument", enhancement: "+1 Body",
      desc: "Composite woven through your bones. It doesn't make you stronger by itself, but it makes you durable enough to use strength you couldn't otherwise survive.",
      effect: "+1 Wound max; half damage from falls; Edge on Body Saves vs prone/grapple/forced movement; unarmed strikes deal 1d6 Bludgeoning.",
      street: "No Enhancement; 25% heavier, matters for vehicles, climbing, and weight sensors.",
      black: "+2 Wound max, 1d8 unarmed (one as a Swift Action 1/round), one-quarter damage from falls of up to 12 spaces (rounded down), replacing the Brandware reduction for those falls.",
      tiers: [
        { tier: "Streetware", sp: 2, price: 3000,  legality: "Licensed", bonus: { wounds: 1 } },
        { tier: "Brandware",  sp: 2, price: 9000,  legality: "Licensed", bonus: { wounds: 1 } },
        { tier: "Blackware",  sp: 3, price: 23000, legality: "Restricted", bonus: { wounds: 2 } }
      ] },

    /* ---------------- Arms ---------------- */
    { key: "cyberarm", short: "Cyberarm", name: "Cyberarm", zone: "Arms", enhancement: "+1 Body (arm only)", sided: true, platform: true,
      desc: "A full prosthetic arm, the most \"this is a different person now\" piece of common chrome. A platform: compatible mods slot in without adding SP to your Total Static.",
      effect: "Unarmed strikes with the arm deal 1d6 Bludgeoning. Install compatible mods in its slots without adding their SP to Total Static; the platform already paid it.",
      street: "2 mod slots, no Enhancement; lacks fine calibration → Snag on delicate handwork with that arm.",
      black: "4 mod slots, +2 Body for arm actions, 1d8 unarmed, cannot be disarmed by mundane means, Edge on grapples with it.",
      tiers: [
        { tier: "Streetware", sp: 2, slots: 2, price: 4500,  legality: "Licensed" },
        { tier: "Brandware",  sp: 3, slots: 3, price: 14000, legality: "Licensed" },
        { tier: "Blackware",  sp: 4, slots: 4, price: 36000, legality: "Restricted" }
      ] },
    { key: "handRazors", short: "Hand Razors", name: "Hand Razors", zone: "Arms", enhancement: "None", platformHost: "cyberarm",
      desc: "Retractable monoblade claws inside the back of the hand. Always with you, always silent, always lethal at arm's length. Can slot into a Cyberarm without adding SP, extending from a more concealed mechanism that takes no Stealth Snag even at Streetware.",
      effect: "Swift Action to extend/retract. While extended, unarmed strikes deal 1d6 Slashing damage and carry the Finesse and Armor Piercing 1 traits; silent on deployment and pass standard weapon scans.",
      street: "Audible clack on deploy (Snag on Stealth that turn); no Armor Piercing.",
      black: "1d8 Slashing, Armor Piercing 2; on a crit the target's worn armor loses 1 DR until repaired.",
      tiers: [
        { tier: "Streetware", sp: 1, price: 1500,  legality: "Restricted" },
        { tier: "Brandware",  sp: 1, price: 5000,  legality: "Restricted" },
        { tier: "Blackware",  sp: 2, price: 13000, legality: "Restricted" }
      ] },

    /* ---------------- Legs ---------------- */
    // "Both legs are replaced": one install is the pair, so it has no side (the 24 Oct ruling, item 6)
    { key: "cyberlegs", short: "Cyberlegs", name: "Cyberlegs", zone: "Legs", enhancement: "+1 Agility", platform: true, pair: true,
      desc: "Full prosthetic legs. Most people got them involuntarily and upgraded after. A platform with mod slots, like Cyberarms.",
      effect: "+2 Speed and Edge on Athletics for jumping, climbing, balance. Install compatible mods in its slots without adding their SP to Total Static; the platform already paid it.",
      street: "+1 Speed only, 2 slots, no Enhancement; audible servos → Snag on Stealth while moving >half Speed.",
      black: "+3 Speed, 4 slots, plus Burst Sprint (Impulse, 1/Encounter, on your turn when you take a Move Action): triple Speed for that Move Action, ignoring opportunity attacks.",
      tiers: [
        { tier: "Streetware", sp: 2, slots: 2, price: 4500,  legality: "Licensed", bonus: { speed: 1 } },
        { tier: "Brandware",  sp: 3, slots: 3, price: 14000, legality: "Licensed", bonus: { speed: 2 } },
        { tier: "Blackware",  sp: 4, slots: 4, price: 36000, legality: "Restricted", bonus: { speed: 3 } }
      ] },
    { key: "springJoints", short: "Spring Joints", name: "Spring Joints", zone: "Legs", enhancement: "None", platformHost: "cyberlegs",
      desc: "Leg modifications that store and release kinetic energy explosively. Couriers, parkour operators, and roof-runners consider this essential. Can slot into a Cyberleg without adding SP, operating from a fully integrated mounting that takes no Stealth Snag even at Streetware.",
      effect: "Jump twice your distance; no damage from falls up to 4 spaces. Impulse 1/round, at any point outside your turn: leap up to 3 spaces in any direction without provoking opportunity attacks.",
      street: "Audible clack (Snag on Stealth while moving); after the leap, can't reuse it for 1d4 rounds.",
      black: "Safe fall 8 spaces, leap 5 spaces, and store fall energy: next melee within 1 min of a 2+ space fall deals +1d6 Bludgeoning.",
      tiers: [
        { tier: "Streetware", sp: 1, price: 1800,  legality: "Legal" },
        { tier: "Brandware",  sp: 1, price: 5500,  legality: "Legal" },
        { tier: "Blackware",  sp: 2, price: 14000, legality: "Licensed" }
      ] },

    /* ---------------- Hardware ---------------- */
    { key: "smartlink", short: "Smartlink", name: "Smartlink", zone: "Hardware", enhancement: "+1 Tech",
      desc: "A neural-to-weapon interface, usually paired with a Datajack. Your firearms aim with your eyes and fire with your thoughts. The gunslinger's signature chrome. Requires a neural port.",
      effect: "+1 to attack rolls with a connected smart-weapon, and ignore Snag from cover/prone/partial visibility on your first attack each round.",
      street: "No Enhancement; the firmware runs a few patches behind. Roll 1d6 the first time you connect to a new weapon: on a 1, the Smartlink can't interface with that weapon model and you can't use the bonus until you visit a clinic for a calibration patch.",
      black: "+2 to attacks, Snag-ignoring on every attack, plus tag a target (Swift, 1/Encounter) for Edge on all attacks vs it until end of next turn.",
      tiers: [
        { tier: "Streetware", sp: 1, price: 2200,  legality: "Licensed" },
        { tier: "Brandware",  sp: 1, price: 7500,  legality: "Licensed" },
        { tier: "Blackware",  sp: 2, price: 19000, legality: "Restricted" }
      ] },
    { key: "subdermalComm", short: "Subdermal Comm", name: "Subdermal Comm", zone: "Hardware", enhancement: "None",
      desc: "A hidden comm implant in the jaw, throat, or behind the ear. Speak silently with your crew without anyone seeing your mouth move. No Streetware version, the nerve calibration is beyond unlicensed clinics.",
      effect: "Silent subvocal comms with paired units within 1 mile (less in dense urban), invisible to casual observers; standard encryption.",
      black: "Military-grade encryption (decrypt at two Snag dice), 5-mile range, and passive threat-tone keyword detection.",
      tiers: [
        { tier: "Brandware", sp: 1, price: 3500,  legality: "Legal" },
        { tier: "Blackware", sp: 2, price: 11000, legality: "Restricted" }
      ] },
    { key: "skinweave", short: "Skinweave", name: "Skinweave", zone: "Hardware", enhancement: "None",
      desc: "Discreet storage cavities embedded throughout the body, sealed against standard scans and keyed to trigger nerves. The smuggler's chrome, the spy's chrome.",
      effect: "3 concealed compartments (one small item each), undetectable by mundane search and standard scans. Accessing one is a Swift Action.",
      street: "2 compartments; focused inspection (DC 14) finds the scarring.",
      black: "5 compartments, Flow-shielded (beats resonance detection), and one can be a dead-man's switch that triggers an item when you fall Unconscious.",
      tiers: [
        { tier: "Streetware", sp: 1, price: 1500,  legality: "Restricted" },
        { tier: "Brandware",  sp: 1, price: 4500,  legality: "Restricted" },
        { tier: "Blackware",  sp: 2, price: 12000, legality: "Restricted" }
      ] },
    { key: "anomalySensor", short: "Anomaly Sensor Suite", name: "Anomaly Sensor Suite", zone: "Hardware", enhancement: "+1 Mystique", mystech: true,
      desc: "Micro-sensors across the inner ear, temples, and base of the spine that detect Flow Disturbances. Gives an Unattuned operator technical data the Shaper reads by intuition.",
      effect: "Passively detect Flow Disturbances within 6 spaces (classification + approximate Severity) and active Invocations within 3 spaces. Focused scan (Free, 1/turn): Edge on your next Awareness/Esoterica check about it.",
      street: "No Enhancement; 3-space / 1-space radius; may return false data on a silent GM 1d6=1.",
      black: "12-space / 6-space radius, exact Severity, and a threat-prediction warning granting Edge on your next Save vs an approaching Anomaly.",
      tiers: [
        { tier: "Streetware", sp: 1, price: 3200,  legality: "Licensed" },
        { tier: "Brandware",  sp: 1, price: 8500,  legality: "Licensed" },
        { tier: "Blackware",  sp: 2, price: 22000, legality: "Restricted" }
      ] }
  ]
};

/* ---- implants that have been renamed, and what they were called ----------
   An installed implant is persisted as ch.cyberware[n].key, so a rename that does not move
   the stored key silently uninstalls it: CYBER_UNARMED[key], the Open Architecture pairing
   match and the platform-slot logic all miss, and the piece keeps costing Static Points
   while granting nothing. Same shape as EN.weaponParts.renames, read by store.js migrate().
     Cybereyes -> Cyberoptics, manuscript sync of 2026-08-12. */
EN.cyberware.renames = [
  { oldKey: "cybereyes", key: "cyberoptics", oldName: "Cybereyes", name: "Cyberoptics" }
];
