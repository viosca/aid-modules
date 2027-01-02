# Entity Ecosystem Release Notes & Community Posts

> **Delta-Only Release:** Covers changes since `AID-Modules v1.3.2`, `Entity-Cards v3.3.0`, `Inner-Entity v3.3.0`, `Loca-LoLa v1.1.0`, and `AID-Stdio v1.2.0` — plus the initial launch of **`Entity-Tune v1.0.0`**.

---

## Published Scenarios & Repositories

| Script | Version | Short ID | Rating | AI Dungeon | GitHub |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`AID-Modules`** | `v1.3.3` | `jHwEbn7_bYGC` | Everyone | [aid-modules](https://play.aidungeon.com/scenario/jHwEbn7_bYGC/aid-modules) | [viosca/aid-modules](https://github.com/viosca/aid-modules) |
| **`Entity-Cards`** | `v3.3.1` | `05_w3s9zrrvt` | Teen | [entity-cards-ner](https://play.aidungeon.com/scenario/05_w3s9zrrvt/entity-cards-ner) | [viosca/Entity-Cards](https://github.com/viosca/Entity-Cards) |
| **`Inner-Entity`** | `v3.3.1` | `bL_qS9DsI5wI` | Everyone | [inner-entity-minds](https://play.aidungeon.com/scenario/bL_qS9DsI5wI/inner-entity-minds) | [viosca/Inner-Entity](https://github.com/viosca/Inner-Entity) |
| **`Loca-LoLa`** | `v1.1.1` | `JisGGTjktiH7` | Everyone | [loca-lola](https://play.aidungeon.com/scenario/JisGGTjktiH7/loca-lola) | [viosca/Loca-LoLa](https://github.com/viosca/Loca-LoLa) |
| **`Entity-Tune`** *(New)* | `v1.0.0` | `ISkkrYUtQwcx` | Unrated *(verify after cover upload)* | [entity-tune](https://play.aidungeon.com/scenario/ISkkrYUtQwcx/entity-tune) | [viosca/Entity-Tune](https://github.com/viosca/Entity-Tune) |
| **`AID-Stdio`** *(Library)* | `v1.2.1` | — | — | — | [viosca/aid-stdio](https://github.com/viosca/aid-stdio) |

### Banner Assets
- **Entity-Ecosystem 5-Emblem Banner:** [`assets/entity-ecosystem-banner.jpg`](../assets/entity-ecosystem-banner.jpg)
- **Entity-Tune Hero Banner:** [`Entity-Tune/assets/hero-banner.jpg`](https://github.com/viosca/Entity-Tune/blob/main/assets/hero-banner.jpg)

---

## Copy-Paste Community Blocks

### 1. Discord — Entity-Ecosystem Thread Update
```markdown
**Entity Ecosystem Update (`AM v1.3.3` · `EC v3.3.1` · `IE v3.3.1` · `LL v1.1.1` · `AID-Stdio v1.2.1`) + New `Entity-Tune v1.0.0`!**

• **NEW — `Entity-Tune v1.0.0`:** Optional pack switcher (any Script Manager slot, works with or without `AM`) — lazily seed, stack, toggle `[ON]`/`[OFF]` (preserving edits), reset, and explain **17 built-in `SysDict` packs** (7 genres + 10 overlays incl. `military`, `romance`, `heist`).
  AI Dungeon: <https://play.aidungeon.com/scenario/ISkkrYUtQwcx/entity-tune>
  GitHub: <https://github.com/viosca/Entity-Tune>
• **`Entity-Cards v3.3.1`:** Memory compression loop fix + 15-turn cooldown, `[ON]`/`[OFF]` title toggle fix, `Type: Archive` backups keeping custom groups on `--convert`, bare `/ec` status + explicit `--on`/`--off` (`--enable`/`--disable`).
• **`Inner-Entity v3.3.1`:** Default `constrained` framing (`off` = 0 tokens), `[ON]`/`[OFF]` + `/ie --on`/`--off`, `Archive` exclusion, `"Hold all in tension."` cue for 2+ frames, independent `Framing`/`Senses` clipping, and OpenRouter benchmark report (`54/54` stored & stripped).
• **`Loca-LoLa v1.1.1` · `AID-Modules v1.3.3` · `AID-Stdio v1.2.1`:** Per-language honorifics across 5 regional packs, `--enable`/`--disable`, shared `AIDDict` lifecycle helpers, and a same-turn multi-module `beginModuleInput` fix verified live across all 5 modules (`AM → EC → IE → ET → LL`, 13/13 passed).
```

### 2. Discord — Entity-Tune Thread *(New)*
```markdown
**Entity-Tune v1.0.0** is live!
AI Dungeon: <https://play.aidungeon.com/scenario/ISkkrYUtQwcx/entity-tune>
GitHub: <https://github.com/viosca/Entity-Tune>

Optional companion for `Entity-Cards` & `Inner-Entity` (works in **any** slot, with or without `AID-Modules`) — zero copy-pasting Story Cards from GitHub.
• **17 built-in `SysDict` packs** (7 genres: `fantasy`, `scifi`, `isekai`, `historical`, `noir`, `modern`, `wasteland` + 10 overlays: `medical`, `maritime`, `espionage`, `courtroom`, `occult`, `academia`, `culinary`, `military`, `romance`, `heist` = 100 unique pack frames).
• Commands: `/entity-tune` (defaults `/et`, `/etune`; runtime `--alias <name|reset>`), `/et list`, `/et on <pack...>`, `/et off <pack...|all>`, `/et reset <pack...>`, `/et info <pack>`, `/et explain <term>`.
• Full docs: `docs/FRAMES_AND_SENSES_APPENDIX.md` (cognitive metaphor science, Container/Conduit note, all 8 senses + 23 core + 102 pack frames, and Story Card psychology/unstable-mind recipes).
```

### 3. Discord — AID-Stdio Thread
```markdown
**AID-Stdio v1.2.1** (<https://github.com/viosca/aid-stdio>)
• Added shared `SysDict` lifecycle helpers (`findPackCard`, `seedPacks`, `setPackEnabled`, `resetPack`, `getCatalogStatus`) used by `IE`, `LL`, and `ET`.
• Fixed a multi-module `onInput` cascade bug where a downstream `AIDStdio` module's `beginModuleInput` wiped an earlier module's same-turn `_aid_fd` command claim (e.g., `/et list` with `Loca-LoLa` loaded).
• Relocated the genre/overlay starter packs to `Entity-Tune`; expanded `examples/dict-packs/README.md` with freestanding pack & UI key guides.
```

### 4. Discord — AID-Modules Thread
```markdown
**AID-Modules v1.3.3** (<https://play.aidungeon.com/scenario/jHwEbn7_bYGC/aid-modules>)
• Synced `aid-stdio v1.2.1` (fixes same-turn multi-module `AIDStdio` command claims in `onInput` cascades).
• Updated `docs/ENTITY_ECOSYSTEM_GUIDE.md` for `Entity-Tune` (17 packs) and per-character Story Card framing notes, and added the 5-emblem Ecosystem banner.
```

### 5. Discord — Entity-Cards Thread
```markdown
**Entity-Cards v3.3.1** (<https://play.aidungeon.com/scenario/05_w3s9zrrvt/entity-cards-ner>)
• Fixed memory compression retry loops (requires `{updates: true}`, retry cap + FIFO fallback trim, 15-turn per-card cooldown).
• Fixed `Auto-Cards [ON]`/`[OFF]` Story Card title toggle sync.
• `--convert` / `--convert-all` now archive `Orig:` backups into collapsible `Type: Archive` (`{orig_type}`, `{triggers}`) while keeping converted cards in custom groups (e.g., `Relationships`).
• Bare `/ec` now reports status safely instead of toggling; use `/ec --on` (`--enable`) / `--off` (`--disable`).
• Synced `aid-stdio v1.2.1`.
```

### 6. Discord — Inner-Entity Thread
```markdown
**Inner-Entity v3.3.1** (<https://play.aidungeon.com/scenario/bL_qS9DsI5wI/inner-entity-minds>)
• Switched default `COGNITIVE_FRAMING` to `constrained` (`off` = strictly 0 tokens; explicit Story Card `frames:`/`senses:` fire immediately).
• Fixed `Inner Entity [ON]`/`[OFF]` title toggle + legacy-card safety, task cleanup when disabled, and `Type: Archive` exclusion.
• Added explicit `/ie --on` (`--enable`) / `--off` (`--disable`).
• Prompt & framing updates verified on OpenRouter (`docs/COGNITIVE_FRAMING_OPENROUTER_REPORT.md` — `54/54` stored & stripped across Llama 3.1 8B, GPT-4o Mini, and DeepSeek V3): concrete key example, omitted empty-Brain rename/delete ops, `"Hold all in tension."` cue for 2+ frames, and independent `Framing`/`Senses` clipping so 3-frame stacks keep `Senses:`.
• Synced `aid-stdio v1.2.1`.
```

### 7. Discord — Loca-LoLa Thread
```markdown
**Loca-LoLa v1.1.1** (<https://play.aidungeon.com/scenario/JisGGTjktiH7/loca-lola>)
• Added per-language `common.honorifics [<lang>]` across all 5 regional packs.
• Refactored startup seeding onto `AIDDict.seedPacks` and added `--enable`/`--disable` aliases for `/lola --on`/`--off`.
• Synced `aid-stdio v1.2.1` (prevents clobbering upstream `/et`, `/ec`, or `/ie` command claims in 5-module waterfalls).
```

### 8. Reddit — Combined Entity Ecosystem Post
```markdown
# Entity Ecosystem Sync (`AM v1.3.3` · `EC v3.3.1` · `IE v3.3.1` · `LL v1.1.1` · `AID-Stdio v1.2.1`) + New `Entity-Tune v1.0.0`

Quick incremental update covering what's new since the previous release, plus the launch of **Entity-Tune**.

### New: **Entity-Tune v1.0.0**
* **AI Dungeon:** https://play.aidungeon.com/scenario/ISkkrYUtQwcx/entity-tune
* **GitHub:** https://github.com/viosca/Entity-Tune
* Optional companion script for **Entity-Cards** & **Inner-Entity** (works in any Script Manager slot, with or without `AID-Modules`) — zero copy-pasting Story Cards from GitHub.
* **17 built-in `SysDict` packs** (7 genres: `fantasy`, `scifi`, `isekai`, `historical`, `noir`, `modern`, `wasteland` + 10 cross-genre overlays: `medical`, `maritime`, `espionage`, `courtroom`, `occult`, `academia`, `culinary`, `military`, `romance`, `heist` = 100 unique pack frames).
* `/entity-tune` (defaults `/et`, `/etune`; runtime `--alias <name|reset>`) lazily seeds, stacks, toggles `[ON]`/`[OFF]` without wiping custom edits, resets, and explains pack terms (`/et explain <term>`).
* Includes [`docs/FRAMES_AND_SENSES_APPENDIX.md`](https://github.com/viosca/Entity-Tune/blob/main/docs/FRAMES_AND_SENSES_APPENDIX.md) (Lakoff/Johnson/Turner overview, Container/Conduit note, all 8 senses + 23 core + 102 pack frames, and Story Card psychology/unstable-mind recipes).

### Incremental Patch Updates
* **Entity-Cards v3.3.1** ([AID](https://play.aidungeon.com/scenario/05_w3s9zrrvt/entity-cards-ner) · [GitHub](https://github.com/viosca/Entity-Cards)): Fixed memory compression retry loops + added 15-turn per-card cooldown & FIFO fallback trim; fixed `Auto-Cards [ON]`/`[OFF]` title toggle sync; `--convert`/`--convert-all` archive `Orig:` backups into collapsible `Type: Archive` while preserving custom groups (e.g., `Relationships`); bare `/ec` now reports status safely instead of toggling (use `--on`/`--off` or `--enable`/`--disable`).
* **Inner-Entity v3.3.1** ([AID](https://play.aidungeon.com/scenario/bL_qS9DsI5wI/inner-entity-minds) · [GitHub](https://github.com/viosca/Inner-Entity)): Default `COGNITIVE_FRAMING` is now `constrained` (`off` = strictly 0 tokens; explicit Story Card `frames:`/`senses:` fire immediately); fixed `[ON]`/`[OFF]` title toggle + legacy-card safety, task cleanup on disable, and `Archive` exclusion; added `/ie --on`/`--off` (`--enable`/`--disable`); OpenRouter-verified framing tweaks (`54/54` stored & stripped across Llama 3.1 8B, GPT-4o Mini, and DeepSeek V3): concrete key example, omitted empty-Brain rename/delete ops, `"Hold all in tension."` for 2+ frames, and independent `Framing`/`Senses` clipping so 3-frame stacks keep `Senses:`.
* **Loca-LoLa v1.1.1** ([AID](https://play.aidungeon.com/scenario/JisGGTjktiH7/loca-lola) · [GitHub](https://github.com/viosca/Loca-LoLa)): Per-language `common.honorifics [<lang>]` across all 5 regional packs, `AIDDict.seedPacks` refactor, and `--enable`/`--disable` aliases.
* **AID-Modules v1.3.3** ([AID](https://play.aidungeon.com/scenario/jHwEbn7_bYGC/aid-modules) · [GitHub](https://github.com/viosca/aid-modules)) & **AID-Stdio v1.2.1** ([GitHub](https://github.com/viosca/aid-stdio)): Shared `AIDDict` lifecycle helpers, freestanding pack & UI key docs, 5-emblem Ecosystem banner/guide, and a same-turn multi-module `beginModuleInput` cascade fix verified in a full 5-module live draft waterfall (`AM → EC → IE → ET → LL`, 13/13 passed).
```
