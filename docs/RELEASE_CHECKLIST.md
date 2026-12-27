# AI Dungeon Ecosystem Release Checklist

Use this checklist before every release across **AID-Getopt**, **AID-Modules**, **Entity-Cards**, and **Inner-Entity** so version numbers, submodules, documentation, and AI Dungeon draft/published listings stay in sync.

## 1. Version Parity (Code + `package.json`)
- [ ] Verify `package.json` `version` matches the runtime `VERSION` / build constant in each repo:
  - `aid-getopt`: `package.json` (`version`) and `src/router.js` (`const VERSION = "..."`).
  - `aid-modules`: `package.json` (`version`) and `src/aid-modules.js` (`const VERSION = "..."`).
  - `Entity-Cards`: `package.json` (`version`) and `scripts/build.js` / `src/core.js`.
  - `Inner-Entity`: `package.json` (`version`) and `scripts/build.js` / `src/core.js`.

## 2. Submodule Sync & Build
- [ ] Build & test `aid-getopt` (`npm test`) and commit on `main`.
- [ ] Update `submodules/aid-getopt` in `Entity-Cards` and `Inner-Entity` (`git -C submodules/aid-getopt pull origin main` or checkout the latest `main` commit).
- [ ] Build & test `aid-modules`, `Entity-Cards`, and `Inner-Entity` (`npm test` in each).
- [ ] Run live draft regression (`npm run test:live`) against unpublished drafts (`viewPublished: false`) to verify runtime version banners and `TEST_RESULTS.md`.

## 3. Documentation & Descriptions
- [ ] Update `README.md` and `CHANGELOG.md` in all changed repos.
- [ ] Update `docs/AID_DESCRIPTION.md` (frontmatter `short_description`, `version`, and cross-repo version references) in all 4 repos, plus `Entity-Cards/SCENARIO_DESCRIPTION.md`.
- [ ] Generate/update `docs/RELEASE_NOTES.md` in each repo containing fenced code blocks (for one-click copying) of:
  1. Scenario Title, Scenario Short Description & Scenario Markdown Description (Full)
  2. AI Dungeon Publish Modal `updateTier`, Update Title & Update Body
  3. Discord Announcement (< 2,000 chars, with AID scenario/script & GitHub links wrapped in `<...>` to suppress image embeds)
  4. Reddit Post Title & Body
- [ ] Ensure `TEST_RESULTS.md` reflects the latest passing unit + live runs.
- [ ] Commit all build artifacts and doc updates cleanly on `main`.

## 4. AI Dungeon Draft Push & Moderation
- [ ] Sync draft scripts (`updateScenarioScripts`) and draft `description` (`updateScenario`) to the 4 AID scenarios:
  - `Ka2D5sBoDFnn` — **AID-Getopt [Dev Library]**
  - `jHwEbn7_bYGC` — **AID-Modules**
  - `05_w3s9zrrvt` — **Entity Cards (NER)**
  - `bL_qS9DsI5wI` — **Inner Entity (Minds)**
- [ ] Never call `publishScenario` without explicit user `--force` confirmation.
- [ ] Run **Check Rating** in the AI Dungeon editor UI (respecting the 10 checks / 24h quota).
- [ ] Publish with `updateTier: "STANDARD"` (or `"MAJOR"` for breaking milestones) and paste **incremental-only** Update Title & Body (changes since the previous release) into the follower post.

## 5. Community Announcements
- [ ] Post **only the incremental delta since the previous announced release** for Discord (< 2,000 chars) and Reddit—do not restate features from prior releases, and keep patch/sync bumps brief.
