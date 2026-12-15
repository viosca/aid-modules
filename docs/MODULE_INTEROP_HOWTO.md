# HOWTO: Building or Porting a Module for `AID-Modules` (`AM`) + `Entity-Cards` (`EC`) + `Inner-Entity` (`IE`)

This guide explains how to build a new AI Dungeon script module—or port an existing script—so it plays cleanly in the same QuickJS multi-slot waterfall alongside **`AID-Modules` (`AM`)**, **`Entity-Cards` (`EC`)**, and **`Inner-Entity` (`IE`)**.

---

## 1. Golden Rule: Don't Bundle Duplicate Engines
Each slot in AI Dungeon runs in an isolated QuickJS VM:
- **Never bundle your own copy of `InnerSelf` or `AutoCards`.** Let `IE` own character minds and `EC` own NER Story Cards.
- **If porting an existing script** that bundles `InnerSelf` (like `BONDS` `RepPsnDwdRkg`), check `storyCards` for `Inner Entity [ON]` (or CSCP `packet.modules["inner-entity"]`) and **yield your bundled mind engine**—otherwise `IE` will detect the conflict and stand down to prevent double-mind collisions.

---

## 2. Tier 1 (Recommended): Native CSCP + `spec.interop`

### Step 1: Hydrate CSCP & Announce Your Module
Include `loadCSCP()` (see `library-cscp-loader.js` in `aid-modules`) and announce on every lifecycle hook (`input`, `context`, `output`):

```js
const cscp = typeof loadCSCP === "function" ? loadCSCP() : null;
const myUid = cscp ? cscp.getSlotUid("my-module") : "my-module";
const curTurn = (typeof info === "object" && Number.isInteger(info?.actionCount)) ? info.actionCount : -1;

if (cscp && typeof cscp.announce === "function") {
    cscp.announce({
        name: "my-module",
        version: "1.0.0",
        provides: ["my-module"],
        prefix: "/my",
        commands: ["/my"],
        configCards: ["My Module"],
        interop: {
            // Optional: yield IE & EC for this turn when your module needs exclusive LLM output
            turnHold: needExclusiveTurn ? curTurn : undefined,
            // Optional: up to 16 regex strings (<= 160 chars each)
            // Protects matching output lines (from _-stripping/sanitization) AND matching Story Card titles
            foreignPatterns: [
                "^\\{my_tag:",
                "^My Module:"
            ]
        }
    }, { phase: hookPhase, slotUid: myUid });
}
```

**What `spec.interop` & command registration give you automatically (zero changes in `IE` or `EC`):**
- `IE` and `EC` both run `cscp-interop` via their generic `InteropPort`:
  - `turnHold === curTurn` pauses `IE` thought prompting and `EC` spontaneous card generation/compression.
  - `foreignPatterns` preserves matching lines verbatim in `onOutput` and prevents `EC` from scanning matching Story Cards as entities.
- `AID-Modules` automatically scrubs registered `prefix` and `aliases` command lines from `onModelContext` `text` so prior slash commands don't leak to the story LLM on `continue` turns.
  - Set `scrubInContext: false` on `register(spec)` / `cscp.announce(spec)` if your command should remain visible to the LLM.
  - Optionally pass `scrubPatterns: ["..."]` (array of regex strings, max 8) to also scrub multi-line output banners if echoed into story history.

### Step 2: Respect Turn Arbitration
Before running your own `onModelContext` injection or `onOutput` text mutation:
```js
const foreignBusy = Boolean(cscp && (
    (typeof cscp.isForeignCommand === "function" && cscp.isForeignCommand(myUid, "my-module")) ||
    (typeof cscp.isForeignTask === "function" && cscp.isForeignTask(myUid, "my-module"))
));
```
- When your slash command runs normally (delivering command output without an AI turn), call `cscp.claimCommand("/my", { slotUid: myUid, moduleName: "my-module" })`.
- When your command is redirected with **`>llm`**, do **not** claim a blocking command lock—push the output to `state._aid_fd.llmQueue` and let `onModelContext` run.

### Step 3: Support Shell FD Redirections (`AIDGetopt`)
Use `AIDGetopt` (bundled or via `globalThis.AIDGetopt`) so your slash commands automatically support `0>null`, `>toast`, `>llm`, `>-toast`, `>+action`, `2>null`, etc.:

```js
const redir = AIDGetopt.parseRedirections(argsStr);
const cli = AIDGetopt.getopt(redir.cleanArgs, mySpec);
// In onInput: honor redir.redirects[0] ("null" | "toast" | "llm" -> text = "\u200B")
// In onOutput: deliver via AIDGetopt.routeOutput({ stdout: out, stderr: err }, redir.redirects, { state, info });
```

### Step 4: Use Append-Only Toasts (`state.message`)
Never blindly assign `state.message = "..."`—that overwrites toasts from `AM`, `EC`, `IE`, or peer scripts on the same turn.
- Either use `AIDGetopt.routeOutput(...)` (which manages `_aid_toast_turn` automatically), or check `state._aid_toast_turn === curTurn` and append `\n` when `state.message` is already non-empty.

---

## 3. Tier 2 (Non-CSCP Scripts): `Inner Self Hand-over` / `Hand-out`
If an external script does not use CSCP (like `neme.sys` `h1pPJGLt3e1k`), it can coordinate with `IE` and `EC` using Story Cards:
- **Write `Inner Self Hand-over: <Name>`** with JSON in `card.description`:
  ```json
  {
    "v": 1,
    "turn": 12,
    "holdTurn": 12,
    "people": [{ "name": "Elena", "aliases": ["El"], "caps": ["Vale"] }],
    "quiet": ["Marcus"],
    "retired": [],
    "noGrowth": [],
    "lines": { "Elena": "Hint injected into Elena's thought prompt." },
    "compact": false,
    "scene": ["Elena"]
  }
  ```
- **Read `Inner Self Hand-out`** (`keys: "innerself_handout"`): `IE` updates `description` each `onModelContext` with `{ v: 1, from: "Inner Self", turn, hook: "context", asked, key, build }`.

---

## 4. Recommended Script Order & Testing
- **Recommended Script Manager order:** `AID-Modules` $\to$ `Entity-Cards` $\to$ `Inner-Entity` $\to$ `YourModule`
- **Multi-VM unit test:** Use `createSlotVM` from `aid-testlib/unit` to execute `AM -> EC -> IE -> YourModule` across separate `vm` contexts with shared `storyCards` and `history`.
- **Live draft test (`viewPublished: false`):** Use `aid-testlib/live` (`runSuite`) against an unpublished draft scenario—never `publishScenario` in automated tests.
