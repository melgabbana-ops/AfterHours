# AFTER HOURS layout repair and completion plan

**Priority:** finish and stabilize the existing app before adding more feature surface.

## Confirmed repository findings

- The app currently imports six global/screen-level stylesheets in sequence from `src/main.tsx`.
- `src/styles.css` is approximately 411 KB and `src/approved-cinematic.css` approximately 141 KB. The reference home/pages and tablet styles add further override layers.
- The base stylesheet, approved cinematic layer, reference page layer and tablet layer all contain broad selectors and overlapping responsive rules. This makes the final appearance difficult to reason about and creates a high regression risk when one screen is adjusted.
- The app already has dedicated screens for Home, Game Selection, Consent, Experience, Aftercare, Profile, Insights, Radio, Safety, Settings, Administration and the Cinematic World. These should be treated as distinct compositions, not forced into one generic card template.
- The existing mobile guard checks many useful structural requirements, but it does not render screenshots or prove that every route is visually coherent on a real iPhone.
- The tablet navigation safe-area padding had the left and right insets assigned to the opposite sides. This was corrected on the feature branch, and a regression guard now checks the physical side mapping.

## Visual direction that remains locked

- Obsidian/charcoal black, champagne-gold, ivory and warm grey only.
- No purple, pink, red, green or blue accents.
- Dutch by default, English available without resetting state.
- Mobile-first, safe-area aware, comfortable touch targets, visible focus and reduced-motion support.
- PAUSE and STOP must remain obvious and reachable. No visual cleanup may weaken consent, privacy or safety behavior.

## Repair sequence

1. **Inventory every route.** Record the screen component, its stylesheet, entry/exit actions, loading/empty/error states and whether it has a working back route.
2. **Establish layout contracts.** One shared content frame, predictable gutters, safe-area/nav clearance, typography scale, form controls and focus behavior. Preserve screen-specific compositions.
3. **Remove cascade collisions.** Move duplicated global rules out of the oversized legacy stylesheet in small, testable groups. Do not mass-rewrite the CSS or delete rules based on selector counts alone.
4. **Repair each screen individually.** Home; Game Selection; Consent/Safety; Experience Engine; Director's Room; Black Vault; Sensory Lab; Secret Invitation; Dominion; Ritual Deck; Midnight Club; Profile/Character Studio/Kink Test; Aftercare; Insights/Radio; Settings/Admin.
5. **Complete functional wiring.** Every visible action must lead somewhere useful, persist only where intended, and show honest loading, success, empty and error states.
6. **Verify responsive behavior.** At minimum 320x568, 375x812, 390x844, 430x932, 768x1024 and 1024x1366. Check horizontal overflow, clipped labels, overlapping fixed navigation, stop controls, dialogs and form fields.
7. **Release gate.** Run build, all unit tests, brand/palette/mobile/cinematic/PWA/migration-ledger guards. Then perform browser screenshot review and physical iPhone Safari verification. A green build alone is not visual sign-off.

## First containment pass

`src/layout-finish.css` is loaded after the existing stylesheets. It adds a shared containment layer for horizontal overflow, flexible child sizing, long-label wrapping, keyboard focus visibility and reduced-motion behavior, while leaving each screen's existing width and padding composition intact. It deliberately does not replace each screen's visual identity.

## Explicit non-goals

- No production Supabase changes or migration application.
- No Vercel or TinyFish.
- No merge to `main` or public deployment without the separate release decision.
- No claim that a screen is visually verified until screenshots or device/browser checks exist.
