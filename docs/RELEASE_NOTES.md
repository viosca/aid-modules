# Release Kit — AID-Modules (`v1.2.1`)

> Scenario ID: [`jHwEbn7_bYGC`](https://play.aidungeon.com/scenario/jHwEbn7_bYGC)  
> Every field below is placed in a fenced code block for one-click copying.

---

## 1. Scenario Title
```text
AID-Modules
```

## 2. Scenario Description
```text
Standard module registry, CSCP v1.2 cross-slot turn arbitration, /print & /printf, FD redirections, and onModelContext command scrubbing (v1.2.1). Place in Slot 1 when stacking Entity Cards & Inner Entity (no AID-Getopt slot needed).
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
v1.2.1 — /print & /printf, FD Redirections, Context Scrubbing & CSCP Interop
```

### Update Body
```markdown
• Added `/print` and `/printf` shell utilities with smart-default `0>null` echo suppression.
• Added shell FD redirections (`0>null`, `>toast`, `>llm`, `>-toast`, `>+action`, `2>null`) to `/aid-modules`.
• Added automatic `onModelContext` command scrubbing: strips `/aid-modules`, `/print`, `/printf`, AM banners, and registered modules' `prefix`/`aliases` from `Recent Story:` (supports `scrubInContext: false` opt-out and `scrubPatterns`).
• Added generic CSCP `spec.interop` (`turnHold`, `foreignPatterns`) and `docs/MODULE_INTEROP_HOWTO.md` for 3rd-party module authors.
```

---

## 4. Discord Announcement (< 2,000 chars)
```markdown
📦 **AID-Modules v1.2.1 Released**

**What's New:**
• **`/print` & `/printf`:** New built-in shell commands with smart-default `0>null` echo suppression (`>+action` keeps echo, `>-toast` routes silently to toast, `>llm` injects into context).
• **FD Redirections on `/aid-modules`:** Supports `0>null`, `>toast`, `>llm`, `>-toast`, `>+action`, `2>null`.
• **Automatic `onModelContext` Command Scrubbing:** Strips `/aid-modules`, `/print`, `/printf`, AM banners, and registered modules' `prefix`/`aliases` from `Recent Story:` so slash commands never leak to the LLM on `continue`.
• **Generic CSCP `spec.interop`:** Supports `turnHold` and `foreignPatterns` for 3rd-party scripts + a new porting guide (`docs/MODULE_INTEROP_HOWTO.md`).

🔗 **AI Dungeon:** <https://play.aidungeon.com/scenario/jHwEbn7_bYGC>
🔗 **GitHub:** <https://github.com/viosca/aid-modules>
```

---

## 5. Reddit Post

### Reddit Title
```text
[Release] AID-Modules v1.2.1 — /print & /printf, FD Redirections, onModelContext Command Scrubbing & CSCP Interop
```

### Reddit Body
```markdown
**AID-Modules v1.2.1** is live! Place it in **Slot 1** when stacking **Entity Cards (`v3.1.0`)**, **Inner Entity (`v3.2.0`)**, or other CSCP-compatible scripts.

### What's New
* **`/print` & `/printf` Utilities:** Smart-default `0>null` echo suppression (`>+action` echoes first, `>-toast` sends to toast silently, `>llm` injects into `onModelContext`).
* **FD Redirections on `/aid-modules`:** Supports `0>null`, `>toast`, `>llm`, `>-toast`, `>+action`, `2>null`, and `&>toast`.
* **Automatic `onModelContext` Command Scrubbing:** Automatically strips prior `/aid-modules`, `/print`, `/printf`, AM banners, and registered modules' `prefix`/`aliases` from `Recent Story:` so slash commands don't leak into future `continue` turns (`scrubInContext: false` opt-out and `scrubPatterns` supported).
* **Generic CSCP `spec.interop`:** `turnHold` and `foreignPatterns` support + [`docs/MODULE_INTEROP_HOWTO.md`](https://github.com/viosca/aid-modules/blob/main/docs/MODULE_INTEROP_HOWTO.md) for 3rd-party authors.

🔗 **GitHub (MIT, unminified):** https://github.com/viosca/aid-modules
```
