# #GRIDOS '98 wallpapers and screen savers: art handoff

**Date:** 23 Nov 2026
**For:** the art team
**Scope:** new desktop wallpapers and screen savers for the #GRIDOS '98 skin. Nothing else.

## Standing rules

- Original art only: no real logos, brand names, wordmarks or font files.
- No copies of famous real screen savers or desktops. An original idea in the spirit of the era is welcome.
- No em or en dashes in any name or text that shows in the app.

## Wallpapers

There are two kinds. Each new one also needs a **display name** for the picker, for example "GRID by Night".

### 1. Photo wallpapers

Like "Rolling Hill, Sector 7" or "GRID by Night".

| File | Size | Format | Target weight |
|---|---|---|---|
| `<name>.jpg` | 1672 x 941 px (16:9) | JPEG | about 200 to 400 KB |
| `<name>.thumb.jpg` | 360 x 203 px | JPEG | about 10 to 20 KB |

- Use the same lowercase, hyphenated `<name>` for both files, for example `grid-by-night.jpg` and `grid-by-night.thumb.jpg`.
- The thumbnail is the whole picture, scaled down. It is the card in the wallpaper picker.

**How the desktop shows it:**

- **Cropping.** The picture is stretched to cover the screen. Any screen of another shape crops it at the edges. A phone held upright crops a lot from the sides, so keep the subject near the middle.
- **Desktop icons.** A column of icons with white labels runs down the left side (two columns on the Admin desktop). Labels get a dark shadow, but very bright or busy art behind them still hurts. Keep the left edge calm.
- **The taskbar.** A grey bar covers the bottom: 28 px on a computer, 46 px on a phone.
- **Gizmo.** He stands low on the right, just above the taskbar.
- **Windows.** Program windows open over the middle and often cover most of the picture. The edges and corners are what players see most.

### 2. Tile wallpapers

Like "Stars and Magic" or "Blue Skies": a small pattern repeated across the whole screen, the way desktops of the era looked.

- **Format:** one square SVG. Today's tiles are 64 x 64 px.
- **Seamless:** it must meet itself at every edge, left to right and top to bottom, with no visible seam.
- **Self-contained:** flat shapes and colors only. No embedded images, fonts or scripts.
- **No thumbnail needed.** The tile is its own thumbnail. The picker shows it repeated at its true size.

## Screen savers

A screen saver fills the whole screen after a few quiet minutes, and wakes on any key, click or touch. Today there is one: the #GRIDOS mark bouncing around a black screen, changing color at each wall. Each new one needs a **display name** for the picker, plus one of these:

1. **An animated SVG that loops (preferred).** Made the same way as Gizmo's animations: self-contained, CSS animation inside the SVG, a seamless loop. Say whether it should be shown full screen, centered on black, or drifting around the screen.
2. **A still image and how it moves.** An SVG is best; a PNG works. Tell us the motion: drift and bounce off the edges, float across, or tile and scroll.
3. **A written idea for something drawn in code.** For example, a starfield or rain over a skyline. Describe the look, the colors, the speed and what changes over time.

**Things to plan for:**

- **Any screen size,** from a wide monitor to an upright phone. Leave room for the art to sit on black, or design it to tile or scale.
- **Reduced motion.** For players whose device asks for less motion, the screen saver holds still. Tell us which frame or pose that should be.
- **Long viewing.** It may run for a long time. Avoid fast flashing and large areas of bright white.

## What to send

| Item | Send |
|---|---|
| Photo wallpaper | Both JPEGs and the display name |
| Tile wallpaper | The SVG and the display name |
| Screen saver | The SVG or image (or the written idea), how it moves, the reduced-motion frame, and the display name |

The app team will add them to the picker and check them on a computer and a phone.
