/* ===========================================================================
   ELYSIUM NIGHTS · Inventory tab
   Sub-tabs: Gear (owned) · Bills · Chrome · Workbench · Garage · Gray Market.
   Currency is Glimmer (𝒢). List prices come from the Gear & Equipment catalog.
   The Undercut sells at list; The Register marks up for legality and scarcity;
   Guild Surplus sells at 35% of list; the fence pays 35% of list when you sell.
   =========================================================================== */
window.EN = window.EN || {};

EN.inventoryView = (function () {
  var el = EN.ui.el, clear = EN.ui.clear, toast = EN.ui.toast;
  var store = EN.store;
  // module-level, because entry identity is now read at the top level of this file
  // (the bench addresses weapon ENTRIES, not weapon names) and the older `eng` aliases
  // are local to individual render functions.
  var ENG = function () { return EN.engine; };
  var _sub = "stash";      // 'stash' | 'bills' | 'chrome' | 'workbench' | 'garage' | 'market'
  var _bench = "ballistics"; // Workbench sub-tab: 'ballistics' | 'armor' | 'tech' | 'garage'
  var _benchWeapon = null;   // Arms Table: the weapon ENTRY KEY currently being customized
  var _benchArmor = null;    // Impact Table: the armor currently being customized
  // Armor Integrity: how many points of DR the player is buying back on each piece,
  // {armorEntryKey: points}. The rule prices repair PER POINT, so a player with three
  // points gone and a thin wallet has to be able to buy one. Absent means "all of it",
  // which is the common case and keeps the default one click.
  //
  // Null-prototype, like every other map in this app keyed on a raw entry key. This is
  // transient view state rather than anything persisted, which is why the earlier sweep
  // over the three character maps did not reach it, but the hazard is the same and it
  // bites here: an entry whose id is "__proto__" makes `_armorPts[key] = 2` invoke the
  // Object.prototype setter, which silently discards a non-object value, so the read
  // back is Object.prototype, fails the typeof test, and re-defaults to the whole loss.
  // The picker then reads "3 / 3" forever and the row can only be bought whole.
  // `_open` below is safe as it stands because every one of its keys is prefixed.
  var _armorPts = Object.create(null);
  var _open = {};          // collapse state for item cards (keys are all prefixed, never a bare entry key)
  // Storefront (picked in the Gray Market; same stock, different pricing):
  //   'undercut'   · The Undercut: book list prices, no markups
  //   'register'   · The Register: predatory corporate markups (legality × scarcity)
  //   'surplus'    · Guild Surplus: Deep Discount, ~35% of list
  //   'fivefinger' · Five-Finger Supply: free; fencing disabled (Drop/Donate only)
  var _mode = "undercut";
  // market filtering + per-panel collapse (panels collapsed by default; a filter/search auto-expands matches)
  var _mktQuery = "";
  var _mktType = "all";    // 'all' or a major-type key (melee/ranged/signature/ammo/kits/devices/consumables/identity/flow)
  var _mktLegal = "all";   // 'all' | Legal | Licensed | Restricted | Contraband
  var _mktAvail = "all";   // 'all' | Common | Uncommon | Rare
  var _mktFiltersOpen = false;   // filter rows nested behind the funnel button
  var _panelOpen = {};     // { catKey: bool }

  /* ---- pricing (Economy & Rewards: prices assume a major district;
          scarcity, faction control & legality shift them, sometimes a lot) */
  var LEGAL_COLOR = { "Legal": "var(--text3)", "Licensed": "var(--gold)", "Restricted": "var(--ember)", "Contraband": "var(--danger)", "As weapon": "var(--text3)" };
  // Common/Uncommon/Rare is the standard scale; Mystech gear runs its own (Iconic → Legendary → Mythical → Artifact).
  var AVAIL_COLOR = { "Common": "var(--text3)", "Uncommon": "var(--accent)", "Rare": "var(--flow)",
    "Iconic": "var(--accent)", "Legendary": "var(--flow)", "Mythical": "#c084fc", "Artifact": "var(--gold)" };
  var LEGAL_MULT = { "Legal": 1, "Licensed": 1.15, "Restricted": 1.4, "Contraband": 1.75 };
  var AVAIL_MULT = { "Common": 1, "Uncommon": 1.2, "Rare": 1.5, "Iconic": 1.5, "Legendary": 1.8, "Mythical": 2.2, "Artifact": 3 };
  var FENCE_RATE = 0.35;   // flat share of list: what the fence pays, and what Guild Surplus charges
  /* WHOLE GLIMMER FROM A RATE (23 Nov 2026). A rate times a list price is a float, and a float can land a hair off the figure the
     arithmetic gives: 180 × 0.35 is 62.99999999999999, which a bare floor made 𝒢62 where 35% of 𝒢180 is 𝒢63 (a Greatsword at
     Guild Surplus and at the fence, and some forty other list prices). So the product is settled to the thousandth, which is
     as fine as any rate here goes (a hundredth times a tenth, at The Register), before it is rounded down or up. */
  function settled(n) { return Math.round(n * 1000) / 1000; }
  function fenceCut(price) { return Math.max(1, Math.floor(settled(price * FENCE_RATE))); }

  /* ---- launch holds (data/launch.js, 16 October) --------------------------
     AVAILABILITY IS HELD. While EN.launch.holds.availability is on, no card, filter, bench
     chip or price tooltip shows it. The data stays, and so does the rule logic that reads it:
     The Register's scarcity markup (streetPrice, AVAIL_MULT) and the crafting Project tier
     (EN.crafting.tierForItem) still read it. Flip the hold and every surface returns.
     TOOLKIT GEAR is every catalog row the Player's Handbook gear list doesn't print (the
     allow-list in data/launch.js: that list plus the class gear and the chassis). The Signature
     Weapons chapter, the Mystech cyberware and tiers, Blackware and the other Toolkit tools
     are in it. It is listed nowhere new: not in the market, the Blueprints, the install
     pickers or the Garage's fit list. A copy the character already owns keeps rendering,
     installing and deriving, with a TOOLKIT chip. Nothing here filters catalog() or
     findItem(), which saved gear resolves through. */
  function showAvail() { var L = EN.launch; return !(L && L.showAvailability) || L.showAvailability(); }
  function toolkitListing(it) {
    var L = EN.launch;
    if (!L || !it) return false;
    // a market cyber listing is one tier of one implant: judged against the Handbook's exact
    // "<Tier> <Implant>" row (isToolkitItem reads cyberKey and tier)
    return L.isToolkitItem(it);
  }
  // the TOOLKIT chip for an owned piece (null when it is ordinary gear or the hold is off)
  function toolkitChip(kind, key) { return EN.ui.heldChip ? EN.ui.heldChip(kind, key) : null; }
  function toolkitSuffix(kind, key) { return EN.ui.heldSuffix ? EN.ui.heldSuffix(kind, key) : ""; }
  function toolkitKey(kind, key) { var L = EN.launch; return !!(L && L.isToolkit && L.isToolkit(kind, key)); }

  var STOREFRONTS = [
    { key: "undercut", name: "The Undercut", desc: "Book list prices. Gray market, no markups, no paperwork, no receipts." },
    { key: "register", name: "The Register", desc: "Corporate retail. Compliance surcharges and scarcity-indexed markups." },
    { key: "surplus", name: "Guild Surplus", desc: "Deep Discount, Guild overstock & salvage at ~35% of list." },
    { key: "fivefinger", name: "Five-Finger Supply", desc: "Free. Looted, recovered, donated. Fencing disabled, Drop or Donate only." }
  ];
  function storefront() { return STOREFRONTS.find(function (s) { return s.key === _mode; }) || STOREFRONTS[0]; }
  function currentFront() { return _mode; }
  // the two device settings this view reads (data/launch.js): GM controls, and the Encumbrance rule
  function gmOn(key) { return !!(EN.launch && EN.launch.gmControl && EN.launch.gmControl(key)); }
  function encOn() { return !(EN.launch && EN.launch.rule) || EN.launch.rule("encumbrance"); }
  /* The storefronts this sheet may use: in a campaign, the market uplinks its GM left open (The Undercut by default), and the
     Five-Finger Supply when that GM control is on; outside a campaign, every uplink (data/launch.js uplinkOpen). */
  function storefronts() {
    var L = EN.launch;
    if (!L || !L.uplinkOpen) return STOREFRONTS.filter(function (s) { return s.key !== "fivefinger" || gmOn("fiveFinger"); });
    return STOREFRONTS.filter(function (s) { return L.uplinkOpen(s.key); });
  }

  function fmtG(n) { return "𝒢" + (n || 0).toLocaleString(); }
  function fmtNx(n) { return "◎" + (Math.round((n || 0) * 100) / 100); }
  // the ◎ number inside an item's nexus tag ("◎0.3 buyout" -> 0.3); null when absent
  function nexusPrice(it) { var m = String((it && it.nexus) || "").match(/[\d.]+/); return m ? parseFloat(m[0]) : null; }
  // A Buyout is a one-time lump sum that ends a lease. Most entries price it in
  // Glimmer (a numeric `buyout`); a few price it in Nexus (inside the `nexus`
  // tag). Whichever the entry lists is the purse it debits.
  function buyoutCost(it) {
    if (!it || !it.upkeep) return null;
    if (typeof it.buyout === "number") return { amt: it.buyout, nexus: false };
    var px = nexusPrice(it);
    return px == null ? null : { amt: px, nexus: true };
  }
  function fmtBuyout(b) { return b.nexus ? fmtNx(b.amt) : fmtG(b.amt); }
  // `front` names a storefront (#GRIDeck's Gear passes one, P4); without it, the one this tab is on
  function streetPrice(it, front) {
    var m = front || _mode;
    if (m === "register") return Math.ceil(settled(it.price * (LEGAL_MULT[it.legality] || 1) * (AVAIL_MULT[it.availability] || 1)));
    // a list price of nothing stays nothing: a vehicle lease has no buy-in, and the 𝒢1 floor is for a price that rounds away
    if (m === "surplus") return it.price > 0 ? fenceCut(it.price) : 0;
    if (m === "fivefinger") return 0;
    return it.price;   // The Undercut, straight book list price
  }
  function fencePrice(it) { return fenceCut(it.price); }
  /* THE REGISTER'S RECEIPT (23 Nov 2026, gridos-98-sites-handoff). Display only: the price is streetPrice's, list x the
     Legality rate x the Availability rate, rounded up, and these lines break that figure down, working from the real total
     so they always add up to it. Scarcity is list x (Availability rate - 1), rounded down; what is left of the total over
     list and scarcity is the legality share, 40% of it compliance handling and 20% #PRINT verification (each rounded
     down), the rest licensing escrow. The Availability rate is charged even while its word is held, so its line shows. */
  /* What another face of the market adds under a listing's head ('98's storefront sites, js/w98_sites.js): each hook is
     fn(item, { front, price, open }) and returns a node or null. Display only; the price and the buy are this file's. */
  var CARD_HOOKS = [];
  function cardExtras(it, sp, open) {
    return CARD_HOOKS.map(function (fn) { try { return fn(it, { front: _mode, price: sp, open: !!open }); } catch (e) { return null; } });
  }
  function registerReceipt(it) {
    if (!it || !(it.price > 0) || it.vendor === false) return null;
    var list = it.price, total = streetPrice(it, "register");
    var scarcity = Math.min(total - list, Math.max(0, Math.floor(settled(list * ((AVAIL_MULT[it.availability] || 1) - 1)))));
    var share = Math.max(0, total - list - scarcity);
    var compliance = Math.floor(settled(share * 0.4)), print = Math.floor(settled(share * 0.2));
    return { list: list, compliance: compliance, print: print, escrow: share - compliance - print, scarcity: scarcity, total: total,
             surcharge: LEGAL_MULT[it.legality] > 1 ? it.legality : null };
  }
  /* A LEASE'S BUY-IN, AS IT IS QUOTED (23 Nov 2026). The buy-in is a price like any other, so the storefront moves it, and
     every line that quotes it says what this storefront will take, with the list figure beside it where the two differ. */
  function buyInText(it, sp) {
    var list = it.price || 0;
    return fmtG(sp) + " buy-in" + (sp !== list ? " (list " + fmtG(list) + ")" : "");
  }
  function priceTitle(it) {
    var sp = streetPrice(it);
    if (it.upkeep) return "Leased, " + buyInText(it, sp) + ", " + fmtG(it.upkeep) + "/wk Upkeep"
      + (buyoutCost(it) ? ", " + fmtBuyout(buyoutCost(it)) + " Buyout" : "")
      + ". Lapse, get flagged, or cross the issuer and it drops to its zero state.";
    if (_mode === "register") {
      if (sp === it.price) return "List price " + fmtG(it.price) + (it.unit ? " " + it.unit : "") + ". Standard compliance handling included. All sales final.";
      // the scarcity multiplier still applies (rule logic); only the Availability word is held
      return "List " + fmtG(it.price) + " · compliance surcharge ×" + (LEGAL_MULT[it.legality] || 1) + " (" + it.legality + ") · scarcity index ×" +
             (AVAIL_MULT[it.availability] || 1) + (showAvail() ? " (" + it.availability + ")" : "") + " = " + fmtG(sp) + ". Fees are non-negotiable. All sales final.";
    }
    if (_mode === "surplus") return "List " + fmtG(it.price) + ", Guild members' rate " + fmtG(sp) + ". Overstock, salvage, serial numbers conveniently worn off.";
    if (_mode === "fivefinger") return "It fell off a transport. Looted, recovered, donated, or pulled from a body. Free, and the fence won't touch it.";
    if (it.legality === "As weapon") return "List price " + fmtG(it.price) + (it.unit ? " " + it.unit : "") + ", standard ammo carries the legality of the weapon it feeds.";
    return "List price " + fmtG(it.price) + (it.unit ? " " + it.unit : "") + ". The Undercut skips the corporate fees.";
  }
  var WEAPON_GROUPS = { Simple: 1, Martial: 1, Sidearm: 1, Longarm: 1, Heavy: 1, Launcher: 1, Thrown: 1, Bowfire: 1 };
  function isWeapon(it) { return !!(it && WEAPON_GROUPS[it.group]); }
  // entryKey: the stable identity a specific equipment entry equips/carries
  // under (its own id for an individually-tracked instance, else its shared
  // catalog name for a pooled consumable/ammo stack).
  function entryKey(e) { return EN.engine.entryKey ? EN.engine.entryKey(e) : (e && e.name); }
  function findEntry(ch, key) { return EN.engine.findEntry ? EN.engine.findEntry(ch, key) : (ch.equipment || []).find(function (x) { return x.name === key; }); }
  function isStackable(it) { return EN.engine.isStackableItem ? EN.engine.isStackableItem(it) : true; }
  function newEquipId() { return "eq_" + Math.random().toString(36).slice(2, 9); }
  // push a purchased/crafted item into the stash: pooled items merge into the
  // shared qty stack, everything else becomes its own individually equippable
  // instance so two daggers never have to share one equipped/carried state.
  function addToStash(c, name, extra) {
    c.equipment = c.equipment || [];
    // a piece spent to 0 (its gray row on the Loadout) comes back where it was carried
    var spentWas = Array.isArray(c.spentGear) ? c.spentGear.filter(function (x) { return x && x.name === name; })[0] : null;
    if (spentWas) {
      c.spentGear = c.spentGear.filter(function (x) { return x !== spentWas; });
      var sk = isStackable(findItem(name)) ? name : null;
      if (sk && !c.equipment.some(function (x) { return x.name === name && !x.id && x.qty > 0; })) { c.carry = c.carry || {}; c.carry[sk] = spentWas.carry || "carried"; }
    }
    if (isStackable(findItem(name))) {
      var e = c.equipment.find(function (x) { return x.name === name && !x.id; });
      if (e) { e.qty = (e.qty || 1) + 1; return e; }
      e = { name: name, qty: 1 };
    } else {
      var e = { id: newEquipId(), name: name, qty: 1 };
    }
    if (extra) Object.keys(extra).forEach(function (k) { e[k] = extra[k]; });
    c.equipment.push(e);
    return e;
  }
  function isEquipped(ch, key) { return (ch.equippedWeapons || []).indexOf(key) !== -1; }
  function toggleEquip(entry) {
    var ch = store.active();
    var key = entryKey(entry);
    var on = !isEquipped(ch, key);
    store.update(function (c) {
      c.equippedWeapons = c.equippedWeapons || [];
      var i = c.equippedWeapons.indexOf(key);
      if (i === -1) { c.equippedWeapons.push(key); EN.engine.unlogDropped(c, key); }   // equipping a dropped item picks it back up
      else {
        c.equippedWeapons.splice(i, 1);
        // r57: unequipped with no carry status, it falls back to the stash, so it is no longer concealed
        if (c.concealed && !(c.carry && c.carry[key])) delete c.concealed[key];
      }
    });
    // An unarmed augment gets no row of its own on the Attacks list, so promising one
    // sets the player looking for something that will never appear. It DOES arrive,
    // folded into the unarmed strike, which is what to point at.
    var aug = EN.engine.isUnarmedAugmentName && EN.engine.isUnarmedAugmentName(entry.name);
    // the Freelancer tab opens on its Weapons list next time (the unarmed strike lives there too)
    if (on && EN.combatView && EN.combatView.setPanelTab) EN.combatView.setPanelTab("weapons");
    toast(!on ? entry.name + " unequipped."
      : aug ? entry.name + " equipped; it augments your unarmed strike on the HUD tab's Weapons list. ATTACKS › takes you there."
            : entry.name + " equipped; it's on the HUD tab's Weapons list. ATTACKS › takes you there.");
  }
  // ATTACKS ›: straight to the Weapons list on the Freelancer tab, scrolled into view
  function attacksBtn() {
    if (!EN.combatView || !EN.combatView.showAttacks) return null;
    return el("button.btn.sm.to-attacks", { type: "button", title: "Go to the Weapons list on the HUD tab",
      style: { color: "var(--accent)", borderColor: "var(--accent)" },
      onclick: function () { EN.combatView.showAttacks(); } }, "ATTACKS ›");
  }
  /* A: EQUIP AT THE COUNTER (31 Oct 2026). Once you own the thing, its market card offers the
     same equip the Stash card does, on the newest copy, so buying a weapon and readying it is
     one more tap instead of a trip to the Stash to find it. Weapons equip to the Attacks list;
     single-slot gear (armor, shield, Focus, Smartdeck, Trauma Rig) takes its own verb. */
  function counterEquip(ch, it) {
    var mine = (ch.equipment || []).filter(function (e) { return e.name === it.name; });
    if (!mine.length || it.cyber) return [];
    var last = mine[mine.length - 1];
    if (isWeapon(it)) {
      if (mine.some(function (e) { return isEquipped(ch, entryKey(e)); }))
        return [el("span.chip.mkt-equipped", { title: "Equipped: it's on the HUD tab's Weapons list", style: { color: "var(--accent)", borderColor: "var(--accent)" } }, "✓ EQUIPPED"), attacksBtn()];
      return [el("button.btn.sm.mkt-equip", { type: "button", title: "Equip your " + it.name + ": it goes on the HUD tab's Weapons list",
        style: { color: "var(--accent)", borderColor: "var(--accent)" }, onclick: function () { toggleEquip(last); } }, "⚔ EQUIP")];
    }
    var slot = EN.engine.equipSlotFor ? EN.engine.equipSlotFor(ch, it, last) : null;
    if (!slot) return [];
    if (mine.some(function (e) { return slot.get(ch) === entryKey(e); }))
      return [el("span.chip.mkt-equipped", { title: "Live on the HUD tab", style: { color: "var(--accent)", borderColor: "var(--accent)" } }, slot.verbs.off)];
    return [el("button.btn.sm.mkt-equip", { type: "button", title: "Make your " + it.name + " the live one (one at a time)",
      style: { color: "var(--accent)", borderColor: "var(--accent)" }, onclick: function () { toggleSlotEquip(slot, it, last); } }, slot.verbs.on)];
  }
  /* SINGLE-SLOT GEAR EQUIPS FROM ITS OWN ROW: one worn armor, one wielded shield, one
     attuned Focus, one jacked-in Smartdeck, one worn Trauma Rig. Which slots exist and how
     each is stored lives in EN.engine's EQUIP_SLOTS, not here, so a Smartdeck activates the
     same way a breastplate does instead of through a dropdown on another tab.

     Equipping the same slot twice replaces the occupant silently. That is pre-existing
     behaviour for armor and is kept deliberately: the toast names what went on, and for a
     deck or Rig nothing is lost by swapping, since mods and Integrity are stored per entry. */
  function toggleSlotEquip(slot, it, entry) {
    if (!slot || !entry) return;
    var key = entryKey(entry);
    var was = slot.get(store.active()) === key;
    store.update(function (c) { EN.engine.setEquipSlot(c, slot.id, was ? null : key); });
    toast(was ? it.name + " stowed."
              : it.name + " " + slot.verbs.act + "; it now reads live on the HUD tab.");
  }
  /* ---- Loadout status from the Stash (carried / worn / racked) -----------
     Mirrors the Freelancer tab's Loadout controls so the whole loadout can be
     built here. "racked|<gearKey>" stows the item in worn Carry Gear: its
     Load drops by 1 (minimum 0), one piece of Carry Gear per item. */
  function invSetCarry(key, status) {
    store.update(function (c) {
      c.carry = c.carry || {};
      c.racked = c.racked || {};
      /* The "Dropped" carry choice is retired (the author's ruling of 24 October 2026, section 9,
         item 10): dropping goes through DROP, which notes the unit in the dropped log beside LOAD
         (ch.loadDropped), and PICK UP on that log brings it back. A stray "dropped" is Stashed. */
      if (status === "dropped") status = "stashed";
      if (c.inHand) delete c.inHand[key];   // any carry change puts a taken-out item back in its gear
      if (status && status.indexOf("racked|") === 0) {
        var gearKey = status.slice(7);
        if (gearKey) { c.carry[key] = "racked"; c.racked[key] = gearKey; }
        else { delete c.racked[key]; c.carry[key] = "carried"; }   // empty rack target self-heals to carried
      } else {
        delete c.racked[key];
        if (!status || status === "stashed") delete c.carry[key]; else c.carry[key] = status;
      }
      // r57: back in the stash and not equipped, it is no longer hidden on you
      if ((!status || status === "stashed") && c.concealed && (c.equippedWeapons || []).indexOf(key) === -1 && !EN.engine.isSlotEquipped(c, key)) delete c.concealed[key];
      // back on your person: a dropped item picked back up is no longer dropped (Packed It counts it once)
      if (status && status !== "stashed") EN.engine.unlogDropped(c, key);
    });
  }
  // r57: CONCEAL / CONCEALED, a flag on top of Carried, Racked, Worn or Equipped (engine.canConceal)
  function invToggleConceal(key) {
    store.update(function (c) {
      c.concealed = c.concealed || {};
      if (c.concealed[key]) delete c.concealed[key]; else c.concealed[key] = true;
    });
  }
  function concealBtn(ch, entry) {
    if (!EN.engine.canConceal || !EN.engine.canConceal(ch, entry)) return null;
    var on = EN.engine.isConcealed(ch, entry), info = EN.engine.concealInfo(ch, entry);
    return el("button.btn.sm.conceal-btn" + (on ? ".primary" : ""), {
      title: on ? "Concealed. " + info.note + " Click to stop hiding it." : "Hide it on your person. It keeps its Load and its place. " + info.note,
      style: { fontSize: "10px" }, onclick: function () { invToggleConceal(entryKey(entry)); } }, on ? "✓ CONCEALED" : "CONCEAL");
  }
  // Things you never carry, wear or rack have no Load and no carry status (the author, 31 Oct 2026)
  function notCarried(it) { return !!(it && (it.vehicle || it.vehicleMod)); }
  function carryCtrl(ch, it, entry) {
    var key = entryKey(entry);
    var equipped = (ch.equippedWeapons || []).indexOf(key) !== -1 || EN.engine.isSlotEquipped(ch, key);
    var cs = (ch.carry && ch.carry[key]) || "stashed";
    var racks = EN.engine.rackState(ch);
    var rackedGear = racks.byItem[key] || null;
    var isGear = EN.engine.isCarryGear(it);
    var targets = !isGear ? EN.engine.rackTargets(ch, entry) : [];
    // slot-bearing gear that isn't armor/shield/focus (those equip through
    // their own dedicated field) gets a Wear toggle; only "worn" competes
    // for its Body Slot, so a spare merely Carried never does.
    var mySlots = it && EN.engine.itemSlots ? EN.engine.itemSlots(it) : [];
    // r55: a slotless item tagged wearable (the Whisperlink, the Hazmat Suit) is worn too, with no Body Slot
    var wearable = EN.engine.isWearable ? EN.engine.isWearable(it) : (mySlots.length > 0 && it && it.kind !== "armor" && it.kind !== "shield" && it.kind !== "focus");
    var wearBtn = wearable ? el("button.btn.sm", { title: mySlots.length
        ? (cs === "worn" ? "Take it off; it stays Carried and keeps costing Load, but frees its Body Slot" : "Wear it; it competes for its Body Slot")
        : (cs === "worn" ? "Take it off; it stays Carried, and its benefits stop until you wear it again" : "Wear it; it takes no Body Slot, and its benefits apply only while worn"),
      style: { fontSize: "10px" }, onclick: function () { invSetCarry(key, cs === "worn" ? "carried" : "worn"); } }, cs === "worn" ? "✓ WORN" : "WEAR") : null;
    if (equipped) {
      // equip state already reads on the card; racking keeps carry status and
      // the rack target in lockstep, and a stale assignment renders as
      // "adrift" so it can always be cleared
      var staleKey = !rackedGear ? (ch.racked || {})[key] : null;
      // r57: an equipped item can be concealed too (a holster-less pistol used to get no control at all)
      var cbEq = concealBtn(ch, entry);
      if (!targets.length && !rackedGear && !staleKey) return cbEq ? el("div.row", { style: { gap: "6px", alignItems: "center" } }, [cbEq]) : null;
      var rackSel = el("select", { title: "Rack this in worn Carry Gear: Load reduced by 1, and a Holster, Scabbard, Back Scabbard or Weapon Sling draws it free on your first attack each encounter",
        style: { fontSize: "11px", width: "auto" },
        onchange: function () { var v = this.value; store.update(function (c) {
          c.racked = c.racked || {}; c.carry = c.carry || {};
          if (c.inHand) delete c.inHand[key];
          if (v) { c.racked[key] = v; c.carry[key] = "racked"; }
          else { delete c.racked[key]; if (c.carry[key] === "racked") c.carry[key] = "carried"; }
        }); } },
        [el("option", { value: "", selected: !rackedGear && !staleKey, text: "not racked" })].concat(targets.map(function (g) {
          var gk = entryKey(g);
          return el("option", { value: gk, selected: !!(rackedGear && entryKey(rackedGear) === gk) || staleKey === gk, text: "⧉ " + g.name });
        })).concat(staleKey && !targets.some(function (g) { return entryKey(g) === staleKey; })
          ? [el("option", { value: staleKey, selected: true, text: "⧉ racked (adrift)" })] : []));
      return el("div.row", { style: { gap: "6px", alignItems: "center" } }, [rackSel, cbEq]);
    }
    if (cs === "worn") {
      // worn is exclusive with Carried/Racked (one carry status per item), so
      // taking it off (falling back to Carried) is the only control needed here
      return el("div.row", { style: { gap: "6px", alignItems: "center" } }, [wearBtn, concealBtn(ch, entry)]);
    }
    var opts = [["stashed", "Stashed"], ["carried", "Carried"]].map(function (o) {
      return el("option", { value: o[0], selected: cs === o[0], text: o[1] });
    }).concat(targets.map(function (g) {
      var gk = entryKey(g);
      return el("option", { value: "racked|" + gk, selected: cs === "racked" && (ch.racked || {})[key] === gk, text: "⧉ Racked: " + g.name });
    }));
    if (cs === "racked" && !rackedGear) opts.push(el("option", { value: "racked|" + ((ch.racked || {})[key] || ""), selected: true, text: "⧉ Racked (adrift)" }));
    var dropdown = el("select", { dataset: { tour: "inventory-rack" }, title: "Loadout status; Racked stows it in worn Carry Gear for 1 less Load", style: { fontSize: "11px", width: "auto" },
      onchange: function () { invSetCarry(key, this.value); } }, opts);
    return el("div.row", { style: { gap: "6px", alignItems: "center" } }, [wearBtn, dropdown, concealBtn(ch, entry)]);
  }

  // called after an entry's qty drops to <=0 (sell/drop); key is the specific
  // entry's identity (id for a tracked instance, name for a pooled stack) and
  // name is its catalog name (magazine tracking is name-keyed and shared
  // across copies, so it only drops once the LAST copy leaves the stash)
  function unequipIfGone(c, key, name) {
    var still = (c.equipment || []).some(function (x) { return (x.id || x.name) === key && x.qty > 0; });
    /* A class's own kit leaving the stash closes its free grant (A1, 28 October 2026): a Codebreaker
       who bought a deck before the free one existed, then sells it, has had their deck and gets no
       free Standard on the next load. The grant itself sets the same flag, so this only matters there. */
    if (!still) {
      var it = EN.engine.catalogItem ? EN.engine.catalogItem(name) : null;
      if (it && it.deckType === "smartdeck" && c["class"] === "codebreaker") c.startingDeckGranted = true;
      if (it && it.rigTier && c["class"] === "stitcher") c.startingRigGranted = true;
    }
    if (!still) {
      if (c.equippedWeapons) c.equippedWeapons = c.equippedWeapons.filter(function (n) { return n !== key; });
      EN.engine.releaseEntry(c, key);                          // a sold/dropped piece can't stay equipped in any slot
      if (c.carry) delete c.carry[key];                        // drop its Loadout carry status too (no orphaned key)
      if (c.concealed) delete c.concealed[key];                // r57: and its concealed flag, so a PICK UP or a rebuy starts plain
      if (c.racked) {
        delete c.racked[key];                                  // it can't stay racked anywhere
        Object.keys(c.racked).forEach(function (k) {           // and nothing can stay racked IN it
          if (c.racked[k] === key) {
            delete c.racked[k];
            if (c.carry && c.carry[k] === "racked") c.carry[k] = "carried";   // contents fall back to carried
          }
        });
      }
      if (name && c.weaponAmmo && !(c.equipment || []).some(function (x) { return x.name === name && x.qty > 0; })) delete c.weaponAmmo[name];
    }
  }

  function catalog() {
    var g = EN.gearCatalog || {};
    return [].concat(
      (g.melee && g.melee.items) || [],
      (g.ranged && g.ranged.items) || [],
      (g.signature && g.signature.items) || [],
      (g.signature && g.signature.munitions) || [],
      (g.ammo && g.ammo.items) || [],
      (g.armor && g.armor.items) || [],
      (g.tools && g.tools.items) || [],
      partItems(),
      armorModItems(),
      vehicleItems(),
      vehicleModItems()
    );
  }
  function findItem(name) { return catalog().find(function (i) { return i.name === name; }); }
  // One canonical weapon glossary (app/data/gear_traits.js); armor keeps its own, because
  // Heavy, Light, Concealable, Wear X and Worn mean different things on armor, so a defensive
  // item resolves its chips against that set first. Both are read through
  // EN.gearCatalog.traitLookup, the one printed-trait matcher (see traitChip).
  function isDefensive(it) { return !!(it && (it.kind === "armor" || it.kind === "shield" || it.kind === "focus")); }

  /* A trait chip keeps its definition as a hover title, and its name is a Codex link as well,
     because a title never shows on touch: tapping the name peeks the trait's glossary entry.
     The printed trait ("Armor Piercing 2", "Thrown (4/12)") is matched to its glossary key by
     the one matcher in data/gear_traits.js, and armor answers first on a defensive item. With
     no Codex, or no entry for it, the name prints as plain text, exactly as it did. */
  function traitChip(t, armorFirst) {
    var look = (EN.gearCatalog && EN.gearCatalog.traitLookup) ? EN.gearCatalog.traitLookup(t, armorFirst) : null;
    var anchor = (look && EN.gearCodex && EN.gearCodex.traitAnchor) ? EN.gearCodex.traitAnchor(t, armorFirst) : null;
    var tip = look ? look.def : "";
    /* "Bleeding and Mutating are conditions, not traits" (PHB 15011, audit weapons W8). A printed
       name with no trait entry that IS a condition (the Genesis Rounds' "Mutating") takes the
       condition's one-line summary and peeks the condition, the anchor combat.js cxCond uses. */
    if (!look) {
      var base = String(t).replace(/\s*\(.*\)$/, "").trim();
      var cond = (EN.conditions || []).filter(function (c) { return c.name === base; })[0];
      if (cond) { tip = cond.summary || cond.name; anchor = "ref-conds/" + slugOf(cond.name); }
    }
    return el("span.chip", { title: tip, style: { fontSize: "9.5px", color: "var(--text2)", borderColor: "var(--border2)" } },
      [anchor ? tipLink(anchor, t, tip) : document.createTextNode(t)]);
  }
  /* A Codex link inside a chip whose definition is its hover title. The link's own title
     ("Rules: ...") would cover the chip's, so the link carries the definition instead: hover
     still reads the rule, and a tap peeks it. Plain text when the anchor does not resolve. */
  function tipLink(anchor, label, tip) {
    var a = EN.ui.ruleLink(anchor, label);
    if (a && a.nodeType === 1 && tip) a.setAttribute("title", tip);
    return a;
  }
  // a Codex entry slug (the Codex's own rule, or the same rule written out when it is missing)
  function slugOf(s) {
    if (EN.codexView && EN.codexView.slug) return EN.codexView.slug(s);
    return String(s).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }
  /* C1 (29 October 2026 handoff): every Stash card states its Load (0 dropped in r51) and offers the GM's
     adjustment. The book's Assigning Load table is a default: "the GM may lower an item's Load by 1
     if it is tiny, collapsible, worn cleanly, or designed to distribute its weight." GM -1 toggles
     e.loadLowered on this entry; engine.entryUnitLoad applies it to every Load count. `base` is the
     Load before the GM's call (after the Worn Trait's break, if `wornBreak`). */
  function loadCtrl(ch, e, base, wornBreak) {
    if (!encOn()) return null;   // Encumbrance is off (Settings, Optional Rules): gear has no Load to show
    /* While a Worn-trait item is worn, its trait's -1 is the only one (ruled 29 Oct 2026: the two
       don't stack), so the GM's -1 is hidden and a flag already set waits until it is packed or
       carried (engine.entryUnitLoad reads the same rule). */
    var key = entryKey(e), low = !!e.loadLowered && !wornBreak, now = low ? Math.max(0, base - 1) : base;
    /* r51 (the author, 31 Oct 2026): a card whose Load is 0 shows no chip, the way a vehicle shows
       none (notCarried). A GM -1 that brought it to 0 still shows, so it can be undone. */
    if (!(now > 0) && !low) return null;
    var color = low ? "var(--gold)" : "var(--text2)";
    var tip = "Load " + now + " per item" + (low ? " (" + base + " by the table, lowered by 1 by the GM)" : " by the Assigning Load table")
      + (wornBreak ? ", already 1 less while Worn; the GM's -1 doesn't stack with that" + (e.loadLowered ? " and comes back when it is packed or carried" : "") : "")
      + ". It spends your Load Budget while on-person (equipped, carried, worn, or racked).";
    var chip = el("span.chip.inv-load", { dataset: { load: String(now) }, title: tip,
      style: { fontSize: "9px", color: color, borderColor: color, marginLeft: "8px" } }, "⚖ LOAD " + now + (low ? " · GM -1" : ""));
    if ((!(base > 0) && !low) || !gmOn("loadLower") || wornBreak) return chip;   // GM -1 is a GM control (Settings); none while Worn and worn
    function toggle() {
      store.update(function (c) { var x = EN.engine.findEntry(c, key); if (!x) return; if (x.loadLowered) delete x.loadLowered; else x.loadLowered = true; });
      toast(low ? e.name + " is back to Load " + base + "." : e.name + ": Load lowered by 1 on the GM's call.");
    }
    var btn = el("span.chip.inv-load-gm", { role: "button", tabindex: "0",
      title: low ? "Put this item back to its table Load (" + base + ")"
        : "The GM may lower an item's Load by 1 if it is tiny, collapsible, worn cleanly, or designed to distribute its weight. Turn this on when your GM makes that call.",
      style: { fontSize: "9px", marginLeft: "4px", cursor: "pointer", color: low ? "var(--gold)" : "var(--text3)", borderColor: low ? "var(--gold)" : "var(--border2)", borderStyle: low ? "solid" : "dashed" },
      onclick: function (ev) { if (ev) ev.stopPropagation(); toggle(); },
      onkeydown: function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ev.stopPropagation(); toggle(); } } }, low ? "UNDO GM -1" : "GM -1");
    return el("span.inv-load-wrap", { style: { display: "inline-flex", alignItems: "center" } }, [chip, btn]);
  }
  function tagChip(text, color, title) {
    return el("span.chip", { title: title || "", style: { fontSize: "9px", color: color, borderColor: color, marginLeft: "8px" } }, text.toUpperCase());
  }
  // a gear card's rules line: an optional bold label, then the text with its Codex terms linked
  // (a link peeks the rule and stops the click, so the card never toggles). `lo` is the card's
  // linkify options: { conditions: true, used: {} } made once per card, so each term links once.
  function rulesLine(style, label, labelColor, text, lo) {
    var p = el("p.help", { style: style }, label ? [el("b", { style: { color: labelColor } }, label + ":"), " "] : null);
    return EN.ui.ruleText(p, text, lo);
  }

  /* ---- mutations ---- */
  /* `premium` signs a leasable item straight onto its Premium plan. Opting in charges the plan's
     rate on the spot wherever it happens, so signing premium costs the buy-in AND the first
     installment now, which is exactly what leasing standard and upgrading a moment later costs.
     Neither route is the cheaper trick. */
  /* BURNER RELAYS (29 October 2026 handoff): a Relay is bought loaded with a cipher of its own
     Complexity (the Cipher Library's "Burner Relay (one-shot)" column). The market card asks which;
     the pick rides on the new entry as relayCipher. The Stash card says what it carries and hands
     FIRE to the #GRID tab's firing card. */
  var _relayPick = Object.create(null);
  function relayLoadPick(it) {
    var opts = EN.engine.relayLoadable ? EN.engine.relayLoadable(it.relayT) : [];
    return opts.indexOf(_relayPick[it.name]) !== -1 ? _relayPick[it.name] : (opts[0] || null);
  }
  function relayLine(ch, it, mode, entry) {
    var E = EN.engine;
    if (!it.relayTier || !E.relayLoadable) return null;
    if (mode === "mkt") {
      var cur = relayLoadPick(it);
      return el("div.row.wrap.relay-buy", { style: { gap: "6px", alignItems: "center", marginTop: "6px" } }, [
        el("span.help", { style: { margin: 0, fontSize: "10.5px" }, text: "Loaded with (Complexity " + it.relayT + "):" }),
        el("select.relay-pick", { "aria-label": it.name + ": the cipher it comes loaded with",
          onchange: function (ev) { _relayPick[it.name] = ev.target.value; } },
          E.relayLoadable(it.relayT).map(function (n) { return el("option", { value: n, selected: n === cur }, n); }))
      ]);
    }
    if (!entry) return null;
    var key = entryKey(entry), info = E.relayInfo(ch, E.derive(ch), entry);
    if (!info) return null;
    var cy = info.cipher;
    return el("div.row.wrap.relay-stash", { style: { gap: "6px", alignItems: "center", marginTop: "6px" } }, [
      el("span.help", { style: { margin: 0, fontSize: "10.5px", color: "var(--text2)" },
        text: cy ? "Loaded: " + cy.name + " (Complexity " + cy.cx + ")" + (entry.relaySlotted ? ", slotted from your Repertoire" : "") : (entry.relayEmpty ? "Empty" : "No cipher named yet") }),
      el("button.btn.sm.relay-goto", { type: "button", disabled: !cy, title: cy ? "Fire it from the #GRID tab's Ciphers panel" : "Nothing loaded to fire",
        style: cy ? { color: "var(--warn)", borderColor: "var(--warn)" } : null,
        onclick: function () { if (!cy) return; if (EN.gridView && EN.gridView.openRelay) EN.gridView.openRelay(key); EN.app.gotoTab("grid"); } }, "⚡ FIRE ON #GRID ▸")
    ]);
  }
  /* COURIER SATCHEL (DUMP AND RUN): "Swift Action, while fleeing or in a chase: throw the satchel ...
     The bag and everything Racked in it are gone." Armed, then confirmed; it removes the satchel and
     every item Racked in it from the Stash, and clears what pointed at them. */
  function dumpLine(ch, it, entry) {
    if (!it.dumpAndRun || !entry) return null;
    var key = entryKey(entry);
    var inside = (EN.engine.rackState(ch).byGear[key] || []).map(function (x) { return x.name; });
    // r55: worn gear applies only while worn, so the satchel is thrown off your back, not out of the stash
    if (EN.engine.gearBenefitOn && !EN.engine.gearBenefitOn(ch, entry))
      return el("div.row.wrap.dump-run", { style: { gap: "6px", alignItems: "center", marginTop: "6px" } }, [
        el("span.help", { style: { margin: 0, fontSize: "10.5px", color: "var(--text3)" },
          text: (ch.carry && ch.carry[key] === "worn") ? "Benched (INERT) by a Carry slot conflict; reactivate it to Dump and Run." : "Wear it to Dump and Run." })]);
    return el("div.row.wrap.dump-run", { style: { gap: "6px", alignItems: "center", marginTop: "6px" } }, [
      el("span.help", { style: { margin: 0, fontSize: "10.5px", color: "var(--text2)" },
        text: inside.length ? "Racked in it: " + inside.join(", ") + "." : "Nothing Racked in it." }),
      EN.ui.armButton("dump:" + key, { label: "DUMP AND RUN", armedLabel: "THROW IT, AND ALL OF IT?",
        title: "Swift Action, while fleeing or in a chase: throw the satchel. The bag and everything Racked in it leave your Stash.",
        onConfirm: function () {
          var gone = [];
          store.update(function (c) {
            var keys = [key];
            Object.keys(c.racked || {}).forEach(function (k) { if (c.racked[k] === key && (c.carry || {})[k] === "racked") keys.push(k); });
            c.equipment = (c.equipment || []).filter(function (x) { var k = entryKey(x); if (keys.indexOf(k) !== -1) { gone.push(x.name); return false; } return true; });
            keys.forEach(function (k) {
              if (c.carry) delete c.carry[k];
              if (c.racked) delete c.racked[k];
              if (c.concealed) delete c.concealed[k];   // r57
              if (Array.isArray(c.equippedWeapons)) c.equippedWeapons = c.equippedWeapons.filter(function (w) { return w !== k; });
            });
          });
          toast("Satchel thrown: " + gone.join(", ") + (gone.length > 1 ? " are" : " is") + " gone.");
        } })
    ]);
  }
  /* A Racked item is stowed until taken out (30 Oct 2026); the Stash card says which and offers the
     swap. Its Load doesn't move either way. */
  function stowLine(ch, it, entry) {
    var key = entryKey(entry), st = EN.engine.stowedInfo(ch, entry);
    var racked = EN.engine.rackState(ch).byItem[key];
    if (!racked) return null;
    if (st && st.freeDraw && isWeapon(it)) return null;   // DRAWS FREE: the first attack draws it
    return el("div.row.wrap.stow-line", { style: { gap: "6px", alignItems: "center", marginTop: "6px" } }, st
      ? [el("span.help", { style: { margin: 0, fontSize: "10.5px", color: "var(--text2)" }, text: "Stowed in your " + st.gearName + ": take it out before you use it." }),
         el("button.btn.sm.take-out", { type: "button", title: "Take it out of the " + st.gearName + " (" + st.action + "). Its Load doesn't change.",
           onclick: function () { store.update(function (c) { EN.engine.setInHand(c, key, true); }); toast(entry.name + " taken out (" + st.action + ")."); } },
           "TAKE OUT · " + st.action.toUpperCase())]
      : [el("span.help", { style: { margin: 0, fontSize: "10.5px", color: "var(--text2)" }, text: "Out of your " + racked.name + ", in hand." }),
         el("button.btn.sm.put-back", { type: "button", title: "Put it back in the " + racked.name + ". Its Load doesn't change.",
           onclick: function () { store.update(function (c) { EN.engine.setInHand(c, key, false); }); } }, "PUT BACK")]);
  }
  // what a new piece carries the moment it lands in the Stash, however it got there.
  // signing a lease starts the 7-day installment clock (one day per Long Rest);
  // leased gear is never pooled, so each contract is its own instance and
  // re-leasing an item already in arrears never clears another one's debt.
  function arrivalExtra(it) {
    if (it.relayTier) return { relayCipher: relayLoadPick(it) };   // a Relay comes loaded with the picked cipher
    return it.upkeep ? { leaseDays: 7, leaseDue: false, leaseOwned: false } : null;
  }
  /* A #POST PACKAGE (campaigns batch 3). Take it, for one record inside a store.update: each item
     goes through addToStash the way a purchase does, so stackables merge, at no price. The names are
     the sender's words, and the database could only check their shape, so a name the catalog does
     not know is refused here and never reaches the record's equipment. It stays on the package with
     `refused` set, so the box can say what did not come. Answers the refused names. */
  function takePackage(c, rows) {
    var refused = [];
    (rows || []).forEach(function (r) {
      var it = findItem(r.name);
      if (!it) { r.refused = true; refused.push(r.name); return; }
      delete r.refused;   // refused on another device, or before a pack loaded
      for (var i = 0; i < r.qty; i++) addToStash(c, it.name, arrivalExtra(it));
    });
    return refused;
  }
  // what the Admin's Attach items search can offer: the catalog, gated like every other listing
  function sendable() {
    var seen = {};
    return catalog().filter(function (it) {
      if (!it || !it.name || seen[it.name] || toolkitListing(it)) return false;
      seen[it.name] = true;
      return true;
    });
  }
  /* WHERE A NEW PIECE LANDS (P4), inside the purchase's own write. "equip": a weapon joins the weapons in hand, single-slot
     gear (armor, shield, Focus, deck, Rig) becomes the live one, anything wearable is worn, and the rest is Carried.
     "carried": Carried. Anything else leaves it in the stash, as a purchase always did. */
  function placeEntry(c, e, it, place) {
    var key = entryKey(e);
    if (place !== "equip" && place !== "carried") return;
    c.carry = c.carry || {};
    if (place === "equip" && isWeapon(it)) {
      c.equippedWeapons = c.equippedWeapons || [];
      if (c.equippedWeapons.indexOf(key) === -1) c.equippedWeapons.push(key);
    } else if (place === "equip" && EN.engine.equipSlotFor(c, it, e)) {
      EN.engine.setEquipSlot(c, EN.engine.equipSlotFor(c, it, e).id, key);
    } else if (place === "equip" && EN.engine.isWearable && EN.engine.isWearable(it)) {
      c.carry[key] = "worn";
    } else if (!notCarried(it)) {
      c.carry[key] = "carried";
    }
    if (EN.engine.unlogDropped) EN.engine.unlogDropped(c, key);
  }
  /* `opts` is #GRIDeck's Gear (P4): { front } buys at that storefront in place of this tab's own, and { place } puts the new
     piece where the player said in the same write ("equip", "carried", or the stash when absent). Answers the new entry's
     key, or null when the sale did not go through. */
  function buy(it, premium, opts) {
    var _mode = (opts && opts.front) || currentFront();
    if (it.vendor === false && _mode !== "fivefinger") { toast(it.name + " isn't vendor stock; it's found, not bought. (" + (it.nexus || "rarely sold") + ")"); return null; }
    var sp = streetPrice(it, _mode);
    var planFee = (premium && it.upkeep && it.premium) ? it.premium.upkeep : 0;
    var ch = store.active();
    if ((ch.glimmer || 0) < sp + planFee) {
      toast(_mode === "register" ? "Payment not approved. Please verify your account standing." :
            _mode === "surplus" ? "Dues not current. The Guild remembers." :
            "Account declined. The vendor's smile doesn't move.");
      return null;
    }
    var landed = null;
    store.update(function (c) {
      c.glimmer = (c.glimmer || 0) - (sp + planFee);
      var extra = arrivalExtra(it);
      if (extra && planFee && !it.relayTier) extra.premium = true;
      var e = addToStash(c, it.name, extra);
      landed = entryKey(e);
      if (opts && opts.place) placeEntry(c, e, it, opts.place);
    }, { ledger: "Bought " + it.name + (it.relayTier ? " loaded with " + relayLoadPick(it) : "") + (it.upkeep ? " (lease buy-in" + (planFee ? " and first Premium installment" : "") + ")" : "") });
    // a lease says what was taken at any storefront: the buy-in this one charged, and the Premium installment when there was one
    toast(_mode === "fivefinger" ? it.name + " taken. You were never here." :
          (it.upkeep && planFee) ? it.name + " leased on the Premium plan: " + fmtG(sp) + " buy-in and " + fmtG(planFee) + " charged now, " + fmtG(planFee) + " due in 7 days (Long Rests)." :
          it.upkeep ? it.name + " lease signed: " + fmtG(sp) + " buy-in, " + fmtG(it.upkeep) + " due in 7 days (Long Rests)." :
          _mode === "register" ? it.name + " purchased for " + fmtG(sp) + ". Compliance fees included. All sales final." :
          _mode === "surplus" ? it.name + " claimed from the Guild lot for " + fmtG(sp) + ". Mostly works." :
          it.name + " acquired for " + fmtG(sp) + ". No receipt. It never happened.");
    return landed;
  }

  /* ---- lease lifecycle: countdown, installment, buyout -------------------
     Lease state rides on the equipment entry: leaseDays (days to the next
     installment), leaseDue (payment due; the item grants NOTHING until paid),
     leaseOwned (bought out; owned outright, upkeep over). A Long Rest ticks
     every active lease one day via leaseTick (called from the Freelancer tab). */
  function leaseDaysOf(e) { return e.leaseDays == null ? 7 : e.leaseDays; }
  /* What THIS contract bills: the Premium plan's rate while the plan is live, the printed rate
     otherwise. Every price the ledger quotes for a lease goes through here. */
  function onPremium(e, it) { return !!(it && it.premium && e && e.premium && !e.leaseOwned); }
  function upkeepOf(it, e) { return onPremium(e, it) ? it.premium.upkeep : (it && it.upkeep); }
  /* Subscribe or cancel, on the author's terms: signing up bills the full premium rate on the
     spot and restarts the 7-day clock, so there is no proration and no credit for days already
     paid on the old plan. Cancelling is immediate and refunds nothing; the clock keeps running
     and the next installment simply bills the standard rate again. Re-subscribing is a fresh
     signing: charged in full, clock restarted. */
  function setPremium(key, on) {
    var ch = store.active(), e0 = findEntry(ch, key), it = e0 && findItem(e0.name);
    if (!it || !it.premium || !e0 || e0.leaseOwned) return;
    if (!on) {
      if (!e0.premium) return;
      store.update(function (c) { var e = findEntry(c, key); if (e) delete e.premium; });
      toast(it.name + ": Premium cancelled. It drops to its standard plan now, and nothing is refunded.");
      return;
    }
    if (e0.premium) return;
    var cost = it.premium.upkeep;
    if ((ch.glimmer || 0) < cost) { toast("Not enough Glimmer for the Premium plan (" + fmtG(cost) + ")."); return; }
    store.update(function (c) {
      var e = findEntry(c, key);
      if (!e || e.premium || e.leaseOwned) return;   // re-check live: a double-fire cannot double-charge
      c.glimmer = (c.glimmer || 0) - cost;
      e.premium = true; e.leaseDue = false; e.leaseDays = 7;
    }, { ledger: it.name + ": Premium plan, first installment" });
    toast(it.name + ": Premium plan active, " + fmtG(cost) + " charged now. Next installment in 7 days at the premium rate.");
  }
  function leaseTick(c) {
    var due = [];
    (c.equipment || []).forEach(function (e) {
      if (!(e.qty > 0) || e.leaseOwned || e.leaseDue) return;
      var it = findItem(e.name);
      if (!it || !it.upkeep) return;
      var days = leaseDaysOf(e) - 1;
      if (days <= 0) { e.leaseDays = 0; e.leaseDue = true; due.push(e.name); }
      else e.leaseDays = days;
    });
    return due;
  }
  /* ---- household: lifestyle + safehouse, one weekly clock ---------------
     Same shape as a lease: a day ticks per Long Rest, at 0 the week is due and
     the app says so. Nothing auto-debits; paying is a button, because a crew
     choosing NOT to pay is a story beat the book asks the GM to lean on. */
  function ECON() { return EN.economy || {}; }
  // the Handbook's trailing "+" on an open price (a minimum: Luxury, Blacksite Hideout, Corporate Platinum); the figure itself is what billing charges
  function openMark(row) { return row && row.open ? "+" : ""; }
  function householdWeekly(c) {
    var hh = c.household || {}, total = 0, lines = [];
    var lt = (ECON().lifestyleTiers || []).filter(function (t) { return t.tier === hh.lifestyle; })[0];
    if (lt) { total += lt.weekly; lines.push(lt.tier + " lifestyle " + fmtG(lt.weekly)); }
    var sh = (ECON().safehouseRent || []).filter(function (r) { return r.type === hh.safehouse; })[0];
    if (sh) { total += sh.weekly; lines.push(sh.type + " " + fmtG(sh.weekly)); }
    (hh.upgrades || []).forEach(function (nm) {
      var u = (ECON().safehouseUpgrades || []).filter(function (x) { return x.name === nm; })[0];
      if (u && u.ongoingWeekly) { total += u.ongoingWeekly; lines.push(u.name + " " + fmtG(u.ongoingWeekly)); }
    });
    return { total: total, lines: lines };
  }
  function hypercareTick(c) {
    var hh = c.household; if (!hh || !hh.hypercare || hh.hypercareDue) return false;
    var d = (typeof hh.hypercareDays === "number" ? hh.hypercareDays : 30) - 1;
    if (d <= 0) { hh.hypercareDays = 0; hh.hypercareDue = true; return true; }
    hh.hypercareDays = d; return false;
  }
  function hypercareOf(c) {
    var hh = c.household || {};
    return (ECON().hypercareTiers || []).filter(function (t) { return t.tier === hh.hypercare; })[0] || null;
  }
  function payHypercare() {
    var c = store.active(), t = hypercareOf(c); if (!t) return;
    var nexus = t.currency === "nexus";
    var purse = nexus ? (c.nexus || 0) : (c.glimmer || 0);
    if (purse < t.cost) { toast("Not enough " + (nexus ? "Nexus" : "Glimmer") + " for " + t.tier + " (" + (nexus ? fmtNx(t.cost) : fmtG(t.cost)) + ")."); return; }
    store.update(function (x) {
      if (nexus) x.nexus = Math.round(((x.nexus || 0) - t.cost) * 100) / 100;
      else x.glimmer = (x.glimmer || 0) - t.cost;
      x.household.hypercareDue = false; x.household.hypercareDays = 30;
    }, { ledger: t.tier + " (Hypercare renewal)" });
    toast(t.tier + " renewed for " + (nexus ? fmtNx(t.cost) : fmtG(t.cost)) + ".");
    EN.app.render();
  }
  function householdTick(c) {
    var hh = c.household; if (!hh) return false;
    if (householdWeekly(c).total <= 0 || hh.due) return false;
    var d = (typeof hh.days === "number" ? hh.days : 7) - 1;
    if (d <= 0) { hh.days = 0; hh.due = true; return true; }
    hh.days = d; return false;
  }
  function payHousehold() {
    var c = store.active(), w = householdWeekly(c);
    if (!w.total) return;
    if ((c.glimmer || 0) < w.total) { toast("Not enough Glimmer for the week (" + fmtG(w.total) + ")."); return; }
    store.update(function (x) { x.glimmer = (x.glimmer || 0) - w.total; x.household.due = false; x.household.days = 7; }, { ledger: "Weekly bills: " + w.lines.join(", ") });
    toast("Week paid: " + fmtG(w.total) + ". " + w.lines.join(", ") + ".");
    EN.app.render();
  }
  function setHousehold(fn) { store.update(function (c) { fn(c.household); }); EN.app.render(); }

  function payLease(key) {
    var ch = store.active(), e0 = findEntry(ch, key), it = e0 && findItem(e0.name);
    if (!it || !it.upkeep || !e0 || !e0.leaseDue || e0.leaseOwned) return;   // nothing due, nothing to pay
    var rate = upkeepOf(it, e0);   // a Premium contract bills its own rate
    if ((ch.glimmer || 0) < rate) { toast("Not enough Glimmer for the installment (" + fmtG(rate) + ")."); return; }
    store.update(function (c) {
      var e = findEntry(c, key);
      if (!e || !e.leaseDue || e.leaseOwned) return;   // re-check live: a double-fire cannot double-charge
      c.glimmer = (c.glimmer || 0) - rate;
      e.leaseDue = false; e.leaseDays = 7;
    }, { ledger: it.name + ": lease installment" });
    toast(it.name + " installment paid (" + fmtG(rate) + "); next payment in 7 days. Benefits restored.");
  }
  function buyoutLease(key) {
    var ch = store.active(), e0 = findEntry(ch, key), it = e0 && findItem(e0.name), b = buyoutCost(it);
    if (!it || !b || !e0 || e0.leaseOwned) return;   // only leased, not-yet-owned gear
    var purse = b.nexus ? (ch.nexus || 0) : (ch.glimmer || 0);
    if (purse < b.amt) { toast("Not enough " + (b.nexus ? "Nexus" : "Glimmer") + " for the buyout (" + fmtBuyout(b) + ")."); return; }
    store.update(function (c) {
      var e = findEntry(c, key);
      if (!e || e.leaseOwned) return;   // re-check live: a double-fire cannot double-charge
      if (b.nexus) c.nexus = Math.round(((c.nexus || 0) - b.amt) * 100) / 100;
      else c.glimmer = (c.glimmer || 0) - b.amt;
      e.leaseOwned = true; e.leaseDue = false; delete e.leaseDays;
      delete e.premium;   // the plan was a subscription on the contract, and the contract is closed
    }, { ledger: it.name + ": lease bought out" });
    toast(it.name + " bought out for " + fmtBuyout(b) + ". It's yours outright; no more Upkeep, no off switch.");
  }
  // buying chrome drops it in the Chrome Stash (uninstalled); you install it at a clinic from the Chrome tab
  function buyCyber(it, front) {
    var _mode = front || currentFront();   // P4: a storefront may be named, as for buy
    var sp = streetPrice(it, _mode);
    var ch = store.active();
    if (_mode !== "fivefinger" && (ch.glimmer || 0) < sp) {
      toast(_mode === "register" ? "Payment not approved. Verify your account standing." :
            _mode === "surplus" ? "Dues not current. The Guild remembers." :
            "Account declined, not enough Glimmer for the chrome.");
      return;
    }
    store.update(function (c) {
      c.glimmer = (c.glimmer || 0) - sp;
      c.cyberStash = c.cyberStash || [];
      // No desc or effect. Those are CATALOG text, not player state: copying them here is
      // what left saves holding prose the catalog had since corrected, with no migration to
      // refresh it. The record keeps only identity, tier and what the player chose; the
      // Chrome tab and the print sheet resolve the prose live through engine.cyberDesc.
      c.cyberStash.push({ key: it.cyberKey, base: it.base, name: it.name, tier: it.tier, zone: it.zone,
        sp: it.sp, slots: it.slots || 0, sided: !!it.sided, side: it.sided ? "R" : null, mystech: !!it.mystech, enhancement: it.enhancement });
    }, { ledger: "Bought " + it.name + " (chrome)" });
    toast(it.name + " acquired; it's in your Chrome Stash. Hit a clinic (Chrome tab) to install it.");
  }
  /* The pieces the GM Toolkit says can't share a body. The Convergence Engine's Restrictions: "A
     character can't have both installed" (the Resonance Crown). The Crown's: "A character can have
     only one Resonance Crown installed at a time." Install is the only path that adds either piece
     (the market hides only a name already installed, and no Open Architecture combo names them), so
     this is the gate. Answers the reason a piece cannot join the installed list, or "" when it can.
     A save that already holds a banned pairing is not touched: cyberRow flags it instead. */
  function cyberInstallBlock(installed, cw) {
    if (!cw || typeof cw !== "object") return "";
    var keys = (installed || []).map(function (x) { return x && typeof x === "object" ? x.key : null; });
    if (cw.key === "resonanceCrown" && keys.indexOf("resonanceCrown") !== -1) {
      return "A character can have only one Resonance Crown installed at a time.";
    }
    if ((cw.key === "convergence" && keys.indexOf("resonanceCrown") !== -1) ||
        (cw.key === "resonanceCrown" && keys.indexOf("convergence") !== -1)) {
      return "The Convergence Engine and the Resonance Crown can't both be installed.";
    }
    return "";
  }
  /* ANATOMY. "Static is the limit, plus common sense: you have one set of eyes, two arms, two legs,
     and one heart to replace." The author's ruling of 24 October 2026 (section 9, item 6) makes that
     a guard, read from EN.cyberware.anatomy: at most one Cyberoptics install, two Cyberarms, one
     Cyberlegs install (both legs, so it installs as a pair, with no side) and one Synthetic Heart.
     With the slot full, a better version (a higher tier) REPLACES the installed one, the lowest tier
     first, and the piece that comes out goes back to the Chrome Stash; anything else is blocked with
     the reason. Static is never stored: it recalculates from what is installed. A save that already
     holds more loads as is; cyberRow flags it (OVER LIMIT), and nothing is auto-uninstalled.
     cyberAnatomyPlan answers { block } | { replace: index into installed, out, side } | { side }. */
  var CYBER_TIER_RANK = { Streetware: 0, Brandware: 1, Blackware: 2, Prototype: 3 };
  var NUM_WORD = ["none", "one", "two", "three", "four"];
  function cyberAnatomyRule(key) { var a = (EN.cyberware || {}).anatomy || {}; return (key && a.hasOwnProperty(key)) ? a[key] : null; }
  function cyberTierRank(t) { var r = CYBER_TIER_RANK[t]; return r === undefined ? -1 : r; }
  function cyberShort(key) { var d = ((EN.cyberware || {}).items || []).filter(function (x) { return x.key === key; })[0]; return d ? d.short : key; }
  function cyberSideTag(cw) { return cw && cw.side ? " (" + cw.side + ")" : ""; }
  function cyberAnatomyPlan(installed, cw) {
    var rule = cw && typeof cw === "object" ? cyberAnatomyRule(cw.key) : null;
    if (!rule) return {};
    var same = [];
    (installed || []).forEach(function (x, i) { if (x && typeof x === "object" && x.key === cw.key) same.push(i); });
    if (rule.pair) { if (same.length < rule.max) return { side: null }; }
    else if (same.length < rule.max) {
      // an arm takes the side no installed arm is on (R first)
      var used = same.map(function (i) { return installed[i].side; });
      return { side: !cw.sided ? null : used.indexOf("R") === -1 ? "R" : used.indexOf("L") === -1 ? "L" : (cw.side || "R") };
    }
    var low = same[0];
    same.forEach(function (i) { if (cyberTierRank(installed[i].tier) < cyberTierRank(installed[low].tier)) low = i; });
    var out = installed[low];
    if (cyberTierRank(cw.tier) > cyberTierRank(out.tier)) return { replace: low, out: out, side: rule.pair ? null : (out.side || null) };
    var short = cyberShort(cw.key), n = NUM_WORD[rule.max] || String(rule.max);
    return { block: "You have " + rule.part + ": only " + n + " " + short + (rule.max === 1 ? " install fits" : "s fit") +
      ", and " + (rule.max === 1 ? "yours is" : "yours are") + " already " + (out.tier || "installed") + (rule.max === 1 ? "" : " or better") +
      ". Only a better version replaces " + (rule.max === 1 ? "it" : "one") + "; uninstall " + (rule.max === 1 ? "it" : "one") + " first to swap in this one." };
  }
  // the warning a save over the limit carries ("" when within it)
  function cyberOverLimit(installed, cw) {
    var rule = cw && typeof cw === "object" ? cyberAnatomyRule(cw.key) : null;
    if (!rule) return "";
    var n = (installed || []).filter(function (x) { return x && typeof x === "object" && x.key === cw.key; }).length;
    if (n <= rule.max) return "";
    return "Over the anatomy limit: you have " + rule.part + ", so at most " + (NUM_WORD[rule.max] || rule.max) + " " + cyberShort(cw.key) +
      (rule.max === 1 ? " install" : "s") + ", and this save holds " + n + ". Nothing was uninstalled; uninstall the extra yourself.";
  }
  function installFromStash(idx) {
    var ch0 = store.active();
    var why = ch0 ? cyberInstallBlock(ch0.cyberware, (ch0.cyberStash || [])[idx]) : "";
    if (!why && ch0) why = cyberAnatomyPlan(ch0.cyberware, (ch0.cyberStash || [])[idx]).block || "";
    if (why) { toast(why); return; }
    var refused = "", put = null, out = null;
    store.update(function (c) {
      var cw = (c.cyberStash || [])[idx]; if (!cw) return;
      // re-checked on the record being written, so a stale click cannot slip a banned pair in
      refused = cyberInstallBlock(c.cyberware, cw);
      if (refused) return;
      c.cyberware = c.cyberware || [];
      var plan = cyberAnatomyPlan(c.cyberware, cw);
      if (plan.block) { refused = plan.block; return; }
      c.cyberStash.splice(idx, 1);
      var rule = cyberAnatomyRule(cw.key);
      if (rule && rule.pair) { cw.sided = false; cw.side = null; }
      else if (rule && cw.sided && plan.side) cw.side = plan.side;
      if (plan.replace != null) {
        out = c.cyberware[plan.replace];
        chromeHoldAround(c, function () {
          c.cyberware.splice(plan.replace, 1, cw);
          c.cyberStash.push(out);
        });
      } else chromeHoldAround(c, function () { c.cyberware.push(cw); });
      put = cw;
    });
    if (refused) { toast(refused); return; }
    if (!put) return;
    toast(out ? put.name + cyberSideTag(put) + " installed, replacing your " + out.name + cyberSideTag(out) + ", which is back in your Chrome Stash. Static updated on the Cybernetic Frame."
              : "Chrome installed. Static updated on the Cybernetic Frame.");
  }
  /* Dropping to a lower Static Threshold leaves the old maximums in place until the next Long Rest (ch.chromeHold,
     read by engine.derive). Taking a Threshold's penalty back on clears the hold. */
  function chromeHoldAround(c, fn) {
    var before = EN.engine.derive(c).chromeTax.resDiePenalty;
    fn();
    var now = EN.engine.derive(c).chromeTax.index;
    if (before > now) c.chromeHold = before; else delete c.chromeHold;
  }
  function uninstallToStash(idx) {
    store.update(function (c) {
      var cw = (c.cyberware || [])[idx]; if (!cw) return;
      chromeHoldAround(c, function () {
        c.cyberware.splice(idx, 1);
        c.cyberStash = c.cyberStash || []; c.cyberStash.push(cw);
      });
    });
    toast("Chrome uninstalled, back in your Chrome Stash.");
  }
  function dropStash(idx) {
    store.update(function (c) { if ((c.cyberStash || [])[idx]) c.cyberStash.splice(idx, 1); });
  }
  function sell(key, front) {
    if ((front || _mode) === "fivefinger") { toast("No provenance, no payout. The fence won't touch it."); return; }
    var e0 = findEntry(store.active(), key);
    var name = e0 ? e0.name : key;
    var it = findItem(name);
    var pay = it ? fencePrice(it) : 1;
    store.update(function (c) {
      var e = findEntry(c, key);
      if (!e) return;
      e.qty = (e.qty || 1) - 1;
      if (e.qty <= 0) c.equipment = c.equipment.filter(function (x) { return x !== e; });
      c.glimmer = (c.glimmer || 0) + pay;
      unequipIfGone(c, key, e.name);
    }, { ledger: "Sold " + name + " to the fence" });
    toast("Fence takes the " + name + " at street rate. " + fmtG(pay) + " credited. No questions asked.");
  }
  /* DROP. An on-person unit is revealed Load that Packed It still counts, so its row goes on the
     dropped log beside LOAD before it leaves (engine.logDropped). The row also keeps the unit itself
     (`unit`), so PICK UP on the log can bring that same unit back: picked up, it is in the Load you
     carry now and off the log, so a revealed item counts once against the Load Budget however many
     times it is dropped and picked up (the 24 October ruling, section 9, item 10). A donated unit
     (`gone`) is someone else's now, so its row keeps no unit to pick up. */
  /* USE (19 Nov 2026, the author's call: "consumable/expendable items in Loadout need a Use button"). An expendable is gone once
     it is used: the Consumables shelf (medical, breaching, rations and the like) and the Resonance Tonics. Four pieces on that shelf
     are kept, not spent, and get no USE: a Data Drive, a Faraday Pouch and a Glimmer Stick are reused, and a Hypercare Contract is a
     service the app pays out on its own. Using one takes one off the stack, the way a sale does, and says what is left. */
  var KEPT_NOT_SPENT = { "Data Drive": 1, "Faraday Pouch": 1, "Glimmer Stick": 1, "Hypercare Contract": 1 };
  function isExpendable(it) {
    return !!it && !KEPT_NOT_SPENT[it.name] && (it.bucket === "consumables" || it.group === "Resonance Tonics");
  }
  /* The last one used leaves its row on the Loadout, gray at 0 with RESTOCK (19 Nov 2026, the author's call): the entry goes, as it
     always did, and ch.spentGear remembers its name and where it was carried, until it is restocked (addToStash) or cleared. */
  function useOne(key, opts) {
    var name = "", left = 0;
    store.update(function (c) {
      var e = findEntry(c, key);
      if (!e || !(e.qty > 0)) return;
      name = e.name;
      var was = (c.carry || {})[key] || "carried";
      e.qty = (e.qty || 1) - 1;
      left = e.qty;
      if (e.qty <= 0) {
        c.equipment = c.equipment.filter(function (x) { return x !== e; });
        c.spentGear = (Array.isArray(c.spentGear) ? c.spentGear : []).filter(function (x) { return x && x.name !== name; });
        c.spentGear.push({ name: name, carry: was === "worn" ? "worn" : "carried" });
      }
      unequipIfGone(c, key, e.name);
    });
    if (name && !(opts && opts.quiet)) toast("Used a " + name + "." + (left > 0 ? " " + left + " left." : " That was the last one."));
    return name ? { name: name, left: left } : null;
  }
  // a spent row taken off the Loadout by hand
  function clearSpent(name) { store.update(function (c) { if (Array.isArray(c.spentGear)) c.spentGear = c.spentGear.filter(function (x) { return x && x.name !== name; }); }); }
  /* RESTOCK: the Gray Market, on the shelf that sells it, with it searched for (19 Nov 2026). The storefront and the quantity are the
     player's, as for any buy. */
  function openMarketOn(name) {
    var it = findItem(name);
    _sub = "market";
    _mktQuery = name;
    _mktType = it && it.bucket === "consumables" ? "consumables" : it && it.group === "Resonance Tonics" ? "flow" : "all";
    EN.app.gotoTab("gear");
  }
  function drop(key, gone) {
    store.update(function (c) {
      var e = findEntry(c, key);
      if (!e) return;
      var logged = EN.engine.logDropped(c, e, 1);
      if (logged > 0 && !gone && Array.isArray(c.loadDropped) && c.loadDropped.length) {
        var u = JSON.parse(JSON.stringify(e)); u.qty = 1;
        c.loadDropped[c.loadDropped.length - 1].unit = u;
      }
      e.qty = (e.qty || 1) - 1;
      if (e.qty <= 0) c.equipment = c.equipment.filter(function (x) { return x !== e; });
      unequipIfGone(c, key, e.name);
    });
  }
  /* PICK UP, from the dropped log. A row that kept its unit (DROP) puts that unit back in your gear,
     Carried; a row whose entry is still in your gear (a save from the retired Dropped carry choice,
     migrated by store.js) sets that entry Carried. Either way the row comes off the log, because the
     item is back in the Load you carry now: Packed It counts it once. Answers whether a row was
     picked up. A row with neither (an old drop, a donation) cannot be picked up; its X removes it. */
  function droppedRowPickable(ch, row) {
    if (!row || typeof row !== "object") return false;
    if (row.unit && typeof row.unit === "object" && typeof row.unit.name === "string") return true;
    return !!(row.key && findEntry(ch, row.key));
  }
  function pickUpDropped(index) {
    var got = "";
    store.update(function (c) {
      var row = Array.isArray(c.loadDropped) ? c.loadDropped[index] : null;
      if (!droppedRowPickable(c, row)) return;
      c.equipment = c.equipment || [];
      c.carry = c.carry || {};
      var key = null;
      if (row.unit && typeof row.unit === "object" && typeof row.unit.name === "string") {
        var u = JSON.parse(JSON.stringify(row.unit)); u.qty = 1;
        if (u.id && !findEntry(c, u.id)) { c.equipment.push(u); key = u.id; }
        else {
          // a pooled unit rejoins its stack (or starts one); a tracked id already back in your gear stacks as a new copy
          var pool = c.equipment.find(function (x) { return x.name === u.name && !x.id; });
          if (u.id) { u.id = newEquipId(); c.equipment.push(u); key = u.id; }
          else if (pool) { pool.qty = (pool.qty || 0) + 1; key = entryKey(pool); }
          else { c.equipment.push(u); key = entryKey(u); }
        }
      } else key = row.key;
      c.loadDropped.splice(index, 1);
      var cs = c.carry[key];
      if (cs !== "carried" && cs !== "worn" && cs !== "racked") c.carry[key] = "carried";
      EN.engine.unlogDropped(c, key);
      got = row.name;
    });
    if (got) toast(got + " picked back up and Carried. Packed It counts it once, so the Load Budget it spends doesn't change.");
    return !!got;
  }
  function donate(key) {
    var e0 = findEntry(store.active(), key);
    var name = e0 ? e0.name : key;
    drop(key, true);
    toast(name + " donated. Somebody eats tonight.");
  }

  /* A damage READOUT ("1d6 Bludgeoning", "Unarmed + 1d4 Electric", a Part's "+1d6 Electric
     damage") shows each damage type as the author's icon, through EN.ui.damageText: hover names
     it, a tap peeks its Codex entry. A line that rolls no dice ("Nonlethal" as a Part's grant,
     "Augments unarmed strikes") is a trait or a rule, not a readout, and keeps its words. */
  function dmgReadout(node, text) {
    var s = String(text == null ? "" : text);
    if (EN.ui.damageText && /\d+d\d+/.test(s)) return EN.ui.damageText(node, s);
    node.appendChild(document.createTextNode(s));
    return node;
  }

  /* ---- shared item card (market + stash render through this) ---- */
  // MODS chip line for a customized weapon, mirroring the Freelancer weapon row.
  function installedPartsLine(ch, it, entry) {
    if (!isWeapon(it) || !EN.weaponParts) return null;
    // per ENTRY: the card is drawn for one piece, so it must report that piece's build
    var eKey = entry ? ENG().entryKey(entry) : null;
    var lo = (ch.weaponParts || {})[eKey];
    if (!lo) return null;
    var keys = ["targeting", "output", "core", "handling"].map(function (s) { return lo[s]; }).filter(Boolean).concat(lo.utility || []);
    var chips = keys.map(function (k) {
      var p = EN.weaponParts.byKey[k]; if (!p) return null;
      var pick = partChoiceOf(ch, eKey, p);   // High-Tension Assembly reads as the half it was installed as
      return dmgReadout(el("span.chip", { title: p.name + ": " + p.effect, style: { fontSize: "8.5px", color: "var(--ember)", borderColor: "var(--ember)" } }), pick ? pick.label : (p.grants || p.name));
    }).filter(Boolean);
    if (!chips.length) return null;
    return el("div.row.wrap", { style: { gap: "5px", marginTop: "6px", alignItems: "center" } },
      [el("span", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--text3)" }, text: "MODS" })].concat(chips));
  }
  /* WHICH DAMAGE TYPE THIS COPY OF A SUIT WAS TUNED TO. Four armor entries print "when you
     acquire it, choose ..."; the menu is on the catalog row and the answer is per equipment
     entry, so a spare suit of the same name holds its own.

     It lives on the Stash card rather than on the Impact Table bench because the clause is
     about acquiring the suit, not about fitting mods to it: the bench is reached by picking a
     piece out of a second selector, and it bails out entirely for a suit with no Mod Slots.
     And it sits in the card's ALWAYS-VISIBLE run rather than under the expand caret, because
     an unanswered menu is granting nothing and being folded away is how this stayed invisible.

     Returns null without an `entry`: itemCard draws the Gray Market card from the same
     function, and a suit nobody owns yet has no copy to tune. */
  function armorResistPicker(ch, it, entry) {
    if (!entry) return null;
    var opts = ENG().armorResistOptions ? ENG().armorResistOptions(it) : null;
    if (!opts) return null;
    var key = ENG().entryKey(entry);
    var n = ENG().armorResistCount(it);
    var cur = ENG().armorResistPicks(ch, key, it);
    // asked of the engine rather than recomputed here, so this card and the Defense chip
    // that reads the same function cannot drift about what is still owed
    var owed = ENG().armorResistOwed(ch, key, it);
    var dupe = n > 1 && cur.length === n && cur[0] === cur[1];
    /* The picks are a SET, not slots: the book says "choose two of", not "a primary and a
       secondary". So the stored list is dense and clearing the first select slides the second
       up into its place, which is the honest rendering of an unordered pair. */
    var sels = [];
    for (var i = 0; i < n; i++) {
      sels.push((function (idx) {
        return el("select", { style: { width: "auto", fontSize: "11px" }, onchange: function () {
          var v = this.value;
          store.update(function (c) {
            c.armorResistPicks = c.armorResistPicks || Object.create(null);
            /* built from `cur`, the list the selects were DRAWN from, not from the stored
               array: those two can differ (an off-menu value is squeezed out on read, and
               anything past the cap is dropped), and idx is a position in the first. Writing
               through the second with an index from the first can overwrite the wrong pick. */
            var list = cur.slice();
            while (list.length < n) list.push(null);
            list[idx] = v || null;
            list = list.filter(function (x) { return typeof x === "string" && x; }).slice(0, n);
            if (list.length) c.armorResistPicks[key] = list; else delete c.armorResistPicks[key];
          });
        } }, [el("option", { value: "", selected: !cur[idx], text: "- choose -" })].concat(
          opts.map(function (t) { return el("option", { value: t, selected: cur[idx] === t, text: t }); })));
      })(i));
    }
    var note = owed
      ? (cur.length
          ? "One still to choose. You have Resistance to the type you have picked."
          : "This suit grants Resistance to " + (n > 1 ? "two damage types" : "one damage type")
            + ". Until you choose, it grants none.")
      : (dupe
          ? "Both picks name the same type. Resistance does not stack, so the second grants nothing."
          : "Applied while you are wearing it; it shows in Damage Reduction and on the printed record.");
    return el("div", { style: { marginTop: "6px" } }, [
      el("div.row.wrap", { style: { gap: "6px", alignItems: "center" } }, [
        el("span", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--text3)" },
          text: "RESISTANT TO" })
      ].concat(sels).concat([
        owed ? el("span.chip", { style: { fontSize: "8.5px", color: "var(--warn)", borderColor: "var(--warn)" },
          title: "This suit grants Resistance to a damage type you have not chosen, so it is granting none." },
          n > 1 && cur.length ? "1 MORE" : "UNCHOSEN") : null,
        dupe ? el("span.chip", { style: { fontSize: "8.5px", color: "var(--warn)", borderColor: "var(--warn)" },
          title: "Two sources of Resistance to one type are the same as one." }, "SAME TYPE TWICE") : null
      ])),
      el("p.help", { style: { margin: "3px 0 0", fontSize: "10.5px" }, text: note })
    ]);
  }
  // info line for a weapon Part item (slot, type, what it grants, install count)
  function partInfoLine(ch, it) {
    if (!it.benchPart || !EN.weaponParts) return null;
    var p = EN.weaponParts.byKey[it.partKey];
    var slotName = p ? ((EN.weaponParts.slots.find(function (s) { return s.key === p.slot; }) || {}).name || p.slot) : "";
    var installedN = installedPartCount(ch, it.partKey);
    return el("div.row.wrap", { style: { gap: "6px", marginTop: "5px", alignItems: "center" } }, [
      el("span.chip", { title: "Installs in the " + slotName + " slot", style: { fontSize: "9px", color: "var(--flow)", borderColor: "var(--flow)" } }, slotName + " slot"),
      el("span.chip", { title: it.partType === "Mod" ? "Bench work: Downtime with a kit" : "Snap-on, no tools, no roll", style: { fontSize: "9px", color: it.partType === "Mod" ? "var(--ember)" : "var(--text2)", borderColor: it.partType === "Mod" ? "var(--ember)" : "var(--text2)" } }, it.partType),
      /* The frame gate, on the card you buy from. The Armor Mod line beside this one has
         drawn its "fits" chip all along; the Part line never did, because for melee the
         gate was Any Melee or Blades and effectively always passed. The Reach frame made it
         bite: the market would happily sell you an Extended Shaft with nothing but a
         Longsword to your name, and only the bench would ever mention it. A broad
         category is left unchipped, the same way "Any" is on the armor line, so this
         stays a warning about a narrow frame and not noise on every card. */
      (it.fits && !/^Any\b/i.test(String(it.fits)))
        ? el("span.chip", { title: "Only fits " + it.fits + (/weapon$/i.test(String(it.fits)) ? "" : " weapons"), style: { fontSize: "9px", color: "var(--warn)", borderColor: "var(--warn)" } }, "fits " + it.fits) : null,
      dmgReadout(el("span.help", { style: { margin: 0, fontSize: "11px", color: "var(--text2)" } }), it.grants),
      installedN ? el("span.chip", { style: { fontSize: "9px", color: "var(--success)", borderColor: "var(--success)" } }, "installed ×" + installedN) : null
    ]);
  }
  // info line for an Armor Mod item (fits gate, what it grants, install count)
  function armorModInfoLine(ch, it) {
    if (!it.armorMod || !EN.armorMods) return null;
    var installedN = installedArmorModCount(ch, it.modKey);
    return el("div.row.wrap", { style: { gap: "6px", marginTop: "5px", alignItems: "center" } }, [
      el("span.chip", { title: "Bench work: Downtime with a kit, on Modular armor", style: { fontSize: "9px", color: "var(--ember)", borderColor: "var(--ember)" } }, "Armor Mod"),
      (it.fits && it.fits !== "Any") ? el("span.chip", { title: "Only fits " + it.fits + " armor", style: { fontSize: "9px", color: "var(--warn)", borderColor: "var(--warn)" } }, "fits " + it.fits) : null,
      el("span.help", { style: { margin: 0, fontSize: "11px", color: "var(--text2)" }, text: it.grants }),
      installedN ? el("span.chip", { style: { fontSize: "9px", color: "var(--success)", borderColor: "var(--success)" } }, "installed ×" + installedN) : null
    ]);
  }
  // `entry` is the specific equipment-entry instance this card renders in
  // stash mode (each individually-tracked item, e.g. one of two owned daggers,
  // gets its own card); unused in market mode, which just shows the catalog
  // item and a combined owned count across every matching entry.
  function itemCard(it, ch, mode, entry) {
    var ownedKey = entry ? entryKey(entry) : it.name;
    var id = mode + "-" + ownedKey, open = !!_open[id];
    // the card's rules lines link their Codex terms (D8): one set of options per card, so a term links once
    var lo = { conditions: true, used: {} };
    var owned = mode === "stash" ? entry : (ch.equipment || []).find(function (e) { return e.name === it.name; });
    var ownedTotal = (ch.equipment || []).filter(function (e) { return e.name === it.name; }).reduce(function (n, e) { return n + (e.qty || 0); }, 0);
    var sp = streetPrice(it);
    var afford = (ch.glimmer || 0) >= sp;
    // slotText: the book's Body Slot wording where the engine's slot can't say it yet
    // (Bio Monitor Band, "Arms or Torso", seats in Arms until a slot choice lands)
    var slotLabel = it.slotText || (Array.isArray(it.slot) ? it.slot.join(" + ") : it.slot);
    // Worn armor supports its own weight; the same suit merely carried,
    // packed, or freshly looted counts its full Load instead. Nothing is
    // "worn" pre-purchase, so this (and the Load reduction it drives) is
    // always false in market mode. Armor/shield/focus equip through their
    // own dedicated field; everything else (a slot-bearing device) reads
    // its generic Worn carry status instead.
    // A single-slot item is worn when it fills its slot; everything else reads its generic
    // carry status. Only the Trauma Rig actually converts this into a Load break.
    // The engine's own reading of "actually worn" (slot gear, worn carry status, the live Rig, an
    // equipped Worn weapon), and its own count of the entry's Load, so the card and the LOAD bar
    // agree, a GM -1 included or set aside while a Worn item is worn.
    var isWorn = mode === "stash" && !!entry && (EN.engine.isWornEntry ? EN.engine.isWornEntry(ch, entry)
      : (EN.engine.isSlotEquipped(ch, ownedKey) || !!(ch.carry && ch.carry[ownedKey] === "worn")));
    var ld = EN.engine.itemLoad ? EN.engine.itemLoad(it.name, { worn: isWorn }) : 0;
    var ldBase = ld;   // before the GM's adjustment, for the Load chip's own wording
    if (mode === "stash" && entry && EN.engine.entryUnitLoad) ld = EN.engine.entryUnitLoad(ch, entry, { worn: isWorn });
    else if (mode === "stash" && entry && entry.loadLowered) ld = Math.max(0, ld - 1);
    // Benched by a Body Slot conflict (ch.slotInert): still worn, still keeps
    // its Load break, it just isn't actively benefiting from (or competing
    // for) the slot right now, so the pill shouldn't glow "worn" while inert.
    var isInert = isWorn && !!(ch.slotInert && ch.slotInert[ownedKey]);
    var pillWorn = isWorn && !isInert;
    var traits = Array.isArray(it.traits) ? it.traits : [];
    var traitsId = id + "-traits", traitsOpen = !!_open[traitsId];
    var head = el("h4", { style: { cursor: "pointer" }, onclick: function () { _open[id] = !open; EN.app.render(); } }, [
      el("span.mkt-name", null, EN.ui.nameCaret(it.name, open).concat([
        // an owned piece of Toolkit gear (the market never lists one)
        toolkitChip("item", it),
        (mode === "mkt" && ownedTotal > 0) ? tagChip("Owned ×" + ownedTotal, "var(--success)") : null,
        it.counted ? tagChip("Counted", "var(--ember)", "Counted, track every unit from purchase to spend") : null,
        it.cyber ? tagChip("◆ " + it.zone, "var(--accent)", "Interface Zone: " + it.zone) : null,
        it.cyber ? tagChip(it.sp + " SP", it.sp >= 3 ? "var(--ember)" : "var(--gold)", "Static Points, adds to your Total Static / Chrome Tax") : null,
        (it.cyber && it.slots) ? tagChip(it.slots + " slots", "var(--flow)", "Mod slots, compatible mods don't add SP") : null,
        (it.nexus && it.vendor !== false) ? tagChip("◎ " + it.nexus.replace(/^◎/, ""), "var(--flow)", "Nexus alternative: " + it.nexus) : null,
        it.upkeep ? (mode === "stash" && owned
          ? (owned.leaseOwned ? tagChip("OWNED OUTRIGHT", "var(--success)", "Lease bought out; it is yours, no more Upkeep.")
             : owned.leaseDue ? tagChip("⚠ PAYMENT DUE", "var(--danger)", "Installment due: " + fmtG(upkeepOf(it, owned)) + ". It grants none of its benefits until you pay.")
             : tagChip((owned.premium ? "PREMIUM · " : "LEASE · ") + leaseDaysOf(owned) + (leaseDaysOf(owned) === 1 ? " DAY" : " DAYS"), "var(--gold)", "Next installment " + fmtG(upkeepOf(it, owned)) + " in " + leaseDaysOf(owned) + " day(s); each Long Rest marks one day."))
          : tagChip("LEASED", "var(--ember)", "Leased, " + buyInText(it, sp) + ", " + fmtG(it.upkeep) + "/wk Upkeep. Lapse and it drops to its zero state.")) : null
      ])),
      el("span.mkt-side", { style: { display: "inline-flex", alignItems: "baseline", gap: "10px", flexShrink: 0 } }, [
        el("span.mono.mkt-meta", { style: { fontSize: "10.5px", letterSpacing: ".03em" } }, [
          // Legality is a card, so it keeps the full word (the short forms are for tables only)
          el("span", { style: { color: LEGAL_COLOR[it.legality] || "var(--text3)" }, text: it.legality }),
          showAvail() ? document.createTextNode(" · ") : null,
          showAvail() ? el("span", { style: { color: AVAIL_COLOR[it.availability] || "var(--text3)" }, text: it.availability }) : null,
          (isDefensive(it) && it.slots) ? document.createTextNode(" · " + it.slots + " mod slots") : null
        ]),
        el("span.mono.mkt-price", { title: mode === "mkt" ? priceTitle(it) : (_mode === "fivefinger" ? "No provenance, no payout, the fence won't touch it." : "Fence pays " + fmtG(fencePrice(it)) + " (street rate, ~35% of list)"),
          style: { color: mode === "mkt" ? (_mode === "fivefinger" ? "var(--success)" : (it.vendor === false ? "var(--flow)" : (it.upkeep ? "var(--ember)" : (afford ? "var(--gold)" : "var(--danger)")))) : "var(--text3)", fontSize: "13px" } },
          mode === "mkt"
            ? (_mode === "fivefinger" ? "FREE" : it.vendor === false ? (it.nexus || "-") : it.upkeep ? fmtG(it.upkeep) + "/wk" : fmtG(sp) + (it.unit ? " " + it.unit : ""))
            // a part-used lot (a RELOAD that switched types put the rounds left in the magazine back; combat.js setLotRounds)
            : "×" + ((owned && owned.qty) || 0) + (owned && owned.part > 0 ? " (1 part-used: " + owned.part + " left)" : ""))
      ])
    ]);
    var statChips = [];
    /* A Stash card is one owned piece, so it reads the die that piece rolls: Oomph from its
       Parts (and any other source in scope) steps the printed die, the same replace the bench
       tag uses. The market card is the catalog item and keeps the printed die. */
    if (it.damage && it.damage !== "0") {
      var cardGrip = (mode === "stash" && entry && isWeapon(it) && ENG().weaponGrip) ? ENG().weaponGrip(ch, it, ownedKey) : null;
      var cardDmg = (cardGrip && cardGrip.dice) ? String(it.damage).replace(/^\s*\d+d\d+/, cardGrip.dice) : it.damage;
      statChips.push(dmgReadout(el("span.mono.dmg-readout", { title: (cardGrip && cardGrip.oomph && cardGrip.oomph.note) || null,
        style: { fontSize: "11.5px", color: "var(--accent)", marginRight: "4px" } }), cardDmg));
    }
    // the range bands are a rule (data/gear_ranged.js rangeNote), so the chip peeks it on a tap as well as on hover
    var rangeTip = (EN.gearCatalog.ranged && EN.gearCatalog.ranged.rangeNote) || "Range: normal / long";
    if (it.range && !/^Melee/.test(it.range)) statChips.push(el("span.chip", { title: rangeTip, style: { fontSize: "9.5px", color: "var(--gold)", borderColor: "var(--gold)" } },
      [tipLink("gr-weapons/range", "RNG " + it.range.replace(/\s/g, ""), rangeTip)]));
    if (typeof it.ammo === "number" && it.ammo > 1) statChips.push(el("span.chip", { title: "Magazine / capacity", style: { fontSize: "9.5px", color: "var(--gold)", borderColor: "var(--gold)" } }, "MAG " + it.ammo));
    /* defensive-gear stat chips: DR / Block / Defense / Ward (mod slots moved into the caption line) */
    function statChip(text, color, title) { return el("span.chip", { title: title || "", style: { fontSize: "9.5px", color: color, borderColor: color, fontWeight: 600 } }, text); }
    // DR is per PIECE and mutable, so a stash card shows THIS entry's current DR
    // out of its base (the market card, which has no entry, shows the base alone).
    if (typeof it.dr === "number") {
      var drSt = (mode === "stash" && EN.engine.armorState) ? EN.engine.armorState(ch, ownedKey) : null;
      if (drSt && drSt.base && drSt.lost > 0) {
        statChips.push(statChip("⛨ " + (drSt.current + drSt.premiumDR) + " / " + (drSt.base + drSt.premiumDR) + " DR", drSt.breached ? "var(--danger)" : "var(--warn)",
          "Damage Reduction: " + drSt.lost + " point" + (drSt.lost === 1 ? "" : "s") + " lost until repaired (Workbench > Impact Table)"));
      } else {
        // the resolved base, not the printed one: a live Premium plan raises it, and the chip
        // has to agree with the sheet about what the suit is actually stopping
        statChips.push(statChip("⛨ " + (drSt ? drSt.base + drSt.premiumDR : it.dr) + " DR", "var(--success)", "Damage Reduction against Standard Physical Damage" + ((it.traits || []).indexOf("Resonant Plating") !== -1 ? " and, through Resonant Plating, Resonant damage" : "") + " (passive mitigation)"));
      }
    }
    if (it.blockBonus) statChips.push(statChip("⛊ +" + it.blockBonus + " Block", "var(--gold)", "Flat Block Bonus, improves the Block Defensive Impulse"));
    if (typeof it.defense === "number") statChips.push(statChip((it.defense >= 0 ? "+" : "") + it.defense + " DEF", it.defense ? "var(--accent)" : "var(--text3)", "Defense bonus while this shield is wielded"));
    if (it.blockDie) statChips.push(statChip("⛊ " + it.blockDie + " Block", "var(--gold)", "Block die, added when you Block with this shield"));
    if (it.wardDie) statChips.push(statChip("✦ " + it.wardDie + " Ward", "var(--flow)", "Ward die, once per round, added to your Ward reduction"));
    // Body Slot + Worn state read as one merged pill: filled gold while
    // actively worn, outlined while merely owned-but-not-worn, previewed in
    // the market (nothing is ever "worn" pre-purchase), or benched by a Body
    // Slot conflict (still worn, just not currently competing for the slot).
    if (EN.engine.itemSlots && EN.engine.itemSlots(it).length) {
      statChips.push(el("span.chip", {
        title: "Body Slot: " + slotLabel + (isInert ? " (Worn, but benched by a Body Slot conflict, see Freelancer > Loadout)" : pillWorn ? " (Worn)" : ""),
        style: pillWorn
          ? { fontSize: "9.5px", color: "var(--gold)", borderColor: "var(--gold)", background: "rgba(255,207,92,.14)" }
          : { fontSize: "9.5px", color: "var(--text3)", borderColor: "var(--border2)" }
      }, [
        el("span", { style: { display: "inline-block", width: "6px", height: "6px", borderRadius: "50%", marginRight: "5px",
          background: pillWorn ? "var(--gold)" : "var(--text4)", boxShadow: pillWorn ? "0 0 6px var(--gold)" : "none" } }),
        document.createTextNode(slotLabel)
      ]));
    }
    if (notCarried(it)) { /* parked or in the garage: no Load chip */ }
    else if (mode === "stash" && entry) statChips.push(loadCtrl(ch, entry, ldBase, isWorn && traits.indexOf("Worn") !== -1));
    else if (ld > 0 && encOn()) statChips.push(tagChip("⚖ " + ld, "var(--text2)", "Load " + ld + "; spends your Load Budget while on-person (equipped, carried, worn, or racked)"));
    // r57: hidden on your person; the hover says how well (Deep Pockets, Concealable, Light, or as best you can)
    if (mode === "stash" && entry && EN.engine.isConcealed && EN.engine.isConcealed(ch, entry)) {
      var cInfo = EN.engine.concealInfo(ch, entry);
      statChips.push(el("span.chip.concealed-chip", { title: cInfo.note,
        style: { fontSize: "9px", color: "var(--gold)", borderColor: "var(--gold)" } }, cInfo.deepPockets ? "◌ CONCEALED · PAT-DOWN PROOF" : "◌ CONCEALED"));
    }
    // every trait tucks behind one tap-to-expand count chip instead of its own pill
    if (traits.length) statChips.push(el("span.chip", {
      title: "Traits: " + traits.join(", "),
      style: { fontSize: "9.5px", cursor: "pointer", color: traitsOpen ? "var(--accent)" : "var(--text2)", borderColor: traitsOpen ? "var(--accent)" : "var(--border2)" },
      onclick: function () { _open[traitsId] = !traitsOpen; EN.app.render(); }
    }, traits.length + (traits.length === 1 ? " trait " : " traits ") + (traitsOpen ? "▾" : "▸")));
    var armorFirst = isDefensive(it);
    var mktBtn;
    if (_mode === "fivefinger") {
      // Five-Finger is the looted / recovered / pulled-from-a-body channel, the
      // only way a found-only artifact (vendor:false) legitimately reaches a player.
      mktBtn = el("button.btn.sm.primary", { title: it.cyber ? "Take to your Chrome Stash" : (it.vendor === false ? "The story handed it to you; take it." : priceTitle(it)), onclick: function () { it.cyber ? buyCyber(it) : buy(it); } }, "TAKE");
    } else if (it.vendor === false) {
      mktBtn = el("button.btn.sm", { disabled: true, title: "Not vendor stock, found, recovered, or campaign-granted, not bought. It can still turn up in Five-Finger Supply.", style: { color: "var(--flow)", borderColor: "var(--flow)" } }, "FOUND, NOT SOLD");
    } else if (it.upkeep) {
      var leaseBtn = el("button.btn.sm.primary", { title: "Sign the lease, " + buyInText(it, sp) + ", " + fmtG(it.upkeep) + "/wk Upkeep. It works until the autopay lapses.", onclick: function () { buy(it); } }, "LEASE · " + fmtG(it.upkeep) + "/wk");
      // an item with a Premium tier can be signed onto it here, or upgraded later from the Stash
      mktBtn = it.premium
        ? el("div.row.wrap", { style: { gap: "6px", justifyContent: "flex-end" } }, [leaseBtn,
            el("button.btn.sm", {
              title: "Sign straight onto the Premium plan: " + buyInText(it, sp) + " plus " + fmtG(it.premium.upkeep) + " charged now, " + it.premium.dr + " DR while the plan is live, then " + fmtG(it.premium.upkeep) + " every 7 days. Cancel any time; nothing is refunded.",
              style: { color: "var(--success)", borderColor: "var(--success)" },
              onclick: function () { buy(it, true); } }, "PREMIUM · " + fmtG(it.premium.upkeep) + "/wk")])
        : leaseBtn;
    } else {
      mktBtn = el("button.btn.sm" + (afford ? ".primary" : ""), { disabled: !afford, title: it.cyber ? "Buy to your Chrome Stash; install it later at a clinic (Chrome tab)" : priceTitle(it), onclick: function () { it.cyber ? buyCyber(it) : buy(it); } },
        afford ? "BUY · " + fmtG(sp) : "CAN'T AFFORD");
    }
    // lease servicing (stash): PAY when the installment is due, BUYOUT while leased
    var leaseBtns = [];
    if (it.upkeep && owned && !owned.leaseOwned) {
      if (owned.leaseDue) leaseBtns.push(el("button.btn.sm", {
        title: "Pay the installment (" + fmtG(upkeepOf(it, owned)) + "). Until paid, " + it.name + " grants none of its benefits.",
        style: { color: "var(--danger)", borderColor: "var(--danger)" }, onclick: function () { payLease(ownedKey); } }, "⚠ PAY · " + fmtG(upkeepOf(it, owned))));
      if (it.premium) leaseBtns.push(owned.premium
        ? el("button.btn.sm", {
            title: "Cancel the Premium plan. It drops to " + it.dr + " DR immediately and nothing is refunded; the clock keeps running and the next installment bills " + fmtG(it.upkeep) + ".",
            onclick: function () { setPremium(ownedKey, false); } }, "CANCEL PREMIUM")
        : el("button.btn.sm", {
            title: "Subscribe to the Premium plan: " + fmtG(it.premium.upkeep) + " charged now, " + it.premium.dr + " DR while it is live, and the 7-day clock restarts. No proration, no refunds.",
            style: { color: "var(--success)", borderColor: "var(--success)" },
            onclick: function () { setPremium(ownedKey, true); } }, "+ PREMIUM · " + fmtG(it.premium.upkeep)));
      var bo = buyoutCost(it);
      if (bo) leaseBtns.push(el("button.btn.sm", {
        title: "Buy out the lease for " + fmtBuyout(bo) + ". Separate from Upkeep and never offset by Upkeep already paid; only the Buyout closes the lease.",
        style: { color: "var(--flow)", borderColor: "var(--flow)" }, onclick: function () { buyoutLease(ownedKey); } }, "BUYOUT · " + fmtBuyout(bo)));
    }
    // action button(s): a single market button, or the stash loadout/equip/fence/drop group
    /* Which single slot, if any, this owned entry fills. Asked of the engine so the button
       appears for exactly the things the resolver will actually accept: ownedDecks and
       ownedRigs require a matching tier row, so gating on the catalog field alone would offer
       EQUIP on hardware that then refuses to go live. Market rows never equip. */
    var equipSlot = (mode !== "mkt" && entry) ? EN.engine.equipSlotFor(ch, it, entry) : null;
    var counter = mode === "mkt" ? counterEquip(ch, it) : [];
    var actionEl = mode === "mkt"
      ? (counter.length ? el("div.row.wrap", { style: { gap: "6px", justifyContent: "flex-end", alignItems: "center" } }, [mktBtn].concat(counter)) : mktBtn)
      : el("div.row.wrap", { style: { gap: "6px", justifyContent: "flex-end" } },
          (entry && !notCarried(it) ? [carryCtrl(ch, it, entry)] : []).concat(leaseBtns).concat(isWeapon(it) ? [
            isEquipped(ch, ownedKey)
              ? el("button.btn.sm.primary", { title: "Unequip, remove from the Attacks list on the HUD tab", onclick: function () { toggleEquip(entry); } }, "✓ EQUIPPED")
              : el("button.btn.sm", { title: "Equip, add to the Attacks list on the HUD tab", style: { color: "var(--accent)", borderColor: "var(--accent)" }, onclick: function () { toggleEquip(entry); } }, "⚔ EQUIP")
          ] : []).concat(isWeapon(it) && isEquipped(ch, ownedKey) ? [attacksBtn()] : []).concat(equipSlot ? [
            equipSlot.get(ch) === ownedKey
              ? el("button.btn.sm.primary", { title: "Stow it; it stops applying on the HUD tab", onclick: function () { toggleSlotEquip(equipSlot, it, entry); } }, equipSlot.verbs.off)
              : el("button.btn.sm", { title: "Make this the live one (one at a time)", style: { color: "var(--accent)", borderColor: "var(--accent)" }, onclick: function () { toggleSlotEquip(equipSlot, it, entry); } }, equipSlot.verbs.on)
          ] : []).concat(_mode === "fivefinger" ? [
            el("button.btn.sm", { title: "Give one away", style: { color: "var(--success)", borderColor: "var(--success)" }, onclick: function () { donate(ownedKey); } }, "DONATE"),
            el("button.btn.sm", { title: "Discard one", onclick: function () { drop(ownedKey); } }, "DROP")
          ] : [
            el("button.btn.sm", { title: "Sell to the fence at street rate", style: { color: "var(--gold)", borderColor: "var(--gold)" }, onclick: function () { sell(ownedKey); } }, "FENCE · " + fmtG(fencePrice(it))),
            el("button.btn.sm", { title: "Discard one", onclick: function () { drop(ownedKey); } }, "DROP")
          ]));
    // chips wrap freely on the left; the action group is always pinned to the right
    var info = el("div.row.mkt-info", { style: { gap: "10px", alignItems: "flex-start", margin: "4px 0 0", flexWrap: "nowrap" } }, [
      el("div.row.wrap.mkt-stats", { style: { gap: "6px", alignItems: "center", flex: "1 1 auto", minWidth: 0 } }, statChips),
      el("div.row.wrap.mkt-action", { style: { gap: "6px", flex: "0 0 auto", marginLeft: "auto", justifyContent: "flex-end", alignItems: "center" } }, [actionEl])
    ]);
    // the traits chip above only shows a count; tapping it opens this row with the real trait chips
    /* C: SHORTER SHELVES (31 Oct 2026). A listing you can't afford, and don't own, folds to its
       one-line head (name, legality, price in red) until tapped open, so a shelf of Restricted
       stock out of reach doesn't push what you can buy three screens down. */
    if (mode === "mkt" && !open && !afford && !ownedTotal && _mode !== "fivefinger" && !it.upkeep && it.vendor !== false && !it.cyber)
      return el("div.feature.mkt-card.mkt-short", { title: "Can't afford it at " + fmtG(sp) + ". Tap to read it.",
        style: { borderLeftColor: LEGAL_COLOR[it.legality] || "var(--border2)", opacity: 0.72 } }, [head].concat(cardExtras(it, sp, false)));
    var traitsExpandRow = (traits.length && traitsOpen)
      ? el("div.row.wrap", { style: { gap: "6px", marginTop: "6px", paddingTop: "6px", borderTop: "1px dashed var(--border)" } },
          traits.map(function (t) { return traitChip(t, armorFirst); }))
      : null;
    return el("div.feature" + (mode === "mkt" ? ".mkt-card" : ""), { style: { borderLeftColor: LEGAL_COLOR[it.legality] || "var(--border2)" } }, [
      head].concat(mode === "mkt" ? cardExtras(it, sp, open) : []).concat([info, traitsExpandRow,
      it.benchPart ? partInfoLine(ch, it) : it.armorMod ? armorModInfoLine(ch, it) : (mode !== "mkt" ? installedPartsLine(ch, it, entry) : null),
      mode === "stash" ? armorResistPicker(ch, it, entry) : null,
      it.relayTier ? relayLine(ch, it, mode, entry) : null,
      mode === "stash" && it.dumpAndRun ? dumpLine(ch, it, entry) : null,
      mode === "stash" && entry ? stowLine(ch, it, entry) : null,
      open && it.desc ? EN.ui.ruleText(el("p", { style: { marginTop: "8px" } }), it.desc, lo) : null,
      open && it.type ? el("p.help", { style: { margin: "4px 0 0", color: "var(--text2)" }, text: "Type: " + it.type + (it.upkeep ? " · Leased: " + (mode === "mkt" ? buyInText(it, sp) : fmtG(it.price || 0) + " buy-in") + ", " + fmtG(upkeepOf(it, owned)) + "/wk Upkeep" + (owned && owned.premium ? " (Premium plan)" : "") : "") + (it.nexus ? " · Nexus: " + it.nexus : "") }) : null,
      open && it.proficiency ? el("p.help", { style: { margin: "4px 0 0", color: "var(--flow)" }, text: "Proficiency: " + it.proficiency + (it.signature ? " · Signature weapon (0 customization slots)" : "") }) : null,
      open && (it.category || it.skill) ? el("p.help", { style: { margin: "4px 0 0", color: "var(--flow)" }, text: (it.category ? "Tool Category: " + it.category + (it.categoryAlt ? " or " + it.categoryAlt : "") : "") + (it.category && it.skill ? " · " : "") + (it.skill ? "Governing Skill: " + it.skill : "") }) : null,
      open && it.feeds ? el("p.help", { style: { margin: "4px 0 0", color: "var(--gold)" }, text: "Feeds: " + it.feeds }) : null,
      // Signature Weapons: the FULL effect always shows, because the base attack works at any tier.
      // Only the On Hit riders are locked until a Weapon Focus names this specific weapon, and
      // that is one status line from the engine's resolver, not a hidden effect.
      open && it.effect ? rulesLine({ margin: "4px 0 0", color: "var(--accent)" }, null, null, (it.signature || /^Effect \(/.test(it.effect) ? "" : "Effect: ") + it.effect, lo) : null,
      open && it.signature && EN.engine.signatureStatus(ch, it)
        ? el("p.help", { style: { margin: "4px 0 0", color: "var(--warn)" }, title: "Weapon Proficiency alone keeps a Signature Weapon's On Hit riders locked. A Weapon Focus naming this weapon unlocks them (#PRINT Advance tab, L3+, or a Free overlap Focus at level 1).",
            text: "🔒 " + EN.engine.signatureStatus(ch, it) }) : null,
      open && it.poweredBenefits ? rulesLine({ margin: "4px 0 0", color: "var(--gold)" }, "Powered Benefits", "var(--gold)", it.poweredBenefits, lo) : null,
      // Part 3 gives many entries rules bullets past Effect, and the catalog used to carry
      // only Effect. These four are the rest of them: an Activation says what it costs to
      // use, a Limitation says when it does nothing, a Drawback says what using it costs
      // you, and a Synergy says what it combines with. Labelled the same way Basic Use and
      // Powered Benefits already are.
      open && it.activation ? rulesLine({ margin: "4px 0 0" }, "Activation", "var(--accent)", it.activation, lo) : null,
      open && it.limitation ? rulesLine({ margin: "4px 0 0" }, "Limitation", "var(--warn)", it.limitation, lo) : null,
      open && it.drawback ? rulesLine({ margin: "4px 0 0" }, "Drawback", "var(--danger)", it.drawback, lo) : null,
      open && it.synergy ? rulesLine({ margin: "4px 0 0" }, "Synergy", "var(--flow)", it.synergy, lo) : null,
      open && it.cyber ? el("p.help", { style: { margin: "4px 0 0", color: "var(--flow)" }, text: "Install: " + it.zone + " zone · " + it.sp + " SP" + (it.slots ? " · " + it.slots + " mod slots" : "") + " · Enhancement: " + (enhScaled(it) || "None") }) : null,
      // the Handbook's spec line "Prerequisite For:" (the Datajack names what needs a neural port)
      open && it.cyber && it.prereqFor ? rulesLine({ margin: "4px 0 0" }, "Prerequisite For", "var(--flow)", it.prereqFor, lo) : null,
      open && it.cyber && it.tierNote ? rulesLine({ margin: "4px 0 0" }, null, null, it.tierNote, lo) : null,
      open && it.basic ? rulesLine({ margin: "4px 0 0" }, "Basic Use", "var(--text2)", it.basic, lo) : null,
      open && it.proficient ? rulesLine({ margin: "4px 0 0" }, "Proficient Use", "var(--gold)", it.proficient, lo) : null,
      open && it.range ? el("p.help", { style: { margin: "4px 0 0" }, text: "Range: " + it.range + (it.ammoUnit ? " · Ammo: " + it.ammo + " " + it.ammoUnit : "") }) : null
    ]));
  }

  /* ---- sub-views ---- */
  // Stash categories: fixed display order, collapsible (collapsed by default)
  var STASH_CATS = ["Melee Weapons", "Ranged Weapons", "Signature Weapons", "Ammunition & Munitions",
    "Armor & Defensive Gear", "Carry Gear", "Skill Kits", "Field Devices & Gadgets", "Consumables", "Identity & Documents",
    "Flow Tonics & Resonant Devices", "Smartdecks & B&E Buddies", "Trauma Rigs", "Cipher Library", "Weapon Parts", "Armor Mods", "Vehicles", "Vehicle Mods", "Custom & Unknown"];
  // category name -> false once collapsed; every category starts expanded (the author, 31 Oct 2026)
  var _stashOpen = {};
  function stashCategory(it) {
    if (!it) return "Custom & Unknown";
    if (it.vehicle) return "Vehicles";
    if (it.vehicleMod) return "Vehicle Mods";
    if (it.benchPart) return "Weapon Parts";
    if (it.armorMod) return "Armor Mods";
    if (it.rigTier) return "Trauma Rigs";     // shares the rigs bucket with the hacking hardware
    if (it.signature) return "Signature Weapons";
    if (isWeapon(it)) return (it.group === "Simple" || it.group === "Martial") ? "Melee Weapons" : "Ranged Weapons";
    if (isDefensive(it)) return "Armor & Defensive Gear";
    if (it.legality === "As weapon" || ["Plentiful", "Counted", "Specialty", "Launcher Shell", "Signature Munition", "Mystech"].indexOf(it.group) !== -1) return "Ammunition & Munitions";
    switch (it.bucket) {
      case "carry": return "Carry Gear";
      case "kits": return "Skill Kits";
      case "devices": return "Field Devices & Gadgets";
      case "consumables": return "Consumables";
      case "identity": return "Identity & Documents";
      case "flow": return "Flow Tonics & Resonant Devices";
      case "rigs": return "Smartdecks & B&E Buddies";
      case "ciphers": return "Cipher Library";
    }
    return "Custom & Unknown";
  }
  function stashView(ch) {
    var entries = (ch.equipment || []).filter(function (e) { return e.qty > 0; });
    // Load readout: what your on-person gear spends against the declared Loadout's budget
    var enc = (EN.engine.derive(ch) || {}).encumbrance || {};
    var encBands = enc.bands || {};
    var encStates = (EN.rules.encumbrance || {}).states || {};
    // the book's own state definitions (Encumbrance States); Overloaded is a Haul, not a band
    var encWhen = function (k) { var sd = encStates[k]; return sd && sd.when ? "\n" + sd.name + ": " + sd.when : ""; };
    var stateColor = enc.state === "overloaded" ? "var(--danger)" : enc.state === "encumbered" ? "var(--warn)" : "var(--success)";
    var tierColor = enc.tier === "light" ? "var(--success)" : enc.tier === "standard" ? "var(--accent)" : enc.tier === "heavy" ? "var(--warn)" : "var(--danger)";
    var loadBar = el("div.row.wrap", { dataset: { tour: "inventory-load" }, style: { gap: "10px", alignItems: "center", padding: "7px 10px", border: "1px solid var(--border)", borderRadius: "4px", background: "rgba(0,0,0,.15)", marginBottom: "10px" } }, [
      el("span.mono", { title: "On-person Load (equipped + carried + worn + racked gear). Each item's ⚖ chip is its Load; 0-Load gear rides free, and a Racked item carries 1 less.\nLight ≤ " + encBands.light + " · Standard ≤ " + encBands.standard + " · Heavy ≤ " + encBands.heavy + encWhen("unencumbered") + encWhen("encumbered"),
        style: { fontSize: "16px", color: "var(--text)" },
        html: "LOAD " + enc.current + " <span style='font-size:11px;color:var(--text3)'>/ " + enc.budget + "</span>" }),
      /* "Note dropped items beside it, because Packed It still counts them": Packed It's own total
         sits beside LOAD while anything is on the dropped log */
      (enc.dropped > 0) ? el("span.mono", { dataset: { invPackedIt: "1" }, title: "Packed It still counts what you dropped: " + enc.revealed + " revealed against a Load Budget of " + enc.budget,
        style: { fontSize: "11px", color: enc.revealed > enc.budget ? "var(--warn)" : "var(--text2)" }, text: "PACKED IT " + enc.revealed + " / " + enc.budget }) : null,
      el("span.chip", { title: "Your declared Loadout, which sets your Load Budget (a Heavy Loadout is Encumbered for the run)", style: { fontSize: "9px", color: tierColor, borderColor: tierColor } },
        String(enc.tier || "").toUpperCase() + " LOADOUT"),
      el("span.chip", { title: (encStates[enc.state] || {}).effect || "", style: { fontSize: "9px", color: stateColor, borderColor: stateColor } },
        String((encStates[enc.state] || {}).name || enc.state || "").toUpperCase()),
      el("span.help", { style: { margin: 0, fontSize: "10.5px" }, text: "Calculated from on-person gear; hauls live on the HUD tab's Loadout sub-tab." }),
      // the Encumbrance rules sit only in this bar's hover titles, so a "?" peeks them on touch
      EN.ui.ruleChip("sk-load", { title: "Encumbrance & Load" })
    ]);
    // the dropped log, under LOAD: each row is a unit Packed It still counts; PICK UP brings it back
    var dropLog = (enc.droppedItems || []).length ? el("div", { dataset: { invDroppedList: "1" }, style: { display: "flex", flexDirection: "column", gap: "3px", margin: "-4px 0 10px", padding: "6px 10px", border: "1px dashed var(--border)", borderRadius: "4px" } },
      [el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em" }, text: "DROPPED (PACKED IT STILL COUNTS THEM)" })].concat(enc.droppedItems.map(function (di) {
        var row = (ch.loadDropped || [])[di.index];
        return el("div.row", { dataset: { invDroppedRow: di.name }, style: { gap: "8px", alignItems: "center", fontSize: "11.5px" } }, [
          el("span", { style: { flex: "1" }, text: di.name }),
          el("span.mono", { style: { color: "var(--text3)" }, text: "Load " + di.load }),
          droppedRowPickable(ch, row) ? el("button.btn.sm", { dataset: { invPickUp: String(di.index) }, title: "Pick it back up: it returns Carried, and Packed It still counts it once", style: { fontSize: "9px" },
            onclick: function () { pickUpDropped(di.index); } }, "PICK UP") : null,
          el("button.btn.sm", { title: "Undo this row: it stops counting toward Packed It", style: { fontSize: "9px", padding: "0 5px" },
            onclick: function () { store.update(function (c) { if (Array.isArray(c.loadDropped)) c.loadDropped.splice(di.index, 1); }); } }, "\u2715")
        ]);
      }))) : null;
    if (!entries.length) {
      return [EN.ui.panel("Stash", "0 ENTRIES", (dropLog && enc.enabled ? [loadBar, dropLog] : []).concat([el("p.help", { style: { margin: 0 }, text: "Empty. The Undercut is open; it's always open." })]), { corners: true })];
    }
    // group entries by category, keep the fixed order
    var groups = {};
    entries.forEach(function (e) {
      var it = findItem(e.name);
      var cat = stashCategory(it);
      (groups[cat] = groups[cat] || []).push({ e: e, it: it });
    });
    var catNames = STASH_CATS.filter(function (c) { return groups[c]; });
    var allOpen = catNames.every(function (c) { return _stashOpen[c] !== false; });
    var controls = el("div.row.wrap", { style: { gap: "8px", alignItems: "center", marginBottom: "4px" } }, [
      el("button.btn.sm", { title: allOpen ? "Collapse every category" : "Expand every category",
        onclick: function () { var target = !allOpen; catNames.forEach(function (c) { _stashOpen[c] = target; }); EN.app.render(); } },
        allOpen ? "▾ COLLAPSE ALL" : "▸ EXPAND ALL"),
      el("span.help", { style: { margin: 0, fontSize: "10.5px" }, text: "Sorted by category. Set each item's loadout status (carried, worn, racked, concealed) right on its card." })
    ]);
    if (!enc.enabled) { loadBar = null; dropLog = null; }   // Encumbrance is off (Settings, Optional Rules)
    var body = [loadBar, dropLog, controls].filter(Boolean);
    catNames.forEach(function (cat) {
      var list = groups[cat];
      var open = _stashOpen[cat] !== false;
      body.push(el("div.section-title.clickable", {
        title: open ? "Collapse " + cat : "Expand " + cat,
        onclick: function () { _stashOpen[cat] = !open; EN.app.render(); } }, [
        document.createTextNode(cat),
        el("span.collapse-caret", { text: open ? "▾" : "▸" }),
        el("span.mono", { style: { fontSize: "10px", color: "var(--text3)" }, text: "(" + list.length + ")" }),
        el("span.line")
      ]));
      if (open) list.forEach(function (x) {
        if (x.it) { body.push(itemCard(x.it, ch, "stash", x.e)); return; }
        // unknown / custom item (incl. #GRID rigs), minimal row with its Load
        var e = x.e;
        var ld = EN.engine.itemLoad ? EN.engine.itemLoad(e.name, { worn: EN.engine.isWornEntry ? EN.engine.isWornEntry(ch, e) : false }) : 0;
        body.push(el("div.feature", null, [
          el("h4", null, [el("span", null, [document.createTextNode(e.name), loadCtrl(ch, e, ld, false)]),
            el("span.mono", { style: { color: "var(--text3)", fontSize: "13px" }, text: "×" + e.qty })]),
          el("div.row", { style: { gap: "6px", marginTop: "4px", justifyContent: "flex-end" } }, [
            carryCtrl(ch, null, e),
            el("button.btn.sm", { onclick: function () { drop(entryKey(e)); } }, "DROP")
          ])
        ]));
      });
    });
    return [EN.ui.panel("Stash", entries.length + " ENTRIES", body, { corners: true })];
  }

  /* ---- Chrome tab: body silhouette + Chrome-Tax heat map, installed list, Open Architecture ---- */
  function heatColor(spv) { return spv <= 0 ? "#2a3446" : spv <= 2 ? "#00e5ff" : spv <= 4 ? "#ffcf5c" : spv <= 6 ? "#ff6b35" : "#ff4d5e"; }
  var THRESH_COLOR = ["#34465f", "#ffcf5c", "#ff6b35", "#ff6b35", "#ff4d5e", "#ff4d5e"];
  // Enhancement Bonus scaled by tier (+1 Brandware, +2 Blackware, none at Streetware); null = no bonus shown.
  // The tier rule lives in the engine (cyberEnhAmount), where the attribute fold reads it too.
  function enhScaled(cw) { return ENG().cyberEnhLabel(cw); }

  // The silhouette SVG sits in the BACKGROUND; the heat markers ride on a
  // transparent SVG overlay in the FOREGROUND, aligned to the same 854x1972 space.
  var SIL_W = 825, SIL_H = 1970;
  function silhouetteBody(installed, tax) {
    var CW = EN.cyberware || { zones: {} };
    var points = {};
    installed.forEach(function (cw) {
      var z = CW.zones[cw.zone] || CW.zones.Hardware || { at: { x: SIL_W / 2, y: SIL_H / 2 } };
      var p = (z.sided && cw.side === "L") ? z.left : (z.sided && cw.side === "R") ? z.right : z.at;
      var key = cw.zone + (z.sided && cw.side ? cw.side : "");
      if (!points[key]) points[key] = { x: p.x, y: p.y, sp: 0, zone: cw.zone, side: (z.sided ? cw.side : null), n: 0 };
      points[key].sp += (cw.sp || 0); points[key].n += 1;
    });
    var blobs = "", labels = "";
    Object.keys(points).forEach(function (k) {
      var pt = points[k], r = 50 + Math.min(80, pt.sp * 14), col = heatColor(pt.sp);
      blobs += '<circle cx="' + pt.x + '" cy="' + pt.y + '" r="' + r + '" fill="' + col + '" opacity="0.38" filter="url(#chsoft)"/>' +
               '<circle cx="' + pt.x + '" cy="' + pt.y + '" r="11" fill="' + col + '"/>';
      // readable chip: rounded panel behind a zone line + an SP/count line, offset to the nearer side
      /* The two lines go into the SVG string below as text (EN.ui.svgText), never as markup. A piece
         of chrome's zone, side and Static are read off the record, and a Freelancer's file imported by
         hand can hold an <img onerror> in any of them: it used to leave its <text> and run. Everything
         else joined here is a catalogue coordinate, a computed number or one of the fixed colours. */
      var zoneTxt = pt.zone.toUpperCase() + (pt.side ? " " + pt.side : "");
      var spTxt = pt.sp + " SP · " + pt.n + (pt.n === 1 ? " pc" : " pcs");
      var pad = 16, w = Math.max(zoneTxt.length * 18, spTxt.length * 15.5) + pad * 2, h = 66, gap = 22;
      var leftSide = pt.x < SIL_W / 2;
      var cx = leftSide ? (pt.x - gap - w) : (pt.x + gap), cy = pt.y - h / 2, tx = cx + pad;
      var nearX = leftSide ? (cx + w) : cx;
      labels += '<line x1="' + pt.x + '" y1="' + pt.y + '" x2="' + nearX + '" y2="' + pt.y + '" stroke="' + col + '" stroke-width="2" opacity="0.5"/>' +
        '<rect x="' + cx + '" y="' + cy + '" width="' + w + '" height="' + h + '" rx="11" fill="rgba(8,12,18,0.84)" stroke="' + col + '" stroke-width="1.5"/>' +
        '<text x="' + tx + '" y="' + (cy + 28) + '" fill="' + col + '" font-size="30" font-weight="bold" font-family="monospace">' + EN.ui.svgText(zoneTxt) + '</text>' +
        '<text x="' + tx + '" y="' + (cy + 55) + '" fill="#9fb3c8" font-size="26" font-family="monospace">' + EN.ui.svgText(spTxt) + '</text>';
    });
    var aura = THRESH_COLOR[Math.min(5, tax.index)] || "#34465f";
    var overlay = '<svg viewBox="0 0 ' + SIL_W + ' ' + SIL_H + '" preserveAspectRatio="xMidYMid meet" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><filter id="chsoft" x="-70%" y="-70%" width="240%" height="240%"><feGaussianBlur stdDeviation="22"/></filter></defs>' + blobs + labels + '</svg>';
    var bg = '<img src="img/silhouette.svg" alt="body silhouette" style="width:100%;display:block;filter:drop-shadow(0 0 8px ' + aura + ')" onerror="this.style.visibility=\'hidden\'"/>';
    return '<div style="position:relative;width:100%;max-width:225px;margin:0 auto">' + bg + overlay + '</div>';
  }

  function chromeView(ch) {
    var eng = EN.engine, R = EN.rules, CW = EN.cyberware || { zones: {}, items: [] };
    var d = eng.derive(ch);
    var installed = eng.installedCyberware(ch);
    var tax = d.chromeTax || { total: 0, index: 0, name: "Safe Capacity", resDiePenalty: 0, fpPenalty: 0, effects: [] };
    var taxColor = THRESH_COLOR[Math.min(5, tax.index)] || "var(--text2)";

    /* --- frame panel: silhouette + whole-body Chrome-Tax gauge --- */
    // vertical gauge: one segment per Static Point, colored across the threshold bands,
    // with Tn ticks at each threshold boundary. Chrome Tax is a single whole-body total.
    var GAUGE_MAX = 12;
    function bandTick(i) { return (i === 3) ? "T1" : (i === 5) ? "T2" : (i === 7) ? "T3" : (i === 9) ? "T4" : (i === 11) ? "T5" : ""; }
    var gaugeRows = [];
    for (var gi = GAUGE_MAX; gi >= 1; gi--) {
      (function (i) {
        var lit = i <= tax.total, col = heatColor(i), tick = bandTick(i);
        gaugeRows.push(el("div.row", { style: { gap: "5px", alignItems: "center", height: "11px" } }, [
          el("div", { title: i + " SP", style: { width: "38px", height: "100%", borderRadius: "2px",
            background: lit ? col : "rgba(120,140,170,.10)", boxShadow: lit ? "0 0 5px " + col : "none",
            border: (lit && i === tax.total) ? "1px solid var(--text)" : "none" } }),
          el("span.mono", { style: { fontSize: "8.5px", width: "16px", color: tick ? (i <= tax.total ? heatColor(i) : "var(--text4)") : "transparent" }, text: tick || "·" })
        ]));
      })(gi);
    }
    var gauge = el("div", { title: "Chrome Tax, total Static across the whole body, not per zone", style: { display: "flex", flexDirection: "column", gap: "2px" } }, gaugeRows);
    var scaleLegend = ["1-2", "3-4", "5-6", "7+"].map(function (lbl, i) {
      var col = [heatColor(1), heatColor(3), heatColor(5), heatColor(7)][i];
      return el("span.row", { style: { gap: "4px", alignItems: "center" } }, [
        el("span", { style: { width: "10px", height: "10px", borderRadius: "50%", background: col, display: "inline-block" } }),
        el("span.mono", { style: { fontSize: "9.5px", color: "var(--text3)" }, text: lbl })
      ]);
    });
    var taxText = el("div", { style: { display: "flex", flexDirection: "column", gap: "8px", flex: 1, minWidth: 0 } }, [
      el("div", null, [
        el("div.mono", { style: { fontSize: "40px", color: taxColor, lineHeight: 1 }, text: String(tax.total) }),
        el("div.mono", { style: { fontSize: "10px", color: "var(--text3)", letterSpacing: ".1em" }, text: "TOTAL STATIC · FULL BODY" })
      ]),
      el("div", null, [
        el("div", { style: { fontFamily: "var(--disp)", fontSize: "14px", letterSpacing: ".06em", color: taxColor }, text: "T" + tax.index + " · " + tax.name }),
        tax.resDiePenalty > 0
          ? el("div.mono", { style: { fontSize: "11px", color: "var(--text2)", marginTop: "2px" }, dataset: { chromeHeld: tax.held ? "1" : "0" }, text: "−" + tax.resDiePenalty + (tax.resDiePenalty === 1 ? " Resilience Die" : " Resilience Dice") + " · −" + tax.fpPenalty + " max FP" + (tax.held ? " · restored on Long Rest" : "") })
          : el("div.mono", { style: { fontSize: "11px", color: "var(--success)", marginTop: "2px" }, text: "Safe capacity, no penalty" })
      ]),
      (tax.effects && tax.effects.length) ? el("ul", { style: { margin: "2px 0 0", paddingLeft: "16px", color: "var(--text3)", fontSize: "11.5px", lineHeight: 1.5 } },
        tax.effects.map(function (e) { return el("li", { text: e }); })) : null,
      el("div", { style: { marginTop: "2px" } }, [
        el("div.mono", { style: { fontSize: "9.5px", color: "var(--text3)", letterSpacing: ".1em", marginBottom: "3px" }, text: "STATIC SCALE (SP)" }),
        el("div.row.wrap", { style: { gap: "10px" } }, scaleLegend)
      ])
    ]);
    // the gauge and its readout; the boxes it costs (Resilience Dice, the Reservoir) go under it, once they are built below
    var taxReadout = el("div.chrome-tax", { style: { display: "flex", flexDirection: "column", gap: "12px", minWidth: 0 } }, [
      el("div", { style: { display: "flex", gap: "16px", alignItems: "flex-start" } }, [gauge, taxText])]);
    var frameGrid = el("div.chrome-frame", { style: { display: "grid", gridTemplateColumns: "minmax(150px, 0.85fr) minmax(240px, 1.15fr)", gap: "16px", alignItems: "center" } }, [
      el("div", { html: silhouetteBody(installed, tax) }),
      taxReadout
    ]);
    /* --- small Attribute Matrix (bar view) + Resilience / Flow impact boxes --- */
    var ATTR_GRAD = "linear-gradient(90deg, #ff2e88 0%, #8b3dff 55%, #00b3ff 100%)";
    function attrTier(score) {
      if (score >= 20) return { label: "Peak", color: "var(--accent)", icon: "○ " };
      if (score >= 16) return { label: "Exceptional", color: "#7b5cff" };
      if (score >= 12) return { label: "Capable", color: "#4f9dff" };
      if (score >= 10) return { label: "Baseline", color: "var(--flow)" };
      if (score >= 8) return { label: "Weak", color: "#ff4f8a" };
      return { label: "Impaired", color: "var(--danger)" };
    }
    var attrRows = (R.attributes || []).map(function (a) {
      var A = d.attributes[a.key], sc = A.score, mod = A.mod, cb = A.cyberBonus || 0, t = attrTier(sc), pct = Math.max(4, Math.min(100, sc / 20 * 100));
      return el("div", { title: a.name + " " + sc + " · " + eng.fmtMod(mod) + (cb ? " (includes +" + cb + " from chrome)" : ""), style: { display: "grid", gridTemplateColumns: "50px 1fr 30px", columnGap: "8px", alignItems: "center", padding: "2px 0" } }, [
        el("span", { style: { fontWeight: 600, fontSize: "11px" }, text: a.name }),
        el("div", null, [
          el("div", { style: { height: "8px", background: "var(--bg1)", border: "1px solid var(--border)", borderRadius: "4px", overflow: "hidden" } },
            [el("div", { style: { width: pct + "%", height: "100%", background: ATTR_GRAD } })]),
          el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline" } }, [
            el("span", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".1em", color: t.color }, text: (t.icon || "") + t.label }),
            el("span", null, [
              cb ? el("span.mono", { style: { fontSize: "8.5px", color: "var(--accent)", marginRight: "3px" }, title: "+" + cb + " from installed chrome", text: "◆+" + cb }) : null,
              el("span.mono", { style: { fontSize: "9px", color: "var(--text3)" }, text: String(sc) })
            ])
          ])
        ]),
        el("span.mono", { style: { fontSize: "13px", color: cb ? "var(--accent)" : "var(--accent)", textAlign: "right" }, text: eng.fmtMod(mod) })
      ]);
    });
    var attrMatrix = el("div", null, [
      el("div.mono", { style: { fontSize: "9.5px", letterSpacing: ".12em", color: "var(--text3)", marginBottom: "5px" }, text: "ATTRIBUTE MATRIX" }),
      el("div", null, attrRows)
    ]);
    // rule: an optional Codex anchor for a "?" chip beside the label
    function impactBox(label, current, total, penalty, col, rule) {
      var chip = rule ? EN.ui.ruleChip(rule.anchor, { title: rule.title }) : null;
      return el("div", { style: { padding: "9px 12px", border: "1px solid var(--border)", borderRadius: "4px", background: "var(--bg1)" } }, [
        el("div.mono", { style: { fontSize: "9.5px", letterSpacing: ".1em", color: "var(--text3)" } }, [document.createTextNode(label), chip]),
        el("div", { style: { display: "flex", alignItems: "baseline", gap: "5px", marginTop: "3px" } }, [
          el("div.mono", { style: { fontSize: "26px", lineHeight: 1, color: penalty > 0 ? col : "var(--text)" }, text: String(current) }),
          el("div.mono", { style: { fontSize: "13px", color: "var(--text3)" }, text: "/ " + total })
        ]),
        el("div.mono", { style: { fontSize: "10px", marginTop: "3px", color: penalty > 0 ? "var(--danger)" : "var(--success)" }, text: penalty > 0 ? "−" + penalty + (tax.held ? " · restored on Long Rest" : " · Chrome Tax (T" + tax.index + ")") : "no reduction" })
      ]);
    }
    var resBase = d.resilienceMax + tax.resDiePenalty;
    var boxes = [impactBox("RESILIENCE DICE", d.resilienceMax, resBase, tax.resDiePenalty, taxColor, { anchor: "rc-resilience", title: "Resilience Dice" })];
    if (d.flow) boxes.push(impactBox("FLOW RESERVOIR (FP)", d.flow.max, d.flow.max + tax.fpPenalty, tax.fpPenalty, taxColor));
    /* What the Chrome Tax costs sits directly under the Static gauge (19 Nov 2026, the author's call): Resilience Dice, and the
       Reservoir for whoever has one, side by side while they fit. The Attribute Matrix has the row under the frame to itself. */
    taxReadout.appendChild(el("div.chrome-cost", { dataset: { chromeCost: "1" }, style: { display: "flex", flexWrap: "wrap", gap: "10px" } },
      boxes.map(function (b) { b.style.flex = "1 1 150px"; b.style.minWidth = "0"; return b; })));
    var statsRow = el("div.chrome-stats", { style: { marginTop: "12px", paddingTop: "12px", borderTop: "1px solid var(--border)" } }, [attrMatrix]);

    var framePanel = EN.ui.panel("Cybernetic Frame", "BIOMETRIC OVERLAY · CHROME TAX", [
      frameGrid,
      statsRow,
      el("p.help", { style: { margin: "10px 0 0", color: "var(--text4)" } }, [
        document.createTextNode("The gauge is your whole-body "),
        EN.ui.ruleLink("gr-chrome/the-chrome-tax", "Chrome Tax"),
        document.createTextNode(" (Total Static → Threshold). Silhouette dots mark where each implant sits; species / gender / lineage variants come later.")
      ])
    ], { corners: true });

    /* --- Chrome panel: Chrome Stash (owned, uninstalled) | Installed Chrome --- */
    var tierChipColor = function (t) { return t === "Blackware" ? "var(--danger)" : t === "Brandware" ? "var(--accent)" : t === "Prototype" ? "var(--flow)" : "var(--text3)"; };
    // the implant's catalog "Prerequisite For" spec line ("" when it has none)
    function cyberPrereq(cw) { var d = ENG().cyberDef ? ENG().cyberDef(cw) : null; return (d && d.prereqFor) || ""; }
    /* Which book prints an implant (19 Nov 2026, the author's call: in place of the TOOLKIT chip, the book is named at the foot
       of the implant's rules). The Handbook prints an implant as "<Tier> <Implant>"; one it does not print at this tier is the
       Game Master's Toolkit's (data/launch.js isToolkit). A custom piece from an old save names no book. */
    function cyberSource(cw) {
      if (!cw || cw.custom || !cw.key) return "";
      var L = EN.launch;
      if (!L || !L.isToolkit) return "";
      return (L.isToolkit("cyberware", cw.key) || (cw.tier && L.isToolkit("cyberTier", cw.tier))) ? "Game Master's Toolkit" : "Player's Handbook";
    }
    /* ONE IMPLANT, as a card (19 Nov 2026, the author's call: "the whole card to look more organized"). Three rows:
         the name (a press opens its rules) and where it is, INSTALLED or STASHED;
         its spec, label and value: Tier (a Codex link), Static, Zone, and the Enhancement Bonus when it has one;
         the actions along the foot: INSTALL or REPLACE and DROP for a stashed piece, the side and UNINSTALL for an installed one.
       Opened, the rules sit between the spec and the foot, with the book that prints it at the bottom. */
    function cyberRow(cw, idx, where) {
      var aRule = cyberAnatomyRule(cw.key);
      var sided = !!cw.sided && !(aRule && aRule.pair), oid = where + "-cw-" + idx, open = !!_open[oid];
      var overLimit = where === "installed" ? cyberOverLimit(installed, cw) : "";
      var plan = where === "stash" ? cyberAnatomyPlan(installed, cw) : {};
      // the row's rules lines link their Codex terms (D8): one set of options per row, so a term links once
      var lo = { conditions: true, used: {} };
      var conflict = where === "installed"
        ? cyberInstallBlock(installed.filter(function (x) { return x !== cw; }), cw) : "";
      function kv(label, value, col, tip) {
        return el("span.cw-kv", { title: tip || "" }, [el("i", { text: label }), typeof value === "string" ? el("b", { style: col ? { color: col } : null, text: value }) : value]);
      }
      var tierTip = cw.tier ? ((EN.cyberware || {}).qualityTiers || {})[cw.tier] || "" : "";
      var enh = enhScaled(cw);
      var spec = [
        // the quality tier is a rule, so it peeks the Codex entry on a tap (the title stays for hover)
        cw.tier ? kv("Tier", el("b", { style: { color: tierChipColor(cw.tier) } }, [tipLink("gr-chrome/" + slugOf(cw.tier), String(cw.tier), tierTip)]), null, tierTip) : null,
        kv("Static", (cw.sp || 0) + " SP", heatColor(cw.sp || 0), where === "installed" ? "Counts toward your Total Static" : "Adds to your Total Static once installed"),
        kv("Zone", cw.zone || "Hardware", "var(--accent)", "Interface Zone"),
        enh ? kv("Bonus", enh, "var(--gold)", where === "installed" ? "Enhancement Bonus, applied to your attributes" : "Enhancement Bonus, applies once installed") : null
      ];
      // a save from before the install guard can hold a banned pairing, or one from before the anatomy guard a third Cyberarm:
      // both are flagged, never auto-uninstalled
      var flags = [conflict ? tagChip("CONFLICT", "var(--danger)", conflict) : null, overLimit ? tagChip("OVER LIMIT", "var(--warn)", overLimit) : null].filter(Boolean);
      var acts = [];
      if (where === "stash") {
        // blocked (Crown with Engine, a second Crown, a third Cyberarm): disabled, the reason in its title; installFromStash refuses too.
        // a better version over a full slot is a REPLACE, naming what comes out
        var block = cyberInstallBlock(installed, cw) || plan.block || "";
        var swap = !block && plan.replace != null;
        acts.push(el("span.cw-grow"));
        acts.push(el("button.btn.sm.primary", { type: "button", disabled: !!block, dataset: Object.assign({ cw: "install" }, swap ? { cyberReplace: "1" } : {}),
          title: block || (swap ? "Install at a clinic, replacing your " + plan.out.name + cyberSideTag(plan.out) + ": it goes back to your Chrome Stash, and Static recalculates"
                                : "Install at a clinic; moves it to Installed Chrome and adds its SP to your Static"),
          onclick: function (e) { e.stopPropagation(); installFromStash(idx); } }, swap ? "\u21c4 REPLACE" : "\u29c9 INSTALL"));
        // dropping it is for good, so it asks first
        var drop = EN.ui.armButton("cwdrop:" + idx + ":" + (cw.key || cw.name), { label: "DROP", armedLabel: "SURE? IT'S GONE", title: "Throw this implant away. It is not kept anywhere else.",
          onConfirm: function () { dropStash(idx); } });
        drop.classList.add("ghost"); drop.setAttribute("data-cw", "drop");
        acts.push(drop);
      } else {
        if (sided) acts.push(el("span.cw-side", null, [el("i", { text: "Side" })].concat(["L", "R"].map(function (s) {
          return el("button.btn.sm" + (cw.side === s ? ".primary" : ""), { type: "button", title: s === "L" ? "Installed on the left" : "Installed on the right", dataset: { cwSide: s },
            onclick: function (e) { e.stopPropagation(); store.update(function (c) { if (c.cyberware[idx]) c.cyberware[idx].side = s; }); } }, s);
        }))));
        acts.push(el("span.cw-grow"));
        acts.push(el("button.btn.sm.ghost.cw-out", { type: "button", dataset: { cw: "uninstall" }, title: "Uninstall it: it goes back to your Chrome Stash, and its SP comes off your Static",
          onclick: function (e) { e.stopPropagation(); uninstallToStash(idx); } }, "\u23cf UNINSTALL"));
      }
      var details = !open ? [] : [
        ENG().cyberEffect(cw) ? rulesLine({ margin: "0", color: "var(--accent)" }, null, null, ENG().cyberEffect(cw), lo) : null,
        // the spec line "Prerequisite For:", read live from the catalog like the Effect (a saved implant carries no catalog prose)
        cyberPrereq(cw) ? rulesLine({ margin: "0" }, "Prerequisite For", "var(--flow)", cyberPrereq(cw), lo) : null,
        // ...and what THIS tier changes about it
        ENG().cyberTierNote && ENG().cyberTierNote(cw.key, cw.tier) ? rulesLine({ margin: "0", color: "var(--gold)" }, null, null, ENG().cyberTierNote(cw.key, cw.tier), lo) : null,
        ENG().cyberDesc(cw) ? EN.ui.ruleText(el("p", { style: { margin: "0" } }), ENG().cyberDesc(cw), lo) : null,
        cyberSource(cw) ? el("p.cw-src", { dataset: { cwSource: cyberSource(cw) }, text: "Source: " + cyberSource(cw) }) : null
      ].filter(Boolean);
      var installedHere = where === "installed";
      return el("div.feature.cw-card", { dataset: { cw: where, cwKey: cw.key || "" }, style: { borderLeftColor: installedHere ? heatColor(cw.sp || 0) : "var(--border2)" } }, [
        // the card's heading: a press anywhere on it opens or closes the rules (the name is the keyboard's way in)
        el("h4.cw-top", { onclick: function () { _open[oid] = !open; EN.app.render(); } }, [
          el("span.cw-name", { role: "button", tabindex: "0", "aria-expanded": open ? "true" : "false", title: open ? "Hide its rules" : "Show its rules",
            onkeydown: function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); _open[oid] = !open; EN.app.render(); } } },
            // the name and its caret, as every card in the app draws them (EN.ui.nameCaret)
            [el("b", null, EN.ui.nameCaret(cw.name + cyberSideTag(cw), open))]),
          flags.length ? el("span.cw-grow") : null].concat(flags).concat([
          el("span.cw-state" + (installedHere ? ".on" : ""), { title: installedHere ? "Installed: it counts toward your Static" : "In your Chrome Stash, not yet installed" }, installedHere ? "\u25cf INSTALLED" : "STASHED")
        ])),
        el("div.cw-spec", null, spec.filter(Boolean)),
        // the swap, spelled out on the card so the player sees what comes out before they install
        where === "stash" && plan.replace != null && !cyberInstallBlock(installed, cw)
          ? el("p.help", { dataset: { cyberSwap: "1" }, style: { margin: "0", color: "var(--warn)" },
              text: "Replaces your " + plan.out.name + cyberSideTag(plan.out) + " (" + (plan.out.sp || 0) + " SP), which goes back to your Chrome Stash. Total Static " +
                    (tax.total || 0) + " \u2192 " + ((tax.total || 0) - (plan.out.sp || 0) + (cw.sp || 0)) + " SP." })
          : null,
        details.length ? el("div.cw-rules", null, details) : null,
        el("div.cw-foot", null, acts)
      ]);
    }
    // one list: INSTALLED pieces float to the top, auto-sorted by Zone → Tier; STASHED pieces follow
    var ZONE_ORD = { Neural: 0, Core: 1, Integument: 2, Arms: 3, Legs: 4, Hardware: 5 };
    var TIER_ORD = { Streetware: 0, Brandware: 1, Blackware: 2, Prototype: 3 };
    function ord(map, key, fallback) { var v = map[key]; return v === undefined ? fallback : v; }
    var stash = ch.cyberStash || [];
    var installedSorted = installed.map(function (cw, i) { return { cw: cw, idx: i }; }).sort(function (a, b) {
      var dz = ord(ZONE_ORD, a.cw.zone, 9) - ord(ZONE_ORD, b.cw.zone, 9);
      return dz !== 0 ? dz : (ord(TIER_ORD, a.cw.tier, 8) - ord(TIER_ORD, b.cw.tier, 8));
    });
    var chromeRows = installedSorted.map(function (o) { return cyberRow(o.cw, o.idx, "installed"); })
      .concat(stash.map(function (cw, i) { return cyberRow(cw, i, "stash"); }));
    if (!chromeRows.length) chromeRows = [el("p.help", { style: { margin: 0 }, text: "Empty. Buy chrome from the gray-market Cybernetics panel; it lands here, then hit INSTALL to bring it online." })];
    var stashPanel = EN.ui.panel("Chrome", installed.length + " INSTALLED · " + stash.length + " STASHED · " + tax.total + " SP",
      chromeRows, { corners: true });
    stashPanel.classList.add("chrome-list");
    framePanel.classList.add("chrome-frame-panel");

    /* The frame and the Chrome list side by side where the page is wide enough, the list under the frame where it is not
       (19 Nov 2026, the author's call). A wrapping row, so it follows the page's own width on every skin (css/theme.css .chrome-cols). */
    var cols = el("div.chrome-cols", { dataset: { chromeCols: "1" } }, [framePanel, stashPanel]);

    /* --- Open Architecture, only for NextGen-lineage characters --- */
    var blocks = [cols];
    if (ch.lineage === "nextgen") { var oaPanel = chromeOAPanel(ch); if (oaPanel) blocks.push(oaPanel); }
    return blocks;
  }

  function chromeOAPanel(ch) {
    var eng = EN.engine, R = EN.rules, oa = R && R.openArchitecture;
    if (!oa) return null;
    var owned = eng.activeLineageFeatures(ch);
    var hasOA = owned.indexOf("Open Architecture") !== -1;
    var bases = eng.installedCyberBases(ch);
    function comboHasChrome(cyberStr) { var opts = cyberStr.split(/\s+or\s+/); return bases.some(function (b) { return b === cyberStr || opts.indexOf(b) !== -1; }); }
    var rows = oa.combos.map(function (combo) {
      var hasFeat = owned.indexOf(combo.feature) !== -1, hasChrome = comboHasChrome(combo.cyberware), integrated = hasOA && hasFeat && hasChrome;
      var oid = "coa-" + combo.key, open = !!_open[oid];
      return el("div", { style: { borderBottom: "1px solid rgba(35,48,68,.5)", borderLeft: integrated ? "2px solid var(--gold)" : "2px solid transparent" } }, [
        el("div.row.wrap", { style: { gap: "8px", alignItems: "center", cursor: "pointer", padding: "7px 4px" }, onclick: function () { _open[oid] = !open; EN.app.render(); } }, [
          el("span", { style: { flex: 1, minWidth: "150px", fontWeight: 600, color: integrated ? "var(--gold)" : "var(--text)" } },
            EN.ui.nameCaret(combo.feature + " + " + combo.cyberware, open)),
          tagChip(hasFeat ? "FEATURE ✓" : "NO FEATURE", hasFeat ? "var(--success)" : "var(--text3)"),
          tagChip(hasChrome ? "CHROME ✓" : "NO CHROME", hasChrome ? "var(--accent)" : "var(--text3)"),
          integrated ? tagChip("● INTEGRATED", "var(--gold)") : null
        ]),
        open ? el("p", { style: { padding: "0 4px 9px", margin: 0, color: "var(--text2)", fontSize: "13px", lineHeight: 1.45 }, text: combo.text }) : null
      ]);
    });
    return EN.ui.panel("Open Architecture", hasOA ? "NEXTGEN INTEGRATION · ACTIVE" : "REQUIRES THE OPEN ARCHITECTURE EVOLUTION", [
      el("p.help", { style: { margin: "0 0 6px" }, text: oa.rule || oa.intro }),
      !hasOA ? el("p.help", { style: { margin: "0 0 8px", color: "var(--warn)" }, text: "You don't have the Open Architecture lineage evolution yet; pairings stay inert until you do." }) : null,
      el("div", null, rows)
    ], { corners: true });
  }

  /* THE MARKET'S SHELVES (P4, 15 Nov 2026): every listing by major type and section, with the Toolkit hold applied, so a
     second screen stocks the same shelves. [{ key, title, short, codex, intro, subs: [{ label, intro, items, byTier }] }].
     Lifted whole from marketView. */
  function marketCatsFor(ch) {
    var g = EN.gearCatalog || {};
    var melee = (g.melee && g.melee.items) || [];
    var ranged = (g.ranged && g.ranged.items) || [];
    var sig = (g.signature && g.signature.items) || [];
    var sigMun = (g.signature && g.signature.munitions) || [];
    var ammo = (g.ammo && g.ammo.items) || [];
    var armorItems = (g.armor && g.armor.items) || [];
    /* ---- major-type categories → one collapsible panel each ---- */
    var ri = (g.ranged && g.ranged.groupIntros) || {};
    var si = (g.signature && g.signature.groupIntros) || {};
    var byGroup = function (list, grp) { return list.filter(function (i) { return i.group === grp; }); };
    var byKind = function (list, k) { return list.filter(function (i) { return i.kind === k; }); };
    var ai0 = (g.ammo && g.ammo.groupIntros) || {};
    /* `codex` is the rules entry each category is played by: its header carries a "?" chip that
       peeks it (nothing when the Codex is missing). */
    var cats = [
      { key: "melee", title: "Melee Weapons", short: "MELEE", codex: "gr-weapons/weapon-save-dc-melee", intro: g.melee && g.melee.saveDcNote, subs: [
        { label: "Simple", intro: g.melee && g.melee.simpleIntro, items: byGroup(melee, "Simple") },
        { label: "Martial", intro: g.melee && g.melee.martialIntro, items: byGroup(melee, "Martial") }
      ] },
      { key: "ranged", title: "Ranged Weapons", short: "RANGED", codex: "gr-weapons", subs: [
        { label: "Sidearms", intro: ri["Sidearm"], items: byGroup(ranged, "Sidearm") },
        { label: "Longarms", intro: ri["Longarm"], items: byGroup(ranged, "Longarm") },
        { label: "Heavy Weapons", intro: ri["Heavy"], items: byGroup(ranged, "Heavy") },
        { label: "Explosive Launchers", intro: ri["Launcher"], items: byGroup(ranged, "Launcher") },
        { label: "Thrown Weapons", intro: ri["Thrown"], items: byGroup(ranged, "Thrown") },
        { label: "Bowfire", intro: ri["Bowfire"], items: byGroup(ranged, "Bowfire") }
      ] },
      { key: "signature", title: "Signature Weapons", short: "SIGNATURE", codex: "gr-weapons/using-a-signature-weapon", intro: g.signature && g.signature.intro, subs: [
        { label: "Signature · Melee", intro: si.melee, items: byKind(sig, "melee") },
        { label: "Signature · Ranged", intro: si.ranged, items: byKind(sig, "ranged") },
        { label: "Signature Munitions", intro: g.signature && g.signature.munitionsIntro, items: sigMun }
      ] },
      { key: "ammo", title: "Ammunition", short: "AMMO", codex: "gr-weapons/tracking-ammunition", intro: g.ranged && g.ranged.saveDcNote, subs: [
        // the group lines live in data/gear_ranged.js (ammo.groupIntros), where the Codex reads them too
        { label: "Standard · Plentiful", intro: ai0["Plentiful"], items: byGroup(ammo, "Plentiful") },
        { label: "Standard · Counted", intro: ai0["Counted"], items: byGroup(ammo, "Counted") },
        { label: "Specialty", intro: ai0["Specialty"], items: byGroup(ammo, "Specialty") },
        { label: "Launcher Shells", intro: ai0["Launcher Shell"], items: byGroup(ammo, "Launcher Shell") },
        { label: "Mystech", intro: (EN.gearCatalog.ammo && EN.gearCatalog.ammo.mystechNote) || "", items: byGroup(ammo, "Mystech") }
      ] }
    ];
    if (VEH().length) {
      var V = EN.vehicles;
      cats.push({ key: "vehicles", title: "Vehicles", short: "VEHICLES", codex: "ref-vehicles", intro: V.intro, subs: [
        { label: "Buy Outright", intro: "List price is twenty weeks of upkeep. " + (V.unlisted || ""),
          items: VEH().map(vehicleAsItem) },
        { label: "Corporate Lease", intro: (V.acquisition || []).filter(function (a) { return a.mode === "Leased"; })
            .map(function (a) { return a.note; }).join(" "),
          items: VEH().map(vehicleLeaseAsItem) },
        { label: "Vehicle Mods", intro: (V.modRules || []).join(" "), items: vehicleModItems() }
      ] });
    }
    if (g.armor && armorItems.length) {
      var ai = g.armor.groupIntros || {};
      cats.push({ key: "armor", title: "Armor & Defensive Gear", short: "ARMOR", codex: "gr-armor", intro: g.armor.intro, subs: [
        { label: "Light Armor", intro: ai["Light Armor"], items: byGroup(armorItems, "Light Armor") },
        { label: "Medium Armor", intro: ai["Medium Armor"], items: byGroup(armorItems, "Medium Armor") },
        { label: "Heavy Armor", intro: ai["Heavy Armor"], items: byGroup(armorItems, "Heavy Armor") },
        { label: "Powered Exoframes", intro: ai["Powered Exoframe"], items: byGroup(armorItems, "Powered Exoframe") },
        { label: "Mystech Armor", intro: ai["Mystech Armor"], items: byGroup(armorItems, "Mystech Armor") },
        { label: "Physical Shields", intro: ai["Physical Shield"], items: byGroup(armorItems, "Physical Shield") },
        { label: "Warding Foci", intro: ai["Warding Focus"], items: byGroup(armorItems, "Warding Focus") }
      ] });
    }
    // Weapon Parts: Mods + Accessories for the Arms Table
    if (WP().parts && WP().parts.length) {
      var allParts = partItems();
      var slotOrder = (WP().slots || []).map(function (s) { return s.key; });
      var partsByCat = function (catKey) {
        return allParts.filter(function (p) { return p.partCategory === catKey; })
          .sort(function (a, b) { return (slotOrder.indexOf(a.partSlot) - slotOrder.indexOf(b.partSlot)) || a.name.localeCompare(b.name); });
      };
      cats.push({ key: "parts", title: "Mods & Accessories", short: "PARTS", codex: "gr-custom",
        intro: (WP().rules ? WP().rules.install + " " + WP().rules.legality : "") + " Buy a Part here, then install it from the Workbench (Arms Table).",
        subs: [
          { label: "Melee Parts", intro: "Edges, heads, cores, hilts, and locks worked into a melee weapon.", items: partsByCat("melee") },
          { label: "Firearm Parts", intro: "Optics, barrels, receivers, stocks, and muzzle gear. Bows also draw Targeting and Utility from here.", items: partsByCat("ranged") },
          { label: "Bowfire Parts", intro: "Limbs and cams for bows and crossbows.", items: partsByCat("bowfire") }
        ] });
    }
    // Armor Mods for the Impact Table
    if (AM().mods && AM().mods.length) {
      var allMods = armorModItems();
      var modsByCat = function (catKey) { return allMods.filter(function (m) { return m.modCategory === catKey; }); };
      cats.push({ key: "armormods", title: "Armor Mods", short: "ARMOR MODS", codex: "gr-custom/hosting-armor-mods",
        intro: (AM().intro ? AM().intro + " " : "") + (AM().rules ? AM().rules.host + " " + AM().rules.legality : "") + " Buy a mod here, then fit it from the Workbench (Impact Table).",
        subs: (AM().categories || []).map(function (cg) { return { label: cg.name, intro: cg.blurb, items: modsByCat(cg.key) }; })
      });
    }
    var T = g.tools;
    if (T && T.buckets) {
      var SHORT = { kits: "KITS", devices: "DEVICES", carry: "CARRY", consumables: "CONSUMABLES", identity: "IDENTITY", flow: "FLOW", rigs: "RIGS", ciphers: "CIPHERS" };
      T.buckets.forEach(function (bucket) {
        cats.push({ key: bucket.key, title: bucket.title, short: SHORT[bucket.key] || bucket.key.toUpperCase(), intro: bucket.intro,
          subs: (bucket.groups || []).map(function (grp) {
            return { label: grp.name, intro: grp.intro, items: (T.items || []).filter(function (i) { return i.bucket === bucket.key && i.group === grp.name; }) };
          }) });
      });
    }
    /* Cybernetics, tier variants per piece, grouped by Interface Zone. Installed
       chrome is hidden here (it moves to the Chrome tab). Buying installs it. */
    var CW = EN.cyberware;
    if (CW && CW.items) {
      var TIER_AVAIL = { Streetware: "Common", Brandware: "Uncommon", Blackware: "Rare", Prototype: "Rare" };
      var installedNames = (ch.cyberware || []).map(function (c) { return c.name || c; });
      var cyberSubs = ["Neural", "Core", "Integument", "Arms", "Legs", "Hardware"].map(function (zk) {
        var z = CW.zones[zk], listings = [];
        CW.items.filter(function (it) { return it.zone === zk; }).forEach(function (it) {
          (it.tiers || []).forEach(function (t) {
            var nm = t.tier === "Prototype" ? it.short + " (Prototype)" : t.tier + " " + it.short;
            // already installed → lives in Chrome tab, unless the anatomy has room for another (a second Cyberarm)
            var room = (function () { var r = cyberAnatomyRule(it.key); return r ? installedNames.filter(function (n) { return n === nm; }).length < r.max : false; })();
            if (installedNames.indexOf(nm) !== -1 && !room) return;
            listings.push({ name: nm, cyber: true, cyberKey: it.key, base: it.name, tier: t.tier,
              zone: it.zone, sp: t.sp, slots: t.slots || 0, sided: !!it.sided, mystech: !!it.mystech,
              enhancement: it.enhancement, price: t.price, legality: t.legality, availability: TIER_AVAIL[t.tier] || "Uncommon",
              desc: it.desc, effect: it.effect, prereqFor: it.prereqFor,
              activation: it.activation, limitation: it.limitation,
              drawback: it.drawback, synergy: it.synergy,
              tierNote: ENG().cyberTierNote ? ENG().cyberTierNote(it.key, t.tier) : "" });
          });
        });
        return { label: z.label, intro: z.blurb, items: listings, byTier: true };
      });
      cats.push({ key: "cybernetics", title: "Cybernetics", short: "CHROME", codex: "gr-chrome", intro: CW.intro, subs: cyberSubs });
    }

    /* ---- the Toolkit hold: gear the Handbook doesn't print leaves the listings, never the catalog ----
       A sub that empties (Mystech ammunition, Mystech Armor, Mystech Augments) is skipped
       below like any empty sub, and a category that empties (Signature Weapons) leaves the
       panel list and the TYPE filter with it. */
    cats.forEach(function (c) {
      c.subs.forEach(function (s) { s.items = (s.items || []).filter(function (it) { return !toolkitListing(it); }); });
    });
    cats = cats.filter(function (c) { return c.subs.some(function (s) { return s.items.length; }); });
    return cats;
  }
  function marketView(ch) {
    var g = EN.gearCatalog || {};
    var melee = (g.melee && g.melee.items) || [];
    var ranged = (g.ranged && g.ranged.items) || [];
    var sig = (g.signature && g.signature.items) || [];
    var sigMun = (g.signature && g.signature.munitions) || [];
    var ammo = (g.ammo && g.ammo.items) || [];
    var armorItems = (g.armor && g.armor.items) || [];
    var blocks = [];
    var BANNERS = {
      undercut: {
        title: "THE UNDERCUT", color: "var(--ember)", glow: "rgba(255,90,40,.05)",
        sub: "GRAY-MARKET UPLINK · LIST PRICE, NO PAPERWORK · NO RECEIPTS · NO NAMES",
        body: ["Every legitimate storefront charges for compliance, verification, and the privilege of being watched while you pay. The Undercut skips all of it and sells at list price. Cash up front. Don't ask for a receipt; asking for a receipt is how they find you."]
      },
      register: {
        title: "THE REGISTER", color: "var(--accent)", glow: "rgba(0,229,255,.05)",
        sub: "CERTIFIED SUPPLY · MANDATORY VERIFICATION · COMPLIANCE SURCHARGES · ALL SALES FINAL",
        body: ["All transactions include regulated district adjustments: compliance handling, #PRINT verification, licensing escrow, and scarcity-indexed pricing. Licensed and Restricted goods incur additional processing surcharges at point of sale.",
               "Thank you for shopping responsibly. Fees are non-negotiable. All sales final."]
      },
      surplus: {
        title: "GUILD SURPLUS", color: "var(--gold)", glow: "rgba(255,200,80,.05)",
        sub: "FREELANCERS GUILD · OVERSTOCK BINS · SALVAGE LOTS · MEMBERS' RATES",
        body: ["Job lots, recovered cargo, overstock nobody claimed, and salvage with the serial numbers conveniently worn off. Everything works, mostly. Everything runs about a third of book, roughly.",
               "Guild members only. Dues current? Dig in."]
      },
      fivefinger: {
        title: "FIVE-FINGER SUPPLY", color: "var(--success)", glow: "rgba(60,255,140,.05)",
        sub: "LOOTED · RECOVERED · DONATED · PULLED FROM A BODY",
        body: ["Nothing here is for sale because nothing here was ever bought. This is what the job left behind: looted off the floor, recovered from the wreck, donated by a grateful stranger, or pried out of hands that stopped needing it.",
               "Take what the story gave you. The fence won't touch any of it, no provenance, no payout. Drop it or donate it when you're done.",
               "No receipts. No refunds. No snitching."]
      }
    };
    /* .mkt-* classes are HOOKS for skins (theme.css), nothing here reads them.
       The market's chrome is inline-styled, so without a name on each piece a
       skin could not restyle the storefront without editing this file. */
    blocks.push(el("div.row.wrap.mkt-fronts", { style: { gap: "8px", alignItems: "center", marginBottom: "14px" } },
      [el("span.mono.mkt-label", { style: { fontSize: "10px", color: "var(--text3)", letterSpacing: ".14em" }, text: "MARKET UPLINK" })].concat(
      storefronts().map(function (m) {
        var on = _mode === m.key;
        return el("button.btn.sm" + (on ? ".primary" : ""), {
          title: m.desc,
          onclick: function () { _mode = m.key; EN.app.render(); }
        }, m.name.toUpperCase());
      }))
    ));
    var B = BANNERS[_mode] || BANNERS.undercut;
    blocks.push(el("div.mkt-banner", { dataset: { front: _mode }, style: { marginBottom: "14px", padding: "12px 14px", border: "1px solid var(--border2)", borderRadius: "4px",
                                     background: "linear-gradient(180deg, " + B.glow + ", transparent)" } }, [
      el("div.mkt-title", { style: { fontFamily: "var(--disp)", fontSize: "16px", letterSpacing: ".22em", color: B.color }, text: B.title }),
      el("div.mono.mkt-sub", { style: { fontSize: "10.5px", color: "var(--text3)", letterSpacing: ".1em", marginTop: "2px" }, text: B.sub })
    ].concat(B.body.map(function (p, i) {
      return el("p.help", { style: { margin: (i === 0 ? "8px" : "4px") + " 0 0" }, text: p });
    }))));

    var cats = marketCatsFor(ch);
    if (_mktType !== "all" && !cats.some(function (c) { return c.key === _mktType; })) _mktType = "all";
    // Availability is held: no AVAIL filter, so no stale one may keep filtering unseen
    if (!showAvail()) _mktAvail = "all";

    /* ---- filter predicate ---- */
    var q = (_mktQuery || "").trim().toLowerCase();
    var anyFilter = !!q || _mktType !== "all" || _mktLegal !== "all" || _mktAvail !== "all";
    function itemPass(it) {
      if (_mktLegal !== "all" && it.legality !== _mktLegal) return false;
      if (_mktAvail !== "all" && it.availability !== _mktAvail) return false;
      if (q) {
        // the four rules bullets are searchable too: "bounce" should find Rubber Rounds
        var hay = (it.name + " " + (it.desc || "") + " " + (it.effect || "") + " " + (it.group || "") + " " + (it.category || "") + " " + (it.categoryAlt || "") + " " + (it.skill || "")
                   + " " + (it.activation || "") + " " + (it.limitation || "") + " " + (it.drawback || "") + " " + (it.synergy || "")).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    }

    /* ---- filter / search control bar (below the storefront banner) ---- */
    function fbtn(active, label, on, color) {
      return el("button.btn.sm" + (active ? ".primary" : ""), { style: (active && color) ? { color: color, borderColor: color } : null, onclick: on }, label);
    }
    function setF(key, val) { return function () { if (key === "type") _mktType = val; else if (key === "legal") _mktLegal = val; else _mktAvail = val; EN.app.render(); }; }
    var typeBtns = [fbtn(_mktType === "all", "ALL", setF("type", "all"))].concat(cats.map(function (c) { return fbtn(_mktType === c.key, c.short, setF("type", c.key)); }));
    var legalBtns = [fbtn(_mktLegal === "all", "ALL", setF("legal", "all"))].concat(["Legal", "Licensed", "Restricted", "Contraband"].map(function (l) { return fbtn(_mktLegal === l, l.toUpperCase(), setF("legal", l), LEGAL_COLOR[l]); }));
    // the Mystech scale (Iconic to Artifact) is held with its gear, so it stays out even when Availability returns
    var availBtns = [fbtn(_mktAvail === "all", "ALL", setF("avail", "all"))].concat(["Common", "Uncommon", "Rare", "Iconic", "Legendary", "Mythical", "Artifact"]
      .filter(function (a) { return !(EN.launch && EN.launch.isToolkit("availability", a)); })
      .map(function (a) { return fbtn(_mktAvail === a, a.toUpperCase(), setF("avail", a), AVAIL_COLOR[a]); }));
    var searchIn = el("input", { id: "mkt-search", type: "text", value: _mktQuery, placeholder: "search name, effect, category…",
      style: { maxWidth: "300px", flex: "1 1 200px" },
      oninput: function () { _mktQuery = this.value; var pos = this.selectionStart; EN.app.render(); var n = document.getElementById("mkt-search"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } } });
    function frow(label, btns) { return el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginTop: "8px" } }, [el("span.mono.row-label", { style: { fontSize: "10px", color: "var(--text3)", letterSpacing: ".1em", minWidth: "64px" }, text: label })].concat(btns)); }
    var totalCount = 0, matchCount = 0;
    cats.forEach(function (c) {
      var typeOk = _mktType === "all" || _mktType === c.key;
      c.subs.forEach(function (s) { (s.items || []).forEach(function (it) { totalCount++; if (typeOk && itemPass(it)) matchCount++; }); });
    });
    var activeFilters = (_mktType !== "all" ? 1 : 0) + (_mktLegal !== "all" ? 1 : 0) + (_mktAvail !== "all" ? 1 : 0);
    var filterOn = _mktFiltersOpen || activeFilters > 0;
    var filterBtn = el("button.btn.sm", { title: "Show or hide filters" + (activeFilters ? " (" + activeFilters + " active)" : ""),
      style: filterOn ? { color: "var(--accent)", borderColor: "var(--accent)" } : null,
      onclick: function () { _mktFiltersOpen = !_mktFiltersOpen; EN.app.render(); } },
      (_mktFiltersOpen ? "△" : "▽") + " FILTER" + (activeFilters ? " · " + activeFilters : ""));
    var ctrlKids = [
      el("div.row.wrap", { style: { gap: "8px", alignItems: "center" } }, [
        el("span.mono.row-label", { style: { fontSize: "10px", color: "var(--text3)", letterSpacing: ".1em", minWidth: "64px" }, text: "SEARCH" }),
        searchIn,
        el("span.mono", { style: { fontSize: "11px", color: anyFilter ? "var(--accent)" : "var(--text3)" }, text: anyFilter ? matchCount + " / " + totalCount + " match" : totalCount + " listings" }),
        el("span", { style: { flex: 1 } }),
        anyFilter ? el("button.btn.sm", { title: "Clear search and all filters", style: { color: "var(--danger)", borderColor: "var(--danger)" },
          onclick: function () { _mktQuery = ""; _mktType = "all"; _mktLegal = "all"; _mktAvail = "all"; EN.app.render(); } }, "✕ CLEAR") : null,
        filterBtn,
        el("button.btn.sm", { title: "Expand or collapse every panel",
          onclick: function () { var allOpen = cats.every(function (c) { return _panelOpen[c.key]; }); cats.forEach(function (c) { _panelOpen[c.key] = !allOpen; }); EN.app.render(); } }, "⊟ ALL")
      ])
    ];
    if (_mktFiltersOpen) {
      ctrlKids.push(el("div", { style: { marginTop: "8px", paddingTop: "8px", borderTop: "1px solid var(--border)" } }, [
        frow("TYPE", typeBtns), frow("LEGALITY", legalBtns), showAvail() ? frow("AVAIL", availBtns) : null
      ]));
    }
    blocks.push(el("div.mkt-controls", { style: { marginBottom: "14px", padding: "10px 12px", border: "1px solid var(--border)", borderRadius: "4px", background: "var(--bg2)" } }, ctrlKids));

    /* ---- one collapsible panel per major type ---- */
    var subLabel = function (t) { return el("div", { style: { margin: "10px 0 4px", fontFamily: "var(--disp)", fontSize: "11px", letterSpacing: ".16em", textTransform: "uppercase", color: "var(--text2)" }, text: t }); };
    var collapsibleSubLabel = function (text, key, isOpen, clickable) {
      return el("div.mkt-sublabel", { style: { margin: "10px 0 4px", fontFamily: "var(--disp)", fontSize: "11px", letterSpacing: ".16em", textTransform: "uppercase", color: "var(--text2)", display: "flex", alignItems: "center", gap: "7px", cursor: clickable ? "pointer" : "default" },
        onclick: clickable ? function () { _open[key] = !isOpen; EN.app.render(); } : null }, [
        el("span", { text: text }),
        el("span.collapse-caret", { text: isOpen ? "▾" : "▸" }),
        el("span", { style: { flex: 1, height: "1px", background: "linear-gradient(90deg,var(--border),transparent)" } })
      ]);
    };
    // the quality tier decides price, SP and whether you get an Enhancement at all,
    // so hang the book's own description of each one off its market header
    var tierBlurb = function (t) { return ((EN.cyberware || {}).qualityTiers || {})[t] || ""; };
    // the tier's name peeks its Codex entry on a tap; the hover title stays
    var tierLabel = function (t) { var col = { Streetware: "var(--text3)", Brandware: "var(--accent)", Blackware: "var(--danger)", Prototype: "var(--flow)" }[t] || "var(--text3)"; return el("div", { title: tierBlurb(t), style: { margin: "6px 0 3px 12px", fontFamily: "var(--mono)", fontSize: "10px", letterSpacing: ".14em", textTransform: "uppercase", color: col } }, ["› ", tipLink("gr-chrome/" + slugOf(t), t, tierBlurb(t))]); };
    var introP = function (t) { return el("p.help", { style: { margin: "0 0 6px", fontSize: "11.5px" }, text: t }); };
    var TIER_ORDER = ["Streetware", "Brandware", "Blackware", "Prototype"];
    cats.forEach(function (c) {
      if (_mktType !== "all" && _mktType !== c.key) return;
      var open = anyFilter ? true : !!_panelOpen[c.key];
      var subBlocks = [], cMatch = 0, cTotal = 0;
      c.subs.forEach(function (sub) {
        var all = sub.items || [];
        cTotal += all.length;
        var items = anyFilter ? all.filter(itemPass) : all;
        if (!items.length) return;
        cMatch += items.length;
        if (!open) return;
        // every subsection is collapsible (default collapsed); a filter/search forces them open
        var subKey = "mktz-" + c.key + "-" + sub.label;
        // a category with one stocked section has nothing to choose between: open it with the category
        var lone = c.subs.filter(function (s) { return (s.items || []).length; }).length === 1;
        var subOpen = anyFilter || lone ? true : !!_open[subKey];
        subBlocks.push(collapsibleSubLabel(sub.label + " · " + items.length, subKey, subOpen, !anyFilter && !lone));
        if (!subOpen) return;
        if (sub.intro) subBlocks.push(introP(sub.intro));
        if (sub.byTier) {
          TIER_ORDER.forEach(function (tr) {
            var inTier = items.filter(function (it) { return it.tier === tr; });
            if (!inTier.length) return;
            subBlocks.push(tierLabel(tr));
            inTier.forEach(function (it) { subBlocks.push(itemCard(it, ch, "mkt")); });
          });
        } else {
          items.forEach(function (it) { subBlocks.push(itemCard(it, ch, "mkt")); });
        }
      });
      if (!cTotal) return;                       // category has no stock
      if (anyFilter && cMatch === 0) return;     // nothing matches the active filter
      var shown = anyFilter ? cMatch : cTotal;
      var body = [];
      if (open && c.intro) body.push(introP(c.intro));
      body = body.concat(subBlocks);
      var p = EN.ui.panel(c.title, shown + (shown === 1 ? " LISTING" : " LISTINGS"), body, { corners: true });
      p.classList.add("mkt-cat");                // skin hook, see marketView's note
      p.setAttribute("data-mkt-cat", c.key);
      var head = p.querySelector(".panel-h");
      if (head) {
        head.classList.add("clickable");
        /* One category open at a time (31 Oct 2026): opening one closes the rest, and the one
           opened is brought up under the sticky bar, since closing a long one above it would
           otherwise leave the player staring at the middle of the next shelf. ⊟ ALL still
           opens or closes every one. */
        if (!anyFilter) head.onclick = function () {
          var was = !!_panelOpen[c.key];
          Object.keys(_panelOpen).forEach(function (k) { _panelOpen[k] = false; });
          _panelOpen[c.key] = !was;
          EN.app.render();
          if (!was) EN.ui.scrollUnderChrome(document.querySelector('#view [data-mkt-cat="' + c.key + '"]'), true);
        };
        var h3 = head.querySelector("h3");
        // EN.ui.panel already wrote c.title into the h3, so all this line ever added was a leading
        // glyph. As a real element the caret trails the title and picks up the shared caret rules;
        // written into the h3 text it was invisible to a sweep looking for span.collapse-caret.
        if (h3) head.insertBefore(el("span.collapse-caret", { text: open ? "\u25be" : "\u25b8" }), h3.nextSibling);
        // the rules this category is played by; the chip stops its own click, so it never folds the panel
        var rc = c.codex ? EN.ui.ruleChip(c.codex) : null;
        if (h3 && rc) { rc.style.marginLeft = "6px"; head.insertBefore(rc, h3.nextSibling.nextSibling); }
      }
      if (!open && p.bodyEl) p.bodyEl.style.display = "none";   // tight collapsed panel (no empty body padding)
      blocks.push(p);
    });
    return blocks;
  }

  /* ---- main render ---- */
  /* ---- Workbench: crafting & modding benches (rules plug in per bench) ---- */
  // the author's shield, for the Impact Table alone; the other benches keep their own glyphs
  // the author's pistol, for the Arms Table alone; the other benches keep their own glyphs
  // the author's car key, for the Garage; a first candidate (two overlapping cars) fell apart
  // at the rail's actual small size and was replaced with this one before either committed
  // the author's 3D printer, for Fabrication; the game's own copy already calls this bench a
  // Portable Fabrication Rig that prints parts from stock, so the art matches the fiction
  // the author's microchip, for Tech Bay
  var ICON_TECH = '<svg viewBox="0 0 122.88 122.88" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M28.7,122.88h11.03v-13.4H28.7V122.88L28.7,122.88z M22.67,19.51h74.76c2.56,0,4.66,2.09,4.66,4.66v75.01 c0,2.56-2.1,4.66-4.66,4.66l-74.76,0c-2.56,0-4.66-2.1-4.66-4.66V24.16C18.01,21.6,20.1,19.51,22.67,19.51L22.67,19.51L22.67,19.51 z M42.35,41.29h35.38c1.55,0,2.81,1.27,2.81,2.81v35.12c0,1.55-1.27,2.81-2.81,2.81H42.35c-1.55,0-2.81-1.27-2.81-2.81V44.1 C39.54,42.56,40.8,41.29,42.35,41.29L42.35,41.29z M122.88,65.62v9.16h-13.4v-9.16H122.88L122.88,65.62z M122.88,48.1v9.16l-13.4,0 V48.1L122.88,48.1L122.88,48.1L122.88,48.1z M122.88,83.15v11.03h-13.4V83.15H122.88L122.88,83.15z M122.88,28.7v11.03h-13.4V28.7 H122.88L122.88,28.7z M0,65.62v9.16h13.4v-9.16H0L0,65.62z M0,48.1v9.16l13.4,0V48.1L0,48.1L0,48.1z M0,83.15v11.03h13.4V83.15H0 L0,83.15z M0,28.7v11.03h13.4V28.7H0L0,28.7z M65.62,0h9.16v13.4h-9.16V0L65.62,0L65.62,0z M48.1,0h9.16v13.4H48.1V0L48.1,0L48.1,0 z M83.15,0h11.03v13.4H83.15V0L83.15,0L83.15,0z M28.7,0h11.03v13.4H28.7V0L28.7,0L28.7,0z M65.62,122.88h9.16v-13.4h-9.16V122.88 L65.62,122.88z M48.1,122.88h9.16v-13.4H48.1V122.88L48.1,122.88z M83.15,122.88h11.03v-13.4H83.15V122.88L83.15,122.88z"/></svg>';
  var ICON_FAB = '<svg viewBox="0 0 479 511.61" fill="currentColor" aria-hidden="true"><path d="M227.536 208.787h-15.967c-6.947 0-13.256-2.836-17.825-7.405-4.568-4.569-7.404-10.879-7.404-17.824v-9.442H71.625v228.759h70.525v-18.659h190.314v18.659h73.132V174.116H291.944v9.712c0 6.873-2.806 13.115-7.325 17.634-4.518 4.519-10.761 7.325-17.633 7.325h-16.238v32.386a7.16 7.16 0 01-2.104 5.07 7.158 7.158 0 01-5.071 2.105h-8.862a7.155 7.155 0 01-5.07-2.104 7.157 7.157 0 01-2.105-5.071v-32.386zm-15.967-8.521h4.885l-.004-.149v-87.895h-21.589v71.336c0 9.188 7.519 16.708 16.708 16.708zm13.4 0h28.346l-.003-.149v-87.895h-28.34v87.895l-.003.149zm36.861 0h5.156c9.041 0 16.437-7.397 16.437-16.438v-71.606h-21.589v87.895l-.004.149zM469.256 9.744c6.012 6.012 9.744 14.313 9.744 23.45v68.266H0V33.194c0-9.137 3.732-17.438 9.744-23.45C15.756 3.732 24.057 0 33.195 0h412.61c9.138 0 17.439 3.732 23.451 9.744zM479 114.241v288.634h-60.622V114.241H479zm0 301.415v40.772c0 9.138-3.732 17.439-9.744 23.451-6.012 6.012-14.313 9.744-23.451 9.744h-.392v21.987h-38.668l-25.336-21.987H97.591L72.254 511.61H33.586v-21.987h-.391c-9.138 0-17.439-3.732-23.451-9.744C3.732 473.867 0 465.566 0 456.428v-40.772h479zM0 402.875V114.241h58.844v288.634H0zm186.34-244.812v-43.822H71.625v43.822H186.34zm105.604-43.822v43.822h113.652v-43.822H291.944zM186.308 284.612h101.998a2.536 2.536 0 012.528 2.529v71.354a2.536 2.536 0 01-2.528 2.529H186.308a2.536 2.536 0 01-2.529-2.529v-71.354a2.536 2.536 0 012.529-2.529zm53.182-260.53c7.828 0 14.916 3.174 20.046 8.304 5.13 5.13 8.304 12.218 8.304 20.046 0 7.827-3.174 14.915-8.304 20.046-5.13 5.13-12.218 8.304-20.046 8.304-7.827 0-14.915-3.174-20.046-8.304-5.13-5.131-8.304-12.219-8.304-20.046 0-7.828 3.174-14.916 8.304-20.046 5.131-5.13 12.219-8.304 20.046-8.304zm136.24 6.044a22.238 22.238 0 0115.773 6.534 22.237 22.237 0 016.533 15.772 22.237 22.237 0 01-6.533 15.772 22.238 22.238 0 01-15.773 6.534 22.235 22.235 0 01-15.772-6.534 22.233 22.233 0 01-6.534-15.772 22.233 22.233 0 016.534-15.772 22.235 22.235 0 0115.772-6.534zm-272.461 0a22.238 22.238 0 0115.773 6.534 22.237 22.237 0 016.533 15.772 22.237 22.237 0 01-6.533 15.772 22.238 22.238 0 01-15.773 6.534 22.237 22.237 0 01-15.772-6.534 22.237 22.237 0 01-6.533-15.772 22.237 22.237 0 016.533-15.772 22.237 22.237 0 0115.772-6.534z"/></svg>';
  var ICON_GARAGE = '<svg viewBox="0 0 512 505.76" fill="currentColor" aria-hidden="true"><path d="M511.95 165.28c-1.06 24.28-11.24 48.8-29.12 68.96-29.67 33.44-41.67 47.15-80.66 71.49-43 26.84-79.24 35.74-103.85 13.79L187.77 208.97c-13.04-28.56-3.38-63.55 20.76-102.62 23.05-37.31 37.39-48.1 69.27-76.72C297.32 12.11 321.73 1.65 345.92.11c64.94-4.13 168.62 106.14 166.03 165.17zM82.64 505.76H1.45L0 423.69l62.47 1.45 1.44-65.37 65.37-1.44v-63.92l56.15-17.23 20.58-20.58 62.89 62.9L82.64 505.76zM291.67 139.5l80.93 80.93c2.63 2.63 2.62 6.94 0 9.56l-22.4 22.4c-2.62 2.62-6.94 2.62-9.56 0l-80.94-80.93c-2.62-2.62-2.63-6.93 0-9.56l22.41-22.4c2.63-2.64 6.93-2.64 9.56 0zm129.19-48.26c23.89 23.89 35.88 50.63 26.79 59.72-9.1 9.09-35.83-2.9-59.72-26.79-23.89-23.88-35.88-50.62-26.78-59.71 9.09-9.1 35.82 2.89 59.71 26.78z"/></svg>';
  var ICON_ARMS = '<svg viewBox="0 0 122.88 89.54" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M9.51,5.81l0.03-0.1c1.25-2.88,2.16-4.31,3.91-5.14c2.5-1.18,4.98-0.49,6.62,1.68 c0.78,1.03,1.38,2.24,1.85,3.56h82.67V5.26c0-2.82,2.31-5.13,5.13-5.13h5.39c0.97,0,1.77,0.8,1.77,1.77v3.9h1.29 c2.59,0,4.71,2.12,4.71,4.71v10.93H62.86v-6.3c0-1.1-0.89-1.99-1.99-1.99c-1.1,0-1.99,0.89-1.99,1.99v6.3h-4.78v-6.3 c0-1.1-0.89-1.99-1.99-1.99c-1.1,0-1.99,0.89-1.99,1.99v6.3h-4.78v-6.3c0-1.1-0.89-1.99-1.99-1.99c-1.1,0-1.99,0.89-1.99,1.99v6.3 h-4.78v-6.3c0-1.1-0.89-1.99-1.99-1.99c-1.1,0-1.99,0.89-1.99,1.99v6.3h-4.78v-6.3c0-1.1-0.89-1.99-1.99-1.99 c-1.1,0-1.99,0.89-1.99,1.99v6.3H19v-6.3c0-1.1-0.89-1.99-1.99-1.99c-1.1,0-1.99,0.89-1.99,1.99v6.3h-4.78v-6.3 c0-1.1-0.89-1.99-1.99-1.99c-1.1,0-1.99,0.89-1.99,1.99v6.3H0.27c-0.07,0-0.13,0-0.2,0.01C0.02,20.79,0,20.07,0,19.31v-8.8 c0-2.59,2.12-4.7,4.7-4.7H9.51L9.51,5.81z M122.88,25.44v2.67c0,2.59-2.12,4.71-4.71,4.71l-35.52,3.73V25.44H122.88L122.88,25.44z M78.68,36.96l-4.81,0.51c0.82,8.68-0.39,14.49-5.55,18.1c-4.85,3.39-13.12,4.45-26.6,3.76c-0.12-0.01-0.25-0.02-0.36-0.05 l-2.4,8.8H2.54c0.32-0.76,0.68-1.56,1.08-2.43c1.33-2.94,2.88-5.72,4.66-8.33c4.68-7.91,7.87-14.82,8.2-19.46 c0.77-10.83-12.62-0.46-15.8-12.42h78v11.33C78.67,36.83,78.67,36.9,78.68,36.96L78.68,36.96z M38.12,71.15l-1.43,5.24 c3.01,4.39,3.73,7.91,1.71,10.38c-2.93,3.59-8.13,2.66-12.22,2.66H7.01c-5.17-0.45-7.19-3.9-6.91-9.54c0-3.65,0.38-6.11,1.26-8.75 H38.12L38.12,71.15z M69.92,37.88L58.2,39.11c-1.28,0.04-2.5,0.17-3.66,0.4c0.05,0.16,0.08,0.34,0.08,0.51 c0.05,2.03,0.77,3.69,1.86,4.88c1.17,1.28,2.8,2.03,4.52,2.14c1.1,0.07,1.93,1.01,1.86,2.11c-0.07,1.1-1.01,1.93-2.11,1.86 c-2.74-0.17-5.32-1.38-7.2-3.42c-1.58-1.72-2.65-4.03-2.87-6.8c-3.79,1.91-6.5,5.61-7.57,12.03l-0.69,2.54 c12.26,0.6,19.63-0.27,23.63-3.06C69.76,49.72,70.58,45.04,69.92,37.88L69.92,37.88z"/></svg>';
  var ICON_IMPACT = '<svg viewBox="0 0 111.811 122.88" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M55.713,0c20.848,13.215,39.682,19.467,55.846,17.989 c2.823,57.098-18.263,90.818-55.63,104.891C19.844,109.708-1.5,77.439,0.083,17.123C19.058,18.116,37.674,14.014,55.713,0L55.713,0 z M56.163,19.543c14.217,9.011,27.061,13.274,38.083,12.268c1.925,38.936-12.454,61.93-37.935,71.526 c-0.161-0.059-0.319-0.12-0.479-0.18V19.796L56.163,19.543L56.163,19.543z M55.735,7.055 c18.454,11.697,35.126,17.232,49.434,15.923c2.498,50.541-16.166,80.39-49.241,92.846C23.986,104.165,5.091,75.603,6.493,22.211 C23.29,23.091,39.768,19.46,55.735,7.055L55.735,7.055z"/></svg>';
  // `codex` is the Codex entry each bench's intro links to (benchIntro)
  var BENCHES = [
    { key: "ballistics", label: "Arms Table", icon: "⊚", svg: ICON_ARMS, color: "var(--ember)", tag: "WEAPON CRAFTING & MODDING", codex: "gr-custom",
      blurb: "Build, tune, and customize weapons: firearms, blades, bows, and the attachments that ride them.",
      handles: "Ranged Weapons · Melee Weapons · Signature Weapons · Ammunition · weapon mods & attachments" },
    { key: "armor", label: "Impact Table", icon: "⛨", svg: ICON_IMPACT, color: "var(--success)", tag: "ARMOR BENCH · CRAFTING & MODDING", codex: "gr-craft/armor-repair",
      blurb: "The Armor Bench. Fit plates, slot Armor Mods, reinforce shells, and keep defensive gear in the fight.",
      handles: "Light / Medium / Heavy Armor · Powered Exoframes · Mystech shells · Shields & Foci · Armor Mods" },
    { key: "tech", label: "Tech Bay", icon: "⌬", svg: ICON_TECH, color: "var(--flow)", tag: "SMARTDECK & CYBERWARE MODS", codex: "gr-chrome/platform-mod-slots",
      blurb: "Integrate hardware: slot mods into Smartdecks and platform chrome. This is the only bench that installs Smartdeck mods.",
      handles: "Smartdeck Hardware Mods · Cyberware Platform Mods" },
    { key: "fab", label: "Fabrication", icon: "⚒", svg: ICON_FAB, color: "var(--danger)", tag: "FABRICATION · CRAFTING & PROJECTS", codex: "gr-craft",
      blurb: "Build, repair, and modify gear as downtime Projects. Recipes, material costs, and live Engineering and Systems checks.",
      handles: "Build from scratch · Repairs · Custom mods · Material costs · Engineering / Systems Projects" }
  ];
  /* ============================ BALLISTICS BENCH ============================
     Weapon Customization: install Parts (Mods + Accessories) into a weapon's
     five slots, capped by Slot Count, gated by Fits, with legality aggregated to
     the strictest tag. Loadout persists on ch.weaponParts[weaponName]. */
  var WP = function () { return EN.weaponParts || {}; };
  function isBowGroup(g) { return g === "Bowfire"; }
  function isMeleeGroup(g) { return g === "Simple" || g === "Martial"; }
  function isFirearmGroup(g) { return ["Sidearm", "Longarm", "Heavy", "Launcher"].indexOf(g) !== -1; }
  function weaponCategory(it) { return it.signature ? "signature" : isBowGroup(it.group) ? "bowfire" : isMeleeGroup(it.group) ? "melee" : "ranged"; }
  /* EVERY owned weapon entry, not one per name. It used to dedupe on it.name, so a
     character holding three Quarterstaffs saw one bench chip and necessarily one loadout.
     Brandon's ruling of 2026-08-12: "same-named weapons should be independently moddable",
     so the bench addresses PIECES. Each row carries the entry, its catalog item and its
     entryKey, plus a label that only grows a number when a name actually repeats, so the
     ordinary one-of-each case reads exactly as it always did. */
  function ownedWeapons(ch) {
    var rows = (ch.equipment || []).filter(function (e) { return e && e.qty > 0; })
      .map(function (e) { var it = findItem(e.name); return it && isWeapon(it) ? { e: e, it: it, key: ENG().entryKey(e) } : null; })
      .filter(Boolean);
    var total = {};
    rows.forEach(function (r) { total[r.it.name] = (total[r.it.name] || 0) + 1; });
    var seen = {};
    rows.forEach(function (r) {
      if (total[r.it.name] > 1) { seen[r.it.name] = (seen[r.it.name] || 0) + 1; r.label = r.it.name + " " + seen[r.it.name]; }
      else r.label = r.it.name;
    });
    return rows;
  }
  // keyed on the equipment ENTRY, so two copies of one weapon hold two builds
  function weaponLoadout(ch, key) {
    var wp = (ch.weaponParts || {})[key] || {};
    return { _profile: wp._profile || "auto", targeting: wp.targeting || null, output: wp.output || null,
             core: wp.core || null, handling: wp.handling || null, utility: (wp.utility || []).slice() };
  }
  function setLoadout(key, mut) {
    store.update(function (c) {
      c.weaponParts = c.weaponParts || {};
      var wp = c.weaponParts[key] || { _profile: "auto", targeting: null, output: null, core: null, handling: null, utility: [] };
      mut(wp);
      c.weaponParts[key] = wp;
    });
  }
  /* THE INSTALL-TIME CHOICE on a Part that offers one (High-Tension Assembly: "Oomph +1 or the
     Armor Piercing 1 trait. Choose when the modification is installed."). The answer is per
     weapon ENTRY at ch.weaponParts[entryKey]._choices[partKey]; the engine reads it
     (weaponPartChoice) and an unanswered install reads as the Part's default, Oomph +1.
     weaponLoadout() above copies the slots only, so this reads the stored row itself. */
  function partChoiceOf(ch, wKey, p) {
    if (!p || !p.choice || !p.choice.options) return null;
    var v = ENG().weaponPartChoice ? ENG().weaponPartChoice(ch, wKey, p) : p.choice.default;
    return p.choice.options.filter(function (o) { return o.value === v; })[0] || null;
  }
  function setPartChoice(wKey, partKey, v) {
    setLoadout(wKey, function (wp) {
      wp._choices = (wp._choices && typeof wp._choices === "object") ? wp._choices : {};
      wp._choices[partKey] = v;
    });
  }
  function partChoiceRow(ch, wKey, p, pick) {
    var cur = pick ? pick.value : null;
    return el("div.row.wrap", { style: { gap: "5px", alignItems: "center", marginTop: "4px" } },
      [el("span", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--text3)" }, text: "INSTALLED AS" })]
        .concat(p.choice.options.map(function (o) {
          var on = cur === o.value;
          return el("button.btn.sm" + (on ? ".primary" : ""), {
            title: on ? p.name + " grants " + o.label + " on this weapon." : "Install it as " + o.label + " instead. " + (p.effect || ""),
            style: { fontSize: "10px", padding: "1px 7px" },
            onclick: function () { if (!on) setPartChoice(wKey, p.key, o.value); } }, o.label);
        }))
        // the trait it grants, as a chip, when the bow takes the Armor Piercing half
        .concat(cur === "ap" ? [partChip("Armor Piercing 1", "var(--ember)")] : []));
  }
  function slotCountFor(it, lo) {
    if (it.signature) return 0;
    var prof = (WP().profiles || []).find(function (p) { return p.key === lo._profile; });
    if (prof && prof.count != null) return prof.count;
    // an entry may state its own Slot Count (a Revolver is a Sidearm that
    // carries 2, per the Slot Count by Profile table)
    if (typeof it.slots === "number") return it.slots;
    var byG = WP().slotCountByGroup || {};
    return byG[it.group] != null ? byG[it.group] : 4;
  }
  function partFits(part, it) {
    var g = it.group, traits = it.traits || [], name = (it.name || "").toLowerCase(), dmg = (it.damage || "").toLowerCase();
    function hasTrait(t) { return traits.some(function (x) { return x.toLowerCase().indexOf(t.toLowerCase()) !== -1; }); }
    switch (part.fits) {
      case "Any": return true;
      case "Any Melee": return isMeleeGroup(g);
      case "Any Ranged": return isFirearmGroup(g) || isBowGroup(g);
      case "Any Firearm": return isFirearmGroup(g);
      case "Any bow": return isBowGroup(g);
      case "Blades": return isMeleeGroup(g) && (/slashing|piercing/.test(dmg) || hasTrait("Blade"));
      // "Fits: a HARD frame gate." Reach is the frame (it replaced Long-Shafted on 13 Dec 2026)
      // and gates exactly one Part, the Extended Shaft. Asked of the engine rather than answered
      // here, because the reach talent and the racks ask the same question and two answers would drift.
      case "Reach": return isMeleeGroup(g) && !!(EN.engine.hasReachTag && EN.engine.hasReachTag(it));
      // Two-Handed Melee arrived as a frame on 2026-08-19 with three Parts. The book names
      // Greatsword, Halberd and Maul as examples, so this asks for the TRAIT they share
      // rather than those three names, and a future two-handed weapon fits without an edit.
      case "Two-Handed Melee": return isMeleeGroup(g) && hasTrait("Two-Handed");
      case "Shotgun": return /shotgun/.test(name) || hasTrait("Spread");
      case "Longarm": return g === "Longarm" || g === "Heavy";
      // Powered Assist Grip: "Fits: Longarm or Heavy Weapon" (GM Toolkit, 17 October 2026). An unknown fits string answers false, so this case is what lets it fit anything.
      case "Longarm or Heavy Weapon": return g === "Longarm" || g === "Heavy";
      case "Sidearm": return g === "Sidearm";
      case "Semi-Auto Firearm": return isFirearmGroup(g) && hasTrait("Semi-Auto");
      case "Compound": return isBowGroup(g) && /compound/.test(name);
      case "Crossbow": return isBowGroup(g) && /crossbow/.test(name);
      default: return false;
    }
  }
  function allInstalledKeys(lo) {
    return ["targeting", "output", "core", "handling"].map(function (s) { return lo[s]; }).filter(Boolean).concat(lo.utility || []);
  }
  // a combined Part (Smart-Sight + Targeting Suite) counts as the number of Parts it is
  function installedCount(lo) {
    return allInstalledKeys(lo).reduce(function (n, k) { var p = WP().byKey[k]; return n + ((p && p.parts) || 1); }, 0);
  }
  function aggregateLegality(it, lo) {
    var order = WP().legalityOrder || ["Legal", "Licensed", "Restricted", "Contraband"];
    var worst = it.legality || "Legal";
    allInstalledKeys(lo).forEach(function (k) { var p = WP().byKey[k]; if (p && order.indexOf(p.legality) > order.indexOf(worst)) worst = p.legality; });
    return worst;
  }
  // (legality chip colors reuse the module-level LEGAL_COLOR defined near the top;
  //  rarity chips reuse AVAIL_COLOR, which covers the Mystech tiers too)
  // local chip for the bench slot cards: mixed-case, no extra margin (parent rows own the gap).
  // named distinctly so it does NOT hoist over the header/Chrome tagChip() at the top of the module.
  function partChip(text, color) { return el("span.chip", { style: { fontSize: "9px", color: color, borderColor: color } }, text); }
  // a bench panel for an owned piece of Toolkit gear wears the TOOLKIT chip beside its title;
  // the ON THE BENCH buttons keep their plain names
  function benchToolkitChip(panel, it) {
    var chip = toolkitChip("item", it);
    var h3 = chip && panel && panel.querySelector(".panel-h h3");
    if (h3) h3.parentNode.insertBefore(chip, h3.nextSibling);
    return panel;
  }
  function fittingParts(it, slotKey) { return (WP().parts || []).filter(function (p) { return p.slot === slotKey && partFits(p, it); }); }
  // Parts as buyable / ownable inventory items so they sell in the gray market and
  // live in the stash. `partSlot` (not `slot`) so the card does not draw a body-slot chip.
  function partAsItem(p) {
    return { name: p.name, price: p.price, legality: p.legality, availability: p.rarity, desc: p.effect,
             benchPart: true, partKey: p.key, partType: p.partType, partSlot: p.slot, fits: p.fits, grants: p.grants, partCategory: p.category };
  }
  function partItems() { return (WP().parts || []).map(partAsItem); }
  /* How many of a named thing you own, counted across EVERY row that carries the name.
     It used to `.find` the first row and report that row's qty, which is only right when
     one name means one row. It does not: installable components (weapon Parts, armor Mods,
     vehicle Mods) are non-stackable HERE, so addToStash mints a fresh id-bearing row of
     qty 1 for each one bought. Buy two Extended Shafts and you own two rows of 1; this
     reported 1. Since availablePartQty is owned-minus-installed, installing the first took
     the count to 0 and the SECOND COPY BECAME PERMANENTLY UNINSTALLABLE: absent from the
     picker, refused by tryInstall, and still sitting in the Stash. Reproduced through the
     real gray market at 𝒢180 a copy before this was changed.
     One function, three mechanics: availablePartQty, availableArmorModQty and
     availableVehicleModQty all read it, so all three were wrong the same way.
     Number() because a hand-edited or imported qty can be a numeric STRING, and `0 + "3"`
     is "03", which then compares as a string against the install count. */
  function ownedQtyOf(ch, name) {
    return (ch.equipment || []).reduce(function (n, x) {
      if (!x || x.name !== name) return n;
      var q = Number(x.qty);
      return n + (isFinite(q) && q > 0 ? q : 0);
    }, 0);
  }
  function installedPartCount(ch, partKey) {
    var n = 0, wp = ch.weaponParts || {};
    Object.keys(wp).forEach(function (wn) {
      var lo = wp[wn];
      ["targeting", "output", "core", "handling"].forEach(function (s) { if (lo[s] === partKey) n++; });
      (lo.utility || []).forEach(function (k) { if (k === partKey) n++; });
    });
    return n;
  }
  function availablePartQty(ch, p) { return ownedQtyOf(ch, p.name) - installedPartCount(ch, p.key); }

  /* ============================ IMPACT TABLE (armor) ========================
     Armor Mods for Modular armor. Generic slots (no slot type); every mod is
     bench work. Loadout persists on ch.armorMods[armorName] as a flat key list. */
  var AM = function () { return EN.armorMods || {}; };
  function armorModFits(mod, armor) {
    var traits = armor.traits || [], g = armor.group || "";
    function has(t) { return traits.indexOf(t) !== -1; }
    switch (mod.fits) {
      case "Any": return true;
      case "Plated": return has("Plated");
      case "Sealed": return has("Sealed");
      case "Powered": return has("Powered") || g === "Powered Exoframe";
      case "Mystech": return has("Mystech") || g === "Mystech Armor";
      case "Loud or Powered": return has("Loud") || has("Powered") || g === "Powered Exoframe";
      case "Bulky, non-Powered": return has("Bulky") && !(has("Powered") || g === "Powered Exoframe");
      default: return true;
    }
  }
  /* One row per owned PIECE, disambiguated only when a name repeats. Three benches need
     the identical shape (weapons, armor, vehicles), so the numbering lives here once
     rather than three times. `pred` picks the catalog items this bench cares about. */
  function ownedPieces(ch, pred) {
    var rows = (ch.equipment || []).filter(function (e) { return e && e.qty > 0; })
      .map(function (e) { var it = findItem(e.name); return it && pred(it) ? { e: e, it: it, key: ENG().entryKey(e) } : null; })
      .filter(Boolean);
    var total = {};
    rows.forEach(function (r) { total[r.it.name] = (total[r.it.name] || 0) + 1; });
    var seen = {};
    rows.forEach(function (r) {
      if (total[r.it.name] > 1) { seen[r.it.name] = (seen[r.it.name] || 0) + 1; r.label = r.it.name + " " + seen[r.it.name]; }
      else r.label = r.it.name;
    });
    return rows;
  }
  /* THE ABLATIVE COATING, the one fitted mod that carries state of its own: a damage type
     chosen at install, and a Resistance that burns away on the hit it stops and stays gone
     until the coating is re-layered.

     The type lives HERE because "when you install it" is this bench, and because this is the
     only surface that addresses a mod on a specific suit including a spare in the stash. The
     burn toggle lives here AND on the Freelancer tab's Defense chip, deliberately, because the
     two halves happen in different places: re-layering is bench work, and burning happens
     mid-fight two inches from the Block button. One flag, two buttons.

     Writes go through a read-modify-write of the whole row rather than a field poke, so the
     two facts can never half-update into {type: "Ballistic"} with the flag silently dropped. */
  function ablativeControls(ch, aKey) {
    var ab = ENG().ablativeState ? ENG().ablativeState(ch, aKey) : null;
    if (!ab || !ab.options) return null;
    function write(type, spent) {
      store.update(function (c) {
        c.ablativeCoating = c.ablativeCoating || Object.create(null);
        if (type || spent) c.ablativeCoating[aKey] = { type: type || null, spent: !!spent };
        else delete c.ablativeCoating[aKey];
      });
    }
    var sel = el("select", { style: { width: "auto", fontSize: "11px" }, onchange: function () {
      write(this.value, ab.spent);
    } }, [el("option", { value: "", selected: !ab.type, text: "- choose -" })].concat(
      ab.options.map(function (t) { return el("option", { value: t, selected: ab.type === t, text: t }); })));
    var note = !ab.type
      ? "Choose a physical damage type. Until you do, this mod grants nothing."
      : ab.spent
        ? "Burned away. It grants no Resistance until you re-layer it in Downtime."
        : "Resistance to " + ab.type + " while you wear this suit. It burns away the first time a hit of that type would carry through to your Wounds.";
    return el("div", { style: { margin: "0 0 6px", paddingLeft: "10px", borderLeft: "1px dashed var(--border2)" } }, [
      el("div.row.wrap", { style: { gap: "6px", alignItems: "center" } }, [
        el("span", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--text3)" },
          text: "RESISTANT TO" }),
        sel,
        !ab.type ? el("span.chip", { style: { fontSize: "8.5px", color: "var(--warn)", borderColor: "var(--warn)" },
          title: "This mod grants Resistance to a damage type you have not chosen, so it is granting none." }, "UNCHOSEN") : null,
        ab.type ? el("button.btn.sm", {
          title: ab.spent
            ? "Re-layer the coating. Bench work in Downtime, and it grants its Resistance again."
            : "Mark it burned away: it stopped a hit of its type that would have carried through to your Wounds, and grants nothing until re-layered.",
          style: { color: ab.spent ? "var(--success)" : "var(--warn)", borderColor: ab.spent ? "var(--success)" : "var(--warn)" },
          onclick: function () { write(ab.type, !ab.spent); } }, ab.spent ? "RE-LAYER" : "MARK BURNED AWAY") : null
      ]),
      el("p.help", { style: { margin: "3px 0 0", fontSize: "10.5px" }, text: note })
    ]);
  }
  function isModularArmor(armor) { return (armor.traits || []).indexOf("Modular") !== -1 || (armor.slots || 0) > 0; }
  function armorSlotCount(armor) { return armor.slots || 0; }
  function ownedArmor(ch) { return ownedPieces(ch, isDefensive); }
  // keyed on the equipment ENTRY, so a spare suit of the same name holds its own build
  function armorLoadout(ch, key) { return ((ch.armorMods || {})[key] || []).slice(); }
  function setArmorMods(key, fn) {
    store.update(function (c) { c.armorMods = c.armorMods || {}; c.armorMods[key] = fn((c.armorMods[key] || []).slice()); });
  }
  function installedArmorModCount(ch, modKey) {
    var n = 0, am = ch.armorMods || {};
    Object.keys(am).forEach(function (an) { (am[an] || []).forEach(function (k) { if (k === modKey) n++; }); });
    return n;
  }
  function availableArmorModQty(ch, m) { return ownedQtyOf(ch, m.name) - installedArmorModCount(ch, m.key); }
  function armorModAsItem(m) {
    return { name: m.name, price: m.price, legality: m.legality, availability: m.rarity, desc: m.effect,
             armorMod: true, modKey: m.key, fits: m.fits, grants: m.grants, modCategory: m.category,
             nexus: m.nexus, upkeep: m.upkeep, buyout: m.buyout, vendor: m.vendor };
  }
  function armorModItems() { return (AM().mods || []).map(armorModAsItem); }

  /* ---- vehicles in the market -----------------------------------------
     Each profile lists twice: outright at list price, and on a corporate
     lease. The book gives a vehicle lease no buy-in and makes the list
     price its Buyout, so the lease entry is price 0 with buyout set. */
  function VEH() { return (EN.vehicles && EN.vehicles.profiles) || []; }
  function vehicleDesc(v) {
    // A stock loadout is a weapon the profile comes armed with, costing neither a Mod Slot
    // nor a Hardpoint Mount, so it belongs on the line the owner actually reads.
    return v.category + ", Tier " + v.tier + ". " + v.modSlots + " Mod Slots (1 + Tier). Weekly upkeep " + fmtG(v.upkeep) + ": " + fmtG(v.fuel) + " Fuel and Routine plus " + fmtG(v.reserve) + " Repair Reserve."
      + (v.loadout ? " Stock loadout: " + v.loadout + "." : "");
  }
  function vehicleAsItem(v) {
    return { name: v.name, kind: "vehicle", group: "Vehicle", price: v.listPrice,
             availability: v.availability, legality: v.legality, vehicle: true,
             desc: vehicleDesc(v) + " List price is twenty weeks of upkeep.",
             effect: "Owned outright. You still owe weekly upkeep of " + fmtG(v.upkeep) + " per week of active use." };
  }
  function vehicleLeaseAsItem(v) {
    return { name: v.name + " (Lease)", kind: "vehicle", group: "Vehicle Lease", price: 0,
             upkeep: v.upkeep, buyout: v.listPrice,
             availability: v.availability, legality: v.legality, vehicle: true,
             desc: vehicleDesc(v) + " A corporate fleet lease: no buy-in, and the list price is the Buyout.",
             effect: "Runs the Leased trait. Lapsed or Locked is a dead ignition: the engine won't turn over, installed mods sit inert, and the doors open for whoever holds the note. Miss a payment and the repo arrives as people, not paperwork." };
  }
  function vehicleItems() { return VEH().map(vehicleAsItem).concat(VEH().map(vehicleLeaseAsItem)); }
  function VMODS() { return (EN.vehicles && EN.vehicles.mods) || []; }
  function vehicleModAsItem(m) {
    return { name: m.name, kind: "vehiclemod", group: "Vehicle Mod", vehicleMod: true, modKey: m.key,
             price: m.price == null ? 0 : m.price, vendor: m.price != null,
             availability: m.availability, legality: m.legality, fits: m.fits,
             desc: "Fits " + m.fits + ". Bench work: downtime, a garage, and Engineering Tools."
                   + (m.priceNote ? " Price: " + m.priceNote + "." : ""),
             effect: m.effect };
  }
  function vehicleModItems() { return VMODS().map(vehicleModAsItem); }
  function aggregateArmorLegality(armor, lo) {
    var order = ["Legal", "Licensed", "Restricted", "Contraband"];
    var worst = armor.legality || "Legal";
    (lo || []).forEach(function (k) { var m = AM().byKey[k]; if (m && order.indexOf(m.legality) > order.indexOf(worst)) worst = m.legality; });
    return worst;
  }
  function tryInstallArmorMod(armor, aKey, lo, key) {
    var mod = AM().byKey[key]; if (!mod) return;
    if (availableArmorModQty(store.active(), mod) <= 0) { toast("You do not own a free " + mod.name + ". Buy it in the gray market first."); return; }
    if (lo.indexOf(key) !== -1) { toast(mod.name + " is already fitted to this suit."); return; }
    if (lo.length >= armorSlotCount(armor)) { toast("No open Mod Slots. Only Modular armor carries slots, up to its listed count."); return; }
    setArmorMods(aKey, function (l) { l.push(key); return l; });
    toast(mod.name + " worked into " + armor.name + " (bench work: Downtime with a kit).");
  }
  function removeArmorMod(aKey, key) { setArmorMods(aKey, function (l) { return l.filter(function (k) { return k !== key; }); }); }

  /* ---- vehicle mods ---------------------------------------------------
     Slots are generic (1 + Tier), so this follows the armor-mod bench
     rather than the slot-typed Arms Table. A leased vehicle is stashed as
     "<Name> (Lease)", so the profile is resolved from the base name. */
  function vehicleProfileOf(itemName) {
    var base = String(itemName || "").replace(/\s*\(Lease\)$/, "");
    return (EN.vehicles && EN.vehicles.byName && EN.vehicles.byName[base]) || null;
  }
  function ownedVehicles(ch) { return ownedPieces(ch, function (it) { return !!it.vehicle; }); }
  function vehicleLoadout(ch, key) { return ((ch.vehicleMods || {})[key] || []).slice(); }
  function setVehicleMods(key, fn) {
    store.update(function (c) { c.vehicleMods = c.vehicleMods || {}; c.vehicleMods[key] = fn((c.vehicleMods[key] || []).slice()); });
  }
  function installedVehicleModCount(ch, key) {
    var t = 0, vm = ch.vehicleMods || {};
    Object.keys(vm).forEach(function (vn) { (vm[vn] || []).forEach(function (k) { if (k === key) t++; }); });
    return t;
  }
  function availableVehicleModQty(ch, m) { return ownedQtyOf(ch, m.name) - installedVehicleModCount(ch, m.key); }
  function aggregateVehicleLegality(prof, lo) {
    var order = ["Legal", "Licensed", "Restricted", "Contraband"];
    var worst = (prof && prof.legality) || "Legal";
    (lo || []).forEach(function (k) {
      var m = EN.vehicles.byKey[k];
      if (m && order.indexOf(m.legality) > order.indexOf(worst)) worst = m.legality;
    });
    return worst;
  }
  function tryInstallVehicleMod(vItem, vKey, prof, lo, key) {
    var mod = EN.vehicles.byKey[key]; if (!mod || !prof) return;
    if (availableVehicleModQty(store.active(), mod) <= 0) { toast("You do not own a free " + mod.name + ". Buy it in the gray market first."); return; }
    if (lo.indexOf(key) !== -1) { toast(mod.name + " is already fitted to this vehicle."); return; }
    if (!EN.vehicles.modFits(mod, prof)) { toast(mod.name + " fits " + mod.fits + "; the " + prof.name + " is " + prof.category + "."); return; }
    if (lo.length >= prof.modSlots) { toast("No open Mod Slots. A " + prof.name + " carries " + prof.modSlots + " (1 + Tier " + prof.tier + ")."); return; }
    setVehicleMods(vKey, function (l) { l.push(key); return l; });
    toast(mod.name + " fitted to " + vItem.name + " (bench work: downtime, a garage, and Engineering Tools).");
  }
  function removeVehicleMod(vKey, key) { setVehicleMods(vKey, function (l) { return l.filter(function (k) { return k !== key; }); }); }
  function tryInstall(it, wKey, lo, slotKey, key) {
    var part = WP().byKey[key]; if (!part) return;
    // The frame gate, checked by the WRITER and not only by the picker that feeds it.
    // Unreachable through the dropdown, which only ever offers fitting Parts, and that is
    // exactly why it belongs here: "Fits" is a hard gate and the only thing enforcing it
    // was a filter on a list. The vehicle bench already guards its own install this way
    // (see installVehicleMod). Cheap, and it keeps the rule in the same place as the rule.
    if (!partFits(part, it)) { toast(part.name + " fits " + part.fits + "; the " + it.name + " is not."); return; }
    if (availablePartQty(store.active(), part) <= 0) { toast("You do not own a free " + part.name + ". Buy it in the gray market first."); return; }
    var need = part.parts || 1;
    var room = slotCountFor(it, lo) - installedCount(lo);
    if (need > room) {
      toast(need > 1 && room > 0
        ? part.name + " counts as " + need + " Parts and this weapon has room for " + room + " more. Over-Engineering past the Slot Count makes it a Prototype-tier Project with a Mandatory Flaw."
        : "Slot Count is full. Over-Engineering past it makes this a Prototype-tier Project with a Mandatory Flaw; track it as a Project.");
      return;
    }
    var installed = allInstalledKeys(lo);
    var conflictKey = installed.find(function (k) { var ip = WP().byKey[k]; return (part.excludes || []).indexOf(k) !== -1 || (ip && (ip.excludes || []).indexOf(key) !== -1); });
    if (conflictKey) { toast(part.name + " cannot share a build with " + (WP().byKey[conflictKey] || {}).name + "."); return; }
    setLoadout(wKey, function (wp) {
      if (slotKey === "utility") { wp.utility = wp.utility || []; if (wp.utility.length < 2) wp.utility.push(key); }
      else wp[slotKey] = key;
    });
    toast(part.name + (part.partType === "Mod" ? " worked in (Mod: needs Downtime + kit)" : " snapped on") + " · " + it.name);
  }
  function removePart(wKey, slotKey, key) {
    setLoadout(wKey, function (wp) {
      if (slotKey === "utility") wp.utility = (wp.utility || []).filter(function (k) { return k !== key; });
      else wp[slotKey] = null;
    });
  }
  function slotCard(ch, it, wKey, lo, sd) {
    var slotKey = sd.key;
    var installed = slotKey === "utility" ? (lo.utility || []) : (lo[slotKey] ? [lo[slotKey]] : []);
    var cat = weaponCategory(it);
    var subLabel = cat === "melee" ? sd.melee : cat === "bowfire" ? sd.bow : sd.firearm;
    var kids = [el("div.row.between.wrap", { style: { alignItems: "baseline", marginBottom: "4px" } }, [
      el("span", { style: { fontFamily: "var(--disp)", fontSize: "10px", letterSpacing: ".12em", color: "var(--text3)" }, text: sd.name.toUpperCase() + (sd.capacity ? " · holds " + sd.capacity : "") }),
      el("span.help", { style: { margin: 0, fontSize: "10px" }, text: subLabel })
    ])];
    if (subLabel === "N/A") { kids.push(el("p.help", { style: { margin: 0, fontSize: "11px" }, text: "Not applicable to this weapon." })); return el("div", { style: { padding: "8px 10px", border: "1px solid var(--border2)", borderRadius: "4px", background: "rgba(0,0,0,.12)", opacity: .55 } }, kids); }
    installed.forEach(function (key) {
      var p = WP().byKey[key]; if (!p) return;
      var pick = partChoiceOf(ch, wKey, p);
      kids.push(el("div.row.between.wrap", { style: { gap: "8px", alignItems: "center", padding: "5px 0", borderTop: "1px solid rgba(35,48,68,.4)" } }, [
        el("div", { style: { flex: "1 1 160px", minWidth: 0 } }, [
          el("div.row.wrap", { style: { gap: "6px", alignItems: "center" } }, [
            el("span", { style: { fontWeight: 600, fontSize: "12.5px" }, text: p.name }),
            toolkitChip("part", p.key),
            partChip(p.partType, p.partType === "Mod" ? "var(--ember)" : "var(--text2)"),
            partChip(p.legality, LEGAL_COLOR[p.legality]),
            showAvail() ? partChip(p.rarity, AVAIL_COLOR[p.rarity] || "var(--text3)") : null
          ]),
          // a Part with an install-time choice grants what was chosen, not both halves of its row
          dmgReadout(el("p.help", { style: { margin: "2px 0 0", fontSize: "11px" } }), pick ? pick.label : p.grants),
          p.choice ? partChoiceRow(ch, wKey, p, pick) : null
        ]),
        el("button.btn.sm", { title: "Remove " + p.name, style: { color: "var(--text3)" }, onclick: function () { removePart(wKey, slotKey, key); } }, "✕")
      ]));
    });
    var full = slotKey === "utility" ? installed.length >= 2 : installed.length >= 1;
    var capReached = installedCount(lo) >= slotCountFor(it, lo);
    // a Toolkit Part is no longer sold, so it counts as an option here only when one is owned
    var fitting = fittingParts(it, slotKey).filter(function (p) {
      return installed.indexOf(p.key) === -1 && (!toolkitKey("part", p.key) || ownedQtyOf(ch, p.name) > 0);
    });
    var ownedOpts = fitting.filter(function (p) { return availablePartQty(ch, p) > 0; });
    if (full) {
      kids.push(el("p.help", { style: { margin: "5px 0 0", fontSize: "10.5px", color: "var(--text4)" }, text: slotKey === "utility" ? "Both Utility Parts fitted." : "Slot filled." }));
    } else if (capReached) {
      kids.push(el("p.help", { style: { margin: "5px 0 0", fontSize: "10.5px", color: "var(--warn)" }, text: "Slot Count full; remove a Part or Over-Engineer (Prototype Project)." }));
    } else if (ownedOpts.length) {
      kids.push(el("select", { style: { marginTop: "5px", fontSize: "11px", width: "auto", maxWidth: "100%" }, onchange: function (e) { var k = e.target.value; e.target.value = ""; if (k) tryInstall(it, wKey, lo, slotKey, k); } },
        [el("option", { value: "", text: "+ install from stash" })].concat(ownedOpts.map(function (p) {
          var av = availablePartQty(ch, p);
          return el("option", { value: p.key, text: p.name + toolkitSuffix("part", p.key) + " · " + p.partType + (p.parts > 1 ? " · " + p.parts + " Parts" : "") + (av > 1 ? " ×" + av : "") });
        }))));
    } else if (fitting.length) {
      kids.push(el("p.help", { style: { margin: "5px 0 0", fontSize: "10.5px", color: "var(--text3)" }, text: "You own no Parts for this slot. Buy Mods & Accessories in the gray market." }));
    } else {
      kids.push(el("p.help", { style: { margin: "5px 0 0", fontSize: "10.5px", color: "var(--text4)" }, text: "No Parts fit this weapon's " + sd.name + " slot." }));
    }
    /* Owned but does not fit THIS frame. Worth a line of its own since Reach
       arrived as a frame: before it, "Fits" for melee was Any Melee or Blades, so owning a Handling
       Part and standing at a Longsword meant it went on. Now a player can own two Extended
       Shafts, see "You own no Parts for this slot", and have no way to learn that the mod
       is shaft-only. The Garage says exactly this for a chassis mismatch; the same sentence
       belongs here. Listed whatever the slot's state, because a full slot does not explain
       a misfit either. */
    var misfit = (WP().parts || []).filter(function (p) {
      return p.slot === slotKey && !partFits(p, it) && ownedQtyOf(ch, p.name) > 0;
    });
    if (misfit.length) {
      kids.push(el("p.help", { style: { margin: "4px 0 0", fontSize: "10.5px", color: "var(--warn)" },
        text: "Owned but will not fit a " + it.name + ": "
            + misfit.map(function (p) { return p.name + " (fits " + p.fits + ")"; }).join(", ") + "." }));
    }
    return el("div", { style: { padding: "8px 10px", border: "1px solid var(--border2)", borderRadius: "4px", background: "rgba(0,0,0,.12)" } }, kids);
  }
  function ballisticsBench(ch) {
    var out = [];
    var weapons = ownedWeapons(ch);
    if (!weapons.length) {
      out.push(el("div.muted-box", { style: { padding: "28px 20px", textAlign: "center", borderColor: "var(--ember)" },
        html: "<div style='font-family:var(--disp);font-size:13px;letter-spacing:.18em;color:var(--ember)'>⊚ NO WEAPONS ON THE BENCH</div><div style='font-size:12px;color:var(--text3);margin-top:8px'>Acquire a weapon in the gray market or your stash, then bring it here to customize.</div>" }));
      return out;
    }
    // _benchWeapon holds an entry KEY, so selecting "the second Quarterstaff" is a thing
    // the bench can express. A stale key (the piece was sold) falls back to the first row.
    if (!_benchWeapon || !weapons.some(function (w) { return w.key === _benchWeapon; })) _benchWeapon = weapons[0].key;
    out.push(el("div.row.wrap", { style: { gap: "6px", marginBottom: "10px", alignItems: "center" } },
      [el("span.mono", { style: { fontSize: "10px", color: "var(--text3)", letterSpacing: ".1em", marginRight: "4px" }, text: "ON THE BENCH" })].concat(
        weapons.map(function (w) {
          var on = _benchWeapon === w.key;
          return el("button.btn.sm" + (on ? ".primary" : ""), { onclick: (function (k) { return function () { _benchWeapon = k; EN.app.render(); }; })(w.key) }, w.label);
        }))));
    var row = weapons.find(function (w) { return w.key === _benchWeapon; }) || weapons[0];
    var it = row.it, wKey = row.key;
    var lo = weaponLoadout(ch, wKey);

    if (it.signature) {
      out.push(benchToolkitChip(EN.ui.panel(row.label, it.group.toUpperCase() + " · SIGNATURE", [
        el("p.help", { style: { margin: 0 } }, [
          document.createTextNode("Signature weapon: 0 customization slots. It arrives complete, with fixed Parts and a built-in property you cannot replicate with bolt-ons. Its power lives in the wielder, not the rails. "),
          EN.ui.ruleChip("gr-weapons/using-a-signature-weapon")
        ])
      ], { corners: true }), it));
      return out;
    }

    var count = installedCount(lo), max = slotCountFor(it, lo), legal = aggregateLegality(it, lo);
    var profSel = el("select", { style: { fontSize: "11px", width: "auto" }, onchange: function (e) { var v = e.target.value; setLoadout(wKey, function (wp) { wp._profile = v; }); } },
      (WP().profiles || []).filter(function (p) {
        // the Signature profile left with the Signature Weapons chapter; a saved pick still shows
        var L = EN.launch;
        return p.key !== "signature" || lo._profile === "signature"
          || !(L && L.holds && L.holds.toolkit && L.toolkit && L.toolkit.signature);
      }).map(function (p) { return el("option", { value: p.key, selected: lo._profile === p.key, text: p.name + (p.count != null ? " (" + p.count + ")" : "") }); }));
    var header = el("div.row.between.wrap", { style: { gap: "10px", alignItems: "center", marginBottom: "10px" } }, [
      el("div.row.wrap", { style: { gap: "8px", alignItems: "center" } }, [
        el("span.mono", { style: { fontSize: "18px", color: count > max ? "var(--danger)" : "var(--ember)" }, html: count + " <span style='font-size:12px;color:var(--text3)'>/ " + max + " slots</span>" }),
        partChip(legal, LEGAL_COLOR[legal]),
        el("span.help", { style: { margin: 0, fontSize: "10.5px" }, text: legal === (it.legality || "Legal") ? "as a scanner reads it" : "scanner reads it as " + legal + " (was " + (it.legality || "Legal") + ")" })
      ]),
      el("div.row.wrap", { style: { gap: "6px", alignItems: "center" } }, [el("span.help", { style: { margin: 0, fontSize: "10px" }, text: "PROFILE" }), profSel])
    ]);
    var grid = el("div.grid2", { style: { gap: "10px" } }, (WP().slots || []).map(function (sd) { return slotCard(ch, it, wKey, lo, sd); }));
    /* The tag reads the die this piece actually rolls: Oomph from its Parts (and any other
       source in scope) steps the printed die, and a Versatile weapon shows the grip in use.
       Asked of the engine (weaponGrip) so the bench, the weapon row and the damage tray agree. */
    var grip = ENG().weaponGrip ? ENG().weaponGrip(ch, it, wKey) : null;
    var dmgText = (grip && grip.dice && it.damage) ? String(it.damage).replace(/^\s*\d+d\d+/, grip.dice) : (it.damage || "");
    var benchPanel = EN.ui.panel(row.label, it.group.toUpperCase() + " · " + dmgText, [
      el("p.help", { style: { margin: "0 0 8px", fontSize: "11.5px" } }, [
        document.createTextNode("One Part per slot (Utility holds two, and both count against the Slot Count). Accessories snap on anytime; Mods are bench work in Downtime with a kit. The strictest legality on the build is what a scanner reports. "),
        EN.ui.ruleChip("gr-custom/installing-parts")
      ]),
      header, grid,
      el("p.help", { style: { margin: "10px 0 0", fontSize: "10.5px", color: "var(--text3)" }, text: WP().rules ? WP().rules.dieStep + " " + WP().rules.stabilized : "" })
    ], { corners: true });
    // the header tag is the weapon's damage readout: panel() prints it as text, so its type words become icons here
    var benchTag = benchPanel.querySelector(".panel-h > .tag");
    if (benchTag && it.damage) {
      EN.ui.clear(benchTag); dmgReadout(benchTag, it.group.toUpperCase() + " · " + dmgText);
      // the why (Oomph sources, the Parts cap, anything lost past 1d12) rides as the tag's hover
      if (grip && grip.oomph && grip.oomph.note) benchTag.setAttribute("title", grip.oomph.note);
    }
    out.push(benchToolkitChip(benchPanel, it));
    return out;
  }

  /* ============================ ARMOR INTEGRITY ============================
     Armor Repair, the rule behind the four features that said "until repaired
     during Downtime" and had nothing behind them. A suit's catalog DR is its BASE
     and its ceiling; ch.armorWear says how much of it is currently gone, keyed on
     the equipment ENTRY, so this panel lists PIECES and not item types: two Kevlar
     Weaves are two rows with two independent tracks.

     Two lanes, both priced per point restored off the suit's LISTED price (its
     Buyout when it is leased, per CRAFT().listPrice), both read out of
     EN.crafting.armorRepair so the numbers live in the rules data:

       SHOP    10 percent per point, a day of Downtime, no roll. Pays on the spot.
       BENCH    5 percent per point in parts, opened as a Simple Project using
                Engineering on the Fabrication bench, where it rolls, salvages and
                completes like any other Project. A Portable Fabrication Rig prints
                the plate from stock, so its parts cost is 0.

     Per POINT means per point: each piece carries a points picker, so a Freelancer
     with three points gone and 200 Glimmer can buy one back. Both lanes price the
     number that is picked.

     There is NO crafter gate on either lane, and that is deliberate rather than an
     omission. The Project tier's `skillTier` is the Handbook's Required Skill Tier,
     and the author ruled (19 October 2026, ruling 2) that it WARNS and never gates:
     everywhere a Project starts or is worked (these lanes, Blueprints, custom
     Projects, the rebuild below, the Project card) a crafter below it sees a
     "Below the Required Skill Tier (...)" chip (tbBelowTierChip) and can still do
     the work, and an untrained crafter also pays for it in the roll at +2 Snag per
     Work Interval. A gate here and nowhere else was worse than no gate at all,
     because it closed the cheap lane and left the expensive one open. See the note
     above belowRequiredTier in crafting.js.

     A suit at 0 DR is not repairable at all: the button routes to an ordinary
     Project at the item's own tier and full parts cost, exactly the Project the
     Blueprints panel would open for it. */
  function armorRepairRules() { return (CRAFT().armorRepair) || {}; }
  // How many points this piece is currently set to buy back: the player's pick,
  // clamped live to what the suit has actually lost, defaulting to all of it.
  function armorPtsFor(st) {
    var want = _armorPts[st.key];
    if (typeof want !== "number" || !(want > 0)) want = st.lost;
    return Math.max(1, Math.min(Math.floor(want), st.lost));
  }
  function setArmorPts(st, n) {
    _armorPts[st.key] = Math.max(1, Math.min(n, st.lost));
    EN.app.render();
  }
  // The character's live tier in a craft skill, asked of the engine rather than of
  // ch.proficiencies, so trained-by-feature floors count the way they do everywhere.
  function craftSkillTier(ch, skillName) {
    var key = EN.engine.skillKeyOf ? EN.engine.skillKeyOf(skillName) : null;
    return key && EN.engine.effectiveSkillTier ? EN.engine.effectiveSkillTier(ch, key) : "untrained";
  }
  function ownsFabRig(ch) {
    var nm = armorRepairRules().freeParts;
    return !!nm && (ch.equipment || []).some(function (e) { return e && e.name === nm && (e.qty == null || e.qty > 0); });
  }
  // Damage and its undo both go through the engine's one writer, so the bench and
  // the Defenses row clamp the same way and spend the quality edge the same way.
  function markArmorDR(st, delta) {
    var res = null;
    store.update(function (c) { res = EN.engine.applyArmorDamage(c, st.key, delta); });
    if (res && res.absorbed) toast(st.name + ": the freshly seated plate absorbs the hit. No DR lost.");
    else if (res && delta > 0 && res.breached) toast(st.name + " is breached at 0 DR; rebuilding it is a full Project.");
    EN.app.render();
  }
  // The shop lane: no roll, a day of Downtime, Glimmer off the top. Restoring is
  // always toward the base and never past it, because the points paid for are
  // clamped to what the piece has actually lost.
  //
  // The debit and the restore happen inside ONE store.update, against state re-read
  // live in that same tick, and the count that is charged for is the count that is
  // restored. That is the whole point: the two cannot be separated by any ordering,
  // so no sequence of clicks, no stale render and no double-fire can take Glimmer
  // for DR it did not give back. It used to price and check the purse off the `st`
  // captured when the row was rendered and then apply the delta to whatever the
  // character looked like later. The lease ledger already guards its own writes this
  // way ("re-check live: a double-fire cannot double-charge"); this is that.
  function armorShopRepair(st, points) {
    var AR = armorRepairRules();
    var done = null, short = null;
    store.update(function (c) {
      var live = EN.engine.armorState(c, st.key);
      var pts = Math.max(0, Math.min(Math.floor(points || 0), live.lost));
      if (!pts) return;                                     // nothing left to buy back: charge nothing
      var cost = AR.shopCost(live.item, pts);
      if (cost > (c.glimmer || 0)) { short = cost; return; }
      var res = EN.engine.applyArmorDamage(c, st.key, -pts);  // the one writer; it is what stops DR passing the base
      var restored = live.lost - res.lost;                    // what the writer actually gave back
      if (restored <= 0) return;                              // it gave nothing, so it takes nothing
      c.glimmer = (c.glimmer || 0) - AR.shopCost(live.item, restored);
      done = { pts: restored, cost: AR.shopCost(live.item, restored), current: res.current, base: res.base, name: live.name };
    }, { ledger: function () { return "Armor repair at a shop" + (done ? ": " + done.name : ""); } });
    if (short != null) { toast("Not enough Glimmer for the shop repair (" + fmtG(short) + ")."); return; }
    if (!done) { toast(st.name + " has no DR to buy back."); EN.app.render(); return; }
    delete _armorPts[st.key];   // the pick was spent; the row re-defaults to whatever is still gone
    toast(done.name + " repaired to " + done.current + " of " + done.base + " DR for " + fmtG(done.cost) + ". " + AR.shopTime + ".");
    EN.app.render();
  }
  // The bench lane: hand the work to the Projects system and get out of the way.
  // The Project carries which piece it repairs and how many points it buys back,
  // and tbComplete applies them.
  function armorBenchProject(ch, st, points) {
    var AR = armorRepairRules();
    var pts = Math.max(0, Math.min(points, st.lost));
    if (!pts) return;
    tbStart({
      kind: "repair",
      name: "Repair " + st.name + " (+" + pts + " DR)",
      itemName: st.name,
      skill: AR.benchSkill || "Engineering",
      tier: AR.benchTier || "simple",
      materialCost: ownsFabRig(ch) ? 0 : AR.benchCost(st.item, pts),
      addOnComplete: false,
      repairKey: st.key,
      repairPoints: pts
    });
    delete _armorPts[st.key];
    _bench = "fab";   // the Project is live on the Fabrication bench; land the player on it
    EN.app.render();
  }
  // A breached suit is a rebuild, not a repair: the ordinary Project the Blueprints
  // panel would open for this item, at full parts cost, restoring the whole base.
  // Parts are half the LISTED price, so a leased suit rebuilds off its Buyout and
  // not off the deposit it takes to walk out wearing one.
  function armorRebuildProject(st) {
    var it = st.item || {};
    tbStart({
      kind: "repair",
      name: "Rebuild " + st.name,
      itemName: st.name,
      skill: CRAFT().skillForItem(it),
      // The book names this tier outright ("Rebuilding it is a Standard Project"), so it
      // does not float with the suit's availability the way a Blueprint's does.
      tier: armorRepairRules().rebuildTier || "standard",
      materialCost: armorRepairRules().rebuildCost(it),
      addOnComplete: false,
      repairKey: st.key,
      repairPoints: st.base
    });
    _bench = "fab";   // the Project is live on the Fabrication bench; land the player on it
    EN.app.render();
  }
  function armorIntegrityPanel(ch) {
    var AR = armorRepairRules();
    var pieces = (EN.engine.ownedArmorPieces ? EN.engine.ownedArmorPieces(ch) : []).filter(function (p) { return p.base > 0; });
    var engTier = craftSkillTier(ch, AR.benchSkill || "Engineering");
    var benchTierName = CRAFT().tier(AR.benchTier || "simple").name;
    var needTier = CRAFT().tier(AR.benchTier || "simple").skillTier || "proficient";
    var needName = (((EN.rules || {}).profTiers || {})[needTier] || {}).name || needTier;
    // Advisory, exactly as it is on every other Project: an untrained crafter may open
    // the work and pays the ordinary untrained price for it, +2 Snag per Work Interval.
    var engUntrained = engTier === "untrained";
    var hasRig = ownsFabRig(ch);
    /* The advisory has to appear on BOTH lanes this panel opens, and it used to appear
       on only the cheap one. The whole justification for leaving the tier expectation
       advisory is that it is communicated and paid for rather than enforced, and the
       communication was landing on the 𝒢138 Simple bench Project while the 𝒢460
       Standard rebuild beside it, which expects the same Proficient and takes the same
       +2 Snag, said nothing at all.
       The rebuild's skill is the ITEM's, not the bench lane's: Resonant Carapace, Aegis
       Shroud and Reliquary Shell rebuild under Esoterica, so reusing the Engineering
       reading here would have printed the wrong skill's training. */
    function untrainedChip(skillName, tierKey) {
      if (craftSkillTier(ch, skillName) !== "untrained") return null;
      var tn = CRAFT().tier(tierKey).name;
      var need = CRAFT().tier(tierKey).skillTier || "proficient";
      var needNm = (((EN.rules || {}).profTiers || {})[need] || {}).name || need;
      return tagChip("UNTRAINED +2 SNAG", "var(--warn)",
        "A " + tn + " Project requires " + skillName + " " + needNm + ". Untrained you can still do the work; every Work Interval adds +2 Snag Dice, the same as any other Project.");
    }
    // the lanes' one-line hint stays (the buttons need it); the full rule is the Codex's Armor Repair entry
    var kids = [el("p.help", { style: { margin: "0 0 8px", fontSize: "11.5px" } }, [
      EN.ui.ruleLink("gr-craft/armor-repair", "Armor Repair"),
      document.createTextNode(": " + (AR.intro || "") + " " + (AR.shopText || "") + " " + (AR.benchText || ""))
    ])];
    if (!pieces.length) {
      kids.push(el("p.help", { style: { margin: "6px 0 0", fontSize: "11px", color: "var(--text3)" }, text: "No armor in your Stash to keep in the fight." }));
      return EN.ui.panel("Armor Integrity", "DR TRACK · REPAIR LANES", kids, { corners: true });
    }
    pieces.forEach(function (st) {
      // The suit's LISTED price: for a leased suit that is its Buyout, not the
      // buy-in it took to put it on. Everything below prices off this.
      var price = CRAFT().listPrice(st.item);
      var leased = !!(st.item && st.item.upkeep);
      // A row with no Glimmer price at all is priced off its Nexus asking figure, and
      // the label has to say so rather than claim a list price the catalog does not
      // print. The Reliquary Shell's own text is "Rarely offered for sale (◎2+)": that
      // is a floor, not a figure, and calling the number derived from it a "list price"
      // asserts something the book does not.
      var nexusOnly = !leased && !(st.item && st.item.price > 0) && price > 0;
      var priceLabel = leased ? " Buyout" : (nexusOnly ? " value at its " + (st.item.nexus || "Nexus") + " asking figure" : " list price");
      var worn = ch.equippedArmor === st.key;
      var head = el("div.row.between.wrap", { style: { gap: "8px", alignItems: "center" } }, [
        el("div.row.wrap", { style: { gap: "7px", alignItems: "center", flex: "1 1 auto", minWidth: 0 } }, [
          el("span", { style: { fontWeight: 600, fontSize: "13px" }, text: st.name }),
          worn ? tagChip("WORN", "var(--gold)", "This is the suit you have on") : null,
          el("span.mono", { title: "Current DR out of the suit's printed base",
            style: { fontSize: "13px", color: st.breached ? "var(--danger)" : (st.damaged ? "var(--warn)" : "var(--success)") },
            text: st.current + " / " + st.base + " DR" }),
          el("span.mono", { style: { fontSize: "12px", color: "var(--text3)" }, text: "□".repeat(st.current) + "■".repeat(st.lost) }),
          st.breached ? tagChip("BREACHED", "var(--danger)", AR.breachedText) : null,
          /* This bench repairs the SUIT, so the numbers beside it are the suit's own: a Premium
             plan's layer is not plating and cannot be hammered back. Saying so here stops the
             row reading as though it disagrees with the sheet, which counts the layer too. */
          st.premiumDR ? tagChip("+" + st.premiumDR + " PLAN", "var(--success)",
            "A live Premium plan adds " + st.premiumDR + " DR on top of this suit. It is a service, not plating: it takes no damage and nothing here repairs it.") : null,
          st.guard ? tagChip("PLATE SEATED", "var(--success)", AR.qualityText) : null
        ]),
        el("div.row.wrap", { style: { gap: "6px", alignItems: "center" } }, [
          el("button.btn.sm", { disabled: st.breached, title: "Mark 1 point of DR lost (Demolition Engine on worn armor, a Hand Razors crit, a caustic environment)",
            style: { color: "var(--danger)", borderColor: "var(--danger)" },
            onclick: function () { markArmorDR(st, 1); } }, "− DR"),
          st.lost > 0 ? el("button.btn.sm", { title: "Undo one point of DR loss. A misclick fix, not a repair.",
            style: { color: "var(--text3)" },
            onclick: function () { markArmorDR(st, -1); } }, "↶ UNDO") : null
        ])
      ]);
      var lanes;
      if (st.breached) {
        var rebuild = AR.rebuildCost(st.item || {});
        // the tier the Project actually opens at (the book: "Rebuilding it is a Standard Project"),
        // not the Availability-derived Blueprint tier, which said "Advanced" for a Rare suit
        var rbSkill = CRAFT().skillForItem(st.item || {}), rbTier = AR.rebuildTier || "standard";
        lanes = el("div.row.wrap", { style: { gap: "8px", alignItems: "center", marginTop: "7px" } }, [
          el("span.help", { style: { margin: 0, fontSize: "11px", color: "var(--danger)" }, text: AR.breachedText }),
          el("button.btn.sm.primary", { title: "Open a full Project for this suit at " + fmtG(rebuild) + " in parts, half its " + fmtG(price) + priceLabel + ", restoring all " + st.base + " DR"
              + " · " + CRAFT().tier(rbTier).name + " Project using " + rbSkill,
            onclick: function () { armorRebuildProject(st); } }, "⚒ REBUILD PROJECT · " + fmtG(rebuild)),
          untrainedChip(rbSkill, rbTier),
          tbBelowTierChip(ch, rbSkill, rbTier)
        ]);
      } else if (!st.lost) {
        lanes = el("p.help", { style: { margin: "6px 0 0", fontSize: "11px", color: "var(--text4)" }, text: "Undamaged. Nothing to repair." });
      } else {
        // Per POINT: pick how much of the loss to buy back, and both lanes price
        // exactly that. Defaults to the whole loss, so the common case is one click.
        var pts = armorPtsFor(st);
        var shop = AR.shopCost(st.item, pts), bench = hasRig ? 0 : AR.benchCost(st.item, pts);
        var perPoint = AR.shopCost(st.item, 1);
        var priceNote = fmtG(perPoint) + " per point at this suit's " + fmtG(price) + priceLabel
          + (leased ? " (" + String(AR.leasedText || "").replace(/\.$/, "").replace(/^A /, "a ") + ")"
                    : (nexusOnly ? " (this suit has no Glimmer price; the figure is its Nexus asking value at the ledger rate)" : "")) + ".";
        lanes = el("div.row.wrap", { style: { gap: "8px", alignItems: "center", marginTop: "7px" } }, [
          el("div.row", { style: { gap: "4px", alignItems: "center" } }, [
            el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em", marginRight: "2px" }, text: "REPAIR" }),
            el("button.btn.sm", { disabled: pts <= 1, title: "Buy back one point fewer",
              style: { padding: "1px 7px" }, onclick: function () { setArmorPts(st, pts - 1); } }, "−"),
            el("span.mono", { title: "Points of DR this repair buys back, out of the " + st.lost + " this suit has lost",
              style: { fontSize: "12px", minWidth: "42px", textAlign: "center", color: "var(--text)" }, text: pts + " / " + st.lost }),
            el("button.btn.sm", { disabled: pts >= st.lost, title: "Buy back one point more",
              style: { padding: "1px 7px" }, onclick: function () { setArmorPts(st, pts + 1); } }, "+")
          ]),
          el("button.btn.sm", { title: (AR.shopText || "") + " " + priceNote,
            style: { color: "var(--gold)", borderColor: "var(--gold)" },
            onclick: function () { armorShopRepair(st, pts); } }, "▤ SHOP · " + fmtG(shop)),
          el("button.btn.sm", {
            title: (AR.benchText || "") + " Opens a " + benchTierName + " Project on the Fabrication bench"
              + (hasRig ? " with parts printed by your " + AR.freeParts + "." : " for " + fmtG(bench) + " in parts.")
              + (engUntrained ? " Your " + (AR.benchSkill || "Engineering") + " is untrained: the Project requires " + needName + ", so every Work Interval runs with +2 Snag." : ""),
            style: { color: "var(--accent)", borderColor: "var(--accent)" },
            onclick: function () { armorBenchProject(ch, st, pts); } },
            "⚒ BENCH · " + (hasRig ? "PARTS FREE" : fmtG(bench))),
          untrainedChip(AR.benchSkill || "Engineering", AR.benchTier || "simple"),
          tbBelowTierChip(ch, AR.benchSkill || "Engineering", AR.benchTier || "simple"),
          hasRig ? tagChip("FAB RIG", "var(--accent)", AR.freeParts + ": prints the plate from stock, so the parts cost nothing.") : null
        ]);
      }
      kids.push(el("div.feature", { style: { borderLeftColor: st.breached ? "var(--danger)" : (st.damaged ? "var(--warn)" : "var(--success)") } }, [head, lanes]));
    });
    kids.push(el("p.help", { style: { margin: "10px 0 0", fontSize: "10.5px", color: "var(--text3)" },
      text: "Rate check: at 10 percent per point the shop lane re-plates a 5 DR suit for half its price, the same ratio the crafting rules charge in materials to build one from scratch. " + (AR.qualityText || "") }));
    return EN.ui.panel("Armor Integrity", "DR TRACK · SHOP & BENCH REPAIR", kids, { corners: true });
  }

  function impactTable(ch) {
    var out = [armorIntegrityPanel(ch)];
    var armors = ownedArmor(ch);
    if (!armors.length) {
      out.push(el("div.muted-box", { style: { padding: "28px 20px", textAlign: "center", borderColor: "var(--success)" },
        html: "<div style='font-family:var(--disp);font-size:13px;letter-spacing:.18em;color:var(--success)'>⛨ NO ARMOR ON THE BENCH</div><div style='font-size:12px;color:var(--text3);margin-top:8px'>Acquire armor in the gray market or your stash, then bring it here to fit Armor Mods.</div>" }));
      return out;
    }
    // _benchArmor holds an entry KEY, so "the second Courier Shell" is addressable
    if (!_benchArmor || !armors.some(function (a) { return a.key === _benchArmor; })) _benchArmor = armors[0].key;
    out.push(el("div.row.wrap", { style: { gap: "6px", marginBottom: "10px", alignItems: "center" } },
      [el("span.mono", { style: { fontSize: "10px", color: "var(--text3)", letterSpacing: ".1em", marginRight: "4px" }, text: "ON THE BENCH" })].concat(
        armors.map(function (a) {
          var on = _benchArmor === a.key;
          return el("button.btn.sm" + (on ? ".primary" : ""), { onclick: (function (k) { return function () { _benchArmor = k; EN.app.render(); }; })(a.key) }, a.label);
        }))));
    var aRow = armors.find(function (a) { return a.key === _benchArmor; }) || armors[0];
    var it = aRow.it, aKey = aRow.key;
    var lo = armorLoadout(ch, aKey);
    /* The bench addresses the PIECE now, so this header prints THAT piece's current DR
       instead of the catalog base plus an apology about not knowing which suit it was.
       Both numbers when it is damaged, because a suit at 2 of 4 wants both on one line. */
    var aSt = ENG().armorState ? ENG().armorState(ch, aKey) : null;
    var drTag = (aSt && aSt.base)
      ? (aSt.lost > 0 ? " · " + aSt.current + " OF " + aSt.base + " DR" : " · " + aSt.base + " DR")
      : (typeof it.dr === "number" ? " · " + it.dr + " BASE DR" : "");
    var tag = (it.group || "").toUpperCase() + drTag;
    var kids = [el("p.help", { style: { margin: "0 0 8px", fontSize: "11.5px" } }, [
      document.createTextNode("One mod per slot; only Modular armor carries slots (Integrated adds one). Every Armor Mod is bench work. The strictest legality on the suit is what a scanner reports. "),
      EN.ui.ruleChip("gr-custom/hosting-armor-mods")
    ])];

    if (!isModularArmor(it) || armorSlotCount(it) === 0) {
      kids.push(el("div.muted-box", { style: { padding: "18px", textAlign: "center", borderColor: "var(--border2)" },
        html: "<div style='font-size:12px;color:var(--text3)'>" + it.name + " is not <b>Modular</b>; it has no Mod Slots. Only Modular armor takes Armor Mods.</div>" }));
      out.push(benchToolkitChip(EN.ui.panel(aRow.label, tag, kids, { corners: true }), it));
      return out;
    }

    var slots = armorSlotCount(it), legal = aggregateArmorLegality(it, lo);
    kids.push(el("div.row.wrap", { style: { gap: "8px", alignItems: "center", marginBottom: "10px" } }, [
      el("span.mono", { style: { fontSize: "18px", color: lo.length > slots ? "var(--danger)" : "var(--success)" }, html: lo.length + " <span style='font-size:12px;color:var(--text3)'>/ " + slots + " mod slots</span>" }),
      tagChip(legal, LEGAL_COLOR[legal]),
      el("span.help", { style: { margin: 0, fontSize: "10.5px" }, text: legal === (it.legality || "Legal") ? "as a scanner reads it" : "scanner reads it as " + legal + " (was " + (it.legality || "Legal") + ")" })
    ]));
    lo.forEach(function (key) {
      var m = AM().byKey[key]; if (!m) return;
      kids.push(el("div.row.between.wrap", { style: { gap: "8px", alignItems: "center", padding: "6px 0", borderTop: "1px solid rgba(35,48,68,.4)" } }, [
        el("div", { style: { flex: "1 1 200px", minWidth: 0 } }, [
          el("div.row.wrap", { style: { gap: "6px", alignItems: "center" } }, [
            el("span", { style: { fontWeight: 600, fontSize: "13px" }, text: m.name }),
            toolkitChip("armorMod", m.key),
            partChip(m.legality, LEGAL_COLOR[m.legality]),
            showAvail() ? partChip(m.rarity, AVAIL_COLOR[m.rarity] || "var(--text3)") : null
          ]),
          el("p.help", { style: { margin: "2px 0 0", fontSize: "11px" }, title: m.effect, text: m.grants })
        ]),
        el("button.btn.sm", { title: "Pull " + m.name, style: { color: "var(--text3)" }, onclick: function () { removeArmorMod(aKey, key); } }, "✕")
      ]));
      if (key === "ablative-coating") kids.push(ablativeControls(ch, aKey));
    });
    // a Toolkit mod is no longer sold, so it counts as an option here only when one is owned
    var fitting = (AM().mods || []).filter(function (m) {
      return armorModFits(m, it) && lo.indexOf(m.key) === -1 && (!toolkitKey("armorMod", m.key) || ownedQtyOf(ch, m.name) > 0);
    });
    var ownedOpts = fitting.filter(function (m) { return availableArmorModQty(ch, m) > 0; });
    if (lo.length >= slots) {
      kids.push(el("p.help", { style: { margin: "8px 0 0", fontSize: "10.5px", color: "var(--warn)" }, text: "Mod Slots full; pull a mod to fit another." }));
    } else if (ownedOpts.length) {
      kids.push(el("div.row.wrap", { style: { gap: "8px", alignItems: "center", marginTop: "8px" } }, [
        el("span", { style: { fontFamily: "var(--disp)", fontSize: "9.5px", letterSpacing: ".12em", color: "var(--text3)" }, text: "FIT A MOD" }),
        el("select", { style: { fontSize: "11px", width: "auto", maxWidth: "100%" }, onchange: function (e) { var k = e.target.value; e.target.value = ""; if (k) tryInstallArmorMod(it, aKey, lo, k); } },
          [el("option", { value: "", text: "+ fit from stash" })].concat(ownedOpts.map(function (m) {
            var av = availableArmorModQty(ch, m);
            return el("option", { value: m.key, text: m.name + toolkitSuffix("armorMod", m.key) + (av > 1 ? " ×" + av : "") });
          })))
      ]));
    } else if (fitting.length) {
      kids.push(el("p.help", { style: { margin: "8px 0 0", fontSize: "10.5px", color: "var(--text3)" }, text: "You own no mods that fit this suit. Buy Armor Mods in the gray market." }));
    } else {
      kids.push(el("p.help", { style: { margin: "8px 0 0", fontSize: "10.5px", color: "var(--text4)" }, text: "No Armor Mods fit this suit." }));
    }
    kids.push(el("p.help", { style: { margin: "10px 0 0", fontSize: "10.5px", color: "var(--text3)" }, text: AM().rules ? AM().rules.flatDR + " " + AM().rules.resistance : "" }));
    out.push(benchToolkitChip(EN.ui.panel(aRow.label, tag, kids, { corners: true }), it));
    return out;
  }

  /* ============================================================================
     TECH BAY (Crafting & Projects). Runs the Projects system: a tier sets a
     Target Progress, a craft Skill drives the roll, kits feed the pool, and each
     logged Work Interval moves Progress until the Target is met. Blueprints are
     derived from the gear catalog (materials = half list price). State lives on
     ch.projects, mutated through tbSetProjects (lazy-init like weaponParts).
     ============================================================================ */
  function CRAFT() { return EN.crafting || {}; }
  var _tbQuery = "";     // blueprint search
  var _tbForm = null;    // in-progress custom-project draft, or null

  var TB_TIER_COLOR = { simple: "var(--text3)", standard: "var(--accent)", advanced: "var(--gold)", prototype: "var(--ember)", relic: "var(--danger)" };
  var TB_SKILL_COLOR = { Engineering: "var(--ember)", Systems: "var(--accent)", Medtech: "var(--success)", Esoterica: "var(--flow)", Investigation: "var(--gold)", Awareness: "var(--gold)" };
  function tbMod(n) { n = n || 0; return (n >= 0 ? "+" : "") + n; }
  function tbChip(text, color, title) { return el("span.chip", { title: title || "", style: { fontSize: "9px", color: color, borderColor: color } }, text); }
  function tbTierChip(tierKey) {
    var t = CRAFT().tier(tierKey);
    // the tier also records its Required Skill Tier (the Handbook's cell, skillText); the Snag count
    // alone never says so (the Toolkit's Difficulty column is Admin-only now, so the hover carries
    // time and training only). A warning, not a gate: author ruling 2, 19 October 2026.
    var expects = t.skillTier ? " · Required Skill Tier: " + (t.skillText || (t.skillTier.charAt(0).toUpperCase() + t.skillTier.slice(1))) : "";
    return tbChip(t.name.toUpperCase() + (t.target ? " · " + t.target : ""), TB_TIER_COLOR[tierKey] || "var(--text2)", t.time + expects);
  }
  function tbSkillChip(skill) { return tbChip(skill, TB_SKILL_COLOR[skill] || "var(--text2)", "Primary Skill"); }
  /* The Required Skill Tier warning (the author's ruling 2 of 19 October 2026, social W13; the Handbook's
     Project Tiers column is REQUIRED Skill Tier). A crafter whose tier in the Project's primary Skill is
     below the Project tier's skillTier sees this chip and can still open and work the Project: it is a
     warning, never a gate. Untrained, every Work Interval also adds +2 Snag Dice (the UNTRAINED chip).
     The answer comes from EN.crafting.belowRequiredTier / requiredTierWarning (data/crafting.js); null
     when the crafter meets the tier, when the Skill is not a Skill, or when the data is not loaded. */
  function tbBelowTierChip(ch, skillName, tierKey) {
    var C = CRAFT();
    if (!skillName || !tierKey || !C.belowRequiredTier || !C.requiredTierWarning || !C.tier(tierKey)) return null;
    var mine = craftSkillTier(ch, skillName);
    if (!C.belowRequiredTier(mine, tierKey)) return null;
    return tbChip(C.requiredTierWarning(tierKey), "var(--warn)",
      "A " + C.tier(tierKey).name + " Project's Required Skill Tier is above your " + skillName + " (" + mine + "). You can still do the work"
      + (mine === "untrained" ? "; every Work Interval adds +2 Snag Dice." : "."));
  }

  // shared Dice Pool visuals live in EN.ui (also used by the #GRID Deep Run console)
  function tbDieFace(die, poolColor, animating) { return EN.ui.dieFace(die, poolColor, animating); }

  // the Attribute Matrix roll choreography, pointed at a Project's roll box:
  // EN.ui.animatePoolRoll scrambles the dice, then a final render reveals the
  // counted colors, totals, Margin, and the matching outcome.
  function tbAnimateRoll(id) {
    var rs = _tbRoll[id];
    var root = document.querySelector('[data-roll="' + id + '"]');
    if (!rs || !root) { if (rs) rs.animating = false; return; }
    var token = rs.animToken;
    EN.ui.animatePoolRoll(root, function () {
      if (rs.animToken === token) { rs.animating = false; EN.app.render(); }
    });
  }

  function tbSkill(d, name) { return (d.skills || []).find(function (s) { return (s.name || "").toLowerCase() === name.toLowerCase(); }); }

  // owned crafting kits, flagged Basic vs Proficient by the character's tool proficiencies.
  // kitEquivalent is how a piece of gear that is not itself a Skill Kit stands in for one:
  // a Trauma Rig's Medical Baseline makes it count as a Basic Medkit, or an Advanced Medkit
  // at Trauma Grade [2] and up, so it feeds a Medtech pool exactly like the kit it replaces.
  // Only the Rig you are running counts; spares sitting in the stash are just stock.
  // WHICH Rig that is, and whether it counts as owned at all, is entirely the engine
  // resolver's answer: the bench compares this row's own entry key against the resolved
  // rigKey and asks nothing else. So it has no ownership predicate of its own to drift
  // from the engine's, and two Rigs of the same tier no longer both match one live Rig
  // and grant its Edge twice.
  function tbKits(ch) {
    var cats = CRAFT().kitCategories || {};
    var profs = (ch.proficiencies && ch.proficiencies.tools) || {};
    var liveRigKey = EN.engine.rigStats(ch).rigKey;
    return (ch.equipment || []).map(function (e) {
      var it = findItem(e.name);
      if (!it || (it.bucket !== "kits" && !it.kitEquivalent)) return null;
      if (it.rigTier) { if (entryKey(e) !== liveRigKey) return null; }
      else if (!(e.qty > 0)) return null;
      var cat = it.category || "";
      if (!cats[cat]) return null;
      /* Tool Category Expertise: "You treat kits in this category as one quality grade
         higher than listed, up to the +3 Edge Dice maximum." The tier ladder was already
         stored and already cost Training Points, but nothing spent it: a crafter with
         Engineering Tools (Expertise) got exactly the catalog's Edge Dice at the bench.
         Mastery sits above Expertise on the same ladder and so carries the bump too. */
      var toolTier = ENG().effectiveGearTier(ch, "tools", cat);
      var listed = it.edgeDice || 0;
      var bumped = listed;
      if (listed > 0 && (toolTier === "expertise" || toolTier === "mastery")) bumped = Math.min(3, listed + 1);
      return { name: it.name, category: cat, skill: cats[cat], proficient: !!profs[cat], effect: it.effect || it.desc || "",
               edgeDice: bumped, listedEdgeDice: listed, toolTier: toolTier,
               edgeNote: bumped > listed
                 ? ((it.edgeNote ? it.edgeNote + ", " : "") + "one grade higher for Tool " +
                    (toolTier === "mastery" ? "Mastery" : "Expertise"))
                 : (it.edgeNote || null),
               requiresProficient: !!it.requiresProficient,
               kitEquivalent: it.kitEquivalent || null };
    }).filter(Boolean);
  }

  /* ---- Dice Pool assembly for the bench: Edge from the character, kits, and
     per-roll toggles; Snag from the Project's difficulty. Roll state (toggles,
     last roll result) is transient, keyed by project id. ---- */
  var _tbRoll = {};
  function tbRollState(id) { return (_tbRoll[id] = _tbRoll[id] || { kitsOff: {}, prep: false, narrative: false, result: null }); }
  // kits that can feed this skill's pool: matching skill, a real Edge grant, and
  // the proficiency their text demands; rollState can toggle one off for a roll
  function tbActiveKits(ch, skillName, rollState) {
    // a Project can name its kits whatever their skill (a Burner Relay built with Engineering still has the Codebreaker Suite)
    var named = (rollState && rollState.kitNames) || [];
    return tbKits(ch).filter(function (k) {
      return (k.skill === skillName || named.indexOf(k.name) !== -1) && k.edgeDice > 0 && (!k.requiresProficient || k.proficient) &&
             !(rollState && rollState.kitsOff[k.name]);
    });
  }
  // Only one Focus Caliber can apply to a single roll: gather every Focus that
  // could cover this Work Interval (the skill's own Focus plus a Tool Focus on
  // any active kit's category), then the roll applies exactly one, picked on
  // the project card's FOCUS toggle row (default: the skill's).
  function tbFocusCandidates(ch, d, s, kits) {
    var out = [];
    if (s && s.focus) {
      var sf = EN.engine.focusesFor(ch, "skill", s.key)[0];
      out.push({ key: "skill", label: "Caliber from " + s.name + (sf && sf.aspect ? " (" + sf.aspect + ")" : "") + " Focus", value: d.caliber || 1 });
    }
    var seen = {};
    (kits || []).forEach(function (k) {
      if (!k.category || seen[k.category]) return;
      seen[k.category] = 1;
      EN.engine.focusesFor(ch, "tools", k.category).forEach(function (f) {
        out.push({ key: "tool|" + k.category + "|" + (f.aspect || ""), label: "Caliber from " + k.category + (f.aspect ? " (" + f.aspect + ")" : "") + " Focus", value: d.caliber || 1 });
      });
    });
    return out;
  }
  function tbEdgeFor(ch, d, skillName, rollState) {
    var s = tbSkill(d, skillName);
    var kits = tbActiveKits(ch, skillName, rollState);
    var rs = rollState || {};
    var cands = tbFocusCandidates(ch, d, s, kits);
    var pick = cands.length ? (cands.find(function (c) { return c.key === rs.focusKey; }) || cands[0]) : null;
    rs.focusResolved = true;
    rs.focusPart = pick ? { label: pick.label + (cands.length > 1 ? " (one Focus per roll)" : ""), value: pick.value } : null;
    // a Specialization on an active kit's Tool Category stacks with its own
    // parent's Focus and with the skill's Specialization (different parents)
    rs.extraSpecParts = [];
    var seenSpec = {};
    kits.forEach(function (k) {
      if (!k.category || seenSpec[k.category]) return;
      seenSpec[k.category] = 1;
      var sp = EN.engine.specFor(ch, "tools", k.category);
      if (sp) rs.extraSpecParts.push({ label: "Specialization: " + k.category + (sp.aspect ? " (" + sp.aspect + ")" : ""), value: 2 });
    });
    var ep = CRAFT().edgePointsFor(s, d.caliber, kits, rs);
    return { skill: s, points: ep.points, parts: ep.parts, pool: EN.engine.buildEdgePool(ep.points), focusCands: cands, focusPick: pick };
  }
  function tbEdgeTip(e) {
    return e.parts.length ? e.parts.map(function (p) { return "+" + p.value + "  " + p.label; }).join("\n") : "No Edge sources yet; train the skill or buy a kit.";
  }
  function tbSnagPts(p, skillEntry) {
    var base = (p.snag != null) ? p.snag : (CRAFT().snagForTier[p.overEngineered ? "prototype" : p.tier] || 2);
    // untrained adds +2 Snag Dice to a Dice Pool per the core rules
    return { base: base, untrained: (skillEntry && skillEntry.untrained) ? 2 : 0, total: base + ((skillEntry && skillEntry.untrained) ? 2 : 0) };
  }
  function tbSetSnag(id, n) {
    tbSetProjects(function (list) {
      var pp = list.find(function (x) { return x.id === id; });
      if (pp) pp.snag = Math.max(0, Math.min(13, n));
    });
  }

  function tbRecipeClass(it) {
    if (isWeapon(it)) return "Weapons";
    if (it.kind === "armor") return "Armor";
    if (it.kind === "shield" || it.kind === "focus") return "Shields & Foci";
    if (CRAFT()._isAmmo && CRAFT()._isAmmo(it)) return "Ammo & Munitions";
    if (it.benchPart) return "Weapon Mods";
    if (it.armorMod) return "Armor Mods";
    if (it.bucket === "kits" || /Tools|Implements/i.test(it.category || "")) return "Tools & Kits";
    return "Field Gear";
  }

  /* ---- project state mutators (ch.projects) ---- */
  // opts.ledger names the money line when the change moves Glimmer (store.js ledgerSync)
  function tbSetProjects(fn, opts) { store.update(function (c) { c.projects = c.projects || []; fn(c.projects, c); }, opts); }
  function tbNewId() { return "prj_" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
  function tbFind(ch, id) { return (ch.projects || []).find(function (p) { return p.id === id; }); }

  function tbStart(spec) {
    var baseTarget = CRAFT().tier(spec.tier).target || 10;
    var over = !!spec.overEngineered;
    var p = {
      id: tbNewId(),
      name: (spec.name || "Untitled Project").trim() || "Untitled Project",
      kind: spec.kind || "build",
      itemName: spec.itemName || null,
      skill: spec.skill || "Engineering",
      tier: spec.tier || "standard",
      target: over ? Math.max(baseTarget, CRAFT().tier("prototype").target) : baseTarget,
      snag: CRAFT().snagForTier[over ? "prototype" : (spec.tier || "standard")] || 2,
      progress: 0,
      materialCost: spec.materialCost || 0,
      materialsSecured: false,
      salvaged: false,
      overEngineered: over,
      addOnComplete: spec.addOnComplete !== false && !!spec.itemName,
      // Armor Repair rides the ordinary Project: repairKey names the armor ENTRY
      // this work restores and repairPoints how much DR it buys back. tbComplete
      // applies them, clamped by the piece's own base, so a Project that outlived
      // the suit it was for quietly restores nothing instead of resurrecting it.
      repairKey: spec.repairKey || null,
      repairPoints: spec.repairPoints || 0,
      // a Burner Relay Build: the cipher it comes out loaded with, and the kits named for it
      relayCipher: spec.relayCipher || null,
      kits: spec.kits || null,
      log: [],
      createdAt: Date.now()
    };
    tbSetProjects(function (list) { list.push(p); });
    toast("Project started: " + p.name + " (" + CRAFT().tier(p.tier).name + ", Target " + p.target + ").");
  }
  function tbLog(id, outcomeKey) {
    var oc = CRAFT().outcome(outcomeKey); if (!oc) return;
    tbSetProjects(function (list) {
      var p = list.find(function (x) { return x.id === id; }); if (!p) return;
      p.log = p.log || [];
      p.log.push({ o: outcomeKey, d: oc.progress });
      p.progress = Math.min(p.target, (p.progress || 0) + oc.progress);
    });
  }
  function tbUndo(id) {
    tbSetProjects(function (list) {
      var p = list.find(function (x) { return x.id === id; }); if (!p || !(p.log || []).length) return;
      var last = p.log.pop();
      p.progress = Math.max(0, (p.progress || 0) - (last.d || 0));
    });
  }
  function tbToggleOverEng(id) {
    tbSetProjects(function (list) {
      var p = list.find(function (x) { return x.id === id; }); if (!p) return;
      p.overEngineered = !p.overEngineered;
      var base = CRAFT().tier(p.tier).target || 10;
      p.target = p.overEngineered ? Math.max(base, CRAFT().tier("prototype").target) : base;
      p.progress = Math.min(p.progress, p.target);
    });
  }
  function tbToggleSalvage(id) {
    tbSetProjects(function (list) { var p = list.find(function (x) { return x.id === id; }); if (p && !p.materialsSecured) p.salvaged = !p.salvaged; });
  }
  // Materials are paid for HERE, and materialsPaid records what actually left the
  // wallet. A Project that pays out in something other than an item (Armor Repair
  // pays in DR) has to be able to hand that money back if the payout turns out to be
  // nothing, and it cannot do that by re-deriving the price later: salvage may have
  // been toggled, or the rate may have moved.
  function tbSecure(id) {
    var ch = store.active(), p = tbFind(ch, id); if (!p) return;
    if (p.materialsSecured) return;                      // already paid; a double-fire cannot double-charge
    var cost = p.salvaged ? 0 : (p.materialCost || 0);
    if (cost > (ch.glimmer || 0)) { toast("Not enough Glimmer for materials (" + fmtG(cost) + ")."); return; }
    tbSetProjects(function (list, c) {
      var pp = list.find(function (x) { return x.id === id; }); if (!pp || pp.materialsSecured) return;
      c.glimmer = (c.glimmer || 0) - cost;
      pp.materialsSecured = true;
      pp.materialsPaid = cost;
    }, { ledger: "Workbench materials: " + p.name });
    toast(cost ? "Materials secured for " + fmtG(cost) + "." : "Salvaged; no Glimmer spent.");
  }
  // Can this Project be finished? Its materials have to be paid for (or salvaged)
  // first. Completing an unsecured Project used to hand over the finished work with
  // the bill still outstanding, which made every material cost in the app optional,
  // the bench lane's parts included.
  function tbUnpaid(p) { return !p.materialsSecured && (p.materialCost || 0) > 0; }
  /* EVERY read AND every write happens inside ONE store.update, against the live
     character in that same tick, and the Project is re-found by id in there rather
     than trusted from the node that was clicked. `p` is only ever used for its id.

     That is not tidiness. tbComplete used to take the Project OBJECT captured at
     render, splice it out by id, and pay a refund read off that still-live object.
     Re-firing one rendered button therefore recomputed `restored` as 0 (the suit was
     already whole) and paid the refund again, every time: 5000 -> 4862 for a
     legitimate 3 DR repair, then 5000, 5138, 5276. It CREATED currency. tbSecure got
     exactly this guard ("a double-fire cannot double-charge") and armorShopRepair got
     the live re-read; this function got neither, and it is the one that pays out.

     The same re-entry also handed out one Build item per fire off a single payment.
     That half was pre-existing rather than new, and it is closed here too: a Project
     that is no longer in the list completes NOTHING and says nothing. */
  function tbComplete(p) {
    var done = null, unpaid = null;
    tbSetProjects(function (list, c) {
      var i = list.map(function (x) { return x.id; }).indexOf(p.id);
      if (i < 0) return;                                    // already completed: a re-fire is a no-op
      var pp = list[i];
      if (tbUnpaid(pp)) { unpaid = pp.materialCost || 0; return; }
      // An Armor Repair Project pays out in DR. The engine's resolver says what the
      // piece is missing right now, so the restore can never take it past its base
      // and a piece that left the stash mid-Project restores nothing.
      var st = (pp.repairKey && EN.engine.armorState) ? EN.engine.armorState(c, pp.repairKey) : null;
      var restored = (st && st.base) ? Math.max(0, Math.min(pp.repairPoints || 0, st.lost)) : 0;
      /* The other half of "no path pays without restoring", and it is per POINT
         because that is how the parts were priced. Parts bought `repairPoints` points
         of work; whatever share of them the Project cannot deliver went into nothing,
         so that share comes back. It used to refund all-or-nothing, firing only when
         `restored` was exactly 0, which meant a Project that bought 3 points and
         landed 1 kept the other two points' parts: 𝒢138 for 𝒢46 of work. Floor, so
         rounding never invents Glimmer. */
      var pts = pp.repairPoints || 0;
      var paid = pp.materialsSecured ? (pp.materialsPaid || 0) : 0;
      var refund = (pp.repairKey && paid > 0 && pts > 0)
        ? Math.floor(paid * Math.max(0, pts - restored) / pts) : 0;
      // The ordinary Project results table's quality edge, spent on armor as the
      // manuscript suggests: a clean run (a Flawless Work Interval) seats the plate
      // so the next point of DR the suit would lose is absorbed for free.
      var clean = restored > 0 && (pp.log || []).some(function (l) { return l && l.o === "flawless"; });
      list.splice(i, 1);
      var addName = pp.addOnComplete ? pp.itemName : null;
      // a crafted Burner Relay comes out loaded with a cipher of the matching Complexity
      var addIt = addName ? findItem(addName) : null;
      var relayExtra = (addIt && addIt.relayTier) ? { relayCipher: pp.relayCipher || (EN.engine.relayLoadable(addIt.relayT)[0] || null) } : null;
      if (addName) addToStash(c, addName, relayExtra);
      var res = null;
      if (restored > 0) {
        res = EN.engine.applyArmorDamage(c, pp.repairKey, -restored);   // the one writer, clamped at the base
        if (clean) EN.engine.grantArmorGuard(c, pp.repairKey);          // and the one writer for the guard
      }
      if (refund > 0) c.glimmer = (c.glimmer || 0) + refund;
      done = { name: pp.name, addName: addName, repair: !!pp.repairKey, refund: refund, clean: clean,
               // what the WRITER actually gave back, not what was asked for
               restored: res ? Math.max(0, st.lost - res.lost) : 0,
               piece: st ? st.name : null, current: res ? res.current : (st ? st.current : 0), base: st ? st.base : 0 };
    }, { ledger: function () { return "Workbench refund: " + (done ? done.name : "project") + " (parts not used)"; } });
    if (unpaid != null) { toast("Secure the materials first (" + fmtG(unpaid) + ")."); return; }
    if (!done) return;                                      // nothing was completed, so nothing is announced
    var back = done.refund > 0 ? " " + fmtG(done.refund) + " in unused parts refunded." : "";
    toast(done.addName ? done.name + " complete; " + done.addName + " added to your Stash."
      : done.restored > 0 ? done.name + " complete; " + done.piece + " back to " + done.current + " of " + done.base + " DR." + (done.clean ? " Clean run: the next point of DR it would lose is absorbed." : "") + back
      : done.repair ? done.name + " closed with no DR to restore" + (done.refund > 0 ? ";" + back : "; nothing was spent on it.")
      : done.name + " complete.");
  }
  /* Abandoning a repair is a zero-DR outcome reached through the other door, so it
     answers the same way COMPLETE does: the parts come back. It used to keep them,
     which meant the player who could not afford to finish paid for nothing and was
     not told, while the identical outcome one button over was refunded. The confirm
     says so, because a prompt that mentions only Progress is not consent to a debit.
     Build Projects are untouched: their materials are consumed by the attempt, and
     COMPLETE does not refund them either. */
  function tbAbandon(id) {
    var ch = store.active(), p = tbFind(ch, id); if (!p) return;
    var back = (p.repairKey && p.materialsSecured) ? (p.materialsPaid || 0) : 0;
    // confirmation is the caller's two-click arm, not a browser dialog: a suppressed
    // confirm() returns false instantly and the button silently does nothing.
    var paidBack = 0;
    tbSetProjects(function (list, c) {
      var i = list.map(function (x) { return x.id; }).indexOf(id);
      if (i < 0) return;                                    // already gone: a re-fire cannot refund twice
      var pp = list[i];
      paidBack = (pp.repairKey && pp.materialsSecured) ? (pp.materialsPaid || 0) : 0;
      list.splice(i, 1);
      if (paidBack > 0) c.glimmer = (c.glimmer || 0) + paidBack;
    }, { ledger: "Workbench project abandoned: parts refunded" });
    if (paidBack > 0) toast("Project abandoned; " + fmtG(paidBack) + " in parts refunded.");
  }

  /* ---- Panel 1: Fabrication Profile (live Engineering / Systems checks + kits) ---- */
  function tbFabProfile(ch, d) {
    function skillRow(nm, big) {
      var s = tbSkill(d, nm);
      if (!s) return null;
      var e = tbEdgeFor(ch, d, nm, null);
      var chips = [tbChip((s.tierShort || (s.tier || "untrained")).toUpperCase(), s.untrained ? "var(--text3)" : "var(--accent)", "Skill tier")];
      if (s.focus) chips.push(tbChip("FOCUS +" + (d.caliber || 1), "var(--gold)", "Skill Focus: +Caliber Edge Dice, folded into the pool below (and +Caliber on emergency d20 fixes)"));
      if (s.specialization) chips.push(tbChip("SPEC +2", "var(--flow)", "Specialization: +2 Edge Dice, folded into the pool below (and a wider crit range on emergency d20 fixes)"));
      if (s.untrained) chips.push(tbChip("UNTRAINED +2 SNAG", "var(--warn)", "Untrained: Work Intervals with this skill add +2 Snag Dice"));
      return el("div.row.between.wrap", { style: { gap: "8px", alignItems: "center", padding: big ? "7px 0" : "4px 0", borderTop: "1px solid rgba(35,48,68,.4)" } }, [
        el("div.row.wrap", { style: { gap: "8px", alignItems: "center", flex: "1 1 auto", minWidth: 0 } },
          [el("span", { style: { fontWeight: 600, fontSize: big ? "13.5px" : "12px", minWidth: "92px", color: TB_SKILL_COLOR[nm] || "var(--text)" }, text: nm }),
           el("span.mono", { style: { fontSize: big ? "15px" : "12px", color: "var(--text)" }, title: "Edge Dice for a Work Interval:\n" + tbEdgeTip(e), text: "Edge " + e.points }),
           el("span.mono", { style: { fontSize: big ? "12px" : "11px", color: "var(--text3)" }, title: "Pool composition (Edge past 10 sharpens d10s into d12s)", text: "→ " + e.pool.label })
          ].concat(chips))
      ]);
    }
    var kids = [
      // the rule half of this line is data (crafting.rules.workInterval), which the Codex reads too
      el("p.help", { style: { margin: "0 0 6px", fontSize: "11.5px" } }, [
        document.createTextNode((CRAFT().rules.workInterval || "") + " Engineering and Systems drive most of the bench. "),
        EN.ui.ruleChip("gr-craft/work-intervals")
      ]),
      skillRow("Engineering", true),
      skillRow("Systems", true)
    ];
    // emergency fixes stay d20; keep that distinct rule visible but separate
    var engS = tbSkill(d, "Engineering"), sysS = tbSkill(d, "Systems");
    kids.push(el("p.help", { style: { margin: "6px 0 0", fontSize: "10.5px", color: "var(--text3)" },
      title: CRAFT().rules.emergency,
      text: "Emergency fixes under pressure stay d20: Engineering " + tbMod(engS ? engS.total : 0) + " · Systems " + tbMod(sysS ? sysS.total : 0) + " (+ Caliber inside a Focus). That fix holds for the scene and rarely becomes a permanent upgrade. Everything below rolls the pool." }));
    // secondary craft skills, compact
    var secondary = ["Medtech", "Esoterica", "Investigation", "Awareness"].map(function (nm) {
      var s = tbSkill(d, nm); if (!s) return null;
      var e = tbEdgeFor(ch, d, nm, null);
      return tbChip(nm + " · Edge " + e.points + (s.focus ? " ·F" : "") + (s.specialization ? " ·S" : ""), TB_SKILL_COLOR[nm] || "var(--text2)",
        nm + " (" + (s.attrName || "") + ")\nPool: " + e.pool.label + "\nEmergency d20 " + tbMod(s.total || 0) + "\n" + tbEdgeTip(e));
    }).filter(Boolean);
    if (secondary.length) kids.push(el("div.row.wrap", { style: { gap: "6px", marginTop: "8px", alignItems: "center" } },
      [el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em", marginRight: "2px" }, text: "ALSO" })].concat(secondary)));
    // kits
    var kits = tbKits(ch);
    kids.push(el("div", { style: { marginTop: "10px", paddingTop: "8px", borderTop: "1px solid var(--border)" } }, [
      el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em" }, text: "CRAFTING KITS" }),
      kits.length
        ? el("div.row.wrap", { style: { gap: "6px", marginTop: "6px", alignItems: "center" } }, kits.map(function (k) {
            return el("span.chip", { title: (k.kitEquivalent ? "Counts as " + (/^[AEIOU]/.test(k.kitEquivalent) ? "an " : "a ") + k.kitEquivalent + ".\n" : "") + k.effect,
              style: { fontSize: "9.5px", color: k.proficient ? "var(--success)" : "var(--text2)", borderColor: k.proficient ? "var(--success)" : "var(--border2)" } },
              (k.kitEquivalent ? k.kitEquivalent + " (" + k.name + ")" : k.name) + " · " + (k.proficient ? "PROFICIENT" : "BASIC"));
          }))
        : el("p.help", { style: { margin: "4px 0 0", fontSize: "11px", color: "var(--text3)" }, text: "No crafting kits in your Stash. Buy an Engineering Toolkit, Fabrication Rig, or Smartdeck kit in the gray market; demanding Projects without the right kit run with Snag or a higher Target." })
    ]));
    return EN.ui.panel("Fabrication Profile", "ENGINEERING · SYSTEMS · KITS", kids, { corners: true });
  }

  /* ---- Panel 2: Projects tracker ---- */
  function tbCustomForm(ch) {
    _tbForm = _tbForm || { name: "", kind: "custom", skill: "Engineering", tier: "standard" };
    var f = _tbForm;
    function sel(val, opts, onCh) {
      return el("select", { style: { fontSize: "11px", width: "auto" }, onchange: onCh },
        opts.map(function (o) { return el("option", { value: o.v, selected: val === o.v, text: o.t }); }));
    }
    return el("div", { style: { padding: "12px", border: "1px solid var(--accent-dim)", borderRadius: "6px", background: "var(--bg1)", marginBottom: "12px" } }, [
      el("div.set-editor-h", { style: { fontFamily: "var(--mono)", fontSize: "10px", letterSpacing: ".2em", color: "var(--accent)", marginBottom: "10px" }, text: "NEW CUSTOM PROJECT" }),
      el("input", { type: "text", value: f.name, placeholder: "What are you building or fixing?", style: { width: "100%", marginBottom: "10px" }, oninput: function (e) { f.name = e.target.value; } }),
      el("div.row.wrap", { style: { gap: "12px", alignItems: "center", marginBottom: "10px" } }, [
        el("label.row.wrap", { style: { gap: "5px", alignItems: "center", fontSize: "11px", color: "var(--text3)" } }, ["KIND", sel(f.kind, CRAFT().kinds.map(function (k) { return { v: k.key, t: k.name }; }), function (e) { f.kind = e.target.value; EN.app.render(); })]),
        el("label.row.wrap", { style: { gap: "5px", alignItems: "center", fontSize: "11px", color: "var(--text3)" } }, ["SKILL", sel(f.skill, CRAFT().craftSkills.map(function (s) { return { v: s, t: s }; }), function (e) { f.skill = e.target.value; })]),
        el("label.row.wrap", { style: { gap: "5px", alignItems: "center", fontSize: "11px", color: "var(--text3)" } }, ["TIER", sel(f.tier, CRAFT().tiers.filter(function (t) { return t.target; }).map(function (t) { return { v: t.key, t: t.name + " (" + t.target + ")" }; }), function (e) { f.tier = e.target.value; EN.app.render(); })])
      ]),
      CRAFT().kinds.find(function (k) { return k.key === f.kind; }) ? el("p.help", { style: { margin: "0 0 10px", fontSize: "11px" }, text: CRAFT().kinds.find(function (k) { return k.key === f.kind; }).desc }) : null,
      // below the tier's Required Skill Tier: a warning, START PROJECT stays open (ruling 2, 19 October 2026)
      tbBelowTierChip(ch, f.skill, f.tier) ? el("div.row.wrap", { style: { gap: "6px", marginBottom: "10px", alignItems: "center" } }, [tbBelowTierChip(ch, f.skill, f.tier)]) : null,
      el("div.row.wrap", { style: { gap: "8px" } }, [
        el("button.btn.sm.primary", { onclick: function () { tbStart(f); _tbForm = null; EN.app.render(); } }, "✓ START PROJECT"),
        el("button.btn.sm", { onclick: function () { _tbForm = null; EN.app.render(); } }, "CANCEL")
      ])
    ]);
  }

  function tbProjectCard(ch, d, p) {
    var tier = CRAFT().tier(p.tier);
    var s = tbSkill(d, p.skill);
    var pct = p.target ? Math.min(100, Math.round((p.progress / p.target) * 100)) : 0;
    var done = p.target && p.progress >= p.target;
    var kindName = (CRAFT().kinds.find(function (k) { return k.key === p.kind; }) || {}).name || p.kind;
    var head = el("div.row.between.wrap", { style: { gap: "8px", alignItems: "center" } }, [
      el("div.row.wrap", { style: { gap: "7px", alignItems: "center", flex: "1 1 auto", minWidth: 0 } }, [
        el("span", { style: { fontWeight: 600, fontSize: "13.5px" }, text: p.name }),
        tbChip(kindName.toUpperCase(), "var(--text2)", "Project kind"),
        tbTierChip(p.overEngineered ? "prototype" : p.tier),
        tbSkillChip(p.skill),
        // below the tier's Required Skill Tier: a warning, the work stays open (ruling 2, 19 October 2026)
        tbBelowTierChip(ch, p.skill, p.overEngineered ? "prototype" : p.tier),
        // a Burner Relay Build names its kits (neither prints Edge Dice, so neither adds to the pool)
        p.kits && p.kits.length ? tbChip("KIT · " + p.kits[0].toUpperCase() + (p.kits[1] ? " + " + p.kits[1].toUpperCase() : ""), "var(--text2)",
          "Kit: " + p.kits[0] + (p.kits[1] ? ", with help from the " + p.kits[1] : "") + (p.relayCipher ? ". Comes out loaded with " + p.relayCipher + "." : ".")) : null,
        // Armor Repair: name the piece and what completing this buys back, read
        // from the engine's resolver so the chip cannot drift from the sheet
        (function () {
          if (!p.repairKey || !EN.engine.armorState) return null;
          var st = EN.engine.armorState(ch, p.repairKey);
          if (!st.base) return tbChip("PIECE GONE", "var(--text4)", "The armor this Project was repairing is no longer in the Stash; completing it restores nothing.");
          return tbChip("+" + Math.min(p.repairPoints || 0, st.lost) + " DR · " + st.current + "/" + st.base, "var(--success)",
            st.name + " is at " + st.current + " of " + st.base + " DR. Completing this Project restores up to " + (p.repairPoints || 0) + ".");
        })(),
        p.overEngineered ? tbChip("OVER-ENGINEERED", "var(--danger)", "Pushed past safe capacity: Prototype tier, and the result carries a Mandatory Flaw") : null
      ]),
      EN.ui.armButton("abandon:" + p.id, { label: "✕", armedLabel: "SURE?",
        title: "Abandon this Project. Its Progress is lost.",
        onConfirm: function () { tbAbandon(p.id); } })
    ]);
    // Work Interval roll box: Edge (character + kits + toggles) vs Snag (GM-set difficulty)
    var rs = tbRollState(p.id);
    rs.kitNames = p.kits || null;
    var edge = tbEdgeFor(ch, d, p.skill, rs);
    var snag = tbSnagPts(p, s);
    var snagPool = EN.engine.buildSnagPool(snag.total);
    var rollBox;
    if (!s) {
      rollBox = el("p.help", { style: { margin: "6px 0 6px", fontSize: "11.5px" }, text: p.skill + " is not on this Freelancer's sheet; the GM sets the roll." });
    } else {
      var rollKids = [];
      // EDGE row: total + composition, with kit and situational toggles feeding the pool
      var kitToggles = tbKits(ch).filter(function (k) { return (k.skill === p.skill || (p.kits || []).indexOf(k.name) !== -1) && k.edgeDice > 0 && (!k.requiresProficient || k.proficient); }).map(function (k) {
        var on = !rs.kitsOff[k.name];
        return el("button.btn.sm", {
          title: (k.edgeNote ? k.edgeNote + ". " : "") + (on ? "Counted in the pool; click to leave it out of this roll." : "Not counted; click to include it."),
          style: { fontSize: "9px", color: on ? "var(--success)" : "var(--text4)", borderColor: on ? "var(--success)" : "var(--border)" },
          onclick: function () { rs.kitsOff[k.name] = on; rs.result = null; EN.app.render(); }
        }, (on ? "✓ " : "") + k.name + " +" + k.edgeDice);
      });
      function sitToggle(key, label, title) {
        var on = !!rs[key];
        return el("button.btn.sm", { title: title, style: { fontSize: "9px", color: on ? "var(--gold)" : "var(--text4)", borderColor: on ? "var(--gold)" : "var(--border)" },
          onclick: function () { rs[key] = !on; rs.result = null; EN.app.render(); } }, (on ? "✓ " : "") + label);
      }
      rollKids.push(el("div.row.wrap", { style: { gap: "6px", alignItems: "center" } },
        [el("span.mono", { style: { fontSize: "9px", color: "var(--success)", letterSpacing: ".1em", minWidth: "38px" }, text: "EDGE" }),
         el("span.mono", { style: { fontSize: "13px", color: "var(--text)" }, title: tbEdgeTip(edge), text: edge.points + " → " + edge.pool.label })
        ].concat(kitToggles, [
          sitToggle("prep", "PREP +1", "Special Preparation: +1 Edge Die"),
          sitToggle("narrative", "ADV +1", "Narrative Advantage (GM discretion): +1 Edge Die")
        ])));
      // one Focus per roll: when both a Skill Focus and a Tool Focus cover
      // this Work Interval, pick which one fires (never both)
      if (edge.focusCands.length > 1) {
        rollKids.push(el("div.row.wrap", { style: { gap: "6px", alignItems: "center", margin: "4px 0 0 44px" } },
          [el("span.mono", { title: "Only one Focus Caliber can apply to a single roll", style: { fontSize: "9px", color: "var(--gold)", letterSpacing: ".1em" }, text: "FOCUS" })]
          .concat(edge.focusCands.map(function (cand) {
            var on = edge.focusPick && edge.focusPick.key === cand.key;
            return el("button.btn.sm", { title: cand.label + ". Only one Focus Caliber can apply per roll; click to make this the one that fires.",
              style: { fontSize: "9px", color: on ? "var(--gold)" : "var(--text4)", borderColor: on ? "var(--gold)" : "var(--border)" },
              onclick: function () { rs.focusKey = cand.key; rs.result = null; EN.app.render(); } }, (on ? "● " : "") + cand.label.replace(/^Caliber from /, ""));
          }))));
      }
      // SNAG row: risk-level quick picker (Dicey Situations table) + fine adjust
      var riskBtns = ((EN.resolution && EN.resolution.pool && EN.resolution.pool.snagAssign) || []).map(function (r) {
        var n = Number(r.dice), on = snag.base === n;
        return el("button.btn.sm" + (on ? ".primary" : ""), { title: r.risk + ": " + r.desc, style: { fontSize: "10px" },
          onclick: function () { rs.result = null; tbSetSnag(p.id, n); } }, String(n));
      });
      rollKids.push(el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginTop: "6px" } },
        [el("span.mono", { style: { fontSize: "9px", color: "var(--danger)", letterSpacing: ".1em", minWidth: "38px" }, text: "SNAG" })]
        .concat(riskBtns)
        .concat([
          el("button.btn.sm", { title: "One less Snag Die", disabled: snag.base <= 0, onclick: function () { rs.result = null; tbSetSnag(p.id, snag.base - 1); } }, "−"),
          el("button.btn.sm", { title: "One more Snag Die: bad conditions, missing kits, rushed work", disabled: snag.base >= 13, onclick: function () { rs.result = null; tbSetSnag(p.id, snag.base + 1); } }, "+"),
          /* Type a printed DC and get its Risk Level. Some effects give a flat DC because they
             also have an in-combat d20 version, and a Dice Pool has no DC to beat; the engine
             owns the conversion so this row and the rules text cannot drift. Sets the base only,
             which is what the risk buttons beside it set. */
          el("input", { type: "number", min: "5", max: "40", placeholder: "DC",
            title: "Convert a printed flat DC to Snag Dice: one die per 5 points above DC 5",
            style: { width: "52px", fontSize: "11px", textAlign: "center" },
            onchange: function () {
              var v = parseInt(this.value, 10);
              this.value = "";
              if (isFinite(v)) { rs.result = null; tbSetSnag(p.id, ENG().snagFromDc(v)); }
            } }),
          el("span.mono", { style: { fontSize: "13px", color: "var(--text)" }, title: "GM-set difficulty per Work Interval (Snag past 5 sharpens into d12s)", text: snag.total + " → " + snagPool.label }),
          snag.untrained ? tbChip("+2 UNTRAINED", "var(--warn)", "Untrained in " + p.skill + ": +2 Snag Dice") : null
        ])));
      // ROLL + result
      rollKids.push(el("div.row.wrap", { style: { gap: "8px", alignItems: "center", marginTop: "8px" } }, [
        el("button.btn.sm.primary", {
          title: "Roll the Work Interval: Edge vs Snag, each die reads 6-9 as 1 and 10+ as 2, Margin = successes - failures",
          onclick: function () {
            var eRes = EN.engine.rollDicePool(EN.engine.buildEdgePool(edge.points));
            var sRes = EN.engine.rollDicePool(snagPool);
            var margin = eRes.total - sRes.total;
            rs.result = { edge: eRes, snag: sRes, margin: margin, outcome: CRAFT().marginToOutcomeKey(margin) };
            if (EN.w98 && EN.w98.moment) EN.w98.moment("margin", { margin: margin });
            rs.animating = true;
            rs.animToken = (rs.animToken || 0) + 1;
            EN.app.render();
            tbAnimateRoll(p.id);
          }
        }, "⚄ ROLL WORK INTERVAL"),
        !rs.result ? el("span.help", { style: { margin: 0, fontSize: "10.5px" }, text: "or roll at the table and log the outcome below" }) : null
      ]));
      if (rs.result) {
        var res = rs.result, oc = CRAFT().outcome(res.outcome);
        var diceRow = function (label, color, r, word) {
          return el("div.row.wrap", { style: { gap: "3px", alignItems: "center", marginTop: "4px" } },
            [el("span.mono", { style: { fontSize: "9px", color: color, letterSpacing: ".1em", minWidth: "38px" }, text: label })]
            .concat(r.rolls.length ? r.rolls.map(function (die) { return tbDieFace(die, color, rs.animating); })
                                   : [el("span.help", { style: { margin: 0, fontSize: "10.5px" }, text: "no dice" })])
            .concat([rs.animating
              ? el("span.mono", { dataset: { tot: "1", word: word }, style: { fontSize: "11px", color: "var(--text3)", marginLeft: "5px" }, text: "= · " + word })
              : el("span.mono", { style: { fontSize: "11px", color: "var(--text2)", marginLeft: "5px" }, text: "= " + r.total + " " + word })]));
        };
        rollKids.push(diceRow("EDGE", "var(--success)", res.edge, "successes"));
        rollKids.push(diceRow("SNAG", "var(--danger)", res.snag, "failures"));
        if (!rs.animating) {
          rollKids.push(el("div.row.wrap", { style: { gap: "8px", alignItems: "center", marginTop: "6px" } }, [
            el("span.mono", { style: { fontSize: "13px", color: oc ? oc.color : "var(--text)" }, text: "MARGIN " + (res.margin >= 0 ? "+" : "") + res.margin + " · " + (oc ? oc.name : res.outcome) }),
            el("span.help", { style: { margin: 0, fontSize: "10.5px" }, text: (oc ? oc.note + ". " : "") + "Log it below." })
          ]));
        }
      }
      rollBox = el("div", { dataset: { roll: p.id }, style: { padding: "8px 10px", border: "1px solid var(--border)", borderRadius: "4px", background: "rgba(0,0,0,.15)", margin: "6px 0 8px" } }, rollKids);
    }
    // progress bar
    var bar = el("div", { style: { margin: "2px 0 8px" } }, [
      el("div.row.between", { style: { marginBottom: "3px" } }, [
        el("span.mono", { style: { fontSize: "11px", color: done ? "var(--success)" : "var(--accent)" }, text: "PROGRESS " + p.progress + " / " + (p.target || "?") }),
        el("span.mono", { style: { fontSize: "10px", color: "var(--text3)" }, text: tier.time })
      ]),
      el("div", { style: { height: "8px", borderRadius: "4px", background: "var(--bg)", border: "1px solid var(--border)", overflow: "hidden" } },
        [el("div", { style: { height: "100%", width: pct + "%", background: done ? "var(--success)" : "var(--accent)", transition: "width .2s" } })])
    ]);
    // materials
    var cost = p.salvaged ? 0 : (p.materialCost || 0);
    var matKids;
    if (p.materialsSecured) {
      matKids = [el("span.chip", { style: { fontSize: "9.5px", color: "var(--success)", borderColor: "var(--success)" }, text: p.salvaged ? "✓ SALVAGED" : "✓ MATERIALS SECURED" })];
    } else if ((p.materialCost || 0) > 0) {
      matKids = [
        // a Build's materials are half list; an Armor Repair's parts are priced per
        // point of DR restored, so the caption must not claim the wrong rate
        el("span.mono", { style: { fontSize: "11px", color: "var(--text2)" },
          text: "Materials " + fmtG(cost) + (p.salvaged ? " (salvaged)" : p.repairKey ? " (repair parts)" : " (half list)") }),
        el("button.btn.sm", { style: { color: "var(--flow)", borderColor: "var(--flow)" }, title: "Salvage parts from broken gear to cut the material cost", onclick: function () { tbToggleSalvage(p.id); } }, p.salvaged ? "UNSALVAGE" : "SALVAGE"),
        el("button.btn.sm.primary", { title: "Pay the material cost from your Glimmer", onclick: function () { tbSecure(p.id); } }, cost ? "SECURE · " + fmtG(cost) : "SECURE (FREE)")
      ];
    } else {
      matKids = [el("span.help", { style: { fontSize: "11px", color: "var(--text3)", margin: 0 }, text: "No material cost." })];
    }
    var materials = el("div.row.wrap", { style: { gap: "8px", alignItems: "center", margin: "0 0 8px" } }, matKids);
    // work interval logger; a rolled result pre-highlights its matching outcome
    // (withheld while the dice are still tumbling, no spoilers)
    var rolledKey = (rs.result && !rs.animating) ? rs.result.outcome : null;
    var logRow = el("div.row.wrap", { style: { gap: "6px", alignItems: "center" } },
      [el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em", marginRight: "2px" }, text: "LOG INTERVAL" })].concat(
        CRAFT().outcomes.map(function (o) {
          var isRolled = rolledKey === o.key;
          return el("button.btn.sm", { title: o.note + (isRolled ? " (matches your roll)" : ""),
            style: { color: o.color, borderColor: o.color, fontSize: "10px", boxShadow: isRolled ? "0 0 8px " + o.color : null, background: isRolled ? "rgba(255,255,255,.06)" : null },
            onclick: function () { rs.result = null; tbLog(p.id, o.key); } },
            (isRolled ? "● " : "") + o.name + (o.progress ? " +" + o.progress : " +0"));
        })).concat([
          (p.log || []).length ? el("button.btn.sm", { title: "Undo the last interval", style: { color: "var(--text3)" }, onclick: function () { tbUndo(p.id); } }, "↶ UNDO") : null
        ]));
    // footer: over-engineer toggle + complete
    var foot = el("div.row.between.wrap", { style: { gap: "8px", alignItems: "center", marginTop: "8px" } }, [
      el("label.row.wrap", { style: { gap: "6px", alignItems: "center", fontSize: "11px", color: "var(--text3)", cursor: "pointer" } }, [
        el("input", { type: "checkbox", checked: !!p.overEngineered, onchange: function () { tbToggleOverEng(p.id); } }),
        document.createTextNode("Over-engineer (past Max Mods → Prototype + flaw)")
      ]),
      // Completing is gated on the materials being paid for. The bill is not optional
      // and never was; the button simply used to ignore it.
      done ? el("button.btn.sm.primary", {
        disabled: tbUnpaid(p),
        title: tbUnpaid(p) ? "Secure the materials first: " + fmtG(p.materialCost || 0) + " in parts, or mark the Project salvaged." : "Finish the Project",
        onclick: function () { tbComplete(p); } }, p.addOnComplete ? "✓ COMPLETE · ADD TO STASH" : "✓ COMPLETE") : null,
      (done && tbUnpaid(p)) ? el("span.help", { style: { margin: 0, fontSize: "10.5px", color: "var(--warn)" },
        text: "Materials still owed: " + fmtG(p.materialCost || 0) + "." }) : null
    ]);
    return el("div.feature", { style: { borderLeftColor: done ? "var(--success)" : (TB_TIER_COLOR[p.overEngineered ? "prototype" : p.tier] || "var(--border2)") } },
      [head, rollBox, bar, materials, logRow, foot]);
  }

  function tbProjects(ch, d) {
    var projects = ch.projects || [];
    var kids = [];
    if (_tbForm) kids.push(tbCustomForm(ch));
    else kids.push(el("button.btn.sm", { style: { marginBottom: "12px" }, onclick: function () { _tbForm = { name: "", kind: "custom", skill: "Engineering", tier: "standard" }; EN.app.render(); } }, "+ NEW CUSTOM PROJECT"));
    if (!projects.length) {
      kids.push(el("div.muted-box", { style: { padding: "22px 18px", textAlign: "center", borderColor: "var(--border2)" },
        html: "<div style='font-size:12px;color:var(--text3)'>No active Projects. Start one from a Blueprint below, or open a custom Project above.</div>" }));
    } else {
      projects.forEach(function (p) { kids.push(tbProjectCard(ch, d, p)); });
    }
    return EN.ui.panel("Projects", projects.length + " ACTIVE · DICE POOL METHOD", kids, { corners: true });
  }

  /* ---- Panel 3: Blueprints (recipes derived from the gear catalog) ---- */
  function tbRecipeRow(ch, it) {
    var skill = CRAFT().skillForItem(it), tierKey = CRAFT().tierForItem(it), cost = CRAFT().materialCost(it);
    // a Burner Relay builds with Systems or Engineering, and comes out loaded (ruled 29 Oct 2026)
    if (it.craftSkills && it.relayTier) return tbRelayRecipeRow(ch, it, tierKey, cost);
    return el("div.row.between.wrap", { style: { gap: "8px", alignItems: "center", padding: "5px 0", borderTop: "1px solid rgba(35,48,68,.4)" } }, [
      el("div.row.wrap", { style: { gap: "7px", alignItems: "center", flex: "1 1 auto", minWidth: 0 } }, [
        el("span", { style: { fontWeight: 600, fontSize: "12.5px" }, text: it.name }),
        tbTierChip(tierKey),
        tbSkillChip(skill),
        tbBelowTierChip(ch, skill, tierKey),   // a warning only: + PROJECT stays open (ruling 2, 19 October 2026)
        // the tooltip has to quote the same figure the cost is half OF, which is
        // listPrice and not `price`: a leased row's price is a deposit and a
        // Nexus-only row has no Glimmer price at all
        el("span.mono", { style: { fontSize: "10.5px", color: "var(--gold)" }, title: "Materials cost half of " + fmtG(CRAFT().listPrice(it)) + ", what this item is worth", text: "mat " + fmtG(cost) })
      ]),
      el("button.btn.sm.primary", { title: "Open a Build Project for this item", onclick: function () {
        tbStart({ kind: "build", name: "Build " + it.name, itemName: it.name, skill: skill, tier: tierKey, materialCost: cost });
      } }, "+ PROJECT")
    ]);
  }
  function tbRelayRecipeRow(ch, it, tierKey, cost) {
    var cur = relayLoadPick(it);
    return el("div.row.between.wrap.relay-recipe", { dataset: { item: it.name }, style: { gap: "8px", alignItems: "center", padding: "5px 0", borderTop: "1px solid rgba(35,48,68,.4)" } }, [
      el("div.row.wrap", { style: { gap: "7px", alignItems: "center", flex: "1 1 auto", minWidth: 0 } }, [
        el("span", { style: { fontWeight: 600, fontSize: "12.5px" }, text: it.name }),
        tbTierChip(tierKey),
        tbChip(it.craftSkills.join(" OR ").toUpperCase(), "var(--text2)", "Primary Skill: either, with the Tech Attribute"),
        tbBelowTierChip(ch, it.craftSkills[0], tierKey),
        el("span.mono", { style: { fontSize: "10.5px", color: "var(--gold)" }, title: "Materials cost half of " + fmtG(CRAFT().listPrice(it)) + ", what this item is worth", text: "mat " + fmtG(cost) }),
        el("span.help", { style: { margin: 0, fontSize: "10.5px" }, text: "Kit: " + it.craftKits[0] + ", with help from the " + it.craftKits[1] + "." }),
        el("select.relay-craft-pick", { "aria-label": it.name + ": the cipher it comes out loaded with",
          onchange: function (ev) { _relayPick[it.name] = ev.target.value; } },
          EN.engine.relayLoadable(it.relayT).map(function (n) { return el("option", { value: n, selected: n === cur }, n); }))
      ]),
      el("div.row.wrap", { style: { gap: "6px" } }, it.craftSkills.map(function (sk) {
        return el("button.btn.sm.primary.relay-craft", { dataset: { skill: sk }, title: "Open a Build Project for this Relay with " + sk + " (Tech)", onclick: function () {
          tbStart({ kind: "build", name: "Build " + it.name, itemName: it.name, skill: sk, tier: tierKey, materialCost: cost,
                    relayCipher: relayLoadPick(it), kits: it.craftKits.slice() });
        } }, "+ " + sk.toUpperCase());
      }))
    ]);
  }
  function tbBlueprints(ch) {
    var q = (_tbQuery || "").trim().toLowerCase();
    // Toolkit gear leaves the Blueprints with the market; catalog() itself stays whole
    var items = catalog().filter(function (it) { return it && it.name && !it.upkeep && !toolkitListing(it); });
    var groups = {};
    items.forEach(function (it) { var c = tbRecipeClass(it); (groups[c] = groups[c] || []).push(it); });
    var ORDER = ["Weapons", "Armor", "Shields & Foci", "Ammo & Munitions", "Weapon Mods", "Armor Mods", "Tools & Kits", "Field Gear"];
    var kids = [
      el("p.help", { style: { margin: "0 0 8px", fontSize: "11.5px" }, text: "Anything you can name, you can build. Each shows its Project tier, primary Skill, and material cost (half list price). Open one as a Build Project." }),
      el("input", { type: "text", value: _tbQuery, placeholder: "Search blueprints…", style: { width: "100%", marginBottom: "10px" }, oninput: function (e) { _tbQuery = e.target.value; EN.app.render(); } })
    ];
    var shown = 0;
    ORDER.forEach(function (cls) {
      var list = (groups[cls] || []).filter(function (it) { return !q || it.name.toLowerCase().indexOf(q) !== -1; });
      if (!list.length) return;
      list.sort(function (a, b) { return a.name.localeCompare(b.name); });
      shown += list.length;
      var key = "tb-recipe-" + cls, open = !!_open[key] || !!q;
      kids.push(el("div.section-title.clickable", { onclick: function () { _open[key] = !open; EN.app.render(); } },
        [document.createTextNode(cls + "  (" + list.length + ")"), el("span.line"), el("span.collapse-caret", { style: { marginLeft: "4px" }, text: open ? "▾" : "▸" })]));
      if (open) list.forEach(function (it) { kids.push(tbRecipeRow(ch, it)); });
    });
    if (!shown) kids.push(el("p.help", { style: { margin: "6px 0 0", color: "var(--text3)" }, text: "No blueprints match that search." }));
    return EN.ui.panel("Blueprints", "RECIPES · TIER · SKILL · MATERIALS", kids, { corners: true });
  }

  /* ---- Panel 4: Modding & Mounts reference ----
     The four crafting rules this panel used to print in full live in the Codex (Gear & Chrome,
     Crafting & Repair), read from the same EN.crafting.rules, so this is a pointer to each and
     the two jump buttons. Each link carries its rule as a hover title as well; with no Codex
     the names print as plain text. */
  function tbModding() {
    var R = CRAFT().rules || {};
    var names = [["One Project per Mod", "gr-craft/one-project-per-mod", R.oneProjectPerMod],
                 ["Over-Engineering", "gr-craft/over-engineering", R.overEngineering],
                 ["Materials", "gr-craft/materials", R.materials],
                 ["Kits", "gr-craft/kits", R.kits]].filter(function (n) { return n[2]; });
    var pointer = [document.createTextNode("The modding rules, in the Codex: ")];
    names.forEach(function (n, i) {
      if (i) pointer.push(document.createTextNode(" · "));
      pointer.push(tipLink(n[1], n[0], n[2]));
    });
    var kids = [
      el("p.help", { style: { margin: "0 0 10px" } }, pointer),
      el("div.row.wrap", { style: { gap: "8px", alignItems: "center" } }, [
        el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em", marginRight: "2px" }, text: "SLOTTED MODS LIVE AT" }),
        el("button.btn.sm", { style: { color: "var(--ember)", borderColor: "var(--ember)" }, onclick: function () { _bench = "ballistics"; EN.app.render(); } }, [el("span", { html: ICON_ARMS }), document.createTextNode(" ARMS TABLE")]),
        el("button.btn.sm", { style: { color: "var(--success)", borderColor: "var(--success)" }, onclick: function () { _bench = "armor"; EN.app.render(); } }, [el("span", { html: ICON_IMPACT }), document.createTextNode(" IMPACT TABLE")])
      ])
    ];
    return EN.ui.panel("Modding & Mounts", "ONE MOD PER MOUNT · MAX MODS · OVER-ENGINEERING", kids, { corners: true });
  }

  function fabricationBench(ch) {
    var d = EN.engine.derive(ch);
    return [tbFabProfile(ch, d), tbProjects(ch, d), tbBlueprints(ch), tbModding()];
  }

  /* ============================================================================
     TECH BAY (Smartdeck & Cyberware mod integration). The only bench that
     installs Smartdeck hardware mods (the #GRID tab shows them read-only).
     Reads the active rig from ch.grid (selected on #GRID) and slots mods from
     EN.grid.mods into ch.grid.deckMods, capped by the deck's modSlots. Cyberware
     mods have no catalog yet, so that half is a work-in-progress placeholder.
     ============================================================================ */
  /* Mods belong to the DECK on the bench, not to the character, so this edits the loadout
     under that deck's own entry key. Kitting out one Advanced Smartdeck leaves a second one
     bare, and swapping back finds the first exactly as it was built. */
  function tbSetDeckMods(fn, deckKey) {
    if (!deckKey) return;
    store.update(function (c) {
      c.grid = c.grid || {};
      if (!c.grid.deckMods || typeof c.grid.deckMods !== "object" || Array.isArray(c.grid.deckMods)) c.grid.deckMods = Object.create(null);
      var next = fn((c.grid.deckMods[deckKey] || []).slice());
      if (next && next.length) c.grid.deckMods[deckKey] = next; else delete c.grid.deckMods[deckKey];
    });
  }
  function tbSmartdeckMods(ch, d) {
    var G = EN.grid || {}, grid = ch.grid || {}, deck = d.grid && d.grid.deck;
    var kids = [];
    if (!deck || deck.type !== "smartdeck") {
      kids.push(el("div.muted-box", { style: { padding: "22px 18px", textAlign: "center", borderColor: "var(--flow)" },
        html: "<div style='font-family:var(--disp);font-size:13px;letter-spacing:.18em;color:var(--flow)'>⌬ NO SMARTDECK ON THE BENCH</div><div style='font-size:12px;color:var(--text3);margin-top:8px;max-width:460px;margin-left:auto;margin-right:auto'>Jack a Smartdeck in from your Stash, then bring it here to slot hardware mods. B&amp;E Buddies have no mod slots.</div>" }));
      // #GRID is there only for whoever runs the network (engine.onGrid), so the way to it is too
      if (EN.engine.onGrid && EN.engine.onGrid(ch)) kids.push(el("div.row", { style: { justifyContent: "center", marginTop: "10px" } }, [
        el("button.btn.sm", { style: { color: "var(--flow)", borderColor: "var(--flow)" }, onclick: function () { EN.app.gotoTab("grid"); } }, "→ OPEN #GRID")
      ]));
      return EN.ui.panel("Smartdeck Mods", "HARDWARE MOD SLOTS", kids, { corners: true });
    }
    var installed = deck.mods || [], used = 0;   // this deck's loadout, resolved by the engine
    (G.mods || []).forEach(function (m) { if (installed.indexOf(m.key) !== -1) used += m.slots; });
    var slots = deck.modSlots;
    function ownsMod(m) { return (ch.equipment || []).some(function (e) { return e.name === m.name && e.qty > 0; }); }
    var listMods = (G.mods || []).filter(function (m) { return ownsMod(m) || installed.indexOf(m.key) !== -1; });
    kids.push(el("div.row.wrap", { style: { gap: "8px", alignItems: "center", marginBottom: "8px" } }, [
      el("span.mono", { style: { fontSize: "18px", color: used > slots ? "var(--danger)" : "var(--accent)" }, html: used + " <span style='font-size:12px;color:var(--text3)'>/ " + slots + " mod slots</span>" }),
      el("span.chip", { style: { fontSize: "9.5px", color: "var(--flow)", borderColor: "var(--flow)" }, title: "Your active rig, chosen on the #GRID tab" }, deck.tier + " Smartdeck")
    ]));
    if (slots === 0) { kids.push(el("p.help", { style: { margin: "0" }, text: "A Standard Smartdeck has no mod slots. Upgrade to an Improved deck or higher to install hardware mods." })); return EN.ui.panel("Smartdeck Mods", deck.tier.toUpperCase() + " SMARTDECK", kids, { corners: true }); }
    if (!listMods.length) kids.push(el("p.help", { style: { margin: "0 0 6px" }, text: "No hardware mods in your Stash. Buy them in the gray market (Rigs), then slot them here." }));
    listMods.forEach(function (m) {
      var on = installed.indexOf(m.key) !== -1, fits = used + m.slots <= slots;
      kids.push(el("div.feature", { style: { borderLeftColor: on ? "var(--accent)" : "var(--border2)" } }, [
        el("div.row.between", { style: { alignItems: "center", gap: "8px" } }, [
          el("div.row.wrap", { style: { gap: "7px", alignItems: "center", flex: "1 1 auto", minWidth: 0 } }, [
            el("span", { style: { fontWeight: 600, fontSize: "13px" }, text: m.name }),
            el("span.chip", { style: { fontSize: "9px", color: "var(--flow)", borderColor: "var(--flow)" } }, m.type),
            el("span.chip", { style: { fontSize: "9px", color: "var(--text3)", borderColor: "var(--border2)" } }, m.slots + (m.slots === 1 ? " slot" : " slots"))
          ]),
          on ? el("button.btn.sm.primary", { title: "Remove this mod, freeing its slots", onclick: function () { tbSetDeckMods(function (l) { return l.filter(function (k) { return k !== m.key; }); }, deck.key); } }, "✓ INSTALLED")
             : el("button.btn.sm", { disabled: !fits, title: fits ? "Slot this mod (bench work)" : "Not enough mod slots", style: fits ? { color: "var(--accent)", borderColor: "var(--accent)" } : null, onclick: function () { tbSetDeckMods(function (l) { return l.concat([m.key]); }, deck.key); } }, fits ? "INSTALL" : "NO SLOTS")
        ]),
        // the mod's full rules text, its Codex terms linked as on the market and Stash cards (D8)
        EN.ui.ruleText(el("p.help", { style: { margin: "4px 0 0" } }), m.text, { conditions: true, used: {} })
      ]));
    });
    return EN.ui.panel("Smartdeck Mods", deck.tier.toUpperCase() + " SMARTDECK · " + used + " / " + slots + " SLOTS", kids, { corners: true });
  }
  /* ---- Cyberware platform slots ----------------------------------------
     A Cyberarm or Cyberleg carries slots by tier (2/3/4). A compatible mod
     seated in one adds no SP to Total Static, because the platform already
     paid that cost. Only two mods are limb-compatible in the book: Hand Razors
     in a Cyberarm, Spring Joints in a Cyberleg. */
  function tbCyberwareMods(ch, d) {
    var defs = ((EN.cyberware || {}).items) || [];
    function defOf(k) { return defs.filter(function (i) { return i.key === k; })[0]; }
    function slotsOf(cw) {
      var def = defOf(cw.key); if (!def) return 0;
      var t = (def.tiers || []).filter(function (x) { return x.tier === cw.tier; })[0];
      return (t && t.slots) || 0;
    }
    var installed = (ch.cyberware || []).filter(function (cw) { return cw && typeof cw === "object"; });
    var platforms = installed.filter(function (cw) { var def = defOf(cw.key); return def && def.platform; });
    var slottedMap = (d && d.platformSlotted) || {};
    var kids = [];

    if (!platforms.length) {
      kids.push(el("div.muted-box", { style: { padding: "18px", textAlign: "center" },
        html: "<div style='font-size:12px;color:var(--text3)'>No platform chrome installed. A <b>Cyberarm</b> or <b>Cyberleg</b> carries mod slots; a compatible mod seated in one costs no Static.</div>" }));
      return EN.ui.panel("Cyberware Mods", "PLATFORM SLOTS", kids, { corners: true });
    }

    platforms.forEach(function (plat) {
      var cap = slotsOf(plat);
      var seated = installed.filter(function (cw) { return cw.slottedIn === plat.key && slottedMap[cw.key]; });
      kids.push(el("div.section-title", null,
        [document.createTextNode(plat.name + (plat.tier ? " \u00b7 " + plat.tier : "")), el("span.line"),
         el("span.mono", { style: { fontSize: "9.5px", color: seated.length >= cap ? "var(--warn)" : "var(--text3)" },
           text: seated.length + " / " + cap + " SLOTS" })]));

      if (seated.length) {
        kids.push(el("div.row.wrap", { style: { gap: "6px", marginBottom: "6px" } }, seated.map(function (cw) {
          return el("button.btn.sm", { title: "Pull " + cw.name + " out of the platform; it starts paying its own " + cw.sp + " SP again",
            style: { color: "var(--gold)", borderColor: "var(--gold)" },
            onclick: function () {
              store.update(function (c) {
                (c.cyberware || []).forEach(function (x) { if (x && x.key === cw.key) delete x.slottedIn; });
              });
              toast(cw.name + " pulled from " + plat.name + "; it costs " + cw.sp + " SP again.");
              EN.app.render();
            } }, "\u2716 " + cw.name + " \u00b7 \u22120 SP");
        })));
      }

      // compatible, installed, and not already seated somewhere
      var avail = installed.filter(function (cw) {
        var def = defOf(cw.key);
        return def && def.platformHost === plat.key && !slottedMap[cw.key];
      });
      if (!avail.length) {
        kids.push(el("p.help", { style: { margin: "0 0 8px", fontSize: "11px", color: "var(--text3)" },
          text: seated.length ? "Nothing else compatible is installed."
            : "Install a compatible mod to seat it here. This platform takes: "
              + defs.filter(function (i) { return i.platformHost === plat.key; }).map(function (i) { return i.name; }).join(", ") + "." }));
      } else {
        kids.push(el("div.row.wrap", { style: { gap: "6px", marginBottom: "8px" } }, avail.map(function (cw) {
          var full = seated.length >= cap;
          return el("button.btn.sm", { disabled: full,
            title: full ? plat.name + " has no free slot." : "Seat " + cw.name + " in " + plat.name + "; it stops adding its " + cw.sp + " SP to Total Static",
            onclick: function () {
              store.update(function (c) {
                (c.cyberware || []).forEach(function (x) { if (x && x.key === cw.key) x.slottedIn = plat.key; });
              });
              toast(cw.name + " seated in " + plat.name + "; its " + cw.sp + " SP no longer counts.");
              EN.app.render();
            } }, "+ " + cw.name + " \u00b7 \u2212" + cw.sp + " SP");
        })));
      }
    });

    var saved = installed.filter(function (cw) { return slottedMap[cw.key]; })
      .reduce(function (t, cw) { return t + (cw.sp || 0); }, 0);
    // the rule is data (cyberware.platformNote), which the Codex reads too; the count is this sheet's
    kids.push(el("p.help", { style: { margin: "6px 0 0", fontSize: "11px" } }, [
      document.createTextNode((saved ? "You are currently saving " + saved + " SP." : "Nothing is seated yet.") + " "),
      EN.ui.ruleLink("gr-chrome/platform-mod-slots", "Platform Mod Slots"),
      document.createTextNode(": " + (((EN.cyberware || {}).platformNote) || ""))
    ]));
    return EN.ui.panel("Cyberware Mods", "PLATFORM SLOTS", kids, { corners: true });
  }
  function techBay(ch) {
    var d = EN.engine.derive(ch);
    return [tbSmartdeckMods(ch, d), tbCyberwareMods(ch, d)];
  }

  /* ============================ GARAGE (Vehicle Ops) ========================
     The Garage runs Vehicle Ops: live math for operating a ride. Picking a
     chassis from the catalog (EN.vehicles) fills in its category, type and
     Handling from the Part 2 table; "Custom" leaves all three free for a
     ride the story invented. Category proficiency reads off the sheet. The
     book's Piloting Check (EN.chases.operating, Codex vc-piloting): d20 +
     Agility Modifier + Vehicle Proficiency Bonus (if proficient) + Handling;
     Dice Pool Method, Edge Dice from the same sources. The Chase Check and the
     Control Check both use it. Direct Drive (Part 2, Rigging and Cyberware;
     author's ruling of 2026-10-12; the Handbook of 19 October 2026 names the
     Datajack alone): only a Freelancer carrying a Neural Interface (Datajack)
     may pilot with the Tech Modifier, so the TECH
     button shows only for that pilot (garageDirectDrive). Everyone else pilots
     with Agility, and a TECH choice left over from a pilot who had Direct Drive
     falls back to Agility. Vehicle attacks (same ruling) take the book's two
     routes instead of one invented formula: a Mounted weapon rolls d20 + Tech
     Modifier + the Weapon Proficiency Bonus for the weapon's own category
     (Heavy Weapons, for the Heavy Weapons and Explosive Launchers catalogs the
     guns come from), whoever is driving; a ram is an opposed piloting check, so
     its readout is the piloting total itself. A Vehicle Focus naming the specific
     type adds Caliber to attack rolls, vehicle checks, AND damage rolls;
     a matching Specialization expands the crit range by 1 (d20) and adds +2 Edge Dice (pools).
     Untrained (Operating a Vehicle, as saved 2026-10-12): in Ground or Marine
     Vehicles the check is allowed but rolls with Snag; in the categories
     EN.chases.proficiencies.untrainedBarred lists (Aerial, Industrial / Mechs,
     Starcraft) the pilot can't operate the vehicle at all, unless the GM rules
     a specific vehicle simple enough to try, and then it rolls with Snag like
     the Ground path. That ruling is _garage.allow, the GM: SIMPLE ENOUGH TO TRY
     toggle; it is per vehicle, so picking another category or chassis clears
     it. While the pilot is barred the piloting readouts are gone, but the Mounted
     weapon readout stays in the barred box with a caption (author's ruling, round 2:
     a crewmate can fire a Mounted weapon on a vehicle the pilot is barred from; the
     number never reads the pilot's vehicle proficiency). _garage lives only in this
     module: nothing saves it. The on-screen rule text links the Codex's vc- panels
     rather than restating more. */
  var _garage = { chassis: "", cat: "Ground Vehicles", type: "", handling: 0, attr: "AGI", allow: false, speed: "Standard" };
  /* Map speed (the author's ruling of 24 October 2026 on Asphalt Rider's Upgrade, "You and any
     vehicle you operate gain a +2 Speed bonus"): the vehicle's +2 is +2 spaces on the map, read
     off the book's Speed Ratings table (EN.chases.speedRatings: Slow 8, Standard 12, Fast 16,
     Very Fast 20). The Speed RATING does not change, so a chase comparison of ratings is
     unaffected. The bonus counts only while the base Talent is held (engine.talentUpgradeHeld). */
  var KEEP_RUNNING_KEY = "Asphalt Rider";     // the Talent's own featureUses counter, shared with its play-sheet card
  function garageSpeedSpaces(rating) {
    var rows = (EN.chases && EN.chases.speedRatings) || [];
    for (var i = 0; i < rows.length; i++) if (rows[i].rating === rating) return rows[i].spaces;
    return null;
  }
  function garageMapSpeed(ch, rating) {
    var base = garageSpeedSpaces(rating);
    if (base == null) return null;
    var up = EN.engine.talentUpgradeHeld(ch, "asphalt-rider");
    return { rating: rating, base: base, bonus: up ? 2 : 0, spaces: base + (up ? 2 : 0) };
  }
  // the categories an untrained pilot can't operate unless the GM allows this vehicle (data/chases.js)
  function garageBarredCat(cat) {
    var list = (EN.chases && EN.chases.proficiencies && EN.chases.proficiencies.untrainedBarred) || [];
    return list.indexOf(cat) !== -1;
  }
  // a catalog chassis carries its own category, type and Handling; selecting one
  // fills all three, and the fields stay editable for a custom ride
  function garageProfiles() { return (EN.vehicles && EN.vehicles.profiles) || []; }
  function garageCatFor(profileCat) {
    var list = (EN.rules.gear && EN.rules.gear.vehicles) || [];
    return list.filter(function (c) { return c === profileCat || c.indexOf(profileCat) === 0; })[0] || list[0];
  }
  function garagePickChassis(name) {
    _garage.chassis = name;
    _garage.allow = false;                // the GM's allowance is for one specific vehicle
    var v = (EN.vehicles && EN.vehicles.byName && EN.vehicles.byName[name]) || null;
    if (!v) return;                       // "Custom" leaves the fields alone
    _garage.cat = garageCatFor(v.category);
    _garage.type = v.name;
    _garage.handling = v.handling;
    if (v.speed && garageSpeedSpaces(v.speed) != null) _garage.speed = v.speed;
  }
  /* Direct Drive: "Any Freelancer carrying a Neural Interface (Datajack)" (PHB,
     Rigging and Cyberware). The Datajack alone: the Handbook has no Rigger branch
     (19 October 2026 audit, social W9; the author's ruling 11: if Riggers should
     keep Direct Drive, it belongs in the held Rigger's own feature). The Datajack
     counts once it is INSTALLED, i.e. in ch.cyberware, not waiting in the Chrome
     Stash: by catalog key, or by its base name for a keyless record or a legacy
     string entry (installedCyberware normalizes those). Returns the reason as the
     book names it, or "" for none. */
  var DATAJACK_NAME = "Neural Interface (Datajack)";
  function garageDirectDrive(ch) {
    var jack = EN.engine.installedCyberware(ch).some(function (cw) {
      return cw && (cw.key === "datajack" || (cw.base || cw.name) === DATAJACK_NAME);
    });
    return jack ? DATAJACK_NAME : "";
  }

  /* The piloting numbers as data (19 Nov 2026), for the Garage's vehicle sheet (js/garage.js): the same formula garageBench draws, from the
     same operating state (_garage), so the sheet's rolls and the Vehicle Ops panel can never disagree. */
  function garagePilot(ch) {
    var eng = EN.engine, R = EN.rules, d = eng.derive(ch), cat = _garage.cat;
    var tier = eng.effectiveGearTier(ch, "vehicles", cat), info = R.profTiers[tier] || R.profTiers.untrained;
    var untrained = tier === "untrained", typeName = (_garage.type || "").trim();
    var focus = typeName ? eng.focusesFor(ch, "vehicles", cat).filter(function (f) { return eng.aspectMatches(f.aspect, typeName); })[0] : null;
    var specRec = eng.specFor(ch, "vehicles", cat), spec = typeName && specRec && eng.aspectMatches(specRec.aspect, typeName) ? specRec : null;
    var cal = focus ? (d.caliber || 1) : 0, directDrive = garageDirectDrive(ch);
    var attr = directDrive ? _garage.attr : "AGI";
    var mod = d.attributes[attr].mod, handling = Number(_garage.handling) || 0;
    var barred = untrained && garageBarredCat(cat) && !_garage.allow;
    var mods = [{ label: d.attributes[attr].name + " Modifier", value: mod }];
    if (info.d20) mods.push({ label: "Vehicle Proficiency (" + info.name + ")", value: info.d20 });
    if (handling) mods.push({ label: "Handling", value: handling });
    if (cal) mods.push({ label: "Caliber (" + cat + " Focus)", value: cal });
    return { cat: cat, info: info, untrained: untrained, barred: barred, mod: mod, handling: handling, cal: cal, focus: focus, spec: spec, mods: mods,
             total: mod + info.d20 + handling + cal, defense: 10 + handling + info.d20, d: d };
  }

  /* ---- Garage panel 2: fit Vehicle Mods to an owned vehicle -------------- */
  function garageMods(ch, onlyKey) {
    // the fit and pull buttons below called a reRender that only garageBench defined, so
    // every click threw a ReferenceError after the store write (pre-existing, found 16 October)
    function reRender() { EN.app.render(); }
    // the Chop Shop shows the vehicle chosen on the sheet (onlyKey); with none named, every vehicle owned
    var owned = ownedVehicles(ch).filter(function (r) { return !onlyKey || r.key === onlyKey; });
    var kids = [];
    if (!owned.length) {
      kids.push(el("div.muted-box", { style: { padding: "18px", textAlign: "center" },
        html: "<div style='font-size:12px;color:var(--text3)'>You do not own a vehicle yet. Buy or lease one in the <b>Gray Market</b>, then fit mods here.</div>" }));
      return EN.ui.panel("Vehicle Mods", "NO VEHICLE OWNED", kids, { corners: true });
    }
    owned.forEach(function (vRow) {
      var vIt = vRow.it, vKey = vRow.key;
      var prof = vehicleProfileOf(vIt.name);
      if (!prof) return;
      var lo = vehicleLoadout(ch, vKey);
      var legal = aggregateVehicleLegality(prof, lo);
      var full = lo.length >= prof.modSlots;
      kids.push(el("div.section-title", null,
        [document.createTextNode(vRow.label), el("span.line"),
         el("span.mono", { style: { fontSize: "9.5px", color: full ? "var(--warn)" : "var(--text3)" },
           text: lo.length + " / " + prof.modSlots + " SLOTS" }),
         el("span.chip", { title: "Strictest tag among the vehicle and everything mounted on it",
           style: { fontSize: "9px", marginLeft: "6px", color: LEGAL_COLOR[legal] || "var(--text3)", borderColor: LEGAL_COLOR[legal] || "var(--border)" },
           text: legal.toUpperCase() })]));
      // fitted
      if (lo.length) {
        kids.push(el("div.row.wrap", { style: { gap: "6px", marginBottom: "6px" } }, lo.map(function (k) {
          var m = EN.vehicles.byKey[k] || { name: k };
          return el("button.btn.sm", { title: (m.effect || "") + "  (click to pull it)",
            style: { color: "var(--gold)", borderColor: "var(--gold)" },
            onclick: function () { removeVehicleMod(vKey, k); reRender(); } }, "\u2716 " + m.name + toolkitSuffix("vehicleMod", k));
        })));
      }
      // installable: owned, free, and fitting this chassis
      var avail = VMODS().filter(function (m) {
        return lo.indexOf(m.key) === -1 && availableVehicleModQty(ch, m) > 0 && EN.vehicles.modFits(m, prof);
      });
      if (!avail.length) {
        kids.push(el("p.help", { style: { margin: "0 0 8px", fontSize: "11px", color: "var(--text3)" },
          text: "No owned mods fit this chassis right now. Vehicle Mods are bought in the Gray Market under Vehicles." }));
      } else {
        kids.push(el("div.row.wrap", { style: { gap: "6px", marginBottom: "8px" } }, avail.map(function (m) {
          return el("button.btn.sm", { disabled: full, title: m.effect + "  (fits " + m.fits + ")",
            onclick: function () { tryInstallVehicleMod(vIt, vKey, prof, lo, m.key); reRender(); } }, "+ " + m.name + toolkitSuffix("vehicleMod", m.key));
        })));
      }
      // mods owned but blocked by the Fits gate, so the reason is visible
      var misfit = VMODS().filter(function (m) {
        return lo.indexOf(m.key) === -1 && availableVehicleModQty(ch, m) > 0 && !EN.vehicles.modFits(m, prof);
      });
      if (misfit.length) {
        kids.push(el("p.help", { style: { margin: "0 0 10px", fontSize: "10.5px", color: "var(--text4)" },
          text: "Owned but will not mount on a " + prof.category + " chassis: " + misfit.map(function (m) { return m.name + " (" + m.fits + ")"; }).join(", ") + "." }));
      }
    });
    // the mod rules this line used to restate are EN.vehicles.modRules, rendered in full in the Codex
    kids.push(el("p.help", { style: { margin: "6px 0 0", fontSize: "11px" } }, [
      document.createTextNode("Mod Slots, bench work, stacking and Legality: "),
      EN.ui.ruleLink("ref-vehicles/how-vehicle-mods-work", "How Vehicle Mods Work"),
      document.createTextNode(", in the Codex.")
    ]));
    return EN.ui.panel("Vehicle Mods", "FIT & PULL \u00b7 BENCH WORK", kids, { corners: true });
  }

  function garageBench(ch) {
    var d = EN.engine.derive(ch);
    var eng = EN.engine, R = EN.rules;
    var cat = _garage.cat;
    var tier = eng.effectiveGearTier(ch, "vehicles", cat);
    var tierInfo = R.profTiers[tier] || R.profTiers.untrained;
    var untrained = tier === "untrained";
    var typeName = (_garage.type || "").trim();
    var focus = typeName ? eng.focusesFor(ch, "vehicles", cat).filter(function (f) { return eng.aspectMatches(f.aspect, typeName); })[0] : null;
    var specRec = eng.specFor(ch, "vehicles", cat);
    var spec = typeName && specRec && eng.aspectMatches(specRec.aspect, typeName) ? specRec : null;
    var cal = focus ? (d.caliber || 1) : 0;
    // Direct Drive gates the Tech Modifier; without it a leftover TECH choice falls back to Agility
    var directDrive = garageDirectDrive(ch);
    if (!directDrive && _garage.attr !== "AGI") _garage.attr = "AGI";
    var mod = d.attributes[_garage.attr].mod;
    var attrName = d.attributes[_garage.attr].name;
    var handling = Number(_garage.handling) || 0;
    // untrained in a category the book bars: no piloting readouts unless the GM rules this one simple enough to try.
    // The Mounted weapon readout stays either way: a crewmate can fire a Mounted weapon on a vehicle the pilot is barred from.
    var barredCat = untrained && garageBarredCat(cat);
    var barred = barredCat && !_garage.allow;
    /* Mounted Weapons (Part 2): d20 + Tech Modifier + Weapon Proficiency Bonus, the proficiency
       being the gun's own category, Heavy Weapons for the Heavy Weapons and Explosive Launchers
       catalogs. Tech whoever drives, since the onboard targeting fires it, so this ignores the
       AGILITY / TECH piloting choice and the pilot's vehicle proficiency, which is why a barred
       pilot keeps the number. A Vehicle Focus for this type still adds Caliber (it covers
       attack rolls made using the vehicle). Untrained in the category: Snag, as for any weapon. */
    var MOUNT_CAT = "Heavy Weapons";
    var mountInfo = R.profTiers[eng.effectiveGearTier(ch, "weapons", MOUNT_CAT)] || R.profTiers.untrained;
    var tecMod = d.attributes.TEC.mod;
    var mountTotal = tecMod + mountInfo.d20 + cal;
    var mountTip = "Mounted weapon: d20 + Tech Modifier (" + eng.fmtMod(tecMod) + ")"
      + " + Weapon Proficiency Bonus for the weapon's own category (" + MOUNT_CAT + ", " + mountInfo.name
      + (mountInfo.d20 ? " " + eng.fmtMod(mountInfo.d20) : ", Snag") + ")"
      + (focus ? " + Caliber from " + cat + " (" + focus.aspect + ") Focus (" + eng.fmtMod(cal) + ")" : "")
      + (spec ? " · Specialization: crit range +1" : "")
      + "\nThe guns are the Heavy Weapons and Explosive Launchers on a Hardpoint Mount or in a stock loadout.";
    var mountBox = el("div", { title: mountTip, style: { textAlign: "center", minWidth: "110px" } }, [
      el("div", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--text3)" } }, [EN.ui.ruleLink("vc-piloting/mounted-weapons", "MOUNTED WEAPON"), document.createTextNode(" · D20")]),
      el("span.mono", { style: { fontSize: "22px", color: mountInfo.snag ? "var(--warn)" : "var(--ember)" }, text: eng.fmtMod(mountTotal) }),
      mountInfo.snag ? el("div.mono", { style: { fontSize: "9px", color: "var(--warn)" }, text: "with Snag" }) : null
    ]);
    function reRender() { EN.app.render(); }
    // the vehicle's movement on the map, in spaces; Asphalt Rider's Upgrade adds 2 spaces and leaves the rating alone
    var ms = garageMapSpeed(ch, _garage.speed);
    var speedBox = ms ? el("div.garage-mapspeed", { title: "Speed on the map: " + ms.rating + " is " + ms.base + " spaces (Speed Ratings)"
        + (ms.bonus ? " + 2 from Asphalt Rider (Upgrade): \"You and any vehicle you operate gain a +2 Speed bonus.\" The Speed rating stays " + ms.rating + ", so chase comparisons are unchanged." : ""),
        style: { textAlign: "center", minWidth: "100px" } }, [
      el("div", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--text3)" } }, [EN.ui.ruleLink("vc-stats/speed-ratings", "SPEED"), document.createTextNode(" \u00b7 MAP")]),
      el("span.mono.garage-mapspeed-val", { style: { fontSize: "22px", color: ms.bonus ? "var(--gold)" : "var(--text)" }, text: String(ms.spaces) }),
      el("div.mono.garage-mapspeed-sub", { style: { fontSize: "9px", color: "var(--text3)" }, text: "spaces \u00b7 " + ms.rating.toUpperCase() + (ms.bonus ? " \u00b7 +2 ASPHALT RIDER" : "") })
    ]) : null;
    // controls: chassis, category, vehicle type, Handling, governing attribute; the GM allowance sits with the chips
    var chassisSel = el("select", { style: { fontSize: "12px", width: "auto" },
      title: "Pick a chassis from the catalog to fill in its category, type and Handling",
      onchange: function () { garagePickChassis(this.value); reRender(); } },
      [el("option", { value: "", selected: !_garage.chassis, text: "Custom ride\u2026" })].concat(
        garageProfiles().map(function (v) {
          return el("option", { value: v.name, selected: v.name === _garage.chassis,
            text: v.name + " (" + (v.handling >= 0 ? "+" : "") + v.handling + ")" });
        })));
    var controls = el("div.row.wrap", { style: { gap: "8px", alignItems: "center", marginBottom: "10px" } }, [
      chassisSel,
      el("select", { style: { fontSize: "12px", width: "auto" }, title: "Vehicle category (proficiency reads off your sheet)",
        onchange: function () { _garage.cat = this.value; _garage.allow = false; reRender(); } },
        (R.gear.vehicles || []).map(function (c) { return el("option", { value: c, selected: c === cat, text: c }); })),
      el("input", { type: "text", value: _garage.type, placeholder: "vehicle type: Motorcycle, VTOL…",
        title: "The specific vehicle type you are operating; a Vehicle Focus naming it adds Caliber",
        style: { width: "200px", padding: "4px 9px", fontSize: "12.5px" },
        oninput: function () { _garage.type = this.value; reRender(); } }),
      el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em" } }, [EN.ui.ruleLink("vc-stats/handling", "HANDLING")]),
      el("input", { type: "number", value: String(handling), min: "-3", max: "5",
        title: "Handling: a modifier applied to any piloting check (d20 or Dice Pool), the Chase Check and the Control Check included. It also sets the vehicle's Defense: 10 + Handling + the pilot's Vehicle Proficiency Bonus. A catalog chassis prints its own.",
        style: { width: "58px", padding: "4px 6px", fontSize: "12.5px" },
        oninput: function () { _garage.handling = this.value; reRender(); } }),
      el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em" } }, [EN.ui.ruleLink("vc-stats/speed-ratings", "SPEED")]),
      el("select.garage-speed", { style: { fontSize: "12px", width: "auto" },
        title: "The vehicle's Speed rating. A catalog chassis prints its own.",
        onchange: function () { _garage.speed = this.value; reRender(); } },
        ((EN.chases && EN.chases.speedRatings) || []).map(function (r) { return el("option", { value: r.rating, selected: r.rating === _garage.speed, text: r.rating }); })),
      el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em" }, text: "VIA" }),
      el("button.btn.sm" + (_garage.attr === "AGI" ? ".primary" : ""), { title: "The Piloting Check uses your Agility Modifier", onclick: function () { _garage.attr = "AGI"; reRender(); } }, "AGILITY"),
      // TECH only for a pilot with Direct Drive; the chip stays for everyone so the rule is one tap away
      directDrive ? el("button.btn.sm" + (_garage.attr === "TEC" ? ".primary" : ""), { title: "Direct Drive (you qualify: " + directDrive + "): while hardwired into the chassis (any Freelancer carrying a Neural Interface (Datajack)), you use your Tech Modifier instead of your Agility Modifier for all piloting checks", onclick: function () { _garage.attr = "TEC"; reRender(); } }, "TECH") : null,
      EN.ui.ruleChip("vc-piloting/direct-drive", { title: directDrive ? "Direct Drive" : "Direct Drive: piloting with Tech takes a Neural Interface (Datajack)" })
    ]);
    var chips = el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginBottom: "8px" } }, [
      el("span.chip", { title: "Vehicle Proficiency in " + cat + (untrained ? "" : "; adds your Vehicle Proficiency Bonus to checks made to control the vehicle"),
        style: { fontSize: "9px", color: untrained ? "var(--warn)" : "var(--success)", borderColor: untrained ? "var(--warn)" : "var(--success)" } },
        cat.toUpperCase() + " · " + tierInfo.name.toUpperCase()),
      untrained && !barred ? el("span.chip", { title: barredCat ? "Untrained: the GM ruled this vehicle simple enough to try, so the check rolls with Snag" : "Untrained: the check is allowed but rolls with Snag", style: { fontSize: "9px", color: "var(--warn)", borderColor: "var(--warn)" } }, "UNTRAINED · SNAG") : null,
      focus ? el("span.chip", { title: "Skill Focus: " + cat + " (" + focus.aspect + ")" + (focus.granted ? " · Free overlap Focus" : "") + ". Caliber applies to attack rolls, vehicle checks, and damage rolls with this vehicle type, outside the +15 static cap.",
        style: { fontSize: "9px", color: "var(--gold)", borderColor: "var(--gold)" } }, "FOCUS +" + cal) : null,
      spec ? el("span.chip", { title: "Specialization: " + cat + " (" + spec.aspect + "). Expands the crit range by 1 on d20 vehicle rolls, +2 Edge Dice on pools.",
        style: { fontSize: "9px", color: "var(--flow)", borderColor: "var(--flow)" } }, "CRIT RANGE +1 · +2 EDGE") : null,
      // only where the book gives the GM the call: untrained, in a category it bars
      barredCat ? el("button.btn.sm", { title: "GM ruling: this specific vehicle is simple enough for an untrained pilot to try, with Snag",
        style: { fontSize: "9px", color: _garage.allow ? "var(--warn)" : "var(--text4)", borderColor: _garage.allow ? "var(--warn)" : "var(--border)" },
        onclick: function () { _garage.allow = !_garage.allow; reRender(); } }, (_garage.allow ? "✓ " : "") + "GM: SIMPLE ENOUGH TO TRY") : null
    ]);
    var body = [controls, chips];
    if (barred) {
      body.push(el("div.muted-box", { style: { borderColor: "var(--danger)", color: "var(--danger)", textAlign: "left" } }, [
        document.createTextNode("⛔ "), el("b", { text: "OPERATION BARRED." }),
        document.createTextNode(" Untrained in " + cat + ": you can't operate it at all, unless the GM rules this one simple enough to try. Train " + cat + " on the #PRINT Advance tab to take the controls. "),
        EN.ui.ruleLink("vc-piloting/proficient-and-untrained-pilots", "Proficient and Untrained Pilots"),
        // the one readout a barred pilot keeps: a crewmate can fire a Mounted weapon on a vehicle the pilot is barred from
        el("div.row.wrap", { style: { gap: "12px", alignItems: "center", marginTop: "8px" } }, [
          el("span", { style: { color: "var(--text2)" }, text: "A crewmate can still fire a Mounted weapon on it:" }),
          mountBox
        ])
      ]));
    } else {
      var d20Total = mod + tierInfo.d20 + handling + cal;
      var d20Tip = "d20 + " + attrName + " Modifier (" + eng.fmtMod(mod) + ")"
        + (tierInfo.d20 ? " + Vehicle Proficiency Bonus (" + eng.fmtMod(tierInfo.d20) + ")" : " (untrained, Snag)")
        + (handling ? " + Handling (" + eng.fmtMod(handling) + ")" : "")
        + (focus ? " + Caliber from " + cat + " (" + focus.aspect + ") Focus (" + eng.fmtMod(cal) + ", outside the +15 static cap)" : "")
        + (spec ? " · Specialization: crit range +1" : "");
      var edgeParts = [];
      if (mod > 0) edgeParts.push({ label: attrName + " Modifier", value: mod });
      if (tierInfo.pool) edgeParts.push({ label: "Vehicle Proficiency Bonus (" + tierInfo.name + ")", value: tierInfo.pool });
      if (handling > 0) edgeParts.push({ label: "Handling", value: handling });
      if (focus) edgeParts.push({ label: "Caliber from " + cat + " (" + focus.aspect + ") Focus", value: cal });
      if (spec) edgeParts.push({ label: "Specialization: " + cat + " (" + spec.aspect + ")", value: 2 });
      var edgePts = edgeParts.reduce(function (a, p) { return a + p.value; }, 0);
      var edgePool = eng.buildEdgePool(edgePts);
      var edgeTip = edgeParts.length ? edgeParts.map(function (p) { return "+" + p.value + "  " + p.label; }).join("\n") : "No Edge sources yet";
      body.push(el("div.row.wrap", { style: { gap: "16px", alignItems: "center", margin: "2px 0 8px" } }, [
        el("div", { title: d20Tip, style: { textAlign: "center", minWidth: "110px" } }, [
          el("div", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--text3)" } }, [EN.ui.ruleLink("vc-chase/resolving-the-chase", "CHASE CHECK"), document.createTextNode(" · D20")]),
          el("span.mono", { style: { fontSize: "22px", color: untrained ? "var(--warn)" : "var(--accent)" }, text: eng.fmtMod(d20Total) }),
          untrained ? el("div.mono", { style: { fontSize: "9px", color: "var(--warn)" }, text: "with Snag" }) : null
        ]),
        el("div", { title: edgeTip, style: { textAlign: "center", minWidth: "130px" } }, [
          el("div", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--text3)" } }, [EN.ui.ruleLink("vc-chase/resolving-the-chase", "CHASE CHECK"), document.createTextNode(" · DICE POOL")]),
          el("span.mono", { style: { fontSize: "22px", color: "var(--success)" }, text: edgePts + " → " + edgePool.label }),
          untrained ? el("div.mono", { style: { fontSize: "9px", color: "var(--warn)" }, text: "+2 Snag Dice untrained" }) : null
        ]),
        speedBox,
        // Mounted weapon: always the Tech Modifier (the onboard targeting), plus the gun's own Weapon Proficiency (built above)
        mountBox,
        // Ram: an opposed piloting check, so the readout is the piloting total above
        el("div", { title: "Ram: an opposed piloting check against the defender's piloting check; an unpiloted or parked vehicle presents a static Defense of 10 + its Handling.\n" + d20Tip, style: { textAlign: "center", minWidth: "90px" } }, [
          el("div", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--text3)" } }, [EN.ui.ruleLink("vc-damage/collisions-and-ramming", "RAM"), document.createTextNode(" · OPPOSED")]),
          el("span.mono", { style: { fontSize: "22px", color: untrained ? "var(--warn)" : "var(--ember)" }, text: eng.fmtMod(d20Total) }),
          untrained ? el("div.mono", { style: { fontSize: "9px", color: "var(--warn)" }, text: "with Snag" }) : null
        ]),
        focus ? el("div", { title: "A Vehicle Focus adds Caliber to damage rolls with this vehicle type as well", style: { textAlign: "center", minWidth: "90px" } }, [
          el("div", { style: { fontFamily: "var(--disp)", fontSize: "8.5px", letterSpacing: ".12em", color: "var(--text3)" }, text: "DAMAGE RIDER" }),
          el("span.mono", { style: { fontSize: "22px", color: "var(--gold)" }, text: eng.fmtMod(cal) })
        ]) : null
      ]));
      // ROLL, through the HUD's roll tray (19 Nov 2026): the Chase Check, the Control Check against the Impact DC of the vehicle's current
      // speed (js/garage.js keeps that), a Ram, and a Mounted weapon. Each carries the proficiency, Handling and Caliber shown above.
      if (EN.garage && EN.garage.roll) {
        var rm = [{ label: attrName + " Modifier", value: mod }];
        if (tierInfo.d20) rm.push({ label: "Vehicle Proficiency (" + tierInfo.name + ")", value: tierInfo.d20 });
        if (handling) rm.push({ label: "Handling", value: handling });
        if (focus) rm.push({ label: "Caliber (" + cat + " Focus)", value: cal });
        var ro = { snag: untrained, spec: spec ? spec.aspect || true : null, cat: cat };
        var cdc = EN.garage.controlDc ? EN.garage.controlDc(ch) : null;
        var mm = [{ label: "Tech Modifier", value: tecMod }];
        if (mountInfo.d20) mm.push({ label: "Weapon Proficiency (" + MOUNT_CAT + ")", value: mountInfo.d20 });
        if (focus) mm.push({ label: "Caliber (" + cat + " Focus)", value: cal });
        body.push(el("div.row.wrap.garage-rolls", { dataset: { garage: "rolls" }, style: { gap: "6px", alignItems: "center", margin: "0 0 8px" } }, [
          el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em" }, text: "ROLL" }),
          el("button.btn.sm.primary", { type: "button", dataset: { roll: "chase" }, title: "Roll the Chase Check in the roll tray", onclick: function () { EN.garage.roll("Chase Check", "PILOTING \u00b7 " + cat.toUpperCase(), rm, ro); } }, "CHASE CHECK"),
          el("button.btn.sm", { type: "button", dataset: { roll: "control" }, title: "Roll a Control Check" + (cdc ? " against Impact DC " + cdc.dc + " (" + cdc.speed + ")" : ""), onclick: function () { EN.garage.roll("Control Check" + (cdc ? " (DC " + cdc.dc + ")" : ""), "PILOTING \u00b7 " + cat.toUpperCase(), rm, ro); } }, "CONTROL CHECK" + (cdc ? " \u00b7 DC " + cdc.dc : "")),
          el("button.btn.sm", { type: "button", dataset: { roll: "ram" }, title: "Roll the opposed piloting check to ram", onclick: function () { EN.garage.roll("Ram", "OPPOSED PILOTING", rm, ro); } }, "RAM"),
          el("button.btn.sm", { type: "button", dataset: { roll: "mount" }, title: "Roll a Mounted weapon attack: Tech + the gun's own proficiency", onclick: function () { EN.garage.roll("Mounted Weapon", "MOUNTED \u00b7 TECH", mm, { snag: !!mountInfo.snag, spec: spec ? spec.aspect || true : null, cat: cat }); } }, "MOUNTED WEAPON")
        ]));
      }
      // the book's Piloting Check, then the untrained rule or the Focus and Specialization riders
      body.push(EN.ui.ruleText(el("p.help", { style: { margin: "0 0 6px", fontSize: "11px" } }, [
        EN.ui.ruleLink("vc-piloting/the-piloting-check", "The Piloting Check")]),
        ": d20 + Agility Modifier + Vehicle Proficiency Bonus + the vehicle's Handling. On the Dice Pool Method, build Edge Dice from the same sources. The Chase Check and the Control Check both use this formula."));
      // the untrained rule is the book's passage itself (EN.chases.operating.proficiency), so it can't drift from the data
      var opProf = (EN.chases && EN.chases.operating && EN.chases.operating.proficiency) || "";
      body.push(untrained
        ? EN.ui.ruleText(el("p.help", { style: { margin: "0", fontSize: "11px" } }, [
            EN.ui.ruleLink("vc-piloting/proficient-and-untrained-pilots", "Proficient and Untrained Pilots")]),
            ": " + opProf)
        : el("p.help", { style: { margin: "0", fontSize: "11px" },
            text: "A Vehicle Focus naming this type adds Caliber to attack rolls, vehicle checks, and damage rolls; a Specialization expands the crit range by 1 and adds +2 Edge Dice." }));
    }
    /* KEEP IT RUNNING (Asphalt Rider's Upgrade, PHB): "When your vehicle would be destroyed or
       disabled, once per Long Rest you can use your Impulse Action to keep it operational at 1
       Integrity until the end of the Encounter." One use, on the Talent's own featureUses counter
       (the play sheet's Asphalt Rider card counts the same use), recharging on a Long Rest. */
    if (EN.engine.talentUpgradeHeld(ch, "asphalt-rider")) {
      var kirUsed = ((((ch.featureUses || {})[KEEP_RUNNING_KEY]) || {}).n || 0) >= 1;
      body.push(el("div.row.wrap.garage-keep-running", { style: { gap: "10px", alignItems: "center", marginTop: "10px", paddingTop: "8px", borderTop: "1px solid var(--border)" } }, [
        el("button.btn.sm.garage-kir-btn" + (kirUsed ? "" : ".primary"), {
          title: kirUsed ? "Used this Long Rest. Click to restore the use (a Long Rest resets it)." : "Mark the once-per-Long-Rest use spent",
          onclick: function () {
            store.update(function (c) {
              c.featureUses = c.featureUses || {};
              if (kirUsed) delete c.featureUses[KEEP_RUNNING_KEY];
              else c.featureUses[KEEP_RUNNING_KEY] = { n: 1, r: "Long Rest" };
            });
            reRender();
          } }, (kirUsed ? "\u2713 " : "") + "KEEP IT RUNNING"),
        el("span.mono.garage-kir-state", { style: { fontSize: "9.5px", color: kirUsed ? "var(--warn)" : "var(--success)" }, text: kirUsed ? "USED \u00b7 RESETS ON A LONG REST" : "READY \u00b7 1 / LONG REST" }),
        el("span.help", { style: { fontSize: "11px", flex: "1 1 260px" },
          text: "When your vehicle would be Wrecked or Disabled, once per Long Rest you can use your Impulse Action to keep it operational at 1 Integrity until the end of the Encounter." })
      ]));
    }
    return [EN.ui.panel("Garage · Vehicle Ops", cat.toUpperCase() + (typeName ? " · " + typeName.toUpperCase() : ""), body,
              { corners: true, headerRight: EN.ui.ruleChip("vc-piloting", { title: "Piloting a Vehicle" }) })];
  }

  /* The payout splitter that sat here is gone (18 Nov 2026, the author's call): the GM's Payroll splits a payday with
     EN.engine.splitPayout, the same arithmetic. */

  var _newDebt = { kind: "Personal", holder: "", principal: "", clock: "" };

  /* The wallet's credit/debit popovers, one per currency: the total itself is the button, and the
     amount and both directions live inside it, the same shape the dashboard's VITALITY and WOUNDS
     controls use. Amounts are remembered across renders, as _amts is there; the ledger fields this
     replaced started empty every render instead. */
  var _wal = { open: null, amt: { glimmer: 1, nexus: 1 }, note: { glimmer: "", nexus: "" } };
  // the ledger line for a CREDIT or DEBIT from the wallet: the player's own words, or a plain default
  function walletMemo(cur, sign) {
    var nt = String((_wal.note && _wal.note[cur]) || "").trim();
    return nt || (sign > 0 ? "Credit entered by hand" : "Debit entered by hand");
  }
  /* Money in or out by hand, one ledger line with its memo: the wallet's CREDIT and DEBIT, and '98's Burn Rate accounts
     (js/w98_sites.js, Deposit and Withdraw). Glimmer is whole, Nexus is in hundredths, and neither goes below zero. */
  function walletApply(cur, sign, v, memo) {
    v = cur === "nexus" ? Math.round((Number(v) || 0) * 100) / 100 : Math.floor(Number(v) || 0);
    if (!(v > 0)) return false;
    store.update(function (c) {
      if (cur === "glimmer") c.glimmer = Math.max(0, (c.glimmer || 0) + sign * v);
      else c.nexus = Math.max(0, Math.round(((c.nexus || 0) + sign * v) * 100) / 100);
    }, { ledger: memo || (sign > 0 ? "Credit entered by hand" : "Debit entered by hand") });
    return true;
  }
  // a correction: a new Adjustment line with its reason, never an edit
  function walletAdjust(cur, dir, v, why) {
    v = cur === "nexus" ? Math.round((Number(v) || 0) * 100) / 100 : Math.floor(Number(v) || 0);
    why = String(why || "").trim();
    if (!(v > 0) || !why) return false;
    store.update(function (c) {
      if (cur === "nexus") c.nexus = Math.max(0, Math.round(((c.nexus || 0) + dir * v) * 100) / 100);
      else c.glimmer = Math.max(0, (c.glimmer || 0) + dir * v);
    }, { ledger: { memo: "Adjustment: " + why, kind: "adjust" } });
    return true;
  }
  function closePops() { _wal.open = null; }
  document.addEventListener("click", function (ev) {
    if (!_wal.open) return;
    if (ev.target.closest && ev.target.closest(".pop-anchor")) return;
    closePops(); EN.app.render();
  });

  /* every recurring cost the book defines, in one place: lifestyle and
     safehouse (weekly), gear and vehicle leases (their own 7-day clocks),
     Hypercare (monthly), licences, and debts. Nothing is invented here. */
  function activeLeases(ch) {
    return (ch.equipment || []).filter(function (e) {
      if (!(e.qty > 0) || e.leaseOwned) return false;
      var it = findItem(e.name);
      return !!(it && it.upkeep);
    });
  }
  function billsOverdue(ch) {
    var hh = ch.household || {};
    if (hh.due || hh.hypercareDue) return true;
    return activeLeases(ch).some(function (e) { return e.leaseDue; });
  }
  // `anchor`, optional: the Codex entry for this bill, a "?" chip beside its title
  function billSection(title, kids, anchor) {
    var rc = anchor ? EN.ui.ruleChip(anchor) : null;
    if (rc) rc.style.marginLeft = "6px";
    return el("div", { style: { marginBottom: "14px" } },
      [el("div.section-title", null, [document.createTextNode(title), rc, el("span.line")])].concat(kids));
  }
  function billsPanel(ch) {
    var E = ECON(), hh = ch.household || {}, w = householdWeekly(ch), out = [];

    /* --- lifestyle + safehouse, weekly --- */
    function pick(label, cur, opts, tip, apply) {
      return el("div.row", { style: { gap: "5px", alignItems: "center" } }, [
        el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em" }, text: label }),
        el("select", { style: { fontSize: "12px", width: "auto" }, title: tip,
          onchange: function () { var v = this.value; setHousehold(function (h) { apply(h, v); }); } },
          [el("option", { value: "", selected: !cur, text: "none" })].concat(
            /* an open price (Luxury, Blacksite Hideout) is a minimum, so its figure carries the Handbook's
               trailing "+"; billing still charges the number (econ-open-prices, 19 October 2026 audit) */
            opts.map(function (o) { return el("option", { value: o.v, selected: o.v === cur, text: o.v + " (" + fmtG(o.w) + openMark(o) + "/wk)" }); })))
      ]);
    }
    out.push(billSection("Lifestyle & Safehouse \u00b7 weekly", [
      el("div.row.wrap", { style: { gap: "12px", alignItems: "center", marginBottom: "8px" } }, [
        pick("LIFESTYLE", hh.lifestyle, (E.lifestyleTiers || []).map(function (t) { return { v: t.tier, w: t.weekly, open: t.open }; }),
          "What it costs to live between jobs", function (h, v) { h.lifestyle = v; }),
        pick("SAFEHOUSE", hh.safehouse, (E.safehouseRent || []).map(function (r) { return { v: r.type, w: r.weekly, open: r.open }; }),
          "A base costs rent whether you sleep in it or not", function (h, v) { h.safehouse = v; })
      ]),
      el("div.row.wrap", { style: { gap: "6px", marginBottom: "8px", alignItems: "center" } },
        [el("span.mono", { style: { fontSize: "9px", color: "var(--text3)", letterSpacing: ".1em", marginRight: "2px" }, text: "UPGRADES" }),
         EN.ui.ruleChip("ref-economy/safehouse-upgrades")].concat(
          (E.safehouseUpgrades || []).map(function (u) {
            var on = (hh.upgrades || []).indexOf(u.name) !== -1;
            return el("button.btn.sm" + (on ? ".primary" : ""), {
              title: u.benefit + ". Build " + fmtG(u.cost) + (u.ongoingWeekly ? ", then " + fmtG(u.ongoingWeekly) + "/wk" : ", no ongoing cost") + ".",
              onclick: function () { setHousehold(function (h) {
                h.upgrades = h.upgrades || [];
                var i = h.upgrades.indexOf(u.name);
                if (i === -1) h.upgrades.push(u.name); else h.upgrades.splice(i, 1);
              }); } }, (on ? "\u2713 " : "") + u.name);
          }))),
      el("div.row.wrap", { style: { gap: "14px", alignItems: "center" } }, [
        el("span.mono", { style: { fontSize: "13px", color: w.total ? "var(--ember)" : "var(--text4)" },
          text: fmtG(w.total) + " / week" }),
        el("span.mono", { style: { fontSize: "11px", color: hh.due ? "var(--danger)" : "var(--text3)" },
          text: !w.total ? "nothing owed" : hh.due ? "DUE NOW" : "due in " + (hh.days || 7) + "d" }),
        (w.total && hh.due) ? el("button.btn.sm", { style: { color: "var(--danger)", borderColor: "var(--danger)" },
          title: w.lines.join(", "), onclick: payHousehold }, "PAY \u00b7 " + fmtG(w.total)) : null
      ])
    ], "ref-economy/lifestyle-costs"));

    /* --- leases already tracked elsewhere in the app --- */
    var leases = activeLeases(ch);
    out.push(billSection("Leases \u00b7 per 7 days", leases.length ? [
      el("div", null, leases.map(function (e) {
        var it = findItem(e.name), bo = buyoutCost(it);
        return el("div.row.wrap", { style: { gap: "10px", alignItems: "center", marginBottom: "4px" } }, [
          el("span", { style: { fontSize: "12.5px", minWidth: "190px" }, text: e.name }),
          el("span.mono", { style: { fontSize: "11.5px", color: "var(--ember)" },
            text: fmtG(upkeepOf(it, e)) + "/wk" + (e.premium ? " · premium" : "") }),
          el("span.mono", { style: { fontSize: "10.5px", color: e.leaseDue ? "var(--danger)" : "var(--text3)" },
            text: e.leaseDue ? "DUE NOW" : "due in " + (e.leaseDays == null ? 7 : e.leaseDays) + "d" }),
          e.leaseDue ? el("button.btn.sm", { style: { color: "var(--danger)", borderColor: "var(--danger)" },
            onclick: function () { payLease(e.id); EN.app.render(); } }, "PAY \u00b7 " + fmtG(upkeepOf(it, e))) : null,
          bo ? el("button.btn.sm", { style: { color: "var(--flow)", borderColor: "var(--flow)" },
            title: "Only the Buyout closes a lease; Upkeep just keeps the plan current.",
            onclick: function () { buyoutLease(e.id); EN.app.render(); } }, "BUYOUT \u00b7 " + fmtBuyout(bo)) : null
        ]);
      }))
    ] : [el("p.help", { style: { margin: 0, fontSize: "11px", color: "var(--text3)" },
      text: "No active leases. Leased armor, shields, mods and vehicles show up here with their installment clocks." })]));

    /* --- Hypercare, the book's only ongoing coverage contract, monthly --- */
    var hc = hypercareOf(ch);
    out.push(billSection("Hypercare \u00b7 monthly", [
      el("div.row.wrap", { style: { gap: "6px", marginBottom: "6px", alignItems: "center" } },
        [el("button.btn.sm" + (!hh.hypercare ? ".primary" : ""), {
          onclick: function () { setHousehold(function (h) { h.hypercare = ""; h.hypercareDue = false; h.hypercareDays = 30; }); } }, "none")].concat(
          (E.hypercareTiers || []).map(function (t) {
            var on = t.tier === hh.hypercare;
            return el("button.btn.sm" + (on ? ".primary" : ""), {
              title: t.coverage + ". " + t.response + "." + (t.services ? " Included: " + t.services + "." : ""),
              onclick: function () { setHousehold(function (h) { h.hypercare = t.tier; h.hypercareDays = 30; h.hypercareDue = false; }); } },
              t.tier + " (" + (t.currency === "nexus" ? fmtNx(t.cost) : fmtG(t.cost)) + openMark(t) + ")");
          }))),
      hc ? el("div.row.wrap", { style: { gap: "14px", alignItems: "center" } }, [
        el("span.mono", { style: { fontSize: "13px", color: "var(--ember)" },
          text: (hc.currency === "nexus" ? fmtNx(hc.cost) : fmtG(hc.cost)) + openMark(hc) + " / month" }),
        el("span.mono", { style: { fontSize: "11px", color: hh.hypercareDue ? "var(--danger)" : "var(--text3)" },
          text: hh.hypercareDue ? "DUE NOW" : "due in " + (hh.hypercareDays || 30) + "d" }),
        hh.hypercareDue ? el("button.btn.sm", { style: { color: "var(--danger)", borderColor: "var(--danger)" },
          onclick: payHypercare }, "PAY \u00b7 " + (hc.currency === "nexus" ? fmtNx(hc.cost) : fmtG(hc.cost))) : null
      ]) : el("p.help", { style: { margin: 0, fontSize: "11px", color: "var(--text3)" }, text: E.hypercareNote || "" })
    ], "ref-economy/hypercare"));

    /* --- licences: the book gives ranges, so the app tracks what you hold --- */
    out.push(billSection("Licences & Papers", [
      el("div.row.wrap", { style: { gap: "6px", marginBottom: "6px" } },
        (E.licenses || []).map(function (l) {
          var on = (hh.licenses || []).indexOf(l.item) !== -1;
          return el("button.btn.sm" + (on ? ".primary" : ""), {
            title: fmtG(0).replace("0", "") + l.cost + ", renewed " + l.renewal,
            onclick: function () { setHousehold(function (h) {
              h.licenses = h.licenses || [];
              var i = h.licenses.indexOf(l.item);
              if (i === -1) h.licenses.push(l.item); else h.licenses.splice(i, 1);
            }); } }, (on ? "\u2713 " : "") + l.item);
        })),
      el("p.help", { style: { margin: 0, fontSize: "11px", color: "var(--text3)" },
        text: "The book prices these as ranges renewed monthly, quarterly, or as needed, so the exact number and cadence are the GM's call. Held papers are tracked here as a checklist." })
    ], "ref-economy/licenses-papers-and-legitimacy"));

    /* --- debts: holder and clock, no interest math --- */
    var debts = ch.debts || [];
    out.push(billSection("Debts", [
      debts.length ? el("div", null, debts.map(function (d, idx) {
        return el("div.row.wrap", { style: { gap: "10px", alignItems: "center", marginBottom: "4px" } }, [
          el("span.chip", { style: { fontSize: "9px" }, text: d.kind }),
          el("span", { style: { fontSize: "12.5px", minWidth: "150px" }, text: d.holder || "unnamed holder" }),
          el("span.mono", { style: { fontSize: "11.5px", color: "var(--gold)" }, text: d.principal || "?" }),
          el("span.mono", { style: { fontSize: "10.5px", color: "var(--text3)" }, text: d.clock || "no clock set" }),
          el("button.btn.sm", { title: "Settled, forgiven, or paid in something that is not money",
            onclick: function () { store.update(function (c) { (c.debts || []).splice(idx, 1); }); EN.app.render(); } }, "\u2716")
        ]);
      })) : el("p.help", { style: { margin: "0 0 6px", fontSize: "11px", color: "var(--text3)" },
        text: "No debts recorded. " + (E.debtNote || "") }),
      el("div.row.wrap", { style: { gap: "6px", alignItems: "center", marginTop: "6px" } }, [
        el("select", { style: { fontSize: "12px", width: "auto" },
          onchange: function () { _newDebt.kind = this.value; } },
          (E.debtKinds || []).map(function (k) { return el("option", { value: k, selected: k === _newDebt.kind, text: k }); })),
        el("input", { type: "text", placeholder: "holder", value: _newDebt.holder,
          style: { width: "150px", padding: "4px 8px", fontSize: "12.5px" },
          oninput: function () { _newDebt.holder = this.value; } }),
        el("input", { type: "text", placeholder: "principal", value: _newDebt.principal,
          style: { width: "110px", padding: "4px 8px", fontSize: "12.5px" },
          oninput: function () { _newDebt.principal = this.value; } }),
        el("input", { type: "text", placeholder: "clock: when it comes due", value: _newDebt.clock,
          style: { width: "180px", padding: "4px 8px", fontSize: "12.5px" },
          oninput: function () { _newDebt.clock = this.value; } }),
        el("button.btn.sm", { onclick: function () {
          if (!_newDebt.holder.trim()) { toast("A debt needs a holder. Somebody is owed."); return; }
          var d = { kind: _newDebt.kind, holder: _newDebt.holder.trim(), principal: _newDebt.principal.trim(), clock: _newDebt.clock.trim() };
          store.update(function (c) { c.debts = c.debts || []; c.debts.push(d); });
          _newDebt.holder = ""; _newDebt.principal = ""; _newDebt.clock = "";
          EN.app.render();
        } }, "+ ADD")
      ]),
      el("p.help", { style: { margin: "6px 0 0", fontSize: "11px", color: "var(--text4)" },
        text: "Principal, holder, and a clock. No interest is calculated: debt here escalates through pressure, not paperwork." })
    ], "ref-economy/debt"));

    out.push(ledgerSection(ch));
    return EN.ui.panel("Bills", "RECURRING COSTS \u00b7 LEASES \u00b7 DEBTS \u00b7 LEDGER", out, { corners: true });
  }

  /* THE LEDGER (29 October 2026): every Glimmer and Nexus change for the life of the record, newest
     first, written by store.js ledgerSync after every save, so nothing that moves money can miss it.
     It is fixed: no line is edited or deleted here. A correction is a new Adjustment line, with its
     reason, from the form under the list. 20 lines show at first; SHOW 20 MORE adds 20 at a time. */
  var _led = { open: false, show: 20, filter: "all", adj: { cur: "glimmer", dir: 1, amt: "", why: "" } };
  function ledgerKind(r) {
    if (!r) return "";
    if (r.k) return r.k;
    return (r.g || 0) + (r.n || 0) * 1000 >= 0 ? "earn" : "spend";
  }
  function ledgerAmt(v, cur) {
    if (!v) return el("span.mono", { style: { color: "var(--text4)" }, text: "" });
    var pos = v > 0, t = (pos ? "+" : "-") + (cur === "nexus" ? fmtNx(Math.abs(v)) : fmtG(Math.abs(v)));
    return el("span.mono", { style: { color: pos ? "var(--success)" : "var(--danger)" }, text: t });
  }
  function ledgerWhen(t) {
    var d = new Date(t || 0);
    if (!t || !isFinite(d.getTime())) return "";
    return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) + " " +
      d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  }
  function ledgerSection(ch) {
    var rows = Array.isArray(ch.ledger) ? ch.ledger.slice().reverse() : [];
    // collapsed by default: the header alone, with the line count, until opened (29 October 2026)
    var lhead = el("div.section-title.clickable.ledger-head", { role: "button", tabindex: "0", "aria-expanded": _led.open ? "true" : "false",
      title: _led.open ? "Collapse the Ledger" : "Expand the Ledger",
      onclick: function () { _led.open = !_led.open; EN.app.render(); },
      onkeydown: function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); _led.open = !_led.open; EN.app.render(); } } }, [
      document.createTextNode("Ledger \u00b7 Glimmer and Nexus"),
      el("span.collapse-caret", { text: _led.open ? "\u25be" : "\u25b8" }),
      el("span.mono", { style: { fontSize: "10px", color: "var(--text3)" }, text: "(" + rows.length + ")" }),
      el("span.line")]);
    if (!_led.open) return el("div.ledger", { style: { marginBottom: "14px" } }, [lhead]);
    var F = { all: "All", earn: "Earned", spend: "Spent", adjust: "Adjustments" };
    var shown = rows.filter(function (r) { return _led.filter === "all" || ledgerKind(r) === _led.filter; });
    var tot = store.ledgerTotals ? store.ledgerTotals(ch.ledger || []) : { ge: 0, gs: 0, ne: 0, ns: 0 };
    var kids = [];
    kids.push(el("div.row.wrap.ledger-totals", { style: { gap: "14px", alignItems: "center", margin: "0 0 8px", fontSize: "11.5px" } }, [
      el("span.mono", { style: { color: "var(--text3)" }, text: "LIFETIME" }),
      el("span.ledger-tot-g", null, [document.createTextNode("Glimmer in "), ledgerAmt(tot.ge, "glimmer"), document.createTextNode(" · out "), ledgerAmt(-tot.gs, "glimmer")]),
      el("span.ledger-tot-n", null, [document.createTextNode("Nexus in "), ledgerAmt(tot.ne, "nexus"), document.createTextNode(" · out "), ledgerAmt(-tot.ns, "nexus")]),
      el("span", { style: { flex: "1" } }),
      el("div.row", { style: { gap: "4px" } }, Object.keys(F).map(function (k) {
        return el("button.btn.sm.ledger-filter" + (_led.filter === k ? ".primary" : ""), { dataset: { filter: k },
          onclick: function () { _led.filter = k; _led.show = 20; EN.app.render(); } }, F[k].toUpperCase());
      }))
    ]));
    if (!shown.length) {
      kids.push(el("p.help.ledger-empty", { style: { margin: "0 0 8px", fontSize: "11.5px", color: "var(--text3)" },
        text: rows.length ? "No " + F[_led.filter].toLowerCase() + " lines yet."
          : "Nothing yet. Every Glimmer and Nexus change lands here from now on: buys, sales, bills, payouts, and anything entered by hand." }));
    } else {
      var head = el("tr", null, ["When", "Entry", "Glimmer", "Nexus", "Balance"].map(function (h, i) {
        return el("th", { style: { textAlign: i >= 2 ? "right" : "left", fontFamily: "var(--mono)", fontSize: "9.5px", letterSpacing: ".1em",
          color: "var(--text3)", fontWeight: "normal", padding: "2px 6px" }, text: h.toUpperCase() });
      }));
      var td = function (kids2, right) {
        return el("td", { style: { padding: "4px 6px", textAlign: right ? "right" : "left", verticalAlign: "top", borderTop: "1px solid var(--border)" } }, kids2);
      };
      var body = shown.slice(0, _led.show).map(function (r) {
        var k = ledgerKind(r);
        var tag = k === "adjust" ? "ADJUSTMENT" : k === "open" ? "OPENING" : k === "fwd" ? "BROUGHT FORWARD" : null;
        var memo = [document.createTextNode(r.m || "")];
        if (tag) memo.unshift(el("span.chip", { style: { fontSize: "8.5px", marginRight: "6px",
          color: k === "adjust" ? "var(--warn)" : "var(--text3)", borderColor: k === "adjust" ? "var(--warn)" : "var(--border2)" } }, tag));
        if (k === "fwd") memo.push(el("div.help", { style: { margin: "2px 0 0", fontSize: "10.5px" },
          text: "Those entries in: " + fmtG(r.ge || 0) + ", " + fmtNx(r.ne || 0) + "; out: " + fmtG(r.gs || 0) + ", " + fmtNx(r.ns || 0) + "." }));
        var flat = k === "open" || k === "fwd";
        return el("tr.ledger-row", { dataset: { kind: k } }, [
          td([el("span.mono", { style: { fontSize: "10.5px", color: "var(--text3)", whiteSpace: "nowrap" }, text: ledgerWhen(r.t) })]),
          td([el("span.ledger-memo", { style: { fontSize: "12.5px" } }, memo)]),
          td([flat ? el("span") : ledgerAmt(r.g, "glimmer")], true),
          td([flat ? el("span") : ledgerAmt(r.n, "nexus")], true),
          td([el("span.mono.ledger-bal", { style: { fontSize: "11.5px", color: "var(--text2)", whiteSpace: "nowrap" }, text: fmtG(r.gb || 0) + " · " + fmtNx(r.nb || 0) })], true)
        ]);
      });
      kids.push(el("div.ledger-wrap", { style: { overflowX: "auto" } }, [
        el("table.ledger", { style: { width: "100%", borderCollapse: "collapse" } }, [el("thead", null, [head]), el("tbody", null, body)])]));
      if (shown.length > _led.show) kids.push(el("div.row", { style: { gap: "8px", alignItems: "center", marginTop: "6px" } }, [
        el("button.btn.sm.ledger-more", { onclick: function () { _led.show += 20; EN.app.render(); } }, "SHOW 20 MORE"),
        el("span.mono", { style: { fontSize: "10.5px", color: "var(--text3)" }, text: "showing " + _led.show + " of " + shown.length })
      ]));
    }
    // corrections: a new Adjustment line with its reason, never an edit
    var A = _led.adj;
    kids.push(el("div.row.wrap.ledger-adjust", { style: { gap: "6px", alignItems: "center", marginTop: "10px" } }, [
      el("span.mono", { style: { fontSize: "9.5px", color: "var(--text3)", letterSpacing: ".1em" }, text: "CORRECTION" }),
      el("select", { style: { fontSize: "12px", width: "auto" }, "aria-label": "Adjustment direction",
        onchange: function () { A.dir = this.value === "-1" ? -1 : 1; } }, [
          el("option", { value: "1", selected: A.dir > 0, text: "add" }),
          el("option", { value: "-1", selected: A.dir < 0, text: "remove" })]),
      el("input", { type: "number", min: 0, step: A.cur === "nexus" ? 0.05 : 1, value: A.amt, placeholder: "amount", "aria-label": "Adjustment amount",
        style: { width: "90px", padding: "4px 8px", fontSize: "12.5px" }, oninput: function () { A.amt = this.value; } }),
      el("select", { style: { fontSize: "12px", width: "auto" }, "aria-label": "Adjustment currency",
        onchange: function () { A.cur = this.value; EN.app.render(); } }, [
          el("option", { value: "glimmer", selected: A.cur === "glimmer", text: "Glimmer 𝒢" }),
          el("option", { value: "nexus", selected: A.cur === "nexus", text: "Nexus ◎" })]),
      el("input", { type: "text", placeholder: "reason (required)", value: A.why, maxLength: 120, "aria-label": "Adjustment reason",
        style: { flex: "1 1 200px", padding: "4px 8px", fontSize: "12.5px" }, oninput: function () { A.why = this.value; } }),
      el("button.btn.sm.ledger-adjust-add", { onclick: function () {
        var v = A.cur === "nexus" ? Math.round((Number(A.amt) || 0) * 100) / 100 : Math.floor(Number(A.amt) || 0);
        var why = String(A.why || "").trim();
        if (!(v > 0)) { toast("Enter the amount to correct by."); return; }
        if (!why) { toast("An Adjustment needs a reason, so the ledger says why the balance moved."); return; }
        walletAdjust(A.cur, A.dir, v, why);
        A.amt = ""; A.why = ""; A.dir = 1;   // back to "add", so a stale "remove" never carries into the next one
        toast("Adjustment recorded.");
        EN.app.render();
      } }, "+ ADD ADJUSTMENT")
    ]));
    kids.push(el("p.help", { style: { margin: "6px 0 0", fontSize: "11px", color: "var(--text4)" },
      text: "The ledger is fixed: lines are never edited or deleted. To fix a mistake, add an Adjustment with its reason. The wallet's CREDIT and DEBIT take a note too." }));
    return el("div.ledger", { style: { marginBottom: "14px" } }, [lhead].concat(kids));
  }

  // a bench's one-line intro, with a "?" that peeks the rules the bench runs on (BENCHES codex)
  function benchIntro(b) {
    return el("p.help", { style: { margin: "0 0 10px", maxWidth: "720px" } },
      [document.createTextNode(b.blurb + " "), b.codex ? EN.ui.ruleChip(b.codex) : null]);
  }
  function workbenchView(ch) {
    var out = [];
    /* '98 and #GRIDroid solid-fill a selected (.primary) button's background with var(--accent)
       and set color:#000 on the class rule, which is the one thing that GUARANTEES the label
       reads against that fill no matter which of the nine color themes is active. The bench's
       own inline color used to override that unconditionally, so a bench whose fixed hue
       happened to land near a theme's own accent (gold on Elysium Nights, green on Slime Time,
       orange on Flavor Wizard...) went invisible when selected. Retinting one bench away from
       one collision only moves the problem to a different theme; there is no fixed color for
       five benches that stays distinct from nine themes' accents. So the override is dropped for
       exactly the skins and the state that solid-fills with the theme's own colour: unselected
       keeps every bench's own colour everywhere, and Classic's selected state (a faint tint, never
       a solid accent fill) is untouched, since it was never the skin with the collision. */
    /* The bench buttons wear the theme's own colours (18 Nov 2026, the author's call), like every other sub-tab, rather than a
       fixed colour per bench; the bench's colour is still its panel's. */
    if (!BENCHES.some(function (x) { return x.key === _bench; })) _bench = BENCHES[0].key;
    out.push(el("div.row.wrap", { style: { gap: "6px", marginBottom: "12px" } }, BENCHES.map(function (b) {
      var on = _bench === b.key;
      // a bench with its own svg renders that instead of its text glyph
      var kids = b.svg ? [el("span", { html: b.svg }), document.createTextNode(" " + b.label)] : b.icon + " " + b.label;
      return el("button.btn.sm" + (on ? ".primary" : ""), { dataset: { bench: b.key },
        onclick: function () { _bench = b.key; EN.app.render(); } }, kids);
    })));
    var b = BENCHES.find(function (x) { return x.key === _bench; }) || BENCHES[0];
    if (_bench === "ballistics") {
      out.push(benchIntro(b));
      ballisticsBench(ch).forEach(function (n) { out.push(n); });
      return out;
    }
    if (_bench === "armor") {
      out.push(benchIntro(b));
      impactTable(ch).forEach(function (n) { out.push(n); });
      return out;
    }
    if (_bench === "tech") {
      out.push(benchIntro(b));
      techBay(ch).forEach(function (n) { out.push(n); });
      return out;
    }
    if (_bench === "fab") {
      out.push(benchIntro(b));
      fabricationBench(ch).forEach(function (n) { out.push(n); });
      return out;
    }
    var body = [
      benchIntro(b),
      el("div.row.wrap", { style: { gap: "6px", marginBottom: "4px", alignItems: "center" } },
        [el("span.mono", { style: { fontSize: "10px", color: "var(--text3)", letterSpacing: ".1em", marginRight: "4px" }, text: "HANDLES" })]
          .concat(b.handles.split(" · ").map(function (h) { return el("span.chip", { style: { fontSize: "9.5px", color: "var(--text2)", borderColor: "var(--border2)" } }, h); }))),
      el("div.muted-box", { style: { marginTop: "14px", padding: "34px 20px", textAlign: "center", borderColor: b.color },
        html: "<div style='font-family:var(--disp);font-size:14px;letter-spacing:.22em;color:" + b.color + "'>" + b.icon + " &nbsp;MODULE PENDING</div>"
            + "<div style='font-size:12px;color:var(--text3);margin-top:10px;max-width:500px;margin-left:auto;margin-right:auto'>Crafting &amp; modding lives here. Drop the " + b.label + " rules and this bench comes online: recipes, mod slots, material costs, and Engineering/Systems checks.</div>" })
    ];
    out.push(EN.ui.panel(b.label, b.tag, body, { corners: true }));
    return out;
  }

  /* THE GARAGE, a sub-tab of its own since 18 Nov 2026 (the author's call; it was the Workbench's fifth bench), on the rail of
     sub-tabs only while the Freelancer owns a vehicle (ownedVehicles). */
  // the Garage tab: the vehicle sheet, the chase helper and the Chop Shop (js/garage.js); Vehicle Ops is the sheet's piloting panel
  function garageView(ch) { return EN.garage && EN.garage.render ? EN.garage.render(ch) : garageOps(ch); }
  function garageOps(ch) {
    var out = [];
    out.push(el("p.help", { style: { margin: "0 0 10px", maxWidth: "720px" } }, [
        document.createTextNode("Vehicle Ops: the live operating math for the ride you are in. Pick a chassis to pull its category, type and Handling from the catalog, or leave it on Custom and enter your own. Vehicle Mods are fitted on the Chop Shop page; the full catalog of thirteen is in the Codex under "),
        EN.ui.ruleLink("ref-vehicles/vehicle-mods", "Vehicles"),
        document.createTextNode(". Chases, Lead and crashes: "),
        EN.ui.ruleLink("vc-chase", "Chases & Lead"),
        document.createTextNode(".")
    ]));
    garageBench(ch).forEach(function (n) { out.push(n); });
    return out;
  }
  function ownsRide(ch) { return ownedVehicles(ch).length > 0; }
  // whoever has chrome installed, or waiting in the Chrome Stash (ch.cyberStash) to be installed
  function ownsChrome(ch) { return EN.engine.installedCyberware(ch).length > 0 || ((ch && ch.cyberStash) || []).some(Boolean); }

  function render(mount) {
    var ch = store.active();
    clear(mount);
    // a storefront this sheet may no longer use (the GM closed it, or the Five-Finger control is off): the first one open
    if (!storefronts().some(function (s) { return s.key === _mode; })) _mode = (storefronts()[0] || STOREFRONTS[0]).key;
    if (!ch) {
      mount.appendChild(el("div.muted-box", { style: { marginTop: "40px", padding: "40px" }, text: "No Freelancer on file; register one on the #PRINT tab." }));
      return;
    }
    var blocks = [];
    blocks.push(el("div.row.between.wrap.inv-head", { style: { marginBottom: "14px" } }, [
      el("h1", { style: { fontSize: "22px", letterSpacing: ".06em" }, html: 'STASH <span class="dim3" style="font-size:13px">// gear · chrome · gray market</span>' })
    ]));

    /* sub-tab rail + glimmer ledger */
    function ledgerApply(cur, sign) {
      var v = Number(_wal.amt[cur]) || 0;
      if (v <= 0) return;
      // the note is read, then cleared BEFORE the write, so the redraw the write causes shows it empty
      var memo = walletMemo(cur, sign);
      _wal.note[cur] = "";
      walletApply(cur, sign, v, memo);
    }
    // Nexus is quoted in hundredths, so its field steps the way its total reads.
    function walletPop(cur, color, tip, text) {
      var on = _wal.open === cur;
      return el("div.pop-anchor", { style: { position: "relative" } }, [
        el("button.pop-btn.wallet-pop", {
          title: tip,
          onclick: function () { var was = on; closePops(); _wal.open = was ? null : cur; EN.app.render(); },
          style: { fontFamily: "var(--mono)", fontSize: "20px", color: color, cursor: "pointer",
                   background: on ? "rgba(255,255,255,.06)" : "transparent",
                   border: "1px solid " + color, borderRadius: "3px", padding: "1px 9px",
                   boxShadow: on ? "0 0 10px " + color : "none" }
        }, [document.createTextNode(text), el("span", { style: { fontSize: "11px", marginLeft: "7px" }, text: "▾" })]),
        on ? el("div", { style: { position: "absolute", right: 0, top: "calc(100% + 6px)", zIndex: 30, width: "132px",
                                  display: "flex", flexDirection: "column", gap: "6px", padding: "8px",
                                  background: "var(--bg2)", border: "1px solid var(--border2)", borderRadius: "4px",
                                  boxShadow: "0 8px 24px rgba(0,0,0,.55)" } }, [
          el("button.btn.sm", { title: "Money in: payouts, fenced goods, favors called in",
            style: { color: "var(--success)", borderColor: "var(--success)", width: "100%", justifyContent: "center" },
            onclick: function () { ledgerApply(cur, 1); } }, "+ CREDIT"),
          el("input", { type: "number", min: 0, step: cur === "nexus" ? 0.05 : 1, value: _wal.amt[cur],
            oninput: function () { _wal.amt[cur] = Math.max(0, Number(this.value) || 0); },
            style: { width: "100%", textAlign: "center" } }),
          // what the ledger line will say; blank writes "Credit/Debit entered by hand"
          el("input.wallet-note", { type: "text", placeholder: "what for? (ledger)", value: _wal.note[cur], maxLength: 80,
            "aria-label": (cur === "nexus" ? "Nexus" : "Glimmer") + " ledger note",
            oninput: function () { _wal.note[cur] = this.value; },
            style: { width: "100%", fontSize: "11px", padding: "3px 6px" } }),
          el("button.btn.sm", { title: "Money out: lifestyle, bribes, buyouts, high-scrutiny buys",
            style: { color: "var(--danger)", borderColor: "var(--danger)", width: "100%", justifyContent: "center" },
            onclick: function () { ledgerApply(cur, -1); } }, "− DEBIT")
        ]) : null
      ]);
    }
    // the author's shopping cart, for the Gray Market sub-tab alone
    /* the author's cashback mark with the Glimmer G, for SPLIT. Both paths are nonzero, which is
       what the source says on each path rather than the evenodd on its root; the G's stroke is
       there to thicken it and becomes currentColor, since black would neither recolor with the
       button nor be visible on a dark ground. */
    /* the author's billing list, his second cut of it: the Glimmer G is about twice the size of
       the first, which is what makes it survive the button's 11px. The sheet inherits the root's
       evenodd and the G overrides to nonzero, exactly as the source has them, and the G's stroke
       (black in the file) becomes currentColor so the whole mark recolors with the button. */
    var ICON_BILLS = '<svg viewBox="0 0 123 122" fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M42.64,63.21C41.002,62.927 39.794,61.492 39.794,59.83C39.794,58.168 41.002,56.733 42.64,56.45L63.421,56.45C65.059,56.733 66.268,58.168 66.268,59.83C66.268,61.492 65.059,62.927 63.421,63.21L42.64,63.21ZM77.32,112.88C79.18,112.88 80.71,114.41 80.71,116.27C80.71,118.13 79.18,119.66 77.32,119.66L7.89,119.66C3.562,119.66 0,116.098 0,111.77L0,7.89C-0,3.562 3.562,-0 7.89,-0L104.78,0C109.108,-0 112.67,3.562 112.67,7.89L112.67,45.32C112.67,47.18 111.14,48.71 109.28,48.71C107.42,48.71 105.89,47.18 105.89,45.32L105.89,7.89C105.887,7.597 105.769,7.316 105.56,7.11C105.353,6.903 105.073,6.785 104.78,6.78L7.89,6.78C7.596,6.785 7.315,6.9 7.1,7.1C6.901,7.316 6.787,7.597 6.78,7.89L6.78,111.76C6.78,112.369 7.281,112.87 7.89,112.87L77.32,112.87L77.32,112.88ZM42.64,88.08C41.003,87.76 39.811,86.313 39.811,84.645C39.811,82.977 41.003,81.53 42.64,81.21L63.635,81.263C65.291,81.56 66.508,83.015 66.508,84.698C66.508,86.38 65.291,87.835 63.635,88.133L42.64,88.08ZM42.64,38.4C40.933,38.237 39.656,36.709 39.8,35C39.662,33.297 40.939,31.778 42.64,31.62L80.2,31.62C81.883,31.803 83.134,33.312 83,35C83.15,36.697 81.894,38.222 80.2,38.4L42.64,38.4ZM26.35,80C28.544,80 30.35,81.806 30.35,84C30.35,86.194 28.544,88 26.35,88C24.156,88 22.35,86.194 22.35,84C22.35,81.806 24.156,80 26.35,80ZM26.35,55.51C28.544,55.51 30.35,57.316 30.35,59.51C30.35,61.704 28.544,63.51 26.35,63.51C24.156,63.51 22.35,61.704 22.35,59.51C22.35,57.316 24.156,55.51 26.35,55.51ZM26.35,31.03C28.544,31.03 30.35,32.836 30.35,35.03C30.35,37.224 28.544,39.03 26.35,39.03C24.156,39.03 22.35,37.224 22.35,35.03C22.35,32.836 24.156,31.03 26.35,31.03Z"/><g transform="matrix(0.026468,0,0,0.026468,44.671007,15.774208)"><path fill-rule="nonzero" stroke="currentColor" stroke-width="60" d="M1961.272,2850.509C1818.896,2850.509 1723.979,2793.559 1679.685,2676.494C2277.661,2549.939 2825.016,1989.929 2825.016,1648.228C2825.016,1493.197 2707.952,1388.788 2533.937,1388.788C2030.877,1388.788 1458.212,1800.095 1458.212,2328.456C1458.212,2445.52 1486.687,2549.929 1540.473,2644.845C1511.998,2648.009 1480.359,2651.173 1445.556,2651.173C1167.133,2651.173 980.463,2492.978 980.463,2255.686C980.463,1945.624 1205.1,1537.481 1619.571,1436.236L1610.079,1395.106C1214.592,1483.695 815.941,1730.479 815.941,2122.802C815.941,2448.684 1103.855,2698.632 1442.392,2698.632C1464.54,2698.632 1508.834,2695.468 1575.276,2692.304C1698.668,2828.352 1831.552,2894.794 1973.927,2894.794C2106.811,2894.794 2268.17,2841.007 2458.004,2733.435C2049.861,3141.577 2053.025,3578.195 1629.062,3578.195C1464.54,3578.195 1230.411,3505.426 1230.411,3378.87C1230.411,3331.411 1258.886,3299.772 1312.672,3280.789C1451.884,3239.658 1546.801,3233.331 1546.801,3100.447C1546.801,2996.038 1461.376,2929.596 1350.639,2929.596C1186.117,2929.596 1078.544,3052.988 1078.544,3204.856C1078.544,3369.378 1208.264,3631.982 1717.651,3631.982C2802.868,3631.982 2458.004,2853.663 2834.507,2458.175L2799.704,2423.373C2666.821,2546.765 2296.645,2850.499 1961.272,2850.509ZM2758.574,1600.769C2758.574,1863.373 2315.628,2502.48 1670.193,2629.036C1711.324,2236.713 2239.695,1448.902 2594.051,1448.902C2682.64,1448.902 2758.574,1509.016 2758.574,1600.769Z"/></g></svg>';
    var ICON_MARKET = '<svg viewBox="0 0 122.43 122.88" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M22.63,12.6h93.3c6.1,0,5.77,2.47,5.24,8.77l-3.47,44.23c-0.59,7.05-0.09,5.34-7.56,6.41l-68.62,8.73 l3.63,10.53c29.77,0,44.16,0,73.91,0c1,3.74,2.36,9.83,3.36,14h-12.28l-1.18-4.26c-24.8,0-34.25,0-59.06,0 c-13.55-0.23-12.19,3.44-15.44-8.27L11.18,8.11H0V0h19.61C20.52,3.41,21.78,9.15,22.63,12.6L22.63,12.6z M53.69,103.92 c5.23,0,9.48,4.25,9.48,9.48c0,5.24-4.24,9.48-9.48,9.48c-5.24,0-9.48-4.24-9.48-9.48C44.21,108.17,48.45,103.92,53.69,103.92 L53.69,103.92z M92.79,103.92c5.23,0,9.48,4.25,9.48,9.48c0,5.24-4.25,9.48-9.48,9.48c-5.24,0-9.48-4.24-9.48-9.48 C83.31,108.17,87.55,103.92,92.79,103.92L92.79,103.92z M30.8,43.07H45.9l-5.48-22.91c-5.4,0-10.72-0.01-15.93-0.01l1.84,6.86 L26.39,27L30.8,43.07L30.8,43.07L30.8,43.07z M48.31,20.17l5.48,22.9h14.54l-5.5-22.88L48.31,20.17L48.31,20.17L48.31,20.17z M70.74,20.2l5.5,22.87h13.91l-5.48-22.85L70.74,20.2L70.74,20.2L70.74,20.2z M92.58,20.23l5.48,22.85l13.92,0l1.54-18.36 c0.43-5.12,1.33-4.47-3.63-4.47C104.23,20.24,98.44,20.23,92.58,20.23L92.58,20.23L92.58,20.23z M111.49,48.89H99.45l3.97,16.56 l0.98-0.13c6.07-0.87,5.67,0.52,6.15-5.21L111.49,48.89L111.49,48.89z M95.77,66.5l-4.22-17.61h-13.9l4.67,19.44L95.77,66.5 L95.77,66.5L95.77,66.5z M74.66,69.37l-4.93-20.49l-14.55,0l5.37,22.41L74.66,69.37L74.66,69.37L74.66,69.37z M52.9,72.34 l-5.61-23.45H32.4l6.96,25.3L52.9,72.34L52.9,72.34z"/></svg>';
    // the author's gear-and-lightbulb, for the Workbench sub-tab alone; a second try after the
    // toolbox, kept close in silhouette to a gear so it is worth watching against the Settings icon
    var ICON_WORKBENCH_TAB = '<svg viewBox="0 0 122.88 113.37" fill="currentColor" aria-hidden="true"><path class="cls-1" d="M110,99.72a8.29,8.29,0,0,1-1.84,2.72l-8.37,8.37,0,0A8.26,8.26,0,0,1,97,112.7a8.07,8.07,0,0,1-9.16-1.89l-5-4.89c0-6.18,0-11,0-12.08h0c0-1,0-1.68,0-2a4.35,4.35,0,0,1,.1-.63l.08-.25a18.71,18.71,0,0,1,1.15-3.2,30.43,30.43,0,0,1,3.07-4.87c5.51-7.45,8.2-16,7.5-24.24C92.55,31.67,59,19.56,39,38.89,31,46.59,26.91,58.09,29.9,69c2.38,8.71,7.5,13,11.84,20.1a19,19,0,0,1,1.63,3.37h0l0,.08a4.42,4.42,0,0,1,.21.84c.1.6.17,1.29.23,2.12v.31c.07,1,.13,5.41.19,11.09-.83-.34-1.66-.71-2.52-1.09s-2-.92-2.88-1.41c-.29-.14-.58-.33-.88-.48l-4.67,4.76-.11.11a8.8,8.8,0,0,1-2.73,1.76,8.34,8.34,0,0,1-3.16.59,8.42,8.42,0,0,1-3.17-.59,8.73,8.73,0,0,1-2.73-1.74s-.08,0-.08-.09l-8.35-8.45a8.19,8.19,0,0,1-2.56-6,8.26,8.26,0,0,1,.68-3.3,7.85,7.85,0,0,1,1.88-2.68L18.12,83a39.33,39.33,0,0,1-3-8H8.45a8.79,8.79,0,0,1-3.25-.63,7.88,7.88,0,0,1-2.68-1.85A9,9,0,0,1,.63,69.77,8.61,8.61,0,0,1,0,66.6v-12a8,8,0,0,1,2.48-6A8.22,8.22,0,0,1,5.2,46.82a8.71,8.71,0,0,1,3.25-.63H16c1.11-2.85,2.19-5.1,3.55-7.82l-4.76-4.68A8.52,8.52,0,0,1,13,30.86a8.78,8.78,0,0,1,0-6.33A8.73,8.73,0,0,1,14.7,21.8c2.83-2.83,5.69-5.63,8.54-8.45A8.33,8.33,0,0,1,26,11.5a8.16,8.16,0,0,1,3.26-.67,8.08,8.08,0,0,1,3.25.67,8.42,8.42,0,0,1,2.66,1.89l5.35,5.35a39.56,39.56,0,0,1,8-3V9.07a8.79,8.79,0,0,1,.63-3.25A8.1,8.1,0,0,1,51,3.05c4.17-4,22.47-5,25.63,2.77a8.91,8.91,0,0,1,.62,3.25v7.59c2.85,1.11,5.11,2.19,7.83,3.55l4.68-4.68a9,9,0,0,1,2.72-1.89,8.22,8.22,0,0,1,6.5,0,8,8,0,0,1,2.73,1.89l8.37,8.37A8.63,8.63,0,0,1,112,26.67a8.22,8.22,0,0,1,0,6.5,8.24,8.24,0,0,1-1.89,2.66l-5.35,5.45c1,2.39,2.54,5.4,3,7.95h6.65a8.79,8.79,0,0,1,3.25.63,7.78,7.78,0,0,1,2.68,1.85l.09.08a9.26,9.26,0,0,1,1.8,2.69,8.52,8.52,0,0,1,.63,3.16v12a8.87,8.87,0,0,1-.63,3.25,9.11,9.11,0,0,1-1.84,2.77,8.38,8.38,0,0,1-2.73,1.84,8.71,8.71,0,0,1-3.25.63h-7.59c-1.12,2.87-2.18,5.09-3.55,7.82L108,90.59a9.06,9.06,0,0,1,1.89,2.73,8.22,8.22,0,0,1,0,6.5l.14-.1ZM44.06,71.33c-2.89-4.56-4.56-9.81-1.85-16.92,2.13-5.61,7-10.21,13.25-12.78C45.34,64,74.41,72,75.28,45.51c9.73,8.08,9.65,20,2.51,29.62-3.36,4.56-4.27,7.12-5,9.73a16.23,16.23,0,0,0-.5,4.69c0,1.51,0,10,.09,16.54H54.27c-.09-6-.18-14-.27-15.32a16.66,16.66,0,0,0-.94-5.27c-.82-2.16-1.81-4.14-4.75-8.21-1.34-1.86-3-4-4.25-6Z"/></svg>';
    // the author's cybernetic-limb icon, for the Chrome sub-tab alone; same [icon, text] path
    // subTab already uses for Stash's shared archive icon, so there is nothing new to wire here
    var ICON_CHROME = '<svg viewBox="0 0 114.75 122.88" fill="currentColor" aria-hidden="true"><path d="M64.94,8.92c2.03,3.52,3.42,12.25,4.15,23.81h12.97V20.46c-0.28-0.13-0.55-0.28-0.81-0.45c-0.49-0.31-0.94-0.67-1.33-1.06 l-0.05-0.05c-0.69-0.69-1.24-1.52-1.62-2.44c-0.38-0.91-0.59-1.91-0.59-2.96c0-1.04,0.21-2.03,0.59-2.95 c0.39-0.95,0.97-1.8,1.67-2.51c0.71-0.71,1.56-1.28,2.51-1.67c0.91-0.38,1.91-0.59,2.95-0.59c1.04,0,2.03,0.21,2.95,0.59 c0.95,0.39,1.8,0.97,2.51,1.67c0.71,0.71,1.28,1.56,1.67,2.5l0.02,0.06c0.36,0.9,0.56,1.88,0.56,2.89c0,1.04-0.21,2.03-0.59,2.95 c-0.39,0.95-0.97,1.8-1.67,2.51l-0.06,0.06c-0.35,0.34-0.74,0.66-1.15,0.93c-0.22,0.15-0.45,0.28-0.69,0.41v15.84 c0,0.95-0.39,1.81-1.01,2.43c-0.62,0.62-1.48,1.01-2.43,1.01H69.43c0.12,3.29,0.2,6.75,0.23,10.32h30.44 c0.13-0.26,0.27-0.51,0.42-0.75l0.04-0.05c0.29-0.45,0.63-0.86,0.99-1.22c0.71-0.71,1.56-1.28,2.51-1.67l0.06-0.02 c0.9-0.36,1.88-0.57,2.89-0.57c1.04,0,2.03,0.21,2.95,0.59c0.95,0.39,1.8,0.97,2.51,1.67c0.71,0.71,1.28,1.56,1.67,2.51 c0.38,0.92,0.59,1.91,0.59,2.95c0,1.04-0.21,2.03-0.59,2.95c-0.39,0.95-0.97,1.8-1.67,2.51c-0.71,0.71-1.56,1.28-2.51,1.67 l-0.06,0.02c-0.9,0.36-1.88,0.56-2.89,0.56c-1.04,0-2.04-0.21-2.95-0.59c-0.94-0.39-1.79-0.96-2.51-1.67 c-0.38-0.38-0.72-0.8-1.02-1.27c-0.16-0.24-0.3-0.49-0.43-0.75H69.67c-0.03,3.9-0.11,7.89-0.24,11.95h37.21 c0.95,0,1.81,0.39,2.43,1.01c0.62,0.62,1.01,1.48,1.01,2.43v25.53c0.33,0.14,0.64,0.3,0.94,0.48c0.54,0.32,1.03,0.71,1.47,1.15 c0.71,0.71,1.28,1.56,1.67,2.51l0.02,0.06c0.36,0.9,0.57,1.88,0.57,2.89c0,1.04-0.21,2.03-0.59,2.95c-0.39,0.95-0.97,1.8-1.67,2.51 c-0.71,0.71-1.56,1.28-2.51,1.67c-0.91,0.38-1.91,0.59-2.95,0.59c-1.04,0-2.03-0.21-2.95-0.59c-0.95-0.39-1.8-0.97-2.51-1.67 c-0.71-0.71-1.28-1.56-1.67-2.51c-0.38-0.91-0.59-1.91-0.59-2.95c0-1.04,0.21-2.04,0.59-2.95c0.39-0.95,0.97-1.8,1.67-2.51 c0.32-0.32,0.68-0.62,1.06-0.89c0.18-0.13,0.37-0.25,0.57-0.36V75.66H69.16c-0.15,3.24-0.33,6.49-0.55,9.73h11.04 c0.95,0,1.81,0.39,2.43,1.01c0.62,0.62,1.01,1.48,1.01,2.43v13.66c0.25,0.13,0.48,0.27,0.72,0.42c0.46,0.3,0.87,0.64,1.24,1.01 l0.06,0.06c0.68,0.7,1.24,1.53,1.62,2.45c0.38,0.91,0.59,1.91,0.59,2.95c0,1.04-0.21,2.04-0.59,2.95l-0.03,0.06 c-0.39,0.93-0.96,1.76-1.65,2.45l-0.05,0.05c-0.7,0.69-1.53,1.25-2.44,1.63c-0.91,0.38-1.92,0.59-2.96,0.59 c-1.04,0-2.03-0.21-2.95-0.59c-0.95-0.39-1.8-0.97-2.51-1.67l-0.06-0.06c-0.68-0.7-1.24-1.53-1.62-2.45 c-0.38-0.92-0.59-1.91-0.59-2.95s0.21-2.03,0.59-2.95c0.39-0.95,0.96-1.8,1.67-2.51l0,0c0.39-0.39,0.83-0.74,1.29-1.04 c0.25-0.16,0.51-0.31,0.78-0.44V92.28H68.1c-0.11,1.37-0.23,2.74-0.35,4.1c-0.16,1.76-0.67,5.01-0.34,6.62 c0.88,4.27-2.97,17.15-14.29,19.52c-5.58,1.16-11.35-0.55-15.7-3.95c-3.48-2.71-6.09-6.52-7.03-10.83 c-1.82-0.07-3.67-0.44-5.47-1.04c-3.98-1.34-7.81-3.95-10.8-7.41c-3.01-3.47-5.19-7.83-5.88-12.68c-0.35-2.53-0.3-5.17,0.26-7.89 c-1.95-1.77-3.63-3.76-4.96-5.93C1.22,69.08-0.05,64.9,0,60.6c0.05-4.33,1.43-8.72,4.42-12.8c1.74-2.37,4.03-4.63,6.93-6.7 c-0.03-0.79-0.03-1.58-0.01-2.36c0.23-6.32,2.56-11.88,5.96-16.03c3.52-4.3,8.23-7.11,13.07-7.8h0.02 c0.17-0.71,0.37-1.41,0.63-2.09c1.56-4.23,4.77-7.83,8.7-10.12c3.96-2.3,8.71-3.32,13.34-2.36C57.51,1.28,61.75,3.94,64.94,8.92 L64.94,8.92L64.94,8.92z M30.77,99.21c1.64-5.16,5.97-10.31,14.14-14.48c2.04-1.03,4.52-0.23,5.57,1.8 c1.03,2.04,0.23,4.52-1.8,5.57c-7.57,3.87-10.42,8.31-10.42,12.18c0,3.02,1.72,5.84,4.22,7.8c2.54,1.97,5.82,3,8.92,2.36 c3.86-0.8,7.58-4.37,9.51-12.15V20.49c-1.93-7.72-5.65-11.27-9.5-12.07c-2.54-0.53-5.24,0.07-7.54,1.42 c-2.33,1.35-4.2,3.43-5.09,5.83c-1.18,3.2-0.48,7.13,3.52,10.83c1.66,1.55,1.77,4.14,0.22,5.8c-1.55,1.66-4.14,1.77-5.8,0.22 c-3.11-2.88-5.03-5.94-5.99-8.99c-2.45,0.59-4.87,2.21-6.83,4.59c-2.29,2.79-3.86,6.57-4.02,10.91c-0.04,1.15,0.02,2.37,0.19,3.62 h-0.01c0.22,1.62-0.5,3.3-1.98,4.21c-3,1.84-5.21,3.87-6.76,5.98c-1.88,2.56-2.74,5.25-2.77,7.84c-0.03,2.63,0.78,5.25,2.23,7.6 c1.23,1.99,2.91,3.81,4.96,5.33c1.54,1.06,2.26,3.04,1.63,4.89c-0.81,2.4-0.99,4.73-0.68,6.9c0.44,3.12,1.89,5.97,3.87,8.26 c1.99,2.3,4.51,4.02,7.09,4.9C28.69,98.96,29.74,99.16,30.77,99.21L30.77,99.21L30.77,99.21z M31.71,41.1 c1.62-1.59,4.22-1.57,5.82,0.05c1.59,1.62,1.57,4.22-0.05,5.82c-3.53,3.48-5.37,7.96-5.57,12.54c-0.19,4.72,1.34,9.58,4.56,13.57 c1.43,1.77,1.14,4.36-0.63,5.79c-1.77,1.43-4.36,1.14-5.79-0.63c-4.51-5.59-6.65-12.39-6.38-19.06 C23.96,52.56,26.62,46.1,31.71,41.1L31.71,41.1L31.71,41.1z"/></svg>';
    // label may be plain text ("⌖ CHROME") or [iconSvg, text]; the icon takes the button's
    // current colour, so it recolors with .primary the same way the text label does
    function subTab(key, label) {
      var kids = Array.isArray(label) ? [el("span", { html: label[0] }), document.createTextNode(" " + label[1])] : [document.createTextNode(label)];
      return el("button.btn.sm" + (_sub === key ? ".primary" : ""), { dataset: { invSub: key }, onclick: function () { _sub = key; EN.app.render(); } }, kids);
    }
    var hasChrome = ownsChrome(ch), hasRide = ownsRide(ch);
    if ((_sub === "chrome" && !hasChrome) || (_sub === "garage" && !hasRide)) _sub = "stash";
    blocks.push(el("div.row.between.wrap.inv-bar", { style: { gap: "10px", marginBottom: "12px", alignItems: "center",
        position: "sticky", top: "var(--sticky-top)", zIndex: 60,
        padding: "10px clamp(14px,3vw,40px)",
        marginLeft: "calc(-1 * clamp(14px,3vw,40px))",
        marginRight: "calc(-1 * clamp(14px,3vw,40px))",
        background: "var(--bg1)",
        backdropFilter: "blur(6px)",
        borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)" } }, [
      /* Gear (the page once called Stash, renamed 20 Nov 2026), Bills, Chrome, Workbench, Garage, Gray Market (18 Nov 2026, the author's call). Bills is a page of its own beside the
         Stash (it was a button by the wallets); Chrome is there for whoever owns cyberware and the Garage for whoever owns a vehicle. */
      // .inv-subs: '98 hides this row (its Stash draws worksheet tabs, its #GRID browser has bookmarks; js/w98_web.js)
      el("div.row.wrap.inv-subs", { style: { gap: "6px" } }, [
        subTab("stash", [(EN.icons && EN.icons.archive) || "", "GEAR"]),   // the page of what you own: Gear, under the archive box
        (function () {
          // something overdue says so on the button, in the danger colour, from any page
          var due = billsOverdue(ch), b = subTab("bills", [ICON_BILLS, due ? "⚠ BILLS" : "BILLS"]);
          b.title = "Bills: lifestyle, safehouse, leases, Hypercare, licences and debts" + (due ? ". Something is overdue." : "");
          if (due && _sub !== "bills") { b.style.color = "var(--danger)"; b.style.borderColor = "var(--danger)"; }
          return b; })(),
        hasChrome ? subTab("chrome", [ICON_CHROME, "CHROME"]) : null,
        subTab("workbench", [ICON_WORKBENCH_TAB, "WORKBENCH"]),
        hasRide ? subTab("garage", [ICON_GARAGE, "GARAGE"]) : null,
        subTab("market", [ICON_MARKET, "GRAY MARKET"])
      ]),
      // wallets on top, the panels they open beneath, so the bar stays compact
      el("div", { style: { display: "flex", flexDirection: "column", gap: "5px", alignItems: "flex-end" } }, [
        el("div.row.wrap", { style: { gap: "8px", alignItems: "center", justifyContent: "flex-end" } }, [
          walletPop("glimmer", "var(--gold)",
            "Glimmer, issued by the Monetary Interchange Network Treasury (#MINT). What ordinary life costs. Tap to credit or debit.",
            fmtG(ch.glimmer || 0)),
          // Nexus wallet: the high-scrutiny currency (lease buyouts, brokered commissions)
          walletPop("nexus", "var(--flow)",
            "Nexus tokens, the high-scrutiny currency. Brokered commissions, lease buyouts, favors with a paper trail. Tap to credit or debit.",
            fmtNx(ch.nexus || 0))
        ])
      ])
    ]));

    var body = _sub === "market" ? marketView(ch) : _sub === "chrome" ? chromeView(ch) : _sub === "workbench" ? workbenchView(ch)
      : _sub === "garage" ? garageView(ch) : _sub === "bills" ? [billsPanel(ch)] : stashView(ch);
    // One wrapper around the sub-view so a skin can frame it (theme.css draws the '98
    // browser window off .inv-sub and reads the address line off data-sub). Nothing
    // else keys on the wrapper; the sub-views' own blocks are untouched inside it.
    blocks.push(el("div.inv-sub", { dataset: { sub: _sub === "market" ? "market/" + _mode : _sub } }, body));
    mount.appendChild(el("div", null, blocks));
  }

  // leaseTick: mutator for store.update, marks one day on every active lease
  // (called by the Freelancer tab's Long Rest); returns names that came due
  // openBench: land on one Workbench sub-tab from another view (the Freelancer
  // tab's damaged-plating readout sends the player to the Impact Table)
  function openBench(key) {
    if (key === "garage" || key === "chop") {   // the Garage is a sub-tab of its own now; its Chop Shop is a page of it (19 Nov 2026)
      _sub = "garage";
      if (EN.garage && EN.garage.setPage) EN.garage.setPage(key === "chop" ? "chop" : "vehicle");
      return;
    }
    _sub = "workbench";
    if (BENCHES.some(function (b) { return b.key === key; })) _bench = key;
  }
  // openBills: land on the Stash tab's Bills (a Social contact card sends a debt here)
  function openBills() { _sub = "bills"; }
  /* Land on the Stash with one category already expanded. The device cards send you here to
     equip a deck or a Rig, and every stash category is collapsed by default, so without the
     expand the card tells you to go press a button and then drops you three clicks away from
     it. Named by category string because that is the key _stashOpen already uses. */
  function openStash(category) {
    _sub = "stash";
    if (category) _stashOpen[category] = true;
  }
  /* ONE CATALOG. These four sources were visible only from in here, so the engine's
     loadCatalogItem answered null for all 105 of them and isStackableItem then answered
     "pooled" off its unknown-item fallback, while this module resolved the same names and
     answered "per-instance". Registering the same normalized objects both halves already
     agree on ends that split at the source rather than papering over it downstream.
     The engine caches what it is handed, and these builders are pure over static data. */
  if (EN.engine && EN.engine.registerCatalogSource) {
    [partItems, armorModItems, vehicleItems, vehicleModItems].forEach(function (fn) {
      EN.engine.registerCatalogSource(fn);
    });
  }

  // the author's locker, for the Stash rail tab (20 Nov 2026, the author's call: the tab is the Stash, its first page is Gear).
  // js/app.js reads it as EN.inventoryView.icons.stash, so it lives out here rather than inside render.
  var ICON_STASH = '<svg viewBox="0 0 117.2 122.88" fill="currentColor" aria-hidden="true"><path d="M13.6,0h94.33c2.54,0,4.86,1.04,6.54,2.72l0.01,0.01c1.68,1.68,2.72,4,2.72,6.54v95.79c0,2.54-1.04,4.86-2.72,6.54 l-0.01,0.01c-1.68,1.68-4,2.72-6.54,2.72h-9.01l-3.72,8.54H84.78l-3.9-8.54H43.16l-3.72,8.54H29.02l-3.9-8.54H13.6 c-2.54,0-4.86-1.04-6.54-2.72l-0.01-0.01c-1.68-1.68-2.72-4-2.72-6.54v-8.35H2.3c-1.26,0-2.3-1.03-2.3-2.3V64.93 c0-1.26,1.03-2.3,2.3-2.3h2.03V49.32H2.3c-1.26,0-2.3-1.03-2.3-2.3V17.53c0-1.26,1.03-2.3,2.3-2.3h2.03V9.27 c0-2.54,1.04-4.86,2.72-6.54l0.01-0.01C8.74,1.04,11.06,0,13.6,0L13.6,0z M50.71,35.13c0.6,1.05,0.24,2.39-0.81,2.99 c-1.05,0.6-2.39,0.24-2.99-0.81l-2.87-4.97c-1.6,1.08-3.08,2.31-4.44,3.67c-1.36,1.36-2.59,2.84-3.67,4.44l4.98,2.88 c1.05,0.61,1.41,1.95,0.8,3s-1.95,1.41-3,0.8l-4.98-2.87c-1.64,3.39-2.68,7.12-2.96,11.07h5.74c1.21,0,2.2,0.99,2.2,2.2 c0,1.21-0.99,2.2-2.2,2.2h-5.74c0.28,3.95,1.32,7.69,2.96,11.07l4.98-2.88c1.05-0.6,2.39-0.24,2.99,0.81 c0.6,1.05,0.24,2.39-0.81,2.99l-4.97,2.87c1.08,1.6,2.31,3.08,3.67,4.44c1.36,1.36,2.84,2.59,4.44,3.67l2.88-4.98 c0.61-1.05,1.95-1.41,3-0.8c1.05,0.61,1.41,1.95,0.8,3l-2.87,4.98c3.39,1.64,7.12,2.68,11.07,2.96V82.1c0-1.21,0.99-2.2,2.2-2.2 c1.21,0,2.2,0.99,2.2,2.2v5.74c3.95-0.28,7.69-1.32,11.07-2.96L71.5,79.9c-0.6-1.05-0.24-2.39,0.81-2.99 c1.05-0.6,2.39-0.24,2.99,0.81l2.87,4.97c1.6-1.08,3.08-2.31,4.44-3.67c1.36-1.36,2.59-2.85,3.67-4.44l-4.97-2.87 c-1.05-0.6-1.41-1.94-0.81-2.99c0.6-1.05,1.94-1.41,2.99-0.81l4.98,2.88c1.65-3.39,2.68-7.13,2.96-11.07H85.7 c-1.21,0-2.2-0.99-2.2-2.2c0-1.21,0.99-2.2,2.2-2.2h5.74c-0.28-3.95-1.32-7.69-2.96-11.07l-4.98,2.88 c-1.05,0.6-2.39,0.24-2.99-0.81c-0.6-1.05-0.24-2.39,0.81-2.99l4.97-2.87c-1.08-1.6-2.31-3.08-3.67-4.44 c-1.36-1.36-2.85-2.59-4.44-3.67l-2.87,4.97c-0.6,1.05-1.94,1.41-2.99,0.81c-1.05-0.6-1.41-1.94-0.81-2.99l2.88-4.98 c-3.39-1.65-7.13-2.68-11.07-2.96v5.74c0,1.21-0.99,2.2-2.2,2.2c-1.21,0-2.2-0.99-2.2-2.2v-5.74c-3.95,0.28-7.69,1.32-11.07,2.96 L50.71,35.13L50.71,35.13z M8.72,62.63h2.21c1.26,0,2.3,1.03,2.3,2.3v29.49c0,1.26-1.03,2.3-2.3,2.3H8.72v8.35 c0,1.34,0.55,2.56,1.42,3.44l0.01,0.01c0.88,0.88,2.1,1.42,3.44,1.42h94.33c1.34,0,2.56-0.55,3.44-1.42l0.01-0.01 c0.88-0.88,1.42-2.1,1.42-3.44V9.27c0-1.34-0.55-2.56-1.42-3.44l-0.01-0.01c-0.88-0.88-2.1-1.42-3.44-1.42H13.6 c-1.34,0-2.56,0.55-3.44,1.42l-0.01,0.01c-0.88,0.88-1.42,2.1-1.42,3.44v5.96h2.21c1.26,0,2.3,1.03,2.3,2.3v29.49 c0,1.26-1.03,2.3-2.3,2.3H8.72V62.63L8.72,62.63z M61.11,38.52c5.24,0,9.99,2.13,13.43,5.56s5.56,8.18,5.56,13.43 c0,5.24-2.13,9.99-5.56,13.43c-3.44,3.44-8.18,5.56-13.43,5.56c-5.24,0-9.99-2.13-13.43-5.56c-3.44-3.44-5.56-8.18-5.56-13.43 c0-5.24,2.13-9.99,5.56-13.43C51.11,40.65,55.86,38.52,61.11,38.52L61.11,38.52z M61.11,22.7c9.61,0,18.32,3.9,24.62,10.2 c6.3,6.3,10.2,15,10.2,24.62s-3.9,18.32-10.2,24.62c-6.3,6.3-15,10.2-24.62,10.2c-9.61,0-18.32-3.9-24.62-10.2 c-6.3-6.3-10.2-15-10.2-24.62c0-9.61,3.9-18.32,10.2-24.62C42.79,26.6,51.49,22.7,61.11,22.7L61.11,22.7z"/></svg>';
  /* WHICH PAGE THIS TAB IS ON, for '98 (js/w98_web.js, 22 Nov 2026, the author's call): there Bills and the storefronts are sites in
     the #GRID browser and the rest are worksheets of the Stash, so the desktop has to read and set the page and the storefront.
     setPage only takes a page this sheet has (Chrome and the Garage come and go) and a storefront that is open to it. */
  function page() { return { sub: _sub, front: _mode }; }
  function setPage(sub, front) {
    var ch = store.active();
    if (sub === "chrome" && !(ch && ownsChrome(ch))) sub = "stash";
    if (sub === "garage" && !(ch && ownsRide(ch))) sub = "stash";
    if (["stash", "bills", "chrome", "workbench", "garage", "market"].indexOf(sub) !== -1) _sub = sub;
    if (front && storefronts().some(function (s) { return s.key === front; })) _mode = front;
  }
  // the Stash's own pages, in the order its row shows them (Bills and the Gray Market are left to the caller)
  function sheets(ch) {
    ch = ch || store.active();
    return [{ key: "stash", label: "Gear" }, ch && ownsChrome(ch) ? { key: "chrome", label: "Chrome" } : null,
      { key: "workbench", label: "Workbench" }, ch && ownsRide(ch) ? { key: "garage", label: "Garage" } : null].filter(Boolean);
  }
  function fronts() { return storefronts().map(function (s) { return { key: s.key, name: s.name, desc: s.desc }; }); }
  function billsDue(ch) { ch = ch || store.active(); try { return !!(ch && billsOverdue(ch)); } catch (e) { return false; } }
  /* The Bills page's figures in one read, for a second face of that page ('98's Burn Rate, js/w98_sites.js). Nothing new
     is reckoned: the same household week, leases, Hypercare, papers and debts billsPanel draws. `weekly` is what burns
     every week, Lifestyle and Safehouse (with its upgrades' upkeep) and every lease. */
  function billsSummary(ch) {
    ch = ch || store.active();
    if (!ch) return null;
    var hh = ch.household || {}, w = householdWeekly(ch), leases = activeLeases(ch), hc = hypercareOf(ch), next = [];
    var leaseWeek = 0;
    leases.forEach(function (e) {
      var it = findItem(e.name), amt = upkeepOf(it, e) || 0;
      leaseWeek += amt;
      next.push({ name: e.name, due: e.leaseDue ? "Due now" : "Due in " + leaseDaysOf(e) + "d", late: !!e.leaseDue, amount: fmtG(amt), days: e.leaseDue ? 0 : leaseDaysOf(e) });
    });
    if (w.total) next.push({ name: "Lifestyle and Safehouse", due: hh.due ? "Due now" : "Due in " + (hh.days || 7) + "d", late: !!hh.due, amount: fmtG(w.total), days: hh.due ? 0 : (hh.days || 7) });
    if (hc) next.push({ name: "Hypercare: " + hc.tier, due: hh.hypercareDue ? "Due now" : "Due in " + (hh.hypercareDays || 30) + "d", late: !!hh.hypercareDue,
      amount: (hc.currency === "nexus" ? fmtNx(hc.cost) : fmtG(hc.cost)) + openMark(hc), days: hh.hypercareDue ? 0 : (hh.hypercareDays || 30) });
    next.sort(function (a, b) { return a.days - b.days; });
    var papers = (hh.licenses || []).length, debts = (ch.debts || []).length;
    return {
      glimmer: ch.glimmer || 0, nexus: ch.nexus || 0, weekly: w.total + leaseWeek, next: next,
      cards: [
        { title: "Lifestyle and Safehouse", text: w.total ? fmtG(w.total) + " / week" : "Nothing owed" },
        { title: "Leases", text: leases.length ? leases.length + (leases.length === 1 ? " lease, " : " leases, ") + fmtG(leaseWeek) + " / week" : "No active leases" },
        { title: "Hypercare", text: hc ? hc.tier + ", " + (hc.currency === "nexus" ? fmtNx(hc.cost) : fmtG(hc.cost)) + openMark(hc) + " / month" : "No plan" },
        { title: "Licences and Papers", text: papers ? papers + (papers === 1 ? " held" : " held") : "None held" },
        { title: "Debts", text: debts ? debts + (debts === 1 ? " debt" : " debts") : "No debts" },
        { title: "Glimmer and Nexus", text: fmtG(ch.glimmer || 0) + " and " + fmtNx(ch.nexus || 0) }
      ]
    };
  }

  return { render: render, icons: { stash: ICON_STASH }, leaseTick: leaseTick,
           page: page, setPage: setPage, sheets: sheets, fronts: fronts, billsDue: billsDue, householdTick: householdTick, hypercareTick: hypercareTick,
           billsSummary: billsSummary, registerReceipt: registerReceipt, cardHooks: CARD_HOOKS,
           wallet: { apply: walletApply, adjust: walletAdjust, kind: ledgerKind, when: ledgerWhen },
           openBench: openBench, openStash: openStash, openBills: openBills, closePops: closePops,
           pickUpDropped: pickUpDropped, installFromStash: installFromStash, cyberAnatomyPlan: cyberAnatomyPlan, sell: sell,
           // #POST packages: Take it (js/face.js) and the Admin's Attach items search (js/gm_campaign.js)
           takePackage: takePackage, sendable: sendable,
           /* THE RULES SIDE OF THIS TAB, for a second set of screens (#GRIDeck P0, 14 Nov 2026): the functions this
              file already had, by name, and no copies. They write the active record through store.update. `buy`
              and `sell` still read this tab's storefront (_mode) until Gear passes one in. */
           core: {
             // the HUD's Loadout: which pieces are spent by using them, and the one writer that spends one
             isExpendable: isExpendable, useOne: useOne, clearSpent: clearSpent, openMarketOn: openMarketOn,
             // the Garage's pieces, for the vehicle sheet (js/garage.js, 19 Nov 2026)
             garage: { owned: ownedVehicles, profileOf: vehicleProfileOf, loadout: vehicleLoadout, legality: aggregateVehicleLegality, ops: garageOps, mods: garageMods,
                       pilot: garagePilot, pickChassis: garagePickChassis, state: _garage, mapSpeed: garageMapSpeed, fmtG: fmtG },
             isWeapon: isWeapon,   // P3: the Sheet's slot strip lists the weapons a Freelancer owns
             /* P4, #GRIDeck's Gear: the shelves and what a storefront asks, the piece an entry is and where it sorts, the
                carry and lease controls' own writers, and a way to open this tab on one of its pages or benches. */
             storefronts: storefronts, streetPrice: streetPrice, fencePrice: fencePrice, marketCats: marketCatsFor, fmtG: fmtG, fmtNx: fmtNx,
             findItem: findItem, entryKey: entryKey, isStackable: isStackable, stashCategory: stashCategory, stashCats: STASH_CATS, notCarried: notCarried,
             isDefensive: isDefensive, sell: sell, drop: drop, donate: donate, toggleConceal: invToggleConceal,
             pickUpDropped: pickUpDropped, droppedRowPickable: droppedRowPickable,
             upkeepOf: upkeepOf, leaseDaysOf: leaseDaysOf, buyoutCost: buyoutCost, fmtBuyout: fmtBuyout, setPremium: setPremium,
             openSub: function (k) { if (["stash", "bills", "chrome", "market", "workbench", "garage"].indexOf(k) !== -1) _sub = k; },
             openBenchOn: function (bench, key) { openBench(bench); if (bench === "ballistics" && key) _benchWeapon = key; if (bench === "armor" && key) _benchArmor = key; },
             toggleEquip: toggleEquip, toggleSlotEquip: toggleSlotEquip, setCarry: invSetCarry,
             buy: buy, buyCyber: buyCyber, uninstallToStash: uninstallToStash,
             tryInstall: tryInstall, removePart: removePart, tryInstallArmorMod: tryInstallArmorMod, removeArmorMod: removeArmorMod,
             armorShopRepair: armorShopRepair,
             payLease: payLease, buyoutLease: buyoutLease, payHousehold: payHousehold, payHypercare: payHypercare
           } };
})();
