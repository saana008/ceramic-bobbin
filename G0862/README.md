# G0862 — Neon Beat: Ceramic Bobbin Kiln

A 2D HTML5 Canvas rhythm and seam-winding game set in a ceramic bobbin kiln workshop.

## Controls

| Input | Action |
| --- | --- |
| `D`, `F`, `J`, `K` or **Tap/Click Lane** | Hit falling rhythm notes at the hit line |
| `Space` or **Tap/Click Bobbin Object** | Wind thread along the next seam |
| `M` or **Sound: ON / OFF** | Toggle Web Audio cues |
| `R`, `Enter`, or **Retry** | Instant clean reset of the current level |
| **Level 2 / Level 1** | Switch between Level 1 and Level 2 |

## Gameplay

- **Level 1**: Wind all 3 seams in order (`top-node` → `spindle-thread` → `bottom-node`) while managing your `10` spool units and hitting falling rhythm notes.
- **Level 2**: Adds moving cracks, a rotating spotlight with limited visibility, and a timed thermal crack hazard (`warning` → `active` → `recovery`). Winding is only allowed when the target seam is illuminated by the spotlight, clear of moving cracks, and not in the `active` thermal hazard phase.
- **Accessibility**: Respects `prefers-reduced-motion: reduce` by disabling decorative ember flicker and winding pulse animations.

## Running Locally

Open `index.html` directly in any modern web browser.
