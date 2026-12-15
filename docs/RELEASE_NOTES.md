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

🔗 **GitHub:** https://github.com/viosca/aid-modules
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
