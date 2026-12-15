---
title: "AID-Modules"
short_description: "Standard module registry, CSCP v1.2 cross-slot turn arbitration, /print & /printf, FD redirections, and onModelContext command scrubbing (v1.2.1)"
tags: ["utility", "script", "library", "ams", "cscp", "modules"]
version: "1.2.1"
---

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
