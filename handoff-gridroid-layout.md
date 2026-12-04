# Handout: how #GRIDroid is laid out, and what each page does

**Date:** 24 Nov 2026
**Purpose:** a map of the app as it stands under the #GRIDroid skin, for the redesign.
**Method:** read from the code on `main` (shell and CSS read directly, page contents surveyed file by file). Nothing was rendered for this, so layout statements come from the CSS and the markup, not from a screenshot. Items I could not confirm are listed at the end.

## 1. What #GRIDroid is

- A skin, not a separate app. It is one class on the root, `html.skin-droid`, set from `SKINS` in [app/js/settings.js:346](app/js/settings.js:346). Almost all of it is CSS in [app/css/theme.css](app/css/theme.css) (about 420 rules, from line 1321). The pages are the same pages every skin draws.
- Described in the picker as "a cyberpunk phone OS: one column at any width, the rail an app list".
- It is the **default skin on a phone** (`defaultSkin()`, settings.js:366). Classic is the default on a desk.
- Classic is the desktop skin and #GRIDroid is the phone skin. Fixes only; new player features are not built for it first.
- It applies to **both desktops**, Freelancer and Admin.
- Default palette is `grid` (`SKIN_SEED`, settings.js:417). Each skin keeps the last palette it wore.

## 2. The frame

One column, whatever the screen.

| Part | What it does |
|---|---|
| **Bezel** | A chamfered octagon (16 px cuts), 6 px in from the viewport edge, drawn in the accent colour with the screen inside it. Two fixed pseudo-elements sit behind the page and two in front, so scrolling content passes behind the frame and never crosses the corners. |
| **Column** | `--dr-w: 540px`, never wider. Centred and bezelled on a desk, edge to edge on a phone (`100vw - 12px`). Page padding 26 px top, 12 px sides, 130 px bottom to clear the dock. Everything outside the column is black. |
| **Screen** | `--bg` over an optional wallpaper (with a dim layer) over a faint scanline texture. This is also where a wallpaper paints, so `body::before` and `body::after` are used up on this skin. |
| **Foot line** | Every page ends with `root@gridroid:~# 00100011 01000111 01010010 01001001 01000100`, with a cursor. |
| **Two tones** | `--accent` and `--flow` (as `--dr-two`). The palette supplies every colour. |

Other shape rules: no rounded corners anywhere (forced to 0, even inline radii); every panel, button, stat and header has a cut corner; the decorative corner brackets are removed; tap floors are 42 px for buttons and fields, 36 px for small buttons, 28 px for chips; fields are 16 px so a phone does not zoom.

## 3. The chrome, top to bottom

### 3.1 Header (scrolls away with the page)
`header.os-topbar`, a bracketed cell with a chamfered top right.
1. **Wordmark row:** the 44 px badge, `#GRIDOS`, and the version (`v1.0` in the markup).
2. **Readouts:** `LINK` (the cloud link: LOCAL, LINK STABLE, LINK SYNC, LINK DOWN, with an LED) and `SYNC OK` (flashes on save).
3. **Record strip:** a full-width accent-filled bar, dark ink, one line, never wraps. It holds a role label and the **record switcher**, a select styled to look like plain text. A long name ends in an ellipsis. On the Admin desktop the same strip holds the campaign picker.
- There is no clock in the header on any skin.

### 3.2 The dock (fixed at the bottom, always on screen)
`nav.os-tabs`, a shelf that spans the column and runs to the bottom edge.
- **Folded (default):** shows only the open app, as one row: a 38 px icon cell, the app name, a one-line subtitle, and a caret.
- **Tap the open app:** the list unfolds upward, with a 60% scrim over the page. Tapping a row opens that app and folds the list. Tapping the scrim folds it. The caret flips between up and right.
- **Unfolded list scrolls** when it is taller than the screen (`100dvh - 84px`).
- **Settings** is the last row of the unfolded list ("Settings", "#GRIDOS // preferences"). It is not a separate button, except for an unfiled draft, whose dock has no rows and shows a lone 56 px gear.
- **Attention dot:** a gold square on a row that has something waiting (unread #POST). Folded, the caret of the open app becomes a gold dot when any other row is holding something.
- **Hidden:** the system tray (the clock and glyphs that '98 uses).
- **Not drawn here:** #PRINT is not on the rail. It is reached from Settings.

### 3.3 Swipe between apps (touch only)
[app/js/swipe.js](app/js/swipe.js), wired for this skin alone. Drag the page sideways and a pill at the edge names the next app; release past about a third of the width (90 px minimum), or flick, and it commits. Short of that it eases back. Vertical drags, drags that start in a field, and drags on something that scrolls sideways are left alone. It is off while the dock is unfolded. The order is the dock's order. The 24 px strips along each screen edge belong to the phone's own back gesture.

### 3.4 Overlays
- **Settings tray:** a chamfered card inside the column.
- **Roll, damage, defense and consume trays, rest and downtime popovers, loadout sheets:** bottom sheets, full column width, below the dock's layer.
- **Codex peek:** the "?" rule chips open a drawer. On this skin it is a bottom sheet.
- **Toast:** floats 100 px up, clear of the dock.
- **Tour card:** sits 96 px up, on the sheet.
- **Login gate:** a chamfered card.

### 3.5 Inside a page
- **Panel:** an accent hairline box. Its header is a chamfered strip with `//` in the second tone, the title in mono caps, and a caret if it folds. **The header's sub-label (the "tag") is hidden on this skin**, so the lines quoted as tags in section 4 are not shown here.
- **Sub-tab bars** are un-stuck (a 150 px pinned bar would be a fifth of a phone) and lay out four to a row. The wallet bar stretches across.
- **Two-column layouts collapse to one:** the HUD grid, #GRID, Flow, the Defense two-pane (Saves above Defenses), and the Social page.
- **Nested scrollers become part of the page scroll,** so a finger is not trapped.
- **Tables** tighten and scroll inside their panel, or stack where they cannot fit.
- **Tactical Profile, Actions and similar strips** keep their cards; the tag chips are dropped.

## 4. The apps (Freelancer desktop)

Dock order and gating. Swipe order is the same without the gated-out rows.

| App | Subtitle | Shown when |
|---|---|---|
| HUD | live play dashboard | a filed record, an example, or a viewed sheet |
| #POST | chat and mail | the record is in a campaign (or a sheet is being viewed), and the account is signed in |
| Social | standing and contacts | a filed record |
| #GRID | the network | Codebreaker; Shaper with the Sourcerer subclass; a jacked-in Smartdeck or B&E Buddy; or anyone holding a Burner Relay |
| Flow | the current | class Shaper |
| Stash | gear, chrome, gray market | a filed record |
| Codex | rules on hand | a filed record |
| Settings | #GRIDOS // preferences | always |
| (#PRINT) | identity record and leveling | not on the dock; reached from Settings, and it is the only page an unfiled record sees |

An unfiled record sees no dock rows at all, only creation.

---

### 4.1 HUD (`combat`, [combat.js:4955](app/js/combat.js:4955))
No page-level sub-tabs. On this skin there is **no status rail** (that is Classic's), so the HUD draws its own header and Vitality panel.

Top to bottom:
1. **Header line:** "FREELANCER // live status", handle, class and subclass, level, Caliber; an EDIT FREELY flag when that switch is on. Buttons: **SHORT REST**, **LONG REST**, **DOWNTIME**, each a popover (sheet).
   - Short rest: ROLL & HEAL with a Resilience Dice amount, TAKE SHORT REST.
   - Long rest: shelter checkbox, REST.
   - Downtime: DAYS and ADVANCE, 1 / 7 / 30 DAYS, REST A WEEK.
2. **Banners** (only when they apply): Active Condition Effects (minimise and close), second-language choice, DYING, STABLE, CRITICAL CONDITION, BLOODIED, CANNOT ACT, ATTACKS AGAINST YOU, and the **Body Save wound prompt** (ROLL BODY SAVE, AUTO-FAIL APPLY, DISMISS).
3. **Tactical Profile:** six tappable figures, DEF, DR, SPD, INIT, SIZE, STATIC. A tap opens a breakdown; INIT offers AGILITY, WITS or HIGHER.
4. **Vitality:** the figure with Vigor in brackets. Popovers for ± VITALITY (VIGOR, HEAL, DAMAGE) and ± WOUNDS (HEAL, WOUND). Bars, and Death Save pips with STABILIZE while Dying or Stable.
5. **Attribute Matrix:** read-only grid of mods and scores.
6. **Skills:** every row rolls (opens the roll tray). Snag chips where a condition applies. Collapsible **Versatile Skills** (choose the attribute and parent skill for Insight, Performance and Intimidation).
7. **Status Changes:** an add control for conditions, hazards and bonuses; each active one is a card that expands, with level steppers for leveled conditions, IMMUNE, and Remove. Auto-derived ones are tagged AUTO.
8. **Actions:** the busiest panel, with its own sub-tabs.
   - **All** (default): Weapons, Abilities, Features in one scroll.
   - **Weapons:** a card per equipped weapon. HIT (roll tray), DMG (damage tray), THROW, grip toggle, ammo and RELOAD, FIRE, JAMMED with CLEAR, mods, TAKE OUT / PUT BACK, reorder arrows, unarmed strike, special attacks. Empty text points to EQUIP in Stash.
   - **Abilities:** Shaper's Flow Reservoir stepper; the class resource with a stepper (Moxie, Bandwidth, Triage, Overdrive); Maximum Overdrive buttons; Smartdeck and Trauma Rig cards; ability cards with USE and per-use pips.
   - **Features:** passive class and build features, each with important / pin / note / hide flags; a Hidden list; Custom Features with an editor.
   - **Loadout:** the Load console (encumbrance tier, HAUL, DROPPED with PICK UP), ADD TO LOADOUT, item rows with wear and carry status, USE, RESTOCK.
   - **Notes:** a free text box shared with the #PRINT Identity notes.
9. **Defense:** SAVES (tap to roll) beside or above the ACTIVE DEFENSES (ROLL or USE, IMPULSE chips), with shield DURABILITY and armor PLATING (− DR, UNDO, REPAIR which jumps to the Stash).
10. **Senses:** passive Perception, Investigation, Intuition, Systems, and special senses. Read-only.
11. **Proficiencies & Training:** weapons, armor, tools, vehicles, languages, focus. Read-only.

Trays that open from it: roll tray (Edge / Snag / None, HELP and OTHER modifiers, ASPECT pills, MOXIE spend, ROLL, recent rolls), damage tray (ROLL DAMAGE), defense tray (INCOMING, TYPE, PARRY WITH, IMPULSE, DONE), consume tray.
Customise layout (reorder and resize panels) is switched on from Settings, only while the HUD is open.

### 4.2 #POST (`post`, [face.js:1710](app/js/face.js:1710))
Sub-tabs: **CHAT** (default) and **MAIL**, each with an unread count.
- **CHAT:** a messenger. A list of threads (the GM, NPCs, other players, system Notices), with search, All / Unread chips, "+ NEW CHAT", select-to-delete. Opening a thread shows bubbles with Seen / Sent, a composer (Enter sends), "DELETE CHAT" (armed), and per-letter mark read and delete. Notices cannot be answered. On a phone the list and the thread are separate views, with a back arrow.
- **MAIL:** Inbox and Sent folders. "+ WRITE" (a letter to the GM). An open letter has REPLY (campaign letters only), mark read, EDIT (hand-logged ones), DELETE. Sent shows Seen or Not read yet.
- **Packages** in either: the items as `name x qty`, and **Take it**, which moves them to the Stash (checked against the cloud inbox first). Becomes "Taken, in your Stash."
- A read-only record (viewed sheet, example, locked) hides writing and deleting.

### 4.3 Social (`face`, [face.js:1737](app/js/face.js:1737))
Heading "MY SOCIALS". Sub-tabs: **STANDING** (default) and **CONTACTS**.
- **STANDING**, in order: Profiles (how each room reads you; add rows); Faction Standing (Allied to Hostile, and Open / Strained / Locked); Cred (0 to 10 per scene, with - and +); Heat (0 to 10 per source); Debts (You owe / Owed to you, who, terms); Personas (only with Biometric Spoofing or Method Actor; save, assume, 30-day countdown); Quick Reference (Approaches, Margins and Outcomes, Costs After a Roll; read-only, collapsible).
- **CONTACTS:** "+ NEW CONTACT", Background contact nudge ("n of 2"), search, filter chips (ALL, PERSONAL, PROFESSIONAL, SHOW BURNED), faction filter, sort. Each contact is a card that expands to name, handle, work, kind, how you met, why they pick up, disposition, state, fence type, faction, what they can do, tell, notes. Jump buttons go to the linked Profile, Debts, Bills (Stash), Standing, and Cred and Heat. DELETE is armed.
- There is no money on this page; the wallets are in the Stash.

### 4.4 #GRID (`grid`, [grid.js:1197](app/js/grid.js:1197))
No sub-tabs. Heading "THE #GRID // SMARTDECK · CIPHERS · LINKS".
- A prompt panel if a Codebreaker is still owed four starting Ciphers.
- **Run mode bar:** HOT RUN (d20) or DEEP RUN (dice pool). It decides which panel sits in the right-hand slot.
- **Rig:** what is jacked in (no picker; jumps to the Stash or the Market when none). SYSTEM INTEGRITY with an amount, DAMAGE, REPAIR, FULL; the Bandwidth stepper and REST; traits and hardware mods (read-only).
- **Hot Run:** Hacking (CIPHER ATK, QUICK HACK, SAVE DC, PASSIVE SYS, LINKS, STABILITY; a stability control with NEW TURN), and Target Node (node tier, firewall, Hardened, read-outs and a hit verdict).
- **Deep Run:** Edge, Focus, situational and Snag chips, ROLL DEEP RUN, and the Margin.
- **Links:** + LINK, node tier per link, close a link; LinkDeath risk.
- **Ciphers:** Signature Exploits (USE), Repertoire (RUN, spends Bandwidth), Off The Rack, and Burner Relays (FIRE, EXTRACT).
- **Reference:** ten Codex links and the B&E Buddy suite.
- The Battle Damage visual layer is switched in Settings.

### 4.5 Flow (`flow`, [flow.js:1050](app/js/flow.js:1050))
No sub-tabs. Heading "THE FLOW // RESERVOIR · INVOCATIONS · STRAIN".
- **Reservoir:** FP bar and stepper, REALIGN, the attack, save and check lines, the Strain stages, OVERDRAW (log FP past empty), BREAKFLOW, Field anchor, Ritual Recovery (once per 24 hours).
- **Sustain:** UPKEEP -1 FP and END for held effects.
- **Free-Shaping** (the builder): Resonance, Intent and Force, Delivery, Scaling, Effect, Layer, Duration, Target. A live FP cost and damage readout. **VISUALIZE** (opens a window drawing reach and area), **CHANNEL**, **SAVE PATTERN**.
- **Resonant Patterns:** My Patterns (saved), and collapsible Premade Templates.
- **Flow Reference:** ten Codex links.
- Immersive mode (animated visuals) is a Settings switch, shown only while Flow is open.

### 4.6 Stash (`gear`, [inventory.js:4898](app/js/inventory.js:4898))
A bar of sub-tabs, with the **Glimmer (𝒢)** and **Nexus (◎)** wallets at its right (tap for + CREDIT / - DEBIT). Sub-tabs: **GEAR**, **BILLS** (red when overdue), **CHROME** (if owned), **WORKBENCH**, **GARAGE** (if a vehicle is owned), **GRAY MARKET**.
- **GEAR:** the Stash list in 19 collapsible categories (melee, ranged, signature, ammo, armor, carry gear, kits, devices, consumables, identity, Flow tonics, Smartdecks, Trauma Rigs, ciphers, weapon parts, armor mods, vehicles, vehicle mods, custom). A Load bar (when Encumbrance is on) and a DROPPED list. Each item card: a Stashed / Carried / Racked select, WEAR, CONCEAL, EQUIP (weapons) or the slot verb, lease controls (PAY, PREMIUM, BUYOUT), **FENCE** (sell), DROP.
- **BILLS:** Lifestyle and Safehouse (weekly, with upgrades), Leases (per 7 days), Hypercare (monthly), Licences and Papers, Debts, and a collapsible Ledger for Glimmer and Nexus.
- **CHROME:** Cybernetic Frame (body heat map, Static gauge, Resilience Dice and Flow Reservoir impact, attribute bars), the Chrome list (INSTALL or REPLACE, UNINSTALL, side L / R, conflict flags, DROP), Open Architecture (NextGen lineage).
- **WORKBENCH:** a picker of benches. Arms Table (five slot cards: Targeting, Output, Core, Handling, Utility). Impact Table (Armor Integrity: shop and bench repair; Armor Mods). Tech Bay (Smartdeck Mods, Cyberware Mods). Fabrication (Projects with a work-interval roll, Blueprints, Modding and Mounts).
- **GARAGE:** VEHICLE, CHASE, CHOP SHOP pages (Right now, Traits, Notes, Chase tracker, Repairs, vehicle mods).
- **GRAY MARKET:** a row of storefronts (The Undercut, The Register, Guild Surplus, and Five-Finger Supply when the GM turns it on), a banner, a search box with a match count, FILTER (type, legality, availability), and one open category at a time. A card has BUY, TAKE, LEASE, PREMIUM, or a disabled "FOUND, NOT SOLD", and folds to one line when it cannot be afforded. Prices are in `handoff-storefront-pricing.md`.

### 4.7 Codex (`codex`, [codex.js:1151](app/js/codex.js:1151))
No sub-tabs. A search box (live from 2 characters, first 40 hits), a strip of chapter jump buttons, then twelve chapters of collapsible panels (lazy, closed by default): The Basics, Core Resolution, Skills & Advancement, Combat Rules, Vitality & Recovery, Conditions Library, Environmental Hazards, Social Pressure & Faction Standing, The Flow, The #GRID, Gear & Chrome, Vehicles & Economy. The Game Master chapters exist on the Admin desktop only.
The same Codex also opens as the **peek drawer** from any "?" chip, with BACK, OPEN IN CODEX and CLOSE.

### 4.8 #PRINT (`print`, [builder.js:4153](app/js/builder.js:4153))
Reached from Settings. Header "#PRINT // Personal Record & Identity Network Tag". A record switcher ("On File"), "+ Register New #PRINT", examples (with "SAVE AS MY OWN"), and "Manage characters". A seven-step rail:
01 Identity, 02 Attributes (Point Buy, Standard Array, Manual / Roll, Overclocked Array), 03 Species, 04 Background, 05 Class (with "CLAIM STARTING KIT"), **06 Advance** (the level-up page: + LEVEL, - LEVEL as a correction, Advancement Type XP or MILESTONE, Skills and Proficiencies with Training Points, Universal Upgrade, Awakening Milestone, EDIT FREELY), 07 #PRINT (the dossier: sections A to D, features, certification). Foot buttons: BACK, NEXT, and on the last step **SUBMIT & FILE**. The dossier has EXPORT RECORD (.JSON), PRINT HARDCOPY, REVOKE #PRINT (armed).
With no record: "NO #PRINT ON FILE", with Register, Import, and a grid of premade Freelancers. The manager overlay renames, opens, exports, uploads to the cloud, deletes, joins a campaign, and hires examples.

### 4.9 Settings tray ([settings.js:1395](app/js/settings.js:1395))
Opened from the dock's last row. Each section folds, and the fold state is saved on the device. In order:
1. CLOUD LINK: JACK IN WITH DISCORD, JACK OUT, upload local-only characters.
2. FREELANCER LAYOUT (only on HUD): customise, reset. Folded by default.
3. FLOW (only on Flow): immersive on or off, intensity.
4. #GRID (only on #GRID): battle damage on or off, intensity.
5. CHARACTERS: active record, #PRINT, import, export, manage, register.
6. DICE: digital or physical.
7. WORKSPACE: Freelancer or Admin desktop.
8. CONTENT: the Freelancer's Companion switch and role check. Folded by default.
9. TABLE RULES: the GM's rules, read-only.
10. GUIDED TOUR: on or off, start. Folded by default.
11. CHANGE APPEARANCE (folded by default): the OS skin (Classic, #GRIDroid, '98); **Wallpaper** (none, customs, "+ From file", DIM, TEXT OUTLINE, TEXT GLOW; #GRIDroid and '98 only); **Color Theme** swatches and a custom theme editor.

## 5. The Admin desktop under #GRIDroid

Same frame, header and dock. The record strip becomes the campaign picker. The dock holds ten rows plus Settings, so the unfolded list scrolls. Rows are grouped in code (CONTROL, LIVE, PREP, AFTER, REF) but, by the author's ruling of 14 Nov 2026, **the dock draws no group labels or dividers**; the order alone groups them. A parent page draws a heading, an undo strip and a chip row of sub-pages. Every Admin page can open a printable **GM'S CARD**.

| Page | Subtitle | Sub-pages | What the GM does |
|---|---|---|---|
| **Sysop** | crew, rules, data | CREW, HOUSE RULES, DATA, CAMPAIGN | Invite link (copy, reset). Roster with role chips, make co-Admin, remove and block, view a sheet, send. Advancement Type (XP or Milestone). House rules toggles, applied to the table with a letter to each player. Sync, export, import and replace GM data. Rename, transfer leadership, delete the campaign. |
| **Table** | initiative and the crew | none | Initiative: start round, previous and next turn, end, set round, reroll. Pull in crew and threats. Per row: set active, view sheet, damage, heal, conditions, Surges. Running plan clock. XP Award. The Room tray for hazards. |
| **Scenes** | sit-downs, chases, incursions | SIT-DOWN, CHASE, INCURSION | Prep and run each scene type with its tracks (Resolve and Pressure, Lead and Round, briefing and anchor), save, reset, undo. Handoffs from People and Encounters. |
| **#POST** | mail to the crew | CHATS, MAIL, SENT | Chats with each character, written as the GM or an NPC. Mail with a subject, a From voice, and an attached package from the catalog. Sent, with RECALL while waiting. |
| **Jobs** | roll a job | none | Generator (roll, pick, lock five columns), Job Card with status, Hand It Out (copy or send to #POST), Job Log. |
| **Encounters** | budget and build a fight | none | Encounter Plan with Crew, Budget bands, Lines, Composition, Objective, Site and Room; saved Plans; Run on the Table. |
| **Threats** | bestiary, builder, hazards | BESTIARY, BUILDER, SAVED, HAZARDS | Search the bestiary and add to initiative or a plan. Build a statblock from Grade, Designation and Role. Saved threats. Hazard library, composer, reference and tools (falling, object damage). |
| **People** | contacts and names | none | Contact card with Resolve by role, Names tables, saved Contacts, NPC Quick-Build. |
| **Downtime** | payday and heat | PAYDAY, HEAT | Payroll: contract pay, bounties, salvage, the split, experience, milestones, credit the crew. Heat: crew Heat by source, the d10 check, held events, bounties, cooling off, the log. |
| **Codex** | rules on hand | none | The Freelancer Codex plus the Game Master chapters. |

Before the Admin rail there is the **Campaigns landing** ("ADMIN DESKTOP // PICK YOUR TABLE"): your campaigns as cards (OPEN), a create box (name and CREATE), "THIS DEVICE'S OWN DESKTOP", and a way back to the Freelancer desktop. It appears only when switching to Admin, not on reload.

## 6. Observations for the redesign

These are facts about the current layout, not recommendations.
1. **The dock is the only navigation.** The open app is always visible, but the others are one tap away behind an unfold, and Settings and #PRINT are two taps deep. Swipe is a second route (touch only).
2. **Sub-tabs are per page and uneven:** HUD has them inside one panel (Actions), Stash has six at page level, Social and #POST have two each, #GRID, Flow and Codex have none.
3. **HUD, Stash and #GRID are the longest pages.** The HUD is eleven stacked panels with no in-page jump. The Stash's Gear list has 19 collapsible categories.
4. **Panel tags are hidden**, so the flavour line that explains a panel is lost on this skin; the counts they carried are restated in the body.
5. **Tray and popover sheets share the bottom edge with the dock** and sit under it.
6. **Header scrolls away; the dock does not.** Vitality and Wounds are not visible while you are on another page (Classic has a status rail for this; this skin has none).
7. **#POST and Social are separate apps** here and in Classic, each with its own sub-tabs.
8. **The Admin dock has ten rows,** taller than a landscape phone when unfolded.

## 7. What I could not confirm

- Nothing was rendered; panel order inside the HUD grid is the default layout, and a player's saved layout can differ.
- Exact text of the hazard and bonus selects on HUD Status Changes (data-driven), the roll tray's lucky-press toggle, and the full Color Theme list.
- Which Garage page shows Vehicle Mods.
- The five house rule titles (read from launch data, not from the code I read).
- The header shows `v1.0` in the markup; the live build stamp (for example 20261123.2) may replace it at runtime.
