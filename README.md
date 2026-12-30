# AID-Modules 📦

![aid-modules Hero Banner](assets/aid-modules-banner.jpg)

[![Node.js CI](https://img.shields.io/badge/tests-100%25%20passing-brightgreen.svg)]()
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-success.svg)]()
[![Specification: AMS v1.2.0](https://img.shields.io/badge/spec-AMS%20v1.2.0-purple.svg)](SPECIFICATION.md)
[![Protocol: CSCP v1.2.0](https://img.shields.io/badge/protocol-CSCP%20v1.2.0-blue.svg)](CSCP_SPECIFICATION.md)

> Standard module registry, dependency checker, and zero-collision discovery contract for **AI Dungeon** scripts and interactive fiction.

**AID-Modules** establishes an open standard for modular AI Dungeon scripting. It solves the friction of multi-creator adventures by providing transparent module registration, SemVer dependency checking, runtime discovery, the 3 Golden Rules of zero-collision scripting, and collision-proof in-game `/aid-modules` diagnostics.

---

## 🌟 Why AID-Modules?

AI Dungeon's **Script Management Run Order** allows creators and players to stack multiple independent scripts sequentially (`Script 1 ➔ Script 2 ➔ Script 3`). However, until now:

1. **No Standard Module Discovery:** Scripts could not determine what other libraries were loaded in the scene.
2. **Command Collisions & Downstream Starvation:** Scripts capturing generic commands (`/help`, `/reset`, `/diag`) starved downstream scripts of player inputs.
3. **Brittle Dependency Failures:** If Script B depended on Script A, missing scripts produced cryptic `ReferenceError` crashes rather than clean, user-friendly guidance.
4. **No Lineage Traceability:** When players encountered bugs in multi-mod adventures, authors had no way to verify which script versions were active.
5. **Namespace Collisions:** Different creators invented conflicting globals (`state.modules`, `globalThis.MODS`, `window.plugins`).

**AID-Modules**, the [**AMS v1.2.0 Specification**](SPECIFICATION.md), and the [**CSCP v1.2.0 Specification**](CSCP_SPECIFICATION.md) provide a complete, zero-dependency, open standard to unite the ecosystem.

> 🧭 **How Everything Plays Together:** See the [**Entity Ecosystem Guide**](docs/ENTITY_ECOSYSTEM_GUIDE.md) for the 4-slot waterfall (`AID-Modules` → `Entity-Cards` / `Inner-Entity` / `BONDS` / `Neme.sys` → `Loca-LoLa` last), Optimized Context coordination, `FD 0–4` redirection, and `AIDDict` / `SysDict` priority tiers. `aid-modules` v1.3.2 also bundles `AIDDict` with `am.ui` / `am.ui.help` English-fallback localization hooks.

---

## 🏗️ Architecture

AID-Modules operates on a **dual-layer discovery pattern**:

```
┌──────────────────────────────────────────────────────────────────┐
│  globalThis.AID_MODULES (Plain Object Dictionary)                │
│  - 100% backward-compatible direct storage                       │
│  - Any script can write without importing an external library    │
└─────────────────────────────────┬────────────────────────────────┘
                                  ▲
                                  │ (Syncs & Adopts)
                                  ▼
┌──────────────────────────────────────────────────────────────────┐
│  globalThis.AID (Registry Manager & API)                         │
│  - AID.register(spec)   - Validates spec & handles SemVer upgrades│
│  - AID.get(name)        - Retrieves module records & exports     │
│  - AID.has(name, range) - SemVer range checks (>=, ^, ~)         │
│  - AID.require(name)    - Safe dependency assertion with errors  │
│  - AID.report()         - Formatted manifest for /aid-modules command │
│  - AID.slashCommand()   - Binds /aid-modules to aid-getopt routers    │
└──────────────────────────────────────────────────────────────────┘
```

---

## 🚀 Installation & Usage in AI Dungeon

### Method 1: As a Standalone Script in Your Run Order (Recommended)
1. Open your scenario on [AI Dungeon](https://play.aidungeon.com/).
2. In **Details ➔ Player presentation**, toggle **Mark as Script** to ON.
3. In **Scripts ➔ Library**, copy and paste the contents of **[`library-aid-modules.js`](library-aid-modules.js)**.
4. Add [`src/input.js`](src/input.js), [`src/context.js`](src/context.js), and [`src/output.js`](src/output.js) to your **Input**, **Context**, and **Output** script tabs.
5. Place **AID-Modules** in **Slot 1** (the very **TOP**) of your scenario's **RUN ORDER**. Downstream scripts automatically discover and coordinate with it!

#### Recommended Multi-Slot Stack (No `AID-Getopt` Slot Needed)
* **Slot 1:** `AID-Modules` (`v1.2.0`) — CSCP v1.2 bus, Turn Arbitration, & `[Disabled]` badge reconciler
* **Slots 2 & 3 (either order):** `Entity Cards` (`v3.0.0`) + `Inner Entity (Minds)` (`v3.0.0`)

> [!NOTE]
> **`AID-Getopt` is no longer loaded as a Script Manager slot.** Both `Entity Cards` and `Inner Entity` bundle `aid-getopt` `v1.2.0` (`ungetopt`) internally, and `AID-Modules` handles `/aid-modules` natively. `AID-Getopt` remains available strictly as a developer library for creators writing custom slash commands.

### Method 2: Self-Bootstrapping (Bundled in Your Script)
If you are publishing a standalone script (like a dice roller or card engine) and want to be compliant without requiring users to install an extra script:
```javascript
// Register your module onto globalThis.AID_MODULES:
(globalThis.AID_MODULES ??= {})["my-dice"] = {
    name: "my-dice",
    version: "1.0.0",
    gitHash: "a1b2c3d",
    buildTime: "2026-11-06 20:00 UTC",
    author: "YourName",
    description: "Polyhedral dice roller for fantasy combat",
    exports: { roll: (d) => Math.floor(Math.random() * d) + 1 },
    diag: () => "my-dice v1.0.0 (a1b2c3d)"
};

// If the full AID manager is active, tell it to adopt:
if (typeof globalThis.AID?.register === "function") {
    globalThis.AID.register(globalThis.AID_MODULES["my-dice"]);
}
```

---

## 📖 API Reference

### `AID.register(moduleSpec)`
Registers a module following the [AMS v1.2.0 Specification](SPECIFICATION.md). If a newer version is already registered, older registrations are safely ignored.
```javascript
AID.register({
    name: "aid-getopt",
    version: "1.2.0",
    gitHash: "1f4e6c1",
    author: "Randy Viosca",
    description: "POSIX/GNU CLI flag parser (bundled library)",
    exports: AIDGetopt,
    diag: () => `AID-Getopt v1.2.0 (1f4e6c1)`
});
```

### `AID.has(name, [semverRange])`
Checks if a module is registered, with optional SemVer matching (`>=1.0.0`, `^1.0.0`, `~1.0.0`).
```javascript
if (AID.has("aid-getopt", ">=1.2.0")) {
    console.log("AID-Getopt is available!");
}
```

### `AID.require(name, [semverRange])`
Returns the module's public `exports`. Throws a descriptive, user-friendly error if missing or if the version does not satisfy the range.
```javascript
const getopt = AID.require("aid-getopt", "^1.2.0");
```

### `AID.get(name)`
Retrieves the full module metadata record (or `null` if not found).

### `AID.list()`
Returns an array of all registered module records.

### `AID.report([options])`
Generates a formatted summary report for in-game display or diagnostics.
```javascript
console.log(AID.report({ verbose: true }));
```

```text
==================================================================
  📦 Active AI Dungeon Modules (3 loaded)
==================================================================
• aid-modules v1.2.0
  Standard module registry and CSCP coordinator for AI Dungeon
• entity-cards v3.0.0
  Named Entity Recognition Story Cards for characters & lore
• inner-entity v3.0.0
  Autonomous character minds and reflections [minds]
==================================================================
```

### `AID.slashCommand(app)`
Automatically binds a collision-proof `/aid-modules` (alias `/aid-module`) slash command to an [`aid-getopt`](https://github.com/viosca/aid-getopt) command router!

### Built-in `/print`, `/printf`, FD Redirection & Context Scrubbing
When `AID-Modules` runs in the waterfall:
- **`/print` & `/printf`:** Shell utilities with smart-default `0>null` echo suppression (`>+action` echoes the command first, `>-toast` routes to toast silently, `>llm` injects into `onModelContext`).
- **FD Redirections on `/aid-modules`:** Supports `0>null`, `>toast`, `>llm`, `>-toast`, `>+action`, `2>null`, etc.
- **Automatic `onModelContext` Command Scrubbing:** Strips prior `/aid-modules`, `/aid-module`, `/print`, `/printf`, AM report banners, and all registered modules' `prefix`/`aliases` command lines from `text` so they do not leak into future `continue` LLM prompts. Modules can opt out with `scrubInContext: false` or supply `scrubPatterns` in `register(spec)` / `cscp.announce()`.
- **3rd-Party Porting Guide:** See **[`docs/MODULE_INTEROP_HOWTO.md`](docs/MODULE_INTEROP_HOWTO.md)** for `spec.interop` (`turnHold`, `foreignPatterns`) and FD redirection integration.

---

## 📜 Specifications

- **[AI Dungeon Module Specification (AMS v1.2.0)](SPECIFICATION.md):** Module records, SemVer dependency checking, the 3 Golden Rules of zero-collision scripting, and intra-VM registries.
- **[Cross-Slot Coordination Protocol Specification (CSCP v1.2.0)](CSCP_SPECIFICATION.md):** Inter-VM steganographic data bus, 16-Variation-Selector StoryCard DLL hydration, capability negotiation, turn arbitration, and multi-script waterfall coordination.

---

## 🧪 Testing

AID-Modules includes automated test coverage verifying registration, SemVer ranges, upgrade precedence, dictionary backward compatibility, and `/aid-modules` command integration:

```bash
npm test
```

```
==================================================================
  TEST SUITE: AID-Modules (Standard Module Registry)
==================================================================
   ✔ Module registration, retrieval, and exports verified
   ✔ SemVer range matching (>=, ^, ~, <) verified
   ✔ Upgrade precedence (newer version wins, older ignored) verified
   ✔ 100% backward compatibility with globalThis.AID_MODULES dictionary verified
   ✔ AID.require() returns exports and provides clear error messages for missing dependencies
   ✔ AID.report() formats clean multiline manifest
   ✔ Event bus ('register' / 'unregister') verified
   ✔ In-game /aid-modules & /aid-module slash commands integrated with aid-getopt
==================================================================
  🎉 ALL AID-Modules TESTS PASSED (100% SUCCESS)
==================================================================
```

See **[TEST_RESULTS.md](TEST_RESULTS.md)** for the latest verified test summary.

---

## 📄 License

MIT © Randy Viosca ([@Random_Variable](https://github.com/viosca)) — all source and distribution artifacts are purposefully kept unminified and unobfuscated so anyone can read, inspect, copy, or reuse them freely.
