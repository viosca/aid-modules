# Release Kit — AID-Modules (`v1.3.1`)

> Scenario ID: [`jHwEbn7_bYGC`](https://play.aidungeon.com/scenario/jHwEbn7_bYGC)  
> Every field below is placed in a fenced code block for one-click copying.

---

## 1. Scenario Title
```text
AID-Modules
```

## 2. Scenario Description
```text
Standard module registry, CSCP v1.2 cross-slot turn arbitration, AID-Stdio FD 0–4 redirections, AID.Container, Multiplayer roster, /print & /printf, and onModelContext command scrubbing (v1.3.1). Place in Slot 1 when stacking Entity Cards, Inner Entity, & AID-LSI.
```

## 2b. Scenario Markdown Description (Full)
```markdown
# AID-Modules 📦
### Standard Module Registry & Discovery Specification for AI Dungeon (AMS v1.2.0 / CSCP v1.2.0)
**Created and maintained by Randy Viosca ([@Random_Variable](https://play.aidungeon.com/profile/Random_Variable))**

AID-Modules provides a zero-dependency, open standard for modular AI Dungeon QuickJS scripting. It solves the friction of multi-creator adventures by providing transparent module registration, SemVer dependency checking, runtime discovery, the 3 Golden Rules of zero-collision scripting, and collision-proof in-game `/aid-modules` diagnostics.

---

### Key Capabilities
* **Module Registration:** Registers script metadata, version, and exported APIs via `AID.register()`.
* **SemVer Range Checking:** Validate dependencies cleanly with `AID.has(name, range)` and `AID.require(name)`.
* **Upgrade Precedence:** When duplicate versions are loaded across scenarios, newer versions automatically take precedence.
* **100% Backward Compatible:** Safely adopts and mirrors `globalThis.AID_MODULES`.
* **Cross-Slot Coordination Protocol (CSCP):** Powers multi-slot capability negotiation, `SysConfig`/`SysTask` card hygiene, `[Disabled]` slot reconciliation, and shared state persistence across independent scenario slots (`System Modules [ON]`).
* **In-Game Diagnostics:** Type `/aid-modules -v` at any time to inspect registered scripts and versions.

---

### In-Game Commands
* `/aid-modules -v`, `--version` — Displays all registered modules, SemVer versions, authors, and script flavors.
* `/aid-modules -h`, `--help` — Displays command help and usage instructions.

---

### Installation
Place **AID-Modules** in **Slot 1** (the very top) of your AI Dungeon Script Management run order so downstream scripts can discover it during initialization:
1. Open your scenario on [AI Dungeon](https://play.aidungeon.com/).
2. In **Details ➔ Scripting**, enable scripts and click **Edit Scripts**.
3. Paste [`library-aid-modules.js`](https://github.com/viosca/aid-modules/blob/main/library-aid-modules.js) into the **Shared Library** tab.
4. Paste [`src/input.js`](https://github.com/viosca/aid-modules/blob/main/src/input.js) (`AID.input(text)`), [`src/context.js`](https://github.com/viosca/aid-modules/blob/main/src/context.js) (`[text, stop] = AID.context(text, stop)`), and [`src/output.js`](https://github.com/viosca/aid-modules/blob/main/src/output.js) (`AID.output(text)`) into your **Input**, **Context**, and **Output** hook tabs.
5. **Multi-Script Run Order:** Place **AID-Modules** in **Slot 1**, followed by **Entity Cards** and/or **Inner Entity (Minds)** in **Slots 2 & 3** (either order). **No separate `AID-Getopt` slot is needed** — option parsing is bundled inside those scripts automatically.

---

### Documentation & Source Code
* **GitHub Repository:** [github.com/viosca/aid-modules](https://github.com/viosca/aid-modules)
* **AMS v1.2.0 Specification:** [SPECIFICATION.md](https://github.com/viosca/aid-modules/blob/main/SPECIFICATION.md)
* **CSCP v1.2.0 Specification:** [CSCP_SPECIFICATION.md](https://github.com/viosca/aid-modules/blob/main/CSCP_SPECIFICATION.md)
```

---

## 3. AI Dungeon Publish Modal (`updateTier: STANDARD`)

### Update Title
```text
v1.3.1 — AID.Container, AID-Stdio FD 0–4, Multiplayer Roster, CSCP Shell Arbitration & Context Scrubbing
```

### Update Body
```markdown
• Bundled `AID-Stdio` (`AIDStdio` + `AIDMp` + `Container`) for full `FD 0–4` redirections (`0>null`, `>toast(actor)`, `>llm`, `>-toast`, `>+action`, `2>null`, `>>card`, `4>card`), Multiplayer roster discovery, and `AID.Container` / `AIDStdio.wrapContextLore`.
• Added CSCP `setShellTurn` / `getShellTurn` + `packet.shell` pruning and `shell-llm` task lock coordination across slots.
• Added `/print` and `/printf` shell utilities with smart-default `0>null` echo suppression.
• Added automatic `onModelContext` command scrubbing and generic CSCP `spec.interop` (`turnHold`, `foreignPatterns`) + `docs/MODULE_INTEROP_HOWTO.md`.
```

---

## 4. Discord Announcement (< 2,000 chars)
```markdown
📦 **AID-Modules v1.3.1 Released**

**What's New:**
• **`AID-Stdio`, `AID-MP`, & `AID.Container` Built-In:** Full `FD 0–4` redirections (`0>null`, `>toast(actor)`, `>llm`, `>-toast`, `>+action`, `2>null`, `>>card`, `4>card`), multiplayer roster discovery, and shared `Container` / `wrapContextLore`.
• **CSCP Shell Turn & `shell-llm` Lock:** Cross-slot `setShellTurn`/`getShellTurn` handoff and `shell-llm` task arbitration across `Entity Cards`, `Inner Entity`, and `AID-LSI`.
• **`/print` & `/printf`:** Built-in shell utilities with smart-default `0>null` echo suppression (`>+action`, `>-toast`, `>llm`, `>>card`).
• **Automatic `onModelContext` Scrubbing & `spec.interop`:** Strips slash commands/banners from context and coordinates `turnHold`/`foreignPatterns` with 3rd-party scripts.

🔗 **AI Dungeon:** <https://play.aidungeon.com/scenario/jHwEbn7_bYGC>
🔗 **GitHub:** <https://github.com/viosca/aid-modules>
```

---

## 5. Reddit Post

### Reddit Title
```text
[Release] AID-Modules v1.3.1 — AID.Container, Shared AID-Stdio (FD 0–4), Multiplayer Roster, CSCP Shell Arbitration & Context Scrubbing
```

### Reddit Body
```markdown
**AID-Modules v1.3.1** is live! Place it in **Slot 1** when stacking **Entity Cards (`v3.2.0`)**, **Inner Entity (`v3.2.1`)**, **AID-LSI (`v1.0.0`)**, or other CSCP-compatible scripts.

### What's New
* **`AID-Stdio`, `AID-MP`, & `AID.Container` Built-In:** Supports `0>null`, `>toast(actor)`, `>llm`, `>-toast`, `>+action`, `2>null`, `>>card`, and `4>card`, multiplayer roster discovery, and `Container` / `wrapContextLore` (`https://github.com/viosca/aid-stdio`).
* **CSCP Shell Turn & `shell-llm` Arbitration:** Cross-slot `setShellTurn`/`getShellTurn` handoff and `shell-llm` task lock coordination.
* **`/print` & `/printf` Utilities:** Smart-default `0>null` echo suppression (`>+action` echoes first, `>-toast` sends to toast silently, `>llm` injects into `onModelContext`, `>>card` writes to Story Cards).
* **Automatic `onModelContext` Command Scrubbing & `spec.interop`:** Strips prior slash commands from context and supports `turnHold`/`foreignPatterns` for 3rd-party modules (`docs/MODULE_INTEROP_HOWTO.md`).

🔗 **GitHub (MIT, unminified):** https://github.com/viosca/aid-modules
```
