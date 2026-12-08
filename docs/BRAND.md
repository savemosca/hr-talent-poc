# TalentFlow brand direction

This is a working identity for the proof of concept, not an official corporate identity. It uses no company logos. Have it checked by the company's communication team before wider use.

## Positioning

TalentFlow helps HR and production managers have better-informed conversations about skills and development. The product should feel clear, credible and human. Its visual language must make assessments understandable without implying that a score determines a person's future.

## Expression

- **Name:** TalentFlow, written as one word, capital T and F in prose.
- **Icon:** an original symbol taken from the talent matrix: two axes, the highlighted upper-right area and two dots for growth. The source is `assets/icons/icon.svg`; the other files in that folder are rendered from it, with simplified 16 and 32 px versions in `favicon.ico`. No company logos are used.
- **Voice:** direct, respectful, supportive and specific. Describe observations and development actions; avoid labels that imply a final hiring or promotion decision.
- **Typography:** Runda is used only where it is already installed on the computer; it is proprietary and is not bundled. Otherwise Helvetica Neue, Helvetica or Arial. Page headings are light with slightly tight spacing; body text uses normal sentence case. Informational text is at least 10 px (most at 11 px or more). Text in the main views was measured at a contrast of at least 4.5:1 in both themes, excluding text inside charts.

## Color roles

| Role | Light | Dark | Use |
|---|---|---|---|
| Midnight | `#121F33` | `#121F33` | Header and main text; cards in the dark theme |
| Energy | `#336EE5` | `#6B9BFF` | Primary actions, current assessment, matrix dots |
| Sky | `#ADCEFF` | `#ADCEFF` | Selection halo; links and actions in the dark theme |
| Page background | `#EFF0F4` | `#0A1321` | Quiet canvas |
| Secondary text | `#505562` | `#B3BCCB` | Labels and notes |
| Link text | `#2A5FD0` | `#ADCEFF` | Slightly darker than Energy, for legibility on grey |
| Initial assessment | `#505562` | `#EFF0F4` | Dashed radar series and starting marks |
| Notice | `#F5C518` | `#F5C518` | Thin edge on notices only |

All colours are defined as variables at the top of `style.css`. When the matrix shows several roles, dots use a separate colour-blind-safe palette; with one role they are Energy. Color never carries the meaning alone: series have names and numeric values, and the matrix has text and axis labels. The interface provides light and dark appearances and honors reduced-motion preferences.

## Shapes

Controls, labels and inner panels have 5px corners (`--radius`), cards 8px (`--radius-card`); people photos and matrix dots are round. Buttons and selectors are 40px high with 13px text. Status information is plain text, so that only controls look clickable.

## Motion

Motion explains something or is left out. Charts move from the initial to the current assessment (about 0.9 s), a photo moves from the list to the profile to keep the context, and dots fade in when a filter adds them. Interactive targets never move under the pointer, the final state never depends on the animation, and reduced-motion preferences disable it.

## Applying the identity

Use neutral surfaces for dense information, Energy for interactive or selected elements, and yellow only for notices. Avoid using a bright accent as a blanket background. Prefer a clear heading and readable data over decoration. Employee-supplied content remains in its original language; interface copy is available in Italian and English.

Before production use, validate the identity with representative HR and production users, review color contrast and accessibility across target devices, and check the name and mark with the relevant company stakeholders.
