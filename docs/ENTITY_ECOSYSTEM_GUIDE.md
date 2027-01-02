# Entity Ecosystem Guide — How the Modules Play Together

![Entity Ecosystem Banner](../assets/entity-ecosystem-banner.jpg)

A practical guide to how **AID-Modules**, **Entity-Cards**, **Inner-Entity**, **Entity-Tune**, **Loca-LoLa**, and compatible third-party scripts (such as `@a_yapper`'s **BONDS** and **Neme.sys**) coordinate in AI Dungeon without colliding.

---

## 1. The Modular Waterfall Architecture

AI Dungeon runs each Script Manager slot inside its own **isolated QuickJS VM**, passing `text`, `stop`, `storyCards`, `state`, `info`, and `history` down the stack in order.

```mermaid
flowchart LR
    P["Player Input / Context / Output"] --> AM["Slot 1: AID-Modules (CSCP Server + FD 0-4 Shell)"]
    AM --> MID["Middle Slots (any order): Entity-Cards, Inner-Entity, Entity-Tune, BONDS, Neme.sys"]
    MID --> LL["Last Slot: Loca-LoLa (Localization + Locale Broadcast)"]
    LL --> LLM["AI Dungeon LLM"]
```

### Recommended Run Order (Top → Bottom)
1. **`AID-Modules`** *(Slot 1)* — Registry, **CSCP v1.2** server/Variation-Selector DLL exporter, and shared `FD 0–4` shell router.
2. **Middle Slots** *(any order)*:
   - **`Entity-Cards`** — Structured NER Story Cards (`Person`, `Location`, `Organization`, `Thing`, `Event`), YAML generation, and memory compression.
   - **`Inner-Entity`** — Segmented NPC minds (`Brain` cards), brain memory cap, and pluggable cognitive metaphor framing.
   - **`Entity-Tune`** *(optional companion — works in any slot)* — `/entity-tune` (default aliases `/et`, `/etune`) switcher that lazily seeds and toggles the 17 built-in `SysDict` packs (7 genres: `fantasy`, `scifi`, `isekai`, `historical`, `noir`, `modern`, `wasteland` + 10 cross-genre overlays: `medical`, `maritime`, `espionage`, `courtroom`, `occult`, `academia`, `culinary`, `military`, `romance`, `heist`).
   - **Compatible Third-Party Scripts** — e.g., **BONDS**, **Neme.sys** (they see canonical English context headers before localization runs).
3. **`Loca-LoLa`** *(Last)* — Rewrites Do/Say prefixes, localizes Story headers/directives (or injects the OC Directive card), and broadcasts the active language code back upstream via CSCP + `SysConfig`.

> **Why `Loca-LoLa` must run last:** All upstream scripts expect canonical English headers (`World Lore:`, `Recent Story:`, etc.) and command prefixes. Placing `Loca-LoLa` last ensures every script works normally before prompts are localized for the player's chosen language.

---

## 2. How Slots Coordinate Without Collisions

### A. Cross-Slot Coordination Protocol (CSCP v1.2)
Each slot runs in a separate VM, so globals like `globalThis.AID_MODULES` aren't shared across slots. Instead:
- **`AID-Modules`** writes a compact, invisible **16-Variation-Selector (`\uFE00..\uFE0F`) CSCP Client DLL** into the carrier card's `keys`.
- Downstream slots call `loadCSCP()` to hydrate the client and coordinate over invisible metadata:
  - **Command arbitration:** `/ec`, `/ie`, `/et` (`/entity-tune`), `/lola`, and `/aid-modules` commands claim a turn lock so peer scripts never corrupt or translate slash commands.
  - **Task arbitration:** During structured LLM tasks—like **`Entity-Cards` YAML generation** or **`Inner-Entity` `npc-thought` turns**—the owning script claims a CSCP task lock. `Loca-LoLa` detects `cscp.isForeignTask()` and **yields** for that turn so English YAML keys (`entity:`, `type:`, `ENTITY_END`) and `IE`'s leading `(` thought format stay intact.
  - **Capability yielding:** Duplicate slots automatically stand down rather than double-firing.

### B. Optimized Context (`info.useCacheEfficient === true`)
When AI Dungeon enables **Optimized Context** prompt caching, it discards `onModelContext` return values. All three gameplay engines handle this automatically via triggered system cards:
- **`Entity-Cards`** routes generation/compression prompts through `Auto-Cards Task — do not edit` (`SysTask`).
- **`Inner-Entity`** routes thought instructions through `Inner Entity Task — do not edit` (`SysTask`).
- **`Loca-LoLa`** routes `<SYSTEM lang="...">` directives through `Loca-LoLa OC Directive — do not edit` (`SysConfig`), dynamically keyed from recent narrative words—and deactivates it whenever a foreign task lock is active or language is English.

### C. Shared Unix-Style `FD 0–4` Redirection (`AID-Stdio`)
Every core command supports Unix-style redirections across the waterfall:
- `>-toast` (`0>null >toast`) — Suppresses the `> You /cmd` echo and delivers output privately as a toast.
- `>llm` — Injects command output into LLM context only.
- `>>card("Title", notes)` / `4>>card(...)` — Appends command output or AI continuation to a Story Card (protecting system cards and `Brain` cards).
- In multiplayer, `>toast(PlayerName)` targets individual players or groups.

### D. `AIDDict` & `SysDict` Priority Tiers (Zero LLM Leakage)
All dictionary packs use `type: "SysDict"` Story Cards with **empty Triggers (`keys: ""`)**, so AI Dungeon never injects dictionary words into the LLM prompt.

| Priority | Source | Examples |
| ---: | :--- | :--- |
| **`0`** | Built-in `common.*` baseline (`aid-stdio/src/aid-dict.js`) | `common.venues`, `common.abbreviations`, `common.ooc_markers`, `common.pe_headings` |
| **`15`** | Auto-seeded Tier-1 packs (created Turn 1, zero setup) | `Loca-LoLa`: 5 regional locale groups (`ec.ui`, `ie.ui`, `am.ui`, `ec.minor_words`, `ie.filler_inputs`); `Inner-Entity`: `Dict: IE Cognitive Frames` (8 senses, 23 universal frames) |
| **`20+`** | User / Scenario custom overrides | Custom `locale-*`, custom conlangs (`lola.language`), `help-pack-*` (`*.ui.help` block scalars) |
| **`40–50`** | Optional domain & genre packs (lazy-seeded via **`Entity-Tune`**: `/et on <pack...>`) | `frames-medical.md`, `frames-maritime.md`, `frames-espionage.md`, `frames-courtroom.md`, `frames-occult.md`, `frames-academia.md`, `frames-culinary.md`, `genre-fantasy.md`, `genre-historical.md`, `genre-horror-noir.md`, `genre-isekai-litrpg.md`, `genre-modern.md`, `genre-scifi.md`, `genre-wasteland.md` |

- Rename any `SysDict` card to end with `[OFF]` to disable it; auto-seeders never duplicate or overwrite `[OFF]` cards.
- **Create your own freestanding pack:** Authors and players can add custom `SysDict` Story Cards (`priority: 60+`, empty `keys`) directly in any adventure or scenario — no script edits required. See the [Freestanding Pack Guide](https://github.com/viosca/aid-stdio/tree/main/examples/dict-packs#create--install-your-own-freestanding-pack).
- **Per-character behavior on regular Story Cards:** Any `ie.frames` unlocked by `Entity-Tune` (or `frames-core`) can be assigned directly in an NPC's normal Story Card **Notes** (`frames: triage, nurturant_parent`, `senses: somatic, auditory, visual`, `max_brain: 6000`) — no need to edit `Brain` cards directly. See [Using Packs on Character Story Cards](https://github.com/viosca/Entity-Tune#using-packs-on-character-story-cards-defining-npc-behavior).
- Deleted auto-seeded packs can be restored anytime with **`/lola --packs`** or **`/ie --packs`**.
- **Per-section `[lang]` filtering:** Grouped `SysDict` cards use headers like `ec.minor_words [es]:` and `ec.ui [fr]:`, so switching languages (`/lola Spanish` → `/lola German` → `/lola French`) dynamically isolates the active language with zero stale cache leaks.
- **Custom / fictional languages (conlangs):** A `SysDict` card with a `lola.language` section (`name`, `code`, `directives`, `reminder`) registers in `Loca-LoLa` and writes `> Language Code: x-...` on `Loca-LoLa [ON]` so `EC` and `IE` recognize it even without `AID-Modules`.

---

## 3. Multilingual Story Cards & Cross-Slot Isolation
- **Write once:** Scenario creators author Story Cards once in their primary language (e.g., English); modern LLMs read them cross-lingually while narrating in the target language.
- **`Entity-Cards` `cardValueLanguage`:** Default `"auto"` adds a concise directive inside `<SYSTEM>` keeping YAML keys and `ENTITY_END` strictly in English while writing card values in the story's language (`/ec --card-lang english` forces English values for maximum token efficiency on non-Latin scripts).
- **Diagnostics stay readable:** `/ec -i`, `/ie -i`, `/lola -i`, and `/aid-modules -v` stay in English for consistent bug reports and screenshots.

---

## 4. Quick Troubleshooting Table

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| Slash command outputs in wrong language or fails | `Loca-LoLa` placed above `EC`/`IE` | Move `Loca-LoLa` to the **last** slot in Run Order |
| Missing `Dict: IE Cognitive Frames` or regional locale cards | Deleted manually or added mid-adventure | Run `/ie --packs` or `/lola --packs` |
| `EC` card values come back in English while playing in Spanish | `cardValueLanguage` set to `english` | Run `/ec --card-lang auto` |
| `Brain` cards growing large on 32K–128K context | `MAX_BRAIN_CHARS` set to `0` (percent-only) | Run `/ie --max-brain 4000` (or per-NPC `max_brain:` in Story Card Notes) |
| Custom `SysDict` pack not taking effect | Card title ends with `[OFF]`, `lang` mismatch, or priority `<= 15` | Remove `[OFF]`, verify `lang`, and set `priority: 20+` |
| Checking active versions & linked packs | Need a single diagnostic snapshot | Run `/aid-modules -v`, `/ec -i`, `/ie -i`, and `/lola -i` |

---

## Related Documentation
- [`Entity-Tune` — Companion Genre & Framing Pack Switcher](https://github.com/viosca/Entity-Tune)
- [`Inner-Entity` — Cognitive Framing & Brain Memory Management](https://github.com/viosca/Inner-Entity/blob/main/docs/COGNITIVE_FRAMING_AND_BRAIN_MEMORY.md)
- [`AID-Modules` — CSCP v1.2 Specification](../CSCP_SPECIFICATION.md)
- [`AID-Stdio` — Starter `SysDict` Templates](https://github.com/viosca/aid-stdio/tree/main/examples/dict-packs)
- [`Loca-LoLa` — Modular Localized Languages](https://github.com/viosca/Loca-LoLa) *(originally created by LewdLeah)*
