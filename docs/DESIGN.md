# DESIGN

The look dates from 2026-12-23. The reasons are in `docs/MEMORY.md`.

## Colours
Defined in `tailwind.config.ts` and repeated in `public/remote/base.css`. Change both.

| Role | Colour | Use |
| --- | --- | --- |
| Background | plum `#170f20` to `#37274b` | page, panels, cards |
| Main action | gold `#f5b930` with dark text `#23142f` | the next thing to press. Never white text on gold |
| Selected | violet `#6b46b0` | the open page in the menu |
| Live or destructive | red `#d92d3c` | "On air", Start service, Go Live, Delete |
| Ready | green `#5edcb0` | a small status only, never a button |
| Warning | orange `#ffb98f` on a tint | projector off, screen black, text hidden |
| Text | `#f9f5fd`, `#d2c6e0`, `#b5a5c9` | main, secondary, faint |

Each section keeps one colour on its Dashboard tile (`pane`) and its menu icon (`icon`): songs gold, Bible teal, presentations violet, media blue, services pink.

## Logo
A man kneeling in prayer in front of a golden light, on a plum tile. The shapes and colours are in `scripts/generate-icon.mjs`, which writes the Windows icon and the logo in the menu. Change it there, not in the image files.

## Rules
- Text contrast is at least 4.5:1, and no text is smaller than 12 px.
- Buttons are at least 40 px high, or 34 px for small ones.
- Never show a state by colour alone. Add a word: "On air", "Projector is off".
- Sentence case for labels and buttons. No all-caps.
- One gold main button in each area.
- Say what a button does: "Next slide", "Hide text", "Turn on projector".
- While a dialog is open, Esc and Space belong to the dialog. Only the keys of a presenter clicker (arrows, Page Up, Page Down) still change slides.
- An error says what went wrong and what to do next. An empty screen offers the first step.
- Animations stop when Windows asks for reduced motion.

## Layout
- The Dashboard starts with the projector status, then "What do you want to show?" with four large tiles.
- Left: navigation. Middle: the work. Right: the live panel, on every screen, so the operator can always change slides.
- The smallest window is 1180 x 720. Every screen must work at that size.
- In windows narrower than 1400 px, the presentation editor and Themes page put the settings under the preview.

- The live panel shows **Next item** with the title of the next service item once a service has started. It is a plain button, because **Next slide** is the gold one there.

## Projected slides
Slide themes (`shared/themes.ts`) are separate from the interface. Changing the interface must not change what the congregation sees.

The operator picks the background behind the slides with **Change background** in the Live screen panel. Pictures and videos are darkened by 35% at first so that white words stay readable; the operator can set 0 to 80%. Nothing reaches the projector until **Use this background** is pressed.
