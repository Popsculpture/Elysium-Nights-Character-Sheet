window.EN = window.EN || {};
EN.classes = EN.classes || {};

// Moxie Gambits as structured sub-entries, the single source for the engine, the Class-tab
// picker, and the print sheet. The Moxie feature's prose (below) is composed from this list,
// so the displayed text and the machine-readable data can never drift apart.
var SCOUNDREL_MOXIE_INTRO = "You survive on instinct, audacity, and luck that has no business holding. You have a pool of **Moxie** equal to your **Caliber + your Agility Modifier** (minimum 1). You regain all spent Moxie at the end of a Short or Long Rest.\n\nAt 1st Level, you learn three Gambits. You learn two additional Gambits at 5th Level through Expanded Moxie. Unless otherwise noted, all Gambits cost 1 Moxie to activate.";
var SCOUNDREL_MOXIE_GAMBITS = [
  { name: "Lucky Break", action: "Special Action", cost: 1, text: "When you make an attack roll, an ability check, or a saving throw, spend 1 Moxie to roll one additional d20 and choose which die to use, even if you are already rolling with Edge. This deliberately breaks the normal rule that you can never roll more than 2d20. A Lucky Break stacks on top of Edge: Edge plus a Lucky Break is 3d20, and you keep whichever result you like." },
  { name: "Jinx", action: "Impulse Action", cost: 1, text: "When an enemy you can see makes an attack roll or a saving throw, spend 1 Moxie to force them to roll one additional d20 and use the lowest result, even if they are already rolling with Snag. Jinxing a target who already has Snag forces a third d20, and they are stuck with the worst of the three." },
  { name: "Slip the Blow", action: "Impulse Action", cost: 1, text: "When you are hit by an attack you can see, spend 1 Moxie to roll with it at the last instant. You gain Resistance to that attack's damage and may immediately move 1 space without provoking opportunity attacks." },
  { name: "Smash and Grab", action: "Action", cost: 1, text: "Spend 1 Moxie. Your Speed is doubled this turn and your movement doesn't provoke opportunity attacks for the rest of your turn (you can't end your turn in an enemy's space). Make a single weapon attack at any point during the move. On a hit, choose one: shove the target 1 space, or snatch one small unsecured item they are carrying (a keycard, a grenade, a spare clip, a data shard). The GM may call for a contested Sleight check to lift anything secured or actively guarded." },
  { name: "Bad Feeling", action: "Impulse Action", cost: 1, text: "When an enemy you can see moves within your reach, or when you become the target of an attack you can see, spend 1 Moxie to move up to half your Speed without provoking opportunity attacks. Because you move as the trigger happens, you can break away before it lands. If that move puts you out of the attacker's reach or behind Total Cover, the attack finds empty space." },
  { name: "Shake It Off", action: "Swift Action", cost: 1, text: "Spend 1 Moxie to end one condition affecting you that is clouding your senses or your footing, such as Staggered, Shaken, or Dazed." },
  { name: "Ace Up the Sleeve", action: "Special Action", cost: 1, text: "Spend 1 Moxie to reveal you saw this coming. Subject to GM approval, you produce a useful but mundane item you could plausibly have stashed, call in a minor favor from a local contact, or point out a small environmental out: a loose grate, an unlatched window, a maintenance ladder. It never conjures gear you couldn't have carried and it never rewrites the scene." },
  { name: "Kick Them While They're Down", action: "Impulse Action", cost: 1, text: "When an enemy within your reach misses you with a melee attack, or an ally scores a Critical Hit on an enemy within your reach, spend 1 Moxie to make a single weapon attack against that enemy. On a hit, it automatically qualifies for your Cheap Shot damage with no other condition required." },
  { name: "Quick Hands", action: "Impulse Action", cost: 1, text: "Trigger: An enemy within your reach misses you with an attack, or you move out of an enemy's reach. Spend 1 Moxie. Choose one: take one small unsecured item the enemy is carrying (a keycard, a grenade, a spare clip, a data shard), or foul one piece of their gear so the next attack roll they make with it is rolled with Snag." },
  { name: "Pure Luck", action: "Special Action", cost: 1, text: "Trigger: You fail an attack roll, an ability check, or a saving throw. Spend 1 Moxie to insist, against all reason, that it went your way. Treat the d20 as if it had rolled a 10, then apply your modifiers normally. Where Lucky Break buys you another die before you know how it lands, Pure Luck rescues a roll that already came up short." }
];
var SCOUNDREL_MOXIE_TEXT = SCOUNDREL_MOXIE_INTRO + "\n\n" + SCOUNDREL_MOXIE_GAMBITS.map(function (g) {
  return "**" + g.name + " (" + g.action + "):** " + g.text;
}).join("\n\n");

EN.classes.scoundrel = {
  key: "scoundrel",
  name: "Scoundrel",
  tagline: "The odds were never in your favor, so you stopped playing fair and started playing to win. You have nerve, footwork, and a kind of luck that should have run out years ago and somehow keeps holding. When the shooting starts you're already moving, already gone, already standing behind the one person who thought they had you; you slip the killing shot, palm the prize, and stroll out the back. You're training to become the one thing a rigged city can never quite get its hands on: untouchable.",

  vitality: {
    text: "Resilience Die: d8\nStarting Vitality: 8 + Body Modifier\nVitality Per Level: 1d8 + Body Modifier"
  },
  resilience: {
    text: "Resilience Die: d8\nStarting Vitality: 8 + Body Modifier\nVitality Per Level: 1d8 + Body Modifier"
  },

  saveFocus: "Agility and Wits",

  attributePriorities: [
    "1. Agility (Primary): Powers your Stealth, Sleight, finesse melee and ranged attacks, your Speed and Defense, and the size of your Moxie pool.",
    "2. Wits (Secondary): Drives your Perception and instinct for trouble, your Initiative, and your Wits saves.",
    "3. Tech or Presence (Tertiary): Tech bypasses locks and security systems on a job; Presence talks you clear when footwork alone won't cut it."
  ],

  resource: {
    name: "Moxie",
    attribute: "Agility",
    maxFormula: "Caliber + Agility Modifier (minimum 1)",
    refresh: "You regain all spent Moxie at the end of a Short or Long Rest.",
    cardTitle: "Moxie (Agility)",
    fuels: "Fuels evasive footwork, dirty tricks, and the lucky breaks that keep a Scoundrel breathing.",
    // Gambits: choose 3 at L1, +2 more at L5. The options live in the structured list above.
    gambitPicks: [{ level: 1, count: 3 }, { level: 5, count: 2 }],
    gambitsIntro: SCOUNDREL_MOXIE_INTRO,
    gambits: SCOUNDREL_MOXIE_GAMBITS,
    abilityNoun: "Gambit",
    abilityNounPlural: "Gambits",
    learn: { knowsAll: false, picks: [{ level: 1, count: 3 }, { level: 5, count: 2 }] },
    abilities: SCOUNDREL_MOXIE_GAMBITS
  },

  startingProficiencies: {
    weapons: ["Simple Weapons", "Martial Weapons", "Sidearms", "Thrown Weapons"],
    armor: ["Light Armor"],
    shields: [],
    skills: ["Stealth", "Sleight", "choose one (Acrobatics, Deception, or Perception)"],
    saves: ["Agility", "Wits"],
    tools: ["Infiltration Tools", "choose one (Systems Tools, Security Tools, Glamour Tools, or Fieldcraft Tools)"]
  },

  featuresByLevel: {
    "1": [
      {
        name: "Moxie",
        text: SCOUNDREL_MOXIE_TEXT
      },
      {
        name: "Cheap Shot",
        text: "Once per turn, you can deal an extra **1d6 damage** to one target you hit with an attack, as long as the attack uses a Sidearm, a Simple Weapon, or a Melee Weapon with the *Light* trait, and at least one of the following is true:\n\n• You have **Edge** on the attack roll.\n• Another conscious enemy of the target is within 1 space of it, and you don't have **Snag** on the roll.\n• You have spent at least 1 Moxie this round.\n\nThis extra damage increases to **2d6 at 3rd Level, 3d6 at 5th Level, 4d6 at 7th Level, and 5d6 at 9th Level**."
      },
      {
        name: "Scoundrel Subclass",
        text: "You choose a Scoundrel subclass, representing your specialization. You gain all subclass features for which you meet the required Scoundrel level, both now and as you advance. You may only select one subclass."
      }
    ],
    "2": [
      {
        name: "Watch How I Soar",
        text: "You can take the **Dash** or **Disengage** action as a **Swift Action**. In addition, Opportunity Attacks against you are made with **Snag**, and Difficult Terrain costs you no extra movement."
      },
      {
        name: "Universal Upgrade",
        text: "Your Freelancer grows in a way that defines them. Choose one: increase one Attribute by 2, increase two Attributes by 1 each (to a maximum of 20), or select one Talent for which you meet the requirements."
      }
    ],
    "3": [
      {
        name: "Cheap Shot (2d6)",
        text: "Your Cheap Shot extra damage increases to 2d6 at 3rd Level. (See Level 1: Cheap Shot.)"
      },
      {
        name: "Subclass Feature",
        text: "You gain your subclass feature for level 3."
      }
    ],
    "4": [
      {
        name: "Universal Upgrade",
        text: "Your Freelancer grows in a way that defines them. Choose one: increase one Attribute by 2, increase two Attributes by 1 each (to a maximum of 20), or select one Talent for which you meet the requirements."
      }
    ],
    "5": [
      {
        name: "Cheap Shot (3d6)",
        text: "Your Cheap Shot extra damage increases to 3d6 at 5th Level. (See Level 1: Cheap Shot.)"
      },
      {
        name: "Untouchable",
        text: "When you are subjected to an effect that allows an **Agility Save** to take half damage, you instead take no damage on a success and only half damage on a failure."
      },
      {
        name: "Expanded Moxie",
        text: "You learn **two additional Gambits** from the list."
      }
    ],
    "6": [
      {
        name: "Cheat the Clock",
        text: "You can take **two Impulse Actions** each round instead of one. You still can't take more than one Impulse Action in response to the same trigger."
      },
      {
        name: "Universal Upgrade",
        text: "Your Freelancer grows in a way that defines them. Choose one: increase one Attribute by 2, increase two Attributes by 1 each (to a maximum of 20), or select one Talent for which you meet the requirements."
      }
    ],
    "7": [
      {
        name: "Cheap Shot (4d6)",
        text: "Your Cheap Shot extra damage increases to 4d6 at 7th Level. (See Level 1: Cheap Shot.)"
      },
      {
        name: "Subclass Feature",
        text: "You gain your subclass feature for level 7."
      }
    ],
    "8": [
      {
        name: "Universal Upgrade",
        text: "Your Freelancer grows in a way that defines them. Choose one: increase one Attribute by 2, increase two Attributes by 1 each (to a maximum of 20), or select one Talent for which you meet the requirements."
      }
    ],
    "9": [
      {
        name: "Cheap Shot (5d6)",
        text: "Your Cheap Shot extra damage increases to 5d6 at 9th Level. (See Level 1: Cheap Shot.)"
      },
      {
        name: "Devil's Own Luck",
        text: "Once per round, when you score a **Critical Success (Natural 20)** on a d20 roll, or when an enemy misses you with an attack, you regain 1 spent Moxie (this can't exceed your maximum). In addition, attacks against you can't score **Critical Hits**."
      }
    ],
    "10": [
      {
        name: "Subclass Capstone",
        text: "You gain your subclass capstone feature for level 10."
      }
    ]
  },

  progressionTable: [
    { level: 1, caliber: 1, features: ["Moxie", "Cheap Shot (1d6)", "Scoundrel Subclass"], resource: "0" },
    { level: 2, caliber: 1, features: ["Watch How I Soar", "Universal Upgrade"], resource: "0" },
    { level: 3, caliber: 2, features: ["Cheap Shot (2d6)", "Subclass Feature"], resource: "+5 Points" },
    { level: 4, caliber: 2, features: ["Universal Upgrade"], resource: "0" },
    { level: 5, caliber: 3, features: ["Cheap Shot (3d6)", "Untouchable", "Expanded Moxie"], resource: "0" },
    { level: 6, caliber: 3, features: ["Cheat the Clock", "Universal Upgrade"], resource: "+5 Points" },
    { level: 7, caliber: 4, features: ["Cheap Shot (4d6)", "Subclass Feature"], resource: "0" },
    { level: 8, caliber: 4, features: ["Universal Upgrade"], resource: "0" },
    { level: 9, caliber: 5, features: ["Cheap Shot (5d6)", "Devil's Own Luck"], resource: "0" },
    { level: 10, caliber: 5, features: ["Subclass Capstone"], resource: "+5 Points" }
  ],

  subclasses: [
    {
      key: "smuggler",
      name: "The Smuggler",
      description: "You get things, and people, where they aren't supposed to be. You know evasion, logistics, and how to walk through a checkpoint like you belong there. You always get the job done, even when you have a bad feeling about it, and you win by outsmarting the system, making sure the crew always has a clean way out when things go sideways.",
      features: [
        {
          level: 1,
          name: "Deep Pockets",
          text: "You gain Edge on Sleight or Stealth checks made to hide items on your person, in a vehicle, or in an environment, and you can perfectly conceal a Sidearm or a Light melee weapon even from a thorough physical pat-down.\n\nYou also have Quick Draw: whenever you draw a concealed weapon and attack with it on the same turn, you gain Edge on that first attack roll, letting you trigger your Cheap Shot from a seemingly unarmed position."
        },
        {
          level: 3,
          name: "The Getaway",
          text: "When you take the Dash or Disengage action, spend 1 Moxie to call the route. Each ally within 6 spaces who can see or hear you may immediately move up to half their Speed toward you or toward cover you indicate, without provoking opportunity attacks. Until the start of your next turn, the first attack made against each ally who moved this way is rolled with Snag."
        },
        {
          level: 7,
          name: "Never Saw It Coming",
          text: "You have Edge on attack rolls against any enemy that hasn't yet been damaged by you this combat. The first time you hit each enemy, it is Staggered until the end of its next turn."
        },
        {
          level: 10,
          name: "Leaf on the Wind",
          text: "Once per Long Rest, as a **Swift Action**, drop into total focus for 1 minute. While it lasts, you gain Resistance to all damage, attacks against you can't score Critical Hits, you gain an additional **Impulse Action** each round, and you regain 1 Moxie at the start of each of your turns."
        }
      ]
    },
    {
      key: "wildcard",
      name: "The Wildcard",
      description: "The deck is always stacked against you, so you learned to cheat fate itself. You don't hope for a lucky break, you bet on it, push the odds, and dare the universe to call your bluff. Where other Scoundrels play it careful, you go all in, because the only way to beat a rigged game is to wager more than anyone sane ever would.",
      features: [
        {
          level: 1,
          name: "Press Your Luck",
          text: "Before you make any d20 roll, spend 1 Moxie to place a bet, rolling a d6 alongside your d20:\n\n• On a **6**, your d20 roll counts as a Critical Success.\n• On a **2 to 5**, add the d6 result to your d20 roll as a bonus.\n• On a **1**, your d20 roll counts as a Critical Failure, and nothing can recover that Moxie this turn.\n\nYou can bet on attack rolls, saving throws, and ability checks alike."
        },
        {
          level: 3,
          name: "Counting Cards",
          text: "• When you bust a Press Your Luck bet (a **1** on the d6), your roll no longer counts as a Critical Failure; you simply lose the wagered Moxie and keep your natural d20 result.\n• Once per round, instead of rolling the Press Your Luck d6, you can take the safe count and treat the result as a **4**."
        },
        {
          level: 7,
          name: "Lucky Charm",
          text: "As an **Impulse Action** when an ally within 12 spaces makes a d20 roll, spend 1 Moxie to lend them your luck:\n\n• They roll one additional d20 and use whichever result they prefer.\n• You can also place a Press Your Luck bet on the ally's roll exactly as you would on your own, gambling your Moxie on their success."
        },
        {
          level: 10,
          name: "All In",
          text: "Once per Long Rest, as a **Free Action**, bet everything for 1 minute:\n\n• Your Press Your Luck bets can't bust. Treat any d6 result of **1** as a safe **4**, and a **6** still pays the jackpot.\n• You can place a Press Your Luck bet, on yourself or an ally, without spending Moxie.\n• Once on each of your turns, you can hand one ally within 12 spaces a free Lucky Break.\n\nWhen the minute ends, you can't use Press Your Luck again until you finish a Short or Long Rest."
        }
      ]
    }
  ],

  extra: {
    playbook: {
      turnToTurn: "You bet on yourself. You spend Moxie to bend your own dice, sour the enemy's at the worst possible moment, and reposition through openings no one else can use, then cash a single clean hit with Cheap Shot. You're rarely where the enemy wants you, and never pinned.",
      winningEncounters: "You win by being untouchable and improbably lucky. You don't stand in the open trading shots with a heavy gunner. You slip the killing blows, twist the enemy's luck against them, and take every opening your crew makes.",
      whatToAvoid: "Running your Moxie dry while surrounded. With a d8 Resilience Die and Light Armor, your survival is your luck and your footwork, not your Vitality. An empty pool with no exits is the moment the odds finally catch up with you."
    }
  }
};

EN.classes.shaper = {
  key: "shaper",
  name: "Shaper",
  tagline: "Tuned to the city's metaphysical current, you practice the Flow. Through logic, momentum, or empathy, you feel reality as a note you can bend. It answers when you reach for it, and it always answers back, through your blood and your bones, because the Flow never lends without keeping the receipt.",

  vitality: {
    text: "Resilience Die: d6\nStarting Vitality: 6 + Body Modifier\nVitality Per Level: 1d6 + Body Modifier"
  },
  resilience: {
    text: "Resilience Die: d6\nStarting Vitality: 6 + Body Modifier\nVitality Per Level: 1d6 + Body Modifier"
  },

  saveFocus: "Mystique and Body",

  attributePriorities: [
    "1. Your Flow Attribute (Primary): Your subclass sets your Flow Attribute. It drives your maximum Flow pool, Flow Attack, and Flow Save DC.",
    "2. Body or Agility (Secondary): Body increases your Vitality and maximum Wounds, helping you survive the physical toll of combat. Agility keeps your Defense high to avoid taking hits while channeling.",
    "3. Wits (Tertiary): Powers Intuition and Perception, allowing you to read the battlefield and react to sudden threats before they disrupt your resonance."
  ],

  resource: {
    name: "Flow Points",
    attribute: "Set by subclass",
    maxFormula: "(Caliber x 3) + Flow Modifier",
    refresh: "You regain all spent FP at the end of a Long Rest, and half your maximum FP (rounded down, minimum 1) at the end of a Short Rest. If your FP drops to 0, you may continue to shape by entering Overdraw, losing 1d4 Vitality per FP spent and calling for a Breakflow Check.",
    cardTitle: "Flow Points (FP)",
    fuels: "Your subclass sets your Flow Attribute."
  },

  startingProficiencies: {
    weapons: ["Simple Weapons", "Sidearms"],
    armor: ["Light Armor", "Warding Foci"],
    shields: [],
    skills: ["Awareness", "Esoterica", "choose one (Perception, Athletics, or Intuition)"],
    saves: ["Mystique", "Body"],
    tools: ["Ritual Implements", "choose one (Investigation Tools, Medical Tools, Fieldcraft Tools, or Bureaucracy Tools)"]
  },

  featuresByLevel: {
    "1": [
      {
        name: "Reservoir",
        text: "You have awakened a deep connection to the metaphysical current. Your capacity to hold and channel this energy safely is represented by your Reservoir of **Flow Points (FP)**.\n\nYour maximum FP equals **(Caliber x 3) + your Flow Modifier**.\n\nYou regain all spent FP at the end of a Long Rest, and half your maximum FP (rounded down, minimum 1) at the end of a Short Rest.\n\n*If your FP drops to 0, you may continue to shape by entering **Overdraw**, losing 1d4 Vitality per FP spent and calling for a **Breakflow Check**.*"
      },
      {
        name: "Core Channeling",
        text: "You do not memorize static spells. You shape the current on the fly. You begin play knowing **three Base Resonances** chosen from the standard list: *Kinetic, Thermal, Electromagnetic, Visceral, or Spatial.* When you channel the Flow, you spend FP to build an Invocation using your known Resonances combined with the Intent and Force, Delivery, and Duration rules."
      },
      {
        name: "Flow Subclass",
        text: "You choose a Shaper subclass, representing your specialization. You gain all subclass features for which you meet the required Shaper level, both now and as you advance. You may only select one subclass."
      }
    ],
    "2": [
      {
        name: "Controlled Overdraw",
        text: "Once per Short Rest, when your FP is at 0 and you declare an Overdraw of **2 FP or less**, it costs no Vitality and needs no Breakflow Check. A larger Overdraw loses Vitality for the FP past the first 2 and makes the Breakflow Check as normal."
      },
      {
        name: "Universal Upgrade",
        text: "Your Freelancer grows in a way that defines them. Choose one: increase one Attribute by 2, increase two Attributes by 1 each (to a maximum of 20), or select one Talent for which you meet the requirements."
      }
    ],
    "3": [
      {
        name: "Subclass Feature",
        text: "You gain your subclass feature for level 3."
      },
      {
        name: "Resonance Synthesis",
        text: "You unlock the **Resonance Synthesis** Advanced Techniques, gaining the ability to use **Flow Linking** and **Resonance Amplification**. You may now learn the **Cognitive** Base Resonance. Upon reaching this level, you learn **one new Base Resonance** of your choice, bringing your total to four."
      }
    ],
    "4": [
      {
        name: "Universal Upgrade",
        text: "Your Freelancer grows in a way that defines them. Choose one: increase one Attribute by 2, increase two Attributes by 1 each (to a maximum of 20), or select one Talent for which you meet the requirements."
      }
    ],
    "5": [
      {
        name: "Expanded Frequency",
        text: "You may now learn the **Temporal** Base Resonance. Upon reaching this level, you learn **one new Base Resonance** of your choice, bringing your total to five."
      },
      {
        name: "Layered Force",
        text: "You gain Layered Force: the Empowered Pair, layering a second Resonance into one Invocation, and a second sustain slot. See Layered Force in The Flow."
      }
    ],
    "6": [
      {
        name: "Rhythmic Shaping",
        text: "Once per round, when you use an Action to shape an Invocation, you may use a Swift Action to Disengage, Dash, or make a single attack with a Simple Weapon or Sidearm."
      },
      {
        name: "Universal Upgrade",
        text: "Your Freelancer grows in a way that defines them. Choose one: increase one Attribute by 2, increase two Attributes by 1 each (to a maximum of 20), or select one Talent for which you meet the requirements."
      }
    ],
    "7": [
      {
        name: "Subclass Feature",
        text: "You gain your subclass feature for level 7."
      },
      {
        name: "Master Forging",
        text: "You unlock the **Master Forging** Advanced Techniques, gaining the ability to use **Cooperative Channeling** and create **Sustained Fields**."
      }
    ],
    "8": [
      {
        name: "Universal Upgrade",
        text: "Your Freelancer grows in a way that defines them. Choose one: increase one Attribute by 2, increase two Attributes by 1 each (to a maximum of 20), or select one Talent for which you meet the requirements."
      }
    ],
    "9": [
      {
        name: "Absolute Conduit",
        text: "You gain the following benefits:\n\n• **Strain Resistance:** You completely ignore the mechanical penalties of **Stage 1 Strain (Ripple)** and **Stage 2 Strain (Wave)** at any Stage. Penalties only begin at Stage 3 (Surge).\n• **Rapid Alignment:** When you roll Initiative with your FP at 0, you immediately regain **2d4 FP** as your body pulls ambient resonance from the environment."
      }
    ],
    "10": [
      {
        name: "Subclass Capstone",
        text: "You gain your subclass capstone feature for level 10."
      }
    ]
  },

  progressionTable: [
    { level: 1, caliber: 1, features: ["Reservoir", "Core Channeling", "Flow Subclass"], resource: "0" },
    { level: 2, caliber: 1, features: ["Controlled Overdraw", "Universal Upgrade"], resource: "0" },
    { level: 3, caliber: 2, features: ["Subclass Feature", "Resonance Synthesis"], resource: "+5 Points" },
    { level: 4, caliber: 2, features: ["Universal Upgrade"], resource: "0" },
    { level: 5, caliber: 3, features: ["Expanded Frequency", "Layered Force"], resource: "0" },
    { level: 6, caliber: 3, features: ["Rhythmic Shaping", "Universal Upgrade"], resource: "+5 Points" },
    { level: 7, caliber: 4, features: ["Subclass Feature", "Master Forging"], resource: "0" },
    { level: 8, caliber: 4, features: ["Universal Upgrade"], resource: "0" },
    { level: 9, caliber: 5, features: ["Absolute Conduit"], resource: "0" },
    { level: 10, caliber: 5, features: ["Subclass Capstone"], resource: "+5 Points" }
  ],

  subclasses: [
    {
      key: "harmonist",
      name: "The Harmonist",
      description: "You coax the Flow through emotional resonance and empathy. You're the spiritual anchor of the pack and the immune system of a city that paved over its own roots, an urban shaman awakening the sleeping earth beneath the asphalt. You listen to the ancient rhythm of the current, wielding the memories of the earth and the primal cycle of life to protect your people and tear down anything that threatens them.",
      flowAttribute: "Mystique",
      features: [
        {
          level: 1,
          name: "Earthcaller",
          text: "**Flow Attribute:** Mystique.\n\n**Primal Resonance:** You never need a free hand to shape, and you are always considered to be holding a Ritual Implement for Ritual Recovery and Breakflow Restoration. You gain Edge on in-combat Intimidation and Persuasion d20 checks, and you can communicate telepathically with any willing ally within 12 spaces while you are chanting, whispering, or breathing rhythmically."
        },
        {
          level: 3,
          name: "Burden of the Earth",
          text: "As a **Swift Action**, spend 1 FP to target a willing ally within 6 spaces. You can purge one elemental or psychic status effect (such as Burning, Poisoned, or Blinded) from them, or transfer 1 Stage of their Strain onto yourself. Strain transferred this way is treated as if caused by Overdraw and can't be ignored by the Absolute Conduit feature's Strain Resistance."
        },
        {
          level: 7,
          name: "Primal Eruption",
          text: "As an **Action**, spend 2 FP to target an Area 4 Cube within 12 spaces. Enemies in the area must make an Agility Save against your Flow Save DC. On a failure, they take 4d6 Bludgeoning damage and are Restrained by the roots. On a success, they take half damage and aren't Restrained. The zone lasts 1 minute. A Restrained enemy can use an Action to make an Athletics check against your Flow Save DC to tear free, or repeat the save at the start of each of its turns; the roots let go when the zone ends. The area becomes Difficult Terrain for your enemies, but your allies move through it freely and heal 1d4 Vitality the first time they enter the zone on their turn. Only one Primal Eruption can stand at a time; shaping a new one ends the old. Primal Eruption isn't an Invocation: Sustain, Sustained Fields, Resonance Amplification, and Cooperative Channeling don't apply to it."
        },
        {
          level: 10,
          name: "The World in Bloom",
          text: "Once per Long Rest, as an **Action**, spend 2 FP to infuse the ground in Area 12 with blooming life for 1 minute.\n\n**Womb of the World:** If an ally would be reduced to 0 Wounds while inside the zone, they don't fall Unconscious and don't become Dying. The earth swallows them into a cocoon, restoring Wounds equal to 2d4 + their Body Modifier. While cocooned, they can't be targeted by attacks and can't act. At the start of any of their turns, they may burst free; if they haven't emerged before the zone ends, the earth ejects them. Each ally can be saved this way once per activation of the zone.\n\n**The Reaper's Bloom:** Whenever an enemy is killed inside the zone, the closest ally to the fallen enemy immediately heals 2d6 Vitality or regains 1d4 FP."
        }
      ]
    },
    {
      key: "sourcerer",
      name: "The Sourcerer",
      description: "You couldn't write a line of code to save your life. Routers hate you. You've factory-reset the same phone four times this week and you're not sure it helped. None of it matters. The city's machines are crawling with tiny, capricious spirits, the helpful Nixies and the spiteful Gremlins, and for reasons nobody can explain, least of all you, they like you. You don't master the hidden language of machines. You just talk to the things living inside them, and more often than not, they listen.",
      flowAttribute: "Tech",
      features: [
        {
          level: 1,
          name: "The Machine Medium",
          text: "**Flow Attribute:** Tech. For you, Tech measures your standing with the sprites, not technical skill.\n\n**The Invisible Ecosystem:** Your \"tools\" are whatever the sprites gather around (button cell batteries, a dead phone you never stop talking to, a wind-up toy, a lucky USB stick). You can passively see and hear the Nixies and Gremlins infesting the city's machinery, and they can see you noticing them.\n\n**Synthetica:** You know **Synthetica**, the Unique Resonance of the invisible ecosystem. It counts as one of the three Base Resonances every Shaper knows at Level 1, so you choose only two more from the standard list. This was never optional. The sprites chose you long before you learned to shape, and what they teach, no other Shaper can learn.\n\n**Sprite Tether:** A Codebreaker needs a deck and a cracked cipher to hold a door open in the #GRID. You need neither. A Nixie will keep a line open because you asked; a Gremlin will keep one open because watching you use it is entertainment. You count as a **Power User**, and the sprites hold a number of Links for you equal to your Caliber.\n• **Opening a tether:** As an Action, ask a sprite inside a Node within 12 spaces to let you in. Make a **Flow Attack** (d20 + your Tech Modifier + your Caliber) against the Node's Security Rating. On a success, the sprite holds the Link open until it is severed. No Cipher, no Systems roll, no deck.\n• **Reaching through it:** While you hold a Link to a Node, your Invocations and sprite abilities can reach that Node and the device it stands for, even past your normal range or line of sight. The sprites carry your word in and carry back what they find.\n• **No hardware to hide behind:** Feedback a Codebreaker's deck would swallow lands on you instead. When a tether snaps, you suffer LinkDeath through the body, which your resonance can ground: an Impulse Action and 1 Wound (see Sourcerers and LinkDeath). Rules that punish a deck skip you: a Bricked deck can't trigger your LinkDeath, and Cascade Failure has no Smartdeck of yours to fry. You pay the psychic price and nothing else. That's not the safe road it sounds like: every extra Link is another die of surge, and all of it grounds in your skull."
        },
        {
          level: 3,
          name: "Hardware Harmonization",
          text: "Your standing in the invisible ecosystem deepens from stranger to regular. The sprites stop auditing your requests and start anticipating them.\n\n**Quick Favors:** Once per turn, when you shape a Synthetica Invocation with **Directed** delivery, you may shape it as a **Swift Action** instead of an Action. You're not casting so much as nodding to the room.\n\n**Deeper Standing:** You unlock **Poltergeist**, Synthetica's third Empowered Effect. The first time a corporate turret spends its turn considering the ceiling, you'll understand why the corporations file sprite activity under sabotage instead of weather."
        },
        {
          level: 7,
          name: "Scrap Companion",
          // the text parse would read "never takes a Swift or Impulse Action" as the cost; assembling in combat is an Action
          action: "Action",
          text: "One of the city's sprites likes you enough to travel with you. You build the house from loose tech and street debris; the sprite makes itself at home.\n\nOut of combat, spend 10 minutes assembling or refitting your Scrap Companion. In combat, spend 1 FP and an Action to assemble one. You can have only one: a new body collapses the old one into junk, and its resident leaves unharmed. Each time you assemble or refit it, choose its resident (Nixie or Gremlin), its movement, and one rig.\n\n**Scrap Companion Base Stats:**\n• **Defense:** 12 + your Tech Modifier\n• **Vitality:** 15 + (your Caliber × 5)\n• **Speed:** 6, with one movement type: Clambering (walks, and climbs walls and ceilings with purchase), Hovering (flies and holds still in the air), or Amphibious (walks and swims)\n• **Size:** Small or Medium Construct\n• **Immunities:** Toxic, Psychic, Blinded, Charmed, Frightened, Poisoned\n• **Checks and Saves:** Your checks, Dice Pools, and Saving Throws\n\nIt looks however you build it, but its form grants nothing its rig doesn't. It acts on your turn: you move it as a Free Action, and it has one Action of its own for its rig or a simple task (fetching an object, working a control, a Stealth check to hide). It never attacks and never takes a Swift or Impulse Action. Within 24 spaces it understands what you want without words. At 0 Vitality the shell breaks and the resident slips back into the current; if you fall Unconscious, it goes still until you wake.\n\n**The Relay:** The resident keeps a door open for you. When you shape a Synthetica Invocation, you can treat the companion's space as your own for range and line of sight. Once per turn, when you do, its resident rides along: fold a Nixie Favor (Nixie) or a Gremlin Jinx (Gremlin) into it for free.\n\n**Rigs:** Choose one. Starting a rig takes the companion's Action; it runs until the companion uses its Action on something else, breaks, or you end it.\n• **Skyhook:** The resident ties better knots than you do, and says so. It anchors a cable to a surface within 24 spaces. Allies on it climb at their walking Speed and automatically succeed on standard climbing Athletics checks. The anchored winch holds 2,000 pounds and gives Edge to move heavy obstacles or force doors. It carries gear up to your Encumbrance Threshold, or one Unconscious ally, at full Speed. **Rescue Line:** its Action pulls a willing or Unconscious ally of Medium Size or smaller within 6 spaces to an open space beside it, ignoring Difficult Terrain and Opportunity Attacks.\n• **Hush:** A Nixie talks the floor out of creaking; a Gremlin gives the cameras something better to watch. It projects an Area 6 Aura around it for up to 1 hour. The companion and allies inside gain +10 to Stealth checks (+2 Edge Dice on a Dice Pool), ignoring the +15 cap, and leave no footprints, scent, or other physical trace. They can be tracked only by Flow-based means. **Decoy:** its Action throws a chosen sound from a point within 12 spaces for up to 1 minute.\n• **Scrambler:** While it runs, the airwaves belong to the sprites, and they gossip loudly. It jams every unencrypted radio and wireless channel in an Area 20 Aura, the crew's included, for up to 1 hour. It doesn't decrypt, alter, or disable anything. When you start it, you can spend 2 FP to spare channels you choose, such as your allies' Whisperlinks.\n• **Workshop:** The resident keeps the bench tidy and critiques your tolerances. It turns into a workshop machine: a drill press, 3D printer, CNC mill, electronics bench, or similar. It handles delicate components and fabricates, modifies, or repairs workpieces no larger than itself, using your checks and normal work times. You supply materials, designs, and expertise. It counts as a workshop for repairs that need one but adds no kit quality bonus. While deployed, it can't move."
        },
        {
          level: 10,
          name: "Absolute Symbiosis",
          text: "Once per Long Rest, as an **Action**, spend 2 FP to host both kinds of sprite for 1 minute. On activation, all enemies within 4 spaces must make a Tech Save against your Flow Save DC or take 4d6 Tech or Resonant damage and be pushed 2 spaces away. On a success, they take half damage and aren't pushed. For the duration, you project an Area 4 Aura:\n\n**The Gremlin Storm:** Any enemy that starts its turn within the aura takes 4d4 Tech or Resonant damage. Enemies inside it suffer Snag on all attack rolls, and the swarm denies them any Defense bonus from physical Cover.\n\n**The Nixie Optimization:** At the start of your turn, you regain 2d6 Vitality (if your Vitality is full, you gain it as Vigor instead). You can shape any Synthetica Invocation as a **Swift Action** instead of an Action, and your movement doesn't provoke Opportunity Attacks.\n\nIf your Scrap Companion is active, both sprites crowd into it too: the Relay folds a Nixie Favor and a Gremlin Jinx, and the aura can center on the companion instead of you."
        }
      ]
    }
  ],

  extra: {
    playbook: {
      turnToTurn: "You improvise. Because you build Invocations on the fly rather than relying on static spells, you adapt to the exact needs of the moment. You manage your Reservoir carefully, deciding when to unleash a massive area effect and when to rely on precise, low-cost manipulations.",
      winningEncounters: "You win by dictating the terms of reality. You shift the battlefield environment, exploit enemy elemental vulnerabilities, and use your subclass abilities to violently disrupt the opposition. When a fight gets desperate, Overdraw lets you keep shaping after your Reservoir runs dry, at a cost to your body.",
      whatToAvoid: "Reckless Overdraw and ignoring your physical limits. Burning through your Flow Points too early leaves you reliant on Overdraw. Accumulating too much Strain will quickly tear your body apart from the inside out before the enemy even touches you."
    },
    flowDC: "Flow Save DC and Flow Attack are driven by your subclass Flow Attribute (set by subclass). Subclass-stated saves use DC = 8 + your [Flow Attribute] Modifier + your Caliber (e.g., The Harmonist: DC = 8 + your Mystique Modifier + your Caliber).",
    maxFlow: "Your maximum FP is equal to (Caliber x 3) + your Flow Modifier.",
    flowAttributeBySubclass: {
      harmonist: "Mystique",
      sourcerer: "Tech"
    },
    coreChanneling: "You do not memorize static spells; you shape the current on the fly. You begin play knowing three Base Resonances chosen from the standard list: Kinetic, Thermal, Electromagnetic, Visceral, or Spatial. A Sourcerer is the exception: Synthetica counts as one of those three, so they choose only two more from the standard list. When you channel the Flow, you spend FP to build an Invocation using your known Resonances combined with the Intent and Force, Delivery, and Duration rules. At Level 3 you may learn the Cognitive Base Resonance (total four); at Level 5 you may learn the Temporal Base Resonance (total five).",
    resonances: {
      base: ["Kinetic", "Thermal", "Electromagnetic", "Visceral", "Spatial", "Cognitive (Level 3)", "Temporal (Level 5)"],
      advancedTechniques: ["Flow Linking (Level 3, Resonance Synthesis)", "Resonance Amplification (Level 3, Resonance Synthesis)", "Layered Force (Level 5)", "Cooperative Channeling (Level 7, Master Forging)", "Sustained Fields (Level 7, Master Forging)"]
    },
    invocations: "When you channel the Flow, you spend FP to build an Invocation using your known Resonances combined with the Intent and Force, Delivery, and Duration rules. Layered Force (Level 5) adds the Empowered Pair, layers a second Resonance into one Invocation, and opens a second sustain slot.",
    overdraw: "If your FP drops to 0, you may continue to shape by entering Overdraw, losing 1d4 Vitality per FP spent and calling for a Breakflow Check. Controlled Overdraw (Level 2): once per Short Rest, when FP is at 0 and you declare an Overdraw of 2 FP or less, it costs no Vitality and needs no Breakflow Check; a larger Overdraw loses Vitality for the FP past the first 2 and makes the Breakflow Check as normal.",
    strain: "Strain builds in Stages: a failed Breakflow Check adds one, and certain effects add more. Strain stages referenced: Stage 1 Strain (Ripple), Stage 2 Strain (Wave), Stage 3 (Surge). Absolute Conduit (Level 9) completely ignores the mechanical penalties of Stage 1 (Ripple) and Stage 2 (Wave) at any Stage; penalties only begin at Stage 3 (Surge). Note: Strain transferred through the Harmonist's Burden of the Earth is treated as if caused by Overdraw and can't be ignored by Absolute Conduit's Strain Resistance.",
    breakflow: "Referenced under the Harmonist's Primal Resonance: Shaping takes your voice and a free hand. A Ritual Implement is needed only for Ritual Recovery and Breakflow Restoration. (Full Breakflow rules are not detailed within this source range.)",
    /* The Scrap Companion (Level 7), replacing the Scrap Familiar (25 October handoff, batch 78).
       The pieces the sheet's builder needs: residents, movement types, sizes and the four rigs, in the
       book's words (PHB 25 October export, Level 7: Scrap Companion). The Level 7 feature text above
       carries the same sentences; r17_src checks the two agree. The Relay works for Synthetica
       Invocations only, and the resident decides the free fold; during Absolute Symbiosis both
       sprites ride in and it folds both. */
    scrapCompanion: {
      stats: {
        defense: "12 + your Tech Modifier",
        vitality: "15 + (your Caliber × 5)",
        speed: 6,
        immunities: ["Toxic", "Psychic", "Blinded", "Charmed", "Frightened", "Poisoned"],
        checks: "Your checks, Dice Pools, and Saving Throws"
      },
      residents: [
        { key: "nixie", name: "Nixie", fold: "Nixie Favor" },
        { key: "gremlin", name: "Gremlin", fold: "Gremlin Jinx" }
      ],
      movements: [
        { key: "clambering", name: "Clambering", text: "walks, and climbs walls and ceilings with purchase" },
        { key: "hovering", name: "Hovering", text: "flies and holds still in the air" },
        { key: "amphibious", name: "Amphibious", text: "walks and swims" }
      ],
      sizes: ["Small", "Medium"],
      relay: "The resident keeps a door open for you. When you shape a Synthetica Invocation, you can treat the companion's space as your own for range and line of sight. Once per turn, when you do, its resident rides along: fold a Nixie Favor (Nixie) or a Gremlin Jinx (Gremlin) into it for free.",
      rigsIntro: "Choose one. Starting a rig takes the companion's Action; it runs until the companion uses its Action on something else, breaks, or you end it.",
      rigs: [
        { key: "skyhook", name: "Skyhook", text: "The resident ties better knots than you do, and says so. It anchors a cable to a surface within 24 spaces. Allies on it climb at their walking Speed and automatically succeed on standard climbing Athletics checks. The anchored winch holds 2,000 pounds and gives Edge to move heavy obstacles or force doors. It carries gear up to your Encumbrance Threshold, or one Unconscious ally, at full Speed. **Rescue Line:** its Action pulls a willing or Unconscious ally of Medium Size or smaller within 6 spaces to an open space beside it, ignoring Difficult Terrain and Opportunity Attacks." },
        // the +10 is meant to break the +15 cap and to stack with Edge from other sources (handoff rules note)
        { key: "hush", name: "Hush", text: "A Nixie talks the floor out of creaking; a Gremlin gives the cameras something better to watch. It projects an Area 6 Aura around it for up to 1 hour. The companion and allies inside gain +10 to Stealth checks (+2 Edge Dice on a Dice Pool), ignoring the +15 cap, and leave no footprints, scent, or other physical trace. They can be tracked only by Flow-based means. **Decoy:** its Action throws a chosen sound from a point within 12 spaces for up to 1 minute." },
        { key: "scrambler", name: "Scrambler", text: "While it runs, the airwaves belong to the sprites, and they gossip loudly. It jams every unencrypted radio and wireless channel in an Area 20 Aura, the crew's included, for up to 1 hour. It doesn't decrypt, alter, or disable anything. When you start it, you can spend 2 FP to spare channels you choose, such as your allies' Whisperlinks." },
        { key: "workshop", name: "Workshop", text: "The resident keeps the bench tidy and critiques your tolerances. It turns into a workshop machine: a drill press, 3D printer, CNC mill, electronics bench, or similar. It handles delicate components and fabricates, modifies, or repairs workpieces no larger than itself, using your checks and normal work times. You supply materials, designs, and expertise. It counts as a workshop for repairs that need one but adds no kit quality bonus. While deployed, it can't move." }
      ],
      symbiosis: "If your Scrap Companion is active, both sprites crowd into it too: the Relay folds a Nixie Favor and a Gremlin Jinx, and the aura can center on the companion instead of you."
    }
  }
};
