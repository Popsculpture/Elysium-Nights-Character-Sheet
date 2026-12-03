/* ===========================================================================
   ELYSIUM NIGHTS · #GRID Smartdeck OS bootstrap
   Boot sequence, tab routing, OS chrome, autosave indicator.

   TWO DESKTOPS SHARE THIS OS AND NOTHING ELSE. The Freelancer portal is the
   seven player tabs; the Admin portal is the GM toolkit on its own rail. A
   tab's `portal` field says which one it belongs to and is never inferred,
   because which desktop a tab lands on is exactly what a silent default gets
   wrong. Tab KEYS MUST STAY UNIQUE ACROSS BOTH RAILS: gotoTab's portal
   resolution and _lastTab's scroll restore both depend on that silently.
   =========================================================================== */
window.EN = window.EN || {};

EN.app = (function () {
  var el = EN.ui.el, store = EN.store;

  // The Admin desktop is drawn entirely by the GM modules. If they are deleted
  // the desktop does not exist, the splash offers one card, and the app is
  // exactly the player-only app it was before the toolkit landed.
  function adminReady() { return !!(EN.gmView && EN.gmStore && EN.gmEngine); }

  /* The Freelancer rail is for REGISTERED Freelancers. Until the active record
     has been through #PRINT's Submit & File (which stamps meta.filedAt), the
     rail hides everything but the gear: an unfiled draft gets the wizard and
     nothing else. #PRINT itself is never gated on this, or a draft could never
     reach the step that files it. An example counts as registered: it is a
     finished demo record that cannot be stored, and the tabs are what it is
     for. Records from before the gate shipped are grandfathered in store.js.
     The first `gated` that reads character state rather than module presence;
     it is re-evaluated on every render, which is every store change, so the
     rail appears the moment a record is filed with no further plumbing. */
  function registered() {
    var ch = EN.store.active();
    if (!ch) return false;
    if (EN.store.activeIsExample && EN.store.activeIsExample()) return true;
    if (EN.store.activeIsViewing && EN.store.activeIsViewing()) return true;   // another player's sheet, whatever state it is in
    return !!(ch.meta && ch.meta.filedAt);
  }
  /* WHICH TABS A FILED RECORD HAS (18 Nov 2026, the author's call). #POST is the campaign's mail, so it is there while the
     player is jacked in and this record is in a campaign; another player's sheet, looked at, keeps its own, read-only. Flow is for whoever
     can shape (a Reservoir of Flow Points), #GRID for whoever runs the network: a Codebreaker, a Sourcerer, anyone jacked in
     to a Smartdeck or B&E Buddy, or carrying a Burner Relay. The engine answers both from the record (engine.isAttuned,
     engine.onGrid), so a tab comes and goes with the record, on the next render. A tab that goes while it is open falls
     back to the first one (render). */
  function inCampaign() {
    var ch = EN.store.active(), cl = EN.cloud, C = EN.campaigns;
    if (!ch || !registered() || !(cl && cl.signedIn && cl.signedIn())) return false;
    // a sheet looked at (View sheet) is one in the viewer's campaign: its #POST reads as it always did, read-only
    if (EN.store.activeIsViewing && EN.store.activeIsViewing()) return true;
    return !!(C && C.campaignOf && C.campaignOf(ch));
  }
  function is98() { return document.documentElement.classList.contains("skin-98"); }
  function canShape() { var ch = EN.store.active(); return registered() && !!(ch && EN.engine.isAttuned && EN.engine.isAttuned(ch)); }
  function runsGrid() { var ch = EN.store.active(); return registered() && !!(ch && EN.engine.onGrid && EN.engine.onGrid(ch)); }

  // Tabs. Only "#PRINT" is built today on the Freelancer side; the rest read
  // the same character record once they're implemented (the foundation is
  // shared). #PRINT lives last: you create + file a record there, then it
  // becomes the place to level up. Tapping it lands on the Advance step
  // (onSelect), since advancing is the usual reason to return.
  /* A tab may carry an SVG icon instead of a text glyph. Every one is the author's own art with
     its path copied unchanged; they are inline rather than <img> so each takes the tab's current
     colour on every skin, and `glyph` stays beside them for the stub page and anything else that
     wants a character. */
  // the author's anonymous figure (a fedora and a masked face), for #GRID; the author reviewed
  // two candidates for this tab and picked this one for holding up at the rail's actual size,
  // where the first (a hooded figure at a terminal) had lost its detail to a blur
  var ICON_GRID = '<svg viewBox="0 0 495 511.962" fill="currentColor" aria-hidden="true"><path d="M62.686 511.962h372.371l-36.089-62.816L495 366.77c-28.169-39.57-62.177-73.186-83.426-82.313 4.492-11.642 5.27-13.683 1.515-20.139 39.914-11.352 66.091-27.943 66.035-49.863-.059-23.9-34.387-46.861-85.543-54.849-12.249-51.822-24.432-92.624-39.938-119.402-2.82-4.867-5.749-9.275-8.811-13.195-46.162-59.204-62.34-2.606-95.067-2.672-37.938-.077-42.766-52.014-92.236-3.124-5.32 5.258-10.296 11.648-14.938 19.092-16.825 26.955-29.385 67.801-38.669 119.301-54.538 10.31-88.209 33.076-87.091 56.325 1.012 21.062 27.574 37.207 67.494 48.355-2.624 8.118-2.006 9.511 1.55 19.503C56.059 296.357 24.902 334.551 0 367.998l96.902 81.148-34.216 62.816zm184.129-101.745c8.695 0 15.746 7.053 15.746 15.748 0 8.693-7.051 15.746-15.746 15.746s-15.745-7.053-15.745-15.746c0-8.695 7.05-15.748 15.745-15.748zm-43.494-72.864c0-2.911.483-5.876 1.432-8.873 1.994-6.363 5.997-12.39 10.917-16.854 5.737-5.213 12.947-8.985 20.488-10.746 17.9-4.172 40.37.352 51 16.562l.13.219c6.033 9.281 7.471 22.053 2.16 31.982-3.503 6.559-7.651 10.311-12.944 15.198l-8.663 7.843-2.411 2.272c-3.162 3.131-4.364 4.935-5.562 9.672l-.796 3.524c-.68 3.494-2.097 6.189-4.242 8.059l-.207.165c-2.216 1.841-5.06 2.767-8.512 2.767-3.698 0-6.876-1.234-9.45-3.695-1.349-1.293-2.352-2.885-3.009-4.758-.612-1.757-.917-3.731-.917-5.914 0-8.881 2.663-16.615 8.725-23.186 4.405-4.781 9.548-9.13 14.42-13.45 3.604-3.29 7.683-6.95 7.683-12.207 0-8.204-7.05-12.6-14.532-12.6-7.61 0-11.106 2-14.668 8.642-1.131 2.121-2.166 4.573-3.089 7.352-1.125 3.674-2.805 6.494-5.033 8.44-8.662 7.557-22.92.622-22.92-10.414zM379.85 268.38l.538 3.545 3.092 20.384c30.035-5.503 9.778 69.444-14.87 65.515-4.251 13.322-7.139 39.976-10.879 49.934-34.937 93-184.185 87.349-219.85-6.156-3.527-9.243-6.82-35.042-10.903-46.838-26.757 6.684-43.251-69.348-13.819-62.836l3.373-20.225.574-3.447.305-1.819c83.026 18.029 182.824 16.091 262.214.455l.225 1.488zm-260.025-97.561l7.198-24.639c46.656 39.159 207.874 33.023 243.016 0l6.065 24.639c-40.982 43.351-212.466 37.461-256.279 0z"/></svg>';
  // the author's linked figures (three networked contacts), for Social
  var ICON_SOCIAL = '<svg viewBox="0 0 122.88 119.91" fill="currentColor" aria-hidden="true"><path d="M20,52a4.32,4.32,0,0,1-7.79-3.73A52.4,52.4,0,0,1,15,43.09a54.42,54.42,0,0,1,3.4-4.83l.06-.08a55.27,55.27,0,0,1,3.83-4.33,54.44,54.44,0,0,1,4.36-4l0,0a4.33,4.33,0,0,1,3.15-.93,4.27,4.27,0,0,1,2.89,1.56l0,0a4.33,4.33,0,0,1,.93,3.15,4.27,4.27,0,0,1-1.56,2.89h0a44.87,44.87,0,0,0-3.68,3.34A44.45,44.45,0,0,0,20,52ZM8.91,95.49l.25-.19c2.57-1.53,6.46-1.13,9-2.9a5.41,5.41,0,0,0,.47-.91c.24-.54.45-1.13.59-1.53a18.83,18.83,0,0,1-1.54-2.2l-1.56-2.48A4.54,4.54,0,0,1,15.23,83a1.79,1.79,0,0,1,.15-.82,1.44,1.44,0,0,1,.53-.62,1.93,1.93,0,0,1,.38-.19,41.2,41.2,0,0,1-.07-4.46,5.64,5.64,0,0,1,2.83-4.37,8.36,8.36,0,0,1,2.2-1c.5-.14-.42-1.72.09-1.77,2.48-.26,6.49,2,8.21,3.87a6,6,0,0,1,1.53,3.83l-.09,4h0a1.13,1.13,0,0,1,.82.85,3.54,3.54,0,0,1-.43,2.13h0l0,0-1.77,2.93a15.8,15.8,0,0,1-2.18,3,4,4,0,0,0,.23.34,10.37,10.37,0,0,0,1.16,1.5s0,0,0,0c2,1.45,7,1.8,8.94,2.86l.07,0,.24.19a19.11,19.11,0,0,0-1-25.74L37,69.64A19.11,19.11,0,0,0,8.91,95.49ZM23.5,59.65a23.41,23.41,0,0,1,16.61,6.88l.13.14a23.49,23.49,0,0,1-.13,33.09l-.14.13A23.49,23.49,0,1,1,23.5,59.65ZM85.56,96.11c1.91-1.68,6-2.1,8.51-3.58,2.2-1.32,1.82-2.65,1.81-4.83H92.39c-9.06,0-3.09.71-1.86-9.13,1.84-13.9,15.84-13.91,17.91,0,1.32,9.47,7,9.13-1.87,9.13H103c0,2.41-.39,3.64,2.11,5,1.86,1,6.09,1.65,8.12,3.33A19.12,19.12,0,0,0,113,69.5l-.12-.1A19.11,19.11,0,0,0,86,69.28l-.11.12a19.13,19.13,0,0,0-.31,26.71Zm13.82-36.7A23.44,23.44,0,0,1,116,66.29l.12.14A23.48,23.48,0,0,1,116,99.52l-.14.13a23.47,23.47,0,0,1-33.09-.13l-.13-.13a23.48,23.48,0,0,1,.13-33.1l.13-.13a23.44,23.44,0,0,1,16.48-6.75ZM48.72,35.84l.25-.2c2.58-1.52,6.46-1.12,9-2.89a7.53,7.53,0,0,0,.47-.91c.23-.54.45-1.13.58-1.53a20.12,20.12,0,0,1-1.54-2.2l-1.56-2.48A4.54,4.54,0,0,1,55,23.36a1.78,1.78,0,0,1,.15-.81,1.46,1.46,0,0,1,.54-.62,1.5,1.5,0,0,1,.38-.19A38.76,38.76,0,0,1,56,17.28a5.8,5.8,0,0,1,.19-1,6,6,0,0,1,2.64-3.36,8.42,8.42,0,0,1,2.21-1c.49-.14-.42-1.72.09-1.78,2.47-.25,6.48,2,8.21,3.88a6.11,6.11,0,0,1,1.53,3.82l-.1,4h0a1.13,1.13,0,0,1,.82.85,3.54,3.54,0,0,1-.43,2.13h0a.17.17,0,0,1,0,.05l-1.78,2.93a15.38,15.38,0,0,1-2.18,3l.23.34a10.29,10.29,0,0,0,1.16,1.49l0,.05c2,1.45,7,1.8,8.94,2.86l.07,0,.24.19a19.13,19.13,0,0,0-1-25.74L76.82,10a19.11,19.11,0,0,0-28.1,25.85ZM63.31,0A23.41,23.41,0,0,1,79.92,6.88l.13.14a23.47,23.47,0,0,1-.13,33.09l-.13.13A23.49,23.49,0,1,1,63.31,0Zm29,37.29a4.32,4.32,0,0,1,2.4-7.6,4.34,4.34,0,0,1,3.14,1L99.37,32l1.49,1.42c1,1,2,2,2.86,3s1.73,2.06,2.52,3.12,1.59,2.22,2.32,3.38,1.42,2.34,2,3.52l0,.12a4.31,4.31,0,0,1-5.15,6A4.23,4.23,0,0,1,103,50.51c-.52-1-1.1-2-1.71-2.94s-1.27-1.92-1.94-2.81S97.9,42.94,97.12,42s-1.52-1.68-2.3-2.45-1.65-1.55-2.53-2.3ZM76.05,109a4.27,4.27,0,0,1,3.28.23l.08,0a4.33,4.33,0,0,1,2.1,2.45v0a4.31,4.31,0,0,1-2.73,5.42c-1.37.46-2.75.86-4.15,1.21s-2.76.62-4.19.85-2.86.41-4.27.52-2.89.18-4.32.18-2.92-.06-4.38-.18-2.9-.3-4.36-.54-2.92-.55-4.31-.9-2.83-.78-4.19-1.24a4.33,4.33,0,0,1-2.48-2.2,4.28,4.28,0,0,1-.21-3.3,4.34,4.34,0,0,1,2.19-2.48,4.28,4.28,0,0,1,3.3-.21l0,0c1.13.38,2.3.73,3.49,1l0,0c1.16.29,2.33.54,3.49.73h0c1.16.19,2.37.34,3.61.44s2.43.15,3.7.15,2.46-.05,3.64-.15,2.42-.24,3.56-.43h.07c1.16-.19,2.33-.43,3.49-.72s2.32-.62,3.44-1Z"/></svg>';
  // the author's operative silhouette, for Freelancer alone
  var ICON_FREELANCER = '<svg viewBox="0 0 122.88 121.42" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M0,121.42l0-19.63c10.5-4.67,42.65-13.56,44.16-26.41c0.34-2.9-6.5-13.96-8.07-19.26 c-3.36-5.35-4.56-13.85-0.89-19.5c1.46-2.25,0.84-10.44,0.84-13.53c0-30.77,53.92-30.78,53.92,0c0,3.89-0.9,11.04,1.22,14.1 c3.54,5.12,1.71,14.19-1.27,18.93c-1.91,5.57-9.18,16.11-8.56,19.26c2.31,11.74,32.13,19.63,41.52,23.8l0,22.23L0,121.42L0,121.42z"/></svg>';
  // a plain globe for '98's #GRID browser (drawn here, original), used at 16 px; its 32 px desktop icon is the author's #GRID art
  var ICON_WEB = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><circle cx="8" cy="8" r="6.4"/><ellipse cx="8" cy="8" rx="2.8" ry="6.4"/><path d="M1.6 8h12.8M2.6 4.8h10.8M2.6 11.2h10.8"/></svg>';
  var ICON_FLOW = '<svg viewBox="0 0 512 480.24" fill="currentColor" aria-hidden="true"><path fill-rule="nonzero" d="M512 220.6c-163.88 61.72-149.02 38.94-206.92 208.29-57.91-169.35-43.06-146.57-206.92-208.26 163.86-61.72 149.01-38.95 206.92-208.3C362.98 181.68 348.12 158.91 512 220.6zM193.38 382.9c-76.59 28.86-69.65 18.21-96.71 97.34C69.63 401.11 76.59 411.76 0 382.9c76.59-28.81 69.63-18.15 96.67-97.31 27.06 79.16 20.12 68.5 96.71 97.31zm8.2-316.66c-52.13 19.66-47.41 12.38-65.81 66.28-18.43-53.86-13.69-46.62-65.84-66.28C122.08 46.63 117.34 53.87 135.77 0c18.4 53.87 13.68 46.63 65.81 66.24z"/></svg>';
  // the author's archive box (a lidded storage crate), for the Gear sub-tab inside the Stash (20 Nov 2026, the author's call:
  // the rail tab is the Stash with his locker, its first page is Gear with this box). js/inventory.js reads it as EN.icons.archive.
  var ICON_ARCHIVE = '<svg viewBox="0 0 122.878 110.041" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M1.149,0h120.583c0.631,0,1.146,0.518,1.146,1.149v28.383 c0,0.634-0.516,1.149-1.146,1.149H1.149C0.518,30.681,0,30.166,0,29.532V1.149C0,0.518,0.518,0,1.149,0L1.149,0z M7.224,36.787 h108.433c0.526,0,0.962,0.43,0.962,0.961v71.331c0,0.529-0.436,0.962-0.962,0.962H7.224c-0.528,0-0.961-0.433-0.961-0.962V37.749 C6.263,37.217,6.695,36.787,7.224,36.787L7.224,36.787z M45.005,48.526h32.87c3.529,0,6.419,2.888,6.419,6.417l0,0 c0,3.529-2.89,6.416-6.419,6.416h-32.87c-3.532,0-6.419-2.887-6.419-6.416l0,0C38.586,51.414,41.474,48.526,45.005,48.526 L45.005,48.526z"/></svg>';
  EN.icons = EN.icons || {}; EN.icons.archive = ICON_ARCHIVE;
  // the author's memory stick with an info mark cut into it, for the Codex. It stands where a
  // book used to: the rules are something you carry in a slot on this sheet, not something you
  // shelve. The author's second cut squares the viewBox and widens the stick through the <g>'s
  // own non-uniform scale, so it holds more of the square icon cell than the first cut did; the
  // transform is the drawing, and stripping it would collapse the art back into a corner.
  var ICON_CODEX = '<svg viewBox="0 0 2599 2599" fill="currentColor" aria-hidden="true"><g transform="matrix(19.613046,0,0,12.930176,255.516767,-259.143637)"><path fill-rule="evenodd" clip-rule="evenodd" d="M93.108,20.042L103,37L103,69L97,69C95.667,69 95,69.667 95,71L95,98C95,100 96,101 98,101L103,101L103,210C103,217.333 100.333,221 95,221L9,221C4.333,221 2,219 2,215L2,182L7,176L7,166L2,166L2,150L13,139L13,23C13,21.236 13.778,20.25 15.334,20.042L93.108,20.042ZM55,27L55,51L65,51L65,27L55,27ZM97.042,210.45C97.042,209.256 96.404,208.286 95.618,208.286L9.382,208.286C8.596,208.286 7.958,209.256 7.958,210.45L7.958,214.779C7.958,215.974 8.596,216.943 9.382,216.943L95.618,216.943C96.404,216.943 97.042,215.974 97.042,214.779L97.042,210.45ZM79,27L79,51L88,51L88,27L79,27ZM20,27L20,51L29,51L29,27L20,27ZM32,27L32,51L41,51L41,27L32,27ZM43,27L43,51L53,51L53,27L43,27ZM67,27L67,51L76,51L76,27L67,27ZM54.122,173.346L71.929,114.542L71.959,114.333C71.946,113.977 71.643,113.694 71.287,113.706L29.254,115.024C28.959,115.021 28.697,115.218 28.618,115.502L26.456,123.371L26.42,123.598C26.421,123.956 26.715,124.251 27.073,124.253L35.299,124.253C39.34,124.253 40.976,126.65 40.52,130.357C40.242,132.585 39.481,134.957 38.878,137.12L29.469,165.621C27.604,171.601 25.653,178.547 28.024,184.661C31.775,194.343 44.875,194.867 53.172,191.654C56.153,190.495 59.062,188.764 61.899,186.466L61.944,186.433C64.781,184.141 67.582,181.24 70.345,177.743C73.085,174.271 75.796,170.2 78.477,165.539C78.659,165.251 78.595,164.863 78.317,164.659L72.486,160.333C72.385,160.273 72.27,160.241 72.152,160.241C71.923,160.241 71.71,160.362 71.592,160.56C69.872,163.429 68.219,166.004 66.646,168.25C65.068,170.501 63.548,172.455 62.088,174.108C60.652,175.73 59.369,176.955 58.251,177.761C57.22,178.511 56.355,178.891 55.675,178.891C52.541,178.891 53.598,175.221 54.122,173.346ZM47.803,89.329C47.803,91.323 48.149,93.173 48.845,94.881C49.537,96.59 50.584,98.153 51.976,99.58C53.372,100.997 54.922,102.067 56.61,102.78C58.309,103.489 60.157,103.847 62.152,103.847C64.101,103.847 65.91,103.482 67.582,102.767C69.248,102.047 70.778,100.971 72.167,99.545C73.564,98.115 74.607,96.541 75.302,94.84C75.999,93.136 76.346,91.293 76.346,89.329C76.346,87.306 75.996,85.434 75.298,83.718C74.604,82.003 73.556,80.446 72.162,79.047C70.767,77.643 69.237,76.584 67.569,75.872C65.902,75.166 64.093,74.805 62.152,74.805C60.213,74.805 58.401,75.166 56.718,75.874C55.043,76.584 53.492,77.643 52.073,79.039C50.65,80.438 49.581,81.999 48.871,83.714C48.159,85.434 47.803,87.306 47.803,89.329Z"/></g></svg>';
  // the author's fingerprint, for #PRINT alone
  var ICON_PRINT = '<svg viewBox="0 0 122.88 121.74" fill="currentColor" aria-hidden="true"><path d="M32.18,105.73c0.7-1.11,2.16-1.44,3.27-0.74c1.11,0.7,1.44,2.16,0.74,3.27l-4.81,7.68c-0.7,1.11-2.16,1.44-3.27,0.74 c-1.11-0.7-1.44-2.16-0.74-3.27L32.18,105.73L32.18,105.73z M6.57,75.32c0.33,1.27-0.42,2.57-1.69,2.9 c-1.27,0.33-2.57-0.42-2.9-1.69c-0.39-1.5-0.73-3.01-1.02-4.54c-0.28-1.52-0.5-3.03-0.66-4.54c-0.1-0.98-0.18-1.98-0.22-2.99 C0.02,63.37,0,62.36,0,61.44C0,44.47,6.88,29.11,18,18C29.11,6.88,44.47,0,61.44,0c16.97,0,32.34,6.83,43.47,17.91 c11.11,11.06,17.97,26.36,17.97,43.3c0,1.31-1.07,2.38-2.38,2.38c-1.31,0-2.38-1.07-2.38-2.38c0-15.64-6.33-29.74-16.56-39.93 C91.3,11.06,77.12,4.76,61.44,4.76c-15.65,0-29.82,6.34-40.08,16.6C11.11,31.62,4.76,45.79,4.76,61.44c0,1.04,0.02,1.97,0.06,2.8 c0.04,0.91,0.11,1.82,0.2,2.73c0.15,1.4,0.35,2.79,0.61,4.17C5.89,72.51,6.2,73.9,6.57,75.32L6.57,75.32z M12.97,96.87 c-0.99,0.86-2.49,0.75-3.35-0.24c-0.86-0.99-0.75-2.49,0.24-3.35c0.6-0.52,1.13-1.14,1.58-1.86c0.47-0.74,0.86-1.61,1.17-2.6 c1.59-5.06,0.63-10.34-0.34-15.69c-0.66-3.64-1.33-7.31-1.3-11.14c0.12-19.6,12.38-35.58,28.42-43.77 c6.73-3.44,14.15-5.5,21.63-5.89c7.51-0.39,15.08,0.93,22.07,4.25C98.7,24,111.38,41.37,114.02,72.13 c0.11,1.31-0.87,2.46-2.18,2.57c-1.31,0.11-2.46-0.87-2.57-2.18c-2.47-28.79-14.02-44.89-28.21-51.64 c-6.26-2.98-13.05-4.15-19.8-3.81c-6.79,0.35-13.55,2.24-19.71,5.38C26.96,29.89,15.82,44.34,15.71,62 c-0.02,3.4,0.61,6.86,1.23,10.29c1.08,5.94,2.14,11.8,0.21,17.95c-0.43,1.38-1,2.62-1.69,3.72C14.76,95.07,13.92,96.04,12.97,96.87 L12.97,96.87z M109.22,82.01c0-1.32,1.07-2.38,2.38-2.38s2.38,1.07,2.38,2.38v9.98c0,1.32-1.07,2.38-2.38,2.38 s-2.38-1.07-2.38-2.38V82.01L109.22,82.01z M20.01,106.56c-0.98,0.87-2.48,0.78-3.35-0.2c-0.87-0.98-0.78-2.48,0.2-3.35 c2.95-2.6,5.1-5.96,6.34-10.17c1.28-4.34,1.6-9.61,0.85-15.92c-1.38-6.78-1.63-13.04-0.82-18.69c0.84-5.91,2.84-11.15,5.89-15.63 c0.74-1.08,2.22-1.36,3.3-0.62c1.08,0.74,1.36,2.22,0.62,3.3c-2.64,3.87-4.37,8.44-5.11,13.62c-0.73,5.13-0.5,10.84,0.77,17.07 c0.03,0.12,0.06,0.24,0.07,0.36c0.84,6.97,0.45,12.88-1.01,17.85C26.26,99.28,23.63,103.36,20.01,106.56L20.01,106.56z M44.18,34.97c-1.14,0.66-2.59,0.27-3.25-0.87c-0.66-1.14-0.27-2.59,0.87-3.25c2.66-1.54,5.5-2.76,8.43-3.65 c8.04-2.44,16.77-2.37,24.71,0.41c7.98,2.8,15.15,8.32,20.03,16.77c1.63,2.81,3,5.96,4.06,9.45c1.51,4.98,2.54,10.54,3.07,16.65 c0.52,6.01,0.55,12.61,0.09,19.79c0,0.07-0.01,0.13-0.02,0.2l-1.66,16.38c-0.13,1.3-1.29,2.26-2.6,2.13 c-1.3-0.13-2.26-1.29-2.13-2.6l1.66-16.4l0-0.01c0.44-6.91,0.41-13.29-0.09-19.1c-0.5-5.82-1.46-11.05-2.86-15.66 c-0.94-3.11-2.17-5.92-3.63-8.45c-4.27-7.4-10.53-12.23-17.48-14.67c-6.99-2.45-14.68-2.51-21.77-0.36 C49.04,32.53,46.55,33.6,44.18,34.97L44.18,34.97z M38.95,98.15c-0.23,1.29-1.46,2.16-2.75,1.93c-1.29-0.23-2.16-1.46-1.93-2.75 c0.55-3.08,0.86-6.53,0.97-10.29c0.11-3.81,0.02-7.98-0.24-12.44c-0.05-0.96-0.14-2.15-0.22-3.31c-0.54-7.59-0.97-13.71,3.47-21.6 c0.98-1.74,2.15-3.36,3.55-4.84c1.4-1.48,3.01-2.82,4.84-3.99c0.12-0.08,0.24-0.14,0.37-0.19c2.71-1.3,5.4-2.31,8.09-2.97 c2.77-0.68,5.52-0.98,8.23-0.83c1.31,0.07,2.32,1.18,2.25,2.49c-0.07,1.31-1.18,2.32-2.49,2.25c-2.25-0.12-4.54,0.13-6.87,0.7 c-2.32,0.57-4.7,1.46-7.12,2.62c-1.47,0.95-2.75,2.01-3.84,3.17c-1.12,1.19-2.07,2.49-2.86,3.91c-3.74,6.66-3.36,12.14-2.88,18.94 c0.07,1,0.14,2.04,0.22,3.38c0.26,4.54,0.35,8.84,0.24,12.83C39.85,91.22,39.53,94.9,38.95,98.15L38.95,98.15z M72.44,44.51 c-1.12-0.68-1.47-2.15-0.79-3.26c0.68-1.12,2.14-1.47,3.26-0.79c0.73,0.45,1.44,0.93,2.13,1.45c0.68,0.51,1.35,1.07,2.02,1.68 c9.06,8.23,12.13,21.46,12.33,35.3c0.19,13.48-2.34,27.54-4.66,37.91c-0.28,1.28-1.55,2.09-2.83,1.8c-1.28-0.28-2.09-1.55-1.8-2.83 c2.26-10.12,4.74-23.81,4.55-36.83c-0.18-12.66-2.88-24.65-10.79-31.84c-0.55-0.5-1.12-0.97-1.69-1.4 C73.6,45.25,73.02,44.86,72.44,44.51L72.44,44.51z M43.15,119.69c-0.76,1.07-2.24,1.33-3.31,0.57c-1.07-0.76-1.33-2.24-0.57-3.31 c1.68-2.37,3.1-4.97,4.26-7.79c1.16-2.84,2.06-5.93,2.68-9.27c1.16-6.23,0.61-14.17,0.08-21.67c-0.18-2.53-0.35-5-0.46-7.54 c-0.16-3.71-0.23-7.35,0.46-10.66c0.75-3.61,2.37-6.74,5.62-9.02c0.73-0.51,1.52-0.97,2.37-1.36c0.85-0.39,1.77-0.74,2.76-1.02 c0.74-0.21,1.47-0.38,2.18-0.5c4.87-0.83,8.73,0.43,11.71,3.03c2.83,2.47,4.75,6.11,5.93,10.24c0.35,1.24,0.64,2.53,0.87,3.85 c0.12,0.72,0.23,1.45,0.31,2.18c0.08,0.72,0.15,1.46,0.2,2.22c0.5,7.54,0.17,16.95-0.85,26.16c-0.98,8.83-2.6,17.53-4.75,24.3 c-0.4,1.25-1.73,1.94-2.98,1.55c-1.25-0.4-1.94-1.73-1.55-2.98c2.04-6.43,3.59-14.81,4.54-23.38c0.99-8.95,1.31-18.06,0.83-25.34 c-0.04-0.63-0.1-1.29-0.18-1.97c-0.07-0.64-0.17-1.28-0.28-1.91c-0.2-1.14-0.45-2.26-0.75-3.35c-0.94-3.31-2.4-6.15-4.48-7.96 c-1.92-1.67-4.47-2.47-7.77-1.91c-0.53,0.09-1.09,0.22-1.68,0.39c-0.77,0.22-1.46,0.47-2.07,0.76c-0.62,0.29-1.17,0.6-1.64,0.93 c-2.09,1.46-3.16,3.59-3.68,6.09c-0.58,2.79-0.51,6.1-0.37,9.49c0.1,2.25,0.28,4.81,0.46,7.43c0.54,7.78,1.12,16.01-0.16,22.85 c-0.68,3.65-1.67,7.04-2.96,10.2C46.64,114.11,45.04,117.02,43.15,119.69L43.15,119.69z M59.44,62.15 c-0.24-1.29,0.62-2.53,1.91-2.76c1.29-0.24,2.53,0.62,2.76,1.91c1.21,6.52,1.79,13.11,1.81,19.73c0.02,6.59-0.52,13.21-1.54,19.84 c-0.2,1.29-1.41,2.18-2.71,1.98c-1.29-0.2-2.18-1.41-1.98-2.71c0.99-6.38,1.51-12.76,1.49-19.11C61.16,74.7,60.6,68.4,59.44,62.15 L59.44,62.15z M56.72,108.31c0.28-1.28,1.55-2.09,2.83-1.8c1.28,0.28,2.09,1.55,1.8,2.83l-2.08,9.37c-0.28,1.28-1.55,2.09-2.83,1.8 c-1.28-0.28-2.09-1.55-1.8-2.83L56.72,108.31L56.72,108.31z"/></svg>';
  var TABS = [
    { key: "combat",  label: "HUD",        glyph: "✦", icon: ICON_FREELANCER, sub: "live play dashboard", portal: "freelancer", gated: registered, view: function (m) { EN.combatView.render(m); } },
    /* #POST has a tab of its own, left of Social (17 Nov 2026): Chat (the default) and Mail; Contacts moved to Social (18 Nov 2026).
       The mark is the author's envelope, read from js/face.js, which loads first, so it is never redrawn here. */
    { key: "post",    label: "#POST",     glyph: "✉", icon: (EN.faceView && EN.faceView.icons && EN.faceView.icons.post) || "", sub: "chat and mail", portal: "freelancer", gated: inCampaign, view: function (m) { EN.faceView.renderPost(m); },
      // unread #POST raises the rail's attention dot; renderTabs runs on every render, so it clears itself
      badge: function () { try { return EN.faceView.unread(store.active()) + (EN.faceView.chatUnread ? EN.faceView.chatUnread() : 0); } catch (e) { return 0; } } },
    { key: "face",    label: "Social",    glyph: "◑", icon: ICON_SOCIAL, sub: "standing and contacts", portal: "freelancer", gated: registered, view: function (m) { EN.faceView.render(m); } },
    { key: "grid",    label: "#GRID",     glyph: "⌬", icon: ICON_GRID, sub: "the network", portal: "freelancer", gated: runsGrid, keepOpen: true, view: function (m) { EN.gridView.render(m); } },
    /* '98's #GRID browser (22 Nov 2026, the author's call): on that skin the network tab above is My Smartdeck and this is the
       browser, whose start page is drawn by js/w98_web.js. Socials, Bills, the storefronts and the Codex open in its window as sites.
       It exists on '98 alone (`is98`), so no other skin ever lists it; `rail: false` keeps it off every rail and the swipe order. */
    { key: "web",     label: "Magpie",    glyph: "◍", icon: ICON_WEB, sub: "Done", portal: "freelancer", rail: false,
      gated: function () { return registered() && is98(); },
      view: function (m) { if (EN.w98web && EN.w98web.render) EN.w98web.render(m); } },
    { key: "flow",    label: "Flow",      glyph: "❋", icon: ICON_FLOW, sub: "the current", portal: "freelancer", gated: canShape, view: function (m) { EN.flowView.render(m); } },
    { key: "gear",    label: "Stash",     glyph: "▣", icon: (EN.inventoryView && EN.inventoryView.icons && EN.inventoryView.icons.stash) || ICON_ARCHIVE, sub: "gear, chrome, gray market", portal: "freelancer", gated: registered, view: function (m) { EN.inventoryView.render(m); } },
    { key: "codex",   label: "Codex",     glyph: "❒", icon: ICON_CODEX, sub: "rules on hand", portal: "freelancer", gated: registered, view: function (m) { EN.codexView.render(m); } },
    /* #PRINT is in the settings gear (18 Nov 2026, the author's call), not on the rail: `rail: false` keeps it out of the rail
       and the swipe order, and it is still a tab, so gotoTab("print") and an unfiled record (which has no other) land on it. */
    { key: "print",   label: "#PRINT", glyph: "▤", icon: ICON_PRINT, sub: "identity record and leveling", portal: "freelancer", rail: false, view: function (m) { EN.builder.render(m); },
      onSelect: function () { if (EN.builder && EN.builder.openAdvance) EN.builder.openAdvance(); } },

    /* The Admin rail. Every entry is gated on adminReady, so the desktop is
       all-or-nothing: with the core GM files gone there is no Admin desktop at
       all. The module tabs from Encounters on each live in their own file
       (js/gm_*.js); one of those missing degrades only its own tab to the
       MODULE PENDING page below, which is what `stub` is still kept for. */
    /* SYSOP replaces the Campaign tab: everything the GM keeps about the table itself, as four sub-tabs.
       "campaign" is an alias for its CREW page, so the old key still lands. */
    { key: "sysop",      label: "Sysop",      glyph: "◫", sub: "crew, rules, data", portal: "admin", gated: adminReady, group: "CONTROL",
      subs: [
        { key: "crew",   label: "CREW",        sub: "players, invites, sheets" },
        { key: "rules",  label: "HOUSE RULES", sub: "how this table levels up and plays" },
        { key: "data",   label: "DATA",        sub: "sync, back up, restore" },
        { key: "manage", label: "CAMPAIGN",    sub: "name, leadership, delete" }
      ],
      view: function (m) { groupView(m, "sysop", "Sysop", sysopPage); },
      onSelect: function () { if (EN.gmCampaign && EN.gmCampaign.stale) EN.gmCampaign.stale(); },
      stub: "Sysop: the invite link, the roster, the table's rules, and backing up the desktop." },
    /* The rail runs in the order a session does, in groups (the Admin reorganization, 14 Nov 2026):
       LIVE at the table, PREP before it, AFTER it, REF always. Threats and Downtime each hold several
       pages as sub-tabs; the keys that used to be tabs of their own (bestiary, hazards, payroll, heat)
       are ALIASES below, so every handoff and gotoTab that names one still lands on its page. */
    { key: "table",      label: "Table",      glyph: "◆", sub: "initiative and the crew", portal: "admin", gated: adminReady, group: "LIVE",
      view: function (m) { EN.gmView.renderTable(m); } },
    { key: "scenes",     label: "Scenes",     glyph: "◧", sub: "sit-downs, chases, incursions", portal: "admin", gated: adminReady, group: "LIVE",
      view: gmModule("scenes", "gmScenes"),
      stub: "Scenes that aren't a fight: the Sit-Down with its Resolve and Pressure, the chase with " +
            "its Lead and Chase Checks, and the Incursion from briefing to the return." },
    /* #POST: the GM's mail. WRITE a letter to the crew or to one character, signed as the GM or any People card,
       with items from the catalog attached; SENT lists what this account has sent, with RECALL while it waits. */
    { key: "gmpost",     label: "#POST",      glyph: "✉", sub: "mail to the crew", portal: "admin", gated: adminReady, group: "LIVE",
      subs: [
        // CHATS, the key still "inbox" so every way here keeps landing: a messenger with each character and voice (17 Nov 2026)
        { key: "inbox", label: "CHATS", sub: "talk with your players",
          stub: "Your players' letters and your answers, as chats, in real time." },
        // MAIL, the key still "write": letters with a subject or a package, as the Freelancer's Mail reads them (18 Nov 2026)
        { key: "write", label: "MAIL", sub: "letters in and out" },
        { key: "sent",  label: "SENT",  sub: "what you have sent" }
      ],
      // unread letters from players raise the rail's dot, as unread mail does on the Freelancer's #POST
      badge: function () { try { return EN.gmPost && EN.gmPost.unread ? EN.gmPost.unread() : 0; } catch (e) { return 0; } },
      view: function (m) { groupView(m, "gmpost", "#POST", gmpostPage); },
      stub: "#POST: write in-game mail to the crew or to one character, and read what you have sent." },
    { key: "jobs",       label: "Jobs",       glyph: "▣", sub: "roll a job", portal: "admin", gated: adminReady, group: "PREP",
      view: gmModule("jobs", "gmJobs"),
      stub: "The Job Board: five roll tables and twelve postings." },
    { key: "encounters", label: "Encounters", glyph: "⌗", sub: "budget and build a fight", portal: "admin", gated: adminReady, group: "PREP",
      view: gmModule("encounters", "gmEncounters"),
      stub: "Budgeting an encounter: XP shares by crew Caliber, four difficulty bands from Milk Run " +
            "to Red Work, and the Toolkit's own line that past 2x is not an encounter, it is an ambush " +
            "you are writing on purpose." },
    { key: "threats",    label: "Threats",    glyph: "✦", sub: "bestiary, builder, hazards", portal: "admin", gated: adminReady, group: "PREP",
      subs: [
        { key: "bestiary", label: "BESTIARY", sub: "Gangers, Sentries, and Cryptids. Oh my!" },
        { key: "builder",  label: "BUILDER",  sub: "build a statblock from Grade, Designation and Role" },
        { key: "saved",    label: "SAVED",    sub: "your statblocks" },
        { key: "hazards",  label: "HAZARDS",  sub: "set pieces and the room",
          stub: "Set Pieces: the eight pre-written hazards, all authored at Grade 3, plus the DC ladder " +
                "and the Bite table the Game Master's Toolkit prices them by." }
      ],
      view: function (m) { groupView(m, "threats", "Threats", threatsPage); } },
    { key: "people",     label: "People",     glyph: "◐", sub: "contacts and names", portal: "admin", gated: adminReady, group: "PREP",
      view: gmModule("people", "gmPeople"),
      stub: "People who aren't in initiative: contact cards, Resolve by role, their profile of you, " +
            "and the name and street handle tables." },
    { key: "downtime",   label: "Downtime",   glyph: "◈", sub: "payday and heat", portal: "admin", gated: adminReady, group: "AFTER",
      subs: [
        { key: "payday", label: "PAYDAY", sub: "paying the crew",
          stub: "Paying the Crew: contract pay bands, bounties, and salvage values, split by the same " +
                "splitter the player's SPLIT panel uses." },
        { key: "heat",   label: "HEAT",   sub: "the downtime check",
          stub: "The Downtime Heat check: a d10 for each source against the crew's highest Heat with it, " +
                "the events each source sends, Bounties, and Cooling Off." }
      ],
      view: function (m) { groupView(m, "downtime", "Downtime", downtimePage); } },
    /* The same Codex the Freelancer desktop reads, plus the Game Master's chapters, which
       exist on this desktop only. codex.js draws both; gmModule gives it the GM's Card and
       the MODULE PENDING page should that file ever be missing. */
    { key: "gmcodex",    label: "Codex",      glyph: "❒", sub: "rules on hand", portal: "admin", gated: adminReady, group: "REF",
      view: gmModule("gmcodex", "codexView"),
      stub: "The rules reference library: every chapter a player reads, and the Game Master's own." }
  ];

  /* A GM module tab's view: the module draws it when its file loaded, and the
     tab falls back to the same MODULE PENDING page render() draws for a tab
     with no view, built from the tab's own glyph and stub. The module is
     looked up live on every render rather than captured, since this table is
     built before the module scripts run. A hoisted declaration, so the TABS
     entries above can call it. */
  function gmModule(key, ns) {
    return function (mount) {
      var mod = EN[ns];
      if (mod && typeof mod.render === "function") { mod.render(mount); cardButton(mount); return; }
      var tab = TABS.filter(function (t) { return t.key === key; })[0];
      if (!tab) return;
      mount.appendChild(el("div", null, [
        el("h1", { style: { fontSize: "22px", marginBottom: "6px" }, text: tab.label.toUpperCase() }),
        el("div.muted-box", { style: { marginTop: "20px", padding: "40px" }, html: tab.glyph + " &nbsp; MODULE PENDING<br><br>" + tab.stub })
      ]));
    };
  }
  /* A PARENT TAB (Threats, Downtime). groupView hands the tab's own subs to EN.gmView.renderGroup, which
     draws the one heading, the undo strip and the chip row, and calls `page` for the sub-tab showing.
     Each page renders the module's own view with { nested: true }, and answers false when the module's
     file is missing, which renderGroup turns into the MODULE PENDING page with that sub-tab's stub. */
  function groupView(mount, key, title, page) {
    var tab = TABS.filter(function (t) { return t.key === key; })[0];
    if (!EN.gmView || typeof EN.gmView.renderGroup !== "function" || !tab) return;
    EN.gmView.renderGroup(mount, { tab: key, title: title, subs: tab.subs, draw: page });
  }
  function nestedPage(ns, fn) {
    return function (mount) {
      var mod = EN[ns];
      if (!mod || typeof mod[fn] !== "function") return false;
      mod[fn](mount, { nested: true });
      return true;
    };
  }
  var THREATS_PAGES = {
    bestiary: nestedPage("gmView", "renderBestiary"), builder: nestedPage("gmView", "renderThreats"),   // BUILDER keeps the saved list under it, as the Threats tab always did
    saved: nestedPage("gmView", "renderSaved"), hazards: nestedPage("gmHazards", "render")
  };
  var DOWNTIME_PAGES = { payday: nestedPage("gmPayroll", "render"), heat: nestedPage("gmHeat", "render") };
  // Sysop: CREW, HOUSE RULES and CAMPAIGN are pages of the campaign module, DATA is the Sysop module's own
  function sysopPage(sub, mount) {
    if (sub === "data") return nestedPage("gmSysop", "renderData")(mount);
    if (EN.gmSysop && EN.gmSysop.reset) EN.gmSysop.reset();   // another page of Sysop: a file picked on DATA is let go
    if (!EN.gmCampaign || typeof EN.gmCampaign.renderPage !== "function") return false;
    EN.gmCampaign.renderPage(mount, sub);
    return true;
  }
  // #POST: INBOX is the mailbox module's; WRITE and SENT are pages of the campaign module (the composer and the sends list it already held)
  function gmpostPage(sub, mount) {
    if (sub === "inbox") return nestedPage("gmPost", "renderInbox")(mount);
    // MAIL (the key is still "write"): the letters, as an email client, with the composer it used to be behind + WRITE
    if (sub === "write" && EN.gmPost && EN.gmPost.renderMail) return nestedPage("gmPost", "renderMail")(mount);
    if (!EN.gmCampaign || typeof EN.gmCampaign.renderPage !== "function") return false;
    EN.gmCampaign.renderPage(mount, sub);
    return true;
  }
  function threatsPage(sub, mount) { return THREATS_PAGES[sub](mount); }
  function downtimePage(sub, mount) { return DOWNTIME_PAGES[sub](mount); }
  /* THE GM'S CARD on every Admin tab. gm.js draws its button (EN.gmView.cardDrawer)
     beside its own three headings, and a module may draw it beside its own the
     same way it draws the undo strip. A module tab that drew none gets it here,
     after the module rendered, in the row that holds the tab's h1, so every tab
     offers the card whether or not its file knows about it. Never a second one. */
  function cardButton(mount) {
    if (!EN.gmView || typeof EN.gmView.cardDrawer !== "function") return;
    if (mount.querySelector('[data-gm="cardbtn"]')) return;
    var h1 = mount.querySelector("h1");
    var btn = null;
    try { btn = EN.gmView.cardDrawer(); } catch (e) { btn = null; }
    if (h1 && h1.parentNode && btn) h1.parentNode.appendChild(btn);
  }

  /* Device state: which desktop, persisted; which tab on each desktop, not.
     Neither an activeTab reset nor a portal choice needs to survive a reload
     any harder than that, and the splash is deliberately per-first-run. */
  var PORTAL_KEY = "en_portal_v1";
  var portal = "freelancer";
  var LAST = { freelancer: "print", admin: "table" };

  /* SUB-TABS AND ALIASES (the Admin reorganization, 14 Nov 2026). A tab may carry `subs`, a list of
     { key, label, sub } for a chip row its own view draws; the one showing is held here, in memory
     only, like LAST, so it survives a tab switch and not a reload. subTab(k) answers a valid key
     always: a missing or stale one means the tab's first. ALIAS maps a tab key that no longer has a
     tab of its own to [the tab that holds it, the sub-tab to open], so gotoTab("bestiary") and every
     handoff aimed at the old tab keep working. An alias must never also be a real tab key (the
     alias would hide the tab), so a clash is dropped at load and said in the console. */
  var SUB = {};
  var ALIAS = {
    bestiary: ["threats", "bestiary"], hazards: ["threats", "hazards"],
    payroll: ["downtime", "payday"], heat: ["downtime", "heat"], campaign: ["sysop", "crew"]
  };
  function tabByKey(k) { return TABS.filter(function (t) { return t.key === k; })[0] || null; }
  function subTab(k) {
    var t = tabByKey(k), list = t && t.subs;
    if (!list || !list.length) return "";
    var s = SUB[k];
    return list.some(function (x) { return x.key === s; }) ? s : list[0].key;
  }
  function setSub(k, s) {
    var t = tabByKey(k), list = t && t.subs;
    if (list && list.some(function (x) { return x.key === s; })) SUB[k] = s;
  }
  // the key the view is drawn under: a sub-tab switch counts as a view change (scroll to the top)
  function viewKey() { return (onHome() && !is98() ? "home" : onLanding() ? "landing" : LAST[portal]) + "/" + subTab(LAST[portal]); }
  /* THE ADMIN LANDING (18 Nov 2026, the author's call). Choosing the Admin desktop from Settings opens a page that picks or
     makes the campaign to run (js/gm_landing.js) before the desktop itself. Held here, in memory: a reload, ?portal=admin and
     a gotoTab land on the desktop as they always did, so a fight in progress is never put behind a page. */
  var _landing = false;
  function onLanding() { return _landing && portal === "admin" && !!EN.gmLanding; }
  var LANDING = { key: "landing", label: "Campaigns", view: function (m) { EN.gmLanding.render(m); } };
  var HOME = { key: "home", label: "Home", view: function (m) { EN.home.draw(m); } };
  function enterAdmin() {
    if (_home) homeOff();
    _landing = true;
    usePortal("admin");
    if (portal !== "admin") _landing = false;   // the fence said no (a player who runs nothing): Gizmo's page, not this one
    render();
  }
  function leaveLanding() { _landing = false; render(); }
  /* HOME (2 Dec 2026, the author's call): js/home.js, the page the app opens on when it has nowhere better to be. Held
     here in memory like the landing, and noted in this tab's sessionStorage once it is left, so a reload keeps its place
     and a new tab or window opens on Home. It stands in for the tab on either desktop with the rail put away; on '98 it
     is a welcome screen over the desktop instead. Any way to a tab (gotoTab, a desktop switch, the Admin landing) is a
     way past it. An empty roster draws the same page on #PRINT (builder.js rosterGate), so a new player always meets it. */
  var HOME_SEEN = "en_home_seen_tab_v1";
  var _home = false;
  function onHome() { return _home && !!EN.home; }
  function homeOff() {
    _home = false;
    try { sessionStorage.setItem(HOME_SEEN, "1"); } catch (e) {}
    if (EN.home && EN.home.resetCampaigns) EN.home.resetCampaigns();
  }
  function goHome() {
    if (!EN.home) return;
    _home = true; _landing = false;
    if (EN.settings && EN.settings.close) { try { EN.settings.close(); } catch (e) {} }
    if (EN.w98 && EN.w98.closeMenus) { try { EN.w98.closeMenus(); } catch (e) {} }
    foldRail();
    render();
  }
  // o.tab: open that tab (its own desktop); o.portal: that desktop, on the tab it was last on; neither: where this tab was
  function leaveHome(o) {
    o = o || {};
    homeOff();
    if (o.tab) { EN.app.gotoTab(o.tab); return; }
    if (o.portal) usePortal(o.portal);
    render();
  }
  /* At boot: a new tab or window opens on Home, and so does a tab that has lost its Freelancer. The test switches
     (?dev, ?nogate, ?portal=) keep landing where they always did unless ?home asks for it. */
  function homeAtBoot() {
    var q = "";
    try { q = window.location.search || ""; } catch (e) {}
    if (/[?&]home\b/.test(q)) return true;
    if (/[?&](dev|nogate|nohome|portal=)/.test(q)) return false;
    var seen = null;
    try { seen = sessionStorage.getItem(HOME_SEEN); } catch (e) {}
    if (!seen) return true;
    return portal === "freelancer" && !store.active();
  }
  function is98() { return document.documentElement.classList.contains("skin-98"); }
  Object.keys(ALIAS).forEach(function (k) {
    if (tabByKey(k)) { console.error("Tab alias \"" + k + "\" is also a tab key; the alias is dropped."); delete ALIAS[k]; }
  });

  function storedPortal() {
    try {
      var v = localStorage.getItem(PORTAL_KEY);
      return (v === "admin" || v === "freelancer") ? v : null;
    } catch (e) { return null; }
  }

  /* One reader for "which tabs exist right now" IN THE CURRENT PORTAL. Both
     the rail and the dispatch ask it, so they can never disagree about
     whether a tab is there. */
  function visibleTabs() {
    return TABS.filter(function (t) { return t.portal === portal && (!t.gated || t.gated() || heldOpen(t)); });
  }
  /* A tab that goes while it is open stays until the player leaves it (`keepOpen`): #GRID, when the last Burner Relay is fired
     from it, keeps the page that says what happened. Only for the record it was opened on, and only while it is the tab showing:
     a step to another tab, or another record, and the rail is the gate's again. render() writes _held. */
  var _held = null;   // { key, lid }
  function heldOpen(t) {
    if (!t.keepOpen || !_held || _held.key !== t.key || LAST[portal] !== t.key) return false;
    var ch = EN.store.active();
    return !!(ch && ch.meta && ch.meta.id === _held.lid);
  }
  function hasAdmin() {
    return TABS.some(function (t) { return t.portal === "admin" && (!t.gated || t.gated()); });
  }
  // the rail in swipe order and a tab's label, for swipe.js (read live, never captured)
  function tabOrder() { return visibleTabs().filter(function (t) { return t.rail !== false; }).map(function (t) { return t.key; }); }
  function tabLabel(k) { var t = TABS.filter(function (x) { return x.key === k; })[0]; return t ? t.label : k; }

  /* THE one writer for `portal`. Validates (Admin is meaningless with the GM
     modules gone; the Freelancer side is never empty, so no symmetric check
     is needed), persists so a splash pick, a tray flip, and the empty-rail
     self-heal below can never disagree, and clears any confirm armed on the
     desktop being left (ui.js's _armedKey is a single global slot). */
  /* #GRIDroid's app list folds itself when you open another app, but every OTHER route out of a
     tab (a portal flip, a gotoTab from a card, a skin change in settings.js) used to leave the
     class set, so the list came back unfolded later, sometimes on a rail with no rows to tap. */
  function foldRail() { try { document.documentElement.classList.remove("rail-open"); } catch (e) {} }
  /* GIZMO SAYS NO (campaigns batch 2). An account that is crew in at least one campaign and runs
     none gets his ACCESS DENIED page instead of the Admin desktop, every time it tries: the
     // WORKSPACE button, a reload onto a remembered Admin desktop, ?portal=admin. Every way onto
     the desktop comes through this function, so this is the one place that says no. It is a polite
     fence, like the old passphrase, and nothing more: jacking out, or creating a campaign of their
     own, gets past it. The database is what guards a campaign. Roles are read on jack-in and after
     any roster change (js/campaigns.js), and an attempt asks again, so someone just made co-Admin
     gets in. */
  function usePortal(p) {
    var want = (p === "admin" && hasAdmin()) ? "admin" : "freelancer";
    var C = EN.campaigns;
    var crew = want === "admin" && C && C.crewOn ? C.crewOn() : null;
    if (crew) want = "freelancer";
    // a sheet being viewed belongs to the Freelancer desktop, and leaving for Admin ends the visit
    if (want === "admin" && store.activeIsViewing && store.activeIsViewing()) store.clearViewing();
    portal = want;
    if (want !== "admin") _landing = false;
    try { localStorage.setItem(PORTAL_KEY, portal); } catch (e) {}
    EN.ui.disarm();
    foldRail();
    if (crew) {
      if (EN.gate && EN.gate.denied) EN.gate.denied(crew);
      C.refresh();
    } else if (want === "admin" && C && C.refreshSoon) C.refreshSoon();
  }
  function setPortal(p) { if (_home) homeOff(); usePortal(p); render(); }

  function renderTabs() {
    var nav = document.getElementById("os-tabs");
    EN.ui.clear(nav);
    // tabs live in their own scroller; the gear is a sibling outside it so it never scrolls or drifts
    var scroll = el("div.os-tabs-scroll");
    /* An unregistered Freelancer gets NO tabs, only the gear. visibleTabs()
       still holds #PRINT for them, and render() still dispatches to it; this
       only decides whether that lone tab is drawn. The scroller itself is
       always appended, empty when locked: it is the flex spacer that keeps the
       gear pinned to the right, and dropping it slid the gear to the left edge.
       Admin is untouched: a GM needs no character. */
    /* #GRIDroid folds the rail down to the app you are in, so a dot on a row nobody can see
       announces nothing. This says "one of the rows you are NOT looking at wants you", which is
       the only thing a folded list can honestly say; the skin draws it on the folded row. Inert
       on Classic and '98, where every row is on screen wearing its own dot. */
    var railAttn = false;
    if (!(portal === "freelancer" && !registered())) {
      visibleTabs().forEach(function (t) {
        if (t.rail === false) return;   // reached from the gear (#PRINT), not drawn on the rail
        // a tab may name a group (CONTROL, LIVE, PREP...). The rail draws no label or divider for it (the author, 14 Nov 2026:
        // the order alone is the grouping); the group stays on the tab as data-group for anything that wants it.
        // a tab may report something waiting on it; the dot is decorative and the tap
        // falls through to the tab itself, which is where the reader wants to go anyway
        var badge = t.badge ? t.badge() : 0;
        if (badge && t.key !== LAST[portal]) railAttn = true;
        // data-sub is a skin hook: #GRIDroid prints it under the label as the app row's subtitle.
        // data-tab names the tab so a skin can reach one row without counting children; the sub
        // stays conditional, since dataset would otherwise write the string "undefined".
        scroll.appendChild(el("div.os-tab" + (t.key === LAST[portal] ? ".active" : ""), {
          dataset: (function () { var d = { tab: t.key }; if (t.sub) d.sub = t.sub; if (t.group) d.group = t.group; return d; })(),
          onclick: function () {
            // #GRIDroid draws the rail as a phone's app list, folded to the open app: tapping
            // that app unfolds or folds the list instead of re-opening it (so #PRINT's
            // re-tap-for-Advance is a desktop gesture). No other skin ever sees rail-open.
            var root = document.documentElement;
            if (t.key === LAST[portal] && root.classList.contains("skin-droid")) { root.classList.toggle("rail-open"); return; }
            root.classList.remove("rail-open");
            LAST[portal] = t.key; if (t.onSelect) t.onSelect(); render();
          }
        }, [t.icon ? el("span", { html: t.icon }) : el("span", { text: t.glyph }), document.createTextNode(t.label),
            badge ? el("span.attn-dot", { title: badge + (badge === 1 ? " unread message" : " unread messages") + " in #POST" }) : null]));
      });
    }
    if (railAttn) document.documentElement.classList.add("rail-attn");
    else document.documentElement.classList.remove("rail-attn");
    nav.appendChild(scroll);
    // settings gear, pinned to the right end of the rail
    // lit while the page open is one it holds (#PRINT)
    if (EN.settings && EN.settings.gearTab) {
      var gear = EN.settings.gearTab(), held = tabByKey(LAST[portal]);
      if (portal === "freelancer" && held && held.rail === false) gear.classList.add("active");
      nav.appendChild(gear);
    }
    /* The system tray: two status glyphs and a second clock. Always rendered,
       because the DOM cannot move the top-bar clock into the rail, and a skin
       is CSS only. Classic hides it; a skin with a bottom taskbar ('98) shows
       it and hides the top-bar clock instead, so there is always exactly one
       clock on screen. Both are ticked by tickClock. */
    // ⇋ is the LINK readout (the cloud link, js/cloud.js) and ⬤ is SYNC OK, the two top-bar readouts the '98 title
    // bar drops; the words survive as hover titles, and ⬤ flashes with the save
    // pulse exactly as SYNC OK does (see flashSave).
    /* With the list unfolded its scrim covers the page, so a tap that lands on the rail itself
       (not on a row) folds it back rather than being swallowed. Inert on the other skins. */
    nav.onclick = function (e) { if (e.target === nav) foldRail(); };
    nav.appendChild(el("div.os-tray", null, [
      el("span.os-tray-ico", { id: "os-tray-link", text: "⇋", title: "LOCAL" }),
      el("span.os-tray-ico", { id: "os-tray-sync", text: "⬤", title: "SYNC OK" }),
      el("span.os-tray-clock", { id: "os-tray-clock", text: clockText(), title: clockDate() })
    ]));
    if (_saveKind === "fail") paintSave("fail");   // a fresh tray glyph must not read as healthy
    if (EN.cloud && EN.cloud.paint) EN.cloud.paint();   // and the fresh ⇋ shows the cloud link as it is
  }
  /* A rail wider than its scroller (a narrow window, or '98's taskbar) is rebuilt at scroll 0 on
     every render, which can leave the open tab hidden past the gear. Scroll just far enough to show
     it. A rail that fits (and #GRIDroid's list, which never scrolls sideways) is left alone. render()
     calls this after the view is drawn, since a long view brings the page scrollbar that narrows
     the rail. */
  function revealActive() {
    var scroll = document.querySelector("#os-tabs .os-tabs-scroll");
    var act = scroll && scroll.querySelector(".os-tab.active");
    if (!act || scroll.scrollWidth <= scroll.clientWidth + 1) return;
    // the client box, not the border box: '98's taskbar carries a scrollbar inside its right edge
    var sr = scroll.getBoundingClientRect(), ar = act.getBoundingClientRect();
    var left = sr.left + scroll.clientLeft, right = left + scroll.clientWidth;
    if (ar.right > right) scroll.scrollLeft += Math.ceil(ar.right - right);
    else if (ar.left < left) scroll.scrollLeft -= Math.ceil(left - ar.left);
  }

  /* KEEP FOCUS ACROSS A RE-RENDER (C5 of the 28 October creation playtest). A pick re-renders
     the whole view, which used to drop keyboard focus onto <body>: a keyboard or screen-reader
     user lost their place on every click. Before the view is emptied, the focused control is
     remembered by what it IS (tag, type and its label or text, with a leading tick dropped so a
     chip reads the same picked and unpicked), plus which of the matching controls it was, and
     by its child-index path as a fallback. Afterwards the same control is found in the new
     view and focused without scrolling (the scroll is restored above). If the view focused
     something itself while drawing, that choice wins. Only on a same-view repaint. */
  var FOCUSABLE = "button, input, select, textarea, a[href], [tabindex]";
  function focusSig(n) {
    var lab = n.getAttribute("aria-label") || n.getAttribute("placeholder") || n.getAttribute("name") || "";
    if (!lab && /^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName)) {
      var f = n.parentNode && n.parentNode.querySelector ? n.parentNode.querySelector("label") : null;
      lab = f ? f.textContent : "";
    }
    if (!lab) lab = n.textContent || "";
    lab = String(lab).replace(/^[\s✓●○◉]+/, "").replace(/\s+/g, " ").trim().slice(0, 80);
    return n.tagName + "|" + (n.type || "") + "|" + (n.getAttribute("data-step") || "") + "|" + lab;
  }
  function focusMark(view) {
    var a = document.activeElement;
    if (!a || !view || a === view || !view.contains(a)) return null;
    var sig = focusSig(a);
    var same = Array.prototype.filter.call(view.querySelectorAll(FOCUSABLE), function (n) { return focusSig(n) === sig; });
    var path = [], n = a;
    while (n && n !== view) { path.unshift(Array.prototype.indexOf.call(n.parentNode.children, n)); n = n.parentNode; }
    var sel = null;
    try { if (typeof a.selectionStart === "number") sel = [a.selectionStart, a.selectionEnd]; } catch (e) {}
    return { sig: sig, idx: Math.max(0, same.indexOf(a)), path: path, tag: a.tagName, sel: sel };
  }
  function focusRestore(view, keep) {
    if (!keep) return;
    var now = document.activeElement;
    if (now && now !== document.body && view.contains(now)) return;   // the view chose a focus itself
    var same = Array.prototype.filter.call(view.querySelectorAll(FOCUSABLE), function (n) { return focusSig(n) === keep.sig; });
    var target = same[Math.min(keep.idx, same.length - 1)] || null;
    if (!target) {
      var n = view;
      for (var i = 0; n && i < keep.path.length; i++) n = n.children[keep.path[i]];
      if (n && n !== view && n.tagName === keep.tag && n.matches && n.matches(FOCUSABLE)) target = n;
    }
    if (!target || target.disabled) return;
    try { target.focus({ preventScroll: true }); } catch (e) { try { target.focus(); } catch (e2) {} }
    if (keep.sel && typeof target.setSelectionRange === "function") { try { target.setSelectionRange(keep.sel[0], keep.sel[1]); } catch (e3) {} }
  }

  var _lastTab = null;
  var _swipe = null;   // the swipe gesture, when the module is present (see start)
  /* A BUTTON THAT STAYS UNDER THE FINGER. What a press changes can add height above the button (the Body Save
     prompt, a condition banner), and a second tap then lands on whatever moved into its place. pinPress notes
     where the button sits; the renders that follow scroll by however far it moved, so it stays put on screen. */
  var _pin = null;
  function pinPress(node) {
    if (!node || !node.dataset || !node.dataset.pin) return;
    _pin = { key: node.dataset.pin, y: node.getBoundingClientRect().top, until: Date.now() + 800 };
  }
  function applyPin(view) {
    if (!_pin) return;
    if (Date.now() > _pin.until) { _pin = null; return; }
    var key = _pin.key, node = Array.prototype.filter.call(view.querySelectorAll("[data-pin]"), function (b) { return b.dataset.pin === key; })[0];
    if (!node) return;
    var moved = node.getBoundingClientRect().top - _pin.y;
    if (Math.abs(moved) < 1) return;
    for (var p = node.parentElement; p && p !== document.body; p = p.parentElement) {
      var oy = getComputedStyle(p).overflowY;
      if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight) { p.scrollTop += moved; return; }
    }
    EN.ui.scrollByPage(moved);
  }

  /* A LOCKED FREELANCER (7 Nov 2026): one that uses a content pack this device has not loaded
     (js/store.js locks it, js/packs.js loads the pack). Every Freelancer tab opens with the banner
     and the record's pack picks as locked chips, and the sheet is read-only: its fields are disabled
     and its option cards inert. The store refuses any write regardless; this makes the sheet say so.
     The character switcher ([data-ro-keep]) and Manage characters stay live, so the player can open
     another record, export this one or delete it. The Codex edits nothing, so it stays usable. */
  var LOCKED_TEXT = "This Freelancer uses the Freelancer's Companion. Jack in to load it. Until then the sheet is read-only, so nothing on it changes.";
  var LOCKED_CHIP = "COMPANION: LOCKED", LOCKED_TITLE = "Freelancer's Companion content. Jack in to load it.";
  // jacked in without the Play tester role (js/packs.js: unheld): jacking in again is not the answer
  var LOCKED_TEXT_UNHELD = "This Freelancer uses the Freelancer's Companion, which is in playtest for the Play tester role on the Elysium Nights Discord. Until then the sheet is read-only, so nothing on it changes.";
  var LOCKED_TITLE_UNHELD = "Freelancer's Companion content, in playtest. See Settings, // CONTENT.";
  function lockReason() {
    return EN.packs && EN.packs.status && EN.packs.status("EN1101") === "unheld" ? LOCKED_TEXT_UNHELD : LOCKED_TEXT;
  }
  /* VIEW SHEET (campaigns batch 2): another player's Freelancer, from the Campaign tab, in the same
     read-only mode. Fields disabled, option cards inert, and the store refusing writes regardless.
     This view can never be saved, so its Refresh and Back are the only things on it that do anything. */
  function viewBanner() {
    var info = store.viewingInfo() || {}, when = "";
    try { when = info.at ? new Date(info.at).toLocaleString() : ""; } catch (e) {}
    return el("div#locked-banner.locked-banner.view-banner", { role: "status" }, [
      el("p", { text: "Viewing " + (info.player || "a player") + "'s Freelancer. Read-only." }),
      when ? el("p.view-when", { text: "Last saved " + when + "." }) : null,
      info.packs && info.packs.length ? el("p.view-when", { text: "This Freelancer uses the Freelancer's Companion, which this account has not loaded, so those picks may not show." }) : null,
      el("div.row.wrap.view-acts", null, [
        el("button.btn.sm", { type: "button", "data-view": "refresh", onclick: function () { EN.campaigns.refreshView(); } }, "↻ REFRESH"),
        el("button.btn.sm.primary", { type: "button", "data-view": "back", onclick: function () { EN.campaigns.backToCampaign(); } }, "← BACK TO CAMPAIGN")
      ])
    ]);
  }
  function freezeView(view) {
    // everything in the view goes inert except the banner, the switcher, Manage characters, the
    // builder rail (every step can still be read) and the scroll wells (theme.css, #view.en-ro)
    view.classList.add("en-ro");
    Array.prototype.forEach.call(view.querySelectorAll("input, select, textarea, .opt-card"), function (n) {
      if (n.closest(".mgr-card, [data-ro-keep], #locked-banner")) return;
      if (n.classList.contains("opt-card")) n.classList.add("ro"); else n.disabled = true;
    });
  }
  function lockedSheet(view, tabKey) {
    var viewing = !!(tabKey && store.activeIsViewing && store.activeIsViewing());
    var ch = tabKey ? store.active() : null, id = ch && ch.meta && ch.meta.id;
    var isEx = store.activeIsExample && store.activeIsExample();
    view.classList.remove("en-ro");
    view.classList.toggle("en-viewing", viewing);
    if (viewing) {
      view.classList.add("en-locked");
      view.insertBefore(viewBanner(), view.firstChild);
      if (tabKey !== "codex") freezeView(view);   // the Codex edits nothing, as below
      return;
    }
    if (!id || isEx || !store.isLocked || !store.isLocked(id)) { view.classList.remove("en-locked"); return; }
    view.classList.add("en-locked");
    var info = store.lockInfo(id) || { picks: [] };
    var unheld = !!(EN.packs && EN.packs.status && EN.packs.status("EN1101") === "unheld");
    var chips = info.picks.map(function (p) {
      return el("span.locked-pick", { dataset: { lockedPick: p.key } }, [
        document.createTextNode(p.name),
        el("span.chip.locked-chip", { title: unheld ? LOCKED_TITLE_UNHELD : LOCKED_TITLE, text: LOCKED_CHIP })
      ]);
    });
    view.insertBefore(el("div#locked-banner.locked-banner", { role: "status" }, [
      el("p", { text: unheld ? LOCKED_TEXT_UNHELD : LOCKED_TEXT }),
      chips.length ? el("div.locked-picks", null, chips) : null
    ]), view.firstChild);
    if (tabKey === "codex") return;
    freezeView(view);
  }

  function render() {
    // a rebuild under a finger strands its touch (the events keep targeting the removed node),
    // so the gesture is told to snap back first; a no-op unless a drag is in flight
    if (_swipe) _swipe.abort();
    // which campaign's Admin desktop this tab is on: a pick, a jack in or out and a campaign coming or going all end up here
    if (EN.gmStore && EN.gmStore.follow) EN.gmStore.follow();
    // per-character theme: repaint to whatever the active Freelancer selected (no-op if unchanged).
    // In Admin this resolves to the Admin desktop's own device theme instead (see settings.js).
    if (EN.theme && EN.theme.syncToActive) EN.theme.syncToActive();
    /* '98's desktop (js/w98.js): when the program is changing, the window being left keeps a copy of what it showed and
       #view moves into the window of the one being opened, before it is cleared and drawn. A no-op on the other skins. */
    if (EN.w98) { try { EN.w98.beforeRender(); } catch (e) { console.error("The '98 desktop could not change windows", e); } }
    // re-renders empty the view, which momentarily collapses the page and lets
    // the browser clamp scroll to the top, capture and restore the position.
    // Inner scrollable wells (.feature-scroll, .actions-scroll) are rebuilt too, so save theirs as well.
    // The page's scroll is the window's on '98, where the page holds still (EN.ui.scrollPos).
    var spos = EN.ui.scrollPos(), sy = spos.y, sx = spos.x;
    var WELLS = "#view .feature-scroll, #view .actions-scroll, #view [data-keep-scroll]";   // the last is any inner scroller that asks (a #POST thread, say)
    var wells = Array.prototype.map.call(document.querySelectorAll(WELLS), function (w) { return w.scrollTop; });
    var view = document.getElementById("view");
    var keep = focusMark(view);
    if (EN.launch && EN.launch.invalidate) EN.launch.invalidate();   // the rules in force are re-read once per render (data/launch.js)
    renderTabs();
    EN.ui.clear(view);
    var vis = visibleTabs();
    // Same self-healing shape as the tab fallback below, for the same reason:
    // the rail and the dispatch must never disagree. Reachable only if the GM
    // modules vanish while Admin is the current desktop.
    if (!vis.length) { usePortal("freelancer"); vis = visibleTabs(); }
    /* Resolve through the VISIBLE list and fall back, writing LAST[portal] back
       so the rail highlight agrees. Without this, a tab disappearing (GM mode
       toggling off used to do this) throws on `tab.view` and blanks the page
       with the rail still painted. The same hole made gotoTab("nope") throw;
       it was simply unreachable until a tab could disappear. */
    var tab = vis.filter(function (t) { return t.key === LAST[portal]; })[0];
    if (!tab) { tab = vis[0]; LAST[portal] = tab.key; }
    var heldCh = store.active();
    _held = tab.keepOpen && heldCh && heldCh.meta ? { key: tab.key, lid: heldCh.meta.id } : null;
    // the landing stands in for the tab, with the rail put away (css/theme.css html.gm-landing) until a campaign is picked
    var landing = onLanding();
    document.documentElement.classList.toggle("gm-landing", landing);
    if (landing) tab = LANDING;
    // Home stands in for the tab the same way (js/home.js); on '98 the tab draws as usual and the welcome screen covers it
    var home = onHome(), homePage = home && !is98();
    document.documentElement.classList.toggle("home-page", homePage);
    if (homePage) tab = HOME;
    // a GM data file picked on Sysop's DATA page is held only while that page is open
    if (tab.key !== "sysop" && EN.gmSysop && EN.gmSysop.reset) EN.gmSysop.reset();
    if (tab.view) {
      var draw = tab.view;
      // another player's sheet is not a record this device vouched for: a bad one costs the view, not the app
      if (store.activeIsViewing && store.activeIsViewing() && portal === "freelancer") {
        try { draw(view); }
        catch (e) { console.error("This sheet could not be drawn", e); EN.ui.clear(view); view.appendChild(el("div.muted-box", { style: { padding: "40px" }, text: "This sheet could not be drawn." })); }
      } else draw(view);
    }
    else {
      view.appendChild(el("div", null, [
        el("h1", { style: { fontSize: "22px", marginBottom: "6px" }, text: tab.label.toUpperCase() }),
        el("div.muted-box", { style: { marginTop: "20px", padding: "40px" }, html: tab.glyph + " &nbsp; MODULE PENDING<br><br>" + tab.stub })
      ]));
    }
    /* Manage characters opens over whichever Freelancer tab is up (31 Oct 2026), from the settings
       tray or the roster select. #PRINT mounts it itself; every other tab gets it here. */
    if ((portal === "freelancer" || homePage) && tab.key !== "print" && EN.builder && EN.builder.managerOpen && EN.builder.managerOpen())
      view.appendChild(EN.builder.managerPanel());
    lockedSheet(view, portal === "freelancer" && !homePage ? tab.key : null);
    // '98's welcome screen, over the desktop while Home is up; gone the moment it is left
    if (EN.home) { try { if (home && is98()) EN.home.xpShow(); else EN.home.xpHide(); } catch (e) { console.error("The welcome screen could not be drawn", e); } }
    /* '98's desktop (js/w98.js): the windows, the taskbar and the icons, or their removal on another skin. Its own try: a
       desktop that cannot be drawn costs the desktop, not the app. */
    if (EN.w98) { try { EN.w98.chrome(); } catch (e) { console.error("The '98 desktop could not be drawn", e); } }
    /* Classic's status rail (js/rail_shell.js), or its removal where it is not wanted (the Admin desktop, another skin).
       Its own try: a record the rail cannot read costs the rail, not the app. */
    if (EN.deck && EN.deck.shell) { try { EN.deck.shell.chrome(portal); } catch (e) { console.error("The status rail could not be drawn", e); } }
    if (_lastTab === viewKey()) {                          // same view → stay put
      EN.ui.scrollToPos(sx, sy);
      Array.prototype.forEach.call(document.querySelectorAll(WELLS), function (w, i) {
        if (wells[i]) w.scrollTop = wells[i];
      });
    }
    // another program on '98 comes back to where its window was scrolled; a tab switch anywhere else starts at the top
    else if (!(EN.w98 && EN.w98.restoreScroll())) EN.ui.scrollToPos(0, 0);
    if (_lastTab === viewKey()) focusRestore(view, keep);
    applyPin(view);
    _lastTab = viewKey();
    paintActiveName();
    if (portal === "admin" && EN.campaigns && EN.campaigns.checkMove) EN.campaigns.checkMove();
    revealActive();
    /* Currency marks, last, once the view is fully built. A NO-OP on any device whose fonts
       carry U+1D4A2 and U+25CE, which is the common case and costs one cached measurement;
       on devices that lack them it walks the freshly-rendered text and swaps the tofu box
       for a readable letter. Runs here rather than inside el() because most of these marks
       arrive as catalog PROSE, never passing through a builder at all. */
    if (EN.ui.substituteCurrencyGlyphs) EN.ui.substituteCurrencyGlyphs(document.getElementById("os") || document.body);
  }

  /* The top bar's record slot: the loaded Freelancer on the player side, the live encounter on
     the GM side, since Admin is not about a character. Written as spans rather than one string
     because #GRIDroid gives the slot a whole strip and wants a label and the class beside the
     name, while every other skin shows the name alone and hides the rest in CSS. */
  function paintActiveName() {
    var node = document.getElementById("active-name");
    if (!node) return;
    // a campaign picker with the focus is left alone: redrawing it under an open menu would close the menu
    var held = portal === "admin" ? node.querySelector('[data-gm="crew-pick"]') : null;
    if (held && document.activeElement === held) return;
    EN.ui.clear(node);
    if (portal === "admin") {
      var enc = null;
      try { enc = EN.gmStore && EN.gmStore.get && EN.gmStore.get().encounter; } catch (e) {}
      // whose desktop this is, once there is more than one it could be. After the round: a narrow bar cuts off the end, and the Table has the name
      var deskName = "";
      try {
        var here = EN.gmStore && EN.gmStore.desk ? EN.gmStore.desk() : null;
        if (here) deskName = here.name;
        else if (EN.campaigns && EN.campaigns.running && EN.campaigns.running().length) deskName = "No campaign";
      } catch (e) {}
      /* The campaign picker, here so it reads on every Admin tab (it sat above the Table's fight). It is the
         tab's one picker; with no campaign to pick, or the Gizmo fence up, the old name stands instead. A
         select that has focus is left alone: a render under a menu that is open would close it. */
      var pickSel = null;
      try { pickSel = EN.gmView && EN.gmView.deskSelect ? EN.gmView.deskSelect() : null; } catch (e) { pickSel = null; }
      node.appendChild(el("span.an-name", { dataset: { gm: "desk-name" }, text: ((enc && enc.round > 0) ? ("ROUND " + enc.round) : "NO ENCOUNTER") + (deskName && !pickSel ? " · " + deskName.toUpperCase() : "") }));
      if (pickSel) node.appendChild(el("span.an-desk", null, [pickSel]));
      return;
    }
    var ch = store.active();
    if (!ch) { node.appendChild(el("span.an-name", { text: "NO FREELANCER LOADED" })); return; }
    node.appendChild(el("span.an-role", { text: "Active Record:" }));
    node.appendChild(el("span.an-name", { text: (ch.name || "UNNAMED FREELANCER").toUpperCase() }));
    var meta = "";
    try {
      var d = EN.engine.derive(ch);
      var cls = (d.classInfo && d.classInfo.name) || "";
      var sub = (d.subclassInfo && d.subclassInfo.name) || "";
      meta = cls ? (cls + (sub ? " / " + sub : "")) : "";
    } catch (e) {}
    if (meta) node.appendChild(el("span.an-meta", EN.classIdentity.has(ch.class) ? { dataset: { cls: ch.class } } : null, [EN.classIdentity.mark(ch.class), document.createTextNode(meta)].filter(Boolean)));
    // the opt-in Edit freely switch (builder.js), flagged where a GM reviewing the record sees it
    if (ch.editFreely === true) node.appendChild(el("span.an-flag.edit-freely", { title: "Edit freely is on: this character's Talents and Lineage Evolutions can change at any time, outside the one retrain per level", text: "EDIT FREELY" }));
    /* #PRINT's own roster switcher, so the record can be swapped from whatever tab is open. Only
       #GRIDroid shows it (the strip has the room); the other skins keep the plain name above and
       hide this in CSS. Rebuilt with the rest of the slot on every render, which is why the name
       field's live sync writes to .an-name directly rather than repainting through here. */
    if (EN.builder && EN.builder.switcherSelect) {
      node.appendChild(el("span.an-pick", null, [EN.builder.switcherSelect(ch)]));
      fitRecordPick();
    }
  }

  /* A select sizes itself to its WIDEST option, so left to itself the header's switcher fills the
     strip and strands its arrow at the far edge, nowhere near the name it belongs to. The strip is
     monospace and the control's tracking is zeroed, so the selected label measures exactly its own
     length in ch; sizing to that packs the row left with no measuring pass. The stylesheet still
     caps the width, so a record too long for the strip shrinks and ellipsizes instead of wrapping. */
  function fitRecordPick() {
    var sel = document.querySelector("#active-name select");
    var opt = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex] : null;
    if (opt) sel.style.width = "calc(" + opt.text.length + "ch + 14px)";
  }

  /* save indicator pulse */
  /* The save readout, in the top bar and as the tray's ⬤ on a skin with a taskbar. It reports
     the WRITE, not the edit: an edit only ever flashes it, and the store's own save watcher
     below settles it to what actually happened. A failure is sticky, because the record on this
     device really is behind until a later write lands. */
  var _saveKind = "ok";                                 // "ok" | "saving" | "fail"
  var SAVE_FAIL_TIP = "This device refused the write, so changes since then are NOT stored here. Export the record from #PRINT to keep them.";
  function paintSave(kind) {
    var s = document.getElementById("save-state");
    var g = document.getElementById("os-tray-sync");   // the tray's ⬤, which IS SYNC OK on a skin with a taskbar
    if (!s && !g) return;
    var txt = kind === "saving" ? "SYNC…" : kind === "fail" ? "NOT SAVED" : "SYNC OK";
    var col = kind === "saving" ? "var(--warn)" : kind === "fail" ? "var(--danger)" : "var(--success)";
    var tip = kind === "fail" ? SAVE_FAIL_TIP : txt;
    if (s) { s.textContent = txt; s.style.color = col; s.title = tip; }
    // on a good save the glyph's inline color is CLEARED rather than set, so it falls back to
    // the skin's own rule and keeps its pulse; a warning has to override that rule to be seen
    if (g) { g.title = tip; g.style.color = kind === "ok" ? "" : col; }
  }
  function flashSave() {
    paintSave("saving");
    clearTimeout(flashSave._t);
    // settle to whatever the last write reported, NOT to success: an immediate write has
    // already landed and reported by the time this runs, and a debounced one reports right after
    flashSave._t = setTimeout(function () { paintSave(_saveKind); }, 300);
  }

  /* clock. '98's taskbar shows it the way that taskbar did, hours and minutes on a twelve-hour clock, with the date on hover. */
  function clockText() {
    var d = new Date();
    if (document.documentElement.classList.contains("skin-98")) {
      var h = d.getHours();
      return (h % 12 || 12) + ":" + String(d.getMinutes()).padStart(2, "0") + " " + (h < 12 ? "AM" : "PM");
    }
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") + ":" + String(d.getSeconds()).padStart(2, "0");
  }
  function clockDate() { try { return new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" }); } catch (e) { return ""; } }
  function tickClock() {
    var t = clockText();
    // the top bar has no clock on any skin (31 Oct 2026); the '98 taskbar clock is the only one
    var tray = document.getElementById("os-tray-clock");
    if (tray && tray.textContent !== t) { tray.textContent = t; tray.title = clockDate(); }
  }

  /* boot sequence */
  function boot() {
    var lines = [
      "init grid.kernel ……… <b>OK</b>",
      "mount smartdeck.fs ……… <b>OK</b>",
      "load ruleset elysium_nights ……… <b>OK</b>",
      "spin flow.reservoir ……… <b>OK</b>",
      "auth freelancer credentials ……… <b>OK</b>",
      "decrypt local roster ……… <b>OK</b>"
    ];
    var box = document.getElementById("boot-lines");
    var i = 0;
    function step() {
      if (i < lines.length) {
        box.innerHTML += "&gt; " + lines[i] + "<br>";
        i++; setTimeout(step, 150 + Math.floor((i % 3) * 40));
      } else {
        box.innerHTML += '<span class="cyan">&gt; smartdeck online.</span> <span class="cursor"></span>';
        setTimeout(finish, 420);
      }
    }
    /* One visit per load, on this device only. Six digits with leading zeros because that is the
       shape every counter GIF had, and it rolls over rather than growing a seventh, which is also
       what they did. Wrapped in try/catch like every other storage read here: a blocked
       localStorage should cost the counter, not the boot. */
    function countVisit() {
      var n = 0;
      try {
        n = (parseInt(localStorage.getItem("en_visits_v1"), 10) || 0) + 1;
        localStorage.setItem("en_visits_v1", String(n));
      } catch (e) { n = 1; }
      var box = document.getElementById("wc-digits");
      if (!box) return;
      var s = String(n % 1000000);
      while (s.length < 6) s = "0" + s;
      EN.ui.clear(box);
      s.split("").forEach(function (d) { box.appendChild(EN.ui.el("span.wc-d", { text: d })); });
    }
    function finish() {
      countVisit();
      var reveal = function () {
        var b = document.getElementById("boot");
        b.classList.add("hide");
        document.getElementById("os").style.display = "flex";
        setTimeout(function () { b.style.display = "none"; }, 520);
        if (EN.w98 && EN.w98.booted) EN.w98.booted();   // '98's start-up chord
      };
      /* After the login card: which desktop. Coming through the card answers
         "freelancer". A load that skips the card answers with no profile, so
         this falls back to the remembered desktop (only ?portal=admin, a
         testing switch, names one). Set the portal FIRST, then reveal, so the render inside setPortal happens
         while #os is still display:none and any repaint is invisible. The
         settings tray's // WORKSPACE buttons are the way across. */
      // Home first, on a new tab or a lost place (homeAtBoot); decided after the desktop, since a lost place is a Freelancer one
      var land = function (p) { usePortal(p || portal); if (homeAtBoot()) _home = true; render(); reveal(); recoveryNotice(); if (EN.campaigns && EN.campaigns.landed) EN.campaigns.landed(); };
      if (EN.gate && EN.gate.require) EN.gate.require(land); else land(portal);
    }
    step();
  }

  /* RECORDS THAT NEED ATTENTION (A4, 28 October 2026 handoff). store.load() never drops a
     record any more: one it cannot load is set aside whole, and one that was in the last
     session's roster but is gone now (lost outside the app) is held in the backup. Either way
     the player is told on the way in and chooses for each one: put it back, save its raw JSON,
     or let it go. LATER hides the notice until the next load; nothing is decided for them. */
  var _recovLater = false;
  function recoveryNotice() {
    if (_recovLater || !store.setAsideList || document.getElementById("recov")) return;
    var aside = store.setAsideList(), missing = store.missingList();
    if (!aside.length && !missing.length) return;
    var el = EN.ui.el;
    function close() { var o = document.getElementById("recov"); if (o) o.parentNode.removeChild(o); }
    function exportRaw(r) {
      var body = typeof r.raw === "string" ? r.raw : JSON.stringify(r.raw, null, 2);
      var blob = new Blob([body], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = String(r.name || "record").replace(/[^\w]+/g, "_") + "_raw.json";
      document.body.appendChild(a); a.click(); a.parentNode.removeChild(a);
      if (EN.w98 && EN.w98.moment) EN.w98.moment("file", { dir: "out" });
    }
    function row(r, kind) {
      var msg = el("p.help", { style: { margin: "4px 0 0", color: "var(--danger)" } });
      var armed = false, discard = el("button.btn.sm.danger", { onclick: function () {
        if (!armed) { armed = true; discard.textContent = "LET IT GO?"; discard.classList.add("primary"); return; }
        store.discardRecord(r.id); close(); recoveryNotice();
      } }, "✕ DISCARD");
      return el("div.mgr-row", { dataset: { recov: r.id }, style: { display: "block" } }, [
        el("div", null, [el("b", { text: r.name }), r.level != null ? el("span.mono", { style: { color: "var(--text3)", marginLeft: "8px" }, text: "L" + r.level }) : null]),
        el("p.help", { style: { margin: "2px 0 6px" }, text: kind === "aside"
          ? "Could not be loaded" + (r.error ? ": " + r.error : ".") + " It is kept exactly as it was saved."
          : "Was in this browser's roster last session and is missing now. Nothing deleted it through the app." }),
        el("div.row.wrap", { style: { gap: "6px" } }, [
          el("button.btn.sm" + (kind === "missing" ? ".primary" : ""), { dataset: { recovAct: "restore" }, onclick: function () {
            var res = store.restoreRecord(r.id);
            if (res.ok) { EN.ui.toast("Restored " + r.name + "."); close(); recoveryNotice(); render(); }
            else msg.textContent = "Still can't load it (" + res.error + "). Export the raw JSON and send it in.";
          } }, "↺ RESTORE"),
          el("button.btn.sm", { dataset: { recovAct: "export" }, onclick: function () { exportRaw(r); } }, "⤓ EXPORT RAW JSON"),
          discard
        ]),
        msg
      ]);
    }
    var n = aside.length + missing.length, rows = [];
    if (missing.length) rows.push(el("div.mgr-sect", null, [document.createTextNode("Missing since last session (" + missing.length + ")"), el("span.line")]));
    missing.forEach(function (r) { rows.push(row(r, "missing")); });
    if (aside.length) rows.push(el("div.mgr-sect", null, [document.createTextNode("Couldn't be loaded (" + aside.length + ")"), el("span.line")]));
    aside.forEach(function (r) { rows.push(row(r, "aside")); });
    var card = el("div.mgr-card", { role: "dialog", "aria-modal": "true", "aria-labelledby": "recov-title" }, [
      el("div.mgr-head", null, [el("h3", { id: "recov-title", text: n === 1 ? "1 record needs attention" : n + " records need attention" }),
        el("button.btn.sm.ghost", { style: { marginLeft: "auto" }, title: "Decide later. This shows again next time the app loads.",
          onclick: function () { _recovLater = true; close(); } }, "LATER")]),
      el("div.mgr-list", null, [
        el("p.help", { style: { margin: "8px 0 4px" }, text: "Nothing has been deleted. Restore puts a record back in On File; Export saves its raw JSON so it can be imported or sent in for repair." })
      ].concat(rows))
    ]);
    document.body.appendChild(el("div#recov", null, [card]));
  }

  function start() {
    store.load();
    // after store.load, always: the crew prune needs the roster to tell a live
    // charId from a dead one, and running first would drop every crew entry
    if (EN.gmStore && EN.gmStore.load) EN.gmStore.load();
    // Resolve the remembered desktop BEFORE the first render, so a returning
    // user's first paint is already correct rather than a Freelancer flash.
    // validated the same way usePortal validates, in case Admin was saved
    // while the GM modules were present and they are gone now.
    var sp = storedPortal();
    if (sp) portal = (sp === "admin" && hasAdmin()) ? "admin" : "freelancer";
    // Any non-silent store change re-renders the active view. (Text fields use
    // silent updates, so typing never triggers a disruptive re-render.)
    // render FIRST, then flash: render rebuilds the rail, and the tray's sync
    // glyph lives in it, so a flash applied before the rebuild would be thrown
    // away with the old rail a moment later (the top bar's readout is static
    // HTML and never noticed the difference)
    store.on(function () { render(); flashSave(); });
    /* Another tab saved something on the Admin desktop this tab is on (js/gmstore.js). A tab nobody is
       looking at repaints when it is looked at, and one with a field in use repaints once the field is
       left: a redraw under a caret costs the typing, and one under a blur swallows the click that caused
       it (F19). Memory is already up to date either way, so a click on what is drawn acts on the news. */
    if (EN.gmStore && EN.gmStore.onHeard) {
      var heldPaint = false;
      var gmHeard = function () {
        if (portal !== "admin") { heldPaint = false; return; }
        var a = document.activeElement, view = document.getElementById("view");
        var typing = !!a && !!view && view.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
        if (document.hidden || typing) { heldPaint = true; return; }
        heldPaint = false;
        render();
      };
      EN.gmStore.onHeard(gmHeard);
      document.addEventListener("visibilitychange", function () { if (!document.hidden && heldPaint) gmHeard(); });
      document.addEventListener("focusout", function () { if (heldPaint) setTimeout(function () { if (heldPaint) gmHeard(); }, 200); });
    }
    /* The one place that knows whether the record is really on this device. It also has to
       out-live a re-render, which rebuilds the tray glyph from scratch, so renderTabs repaints
       a failure after appending it. */
    store.onSave(function (ok) {
      var was = _saveKind;
      _saveKind = ok ? "ok" : "fail";
      clearTimeout(flashSave._t);
      paintSave(_saveKind);
      if (!ok && was !== "fail") EN.ui.toast("NOT SAVED. This device refused the write; export the record from #PRINT to keep your changes.");
      if (ok && was === "fail") EN.ui.toast("Saved. This device is storing the record again.");
    });
    renderTabs();
    render();
    // the #GRIDOS logo opens Home (js/home.js), on every skin that shows it
    var logo = document.querySelector(".os-logo");
    if (logo && EN.home) {
      logo.classList.add("os-logo-home");
      logo.setAttribute("role", "button"); logo.setAttribute("tabindex", "0"); logo.setAttribute("title", "Home");
      logo.addEventListener("click", goHome);
      logo.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goHome(); } });
    }
    // from here on a content pack that loads or leaves (js/packs.js) redraws the app
    if (EN.packs && EN.packs.ready) EN.packs.ready();
    // campaigns (js/campaigns.js) listen for who is jacked in, so they start first
    if (EN.campaigns && EN.campaigns.start) EN.campaigns.start();
    // cloud saves (js/cloud.js): the Jack in control, and the sync while a player is jacked in
    if (EN.cloud && EN.cloud.start) EN.cloud.start();
    tickClock(); setInterval(tickClock, 1000);
    /* Swipe between tabs, on the phone skin only: its rail is folded to the app you are in,
       so a swipe is the way between tabs there. enabled() is the SAME test that folds the
       rail, so the two can never disagree, and it refuses while the list is unfolded. #view
       is the container because render() replaces its children and never the node, which is
       the one thing swipe.js requires of it, and render() tells the gesture when it does so
       (see _swipe.abort there). The module itself refuses a drag that starts inside anything
       position:fixed, which covers the roll trays, the rest sheets and the roster manager,
       overlays a translated #view would otherwise carry off with it; the exclude adds the rest
       buttons themselves and the Freelancer dashboard's layout-edit drag handle. A committed
       swipe runs the tab's onSelect exactly as a rail tap does, so swiping into #PRINT lands
       on Advance like tapping it, and closes any rest popover first, since the claimed drag
       swallows the click the popovers' own closer listens for. */
    if (EN.swipe) _swipe = EN.swipe.create({
      container: document.getElementById("view"),
      order: tabOrder,
      current: function () { return LAST[portal]; },
      onChange: function (k) {
        if (EN.combatView && EN.combatView.closePops) EN.combatView.closePops();
        if (EN.inventoryView && EN.inventoryView.closePops) EN.inventoryView.closePops();
        var t = TABS.filter(function (x) { return x.key === k; })[0];
        if (t && t.onSelect) t.onSelect();
        EN.app.gotoTab(k);
      },
      label: tabLabel,
      enabled: function () { var c = document.documentElement.classList; return c.contains("skin-droid") && !c.contains("rail-open") && !onHome(); },
      exclude: "input, textarea, select, [contenteditable], [data-no-swipe], .drag-handle, .pop-anchor"
    });
    boot();
  }

  return {
    start: start, render: render, pinPress: pinPress, recoveryNotice: recoveryNotice,
    paintActiveName: paintActiveName, fitRecordPick: fitRecordPick,   // #PRINT repaints the banner as the name is typed
    activeTab: function () { return LAST[portal]; },
    tabOrder: tabOrder,
    // a tab's own icon (the rail's search box, the badge, Settings), and whether the open record is filed
    tabIcon: function (k) { var t = tabByKey(k); return (t && t.icon) || ""; },
    registered: registered,
    // whether a tab is there for this record right now (#POST, Flow and #GRID come and go)
    tabShown: function (k) { return visibleTabs().some(function (t) { return t.key === k; }); },
    /* The tabs this desktop has right now as '98's programs (js/w98.js draws an icon and a window for each), #PRINT
       included. An unfiled record has #PRINT alone, as the rail does. */
    programs: function () {
      var lone = portal === "freelancer" && !registered();
      return visibleTabs().filter(function (t) { return !lone || t.key === "print"; }).map(function (t) {
        return { key: t.key, label: t.label, glyph: t.glyph, icon: t.icon || "", sub: t.sub || "",
                 subs: (t.subs || []).map(function (s) { return { key: s.key, label: s.label }; }) };
      });
    },
    // open a tab the way a press on the rail does: its onSelect (#PRINT lands on Advance), then the tab
    openProgram: function (k) {
      var t = tabByKey(k);
      if (t && t.onSelect && t.portal === portal) t.onSelect();
      EN.app.gotoTab(k);
    },
    /* Resolves the key's own portal rather than assuming the caller's, so
       every existing caller (all of which name a Freelancer tab today) stays
       correct with zero edits, and the function can never strand the app on
       an unknown key. */
    gotoTab: function (k, sub) {
      foldRail();
      // a key that folded into another tab goes to that tab, on the sub-tab it became (see ALIAS)
      if (Object.prototype.hasOwnProperty.call(ALIAS, k)) { if (!sub) sub = ALIAS[k][1]; k = ALIAS[k][0]; }
      var t = TABS.filter(function (x) { return x.key === k; })[0];
      if (!t) return;
      _landing = false;   // a way to a tab is a way past the landing
      if (_home) homeOff();   // and past Home
      usePortal(t.portal);
      // the fence said no: stay on this desktop rather than file an Admin tab under Freelancer
      if (portal === t.portal) { LAST[portal] = k; if (sub) setSub(k, sub); }
      render();
    },
    subTab: subTab,
    setSub: setSub,
    portal: function () { return portal; },
    enterAdmin: enterAdmin, leaveLanding: leaveLanding, onLanding: onLanding,
    // Home (js/home.js): open it, leave it, whether it is up, and the Freelancer tab CONTINUE goes back to
    goHome: goHome, leaveHome: leaveHome, onHome: onHome, tabLabel: tabLabel,
    homeReturnTab: function () { return registered() ? LAST.freelancer : "print"; },
    setPortal: setPortal,
    hasAdmin: hasAdmin,
    lockReason: lockReason
  };
})();

document.addEventListener("DOMContentLoaded", EN.app.start);
