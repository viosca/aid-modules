/**
 * ============================================================================
 * AID-Modules: Standard Module Registry & CSCP Server for AI Dungeon
 * ============================================================================
 *
 * Implements the AI Dungeon Module Specification (AMS v1.2.0) &
 * Cross-Slot Coordination Protocol (CSCP v1.2.0):
 * - Standardized registration, discovery, and SemVer dependency checking.
 * - Cross-VM / Cross-Slot coordination via zero-width storyCard steganography.
 * - Exports the minified CSCP Client DLL into storyCards using 16 invisible
 *   Unicode Variation Selectors (\uFE00..\uFE0F) for downstream slot loaders.
 * - Supports "dedicated" mode (Dedicated "System Modules [ON]" SysConfig card)
 *   and configurable "shared" mode (shares/piggybacks on existing config cards).
 * - Seamless unification of Multi-Slot Waterfalls and All-in-One Monoliths.
 * - 100% domain-agnostic: zero hardcoded knowledge of external gameplay modules.
 *
 * @version 1.2.0
 * @author Randy Viosca (@Random_Variable on AI Dungeon)
 * @license MIT
 */
/* __EMBED_CSCP_CLIENT__ */
(function(root, factory) {
    if (typeof module === "object" && module.exports) {
        const cscp = root.AID_CSCP || require("./cscp-client");
        module.exports = factory(cscp);
        root.AID = module.exports;
    } else {
        root.AID = factory(root.AID_CSCP);
    }
})(typeof globalThis !== "undefined" ? globalThis : this, function(cscpInstance) {
    "use strict";

    const Stdio = (typeof globalThis !== "undefined" && globalThis.AIDStdio)
        ? globalThis.AIDStdio
        : (typeof require === "function" ? require("../vendor/aid-stdio/library-aid-stdio.js") : null);
    const VERSION = "1.4.0";
    const GIT_HASH = "dev";
    const BUILD_TIME = "dev";

    if (!cscpInstance) {
        throw new Error("[AID-Modules] CSCP engine not initialized.");
    }

    // Pre-build the 16-Variation-Selector (\uFE00..\uFE0F) DLL frame from cscpFactory.toString()
    // so the server exports the client DLL onto the carrier storyCard automatically.
    if (typeof cscpInstance.buildSelfDLLFrame === "function") {
        cscpInstance.buildSelfDLLFrame();
    }

    function amUi(key, fallback, vars) {
        let tpl = fallback;
        try {
            const dict = typeof globalThis !== "undefined" ? globalThis.AIDDict : null;
            if (dict && typeof dict.getMap === "function") {
                const map = dict.getMap("am.ui", {
                    storyCards: getStoryCards() || [],
                    lowercase: false
                });
                if (map && typeof map[key] === "string" && map[key]) {
                    tpl = map[key];
                }
            }
        } catch (_) {}
        if (!vars || typeof tpl !== "string") return tpl;
        return tpl.replace(/\{([a-z0-9_]+)\}/gi, (m, k) => (Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m));
    }

    function getStoryCards() {
        if (typeof storyCards !== "undefined" && Array.isArray(storyCards)) return storyCards;
        if (typeof globalThis !== "undefined" && Array.isArray(globalThis.storyCards)) return globalThis.storyCards;
        return null;
    }

    function getState() {
        if (typeof state !== "undefined" && state && typeof state === "object" && !Array.isArray(state)) return state;
        if (typeof globalThis !== "undefined" && globalThis.state && typeof globalThis.state === "object" && !Array.isArray(globalThis.state)) return globalThis.state;
        return null;
    }

    function canonicalKey(raw) {
        return String(raw || "")
            .trim()
            .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
            .replace(/[\s_]+/g, "-")
            .toLowerCase();
    }

    // ========================================================================
    // SemVer Utilities
    // ========================================================================

    function parseSemver(str) {
        if (!str || typeof str !== "string") return [0, 0, 0];
        const clean = str.replace(/^v/i, "").trim();
        const m = clean.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
        if (!m) return [0, 0, 0];
        return [
            parseInt(m[1] || "0", 10),
            parseInt(m[2] || "0", 10),
            parseInt(m[3] || "0", 10)
        ];
    }

    function compareSemver(v1, v2) {
        const [maj1, min1, pat1] = parseSemver(v1);
        const [maj2, min2, pat2] = parseSemver(v2);
        if (maj1 !== maj2) return maj1 > maj2 ? 1 : -1;
        if (min1 !== min2) return min1 > min2 ? 1 : -1;
        if (pat1 !== pat2) return pat1 > pat2 ? 1 : -1;
        return 0;
    }

    function satisfies(version, range) {
        if (!range || range === "*" || range === "latest") return true;
        const r = range.trim();
        const [vMaj, vMin, vPat] = parseSemver(version);

        if (r.startsWith(">=")) return compareSemver(version, r.slice(2)) >= 0;
        if (r.startsWith(">")) return compareSemver(version, r.slice(1)) > 0;
        if (r.startsWith("<=")) return compareSemver(version, r.slice(2)) <= 0;
        if (r.startsWith("<")) return compareSemver(version, r.slice(1)) < 0;
        if (r.startsWith("=")) return compareSemver(version, r.slice(1)) === 0;

        if (r.startsWith("^")) {
            const [tMaj] = parseSemver(r.slice(1));
            if (vMaj !== tMaj) return false;
            return compareSemver(version, r.slice(1)) >= 0;
        }

        if (r.startsWith("~")) {
            const [tMaj, tMin, tPat] = parseSemver(r.slice(1));
            if (vMaj !== tMaj || vMin !== tMin) return false;
            return vPat >= tPat;
        }

        return compareSemver(version, r) === 0;
    }

    // ========================================================================
    // AID-Modules Registry & CSCP Server
    // ========================================================================

    class Registry {
        constructor() {
            this.modules = new Map();
            this.listeners = new Map();
            this.version = VERSION;
            this.gitHash = GIT_HASH;
            this.buildTime = BUILD_TIME;
            this.cscp = cscpInstance;

            if (typeof globalThis !== "undefined") {
                globalThis.AID_MODULES ??= {};
                for (const [key, rawRec] of Object.entries(globalThis.AID_MODULES)) {
                    if (rawRec && typeof rawRec === "object") {
                        this.register(rawRec, { skipCSCP: true });
                    }
                }
            }
        }

        /**
         * Exports the CSCP client JS code as a 16-Variation-Selector (\uFE00..\uFE0F) DLL frame.
         * @param {string} [customClientJs] Optional JS source override
         * @returns {string}
         */
        exportClientDLL(customClientJs) {
            if (customClientJs) {
                const frame = this.cscp.encodeDLL(customClientJs);
                this.cscp.setDLLFrame(frame);
                return frame;
            }
            return typeof this.cscp.buildSelfDLLFrame === "function"
                ? this.cscp.buildSelfDLLFrame()
                : (this.cscp._dllFrame || "");
        }

        register(spec, options = {}) {
            if (!spec || typeof spec !== "object") {
                throw new Error("[AID-Modules] Module spec must be an object");
            }
            if (!spec.name || typeof spec.name !== "string") {
                throw new Error("[AID-Modules] Module spec requires a string 'name'");
            }

            const name = canonicalKey(spec.name);
            const version = spec.version ? String(spec.version).trim() : "1.0.0";
            const buildType = spec.buildType ? String(spec.buildType).toLowerCase().trim() : "modular";
            const provides = Array.isArray(spec.provides) && spec.provides.length > 0
                ? spec.provides.map(p => String(p).toLowerCase().trim())
                : [name];

            if (this.modules.has(name)) {
                const existing = this.modules.get(name);
                const cmp = compareSemver(version, existing.version);
                if (cmp < 0) {
                    return existing;
                }
            }

            const slotUid = spec.slotUid || (options.skipCSCP ? null : this.cscp.getSlotUid(name));

            const record = {
                name,
                version,
                buildType,
                provides,
                slotUid,
                gitHash: spec.gitHash ? String(spec.gitHash).trim() : null,
                buildTime: spec.buildTime ? String(spec.buildTime).trim() : null,
                author: spec.author ? String(spec.author).trim() : null,
                description: spec.description ? String(spec.description).trim() : null,
                repository: spec.repository ? String(spec.repository).trim() : null,
                prefix: spec.prefix ? String(spec.prefix).trim() : null,
                aliases: Array.isArray(spec.aliases) ? spec.aliases.map(String) : [],
                scrubInContext: spec.scrubInContext !== false,
                scrubPatterns: Array.isArray(spec.scrubPatterns)
                    ? spec.scrubPatterns.filter(x => typeof x === "string" && x && x.length <= 160).slice(0, 8)
                    : [],
                configCards: Array.isArray(spec.configCards) ? spec.configCards.map(String) : [],
                helpSummary: spec.helpSummary ? String(spec.helpSummary).trim() : null,
                help: (typeof spec.help === "function" || typeof spec.help === "string") ? spec.help : null,
                exports: spec.exports ?? spec.api ?? null,
                dependencies: (typeof spec.dependencies === "object" && spec.dependencies !== null)
                    ? Object.assign({}, spec.dependencies)
                    : {},
                diag: (typeof spec.diag === "function")
                    ? spec.diag
                    : () => `${spec.name} v${version}${spec.gitHash ? ` (${spec.gitHash})` : ""} [${buildType}]`
            };

            this.modules.set(name, record);

            if (typeof globalThis !== "undefined") {
                globalThis.AID_MODULES ??= {};
                globalThis.AID_MODULES[name] = record;
            }
            const st = getState();
            if (st) {
                st._aid_modules ??= {};
                st._aid_modules[name] = {
                    name: record.name,
                    version: record.version,
                    buildType: record.buildType,
                    provides: record.provides,
                    slotUid: record.slotUid,
                    gitHash: record.gitHash,
                    buildTime: record.buildTime,
                    author: record.author,
                    description: record.description,
                    repository: record.repository,
                    prefix: record.prefix,
                    aliases: record.aliases,
                    scrubInContext: record.scrubInContext,
                    scrubPatterns: record.scrubPatterns,
                    helpSummary: record.helpSummary,
                    diagText: typeof record.diag === "function" ? record.diag() : `${record.name} v${record.version}`
                };
            }

            if (!options.skipCSCP && getStoryCards()) {
                this.cscp.announce(record, {
                    phase: options.phase || "init",
                    slotUid: record.slotUid,
                    createCard: options.createCard
                });
            }

            this.emit("register", record);
            return record;
        }

        sync(phase) {
            if (typeof globalThis !== "undefined" && globalThis.AID_MODULES) {
                for (const [key, rawRec] of Object.entries(globalThis.AID_MODULES)) {
                    if (rawRec && typeof rawRec === "object") {
                        const recKey = canonicalKey(rawRec.name || key);
                        if (!this.modules.has(recKey)) {
                            this.register(rawRec, { skipCSCP: true });
                        }
                    }
                }
            }

            const st = getState();
            if (st && st._aid_modules && typeof st._aid_modules === "object") {
                for (const [key, rawRec] of Object.entries(st._aid_modules)) {
                    if (rawRec && typeof rawRec === "object") {
                        const recKey = canonicalKey(rawRec.name || key);
                        if (!this.modules.has(recKey)) {
                            const spec = Object.assign({}, rawRec);
                            if (spec.diagText && !spec.diag) {
                                spec.diag = () => spec.diagText;
                            }
                            this.register(spec, { skipCSCP: true });
                        }
                    }
                }
            }

            if (phase && getStoryCards()) {
                const selfMod = this.modules.get("aid-modules");
                if (selfMod) {
                    const selfRes = this.cscp.announce(selfMod, { phase });
                    if (selfRes && selfRes.slotUid) {
                        selfMod.slotUid = selfRes.slotUid;
                        if (st && st._aid_modules && st._aid_modules["aid-modules"]) {
                            st._aid_modules["aid-modules"].slotUid = selfRes.slotUid;
                        }
                    }
                }
            }

            const packet = this.cscp.read();
            if (packet && packet.modules && typeof packet.modules === "object") {
                for (const [key, rawRec] of Object.entries(packet.modules)) {
                    if (rawRec && typeof rawRec === "object") {
                        const recKey = canonicalKey(rawRec.name || key);
                        if (!this.modules.has(recKey)) {
                            const spec = Object.assign({}, rawRec);
                            if (spec.diagText && !spec.diag) {
                                spec.diag = () => spec.diagText;
                            }
                            this.register(spec, { skipCSCP: true });
                        } else {
                            const existing = this.modules.get(recKey);
                            if (rawRec.slotUid) {
                                existing.slotUid = rawRec.slotUid;
                                if (st && st._aid_modules && st._aid_modules[recKey]) {
                                    st._aid_modules[recKey].slotUid = rawRec.slotUid;
                                }
                            }
                            if (rawRec.buildType) existing.buildType = rawRec.buildType;
                        }
                    }
                }
            }

            if ((phase === "context" || phase === "output") && packet && packet.modules) {
                const mySlotUid = this.cscp.getSlotUid("aid-modules");
                for (const [mKey, mod] of Array.from(this.modules.entries())) {
                    if (mKey !== "aid-modules" && mod && (!mod.slotUid || mod.slotUid !== mySlotUid) && !packet.modules[mKey]) {
                        this.modules.delete(mKey);
                    }
                }
                if (typeof globalThis !== "undefined" && globalThis.AID_MODULES) {
                    for (const [key, rawRec] of Object.entries(globalThis.AID_MODULES)) {
                        if (rawRec && typeof rawRec === "object") {
                            const recKey = canonicalKey(rawRec.name || key);
                            if (recKey !== "aid-modules" && (!rawRec.slotUid || rawRec.slotUid !== mySlotUid) && !packet.modules[recKey]) {
                                delete globalThis.AID_MODULES[key];
                            }
                        }
                    }
                }
                if (st && st._aid_modules && typeof st._aid_modules === "object") {
                    for (const [key, rawRec] of Object.entries(st._aid_modules)) {
                        if (rawRec && typeof rawRec === "object") {
                            const recKey = canonicalKey(rawRec.name || key);
                            if (recKey !== "aid-modules" && (!rawRec.slotUid || rawRec.slotUid !== mySlotUid) && !packet.modules[recKey]) {
                                delete st._aid_modules[key];
                            }
                        }
                    }
                }
                if (typeof this.cscp.reconcileConfigCards === "function") {
                    this.cscp.reconcileConfigCards(packet, getStoryCards());
                }
            }

            return this;
        }

        /**
         * Unwraps player input across Say, Do, Story, and custom Authoring prefixes
         * (e.g. `> [AI, ...] Author as Ben: /aid-modules -h.`).
         */
        _unwrapCommandInput(rawInput) {
            if (Stdio && typeof Stdio.unwrapCommandInput === "function") {
                return Stdio.unwrapCommandInput(rawInput);
            }
            return String(rawInput || "").trim();
        }

        _parseRedirections(rawInput) {
            if (Stdio && typeof Stdio.parseRedirections === "function") {
                return Stdio.parseRedirections(rawInput);
            }
            return { cleanArgs: typeof rawInput === "string" ? rawInput : "", redirects: { 0: "default", 1: "action", 2: "toast", 3: "llm" }, meta: {}, applied: [], errors: [] };
        }

        _routeOutput(streams, fd, st) {
            const inf = typeof info !== "undefined" ? info : globalThis.info;
            const cards = typeof storyCards !== "undefined" ? storyCards : globalThis.storyCards;
            if (Stdio && typeof Stdio.routeOutput === "function") {
                return Stdio.routeOutput(streams, fd, { state: st, info: inf, storyCards: cards });
            }
            return { actionText: "", toastText: "", llmText: "", cardWrites: 0, errors: [] };
        }

        _tokenizeShellArgs(rawStr) {
            const out = [];
            const re = /"((?:\\.|[^"])*)"|'((?:\\.|[^'])*)'|(\S+)/g;
            let m;
            while ((m = re.exec(String(rawStr || ""))) !== null) {
                if (m[1] !== undefined) out.push(m[1].replace(/\\"/g, '"'));
                else if (m[2] !== undefined) out.push(m[2].replace(/\\'/g, "'"));
                else out.push(m[3]);
            }
            return out;
        }

        _formatPrintf(fmt, args = []) {
            if (typeof globalThis !== "undefined" && globalThis.AIDGetopt && typeof globalThis.AIDGetopt.formatPrintf === "function") {
                return globalThis.AIDGetopt.formatPrintf(fmt, args);
            }
            const unescaped = String(fmt ?? "")
                .replace(/\\n/g, "\n")
                .replace(/\\t/g, "\t")
                .replace(/\\r/g, "\r")
                .replace(/\\\\/g, "\\");
            let idx = 0;
            return unescaped.replace(/%(%|[-+0 ]?\d*(?:\.\d+)?[sdfi])/g, (m, spec) => {
                if (spec === "%") return "%";
                const arg = idx < args.length ? args[idx++] : "";
                const type = spec.slice(-1);
                if (type === "d" || type === "i") {
                    const n = parseInt(arg, 10);
                    return Number.isFinite(n) ? String(n) : "0";
                }
                if (type === "f") {
                    const n = parseFloat(arg);
                    if (!Number.isFinite(n)) return "0";
                    const pm = spec.match(/\.(\d+)f$/);
                    return pm ? n.toFixed(Number(pm[1])) : String(n);
                }
                return String(arg ?? "");
            });
        }

        /**
         * Handles standalone `/aid-modules`, `/print`, and `/printf` commands with FD redirection metadata.
         */
        _executeCommandWithFd(rawInput) {
            if (typeof rawInput !== "string") return null;
            const trimmed = this._unwrapCommandInput(rawInput);

            const printMatch = trimmed.match(/^\/(printf?)(?:\s+([\s\S]*)|$)/i);
            if (printMatch) {
                const isFmt = printMatch[1].toLowerCase() === "printf";
                const rest = printMatch[2] || "";
                const redir = this._parseRedirections(rest);
                // Smart default for /print and /printf: suppress command echo unless explicitly >+... or 0>action
                if (redir.redirects[0] === "default") {
                    redir.redirects[0] = "null";
                }
                const args = this._tokenizeShellArgs(redir.cleanArgs);
                const output = isFmt
                    ? this._formatPrintf(args[0] ?? "", args.slice(1))
                    : args.join(" ").replace(/\\n/g, "\n").replace(/\\t/g, "\t");
                return { output, fd: redir.redirects, trimmed };
            }

            const aliasApi = (typeof globalThis !== "undefined" && globalThis.AIDStdio && globalThis.AIDStdio.alias) ? globalThis.AIDStdio.alias : null;
            const amEnv = { state: getState(), info: (typeof info === "object" ? info : null), storyCards: getStoryCards() };
            const amMatcher = aliasApi
                ? aliasApi.buildMatcher("aid-modules", "/aid-modules", ["/am", "/aid-module"], amEnv)
                : /^\/(?:aid-modules?|am)(?:\s|$)/i;
            const amMatch = trimmed.match(amMatcher);
            if (!amMatch) return null;

            const rest = trimmed.slice(amMatch[0].length).trim();
            const redir = this._parseRedirections(rest);
            const tokens = redir.cleanArgs.split(/\s+/).filter(Boolean);
            const flags = { verbose: false, info: false, cscp: false, version: false, help: false, "card-mode": "", alias: undefined };
            const operands = [];

            for (let i = 0; i < tokens.length; i++) {
                let t = tokens[i];
                if (/^--?you$/i.test(t)) t = "-i";
                if (t === "-v" || t === "--verbose") flags.verbose = true;
                else if (t === "-i" || t === "--info") flags.info = true;
                else if (t === "--cscp") flags.cscp = true;
                else if (t === "--version") flags.version = true;
                else if (t === "-h" || t === "--help" || t === "-?") flags.help = true;
                else if ((t === "-m" || t === "--card-mode") && tokens[i + 1]) {
                    flags["card-mode"] = tokens[++i];
                } else if (t.startsWith("--card-mode=")) {
                    flags["card-mode"] = t.slice("--card-mode=".length);
                } else if (t === "--alias") {
                    flags.alias = (tokens[i + 1] && !tokens[i + 1].startsWith("-")) ? tokens[++i] : "";
                } else if (t.startsWith("--alias=")) {
                    flags.alias = t.slice("--alias=".length);
                } else {
                    operands.push(t);
                }
            }

            return {
                output: this._runCliAction(flags, operands),
                fd: redir.redirects,
                trimmed
            };
        }

        /**
         * Handles standalone `/aid-modules` commands when AID-Modules runs in its own slot.
         */
        executeCommandString(rawInput) {
            const res = this._executeCommandWithFd(rawInput);
            return res ? res.output : null;
        }

        _runCliAction(flags, operands) {
            const sub = (operands[0] || "").toLowerCase();
            if (flags.help || sub === "help") {
                const defaultHelp = [
                    "==================================================================",
                    "  📦 AID-Modules & CSCP Command Reference",
                    "==================================================================",
                    "Usage: /aid-modules [-i, -v, --verbose] [--cscp] [--card-mode <dedicated|shared>] [--alias <name|reset>] [--version]",
                    "Aliases: /am, /aid-module",
                    "Options:",
                    "  -i, --info           Alias for --verbose (full module & CSCP waterfall info)",
                    "  -v, --verbose        Display full module metadata and CSCP slot waterfall",
                    "  --cscp               Display CSCP cross-slot bus and carrier status",
                    "  -m, --card-mode <m>  Set CSCP carrier mode: 'dedicated' (aliases: dashboard, visible)",
                    "                       or 'shared' (aliases: piggyback, stealth, headless)",
                    "  --alias <name|reset> Set runtime short alias (canonical /aid-modules stays active)",
                    "  --version            Display aid-modules registry version and build timestamp",
                    "  -h, --help           Display this manual",
                    "Displays all active AMS & CSCP-compliant modules across all adventure slots.",
                    "=================================================================="
                ].join("\n");
                return amUi("help", defaultHelp);
            }
            if (flags.alias !== undefined) {
                const aliasApi = (typeof globalThis !== "undefined" && globalThis.AIDStdio && globalThis.AIDStdio.alias) ? globalThis.AIDStdio.alias : null;
                const amEnv = { state: getState(), info: (typeof info === "object" ? info : null), storyCards: getStoryCards() };
                if (aliasApi) {
                    return aliasApi.applyAliasCommand({
                        modId: "aid-modules",
                        tag: "AM",
                        canonicalPrefix: "/aid-modules",
                        defaultAliases: ["/am", "/aid-module"],
                        rawAlias: flags.alias,
                        env: amEnv,
                        onSync: (nextAliases) => {
                            const selfMod = this.modules.get("aid-modules");
                            if (selfMod) {
                                selfMod.aliases = nextAliases.slice();
                                selfMod.commands = ["/aid-modules", ...nextAliases];
                                const st = getState();
                                if (st && st._aid_modules && st._aid_modules["aid-modules"]) {
                                    st._aid_modules["aid-modules"].aliases = nextAliases.slice();
                                }
                                if (this.cscp && typeof this.cscp.announce === "function") {
                                    this.cscp.announce(selfMod, { phase: "input" });
                                }
                            }
                        }
                    });
                }
                return "/AM error -> AIDStdio.alias helper unavailable.";
            }
            if (flags.version || sub === "version") {
                return `📦 aid-modules v${VERSION}${GIT_HASH !== "dev" ? ` (${GIT_HASH})` : ""} [${BUILD_TIME}] (CSCP v${this.cscp.protocolVersion || "1.2.0"})`;
            }
            if (flags["card-mode"]) {
                const targetMode = String(flags["card-mode"]).toLowerCase().trim();
                this.cscp.configure({ cardMode: targetMode });
                const pkt = this.cscp.read() || this.cscp.createEmptyPacket();
                pkt.mode = this.cscp._config.cardMode || "dedicated";
                this.cscp.write(pkt, { createCard: pkt.mode === "dedicated" });
                const desc = pkt.mode === "shared"
                    ? "shared (Piggyback Zero-Width Stamp on existing configuration card)"
                    : "dedicated (Dedicated 'System Modules [ON]' SysConfig card)";
                return `📦 [AID-Modules CSCP]: Carrier mode switched to ${desc}.`;
            }
            return this.report({ verbose: Boolean(flags.verbose || flags.info || flags.cscp) });
        }

        _scrubContextCommands(text, packet) {
            if (typeof text !== "string" || !text) return text;
            const stashedCmdOutputs = [];
            let out = text.replace(/<SYSTEM>\s*\[Command Output\][\s\S]*?<\/SYSTEM>/g, m => {
                const key = `\u200B__AM_CMD_OUT_${stashedCmdOutputs.length}__\u200B`;
                stashedCmdOutputs.push(m);
                return key;
            });
            const cmds = new Set(["/aid-modules", "/aid-module", "/am", "/print", "/printf"]);
            const customPatterns = [];
            const collectMod = (mod) => {
                if (!mod || typeof mod !== "object" || mod.scrubInContext === false) return;
                const list = [];
                if (mod.prefix) list.push(mod.prefix);
                if (Array.isArray(mod.aliases)) list.push(...mod.aliases);
                if (Array.isArray(mod.commands)) list.push(...mod.commands);
                for (const raw of list) {
                    const c = String(raw || "").trim().toLowerCase();
                    if (c.startsWith("/") && c.length > 1) cmds.add(c);
                }
                if (Array.isArray(mod.scrubPatterns)) {
                    for (const p of mod.scrubPatterns.slice(0, 8)) {
                        if (typeof p === "string" && p && p.length <= 160 && !customPatterns.includes(p)) {
                            customPatterns.push(p);
                        }
                    }
                }
            };
            for (const mod of this.modules.values()) collectMod(mod);
            if (packet && packet.modules && typeof packet.modules === "object") {
                for (const mod of Object.values(packet.modules)) collectMod(mod);
            }

            let changed = false;
            if (cmds.size > 0) {
                const escaped = Array.from(cmds)
                    .sort((a, b) => b.length - a.length)
                    .map(c => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
                const cmdAlt = escaped.join("|");
                const lineRe = new RegExp(`(?:^|\\n)(?:>[^\\n]*?\\s|>\\s*)?["'\u201C\u201D\u2018\u2019]?(?:${cmdAlt})(?=\\s|$|[."'!?,;:])[^\\n]*(?:\\n[\\u200B-\\u200D]+)?`, "gi");
                const next = out.replace(lineRe, "\n");
                if (next !== out) { out = next; changed = true; }
            }

            const amBannerRe = /(?:^|\n)(?:>>>\s*)?(?:  )?📦 (?:AI Dungeon Modules \([^)]*\):[^\n]*(?:\n(?:  |    |• )[^\n]*)*|AID-Modules & CSCP Command Reference(?:\n(?:  |Usage:|Aliases:)[^\n]*)*|aid-modules v[^\n]*|\[AID-Modules CSCP\]:[^\n]*)/g;
            const afterBanner = out.replace(amBannerRe, "\n");
            if (afterBanner !== out) { out = afterBanner; changed = true; }

            for (const pat of customPatterns) {
                try {
                    const re = new RegExp(pat, "gm");
                    const afterCustom = out.replace(re, "\n");
                    if (afterCustom !== out) { out = afterCustom; changed = true; }
                } catch (_) {}
            }

            if (changed) {
                out = out.replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "");
            }
            if (stashedCmdOutputs.length > 0) {
                for (let i = 0; i < stashedCmdOutputs.length; i++) {
                    out = out.replace(`\u200B__AM_CMD_OUT_${i}__\u200B`, stashedCmdOutputs[i]);
                }
            }
            return out;
        }

        hook(phase, inText, inStop) {
            this.sync(phase);
            const st = getState();
            const inf = typeof info !== "undefined" ? info : globalThis.info;
            const curTurn = Number.isInteger(inf?.actionCount) ? inf.actionCount : -1;
            const cards = typeof storyCards !== "undefined" ? storyCards : globalThis.storyCards;
            const env = { state: st, info: inf, storyCards: cards, cscp: this.cscp };
            if (phase === "input") {
                if (st) {
                    delete st._aid_modules_cmd_out;
                    delete st._aid_modules_rerender_cmd;
                    delete st._aid_modules_saw_context;
                }
                const turnCtx = Stdio && typeof Stdio.beginModuleInput === "function"
                    ? Stdio.beginModuleInput("aid-modules", inText, env)
                    : null;
                const execRes = this._executeCommandWithFd(inText);
                if (execRes !== null) {
                    const { output: cmdOut } = execRes;
                    const isPrint = /^\/(?:printf?)(?:\s|$)/i.test(turnCtx ? turnCtx.cleanCommand : this._unwrapCommandInput(inText));
                    if (st) {
                        st._aid_modules_rerender_cmd = inText;
                        if (!isPrint) st._aid_modules_cmd_out = cmdOut;
                    }
                    if (Stdio && turnCtx && typeof Stdio.commitModuleCommand === "function") {
                        return Stdio.commitModuleCommand("aid-modules", turnCtx, {
                            env,
                            rawInput: inText,
                            stdout: cmdOut,
                            smartDefaultNullStdin: isPrint,
                            prefix: "/aid-modules",
                            slotUid: this.cscp && typeof this.cscp.getSlotUid === "function" ? this.cscp.getSlotUid() : undefined
                        });
                    }
                    return inText;
                }
                if (turnCtx && turnCtx.isSlash && this.cscp && typeof this.cscp.setShellTurn === "function" && (!this.cscp.isForeignCommand || !this.cscp.isForeignCommand())) {
                    this.cscp.setShellTurn({
                        a: turnCtx.actor || null,
                        r: turnCtx.redirects,
                        m: turnCtx.meta,
                        e: turnCtx.errors && turnCtx.errors.length ? turnCtx.errors : undefined,
                        c: null
                    });
                }
                return inText;
            }
            if (phase === "context") {
                if (st && st._aid_modules_rerender_cmd) {
                    st._aid_modules_saw_context = true;
                }
                const pkt = this.cscp && typeof this.cscp.read === "function" ? this.cscp.read() : null;
                const nextText = this._scrubContextCommands(inText, pkt);
                if (Stdio && typeof Stdio.flushModuleContext === "function") {
                    return Stdio.flushModuleContext("aid-modules", nextText, inStop, env);
                }
                return [nextText, inStop];
            }
            if (phase === "output") {
                if (st && !(st._aid_fd && st._aid_fd.redirects && st._aid_fd.redirects[2] === "null")) {
                    const bootKey = `aid-modules@${VERSION}:${GIT_HASH}`;
                    st._aid_boot_toasts ??= {};
                    if (!st._aid_boot_toasts[bootKey]) {
                        st._aid_boot_toasts[bootKey] = true;
                        const bootMsg = amUi("boot_loaded", "aid-modules v{version}{git} loaded", {
                            version: VERSION,
                            git: GIT_HASH !== "dev" ? ` (${GIT_HASH})` : ""
                        });
                        if (Stdio && typeof Stdio.emitToast === "function") {
                            Stdio.emitToast(bootMsg, env);
                        } else if (Array.isArray(st.message)) {
                            st.message.push({ text: bootMsg });
                        } else if (typeof st.message === "string" && st.message.trim()) {
                            if (!st.message.includes(bootMsg)) st.message = `${st.message.trimEnd()}\n${bootMsg}`;
                        } else {
                            st.message = bootMsg;
                        }
                    }
                }
                const fdObj = st && st._aid_fd && st._aid_fd.ownerMod === "aid-modules" ? st._aid_fd : null;
                if (fdObj && !fdObj.flushed.output) {
                    let refreshedOut;
                    const rerenderCmd = st._aid_modules_rerender_cmd;
                    const sawContext = Boolean(st._aid_modules_saw_context);
                    delete st._aid_modules_cmd_out;
                    delete st._aid_modules_rerender_cmd;
                    delete st._aid_modules_saw_context;
                    if (sawContext && rerenderCmd && !fdObj.allowAiTurn && !/^\/(?:printf?)(?:\s|$)/i.test(fdObj.cleanCommand || "")) {
                        const refreshed = this.executeCommandString(rerenderCmd);
                        if (refreshed !== null) refreshedOut = refreshed;
                    }
                    if (Stdio && typeof Stdio.flushModuleOutput === "function") {
                        const outRes = Stdio.flushModuleOutput("aid-modules", inText, env, refreshedOut !== undefined ? { stdout: refreshedOut } : {});
                        if (outRes.handled) {
                            if (!fdObj.allowAiTurn && fdObj.redirects[1] === "action" && outRes.text.trim()) {
                                return `${outRes.text.trim()}\n`;
                            }
                            if (!fdObj.allowAiTurn && fdObj.redirects[1] !== "action" && outRes.text === "\u200B") {
                                return typeof inText === "string" && inText.trim() ? inText : " ";
                            }
                            return outRes.text;
                        }
                    }
                    return inText;
                }
                if (st && st._aid_modules_cmd_out) {
                    let out = st._aid_modules_cmd_out;
                    const rerenderCmd = st._aid_modules_rerender_cmd;
                    const sawContext = Boolean(st._aid_modules_saw_context);
                    delete st._aid_modules_cmd_out;
                    delete st._aid_modules_rerender_cmd;
                    delete st._aid_modules_saw_context;
                    if (sawContext && rerenderCmd) {
                        const refreshed = this.executeCommandString(rerenderCmd);
                        if (refreshed !== null) out = refreshed;
                    }
                    return `${out.trim()}\n`;
                }
                return inText;
            }
            return inText;
        }

        input(inText) {
            return this.hook("input", inText);
        }

        context(inText, inStop) {
            return this.hook("context", inText, inStop);
        }

        output(inText) {
            return this.hook("output", inText);
        }

        unregister(name) {
            const key = canonicalKey(name);
            const removed = this.modules.delete(key);
            if (typeof globalThis !== "undefined" && globalThis.AID_MODULES) {
                delete globalThis.AID_MODULES[key];
            }
            const st = getState();
            if (st && st._aid_modules) {
                delete st._aid_modules[key];
            }
            const packet = this.cscp.read();
            if (packet && packet.modules && packet.modules[key]) {
                delete packet.modules[key];
                this.cscp.write(packet, { createCard: false });
            }
            if (removed) this.emit("unregister", key);
            return removed;
        }

        get(name) {
            this.sync();
            const key = canonicalKey(name);
            return this.modules.get(key) || null;
        }

        has(name, range) {
            this.sync();
            const rec = this.get(name);
            if (!rec) return false;
            if (!range) return true;
            return satisfies(rec.version, range);
        }

        require(name, range) {
            this.sync();
            const key = canonicalKey(name);
            const rec = this.get(key);
            if (!rec) {
                throw new Error(`[AID-Modules] Missing required module "${key}". Ensure it is added to your AI Dungeon RUN ORDER.`);
            }
            if (range && !satisfies(rec.version, range)) {
                throw new Error(`[AID-Modules] Module "${key}" version mismatch: found v${rec.version}, required ${range}.`);
            }
            return rec.exports !== null ? rec.exports : rec;
        }

        list() {
            this.sync();
            return Array.from(this.modules.values());
        }

        names() {
            this.sync();
            return Array.from(this.modules.keys());
        }

        report(options = {}) {
            this.sync();
            const isVerbose = Boolean(options.verbose);
            const list = this.list();
            const packet = this.cscp.read();
            const orderedUids = packet
                ? ((Array.isArray(packet.lastOrder) && packet.lastOrder.length >= (packet.order || []).length)
                    ? packet.lastOrder
                    : (packet.order || []))
                : [];
            const allSlotUids = packet ? [...new Set([...orderedUids, ...Object.keys(packet.slots || {})])] : [];
            if (allSlotUids.length > 0) {
                list.sort((a, b) => {
                    const ia = a.slotUid ? allSlotUids.indexOf(a.slotUid) : -1;
                    const ib = b.slotUid ? allSlotUids.indexOf(b.slotUid) : -1;
                    if (ia === -1 && ib === -1) return 0;
                    if (ia === -1) return 1;
                    if (ib === -1) return -1;
                    return ia - ib;
                });
            }

            if (list.length === 0) {
                return "📦 No AI Dungeon modules currently registered.";
            }

            const lines = [
                "==================================================================",
                `  📦 Active AI Dungeon Modules (${list.length} loaded)`,
                "=================================================================="
            ];

            for (const mod of list) {
                const diagStr = typeof mod.diag === "function"
                    ? mod.diag()
                    : `${mod.name} v${mod.version}${mod.gitHash ? ` (${mod.gitHash})` : ""}`;
                const slotTag = (isVerbose && mod.slotUid) ? ` {${mod.slotUid}}` : "";
                lines.push(`• ${diagStr}${slotTag}`);
                if (isVerbose && mod.description) {
                    lines.push(`  ${mod.description}`);
                }
            }

            if (packet) {
                const collisions = Array.isArray(packet.collisions) ? packet.collisions : [];
                if (isVerbose) {
                    const modeLabel = packet.mode === "shared"
                        ? "shared (Piggyback Zero-Width Stamp)"
                        : "dedicated (Dedicated System Modules Card)";
                    lines.push("------------------------------------------------------------------");
                    lines.push(`  🔗 CSCP Bus: v${this.cscp.protocolVersion || "1.2.0"} | Carrier: ${modeLabel} | DLL Exported: ${Boolean(this.cscp._dllFrame) ? "Yes" : "No"}`);
                    const activeCmd = typeof this.cscp.getCommand === "function" ? this.cscp.getCommand() : null;
                    const activeTask = typeof this.cscp.getTask === "function" ? this.cscp.getTask() : null;
                    if (activeCmd || activeTask) {
                        const parts = [];
                        if (activeCmd) parts.push(`cmd=${activeCmd.cmd || "?"} (${activeCmd.moduleName || activeCmd.slotUid})`);
                        if (activeTask) parts.push(`task=${activeTask.task || "?"} p${activeTask.priority ?? 10} (${activeTask.moduleName || activeTask.slotUid})`);
                        lines.push(`  🔒 Turn Locks: ${parts.join(" | ")}`);
                    }
                    lines.push(`  🌊 Slot Waterfall (${allSlotUids.length} slot${allSlotUids.length === 1 ? "" : "s"}):`);
                    allSlotUids.forEach((uid, idx) => {
                        const s = packet.slots && packet.slots[uid];
                        if (!s) return;
                        const mods = Array.isArray(s.modules) ? s.modules.join(", ") : s.name;
                        const yieldNote = Array.isArray(s.yielded) && s.yielded.length > 0
                            ? ` [YIELDED: ${s.yielded.join(", ")}]`
                            : "";
                        lines.push(`     ${idx + 1}. ${uid} [${s.buildType || "modular"}]: ${mods}${yieldNote}`);
                    });

                    const dictApi = typeof globalThis !== "undefined" ? globalThis.AIDDict : null;
                    if (dictApi && typeof dictApi.listPacks === "function") {
                        const packs = dictApi.listPacks();
                        const customPacks = packs.filter(p => p && p.source !== "builtin");
                        lines.push(`  📚 Dictionary Packs (${packs.length} active, lang=${dictApi.getActiveLang ? dictApi.getActiveLang() : "en"}):`);
                        if (customPacks.length > 0) {
                            for (const pk of customPacks) {
                                lines.push(`     - ${pk.id} v${pk.version} [${pk.source}, lang=${pk.lang}, prio=${pk.priority}] (${pk.namespaces.join(", ") || "empty"})`);
                            }
                        } else {
                            lines.push("     - (built-in common.* baseline only)");
                        }
                    }
                }

                if (collisions.length > 0) {
                    lines.push("------------------------------------------------------------------");
                    for (const col of collisions) {
                        lines.push(`  ⚠️ [CAPABILITY COLLISION]: "${col.capability}" claimed by ${col.primarySlot} (${col.primaryModule}); duplicate in ${col.yieldedSlot} (${col.yieldedModule}) automatically bypassed.`);
                    }
                }
            }

            lines.push("==================================================================");
            return lines.join("\n");
        }

        on(event, handler) {
            if (typeof handler !== "function") return;
            if (!this.listeners.has(event)) {
                this.listeners.set(event, new Set());
            }
            this.listeners.get(event).add(handler);
        }

        off(event, handler) {
            if (this.listeners.has(event)) {
                this.listeners.get(event).delete(handler);
            }
        }

        emit(event, data) {
            if (this.listeners.has(event)) {
                for (const handler of this.listeners.get(event)) {
                    try { handler(data); } catch (_) { /* ignore listener error */ }
                }
            }
        }

        slashCommand(app) {
            if (!app || typeof app.command !== "function") return;
            const registry = this;
            app.command("aid-modules", {
                aliases: ["aid-module"],
                description: "Display registered AI Dungeon modules, CSCP waterfall slots, and versions",
                options: {
                    "info|i": false,
                    "verbose|v": false,
                    "cscp": false,
                    "card-mode|m=s": "",
                    "version": false,
                    "help|h|?": false
                },
                action: (flags, operands) => registry._runCliAction(flags, operands)
            });
        }
    }

    const registry = new Registry();

    registry.register({
        name: "aid-modules",
        version: VERSION,
        buildType: "modular",
        provides: ["aid-modules"],
        gitHash: GIT_HASH,
        buildTime: BUILD_TIME,
        author: "Randy Viosca (@Random_Variable)",
        description: "Standard module registry and Cross-Slot Coordination Protocol (CSCP) server for AI Dungeon",
        repository: "https://github.com/viosca/aid-modules",
        prefix: "/aid-modules",
        aliases: ["/am", "/aid-module"],
        configCards: ["System Modules"],
        helpSummary: "Display registered AI Dungeon modules and CSCP slot waterfall (/aid-modules -v)",
        exports: registry,
        diag: () => `aid-modules v${VERSION}${GIT_HASH !== "dev" ? ` (${GIT_HASH})` : ""} [${BUILD_TIME}]`
    }, { skipCSCP: true });

    const ContainerCtor = (typeof globalThis !== "undefined" && typeof globalThis.Container === "function")
        ? globalThis.Container
        : (typeof require === "function" ? (() => { try { return require("../vendor/aid-stdio/library-aid-stdio.js")?.Container || globalThis.Container; } catch (_) { return null; } })() : null);
    registry.Container = ContainerCtor || null;

    if (typeof globalThis !== "undefined") {
        globalThis.stop ??= false;
        globalThis.AID = registry;
    }

    return registry;
});
