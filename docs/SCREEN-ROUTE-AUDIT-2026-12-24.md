# AFTER HOURS screen and route audit baseline

Audit date: 2026-12-24  
Audited base: `main` at `f61c84926f19952ffd5fd9871be4f9f23220a7c1`

This is a source-code inventory, not a visual QA sign-off. No browser screenshots, device emulation, physical iPhone test, production data, or live Supabase writes were used.

## Route inventory

The typed `Screen` union in `src/types.ts` contains 25 keys. `src/navigation.ts` also lists the direct-link destinations. `src/main.tsx` contains the following render branches or early-return screens:

| Screen key | Implementation entry | Initial audit note |
|---|---|---|
| `home` | Home dashboard in `main.tsx` | Primary landing and shortcut navigation |
| `consent` | Consent flow in `main.tsx` | Session gate; must remain independently reachable |
| `gameSelect` | Game selection in `main.tsx` | Experience entry point |
| `game` | Active session in `main.tsx` | STOP/PAUSE and timer are critical |
| `complete` | Completion flow in `main.tsx` | Must preserve session/profile ownership |
| `aftercare` | Aftercare flow in `main.tsx` | Completion and aftercare choice flow |
| `journal` | `AftercareJournal` | Profile-owned private journal |
| `capture` | Assignment capture and `MediaVault` | Explicit consent required before saving media |
| `prompts` | Prompt flow in `main.tsx` | Session-adjacent content |
| `missions` | Mission flow in `main.tsx` | Links to Insights and Cinematic World |
| `cinematic` | `CinematicWorld` | Contains the seven approved world modules below |
| `couples` | Couples flow in `main.tsx` | Private invitation/deep-link entry |
| `daily` | Daily experience in `main.tsx` | Separate route |
| `social` | `SocialStudio` | Separate route |
| `lovense` | `LovenseControl` | Authentication is passed explicitly |
| `insights` | `Insights` | Separate route; main's current bottom navigation groups it with Games |
| `radio` | `RadioRoom` | Separate route |
| `store` | `Monetization` | Separate route |
| `onboarding` | `Onboarding` | Separate route |
| `controlroom` | `AdminDashboard` | Admin destination |
| `settings` | `SettingsScreen` | Language, privacy and account/safety/legal links |
| `profile` | Profile markup in `main.tsx` | XP/rank and profile identity |
| `admin` | Account/admin route in `main.tsx` | Distinct from the control room |
| `safety` | Early emergency return with `SafetyPlan` | Intentionally precedes maintenance/auth/cold-open gates |
| `legal` | Early return with `LegalCenter` | Protected direct route |

The 23 regular route keys are rendered in the main route body. Safety and Legal are handled by early returns.

## Cinematic World module registry

`src/CinematicWorld.tsx` declares seven module keys: `director`, `vault`, `dominion`, `sensory`, `invitation`, `ritual`, and `club`. These correspond to Director's Room, Black Vault, Dominion, Sensory Lab, Secret Invitation, Ritual Deck, and Midnight Club. The same file also contains built-in scenes, ritual cards, milestones, storage/ownership logic and experience lifecycle guards. This inventory does not certify every UI action or persistence path as working.

## Verified source-level safety/navigation facts

- `initialScreenFromSearch` maps `?stop` and `?screen=safety` directly to Safety.
- `shouldShowTeaser` exempts Safety, Legal and couple links from the public teaser.
- `shouldShowMaintenancePreview` yields to explicit screen, STOP and couple parameters.
- `main.tsx` returns the Safety screen before maintenance and authentication hydration; its fallback also includes a STOP action.
- The active bottom navigation in the audited main commit has four destinations and marks Insights as part of Games. PR #589 contains a separate Insights destination; that PR remains separate from main.
- Main's shared styles include a legacy `src/styles.css` (411,681 characters at audit time) plus `src/layout-finish.css` (34,556 characters). This confirms a cascade-maintenance burden, not by itself a visual defect.

## Verification status and known gaps

| Verification layer | Status |
|---|---|
| Source inventory | Completed for route types, deep-link registry, main route branches and Cinematic World module keys |
| Existing mobile guard | Present in `scripts/check-mobile-layout.mjs`; checks CSS contracts and selected screen rules |
| Unit tests / TypeScript / Vite build | Not executed in this source-only audit |
| Required viewport matrix (320x568, 375x812, 390x844, 430x932, 768x1024, 1024x1366) | Not executed in a browser in this audit |
| Screenshot review | Not performed |
| Physical iPhone Safari / Android Chrome / iPad verification | Not performed |
| Loading, empty, success, error and authorization state inventory for every screen | Not yet completed |
| All visible action handlers and profile-scoped persistence paths | Not yet exhaustively verified |

## Next audit slices

1. Inspect route-by-route visible actions, loading/error/empty states, authorization and back navigation.
2. Trace the seven Cinematic World modules plus Roulette of Desire and Aftercare Journal through UI actions to their actual local/profile-scoped persistence.
3. Build a repeatable browser viewport matrix and capture screenshots before claiming visual verification.
4. Only then make small screen-scoped CSS changes with targeted regression tests; do not replace large global style blocks blindly.

## Scope and safety

Documentation only. No app behavior, CSS, dependencies, Supabase schema/data, workflows, Pages publication, or production configuration changed.
