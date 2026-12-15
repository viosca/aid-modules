"use strict";

/**
 * Pre-Publish Live Regression for AID-Modules (AM)
 *
 * Tests the local built library-aid-modules.js in a persistent unpublished
 * [TEST-Regression] draft scenario (viewPublished: false), keeping only the
 * latest adventure unless --keep is passed (or --ephemeral to delete on exit).
 */

const assert = require("assert");
const path = require("path");
const {
    REGRESSION_PROMPT,
    getRepoBuildMeta,
    sendTurn,
    sendAndExpect,
    assertCard,
    runSuite
} = require("aid-testlib/live");

const AM_ROOT = path.resolve(__dirname, "../..");

async function main() {
    const libPath = path.join(AM_ROOT, "library-aid-modules.js");
    const meta = getRepoBuildMeta(AM_ROOT, libPath);

    console.log("==================================================================");
    console.log("  PRE-PUBLISH REGRESSION: AID-Modules (Live Draft)");
    console.log("==================================================================");

    await runSuite("AID-Modules (AM)", {
        meta,
        reportPath: path.join(AM_ROOT, "TEST_RESULTS.md"),
        reportMeta: {
            unitSuites: [
                "test_aid_modules.js",
                "test_cscp.js"
            ]
        },
        testbed: {
            key: "am",
            title: "[TEST-Regression] AID-Modules",
            prompt: REGRESSION_PROMPT,
            hooks: {
                sharedLibrary: libPath,
                onInput: path.join(AM_ROOT, "src/input.js"),
                onModelContext: path.join(AM_ROOT, "src/context.js"),
                onOutput: path.join(AM_ROOT, "src/output.js")
            }
        }
    }, async ({ client, bed, adv, step }) => {
        console.log(`  Draft Adventure: ${adv.shortId} (Scenario: ${bed.hostId})`);

        await step("/aid-modules -v", async () => {
            const { text } = await sendAndExpect(client, adv, "/aid-modules -v", /aid-modules/i);
            const verLine = text.split("\n").find(l => /aid-modules\s+v/i.test(l));
            if (verLine) meta.runtimeVersion = verLine.replace(/^•\s*/, "").trim();
        });

        await step("/aid-modules -d", async () => {
            await sendAndExpect(client, adv, "/aid-modules -d", /cscp|aid-modules/i);
        });

        await step("/aid-modules -h", async () => {
            await sendAndExpect(client, adv, "/aid-modules -h", /aid-modules|\/aid-modules/i);
        });

        await step("continue prose passthrough", async () => {
            await sendAndExpect(
                client,
                adv,
                "",
                text => text.trim().length > 0 && !text.includes("/aid-modules"),
                { type: "continue", message: "Expected clean story prose without /aid-modules leak" }
            );
        });

        await step("CSCP SysConfig card present", async () => {
            await assertCard(
                client,
                adv.shortId,
                c => c.type === "SysConfig" || /CSCP|AID-Modules/i.test(c.title || ""),
                "Expected AID-Modules CSCP SysConfig card on adventure"
            );
        });

        await step('/print "Hello AM" (smart default 0>null)', async () => {
            await sendAndExpect(client, adv, '/print "Hello AM"', /^Hello AM$/m);
        });

        await step('/printf "HP: %d/%d" 18 20 >toast', async () => {
            const updated = await sendTurn(client, adv.id, adv.shortId, '/printf "HP: %d/%d" 18 20 >toast');
            const msg = updated.gameState?.message || "";
            assert(msg.includes("HP: 18/20"), `Expected 'HP: 18/20' in gameState.message, got: ${msg}`);
        });

        await step("/aid-modules --version >-toast", async () => {
            const updated = await sendTurn(client, adv.id, adv.shortId, "/aid-modules --version >-toast");
            const msg = updated.gameState?.message || "";
            assert(/aid-modules v/i.test(msg), `Expected 'aid-modules v' in gameState.message, got: ${msg}`);
        });

        await step('/print "Echoed" >+action (echo + action output)', async () => {
            const updated = await sendTurn(client, adv.id, adv.shortId, '/print "Echoed" >+action');
            const joined = (updated.actionWindow || []).slice(-2).map(a => a.text || "").join("\n");
            assert(/\/print\s+"Echoed"\s+>\+action/i.test(joined), `Expected echoed command in actionWindow, got: ${joined}`);
            assert(/Echoed/.test(joined), `Expected 'Echoed' in actionWindow, got: ${joined}`);
        });

        await step('Say mode: /printf "Say: %s" "ok" >-toast', async () => {
            const updated = await sendTurn(client, adv.id, adv.shortId, '/printf "Say: %s" "ok" >-toast', "say");
            const msg = updated.gameState?.message || "";
            assert(msg.includes("Say: ok"), `Expected 'Say: ok' in gameState.message, got: ${msg}`);
        });

        console.log("\n  ✔ AID-Modules pre-publish regression PASSED!");
    });
}

main().catch(err => {
    console.error("\n  ✖ AID-Modules regression FAILED:", err);
    process.exit(1);
});
