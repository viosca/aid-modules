# Changelog

All notable changes to **AID-Modules** are documented in this file.

## [1.3.0] — 2026-12-21
### Added
- **`AIDStdio` & `AIDMp` Integration:** Bundled shared `AIDStdio` (`library-aid-stdio.js`) for FD 0–4 redirections, Story Card output (`>>card` / `4>card`), actor-scoped toasts (`>toast(actor)`), and multiplayer roster discovery.
- **CSCP Shell Turn & `shell-llm` Arbitration:** Synced `setShellTurn` / `getShellTurn` and `packet.shell` pruning in `cscp-client.js`, and added `shell-llm` task lock coordination.
- **Shell FD Redirections & Utilities:** Added `/print`, `/printf`, and FD redirection support (`0>null`, `>toast`, `>llm`, `>-toast`, `>+action`, `2>null`) on `/aid-modules` (`f629876`).
- **Generic CSCP `spec.interop`:** Added `turnHold` and `foreignPatterns` in CSCP `announce()` and compact DLL client (`e019cac`).
- **`onModelContext` Command Scrubbing:** Automatically scrubs `/aid-modules`, `/print`, `/printf`, AM banners, and registered modules' `prefix`/`aliases` (with `scrubInContext: false` opt-out and `scrubPatterns`) from `onModelContext` `text` (`c64c7da`).
- **Docs:** Added [`docs/MODULE_INTEROP_HOWTO.md`](docs/MODULE_INTEROP_HOWTO.md) (`e3007ab`).

## [1.2.1] — 2026-12-13
### Changed
- Migrated unit tests to `aid-testlib/unit` (`^0.1.0`) and added live draft regression runner (`test/live/run.js`).

### Fixed
- **CLI Unwrapper:** Restored Say-mode merged trailing quotes (`41c5fc1`), preserved `-?` when stripping trailing punctuation (`febbc20`), and unwrapped authoring/3rd-person command prefixes while normalizing `-i`/`-you` (`d911c2e`).

## [1.2.0] — 2026-12-02
### Added
- **CSCP v1.2 Turn Arbitration & SysConfig Reconciler:** Added CSCP v1.2 turn arbitration, SysConfig reconciler, hooks, and updated specification docs (`a48c560`, `53d09f1`).

## [1.1.0] — 2026-11-20
### Added
- **CSCP v1.0 / v1.1.0 Cross-VM Capability & StoryCard DLL:**
  - Implemented domain-agnostic CSCP v1.0 server & client with `dedicated` and `shared` carrier card modes (`4331b96`, `a3e843e`).
  - Added Variation-Selector (`FE00..FE0F`) DLL StoryCard exporter and thin-slot `loadCSCP()` bootstrapper (`b2bdddf`, `64a13fd`, `249a598`, `ac6f2e0`).
  - Documented CSCP v1.1.0 wire format, 16-VS DLL, and capability negotiation (`20f60bb`, `91fabcf`).
- **Dynamic Cross-VM Discovery:** Added `storyCards` discovery in Adventure Mode (`f356423`) and cross-turn `state._aid_modules` discovery (`cfe5812`).
- **Collision-Proof `/aid-modules` & Help Hooks:** Enforced `/aid-modules` command routing and AMS help hook fields (`03f8df1`).
- **Docs & Assets:** Added hero banner, `AID_DESCRIPTION.md`, and `DISCORD_ANNOUNCEMENT.md` (`233ea90`, `ab216f5`, `9d8be0a`, `59b1d2f`).

## [1.0.0] — 2026-11-06
### Added
- Initial release of **AID-Modules** `v1.0.0` and the **AMS v1.0.0** specification (`3af5252`).
