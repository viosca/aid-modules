# Discord Announcement & Thread Update Kit: AID-Modules

> **Note on Discord Markdown:** Discord uses a simplified Markdown engine. It does not support tables, HTML tags, or complex styling. The copy below uses Discord-safe formatting (headers, bold, bullet points `•`, backticks, code blocks, and blockquotes). Every post is verified to be under Discord's 2,000-character limit.

---

## Part 1: Thread Reply (Post This as a New Reply in Your Existing Thread)

```markdown
📦 **AID-Modules v1.2.0 Update: CSCP v1.2 Turn Arbitration, `SysConfig` Hygiene & 3-Slot Stack**

A new release is live for **AID-Modules** (AMS v1.2.0 / CSCP v1.2.0)!

### 🌟 What's New in v1.2.0:
• **CSCP v1.2 Turn Arbitration:** Adds priority-aware command and LLM task locks (`claimCommand` / `claimTask`) across isolated QuickJS script VMs so concurrent slots never talk over each other during a turn.
• **Clean `System Modules [ON]` Card (`SysConfig`):** Moves control & shared CSCP bus state into the dedicated `SysConfig` card category (away from narrative lore tabs), cleans up duplicate copies, and migrates older saves automatically.
• **Live `[Disabled]` Slot Reconciler:** Automatically detects when a downstream CSCP script is toggled OFF in AI Dungeon's Script Manager and flips its `SysConfig` card title badge to `[Disabled]` (restoring `[ON]` when re-enabled).
• **Fewer Slots Needed (`AID-Getopt` No Longer Required):** `Entity Cards` (`v3.0.0`) and `Inner Entity` (`v3.0.0`) now bundle `aid-getopt` directly, and `AID-Modules` handles `/aid-modules` natively—just put **AID-Modules in Slot 1**!
• **Collision-Free Commands:** Removed bare `/help` squatting so RPG scenarios keep their own `/help` commands untouched.

### 🎮 In-Game Commands:
• `/aid-modules -v`, `--version` — Lists active modules, SemVer versions, slot order & turn locks
• `/aid-modules -h`, `--help` — Command help (or toggle `shared`/`dedicated` card storage)

🔗 **GitHub & Specs:** https://github.com/viosca/aid-modules
```

---

## Part 2: Improved Original Post (OP) for the Thread

```markdown
📦 **[RELEASE] AID-Modules v1.2.0 — Cross-Slot Coordination Kernel for AI Dungeon (AMS / CSCP v1.2.0)**

Running multiple scripts in an adventure shouldn't cause silent collisions, lost lore, or cryptic errors. **AID-Modules** provides a zero-dependency module registry and Cross-Slot Coordination Protocol (CSCP v1.2) so independent AI Dungeon scripts coordinate cleanly across isolated VMs!

Place **AID-Modules** in **Slot 1** (top) of Script Management whenever stacking **Entity Cards (`v3.0.0`)**, **Inner Entity (`v3.0.0`)**, or other CSCP-compatible scripts. *(No separate `AID-Getopt` slot needed!)*

🌟 **Key Capabilities:**
• **Cross-Slot Coordination (CSCP v1.2):** Dynamic capability negotiation and turn arbitration (`claimCommand` / `claimTask`) across isolated QuickJS slots.
• **`SysConfig` Hygiene & `[Disabled]` Reconciler:** Uses `System Modules [ON]` (`SysConfig`), removes accidental UI duplicates, and marks toggled-off slots `[Disabled]` without erasing user settings.
• **Upgrade Precedence & SemVer Checks:** Newer versions cleanly take precedence; check dependencies with `AID.has(name, range)` and `AID.require(name)`.
• **Live Diagnostics & Help:** Type `/aid-modules -v` to inspect loaded scripts, versions, authors, and active cross-slot commands.

🧩 **Recommended Stack:**
• Slot 1: `AID-Modules` (`v1.2.0`)
• Slots 2 & 3 (either order): `Entity Cards` (`v3.0.0`) + `Inner Entity (Minds)` (`v3.0.0`)

🔗 **Add to your Scenario (Script Loader):**
https://play.aidungeon.com/script/jHwEbn7_bYGC/aid-modules?source=profile&tss_user=Random_Variable&tss_ct=scenario

📖 **GitHub & Specs:**
• Repository: https://github.com/viosca/aid-modules
• AMS Spec: https://github.com/viosca/aid-modules/blob/main/SPECIFICATION.md
• CSCP Spec: https://github.com/viosca/aid-modules/blob/main/CSCP_SPECIFICATION.md
```

---

## Part 3: Unified Ecosystem Announcement (Overarching Post)

```markdown
🚀 **AI Dungeon Modular Ecosystem v3.0.0 + CSCP v1.2 Is Live!** 📦📇🎭

Major updates are now live across **AID-Modules (`v1.2.0`)**, **Entity Cards (`v3.0.0`)**, and **Inner Entity (`v3.0.0`)**!

### ⚡ Simpler Setup — No `AID-Getopt` Slot Needed!
`aid-getopt` (`v1.2.0`) is now bundled inside **Entity Cards** and **Inner Entity** (`AID-Getopt` on AID is now dev-library only). You can run either script **Solo (1 slot)**, or stack all three cleanly in Script Manager:
• **Slot 1:** `AID-Modules` (`v1.2.0`) — *only needed when stacking multiple scripts*
• **Slots 2 & 3 (either order):** `Entity Cards` (`v3.0.0`) + `Inner Entity (Minds)` (`v3.0.0`)

### 🌟 What's New?
📦 **AID-Modules (`v1.2.0`):** CSCP v1.2 Turn Arbitration across isolated VMs, `System Modules [ON]` (`SysConfig`), and `[Disabled]` slot reconciliation.
📇 **Entity Cards (`v3.0.0`):** Clean `SysConfig` (`Auto-Cards [OFF|ON]`, `Entity Cards [OFF|ON]`) & `SysTask` card tabs, persistent settings, `6B` auto-respawn if deleted, and **Manual Mode** (`/ec --manual`, `/ec --scan`, `/ec --next`)!
🎭 **Inner Entity (`v3.0.0`):** Pure Modular Minds engine (`Inner Entity [ON|OFF]` in `SysConfig`), `6B` NPC list auto-respawn, duplicate/lore collision guards, and bundled `aid-getopt` `v1.2.0`.

🔗 **Repositories:**
• https://github.com/viosca/aid-modules
• https://github.com/viosca/Entity-Cards
• https://github.com/viosca/Inner-Entity
```
