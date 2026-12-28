# DESIGN

The colours date from 2026-12-28, the layout from 2026-12-23. The reasons are in `docs/MEMORY.md`.

## Colours
Defined in `tailwind.config.ts` and repeated in `public/remote/base.css`. Change both. No purple, violet or magenta in the interface (user, 2026-12-28); `tests/unit/design-colors.test.ts` checks this and the text contrast.

| Role | Colour | Use |
| --- | --- | --- |
| Background | ocean slate `#0a1118` to `#1d2e3c` | page, panels, cards |
| Main action | aqua `#22d0ea` with dark text `#05202a` | the next thing to press. Never white text on aqua |
| Selected | deep teal `#14708c` | the open page in the menu |
| Live or destructive | red `#d92d3c` | "On air", Start service, Go Live, Delete |
| Ready | green `#5edcb0` | a small status only, never a button |
| Warning | orange `#ffb98f` on a tint | projector off, screen black, text hidden |
| Text | `#f4fafc`, `#c3d3dd`, `#9bb0be` | main, secondary, faint |

Each section keeps one colour on its Dashboard tile (`pane`) and its menu icon (`icon`): songs aqua, Bible emerald, presentations coral, media blue, services amber.

## Logo
A man kneeling in prayer in front of a golden light, on an ocean tile. The shapes and colours are in `scripts/generate-icon.mjs`, which writes the Windows icon and the logo in the menu. Change it there, not in the image files.

## Rules
- Text contrast is at least 4.5:1, and no text is smaller than 12 px.
- Buttons are at least 40 px high, or 34 px for small ones.
- Never show a state by colour alone. Add a word: "On air", "Projector is off".
- Sentence case for labels and buttons. No all-caps.
- One aqua main button in each area.
- Say what a button does: "Next slide", "Hide text", "Turn on projector".
- While a dialog is open, Esc and Space belong to the dialog. Only the keys of a presenter clicker (arrows, Page Up, Page Down) still change slides.
- An error says what went wrong and what to do next. An empty screen offers the first step.
- Animations stop when Windows asks for reduced motion.

## Layout
- The Dashboard starts with the projector status, then "What do you want to show?" with four large tiles.
- Left: navigation. Middle: the work. Right: the live panel, on every screen, so the operator can always change slides.
- The smallest window is 1180 x 720. Every screen must work at that size.
- In windows narrower than 1400 px, the presentation editor and Themes page put the settings under the preview.

- The live panel shows **Next item** with the title of the next service item once a service has started. It is a plain button, because **Next slide** is the aqua one there.

## Projected slides
Slide themes (`shared/themes.ts`) are separate from the interface. Changing the interface must not change what the congregation sees.

The operator picks the background behind the slides with **Change background** in the Live screen panel. Pictures and videos are darkened by 35% at first so that white words stay readable; the operator can set 0 to 80%. Nothing reaches the projector until **Use this background** is pressed.
