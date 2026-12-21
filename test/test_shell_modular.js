#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

console.log("==================================================================");
console.log("  TEST SUITE: AID-Modules v1.3.0 Modular Shell & CSCP packet.shell");
console.log("==================================================================");

// 1. Both src/aid-modules.js and library-aid-modules.js load cleanly in Node
{
    const srcAID = require("../src/aid-modules.js");
    const libAID = require("../library-aid-modules.js");
    assert(srcAID && typeof srcAID.hook === "function", "src/aid-modules.js must export AID");
    assert(libAID && typeof libAID.hook === "function", "library-aid-modules.js must export AID");
    console.log("   ✔ 1. Both src/aid-modules.js and library-aid-modules.js export AID in Node");
}

// 2. /print >>card(...) and /print >llm 4>>card(...) + shell-llm task lock + curly-quote scrubbing
{
    const libCode = fs.readFileSync(path.resolve(__dirname, "..", "library-aid-modules.js"), "utf8");
    const cards = [
        { title: "Sam", type: "player", keys: "sam", entry: "Scout.", description: "{player: true}" }
    ];
    const state = {};
    const info = { actionCount: 10, characters: [{ name: "Sam" }] };
    const history = [{ text: "Start.", type: "story" }];
    const sandbox = {
        state,
        storyCards: cards,
        info,
        history,
        text: "",
        stop: false,
        log: () => {},
        addStoryCard(keys, entry, type, title, description) {
            cards.push({ keys, entry, type, title, description });
            return cards.length - 1;
        }
    };
    sandbox.globalThis = sandbox;
    const ctx = vm.createContext(sandbox);
    vm.runInContext(libCode, ctx);

    // 2a. /print "Clue" >>card("Notes", notes)
    const in1 = sandbox.AID.hook("input", '> Sam /print "Clue" >>card("Notes", notes)');
    assert.strictEqual(in1, "\u200B");
    sandbox.AID.hook("output", " ");
    const notesCard = cards.find(c => c.title === "Notes");
    assert(notesCard && notesCard.description === "Clue", "/print >>card must write to Notes");

    // 2b. /print "Say pong" >llm 4>>card("Notes", notes) + shell-llm task lock
    info.actionCount = 11;
    const in2 = sandbox.AID.hook("input", '> Sam /print "Say pong" >llm 4>>card("Notes", notes)');
    assert.strictEqual(in2, "\u200B", "/print smart default suppresses command echo while >llm still runs AI turn");
    const task = sandbox.AID_CSCP.getTask();
    assert(task && task.task === "shell-llm" && task.priority === 30, "Must claim shell-llm task (prio 30)");

    const [ctx2] = sandbox.AID.hook("context", '> Sam says, \u201C/print "Say pong" >llm\u201D\nWorld.', false);
    assert(!ctx2.includes("/print"), "Curly-quoted Say-mode /print must be scrubbed from context");
    assert(ctx2.includes("Say pong"), "Context must inject >llm payload");

    const out2 = sandbox.AID.hook("output", "pong!");
    assert.strictEqual(out2, "\u200B", "FD 4 redirection must suppress public story output");
    assert(notesCard.description.includes("pong!"), "FD 4 must append LLM reply to Notes card");
    console.log("   ✔ 2. /print >>card, >llm 4>>card, shell-llm lock & curly-quote scrubbing verified");
}

// 3. Unowned command passthrough + packet.shell propagation + Erase-safe pruning
{
    const libCode = fs.readFileSync(path.resolve(__dirname, "..", "library-aid-modules.js"), "utf8");
    const cards = [{ title: "Sam", type: "player", keys: "sam", entry: "", description: "{player: true}" }];
    const info = { actionCount: 20, characters: [{ name: "Sam" }] };
    const history = [{ text: "Start.", type: "story" }];
    const sandbox = { state: {}, storyCards: cards, info, history, text: "", stop: false, log: () => {} };
    sandbox.globalThis = sandbox;
    vm.runInContext(libCode, vm.createContext(sandbox));

    const rawForeign = '> Sam /ie -i >toast(Sam)';
    const resForeign = sandbox.AID.hook("input", rawForeign);
    assert.strictEqual(resForeign, rawForeign, "Unowned slash command must pass through byte-for-byte untouched");
    const sh = sandbox.AID_CSCP.getShellTurn();
    assert(sh && sh.a === "Sam" && sh.r[1] === "toast", "AM must publish packet.shell for downstream slots");

    // Erase-safe pruning: same actionCount, re-entering input phase must prune stale packet.shell
    sandbox.AID_CSCP.announce({ name: "other-slot", version: "1.0.0" }, { phase: "context" });
    sandbox.AID_CSCP.announce({ name: "other-slot", version: "1.0.0" }, { phase: "input" });
    assert.strictEqual(sandbox.AID_CSCP.getShellTurn(), null, "Backward/re-entered input phase must prune packet.shell");
    console.log("   ✔ 3. Raw unowned passthrough, packet.shell propagation & Erase-safe pruning verified");
}

console.log("\n==================================================================");
console.log("  🎉 ALL MODULAR SHELL TESTS PASSED (100% SUCCESS)");
console.log("==================================================================");
