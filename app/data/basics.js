/* ===========================================================================
   ELYSIUM NIGHTS · The Basics
   The primer chapter: enough vocabulary to read a class entry without getting
   lost.

   ONLY WHAT THE CODEX WAS MISSING (author's instruction, 2026-09-09). The
   chapter's first three sections, How Rolls Work, Edge and Snag, and Margin,
   are NOT carried here: Core Resolution already owns all three in far more
   detail, and a primer copy would have been a second set of thresholds to
   keep in step. What is here is what the Codex used freely and never defined.
   Checked against the rendered page with every panel expanded, all 78k
   characters of it: "five feet", "sphere", "cone", "Reservoir" and "Saving
   Throw Focus" appeared zero times; Caliber appeared nine times without its
   ladder; Speed twenty-four times without its formula; Node, Cipher and
   Bandwidth only ever in passing, inside a gear row or a condition.

   WHAT IS NOT IN THIS FILE, ON PURPOSE. The primer quotes a lot of numbers,
   and every number it quotes already lives somewhere in the app. A second
   copy is a second thing to forget, which is the exact fault that has been
   dug out of this codebase four times now (actionCost, parseUses, the action
   type vocabulary, the LIMITED labels). So the Codex DERIVES them instead:

     the Caliber ladder        from EN.rules.caliberByLevel
     every class resource      from EN.classes[k].resource and .saveFocus

   The one formula stated here as prose is Speed, because it lives in code
   rather than data: engine.js derive() computes Math.max(3, 6 + agiMod) plus
   cyberware, loadout and lineage adjustments. If that base or floor ever
   moves, this line has to move with it.

   No em or en dashes anywhere in this file (house style).
   =========================================================================== */
window.EN = window.EN || {};

EN.basics = {

  intro: "The terms you need to build your Freelancer and read the rules. Later chapters explain each system in full.",

  // Rolls, Edge and Snag, and Margin live in Core Resolution, not here. This is the pointer.
  covered: "How rolls work, Edge and Snag, and reading a Margin all have their own panels under Core Resolution below.",

  /* ---- the battlefield, measured ---------------------------------------- */
  space: {
    intro: "Distance is counted in **spaces**. One space is about five feet, or one meter. Every range, reach, and blast is measured this way.",
    speed: "Your **Speed** is how many spaces you can cover on your turn, equal to **6 plus your Agility Modifier**, minimum 3. Your sheet works this out for you, including chrome, armor and lineage adjustments. The Combat chapter handles the rest: difficult terrain, falling, and what happens when something shoves you into a wall.",
    areaIntro: "Some effects fill a zone and catch whatever is standing in it. These are written **Area X**, where the number is the size in spaces and the word after it names the shape.",
    shapes: [
      { name: "Sphere", x: "radius", text: "A burst around a point. An Area with no shape word is a sphere, so Area 3 and Area 3 sphere mean the same thing." },
      { name: "Cone", x: "widest point", text: "Fans out from you in a direction you pick." },
      { name: "Line", x: "length", text: "Runs straight ahead, one space wide." },
      { name: "Cube", x: "edge", text: "A boxed off zone, equal on every edge." },
      { name: "Aura", x: "radius", text: "Stays centered on you and travels with you." }
    ],
    areaNote: "Anyone caught inside usually gets a Saving Throw. Combat Rules below has the details, including how a blast behaves when there's cover in the way."
  },

  /* ---- caliber: the table is derived from EN.rules.caliberByLevel -------- */
  caliber: {
    intro: "**Caliber** is a number determined by your class level. Features use it to calculate scaling bonuses, multiply resource pools, or determine how many times you can use an ability per rest.",
    focus: "Every class also has two **Saving Throw Focuses**. When you make a Saving Throw that matches one of them, you add your Caliber to the roll alongside the Attribute Modifier. Other saves add only the Attribute Modifier.",
    // The Handbook's paragraph under the Caliber table (19 October 2026 audit, CC-07), trimmed in the Codex style
    appraisal: "The city uses the Caliber recorded on your #PRINT. It comes from your last appraisal and stays there until you get another one. It determines what rated work you can contract for, what your insurance costs, and which Guild memberships you can apply for. Your sheet shows your actual Caliber. Your Freelancer knows only what their last appraisal reported."
  },

  /* Saving Throws by Attribute: the Handbook's "When to Use Saving Throws" table (Saving Throws,
     Resolve; 19 October 2026 audit, core-16), without its Example Scenarios column (the Codex style,
     author-approved 6 Nov 2026). One row per Attribute. The Codex prints it in the Caliber panel, under Saving Throw Focus. */
  saves: {
    intro: "Each Attribute governs a different kind of resistance. The GM calls for a Saving Throw when a threat demands a direct and immediate response.",
    head: ["Attribute", "What It Defends Against"],
    rows: [
      ["Body", "Poison, disease, fatigue, or physical restraint."],
      ["Agility", "Explosions, traps, or hazards avoided through reflex."],
      ["Wits", "Disorientation, illusions, or tricks of the senses."],
      ["Tech", "System stress, feedback, or digital intrusion."],
      ["Mystique", "Curses, corruption, possession, mind control, or Psychic attack."],
      ["Presence", "Fear, intimidation, or emotional manipulation."]
    ]
  },

  /* ---- class resources: the list is derived from EN.classes -------------- */
  resources: {
    intro: "Most classes have a resource pool they spend to use their signature abilities. Each class has its own named resource, calculated as Caliber plus a specific Attribute Modifier (minimum of 1), with one exception: the Shaper's Flow Points use their own formula (see The Flow, below).",
    refresh: "Unless a feature says otherwise, all class resources refresh fully at the end of a Short Rest or Long Rest. The Shaper is the standing exception: read the Reservoir line on the Flow tab.",
    note: "Triage is gated through a physical Triage Rig. If the rig is lost, the resource goes with it."
  },

  /* ---- the flow ---------------------------------------------------------- */
  flow: {
    intro: "The **Flow** is the universal metaphysical current that runs through everything in Elysium. People who can tune their bodies and minds to it are called **Shapers**, and what they do is called shaping.",
    invocation: "A Shaper spends **Flow Points (FP)** out of their **Reservoir** to perform an **Invocation**. Their Flow Attribute (set by subclass: Mystique for a Harmonist, Tech for a Sourcerer). It drives both how much FP they have and how hard those Invocations land.",
    check: "A **Flow Attribute Check** is d20 plus your Flow Modifier plus your Caliber against a DC, or Edge Dice from the same two sources on the Dice Pool Method. It never uses skill proficiency. Harmonic tools, cooperative assistants, and local resonance conditions adjust the pool. It covers steadying your frequency after Strain, forcing a severed link open, joining resonances, sustaining a field, or knitting flesh with raw energy.",
    overdraw: "Channeling Flow on an empty Reservoir is **Overdraw**. It costs Vitality and calls for a **Breakflow Check**; fail it and gain 1 Stage of **Strain**. At Stage 5 you enter **Breakflow**: a total disconnection from the current.",
    unattuned: "Codebreakers, Furies, Hustlers, Operators, Scoundrels, and Stitchers are **Unattuned**: they have zero FP, can't shape Invocations, and never risk Overdraw. They can still defend against Flow effects with normal Saving Throws, and they still use Mystique for Awareness checks."
  },

  /* ---- the #GRID --------------------------------------------------------- */
  grid: {
    intro: "The **#GRID** is the city's shared network of devices, vehicles, sensors, servers, and cyberware. Every connected object projects a digital reflection of itself called a **Node**.",
    who: "Codebreakers and Sourcerers (a Shaper subclass) work inside it. Codebreakers run **Ciphers** through a customized **Smartdeck** to breach Nodes and dismantle security.",
    terms: [
      { name: "Node", text: "The digital representation of a device or system." },
      { name: "Link", text: "An active connection between your gear and a Node. You need one to push most Ciphers." },
      { name: "Cipher", text: "An illegal hardware module that lets you breach or weaponize a Node." },
      { name: "Bandwidth", text: "The Codebreaker's resource. See Class Resources above." },
      { name: "Quick Hack", text: "A single-action d20 hack made under fire, as opposed to a longer Dice Pool intrusion." }
    ]
  },

  /* ---- reading a class line ---------------------------------------------- */
  together: {
    reading: "**Impulse Action** is a trigger-based reaction, covered in Action Economy below. **Leverage** and the other named pools are class resources. Your Modifiers come from your Attributes, and Caliber climbs with your level, so the same ability pays out more as your Freelancer grows."
  }
};
