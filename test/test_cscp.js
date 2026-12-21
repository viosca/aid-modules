"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const AID = require("../src/aid-modules");
const CSCPClient = require("../src/cscp-client");
const { createSlotVM: createAidSlotVM } = require("aid-testlib/unit");

console.log("==================================================================");
console.log("  TEST SUITE: CSCP Server & Client (Multi-VM Cross-Slot Protocol)");
console.log("==================================================================");

const SRC_MODULES_PATH = path.resolve(__dirname, "../src/aid-modules.js");
const SRC_CLIENT_PATH = path.resolve(__dirname, "../src/cscp-client.js");
const LIB_MODULES_PATH = path.resolve(__dirname, "../library-aid-modules.js");

const clientCode = fs.readFileSync(SRC_CLIENT_PATH, "utf8");
const serverCode = fs.readFileSync(LIB_MODULES_PATH, "utf8");

// 1. Strict Domain Agnosticism Verification
{
    const modSrc = fs.readFileSync(SRC_MODULES_PATH, "utf8");
    const cliSrc = fs.readFileSync(SRC_CLIENT_PATH, "utf8");
    const forbidden = ["entity-cards", "inner-entity", "Auto-Cards", "Inner Self", "EntityCards", "InnerEntity"];
    for (const term of forbidden) {
        assert(!modSrc.includes(term), `aid-modules.js must be domain-agnostic (found forbidden term: ${term})`);
        assert(!cliSrc.includes(term), `cscp-client.js must be domain-agnostic (found forbidden term: ${term})`);
    }
    console.log("   ✔ Domain-agnostic verification passed (zero hardcoded knowledge of other modules)");
}

// 2. Serialization & Deserialization (Including Unicode & Emoji Safety)
{
    const payload = {
        v: 1,
        t: "42:84",
        p: "context",
        mode: "dedicated",
        meta: "🎭 Unicode & Emoji Safe — αβγ",
        slots: {
            "slot-1a2b": { uid: "slot-1a2b", buildType: "all-in-one", provides: ["cap-a", "cap-b"] }
        }
    };

    const stamped = CSCPClient.serialize(payload);
    assert(stamped.startsWith(CSCPClient.STAMP_START), "Serialized frame must start with STAMP_START");
    assert(stamped.endsWith(CSCPClient.STAMP_END), "Serialized frame must end with STAMP_END");
    assert.strictEqual(CSCPClient.hasStamp("visible-key" + stamped), true);

    // Visible text must remain untouched when stripped
    const carrier = "github.com/viosca/aid-modules" + stamped;
    assert.strictEqual(CSCPClient.strip(carrier), "github.com/viosca/aid-modules");

    // Round-trip decode
    const decoded = CSCPClient.deserialize(carrier);
    assert.deepStrictEqual(decoded, payload);

    // Mode alias normalization verification
    assert.strictEqual(CSCPClient.normalizeCardMode("dedicated"), "dedicated");
    assert.strictEqual(CSCPClient.normalizeCardMode("dashboard"), "dedicated");
    assert.strictEqual(CSCPClient.normalizeCardMode("visible"), "dedicated");
    assert.strictEqual(CSCPClient.normalizeCardMode(true), "dedicated");
    assert.strictEqual(CSCPClient.normalizeCardMode("shared"), "shared");
    assert.strictEqual(CSCPClient.normalizeCardMode("piggyback"), "shared");
    assert.strictEqual(CSCPClient.normalizeCardMode("stealth"), "shared");
    assert.strictEqual(CSCPClient.normalizeCardMode("headless"), "shared");
    assert.strictEqual(CSCPClient.normalizeCardMode(false), "shared");

    console.log("   ✔ CSCP serialize(), deserialize(), strip(), aliases, and Unicode round-trip verified");
}

// Helper to run code in an isolated QuickJS-like VM context with per-slot state
const createSlotVM = (storyCards, info, history, state) =>
    createAidSlotVM({ storyCards, info, history, state });

// 3. Multi-VM Waterfall Discovery & Option B Dedicated System Modules Card
{
    const sharedCards = [];
    const sharedInfo = { actionCount: 10 };
    const sharedHistory = new Array(20).fill({ text: "action" });

    const stateSlot1 = {}; // Slot 1: aid-modules Server
    const stateSlot2 = {}; // Slot 2: Standalone Module A (uses cscp-client only)
    const stateSlot3 = {}; // Slot 3: Modular Module B (uses cscp-client only)

    // Turn 10 Context Phase: Run Slot 1 -> Slot 2 -> Slot 3 in completely isolated VMs
    {
        const vm1 = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot1);
        vm.runInContext(serverCode, vm1.ctx);
        vm1.sandbox.AID.hook("context", "Story context", false);

        const vm2 = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot2);
        vm.runInContext(clientCode, vm2.ctx);
        vm2.sandbox.AID_CSCP.announce({
            name: "weather-engine",
            version: "2.1.0",
            buildType: "standalone",
            provides: ["weather-sim"],
            prefix: "/weather",
            aliases: ["/wt"],
            description: "Dynamic procedural weather system"
        }, { phase: "context" });

        const vm3 = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot3);
        vm.runInContext(clientCode, vm3.ctx);
        vm3.sandbox.AID_CSCP.announce({
            name: "quest-journal",
            version: "1.4.2",
            buildType: "modular",
            provides: ["quest-tracking"],
            prefix: "/quest",
            description: "Autonomous quest log tracker"
        }, { phase: "context" });
    }

    // Verify Option B created exactly 1 "System Modules [ON]" card with type "SysConfig"
    const dedCards = sharedCards.filter(c => c.title === "System Modules [ON]");
    assert.strictEqual(dedCards.length, 1, "Option B must create exactly 1 System Modules [ON] card");
    const dedCard = dedCards[0];
    assert.strictEqual(dedCard.type, "SysConfig", "Dedicated System Modules card must use type SysConfig");
    assert(CSCPClient.hasStamp(dedCard.keys), "Dedicated card keys must hold the zero-width CSCP stamp");
    assert(dedCard.entry.includes("Active Script Slots (3 detected)"), "Dashboard entry must list all 3 slots");
    assert(dedCard.entry.includes("aid-modules v1.3.0"), "Dashboard must show Slot 1 aid-modules");
    assert(dedCard.entry.includes("weather-engine v2.1.0 -> /weather, /wt"), "Dashboard must show Slot 2 weather-engine");
    assert(dedCard.entry.includes("quest-journal v1.4.2 -> /quest"), "Dashboard must show Slot 3 quest-journal");
    assert(dedCard.entry.includes("Status: Healthy (0 collisions)"), "Dashboard must report 0 collisions");

    // Next Turn Input Phase: Slot 1 (aid-modules) runs FIRST and inspects registry via report()
    sharedInfo.actionCount = 11;
    {
        const vm1 = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot1);
        vm.runInContext(serverCode, vm1.ctx);
        vm1.sandbox.AID.hook("input", "/aid-modules -v");

        assert.strictEqual(vm1.sandbox.AID.has("weather-engine", "^2.0.0"), true, "Slot 1 must discover Slot 2 across VMs");
        assert.strictEqual(vm1.sandbox.AID.has("quest-journal", ">=1.4.0"), true, "Slot 1 must discover Slot 3 across VMs");

        const report = vm1.sandbox.AID.report({ verbose: true });
        assert(report.includes("Active AI Dungeon Modules (3 loaded)"));
        assert(report.includes("dedicated (Dedicated System Modules Card)"));
        assert(report.includes("weather-engine v2.1.0"));
        assert(report.includes("quest-journal v1.4.2"));
    }

    console.log("   ✔ Multi-VM discovery & Dedicated System Modules dashboard verified");
}

// 4. Transition from Dedicated Card Mode to Shared (Piggyback) Mode
{
    const existingConfigCard = {
        title: "Configure \nCustom Engine",
        type: "class",
        keys: "custom-engine-key",
        entry: "> Enable Custom Engine: true",
        description: "Settings for Custom Engine"
    };
    const sharedCards = [existingConfigCard];
    const sharedInfo = { actionCount: 1 };
    const sharedHistory = [];
    const stateSlot1 = {};

    // Start in "dedicated" mode (default)
    const vm1 = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot1);
    vm.runInContext(serverCode, vm1.ctx);
    vm1.sandbox.AID.hook("context", "Context", false);

    assert.strictEqual(sharedCards.some(c => c.title === "System Modules [ON]"), true, "Dedicated card initially present");

    // Player edits the dedicated card in-game: sets "Carrier card mode: shared" (or "piggyback" / "stealth")
    const dedCard = sharedCards.find(c => c.title === "System Modules [ON]");
    dedCard.entry = dedCard.entry.replace("Carrier card mode: dedicated", "Carrier card mode: shared");

    // Next hook invocation detects the toggle, removes the dedicated card, and piggybacks onto "Configure \nCustom Engine"
    vm1.sandbox.AID.hook("output", "Output");

    assert.strictEqual(sharedCards.some(c => c.title === "System Modules [ON]"), false, "Dedicated card must be removed when switched to shared mode");
    assert.strictEqual(CSCPClient.hasStamp(existingConfigCard.keys), true, "Stamp must be transferred to existing Configure card in shared mode");
    assert.strictEqual(CSCPClient.strip(existingConfigCard.keys), "custom-engine-key", "Original visible keys on carrier card must remain intact");

    const pkt = CSCPClient.deserialize(existingConfigCard.keys);
    assert.strictEqual(pkt.mode, "shared");
    console.log("   ✔ Dedicated -> Shared (piggyback) live toggle and zero-extra-card carrier verified");
}

// 5. Monolith (All-in-One) vs. Standalone Capability Collision, Live Slot Reordering, and Slot Removal
{
    const sharedCards = [];
    const sharedInfo = { actionCount: 20 };
    const sharedHistory = new Array(40).fill({ text: "turn" });

    const stateStandalone = {}; // Standalone "lore-engine" providing ["lore-indexer"]
    const stateMonolith = {};   // All-in-One "mega-suite" providing ["mind-sim", "lore-indexer", "cli-router"]

    function runStandaloneSlot(phase) {
        const v = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateStandalone);
        vm.runInContext(clientCode, v.ctx);
        return v.sandbox.AID_CSCP.announce({
            name: "lore-engine",
            version: "3.0.0",
            buildType: "standalone",
            provides: ["lore-indexer"],
            prefix: "/lore"
        }, { phase });
    }

    function runMonolithSlot(phase) {
        const v = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateMonolith);
        vm.runInContext(serverCode, v.ctx);
        return v.sandbox.AID.cscp.announce({
            name: "mega-suite",
            version: "3.0.0",
            buildType: "all-in-one",
            provides: ["mind-sim", "lore-indexer", "cli-router"],
            prefix: "/mega"
        }, { phase });
    }

    // Turn 20: Slot 1 = Standalone, Slot 2 = Monolith
    let res1 = runStandaloneSlot("context");
    let res2 = runMonolithSlot("context");

    assert.strictEqual(res1.isColliding, false);
    assert.deepStrictEqual(Array.from(res1.active), ["lore-indexer"]);
    assert.strictEqual(res2.isColliding, true, "Downstream monolith must detect collision on lore-indexer");
    assert.deepStrictEqual(Array.from(res2.active), ["mind-sim", "cli-router"], "Monolith keeps non-colliding capabilities active");
    assert.deepStrictEqual(Array.from(res2.yielded), ["lore-indexer"], "Monolith yields only the colliding capability");

    // Turn 21: Player drags Monolith (Slot 2) ABOVE Standalone (Slot 1) in Adventure Mode!
    sharedInfo.actionCount = 21;
    let rev1 = runMonolithSlot("context");
    let rev2 = runStandaloneSlot("context");

    assert.deepStrictEqual(Array.from(rev1.active), ["mind-sim", "lore-indexer", "cli-router"], "Upstream monolith now claims all 3 capabilities");
    assert.deepStrictEqual(Array.from(rev1.yielded), []);
    assert.strictEqual(rev2.isColliding, true, "Downstream standalone now yields lore-indexer");
    assert.deepStrictEqual(Array.from(rev2.yielded), ["lore-indexer"]);

    // Turn 22: Player deletes the redundant Standalone slot, leaving only the Monolith
    sharedInfo.actionCount = 22;
    let solo = runMonolithSlot("context");
    // Advance to Turn 23 to trigger turn-boundary pruning of unexecuted slots
    sharedInfo.actionCount = 23;
    solo = runMonolithSlot("context");

    assert.strictEqual(solo.isColliding, false, "Collision must self-heal when duplicate slot is removed");
    assert.strictEqual(solo.collisions.length, 0);
    assert.strictEqual(Object.keys(solo.packet.slots).length, 1, "Deleted slot must be pruned from registry");

    console.log("   ✔ Monolith partial-capability yielding, live slot reordering, and slot removal self-healing verified");
}

// 6. Variation-Selector (\uFE00..\uFE0F) DLL Export & Dynamic Loader Bootstrap Across VMs
{
    const loaderPath = path.resolve(__dirname, "../src/cscp-loader.js");
    const loaderCode = fs.readFileSync(loaderPath, "utf8");

    const sharedCards = [];
    const sharedInfo = { actionCount: 50 };
    const sharedHistory = new Array(100).fill({ text: "turn" });

    const stateServer = {};      // Slot 1: AID-Modules Server (exports DLL)
    const stateThinClientA = {}; // Slot 2: Thin Client (ONLY has 15-line cscp-loader.js!)
    const stateThinClientB = {}; // Slot 3: Thin Client (ONLY has 15-line cscp-loader.js!)

    // 1. Slot 1 (Server) runs and exports the 16-Variation-Selector DLL into storyCards
    const vmServer = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateServer);
    vm.runInContext(serverCode, vmServer.ctx);
    vmServer.sandbox.AID.hook("context", "Story context", false);

    const dedCard = sharedCards.find(c => c.title === "System Modules [ON]");
    assert(dedCard, "Dedicated card must exist");
    assert(CSCPClient.hasDLL(dedCard.keys), "Dedicated card keys must contain the Variation-Selector (\uFE00..\uFE0F) DLL frame");
    assert(dedCard.entry.includes("Client DLL Exported: Yes (Variation-Selector FE00..FE0F)"));

    // 2. Slot 2 (Thin Client A) runs in a brand-new isolated VM with ONLY cscp-loader.js!
    const vmThinA = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateThinClientA);
    assert.strictEqual(vmThinA.sandbox.AID_CSCP, undefined, "Thin VM starts with zero CSCP library");
    vm.runInContext(loaderCode, vmThinA.ctx);

    const t0 = process.hrtime.bigint();
    const dynamicCSCP_A = vmThinA.sandbox.loadCSCP();
    const elapsedMs = Number(process.hrtime.bigint() - t0) / 1e6;

    assert(dynamicCSCP_A, "loadCSCP() must dynamically decode and instantiate AID_CSCP from storyCard DLL");
    assert.strictEqual(typeof dynamicCSCP_A.announce, "function");
    assert.notStrictEqual(dynamicCSCP_A.gitHash, "dev", "Dynamically loaded DLL client must have stamped gitHash");

    dynamicCSCP_A.announce({
        name: "thin-client-alpha",
        version: "1.0.5",
        buildType: "modular",
        provides: ["alpha-cap"],
        prefix: "/alpha"
    }, { phase: "context" });

    // 3. Slot 3 (Thin Client B) also loads from storyCard DLL and collides on "alpha-cap"
    const vmThinB = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateThinClientB);
    vm.runInContext(loaderCode, vmThinB.ctx);
    const dynamicCSCP_B = vmThinB.sandbox.loadCSCP();
    const bRes = dynamicCSCP_B.announce({
        name: "thin-client-beta",
        version: "2.0.0",
        buildType: "standalone",
        provides: ["alpha-cap", "beta-cap"],
        prefix: "/beta"
    }, { phase: "context" });

    assert.strictEqual(bRes.isColliding, true, "Dynamically loaded client B must detect collision with client A");
    assert.deepStrictEqual(Array.from(bRes.active), ["beta-cap"]);
    assert.deepStrictEqual(Array.from(bRes.yielded), ["alpha-cap"]);
    assert(CSCPClient.hasDLL(dedCard.keys), "DLL frame must be preserved after downstream thin clients write to the card");

    console.log(`   ✔ Variation-Selector (FE00..FE0F) DLL export & thin-client loadCSCP() verified (decode+eval: ${elapsedMs.toFixed(2)} ms)`);
}

// 7. CSCP v1.2 Turn Arbitration & Hook Files Across Multi-VM DLL Clients
{
    const loaderPath = path.resolve(__dirname, "../src/cscp-loader.js");
    const loaderCode = fs.readFileSync(loaderPath, "utf8");
    const inputHookCode = fs.readFileSync(path.resolve(__dirname, "../src/input.js"), "utf8");
    const contextHookCode = fs.readFileSync(path.resolve(__dirname, "../src/context.js"), "utf8");
    const outputHookCode = fs.readFileSync(path.resolve(__dirname, "../src/output.js"), "utf8");

    const sharedCards = [];
    const sharedInfo = { actionCount: 60 };
    const sharedHistory = new Array(10).fill({ text: "prev" });

    const stateSlot1 = {}; // AID-Modules
    const stateSlot2 = {}; // Thin DLL Client A
    const stateSlot3 = {}; // Thin DLL Client B

    // 7a. Hook execution (input -> history push -> context -> output) for /aid-modules -v
    {
        const vm1In = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot1);
        vm.runInContext(serverCode, vm1In.ctx);
        vm1In.sandbox.text = "/aid-modules -v";
        const inRes = vm.runInContext(inputHookCode, vm1In.ctx);
        assert.strictEqual(inRes.text, "/aid-modules -v");
        assert.strictEqual(vm1In.sandbox.AID.cscp.isForeignCommand(), false, "Claiming slot must not treat own command as foreign");
        const cmdLock = vm1In.sandbox.AID.cscp.getCommand();
        assert(cmdLock && cmdLock.cmd === "/aid-modules", "AID.input must claim /aid-modules command lock");

        // Slot 2 DLL client on input sees foreign command
        const vm2In = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot2);
        vm.runInContext(loaderCode, vm2In.ctx);
        const cscp2In = vm2In.sandbox.loadCSCP();
        assert.strictEqual(cscp2In.fromDLL, true, "Slot 2 must use DLL-hydrated CSCP v1.2 client");
        assert.strictEqual(cscp2In.protocolVersion, "1.2.0", "DLL client must expose protocolVersion 1.2.0");
        cscp2In.announce({ name: "lore-mod", version: "1.0.0", provides: ["lore"] }, { phase: "input" });
        assert.strictEqual(cscp2In.isForeignCommand(), true, "Slot 2 must see Slot 1 command claim as foreign on input");

        // Emulate AI Dungeon pushing player command to history before onModelContext on the SAME actionCount
        sharedHistory.push({ text: "/aid-modules -v" });

        const vm1Ctx = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot1);
        vm.runInContext(serverCode, vm1Ctx.ctx);
        vm1Ctx.sandbox.text = "Context text";
        vm1Ctx.sandbox.stop = false;
        const ctxRes = vm.runInContext(contextHookCode, vm1Ctx.ctx);
        assert.strictEqual(ctxRes.text, "Context text");
        assert.strictEqual(ctxRes.stop, false, "Slash commands must NOT set stop=true on context (AI Dungeon would skip onOutput)");

        const vm2Ctx = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot2);
        vm.runInContext(loaderCode, vm2Ctx.ctx);
        const cscp2Ctx = vm2Ctx.sandbox.loadCSCP();
        cscp2Ctx.announce({ name: "lore-mod", version: "1.0.0", provides: ["lore"] }, { phase: "context" });
        assert.strictEqual(cscp2Ctx.isForeignCommand(), true, "Command lock must remain fresh after history.length + 1 in context");

        const vm1Out = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot1);
        vm.runInContext(serverCode, vm1Out.ctx);
        vm1Out.sandbox.text = "LLM output to replace";
        const outRes = vm.runInContext(outputHookCode, vm1Out.ctx);
        assert(outRes.text.includes("Active AI Dungeon Modules"), "AID.output must emit /aid-modules report");
        assert(outRes.text.includes("CSCP Bus: v1.2.0"), "Verbose report must display CSCP v1.2.0");
        assert(outRes.text.includes("Turn Locks: cmd=/aid-modules"), "Verbose report must display active Turn Locks");

        const vm2Out = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot2);
        vm.runInContext(loaderCode, vm2Out.ctx);
        const cscp2Out = vm2Out.sandbox.loadCSCP();
        cscp2Out.announce({ name: "lore-mod", version: "1.0.0", provides: ["lore"] }, { phase: "output" });
        assert.strictEqual(cscp2Out.isForeignCommand(), true, "Command lock must remain fresh through output phase");
    }

    // 7b. Automatic expiry on next actionCount AND task priority preemption across DLL clients
    {
        sharedInfo.actionCount = 61;

        const vm1 = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot1);
        vm.runInContext(serverCode, vm1.ctx);
        vm1.sandbox.AID.hook("context", "Turn 61 context", false);
        assert.strictEqual(vm1.sandbox.AID.cscp.getCommand(), null, "Command lock must expire on next actionCount");
        assert.strictEqual(vm1.sandbox.AID.cscp.getTask(), null, "Task lock must start empty");

        // Slot 2 (DLL) claims spontaneous task (priority 10)
        const vm2 = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot2);
        vm.runInContext(loaderCode, vm2.ctx);
        const c2 = vm2.sandbox.loadCSCP();
        c2.announce({ name: "lore-mod", version: "1.0.0", provides: ["lore"] }, { phase: "context" });
        const c2Claim = c2.claimTask("spontaneous-card", { moduleName: "lore-mod", priority: 10 });
        assert.strictEqual(c2Claim.granted, true, "Slot 2 spontaneous claim must succeed");
        assert.strictEqual(c2.isForeignTask(), false, "Slot 2 owns the task lock");

        // Slot 3 (DLL) attempts equal-priority task (10) -> rejected
        const vm3 = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot3);
        vm.runInContext(loaderCode, vm3.ctx);
        const c3 = vm3.sandbox.loadCSCP();
        c3.announce({ name: "mind-mod", version: "1.0.0", provides: ["minds"] }, { phase: "context" });
        assert.strictEqual(c3.isForeignTask(), true, "Slot 3 must see Slot 2 task lock as foreign");
        const c3Attempt = c3.claimTask("spontaneous-thought", { moduleName: "mind-mod", priority: 10 });
        assert.strictEqual(c3Attempt.granted, false, "Equal priority task must yield to existing holder");
        assert.strictEqual(c3Attempt.holder.moduleName, "lore-mod");

        // Slot 2 can re-claim / refresh its own lock at same priority
        const c2Refresh = c2.claimTask("spontaneous-card", { moduleName: "lore-mod", priority: 10 });
        assert.strictEqual(c2Refresh.granted, true, "Holder must be allowed to refresh its own task lock");

        // Slot 3 claims higher-priority continuation/manual task (20 > 10) -> preempts Slot 2
        const c3High = c3.claimTask("manual-task", { moduleName: "mind-mod", priority: 20 });
        assert.strictEqual(c3High.granted, true, "Higher priority (20) must preempt priority 10");
        assert.strictEqual(c2.isForeignTask(), true, "Slot 2 must now see preempted lock as foreign");
        assert.strictEqual(c3.isForeignTask(), false, "Slot 3 must own preempted lock");

        // clearTask ownership enforcement
        assert.strictEqual(c2.clearTask(), false, "Non-holder must NOT be able to clear another slot's task lock");
        assert.strictEqual(c3.clearTask(), true, "Holder must be able to clear its own task lock");
        assert.strictEqual(c3.getTask(), null, "Task lock must be null after clearTask()");

        // Continue turn without actionCount increment (output -> context transition) clears stale locks
        c2.claimTask("lingering-task", { moduleName: "lore-mod", priority: 10 });
        const vm1Out = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot1);
        vm.runInContext(serverCode, vm1Out.ctx);
        vm1Out.sandbox.AID.hook("output", "Out", false);
        assert(vm1Out.sandbox.AID.cscp.getTask(), "Task remains valid during output of same turn");

        const vm1ContinueCtx = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot1);
        vm.runInContext(serverCode, vm1ContinueCtx.ctx);
        vm1ContinueCtx.sandbox.AID.hook("context", "Continue turn", false);
        assert.strictEqual(vm1ContinueCtx.sandbox.AID.cscp.getTask(), null, "output -> context Continue transition must clear prior turn task lock");
    }

    // 7c. Turn 1 Continue resilience (discarded onModelContext state -> fresh output VM slotUid)
    {
        sharedInfo.actionCount = 62;
        const vm1Ctx = createSlotVM(sharedCards, sharedInfo, sharedHistory, stateSlot1);
        vm.runInContext(serverCode, vm1Ctx.ctx);
        vm1Ctx.sandbox.AID.hook("context", "Turn 62 Continue", false);

        // Emulate Turn 1 onModelContext where state mutations are discarded (never reaches output!)
        const vm2CtxEphem = createSlotVM(sharedCards, sharedInfo, sharedHistory, {});
        vm.runInContext(loaderCode, vm2CtxEphem.ctx);
        const c2Ctx = vm2CtxEphem.sandbox.loadCSCP();
        c2Ctx.announce({ name: "lore-mod", version: "1.0.0", provides: ["lore"] }, { phase: "context" });
        const tClaim = c2Ctx.claimTask("turn1-task", { moduleName: "lore-mod", priority: 10 });
        assert.strictEqual(tClaim.granted, true);

        // onOutput runs with fresh empty state (so c2Out gets a brand new random slotUid)
        const vm2OutEphem = createSlotVM(sharedCards, sharedInfo, sharedHistory, {});
        vm.runInContext(loaderCode, vm2OutEphem.ctx);
        const c2Out = vm2OutEphem.sandbox.loadCSCP();
        assert.strictEqual(c2Out.isForeignTask(undefined, "lore-mod"), false, "Same moduleName must recognize own Turn 1 context task even when state wasn't persisted");

        const vm3OutEphem = createSlotVM(sharedCards, sharedInfo, sharedHistory, {});
        vm.runInContext(loaderCode, vm3OutEphem.ctx);
        const c3Out = vm3OutEphem.sandbox.loadCSCP();
        assert.strictEqual(c3Out.isForeignTask(undefined, "mind-mod"), true, "Different moduleName must still treat Turn 1 task as foreign");
        assert.strictEqual(c2Out.clearTask(undefined, "lore-mod"), true, "Same moduleName can clear its Turn 1 context task cleanly");
    }

    console.log("   ✔ CSCP v1.2 Turn Arbitration (cmd/task locks, priority preemption, expiry, hook files) verified");
}

// 8. Legacy Migration, UI Duplicate Cleanup & Domain-Agnostic configCards [Disabled] Reconciler
{
    const loaderCode = fs.readFileSync(path.resolve(__dirname, "../src/cscp-loader.js"), "utf8");

    // 8a. Legacy "Configure \nSystem Modules" migration + UI Duplicate Card auto-cleanup
    const legacyCard = {
        title: "Configure \nSystem Modules",
        type: "class",
        keys: "github.com/viosca/aid-modules",
        entry: "> Carrier card mode: dedicated",
        description: "Legacy"
    };
    const loreFakeCard = {
        title: "System Modules",
        type: "Organization",
        keys: "system modules,guilds",
        entry: "A guild of artificers in the story.",
        description: "Lore card"
    };
    const cardsA = [legacyCard, loreFakeCard];
    const infoA = { actionCount: 1 };
    const histA = [];
    const stA = {};
    const vmA = createSlotVM(cardsA, infoA, histA, stA);
    vm.runInContext(serverCode, vmA.ctx);
    vmA.sandbox.AID.hook("context", "Story", false);

    assert.strictEqual(legacyCard.title, "System Modules [ON]", "Legacy card must migrate to plain title System Modules [ON]");
    assert.strictEqual(legacyCard.type, "SysConfig", "Legacy card must migrate to type SysConfig");
    assert.strictEqual(loreFakeCard.title, "System Modules", "Same-name non-SysConfig lore card must remain untouched");
    assert.strictEqual(loreFakeCard.type, "Organization", "Same-name lore card type must remain untouched");

    // Simulate UI "Duplicate Card" on System Modules [ON] (exact clone appended)
    cardsA.push({ ...legacyCard });
    assert.strictEqual(cardsA.filter(c => c.type === "SysConfig").length, 2);
    infoA.actionCount = 2;
    vmA.sandbox.AID.hook("context", "Story 2", false);
    assert.strictEqual(cardsA.filter(c => c.type === "SysConfig").length, 1, "UI duplicate System Modules card must be auto-deleted");
    assert.strictEqual(cardsA.some(c => c.title === "System Modules" && c.type === "Organization"), true, "Lore card must still be intact");

    // 8b. Domain-Agnostic configCards [Disabled] Reconciler via both AID-Modules Server and DLL Client
    const alphaCard = {
        title: "Alpha Engine [ON]",
        type: "SysConfig",
        keys: "Edit above to configure Alpha Engine",
        entry: "> Enable Alpha Engine: true\n> Custom Seed: 42",
        description: "Alpha settings"
    };
    const cardsB = [alphaCard];
    const infoB = { actionCount: 10 };
    const histB = new Array(5).fill({ text: "turn" });
    const stAM = {};
    const stAlpha = {};

    // Turn 10: [AM, Alpha] active (context -> output)
    for (const ph of ["context", "output"]) {
        const v1 = createSlotVM(cardsB, infoB, histB, stAM);
        vm.runInContext(serverCode, v1.ctx);
        v1.sandbox.AID.hook(ph, "Story", false);

        const v2 = createSlotVM(cardsB, infoB, histB, stAlpha);
        vm.runInContext(loaderCode, v2.ctx);
        const c2 = v2.sandbox.loadCSCP();
        c2.announce({
            name: "alpha-engine",
            version: "1.0.0",
            provides: ["alpha-cap"],
            configCards: ["Alpha Engine"]
        }, { phase: ph });
    }
    assert.strictEqual(alphaCard.title, "Alpha Engine [ON]", "Card remains [ON] while alpha-engine slot is active");

    // Turn 11: User flips Disable switch on Alpha Engine in Script Manager; only AM runs
    infoB.actionCount = 11;
    for (const ph of ["context", "output"]) {
        const v1 = createSlotVM(cardsB, infoB, histB, stAM);
        vm.runInContext(serverCode, v1.ctx);
        v1.sandbox.AID.hook(ph, "Story", false);
    }
    assert.strictEqual(alphaCard.title, "Alpha Engine [Disabled]", "Pruned module SysConfig card must flip to [Disabled]");
    assert.strictEqual(alphaCard.entry, "> Enable Alpha Engine: true\n> Custom Seed: 42", "Reconciler must preserve inner card settings when disabled");

    // Turn 12: Re-enable Alpha Engine -> restores [ON]
    infoB.actionCount = 12;
    {
        const v1 = createSlotVM(cardsB, infoB, histB, stAM);
        vm.runInContext(serverCode, v1.ctx);
        v1.sandbox.AID.hook("context", "Story", false);

        const v2 = createSlotVM(cardsB, infoB, histB, stAlpha);
        vm.runInContext(loaderCode, v2.ctx);
        const c2 = v2.sandbox.loadCSCP();
        c2.announce({
            name: "alpha-engine",
            version: "1.0.0",
            provides: ["alpha-cap"],
            configCards: ["Alpha Engine"]
        }, { phase: "context" });
        alphaCard.title = "Alpha Engine [ON]";
    }
    assert.strictEqual(alphaCard.title, "Alpha Engine [ON]");

    // Now disable AID-Modules instead (leaving Alpha Engine DLL client active) -> System Modules flips to [Disabled]
    infoB.actionCount = 13;
    for (const ph of ["context", "output"]) {
        const v2 = createSlotVM(cardsB, infoB, histB, stAlpha);
        vm.runInContext(loaderCode, v2.ctx);
        const c2 = v2.sandbox.loadCSCP();
        c2.announce({
            name: "alpha-engine",
            version: "1.0.0",
            provides: ["alpha-cap"],
            configCards: ["Alpha Engine"]
        }, { phase: ph });
    }
    const sysModCard = cardsB.find(c => c.type === "SysConfig" && c.title.startsWith("System Modules"));
    assert(sysModCard, "System Modules card must still exist");
    assert.strictEqual(sysModCard.title, "System Modules [Disabled]", "DLL client must also reconcile disabled System Modules card");

    console.log("   ✔ Legacy migration, UI duplicate card cleanup, and domain-agnostic [Disabled] reconciler verified");
}

// ----------------------------------------------------------------------------
// Part 10: Generic CSCP interop metadata (turnHold + foreignPatterns)
// ----------------------------------------------------------------------------
console.log("\n--- Part 10: Generic CSCP interop metadata (turnHold + foreignPatterns) ---");
{
    const cardsI = [];
    const infoI = { actionCount: 20 };
    const histI = [{ text: "Turn 20", type: "story" }];
    const amSlot = createSlotVM(cardsI, infoI, histI, {});
    vm.runInContext(fs.readFileSync(LIB_MODULES_PATH, "utf8"), amSlot.ctx);
    amSlot.sandbox.AID.hook("context", "Turn 20", false);

    // Peer slot using DLL client announces generic interop metadata
    const peerSlot = createSlotVM(cardsI, infoI, histI, {});
    vm.runInContext(fs.readFileSync(path.resolve(__dirname, "../library-cscp-loader.js"), "utf8"), peerSlot.ctx);
    const peerCscp = peerSlot.sandbox.loadCSCP();
    assert(peerCscp, "DLL CSCP client must load");
    peerCscp.announce({
        name: "custom-rpg",
        version: "1.0.0",
        provides: ["custom-rpg"],
        interop: {
            turnHold: 20,
            foreignPatterns: ["^RPG_STAT:", 123, "", "x".repeat(200), "^RPG_CARD$"]
        }
    }, { phase: "context" });

    const pkt = peerCscp.read();
    assert(pkt && pkt.modules && pkt.modules["custom-rpg"], "custom-rpg module must be in CSCP packet");
    assert.deepStrictEqual(pkt.modules["custom-rpg"].interop, {
        turnHold: 20,
        foreignPatterns: ["^RPG_STAT:", "^RPG_CARD$"]
    }, "CSCP must sanitize and preserve generic interop metadata");

    console.log("   ✔ Generic CSCP interop metadata (turnHold + foreignPatterns) verified");
}

// ----------------------------------------------------------------------------
// Part 11: FD Redirections in AID-Modules (0>null, >toast, >llm)
// ----------------------------------------------------------------------------
console.log("\n--- Part 11: FD Redirections (0>null, >toast, >llm) ---");
{
    const amCode = fs.readFileSync(LIB_MODULES_PATH, "utf8");
    const cardsF = [];
    const infoF = { actionCount: 30 };
    const histF = [{ text: "Turn 30", type: "story" }];
    const stF = {};
    const slotF = createSlotVM(cardsF, infoF, histF, stF);
    vm.runInContext(amCode, slotF.ctx);

    // 0>null >toast
    const in1 = slotF.sandbox.AID.hook("input", "/aid-modules -v 0>null >toast");
    assert.strictEqual(in1, "\u200B", "0>null must suppress input echo");
    const [ctx1] = slotF.sandbox.AID.hook("context", "Story text", false);
    assert.strictEqual(ctx1, "Story text");
    const out1 = slotF.sandbox.AID.hook("output", "Story reply.");
    assert.strictEqual(out1, "Story reply.", ">toast must not overwrite story output");
    assert(stF.message && stF.message.includes("Active AI Dungeon Modules"), ">toast must deliver command output to state.message");

    // >llm
    infoF.actionCount = 31;
    stF.message = "";
    const in2 = slotF.sandbox.AID.hook("input", "/aid-modules --version >llm");
    assert.strictEqual(in2, "/aid-modules --version >llm");
    const [ctx2] = slotF.sandbox.AID.hook("context", "Base context", false);
    assert(ctx2.includes("[Command Output]") && ctx2.includes("aid-modules v"), ">llm must inject command output into onModelContext");
    const out2 = slotF.sandbox.AID.hook("output", "AI prose continues.");
    assert.strictEqual(out2, "AI prose continues.", ">llm must let AI prose pass through onOutput");
    console.log("   ✔ AID-Modules FD redirections (0>null, >toast, >llm) verified");
}

// ----------------------------------------------------------------------------
// Part 12: /print, /printf, Smart Default, and >+ / >- Shortcuts
// ----------------------------------------------------------------------------
console.log("\n--- Part 12: /print, /printf, and >+ / >- Shortcuts ---");
{
    const amCode = fs.readFileSync(LIB_MODULES_PATH, "utf8");
    const cardsP = [];
    const infoP = { actionCount: 40 };
    const histP = [{ text: "Turn 40", type: "story" }];
    const stP = {};
    const slotP = createSlotVM(cardsP, infoP, histP, stP);
    vm.runInContext(amCode, slotP.ctx);

    // 1. Smart default: /print suppresses echo (0>null) and outputs text to action
    const in1 = slotP.sandbox.AID.hook("input", '/print "The door creaks open."');
    assert.strictEqual(in1, "\u200B", "/print smart default must suppress command echo");
    const out1 = slotP.sandbox.AID.hook("output", " ");
    assert.strictEqual(out1.trim(), "The door creaks open.");

    // 2. /printf formatting + >toast (smart default 0>null)
    infoP.actionCount = 41;
    stP.message = "";
    const in2 = slotP.sandbox.AID.hook("input", '/printf "HP: %d/%d (%s)" 18 20 "Poisoned" >toast');
    assert.strictEqual(in2, "\u200B");
    const out2 = slotP.sandbox.AID.hook("output", "Story continues.");
    assert.strictEqual(out2, "Story continues.");
    assert.strictEqual(stP.message, "HP: 18/20 (Poisoned)");

    // 3. >+action echoes original command AND outputs result
    infoP.actionCount = 42;
    const rawCmd = '/printf "Roll: %d" 17 >+action';
    const in3 = slotP.sandbox.AID.hook("input", rawCmd);
    assert.strictEqual(in3, rawCmd, ">+action must echo original input command");
    const out3 = slotP.sandbox.AID.hook("output", " ");
    assert.strictEqual(out3.trim(), "Roll: 17");

    // 4. >-toast on /aid-modules suppresses echo & sends to toast
    infoP.actionCount = 43;
    stP.message = "";
    const in4 = slotP.sandbox.AID.hook("input", "/aid-modules --version >-toast");
    assert.strictEqual(in4, "\u200B", ">-toast must suppress echo");
    slotP.sandbox.AID.hook("output", "Prose.");
    assert(stP.message && stP.message.includes("aid-modules v"), ">-toast must deliver to state.message");
    console.log("   ✔ /print, /printf, smart default, and >+ / >- shortcuts verified");
}

console.log("==================================================================");
console.log("  🎉 ALL CSCP SERVER & CLIENT TESTS PASSED (100% SUCCESS)");
console.log("==================================================================");
