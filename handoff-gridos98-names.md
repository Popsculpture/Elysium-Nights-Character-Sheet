# Handoff: naming the #GRID browser, Socials and Bills (#GRIDOS '98 only)

**Date:** 22 Nov 2026
**State:** pushed to `main` (`66aaea9`, version stamp `20261122.3`)

## Scope: the '98 skin only

Everything below applies **only to the #GRIDOS '98 OS skin, on the Freelancer desktop**.

- Classic, #GRIDroid and every other skin are unchanged. On those, Social is still the "Social" tab, Bills is still a page inside the Stash, and there is no browser.
- The Admin (GM) desktop on '98 is unchanged too. It keeps its own "My Smartdeck" folder and has no browser.

Any new name is a '98 display name. It does not rename the tab, the rules, or anything on the other skins, unless the author decides otherwise.

## What changed on the '98 desktop (22 Nov 2026)

The desktop icons, in order:

1. **My Smartdeck**: the network tab that used to be the "#GRID" icon (the network, Smartdeck and B&E Buddy operations). It only shows for characters who run the network.
2. **My Documents**: renamed from "My Freelancers". Character select and creation work as before.
3. **HUD**: unchanged.
4. **#POST**: unchanged (only shown while in a campaign).
5. **Socials**: the Social tab (the icon used to read "Social"). It now opens inside the browser.
6. **#GRID**: now a **web browser**, the new piece described below.
7. **Flow**: unchanged (only shown for shapers).
8. **Stash**: opens on Gear and looks like a typed spreadsheet. Chrome, Workbench and Garage are worksheet tabs along the bottom. Bills and the Gray Market are no longer in the Stash on '98; they are sites in the browser.
9. **Codex**: opens inside the browser.
10. **#PRINT**: unchanged.

## The three things to name

### 1. The browser (currently "#GRID")

- **What it is:** a late-90s web browser window with a modern start page. It has tabs, Back and Forward, Refresh, Home, an address bar, a Links bar, and a start page modeled on Brave's new-tab page. The start page shows a clock, three playful counters, a search box (the same search as Find) and a tile per bookmarked site, over a night skyline.
- **Bookmarks:** Socials, Bills, The Undercut, The Register, Guild Surplus and Codex. Five-Finger Supply also appears, but only while the GM has it open.
- **Addresses:** in-world, for example `grid://home`, `grid://bills`, `grid://undercut`. Typing an address in the address bar or in Run goes there, and an unknown address shows a "cannot find" error.
- **Where the name shows:**
  - the desktop icon label
  - every window title ("Bills - #GRID", "New Tab - #GRID")
  - the taskbar button and the Start menu's Programs list
  - the start page's big wordmark (currently "#GRID", with the tagline "a browser for the rest of us")
  - Gizmo's first-open hint, in the Run box, and in the "cannot find" error ("#GRID cannot find ...")
- **Icon:** it keeps the author's existing 32 px #GRID globe. The small 16 px globe in the title bar is a stand-in drawn in code.
- **Naming note:** "#GRID" is also the in-world name of the network itself (#GRID Weaver, #GRID tab on other skins, the `grid://` scheme). The browser may want a name of its own that sits on top of the #GRID, the way a browser sits on the web.

### 2. Socials (currently "Socials")

- **What it is:** the app's Social tab, unchanged in function. It holds two pages:
  - the **Ledger**: Profiles others hold of you, Faction Standing, Cred, Heat and Debts, plus a quick reference to the social rules
  - **Contacts**: the people the Freelancer can reach
- **Where it lives on '98:** a site in the browser (`grid://socials`), plus a desktop icon that opens the same page in the browser.
- **Planned look (next pass, not built):** reminiscent of MySpace and early Facebook (profile boxes, a blue header, a friends grid).
- **Name is needed for:** the desktop icon, the bookmark and tile, the tab title and window title ("____ - [browser]"), the address (`grid://____`) and the site's own header once the look is built.

### 3. Bills (currently "Bills")

- **What it is:** the Stash's Bills page, unchanged in function. It covers:
  - Lifestyle and Safehouse (weekly, with upgrades)
  - Leases (with installment clocks)
  - Hypercare (monthly emergency medical plans)
  - Licences and Papers
  - Debts (principal, holder, clock)
  - a Ledger of Glimmer and Nexus
- **Where it lives on '98:** a site in the browser (`grid://bills`). The bookmark turns red with "(!)" when something is overdue.
- **Planned look (next pass, not built):** reminiscent of Rocket Money (a clean personal-finance dashboard).
- **Name is needed for:** the bookmark and tile, the tab and window title, the address (`grid://____`) and the site's header.
- **World terms it could lean on:** Glimmer (issued by the Monetary Interchange Network Treasury, #MINT), Nexus tokens, Hypercare, #PRINT.

## Naming patterns already in the world

- **Storefronts:** The Undercut (gray market, list price), The Register (corporate retail, markups), Guild Surplus (Freelancers Guild overstock), Five-Finger Supply (looted, free). These are short, in-world names with a wink at the real site they echo.
- **Hashtag system names:** #GRID, #POST, #PRINT, #MINT, #GRIDOS.
- **'98 house rules:** original art and names only. The look may be a "closer homage" (colors, layout, typography feel), but there are no real logos, brand names or font files. Every address uses the in-world `grid://` scheme.
- **House style:** no em or en dashes in any app text.

## What follows naming

1. Rename the three on '98. The names live in `app/js/w98_web.js`:
   - the `SITES` table (titles and tile letters)
   - `X.relabel.face`
   - the `web` tab's label in `app/js/app.js`
   - the start page's wordmark
   - Gizmo's hint in `app/js/w98_gizmo.js`

   Keep `grid://` addresses sensible, and keep an old address working as an alias if one changes.
2. The six site looks (Socials, Bills, The Undercut, The Register, Guild Surplus, Codex). Agreed plan: on Sonnet at medium effort, CSS over pages that already work, '98 only.
3. Tests: `w98_web_1` in the Elysium Nights Test Suite checks the labels and addresses, so it needs updating with any rename.
