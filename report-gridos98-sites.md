# #GRIDOS '98 sites: report back

**Date:** 23 Nov 2026
**From:** the #GRID app-builder session
**Answers:** the four "Report back" items in `gridos-98-sites-handoff.md`. Nothing is built yet.

The six icons in `brand-32.zip` are clean 32 x 32 pixel SVGs: no scripts and no embedded images. None looks wrong.

## 1. 16 px slots

There is no 16 px art for any site. Today these slots show the following:

| Slot | What shows there today | Sites affected |
|---|---|---|
| Browser tabs | A letter square per site (S, B, U, R, GS, C, 5); a small globe on the start page's tab | All seven, plus Five-Finger Supply |
| Links bar (bookmarks) | The same letter squares | NameDrop, Burn Rate, the three stores, Codex, plus Five-Finger |
| Browser title bar | The small globe, whichever site is showing | Magpie (see question A) |
| Taskbar button for the browser | The small globe | Magpie |
| Quick Launch | The small globe for the browser; the app's line-art book for the Codex | Magpie, Codex |
| Start > Programs | The small globe for the browser; the app's line-art icons for Socials and the Codex | Magpie, NameDrop, Codex |

Slots that are already 32 px, or a whole multiple of it:

- **Desktop icons (32 px):** Magpie and NameDrop can take their new art here.
- **Start page tiles:** these are drawn at 48 px today. They move to 64 px, as the handoff asks.

As the handoff asks, today's 16 px art stays in place until new 16 px art arrives.

**Question A.** The table in the handoff puts each site's icon on the title bar. In the app, the browser has one window, one title bar and one taskbar button, whichever site is showing.
- **Option 1:** the title bar and taskbar always show Magpie, the way a '98 browser showed its own icon. The site icons show only on the tabs.
- **Option 2:** they follow the site that is showing.

I recommend option 1.

## 2. Closed-store wording

The app has no closed-store page today. A closed store is simply not there:

- **Bookmark and tile:** both disappear from the browser.
- **Typing its address,** for example `grid://register`, opens an error dialog: "#GRID cannot find grid://register. The uplink may be closed, or the address is wrong. Check it and try again."
- **If the browser was already on that store** when the GM closed it, the page quietly switches to the first store that is still open.
- **The GM's control** (Campaign house rules) reads "Off: The Register is closed to this table." and "Off: Guild Surplus is closed to this table."
- **The Undercut** can never be fully closed for a player. If a GM closes all three stores, the app keeps The Undercut open so the market is never empty.

## 3. The Codex icon

The Programs set uses `app/img/programs-32/codex-32.svg`. The Codex tile on the canvas is that same file, pixel for pixel; I checked every color count. So the quick tile matches it.

## 4. What the app cannot do as drawn

**Storefronts (The Register, Guild Surplus, The Undercut)**

- **No item pictures.** Items have no photos, so every [PHOTO] box would stay empty. I'd drop them and keep the item cards.
- **No cart and no account.** Buying is one click per item. "Add to Cart" would be the app's own Buy button, and "Cart" and "Your Account" would be inert.
- **Categories.** The app's categories come from the gear catalog, not the canvas's seven (Weapons, Armor, Cyberware, Ammo, Tools, Kits, Consumables). I'd use the app's own categories and filters.
- **Guild Surplus aisles.** The aisles bar (Job lots, Recovered cargo, Overstock, Salvage) is not a set of categories. The handoff says all three stores share the same categories, so those would be inert labels.
- **Guild Surplus "Guild card" box and "Dig in" button.** Nothing checks membership. As drawn, the box takes typing and does nothing. I'd show it as a sign instead of a working form.
- **"Serial: worn off."** It is flavor on every Guild Surplus lot. That's fine as a fixed line.
- **The Undercut's wanted, services and gigs columns, "post to classifieds", and "([DISTRICT])".** No data exists for any of them. I'd keep "for sale" as the real item list and show the rest as inert classified headings, or drop them.
- **The Register's receipt.**
  - It can be built exactly from the real price: `streetPrice` in `inventory.js` is list x the Legality rate x the Availability rate, rounded up.
  - The handoff gives "list x (Availability rate - 1)" for the scarcity line but not its rounding. For lists that aren't round numbers, I'd round it down. The escrow line takes up the difference, so the total still matches.
  - The canvas lists the lines as Compliance, #PRINT, Escrow, Scarcity, Total. The handoff's table puts Scarcity second. I'd follow the canvas order.
  - A lease's buy-in is quoted at the store's price, so leases would get the same receipt.

**NameDrop**

- **Portrait.** The portrait box can show the character's badge photo (identity.portrait, a 4:5 picture) when one is set. Otherwise it shows the silhouette.
- **Contacts have no pictures.** Every [FACE] box would be a placeholder. I'd use the silhouette, or initials.
- **The Social page has more than the board draws.** The board shows a read-only profile. The app's Social page also edits profiles, standing and debts, and carries the social rules quick reference. All of that stays, laid out in NameDrop's two columns.
- **Header logo.** The canvas header draws the HELLO sticker as a vector SVG, while the package also has `namedrop-flat.png`. Which should the site header use? I'd use the canvas vector: it is sharper, and it matches the banner.

**Burn Rate**

- **The board fits the app's data.** The balance is Glimmer. "Burning 𝒢X a week" is Lifestyle plus Safehouse plus leases, worked out each week. "Bills next" lists what is due, and the six summary cards are the six sections. The working parts of the Bills page, such as paying, upgrades and the ledger, stay under the cards.
- **"Cancellations are handled in person."** It is a link on the canvas. I'd make it plain text, since nothing cancels online.

**Codex**

- The Article, Discussion and History tabs would be inert.
- "Main page" goes to the Codex index and "Random article" opens a random entry.
- The Codex keeps its own search and entries, inside the article layout.

**Magpie**

- **Tabs and bookmarks.** The tab strip and bookmarks bar on the board are the browser's own window controls in the app, so they come from there, not from the page.
- **Start tab label.** The canvas calls the start page's tab "Start". The app says "New Tab". I'd use "Start" unless you say otherwise.
- **Counters.** The three counters are made-up numbers today, the same as before, and they take the ruled labels.

**Across the sites**

- **Question B. Banners and link buttons.** The handoff says the four newer sites do not link to each other on the page, but NameDrop's row of six buttons and every banner are links on the canvas.
  - **Option 1:** they are pictures only.
  - **Option 2:** clicking one opens that site in Magpie.

  I recommend option 2. It's what a banner is for, and it changes no rule.
- **Question C. Five-Finger Supply.** It is a fourth storefront that appears only while the GM has it on. It has no icon, look, banner or tagline in the package. Until art exists, I'd keep its letter-square bookmark and give it The Undercut's plain look.
- **Question D. Gizmo's browser hint.** It reads "#GRID is your browser. Socials, Bills, the shops and the Codex are bookmarked on its start page." The handoff says Gizmo stays as he is, but also that "Socials" and "Bills" read NameDrop and Burn Rate everywhere a player sees them. I'd change only that one hint's text to the new names and leave his art and the tour alone.
- **Building on '98.** These are new page layouts, not color changes. The earlier plan was CSS over the pages that already work. As drawn, each site needs its own header, footer and layout around the app's real content. Every number, button and rule underneath stays the app's own.
