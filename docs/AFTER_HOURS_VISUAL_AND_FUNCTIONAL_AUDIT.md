# AFTER HOURS visual and functional audit

## Approved visual direction
- Deep black and warm near-black surfaces.
- Champagne-gold and bronze accents, fine ornamental borders, cinematic photography and refined serif headings.
- No purple interface palette in the approved experience.
- Mobile-first layout with safe-area spacing and compact screen rhythm.

## Changes in this branch
- Applied a final black/champagne design layer across core screens, cards, controls, focus states and responsive layouts.
- Updated the AFTER HOURS wordmark, crown emblem and matching PNG iOS/PWA icon artwork using the supplied 512 × 512 source image. The PWA manifest uses a scalable SVG icon declared at 192 × 192 plus the 512 × 512 PNG maskable icon; the mislabeled duplicate PNG was removed.
- Refined Character Studio with a more mature editorial portrait illustration. Feminine and masculine presentation now have distinct facial contours and details. All original customization controls remain: presentation, skin tone, hair colour/style, outfit, mask, collar/chain detail and accessories. Stored appearance values are normalized against approved options to avoid invalid or malformed local settings. Character appearance is saved locally per profile on the device.
- Added the supplied Spotify playlist as an embedded Spotify player inside the AFTER HOURS Radio screen. Playback remains within the app shell; Spotify supplies the stream and may apply its own account, browser and regional playback requirements.
- Added an original four-note locally synthesized AFTER HOURS notification signature with separate message, check-in and safety variants.
- Updated Kinky Tarot and Oracle card reveals, branded card faces, corrected localization in three-card spreads and added a staggered reveal animation for the three-card layout.
- Tightened mobile layouts and safe-area spacing; added cinematic image treatments using the committed AFTER HOURS visual assets.
- Localized Dutch navigation, mission categories, mission descriptions, Lovense emergency-stop label and PWA home-screen shortcut labels.
- Made the three-card Tarot spread remount each draw so the staggered reveal animation replays reliably.
- Connected horoscope shortcuts to open the astrology tab directly, and Tarot shortcuts to open Tarot directly rather than dropping users into whichever tab was last selected.
- Replaced the misleading FREE PLAY tile, which previously opened the same guided three-round flow, with a distinct AFTER HOURS Oracle entry that opens the Oracle tab directly. The Insights tab selector now exposes selected state to assistive technology.
- Integrated the approved black, amber and champagne-gold logo across the app header, home hero, age gate, session-restoration gate and error-recovery gate. Replaced the prior horizontal wordmark reference with the approved master artwork.
- Added a dedicated 192px PNG PWA icon and updated the manifest, Apple touch icon, service-worker app shell and notification icon. The service-worker cache was bumped to invalidate previously cached branding.
- Expanded the brand-asset guard to verify app logo placements, responsive logo styles, manifest/service-worker icon references and the presence of all referenced assets.

## Existing features reviewed in source
- Kinky Tarot: 12 BDSM/consent-oriented reflection cards, single-card draw and three-card spread.
- Oracle: six reflective prompts and random draw.
- Astrology: date-based zodiac selection and daily reflection.
- Session experience: consent gate, rounds, timer, pause/stop, check-ins and aftercare are present in the existing app flow.
- Radio: embeds the supplied playlist in an in-app Spotify iframe, alongside a local audio player for user-selected files.

## Verification status
- Latest Character Studio feature commit: `7c3590ce42299294981792eb340b8849feab6257`. The test correction commit `a3c7780ee0558341598536d05749337efb17081b` passed the AFTER HOURS build, Build Watch and GitHub Pages deployment workflows.
- The subsequent feature-matrix documentation update `d8063e42c540f6e997d1b1894e047f5c030738ee` passed the AFTER HOURS build, artifact validation, Build Watch and GitHub Pages deployment. The deploy job completed successfully.
- Character Studio tests cover profile switching, local appearance normalization, all five selectable face shapes, the 20 persona names, valid avatar presets, and rejection of malformed appearance values. The rendered avatar now varies face contour and facial-feature treatment by face shape.
- Radio Room source contains an embedded Spotify playlist iframe and a local audio player with playback, track navigation, shuffle, repeat, seek, volume and local-file removal. The local files are not uploaded by this player.
- No physical iPhone visual test has been performed. A successful browser build does not prove every screen has been visually verified on-device.

## Important platform limits
- Web Audio is unlocked after a user gesture and plays while the app is active. A browser/PWA cannot promise a custom iOS system push-notification sound when the app is suspended. That requires a native notification implementation and platform-specific notification assets.
- Spotify playback is embedded in the Radio screen rather than opened as an external navigation. Spotify's iframe is still a third-party service and may show Spotify-controlled UI or require its own sign-in/availability conditions. AFTER HOURS does not control Spotify account identity or playback entitlements.
- The app uses the committed AFTER HOURS photo assets in its interface. The uploaded icon artwork is used for app branding, not as a replacement for every in-app photograph.
- iOS may cache an earlier home-screen icon; reinstalling the PWA may be needed to refresh it.

## Current release boundary
- GitHub Pages is the active public deployment route: `https://melgabbana-ops.github.io/AfterHours/`.
- No production Supabase migrations were applied as part of the recent Character Studio and documentation updates.
- No physical-device visual sign-off is claimed. Continue with screen-by-screen review and responsive verification before declaring the full layout finished.
