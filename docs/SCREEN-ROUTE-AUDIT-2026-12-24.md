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


## Cinematic World functional trace (source inspection, 2026-12-24)

Reviewed `src/CinematicWorld.tsx` on the audited `main` base. This is a handler/storage trace, not an end-to-end pass.

| Area | Source evidence | What is established | Remaining verification |
|---|---|---|---|
| Profile ownership | `persist` captures `remoteProfileId` and a `WorldOwnerAttempt` generation before saving; state is updated only while that owner remains current. | A stale save response is not applied to the newly selected profile's visible records. | Exercise account switching during delayed saves and inspect service-side row ownership/RLS. |
| Experience start | `startScene` checks consent, account capability, stop-pending state, per-scene consent and a stop signal before `createExperienceRun`. It rechecks the attempt after the async create. | A late create after context change is withdrawn or marked stopped; failed server confirmation is queued for the original owner. | Run race tests with delayed create, STOP, consent withdrawal and profile switch. |
| Resume | `resumeScene` validates the saved scene snapshot, step count and progress before resuming. It rechecks owner, consent, stop state and pending run after the server call. | Invalid snapshots fail closed; stale resumes are withdrawn/stopped or queued for retry. | Exercise all rollback branches and verify the persisted run remains stopped/paused as expected. |
| Pause | `pauseScene` writes `paused` for the expected owner/run and clears local active state only after the write succeeds. On failure it calls STOP rather than assuming pause succeeded. | Pause failure does not silently leave the UI pretending the session is safely paused. | Test failed pause write, stale pause after navigation and repeated pause/STOP. |
| STOP | `stopScene` clears active scene/run/consent state and invokes `onSafetyStop` before awaiting remote withdrawal. It falls back to a stopped-run update and queues a retry marker if confirmation fails. | Local STOP is immediate and does not wait for remote sync; unresolved confirmation blocks a new start. | Browser interaction test while offline, during an in-flight mutation and after account switching. |
| Director's Room | Draft storage helpers, validation/metrics helpers, save/edit/remove handlers and owner-attempt checks are present. | The module has a real draft/save lifecycle, not only a route label. | Trace every editor control and verify draft recovery, discard confirmation and delete authorization end-to-end. |
| Black Vault | `saveVaultNote` derives a key from a passphrase, encrypts JSON with AES-GCM and persists salt, IV and ciphertext; owner and vault-session generations guard late results. | The inspected UI path encrypts before calling the shared record persistence function. | Independently review KDF parameters, unlock/decrypt path, key zeroing, deletion and server payload; do not infer security from UI code alone. |
| Ritual Deck / Roulette | Ritual access/draw guards and `pickRoulettePrompt` are imported as dedicated helpers. | There are separate rule/helper modules for visibility and prompt selection. | Verify draw history, repeat policy, consent gating, empty/error states and profile-scoped persistence from the actual handlers. |
| Invitations / Dominion / Sensory Lab / Midnight Club | Dedicated owner-attempt, visibility and audio-attempt guards are imported; records are loaded and saved through the world-record service. | These paths have explicit access/attempt controls and record-backed state. | Test invite preview/accept/revoke, role visibility, audio stop on route/profile changes and milestone deduplication. |

### Safety interpretation

The inspected lifecycle has meaningful fail-closed behavior and immediate local STOP handling. This does **not** prove remote service authorization, database RLS, encryption at rest, all browser storage behavior, or every interaction. Those require service-level review and executable tests. No production data or Supabase schema was accessed or changed for this audit.

### Next focused test slice

Add or extend isolated unit tests for the highest-risk async lifecycle: start/resume completing after STOP or profile switch, pause failure falling back to STOP, and pending-stop retry ownership. Keep tests independent of production credentials and use controlled promises/mocks. Then review the service layer's expected-user checks and existing migration-ledger guards before any runtime change.
