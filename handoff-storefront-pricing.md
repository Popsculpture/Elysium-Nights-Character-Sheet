# Handoff: how the storefronts price gear

**Date:** 23 Nov 2026
**State:** describes the app as it stands on `main`, with the two fixes in "Things I noticed" below.
**Covers:** The Undercut, The Register and Guild Surplus. Five-Finger Supply is left out on purpose.

## The short version

All three storefronts sell the **same stock**. Only the price changes. Every price starts from the item's **list price** in the gear catalog (`price`, in Glimmer, per unit).

| Storefront | What you pay | Rounding |
|---|---|---|
| **The Undercut** | list price | none |
| **The Register** | list × compliance surcharge (by Legality) × scarcity index (by Availability) | up to the next whole Glimmer |
| **Guild Surplus** | list × 0.35 | down to a whole Glimmer, never under 𝒢1 |

Selling is the same everywhere: the fence pays list × 0.35, rounded down, never under 𝒢1. It does not matter which storefront is open or where the piece was bought.

All of this is one function, `streetPrice(it, front)` in [app/js/inventory.js:126](app/js/inventory.js:126).

## The Undercut

- Price: the list price, exactly.
- It is the default storefront. The tab opens on it every time the app loads.
- Tooltip on a price: "List price 𝒢X. The Undercut skips the corporate fees."

## The Register

Price = list × compliance surcharge × scarcity index, rounded **up**.

**Compliance surcharge, by Legality**

| Legality | Multiplier |
|---|---|
| Legal | ×1 |
| Licensed | ×1.15 |
| Restricted | ×1.4 |
| Contraband | ×1.75 |
| As weapon (standard ammo) | ×1 |

**Scarcity index, by Availability**

| Availability | Multiplier |
|---|---|
| Common | ×1 |
| Uncommon | ×1.2 |
| Rare | ×1.5 |
| Iconic (Mystech) | ×1.5 |
| Legendary (Mystech) | ×1.8 |
| Mythical (Mystech) | ×2.2 |
| Artifact (Mystech) | ×3 |

- On the standard scale the two together run from ×1 (Legal, Common) to ×2.625 (Contraband, Rare).
- A word the tables do not list counts as ×1. That is why ammo marked "As weapon" pays no surcharge.
- Chrome takes its scarcity from its tier: Streetware is Common, Brandware is Uncommon, Blackware and Prototype are Rare.
- **Availability is held for launch, but the markup is not.** While the hold is on, no card shows the Availability word, yet The Register still charges the scarcity index. Its tooltip shows the number without the word, for example "scarcity index ×1.5".
- Tooltip when there is a markup: "List 𝒢X · compliance surcharge ×A (Legality) · scarcity index ×B = 𝒢Y. Fees are non-negotiable. All sales final."
- Tooltip when there is none (Legal and Common): "List price 𝒢X. Standard compliance handling included. All sales final."

## Guild Surplus

- Price = list × 0.35, rounded **down**, with a floor of 𝒢1.
- The 0.35 is the same constant the fence uses (`FENCE_RATE`).
- Legality and Availability do not matter here.
- Tooltip: "List 𝒢X, Guild members' rate 𝒢Y. Overstock, salvage, serial numbers conveniently worn off."

## Worked examples (list price 𝒢100)

| Item | The Undercut | The Register | Guild Surplus |
|---|---|---|---|
| Legal, Common | 𝒢100 | 𝒢100 | 𝒢35 |
| Licensed, Uncommon | 𝒢100 | 𝒢138 | 𝒢35 |
| Restricted, Rare | 𝒢100 | 𝒢210 | 𝒢35 |
| Contraband, Rare | 𝒢100 | 𝒢263 | 𝒢35 |

The fence pays 𝒢35 for any of them.

## What the storefront does not change

- **The stock.** Same shelves, same filters, same search at all three.
- **Found, not sold.** A piece marked as not vendor stock (for example a Mystech relic priced in Nexus) shows its Nexus tag in place of a price and a disabled "FOUND, NOT SOLD" button at all three.
- **The fence.** Always list × 0.35.
- **Lease running costs.** Weekly Upkeep, the Premium plan's rate and the Buyout are the printed figures at every storefront. Only the buy-in moves (see below).
- **Everything else that costs Glimmer in the Stash.** Workbench materials, armor repair, weekly bills, Hypercare, licences and installs never read the storefront. `streetPrice` is called from three places only: `buy`, `buyCyber` and the market card.

## Leases

A leased piece (for example SkinPlan Daywear, Sentinel Issue, Bailiff Rig or Sentinel Barrier) has a buy-in (`price`), a weekly Upkeep, and usually a Buyout.

- The **buy-in** goes through the storefront like any price. Sentinel Issue lists a 𝒢150 buy-in, so Guild Surplus charges 𝒢52 and The Register charges 𝒢150 times its two multipliers.
- The card shows the Upkeep per week as the price, and the button reads "LEASE · 𝒢X/wk", at every storefront. The tooltips quote the buy-in the open storefront takes.
- A vehicle lease has no buy-in at any storefront. Its list price is its Buyout.
- Signing straight onto a Premium plan charges the storefront's buy-in plus the first Premium installment at its printed rate.

## Chrome

Chrome is priced per tier, with a Legality per tier, and goes through the same function. It lands in the Chrome Stash, not installed. The clinic install is a separate step and does not read the storefront.

## Buying and selling, step by step

**Buying** (`buy` at [app/js/inventory.js:633](app/js/inventory.js:633), `buyCyber` at [app/js/inventory.js:799](app/js/inventory.js:799))

1. Work out the storefront's price.
2. If the Freelancer has less Glimmer than that, the sale is refused with a line in that storefront's voice ("Account declined", "Payment not approved", "Dues not current").
3. Otherwise the Glimmer comes off, the piece goes to the Stash, and the ledger records "Bought (name)".

**On the card**

- The price is gold when it is affordable and red when it is not.
- The button reads "BUY · 𝒢X", or a disabled "CAN'T AFFORD".
- A listing the Freelancer cannot afford and does not own folds to one line until tapped.

**Selling** (`sell` at [app/js/inventory.js:936](app/js/inventory.js:936))

- Stash cards carry "FENCE · 𝒢X". One press sells one unit for list × 0.35, rounded down, never under 𝒢1.
- A piece the catalog does not know sells for 𝒢1.
- This is the only sale in the file. Chrome in the Chrome Stash can be dropped but not fenced.

## Who can use which storefront

- **Outside a campaign:** all three are open.
- **In a campaign:** the GM decides, from the campaign's house rules on the Admin desktop. The Undercut is open unless the GM closes it. The Register and Guild Surplus are closed until the GM opens them.
- A campaign that closes all three still gets The Undercut, so the market is never empty.
- If the open storefront gets closed, the tab moves to the first one that is still open.
- The storefront picked is not saved on the record or the device. It goes back to The Undercut when the app reloads.
- On #GRIDOS '98 the three are sites in the browser (`grid://undercut`, `grid://register`, `grid://surplus`). The prices are the same; only the frame differs.

The rules for this are `uplinkOpen` in [app/data/launch.js:179](app/data/launch.js:179) and the defaults in [app/js/campaigns.js:164](app/js/campaigns.js:164).

## Things I noticed while reading

The second and third were fixed; the other two were left as they are.

1. **Guild Surplus goods fence for what they cost.** Surplus charges list × 0.35 and the fence pays list × 0.35, so a Surplus buy can be sold back for the same Glimmer. At The Undercut the same round trip loses 65%. At The Register it loses 65% or more, depending on the markup.
2. **Lease buy-ins were quoted at list everywhere. Fixed 23 Nov 2026.** The "LEASED" chip, the price tooltip, the lease button and the Premium button all showed the catalog buy-in, even at The Register and Guild Surplus, where the charge is different. Each now quotes what the open storefront takes, with the list figure beside it where the two differ, for example "𝒢52 buy-in (list 𝒢150)". The line after a lease is signed now names the buy-in taken and the Premium installment at every storefront. Found on the way: a vehicle lease has no buy-in, and Guild Surplus was charging 𝒢1 for it; a list price of nothing now stays nothing. Test: `lease_quote_1.js` in the suite.
3. **Some 35% figures came out 𝒢1 short. Fixed 23 Nov 2026.** The math is done in floating point, so at certain list prices list × 0.35 landed a hair under a whole number and rounded down one too far. Example: a Greatsword lists at 𝒢180, a true 35% is 𝒢63, and the app gave 𝒢62. It hit 25 of the 376 market listings, at Guild Surplus and at the fence, at list prices such as 180, 360, 680, 700 and 1,300. The product is now settled to the thousandth before it is rounded (`settled` and `fenceCut` in `app/js/inventory.js`). The Register goes through the same step; no listing's Register price changed. Test: `price_round_1.js` in the suite.
4. **Two comments in the file are out of date.** The header at [app/js/inventory.js:4](app/js/inventory.js:4) says The Undercut marks prices up for legality and scarcity; it sells at list, and the markups are The Register's. The note on `FENCE_RATE` at line 59 says contraband fences at 30 to 50% of market; the code uses a flat 35% for everything.

## Where it lives

| What | Where |
|---|---|
| Multiplier tables, `FENCE_RATE` | [app/js/inventory.js:57](app/js/inventory.js:57) |
| Storefront names and one-line descriptions | [app/js/inventory.js:92](app/js/inventory.js:92) |
| Which storefronts a sheet may use | [app/js/inventory.js:105](app/js/inventory.js:105), [app/data/launch.js:122](app/data/launch.js:122) |
| `streetPrice`, `fencePrice`, `priceTitle` (the tooltips) | [app/js/inventory.js:126](app/js/inventory.js:126) |
| `buy`, `buyCyber`, `sell` | lines 633, 799 and 936 of the same file |
| The market card (price, button, folding) | [app/js/inventory.js:1252](app/js/inventory.js:1252), [app/js/inventory.js:1326](app/js/inventory.js:1326) |
| The storefront banners and the uplink buttons | [app/js/inventory.js:2036](app/js/inventory.js:2036) |
| The '98 browser's storefront sites | [app/js/w98_web.js:34](app/js/w98_web.js:34) |
