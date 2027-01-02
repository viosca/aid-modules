// ============================================================================
//
//                             USE THIS VERSION
//
//                  AID-Modules & CSCP Server (Ver. 1.4.0)
//
//   Build Generation: 2027-01-02 07:09:02 UTC
//   Git Commit:       aac6373
//   Repository:       https://github.com/viosca/aid-modules
//   License:          MIT (c) Randy Viosca (@Random_Variable)
//
//   Paste this whole file as your ENTIRE "Library" tab in AI Dungeon.
//
//   Exports the CSCP Client DLL into storyCards using 16 invisible Unicode
//   Variation Selectors (\uFE00..\uFE0F) so downstream script slots can
//   dynamically load the CSCP client at runtime via loadCSCP()!
//
// ============================================================================

// ============================================================================
// AID-Stdio Shared I/O & Multiplayer Library — Ver.1.3.0 (59a15c3)
// Built: 2027-01-02 07:07:12 UTC
// Author: Randy Viosca (@Random_Variable on AI Dungeon) | License: MIT
// ============================================================================
var AID_STDIO_VERSION = "1.3.0";
var AID_STDIO_GIT_HASH = "59a15c3";
var AID_STDIO_TIMESTAMP = "2027-01-02 07:07:12 UTC";

/**
 * AID-MP — Multiplayer Roster Discovery & Target Resolution for AI Dungeon
 *
 * Ephemeral per-hook roster discovery from `info.characters` and `storyCards`
 * (`type: "player"` or `{player: true, groups?: ..., aliases?: ...}`).
 * License: MIT
 */
(function (root, factory) {
    if (typeof module === "object" && module.exports) {
        module.exports = factory();
    }
    root.AIDMp = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
    "use strict";

    const SYSTEM_CARD_TYPES = new Set(["sysconfig", "systask", "sysdata"]);

    function cleanPlayerName(name) {
        if (typeof name !== "string") return "";
        const cleaned = name
            .replace(/^[^\u200B]*\u200B\s*/, "")
            .replace(/[\u200B-\u200D]/g, "")
            .replace(/\s+/g, " ")
            .trim();
        if (!cleaned || cleaned.toLowerCase() === "you") return "";
        return cleaned;
    }

    function extractBraceBlocks(text) {
        const blocks = [];
        const s = String(text || "");
        let i = 0;
        while (i < s.length) {
            if (s[i] !== "{") {
                i++;
                continue;
            }
            let depth = 0;
            let quote = null;
            let escaped = false;
            const start = i;
            for (; i < s.length; i++) {
                const ch = s[i];
                if (escaped) {
                    escaped = false;
                    continue;
                }
                if (ch === "\\" && quote) {
                    escaped = true;
                    continue;
                }
                if (quote) {
                    if (ch === quote) quote = null;
                    continue;
                }
                if (ch === '"' || ch === "'" || ch === "\u201C" || ch === "\u2018") {
                    quote = ch;
                    continue;
                }
                if (ch === "{") depth++;
                else if (ch === "}") {
                    depth--;
                    if (depth === 0) {
                        blocks.push(s.slice(start + 1, i));
                        i++;
                        break;
                    }
                }
            }
            if (depth > 0) break;
        }
        return blocks;
    }

    function parsePlayerMeta(description) {
        const blocks = extractBraceBlocks(description);
        for (const inner of blocks) {
            if (!/\bplayer\s*:\s*true\b/i.test(inner)) continue;
            const meta = { isPlayer: true, groups: [], aliases: [] };

            const groupMatch = inner.match(/\bgroups?\s*:\s*(?:"([^"]*)"|'([^']*)'|\u201C([^\u201D]*)\u201D|([^\n,}]+))/i);
            const rawGroups = groupMatch ? (groupMatch[1] ?? groupMatch[2] ?? groupMatch[3] ?? groupMatch[4] ?? "") : "";
            if (rawGroups) {
                meta.groups = rawGroups
                    .split(",")
                    .map(g => g.trim().toLowerCase())
                    .filter(Boolean);
            }

            const aliasMatch = inner.match(/\baliases\s*:\s*(?:"([^"]*)"|'([^']*)'|\u201C([^\u201D]*)\u201D|([^\n,}]+))/i);
            const rawAliases = aliasMatch ? (aliasMatch[1] ?? aliasMatch[2] ?? aliasMatch[3] ?? aliasMatch[4] ?? "") : "";
            if (rawAliases) {
                meta.aliases = rawAliases
                    .split(",")
                    .map(a => cleanPlayerName(a))
                    .filter(Boolean);
            }
            return meta;
        }
        return null;
    }

    function discoverRoster({ info, storyCards } = {}) {
        const players = [];
        const aliasToCanon = Object.create(null);
        const groups = Object.create(null);
        let validInfoCharCount = 0;

        function registerPlayer(rawName) {
            const cleaned = cleanPlayerName(rawName);
            if (!cleaned) return null;
            const lower = cleaned.toLowerCase();
            if (aliasToCanon[lower]) return aliasToCanon[lower];
            players.push(cleaned);
            aliasToCanon[lower] = cleaned;
            return cleaned;
        }

        if (info && Array.isArray(info.characters)) {
            for (const entry of info.characters) {
                const raw = typeof entry === "string" ? entry : (entry && typeof entry.name === "string" ? entry.name : "");
                const canon = registerPlayer(raw);
                if (canon) validInfoCharCount++;
            }
        }
        if (info && Array.isArray(info.characterNames)) {
            for (const raw of info.characterNames) {
                const canon = registerPlayer(raw);
                if (canon) validInfoCharCount++;
            }
        }

        if (Array.isArray(storyCards)) {
            for (const card of storyCards) {
                if (!card || typeof card !== "object") continue;
                const typeLower = String(card.type || "").trim().toLowerCase();
                if (SYSTEM_CARD_TYPES.has(typeLower) || typeLower === "brain") continue;
                if (typeof card.keys === "string" && card.keys.includes('"agent"')) continue;

                const meta = parsePlayerMeta(card.description);
                const isTypePlayer = typeLower === "player";
                if (!isTypePlayer && !meta) continue;

                const canon = registerPlayer(String(card.title || ""));
                if (!canon) continue;

                if (meta) {
                    for (const grp of meta.groups) {
                        if (!groups[grp]) groups[grp] = [];
                        if (!groups[grp].includes(canon)) groups[grp].push(canon);
                    }
                    for (const alias of meta.aliases) {
                        const aLower = alias.toLowerCase();
                        if (!aliasToCanon[aLower]) aliasToCanon[aLower] = canon;
                    }
                }
            }
        }

        return {
            players,
            aliasToCanon,
            groups,
            isMultiplayer: validInfoCharCount > 0 || players.length > 1
        };
    }

    function resolveToastTargets(rawTargets, roster, actor) {
        if (!Array.isArray(rawTargets) || rawTargets.length === 0) {
            return null;
        }
        const resolved = [];
        const seen = new Set();
        const r = roster || { players: [], aliasToCanon: Object.create(null), groups: Object.create(null) };

        function addTarget(name) {
            const cleaned = cleanPlayerName(name);
            if (!cleaned) return;
            const lower = cleaned.toLowerCase();
            if (seen.has(lower)) return;
            seen.add(lower);
            resolved.push(cleaned);
        }

        for (const raw of rawTargets) {
            const tok = cleanPlayerName(String(raw || ""));
            if (!tok) continue;
            const lower = tok.toLowerCase();
            if (lower === "all") return null;
            if (lower === "self" || lower === "me") {
                if (actor) addTarget(r.aliasToCanon[actor.toLowerCase()] || actor);
                continue;
            }
            if (r.groups && Array.isArray(r.groups[lower])) {
                for (const member of r.groups[lower]) addTarget(member);
                continue;
            }
            if (r.aliasToCanon && r.aliasToCanon[lower]) {
                addTarget(r.aliasToCanon[lower]);
                continue;
            }
            addTarget(tok);
        }

        return resolved;
    }

    function isPlayerCharacter(name, roster) {
        const cleaned = cleanPlayerName(name);
        if (!cleaned || !roster || !roster.aliasToCanon) return false;
        return Boolean(roster.aliasToCanon[cleaned.toLowerCase()]);
    }

    return {
        cleanPlayerName,
        discoverRoster,
        resolveToastTargets,
        isPlayerCharacter
    };
});

/**
 * Container — Generic delimiter-based content containerizer for QuickJS / Node.
 *
 * Supports brace (`{}`), bracket (`[]`), and XML (`<>`) styles as well as
 * custom open/close delimiters, idempotent wrap/unwrap, and non-destructive
 * context lore wrapping.
 */
(function (root) {
    "use strict";

    function escapeRegExp(str) {
        return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }

    function normalizeStyle(style) {
        const s = String(style || "brace").trim().toLowerCase();
        if (s === "brace" || s === "braces" || s === "{}" || s === "{") return "brace";
        if (s === "bracket" || s === "brackets" || s === "[]" || s === "[") return "bracket";
        if (s === "xml" || s === "angle" || s === "<>" || s === "<") return "xml";
        return "brace";
    }

    function sanitizeXmlTag(raw, fallback = "container") {
        const cleaned = String(raw || "")
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9_-]+/g, "_")
            .replace(/^_+|_+$/g, "");
        return cleaned && /^[a-z]/.test(cleaned) ? cleaned : fallback;
    }

    function escapeXmlAttr(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/"/g, "&quot;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
    }

    function defaultClip(str, limit) {
        const s = String(str ?? "");
        if (!Number.isFinite(limit) || limit <= 0 || s.length <= limit) {
            return limit === 0 ? "" : s;
        }
        return s.slice(0, limit).trimEnd();
    }

    class Container {
        /**
         * @param {Object} [options]
         * @param {"brace"|"bracket"|"xml"|"{}"|"[]"|"<>"} [options.style="brace"]
         * @param {string|Function} [options.open] Custom opening delimiter or `(meta) => string`
         * @param {string|Function} [options.close] Custom closing delimiter or `(meta) => string`
         * @param {string} [options.defaultType=""] Optional fallback type label when `meta.type` is omitted
         * @param {boolean} [options.requireType=false] Throw if `meta.type` is missing (and no `defaultType` / custom `open`)
         * @param {number} [options.maxLen=0] Optional total max length (0 or Infinity = unlimited)
         * @param {Function} [options.clip] Optional `(body, maxBodyLen) => string`
         * @param {RegExp} [options.anyContainerRx] Pattern for detecting any existing container
         */
        constructor(options = {}) {
            this.style = normalizeStyle(options.style);
            this.customOpen = options.open !== undefined ? options.open : null;
            this.customClose = options.close !== undefined ? options.close : null;
            this.defaultType = String(options.defaultType ?? "").trim();
            this.requireType = Boolean(options.requireType);
            this.maxLen = (typeof options.maxLen === "number" && options.maxLen > 0) ? options.maxLen : Infinity;
            this.clip = typeof options.clip === "function" ? options.clip : defaultClip;
            this.anyContainerRx = options.anyContainerRx instanceof RegExp
                ? options.anyContainerRx
                : /^\s*(?:\{|\[|<[a-z_][a-z0-9_-]*(?:\s+[^>]*)?>|#{1,6}\s|===)/i;
        }

        /**
         * Resolves `{ open, close }` strings for the given metadata.
         * @param {Object} [meta]
         * @param {string} [meta.type]
         * @param {string} [meta.title]
         * @returns {{ open: string, close: string }}
         */
        resolveDelimiters(meta = {}) {
            const type = String(meta?.type ?? "").trim();
            const title = String(meta?.title ?? "").trim();
            const labelType = type || this.defaultType;

            if (this.requireType && !labelType && this.customOpen === null) {
                throw new Error("Container: meta.type is required");
            }

            let open;
            if (typeof this.customOpen === "function") {
                open = String(this.customOpen({ type: labelType, title }) ?? "");
            } else if (typeof this.customOpen === "string") {
                open = this.customOpen;
            } else if (this.style === "bracket") {
                if (labelType && title) open = `[${labelType}: ${title}]\n`;
                else if (labelType) open = `[${labelType}]\n`;
                else if (title) open = `[${title}]\n`;
                else open = "[\n";
            } else if (this.style === "xml") {
                const tag = sanitizeXmlTag(labelType, "container");
                open = title ? `<${tag} name="${escapeXmlAttr(title)}">\n` : `<${tag}>\n`;
            } else {
                if (labelType && title) open = `{ ${labelType}: ${title}\n`;
                else if (labelType) open = `{ ${labelType}:\n`;
                else if (title) open = `{ ${title}\n`;
                else open = "{\n";
            }

            let close;
            if (typeof this.customClose === "function") {
                close = String(this.customClose({ type: labelType, title }) ?? "");
            } else if (typeof this.customClose === "string") {
                close = this.customClose;
            } else if (this.style === "bracket") {
                if (labelType) close = `\n[/${labelType}]`;
                else if (title) close = `\n[/${title}]`;
                else close = "\n]";
            } else if (this.style === "xml") {
                const tag = sanitizeXmlTag(labelType, "container");
                close = `\n</${tag}>`;
            } else {
                close = "\n}";
            }

            return { open, close };
        }

        /**
         * Checks whether `content` already starts with this container's opening delimiter
         * (or any recognized container when `detectAny` is true).
         * @param {string} content
         * @param {Object} [meta]
         * @param {boolean} [detectAny=false]
         * @returns {boolean}
         */
        isWrapped(content, meta = {}, detectAny = false) {
            const text = String(content ?? "");
            if (!text.trim()) return false;
            const { open } = this.resolveDelimiters(meta);
            if (open) {
                const openRx = new RegExp(`^\\s*${escapeRegExp(open.trimEnd())}`, "i");
                if (openRx.test(text)) return true;
            }
            if (detectAny && this.anyContainerRx.test(text)) {
                return true;
            }
            return false;
        }

        /**
         * Wraps `content` with resolved delimiters (idempotent if already wrapped).
         * @param {string} content
         * @param {Object} [meta]
         * @returns {string}
         */
        wrap(content, meta = {}) {
            const raw = String(content ?? "");
            if (this.isWrapped(raw, meta, false)) {
                return raw;
            }
            const { open, close } = this.resolveDelimiters(meta);
            const overhead = open.length + close.length;
            const bodyLimit = Number.isFinite(this.maxLen) ? Math.max(0, this.maxLen - overhead) : Infinity;
            const body = Number.isFinite(bodyLimit) ? this.clip(raw, bodyLimit) : raw;
            return open + body + close;
        }

        /**
         * Unwraps matching opening/closing delimiters from `content`.
         * Only strips `close` when `open` matched so malformed text isn't clipped.
         * @param {string} content
         * @param {Object} [meta]
         * @returns {string}
         */
        unwrap(content, meta = {}) {
            const raw = String(content ?? "");
            const { open, close } = this.resolveDelimiters(meta);
            if (!open) return raw;
            const openRx = new RegExp(`^\\s*${escapeRegExp(open)}\\s*`, "i");
            if (!openRx.test(raw)) {
                return raw;
            }
            let out = raw.replace(openRx, "");
            if (close) {
                const closeRx = new RegExp("\\s*" + escapeRegExp(close) + "\\s*" + "$", "i");
                if (closeRx.test(raw)) {
                    out = out.replace(closeRx, "");
                }
            }
            return out;
        }

        /**
         * Unwraps, transforms with `fn`, and re-wraps.
         * @param {string} content
         * @param {Function} fn
         * @param {Object} [meta]
         * @param {...*} args
         * @returns {string}
         */
        process(content, fn, meta = {}, ...args) {
            const inner = this.unwrap(content, meta);
            const next = typeof fn === "function" ? fn(inner, ...args) : inner;
            return this.wrap(next, meta);
        }
    }

    if (root && typeof root === "object") {
        root.Container = Container;
    }
    if (typeof module !== "undefined" && module.exports) {
        module.exports = { Container };
    }
})(typeof globalThis !== "undefined" ? globalThis : this);

/**
 * AID-Dict — Modular Dictionary Pack Registry & Resolver for AI Dungeon
 *
 * Zero-dependency, QuickJS-safe, lazy per-namespace dictionary resolver supporting:
 * - Built-in `common.*` canonical baseline (eliminates EC/IE cross-repo drift)
 * - In-VM code packs (`globalThis.AID_DICTS` / `AIDDict.registerPack`)
 * - Plaintext `SysDict` Story Cards (empty `keys` = zero LLM context leakage)
 * - Strict subset-YAML (`<ns>:\n  + term\n  - term\n  k: v`) and JSON opt-in
 * - Deterministic merge/replace/remove by `(priority asc, id asc)` and `lang`
 * - Safe escaped RegExp & Unicode-aware word-boundary helpers
 *
 * License: MIT
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === "object" && module.exports) {
        module.exports = api;
    }
    root.AIDDict = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
    "use strict";

    const RUNTIME_KEY = "_AID_DICT_RUNTIME";
    const SECTION_HEADER_RX = /^([a-z][a-z0-9_]*\.[a-z][a-z0-9_]*)(?:\s*\[([a-z0-9_,\s*-]+)\])?\s*:$/i;
    const META_LINE_RX = /^#?\s*(id|version|lang|priority|mode)\s*:\s*(.+)$/i;
    const DISABLED_TITLE_RX = /\[(?:OFF|Disabled)\]\s*$/i;

    function getRuntime() {
        const g = typeof globalThis !== "undefined" ? globalThis : {};
        if (!g[RUNTIME_KEY] || typeof g[RUNTIME_KEY] !== "object") {
            g[RUNTIME_KEY] = {
                activeLang: null,
                codePacks: new Map(),
                resolved: new Map(),
                cardCache: new Map(),
                warnings: []
            };
        }
        return g[RUNTIME_KEY];
    }

    function escapeRegExp(str) {
        return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }

    function foldAccent(str) {
        return String(str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }

    function slugifyId(raw) {
        return String(raw || "")
            .replace(/^Dict\s*Pack\s*:\s*/i, "")
            .replace(/\s*\[(?:ON|OFF|Disabled|Active|Inactive)\]\s*$/i, "")
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9._-]+/g, "-")
            .replace(/^-+|-+$/g, "") || "unnamed-pack";
    }

    function normalizeLangToken(raw) {
        const s = String(raw || "").trim().toLowerCase().replace(/_/g, "-");
        if (!s || s === "all" || s === "any") return "*";
        return s;
    }

    function normalizeLang(raw) {
        const str = String(raw || "").trim();
        if (!str) return "*";
        if (str.includes(",")) {
            const tokens = str.split(",").map(normalizeLangToken).filter(Boolean);
            if (!tokens.length) return "*";
            return tokens.includes("*") ? "*" : [...new Set(tokens)].join(",");
        }
        return normalizeLangToken(str);
    }

    function langMatches(packLang, activeLang, includeEn) {
        const pRaw = normalizeLang(packLang);
        const aRaw = normalizeLang(activeLang);
        if (pRaw === "*" || aRaw === "*") return true;
        const pTokens = pRaw.split(",");
        const aTokens = aRaw.split(",");
        for (const pLang of pTokens) {
            if (pLang === "*") return true;
            const pBase = pLang.split("-")[0];
            if (includeEn && pBase === "en") return true;
            for (const aLang of aTokens) {
                if (aLang === "*") return true;
                if (pLang === aLang) return true;
                const aBase = aLang.split("-")[0];
                if (pBase && aBase && pBase === aBase) return true;
            }
        }
        return false;
    }

    function fnv1a32(str) {
        let h = 0x811c9dc5;
        const s = String(str || "");
        for (let i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 0x01000193);
        }
        return (h >>> 0).toString(16);
    }

    function getStoryCards(opts) {
        if (opts && Array.isArray(opts.storyCards)) return opts.storyCards;
        if (typeof storyCards !== "undefined" && Array.isArray(storyCards)) return storyCards;
        if (typeof globalThis !== "undefined" && Array.isArray(globalThis.storyCards)) return globalThis.storyCards;
        return [];
    }

    function detectCSCPActiveLang(opts) {
        const cscp = (opts && opts.cscp)
            || (typeof globalThis !== "undefined" ? globalThis.AID_CSCP : null);
        if (cscp && typeof cscp.read === "function") {
            try {
                const pkt = cscp.read();
                if (pkt && pkt.modules && typeof pkt.modules === "object") {
                    for (const mod of Object.values(pkt.modules)) {
                        if (mod && typeof mod.lang === "string" && mod.lang.trim()) {
                            return normalizeLang(mod.lang);
                        }
                    }
                }
                if (pkt && typeof pkt.lang === "string" && pkt.lang.trim()) {
                    return normalizeLang(pkt.lang);
                }
            } catch (_) {}
        }
        const cards = getStoryCards(opts);
        for (const c of cards) {
            if (!c || typeof c !== "object") continue;
            if (String(c.type || "").trim() !== "SysConfig") continue;
            const title = String(c.title || "").trim();
            if (!/^(?:Loca-?LoLa|Localized\s+Languages)\b/i.test(title)) continue;
            if (DISABLED_TITLE_RX.test(title)) continue;
            const entry = String(c.entry || "");
            const m = entry.match(/(?:(?:ISO|Language)\s*Code\s*:\s*([a-z0-9-]+)|Active\s+Language\s*:[^\n(]*\(([a-z0-9-]+)\))/i);
            if (m && (m[1] || m[2])) {
                return normalizeLang(m[1] || m[2]);
            }
        }
        return null;
    }

    function setActiveLang(lang) {
        const rt = getRuntime();
        rt.activeLang = lang ? normalizeLang(lang) : null;
        rt.resolved.clear();
        return rt.activeLang;
    }

    function getActiveLang(opts = {}) {
        if (opts && typeof opts.lang === "string" && opts.lang.trim()) {
            return normalizeLang(opts.lang);
        }
        const rt = getRuntime();
        if (rt.activeLang) return rt.activeLang;
        const cscpLang = detectCSCPActiveLang(opts);
        if (cscpLang) return cscpLang;
        return "en";
    }

    // ========================================================================
    // Canonical Tier-0 Shared Baseline (`common.*`)
    // ========================================================================

    const BUILTIN_COMMON_PACKS = [
        {
            id: "common-universal",
            version: "1.0.0",
            lang: "*",
            priority: 0,
            mode: "merge",
            dicts: {
                "common.ooc_markers": ["ooc", "oob"],
                "common.non_person_types": [
                    "location", "place", "organization", "faction",
                    "thing", "item", "object", "event", "lore",
                    "concept", "race", "species"
                ],
                "common.bool_true": ["true", "t", "yes", "y", "on"],
                "common.bool_false": ["false", "f", "no", "n", "off"],
                "common.reserved_cards": [
                    "shared library", "input modifier", "context modifier",
                    "output modifier", "lsiv2 guide", "state display",
                    "console log", "debug log", "critical data",
                    "debug data", "edit to enable auto-cards"
                ]
            }
        },
        {
            id: "common-en",
            version: "1.0.0",
            lang: "en",
            priority: 0,
            mode: "merge",
            dicts: {
                "common.venues": [
                    "tavern", "inn", "shop", "store", "market", "guild",
                    "clinic", "academy", "school", "castle", "fortress",
                    "palace", "tower", "temple", "church", "shrine",
                    "hall", "chamber", "room", "office", "house", "manor",
                    "estate", "warehouse", "workshop", "forge", "bakery",
                    "apothecary", "library", "archive", "dock", "pier", "gate"
                ],
                "common.honorifics": ["mr.", "ms.", "mrs.", "mx.", "dr."],
                "common.abbreviations": [
                    "Dr", "Mrs", "Mr", "Ms", "Mx", "Jr", "Sr", "Prof", "Gen",
                    "Col", "Capt", "Maj", "Lt", "Cpl", "Sgt", "Pvt",
                    "e.g", "i.e", "etc", "vs", "cf", "viz", "et al", "ibid", "id",
                    "in", "ft", "yd", "mi", "km", "cm", "mm", "kg", "g", "mg",
                    "lb", "oz", "ml", "L", "cc", "sq", "cu", "F", "C",
                    "St", "Ave", "Blvd", "Rd", "Ct", "Pl", "P.O", "Co", "Corp",
                    "Inc", "Ltd", "Assn", "Dept", "Univ", "Gov", "Mfg",
                    "Jan", "Feb", "Mar", "Apr", "Jun", "Jul", "Aug", "Sep",
                    "Oct", "Nov", "Dec",
                    "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun",
                    "A.M", "P.M",
                    "Ph.D", "M.D", "B.A", "B.S", "M.A", "J.D", "Esq",
                    "U.S", "U.S.A", "U.K", "E.U", "N.A.S.A", "F.B.I",
                    "C.I.A", "D.E.A", "I.C.E",
                    "Vol", "Chap", "Sec", "Para", "App", "Conf", "Min", "Max",
                    "Avg", "No", "Fig", "ex."
                ],
                "common.pe_headings": [
                    "setting", "style", "writing style", "world", "notes",
                    "plot", "rules", "instructions", "ai instructions",
                    "summary", "genre", "tone", "theme", "pov", "perspective",
                    "author's note", "authors note", "memory", "backstory",
                    "character", "characters", "protagonist", "you", "player",
                    "inventory", "stats", "skills", "location", "system",
                    "format", "constraints", "guidelines", "entity", "card"
                ]
            }
        }
    ];

    // ========================================================================
    // Pack Parsing (`SysDict` subset-YAML & JSON)
    // ========================================================================

    function unquoteValue(raw) {
        const s = String(raw || "").trim();
        if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
            return s.slice(1, -1).replace(/\\([nrt"\\])/g, (_, ch) => {
                if (ch === "n") return "\n";
                if (ch === "r") return "\r";
                if (ch === "t") return "\t";
                return ch;
            });
        }
        if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) {
            return s.slice(1, -1);
        }
        return s;
    }

    function parseMetaLines(text, target) {
        for (const rawLine of String(text || "").split(/\r?\n/)) {
            const line = rawLine.trim();
            if (!line) continue;
            if (SECTION_HEADER_RX.test(line)) break;
            const m = line.match(META_LINE_RX);
            if (!m) continue;
            const k = m[1].toLowerCase();
            const v = unquoteValue(m[2]);
            if (k === "id" && v) target.id = slugifyId(v);
            else if (k === "version" && v) target.version = v;
            else if (k === "lang" && v) target.lang = normalizeLang(v);
            else if (k === "priority") {
                const n = Number(v);
                if (Number.isFinite(n)) target.priority = n;
            } else if (k === "mode" && (v === "merge" || v === "replace")) {
                target.mode = v;
            }
        }
    }

    function parseSubsetYamlBody(body, packId, defaultMode, warnings) {
        const dicts = Object.create(null);
        let curNs = null;
        let curSec = null;
        const lines = String(body || "").split(/\r?\n/);

        for (let idx = 0; idx < lines.length; idx++) {
            const rawLine = lines[idx];
            const trimmed = rawLine.trim();
            if (!trimmed || trimmed.startsWith("#")) continue;

            // Unindented `<domain>.<key>:` or `<domain>.<key> [lang1,lang2]:` header
            if (!/^\s/.test(rawLine)) {
                const secMatch = trimmed.match(SECTION_HEADER_RX);
                if (secMatch) {
                    curNs = secMatch[1].toLowerCase();
                    const secLang = secMatch[2] ? normalizeLang(secMatch[2]) : null;
                    if (!Array.isArray(dicts[curNs])) {
                        dicts[curNs] = [];
                    }
                    let existing = dicts[curNs].find(s => s.lang === secLang);
                    if (!existing) {
                        existing = { lang: secLang, op: defaultMode, add: [], remove: [], map: null };
                        dicts[curNs].push(existing);
                    }
                    curSec = existing;
                    continue;
                }
            }

            if (!curNs || !curSec) {
                if (META_LINE_RX.test(trimmed)) continue;
                warnings.push({ packId, line: idx + 1, text: trimmed.slice(0, 80), reason: "Content outside namespace section" });
                continue;
            }

            const sec = curSec;
            if (trimmed.startsWith("+ ") || trimmed === "+") {
                const term = unquoteValue(trimmed.slice(1));
                if (term) sec.add.push(term);
                continue;
            }
            if (trimmed.startsWith("- ") || trimmed === "-") {
                const term = unquoteValue(trimmed.slice(1));
                if (term) sec.remove.push(term);
                continue;
            }

            const kvMatch = trimmed.match(/^([^:]+?)\s*:\s*(.*)$/);
            if (kvMatch) {
                const k = unquoteValue(kvMatch[1]);
                const rawVal = kvMatch[2].trim();
                // YAML literal block scalar: `key: |`
                if (rawVal === "|") {
                    const keyIndent = (rawLine.match(/^\s*/) || [""])[0].length;
                    const blockLines = [];
                    let stripIndent = null;
                    let j = idx + 1;
                    for (; j < lines.length; j++) {
                        const nextRaw = lines[j];
                        if (!nextRaw.trim()) {
                            blockLines.push(null);
                            continue;
                        }
                        const lineIndent = (nextRaw.match(/^\s*/) || [""])[0].length;
                        if (lineIndent <= keyIndent) break;
                        if (stripIndent === null || lineIndent < stripIndent) {
                            stripIndent = lineIndent;
                        }
                        blockLines.push(nextRaw);
                    }
                    while (blockLines.length > 0 && blockLines[blockLines.length - 1] === null) {
                        blockLines.pop();
                    }
                    const joined = blockLines
                        .map(l => (l === null ? "" : l.slice(stripIndent || 0)))
                        .join("\n");
                    if (k) {
                        sec.map ??= Object.create(null);
                        sec.map[k] = joined;
                    }
                    idx = j - 1;
                    continue;
                }
                const v = unquoteValue(rawVal);
                if (k.toLowerCase() === "mode" && (v === "merge" || v === "replace")) {
                    sec.op = v;
                } else if (k) {
                    sec.map ??= Object.create(null);
                    sec.map[k] = v;
                }
                continue;
            }

            warnings.push({ packId, line: idx + 1, text: trimmed.slice(0, 80), reason: "Unrecognized SysDict line" });
        }

        return dicts;
    }

    function normalizeSingleSection(val, defaultMode) {
        if (!val || typeof val !== "object") return null;
        if (Array.isArray(val.add) || Array.isArray(val.remove) || val.op || val.map || Object.prototype.hasOwnProperty.call(val, "lang")) {
            return {
                lang: val.lang ? normalizeLang(val.lang) : null,
                op: val.op === "replace" ? "replace" : (val.op === "remove" ? "remove" : defaultMode),
                add: Array.isArray(val.add) ? val.add.map(String).filter(Boolean) : [],
                remove: Array.isArray(val.remove) ? val.remove.map(String).filter(Boolean) : [],
                map: (val.map && typeof val.map === "object") ? Object.assign(Object.create(null), val.map) : null
            };
        }
        return { lang: null, op: defaultMode, add: [], remove: [], map: Object.assign(Object.create(null), val) };
    }

    function normalizePackSpec(raw, defaultPriority = 50, source = "code") {
        if (!raw || typeof raw !== "object") return null;
        const id = slugifyId(raw.id || raw.name || "pack");
        const priority = Number.isFinite(Number(raw.priority)) ? Number(raw.priority) : defaultPriority;
        const lang = normalizeLang(raw.lang || "*");
        const mode = raw.mode === "replace" ? "replace" : "merge";
        const version = String(raw.version || "1.0.0").trim();
        const dicts = Object.create(null);

        if (raw.dicts && typeof raw.dicts === "object") {
            for (const [rawNs, val] of Object.entries(raw.dicts)) {
                const ns = String(rawNs || "").trim().toLowerCase();
                if (!ns) continue;
                if (Array.isArray(val)) {
                    if (val.length > 0 && typeof val[0] === "object" && val[0] !== null) {
                        const secs = val.map(v => normalizeSingleSection(v, mode)).filter(Boolean);
                        if (secs.length) dicts[ns] = secs;
                    } else {
                        dicts[ns] = [{ lang: null, op: mode, add: val.map(String).filter(Boolean), remove: [], map: null }];
                    }
                } else if (val && typeof val === "object") {
                    const sec = normalizeSingleSection(val, mode);
                    if (sec) dicts[ns] = [sec];
                }
            }
        }

        return { id, version, lang, priority, mode, source, dicts };
    }

    function parseSysDictCard(card, warnings) {
        if (!card || typeof card !== "object") return null;
        if (String(card.type || "").trim().toLowerCase() !== "sysdict") return null;
        const title = String(card.title || "").trim();
        if (DISABLED_TITLE_RX.test(title)) return null;

        const entry = String(card.entry || "");
        const desc = String(card.description || "");
        const rt = getRuntime();
        const cacheKey = `${title}::${fnv1a32(entry + "\n" + desc)}`;
        if (rt.cardCache.has(cacheKey)) {
            return rt.cardCache.get(cacheKey);
        }

        const meta = {
            id: slugifyId(title),
            version: "1.0.0",
            lang: "*",
            priority: 80,
            mode: "merge"
        };
        parseMetaLines(entry, meta);

        const trimmedDesc = desc.trim();
        let pack = null;
        if (trimmedDesc.startsWith("{")) {
            try {
                const parsed = JSON.parse(trimmedDesc);
                pack = normalizePackSpec(Object.assign({}, meta, parsed), meta.priority, "card");
            } catch (err) {
                warnings.push({ packId: meta.id, line: 1, text: trimmedDesc.slice(0, 80), reason: `Invalid JSON: ${err.message}` });
                return null;
            }
        } else {
            parseMetaLines(desc, meta);
            const dicts = parseSubsetYamlBody(desc, meta.id, meta.mode, warnings);
            pack = {
                id: meta.id,
                version: meta.version,
                lang: meta.lang,
                priority: meta.priority,
                mode: meta.mode,
                source: "card",
                dicts
            };
        }

        rt.cardCache.set(cacheKey, pack);
        return pack;
    }

    // ========================================================================
    // Pack Discovery & Resolution
    // ========================================================================

    function registerPack(rawPack) {
        const norm = normalizePackSpec(rawPack, 50, "code");
        if (!norm) return null;
        const rt = getRuntime();
        rt.codePacks.set(norm.id, norm);
        rt.resolved.clear();
        return norm;
    }

    function collectPacks(opts = {}) {
        const rt = getRuntime();
        const activeLang = getActiveLang(opts);
        const includeEn = Boolean(opts.includeEn);
        const all = [];

        for (const p of BUILTIN_COMMON_PACKS) {
            all.push(normalizePackSpec(p, 0, "builtin"));
        }

        if (typeof globalThis !== "undefined" && globalThis.AID_DICTS && typeof globalThis.AID_DICTS === "object") {
            const list = Array.isArray(globalThis.AID_DICTS)
                ? globalThis.AID_DICTS
                : Object.values(globalThis.AID_DICTS);
            for (const raw of list) {
                const p = normalizePackSpec(raw, 25, "global");
                if (p) all.push(p);
            }
        }

        for (const p of rt.codePacks.values()) {
            all.push(p);
        }

        const cards = getStoryCards(opts);
        for (const c of cards) {
            const p = parseSysDictCard(c, rt.warnings);
            if (p) all.push(p);
        }

        return all
            .filter(p => p && langMatches(p.lang, activeLang, includeEn))
            .sort((a, b) => (a.priority - b.priority) || (a.id < b.id ? -1 : (a.id > b.id ? 1 : 0)));
    }

    function resolveNamespace(ns, opts = {}) {
        const key = String(ns || "").trim().toLowerCase();
        const activeLang = getActiveLang(opts);
        const includeEn = Boolean(opts.includeEn);
        const lowercase = opts.lowercase !== false;
        const fold = Boolean(opts.foldAccent);
        const rt = getRuntime();

        const packs = collectPacks(opts);
        const matching = packs.filter(p => p.dicts && Object.prototype.hasOwnProperty.call(p.dicts, key));
        const fp = `${key}|${activeLang}|${includeEn ? 1 : 0}|${lowercase ? 1 : 0}|${fold ? 1 : 0}|`
            + matching.map(p => `${p.id}@${p.version}:${p.priority}`).join(",");

        // Only reuse cache when no custom storyCards array was passed
        const canCache = !(opts && opts.storyCards);
        if (canCache && rt.resolved.has(fp)) {
            return rt.resolved.get(fp);
        }

        const list = [];
        const seen = new Map(); // normalized -> index in list (null if removed)
        const map = Object.create(null);
        const trace = new Map();

        const normToken = (t) => {
            let s = String(t || "").trim();
            if (fold) s = foldAccent(s);
            return lowercase ? s.toLowerCase() : s;
        };

        for (const pack of matching) {
            const rawSecs = pack.dicts[key];
            const sections = Array.isArray(rawSecs) ? rawSecs : [rawSecs];
            for (const sec of sections) {
                if (!sec) continue;
                if (!langMatches(sec.lang || pack.lang, activeLang, includeEn)) continue;
                if (sec.op === "replace") {
                    list.length = 0;
                    seen.clear();
                    for (const k of Object.keys(map)) delete map[k];
                    trace.clear();
                }
                if (sec.op !== "remove" && Array.isArray(sec.add)) {
                    for (const rawTerm of sec.add) {
                        const tok = normToken(rawTerm);
                        if (!tok) continue;
                        const lKey = tok.toLowerCase();
                        if (!seen.has(lKey)) {
                            seen.set(lKey, list.length);
                            list.push(tok);
                        }
                        const hist = trace.get(lKey) || [];
                        hist.push(`+${pack.id}`);
                        trace.set(lKey, hist);
                    }
                }
                const removals = sec.op === "remove"
                    ? [...(sec.add || []), ...(sec.remove || [])]
                    : (sec.remove || []);
                for (const rawRem of removals) {
                    const tok = normToken(rawRem);
                    if (!tok) continue;
                    const lKey = tok.toLowerCase();
                    if (seen.has(lKey)) {
                        seen.delete(lKey);
                    }
                    const hist = trace.get(lKey) || [];
                    hist.push(`-${pack.id}`);
                    trace.set(lKey, hist);
                    if (Object.prototype.hasOwnProperty.call(map, lKey)) {
                        delete map[lKey];
                    }
                }
                if (sec.map && typeof sec.map === "object") {
                    for (const [mk, mv] of Object.entries(sec.map)) {
                        const mKey = lowercase ? String(mk).trim().toLowerCase() : String(mk).trim();
                        if (mKey) map[mKey] = mv;
                    }
                }
            }
        }

        const finalList = Object.freeze(list.filter(item => seen.has(item.toLowerCase())));
        const set = new Set(finalList.map(item => item.toLowerCase()));
        const entry = {
            fingerprint: fp,
            list: finalList,
            set,
            map: Object.freeze(map),
            trace,
            regexes: new Map()
        };

        if (canCache) {
            rt.resolved.set(fp, entry);
        }
        return entry;
    }

    function getList(ns, opts) {
        return resolveNamespace(ns, opts).list;
    }

    function getSet(ns, opts) {
        return resolveNamespace(ns, opts).set;
    }

    function getMap(ns, opts) {
        return resolveNamespace(ns, opts).map;
    }

    function has(ns, value, opts) {
        const set = resolveNamespace(ns, opts).set;
        const needle = opts && opts.foldAccent
            ? foldAccent(String(value || "").trim()).toLowerCase()
            : String(value || "").trim().toLowerCase();
        return set.has(needle);
    }

    function unicodeWordRx(terms, flags = "iu") {
        const sorted = [...new Set((Array.isArray(terms) ? terms : []).map(t => String(t || "").trim()).filter(Boolean))]
            .sort((a, b) => b.length - a.length);
        if (sorted.length === 0) return /(?!)/;
        const alt = sorted.map(escapeRegExp).join("|");
        return new RegExp(`(?<![\\p{L}\\p{N}_])(?:${alt})(?![\\p{L}\\p{N}_])`, flags);
    }

    function getRegex(ns, builderFn, opts = {}) {
        const res = resolveNamespace(ns, opts);
        const cacheTag = String(opts.cacheTag || "default");
        if (res.regexes.has(cacheTag)) {
            return res.regexes.get(cacheTag);
        }
        const rx = typeof builderFn === "function"
            ? builderFn(res.list, res.map, { escapeRegExp, unicodeWordRx })
            : unicodeWordRx(res.list, opts.flags || "iu");
        res.regexes.set(cacheTag, rx);
        return rx;
    }

    function listPacks(opts = {}) {
        const activeLang = getActiveLang(opts);
        const includeEn = Boolean(opts.includeEn);
        const includeAll = Boolean(opts.includeAll);
        const out = [];
        for (const p of collectPacks(opts)) {
            const activeNamespaces = [];
            for (const [ns, rawSecs] of Object.entries(p.dicts || {})) {
                const sections = Array.isArray(rawSecs) ? rawSecs : [rawSecs];
                if (includeAll || sections.some(sec => sec && langMatches(sec.lang || p.lang, activeLang, includeEn))) {
                    activeNamespaces.push(ns);
                }
            }
            if (!includeAll && activeNamespaces.length === 0) continue;
            out.push({
                id: p.id,
                version: p.version,
                lang: p.lang,
                priority: p.priority,
                source: p.source,
                namespaces: activeNamespaces
            });
        }
        return out;
    }

    function explain(ns, opts = {}) {
        const res = resolveNamespace(ns, opts);
        const out = [];
        for (const [term, history] of res.trace.entries()) {
            out.push({ term, active: res.set.has(term), history: [...history] });
        }
        return out;
    }

    function getWarnings() {
        return [...getRuntime().warnings];
    }

    function clearCache() {
        const rt = getRuntime();
        rt.resolved.clear();
        rt.cardCache.clear();
        rt.warnings.length = 0;
    }

    // ========================================================================
    // SysDict Story Card Lifecycle Helpers (Shared by IE, Loca-LoLa, Tuners)
    // ========================================================================

    function normalizeCardMatchSlug(raw) {
        return String(raw || "")
            .replace(/^Dict(?:\s*Pack)?\s*:\s*/i, "")
            .replace(/\s*\[(?:ON|OFF|Disabled|Active|Inactive)\]\s*$/i, "")
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9._-]+/g, "-")
            .replace(/^-+|-+$/g, "");
    }

    function toIdSlugSet(idOrAliases) {
        const set = new Set();
        const items = Array.isArray(idOrAliases) ? idOrAliases : [idOrAliases];
        for (const item of items) {
            const s = normalizeCardMatchSlug(item);
            if (s) set.add(s);
        }
        return set;
    }

    function findPackCard(storyCards, idOrAliases) {
        const cards = Array.isArray(storyCards) ? storyCards : getStoryCards({});
        if (!Array.isArray(cards) || cards.length === 0) return null;
        const targets = toIdSlugSet(idOrAliases);
        if (targets.size === 0) return null;

        for (const card of cards) {
            if (!card || typeof card !== "object") continue;
            if (String(card.type || "").trim().toLowerCase() !== "sysdict") continue;
            const entryStr = String(card.entry || "");
            const idMatch = entryStr.match(/^#?\s*id\s*:\s*(.+)$/im);
            if (idMatch && idMatch[1] && targets.has(normalizeCardMatchSlug(idMatch[1]))) {
                return card;
            }
            const titleSlug = normalizeCardMatchSlug(card.title || "");
            if (titleSlug && targets.has(titleSlug)) {
                return card;
            }
        }
        return null;
    }

    function upsertNewPackCard(cards, pack, addFn) {
        const title = String(pack.title || `Dict Pack: ${pack.id} [ON]`).trim();
        const entry = String(pack.entry || "");
        const description = String(pack.description || "");
        const beforeLen = cards.length;
        if (typeof addFn === "function") {
            addFn("", entry, "SysDict", title, description);
        }
        if (cards.length === beforeLen) {
            const created = { title, keys: "", entry, type: "SysDict", description };
            cards.push(created);
            return created;
        }
        return cards[cards.length - 1];
    }

    function seedPacks(packs, opts = {}) {
        const cards = Array.isArray(opts.storyCards) ? opts.storyCards : getStoryCards(opts);
        const list = Array.isArray(packs) ? packs : (packs ? [packs] : []);
        const skipExisting = opts.skipExisting !== false;
        const addFn = typeof opts.addStoryCard === "function"
            ? opts.addStoryCard
            : (typeof addStoryCard === "function"
                ? addStoryCard
                : (typeof globalThis !== "undefined" && typeof globalThis.addStoryCard === "function" ? globalThis.addStoryCard : null));

        const ids = [];
        let added = 0;
        let skipped = 0;

        if (!Array.isArray(cards)) {
            return { added: 0, skipped: list.length, ids: [] };
        }

        for (const pack of list) {
            if (!pack || typeof pack !== "object") continue;
            const packId = normalizeCardMatchSlug(pack.id || pack.title || "");
            const aliases = [packId, pack.title || ""];
            if (Array.isArray(pack.aliases)) aliases.push(...pack.aliases);

            if (skipExisting && findPackCard(cards, aliases)) {
                skipped++;
                continue;
            }

            upsertNewPackCard(cards, pack, addFn);
            if (packId) ids.push(packId);
            added++;
        }

        if (added > 0) {
            clearCache();
        }
        return { added, skipped, ids };
    }

    function formatToggleTitle(title, enabled) {
        const base = String(title || "Dict Pack")
            .replace(/\s*\[(?:ON|OFF|Disabled|Active|Inactive)\]\s*$/i, "")
            .trim();
        return `${base} [${enabled ? "ON" : "OFF"}]`;
    }

    function setPackEnabled(storyCards, idOrAliases, enabled) {
        const want = Boolean(enabled);
        const card = findPackCard(storyCards, idOrAliases);
        if (!card) {
            return { found: false, changed: false, enabled: want, card: null };
        }
        const curTitle = String(card.title || "").trim();
        const curEnabled = !DISABLED_TITLE_RX.test(curTitle);
        const nextTitle = formatToggleTitle(curTitle, want);
        const changed = curTitle !== nextTitle || curEnabled !== want;
        if (changed) {
            card.title = nextTitle;
            clearCache();
        }
        return { found: true, changed, enabled: want, card };
    }

    function resetPack(storyCards, pack, opts = {}) {
        const cards = Array.isArray(storyCards) ? storyCards : getStoryCards(opts);
        if (!Array.isArray(cards) || !pack || typeof pack !== "object") {
            return { action: "noop", card: null };
        }
        const aliases = [pack.id || "", pack.title || ""];
        if (Array.isArray(pack.aliases)) aliases.push(...pack.aliases);
        const existing = findPackCard(cards, aliases);
        if (existing) {
            existing.title = String(pack.title || formatToggleTitle(existing.title, true)).trim();
            existing.keys = "";
            existing.type = "SysDict";
            existing.entry = String(pack.entry || "");
            existing.description = String(pack.description || "");
            clearCache();
            return { action: "reset", card: existing };
        }
        const addFn = typeof opts.addStoryCard === "function"
            ? opts.addStoryCard
            : (typeof addStoryCard === "function"
                ? addStoryCard
                : (typeof globalThis !== "undefined" && typeof globalThis.addStoryCard === "function" ? globalThis.addStoryCard : null));
        const created = upsertNewPackCard(cards, pack, addFn);
        clearCache();
        return { action: "seeded", card: created };
    }

    function getCatalogStatus(storyCards, catalog) {
        const cards = Array.isArray(storyCards) ? storyCards : getStoryCards({});
        const list = Array.isArray(catalog) ? catalog : [];
        return list.map(pack => {
            const aliases = [pack.id || "", pack.title || ""];
            if (Array.isArray(pack.aliases)) aliases.push(...pack.aliases);
            const card = findPackCard(cards, aliases);
            const meta = {
                id: normalizeCardMatchSlug(pack.id || pack.title || ""),
                version: "1.0.0",
                lang: pack.lang || "*",
                priority: Number.isFinite(Number(pack.priority)) ? Number(pack.priority) : 50,
                mode: "merge"
            };
            parseMetaLines(String(card ? card.entry : pack.entry || ""), meta);
            let status = "unseeded";
            if (card) {
                status = DISABLED_TITLE_RX.test(String(card.title || "").trim()) ? "off" : "on";
            }
            return {
                id: meta.id,
                title: String(pack.title || (card ? card.title : meta.id)),
                status,
                priority: meta.priority,
                lang: meta.lang,
                card
            };
        });
    }

    return {
        BUILTIN_COMMON_PACKS,
        escapeRegExp,
        foldAccent,
        unicodeWordRx,
        registerPack,
        setActiveLang,
        getActiveLang,
        getList,
        getSet,
        getMap,
        has,
        getRegex,
        listPacks,
        explain,
        getWarnings,
        clearCache,
        findPackCard,
        seedPacks,
        setPackEnabled,
        resetPack,
        getCatalogStatus
    };
});

/**
 * AID-Stdio — Shared Unix-Style FD 0-4 I/O Redirection, Story Card Routing & Toast Library
 *
 * Centralizes command unwrapping, quote/paren-aware FD 0-4 redirection parsing
 * (with fail-closed MP leak prevention), targeted `state.message` toast emission,
 * hardened Story Card target writes, and module boundary lifecycle helpers.
 * License: MIT
 */
(function (root, factory) {
    const mp = (typeof root.AIDMp === "object" && root.AIDMp)
        ? root.AIDMp
        : (typeof require === "function" ? require("./aid-mp.js") : null);
    const api = factory(mp);
    if (typeof module === "object" && module.exports) {
        module.exports = api;
    }
    root.AIDStdio = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (AIDMp) {
    "use strict";

    const DLL_START = "\u200D\uFE00\u200D";
    const STAMP_START = "\u200D\u200C\u200D";
    const SYSTEM_CARD_TYPES = new Set(["sysconfig", "systask", "sysdata", "sysdict"]);
    const RESERVED_SYSTEM_TITLES = new Set([
        "shared library",
        "input modifier",
        "context modifier",
        "output modifier",
        "lsiv2 guide",
        "state display",
        "console log",
        "debug log",
        "critical data",
        "debug data",
        "edit to enable auto-cards"
    ]);
    const SYSTEM_TITLE_RX = /^(?:configure\s+.+|system\s+modules.*|auto-?cards.*|entity\s+cards.*|inner\s+entity.*|inner\s+self.*|loca-?lola.*|localized\s+languages.*|.+\s+(?:settings|diagnostics|record\s+data)|.+\s+task(?:\s*[—–-]*\s*\(do not edit\)|\s+—\s+do\s+not\s+edit)|.+\s+directive\s+—\s+do\s+not\s+edit)$/i;
    const SYSTEM_KEYS_RX = /do_not_edit|do not edit|\{[a-z0-9_-]+:task\}/i;

    function cleanPlayerName(name) {
        if (AIDMp && typeof AIDMp.cleanPlayerName === "function") {
            return AIDMp.cleanPlayerName(name);
        }
        return String(name || "")
            .replace(/^[^\u200B]*\u200B\s*/, "")
            .replace(/[\u200B-\u200D]/g, "")
            .replace(/\s+/g, " ")
            .trim();
    }

    function countUnquotedParens(str) {
        let open = 0;
        let close = 0;
        let quote = null;
        let escaped = false;
        for (let i = 0; i < str.length; i++) {
            const ch = str[i];
            if (escaped) {
                escaped = false;
                continue;
            }
            if (ch === "\\" && quote) {
                escaped = true;
                continue;
            }
            if (quote) {
                if (ch === quote) quote = null;
                continue;
            }
            if (ch === '"' || ch === "'" || ch === "\u201C" || ch === "\u2018") {
                quote = ch;
                continue;
            }
            if (ch === "(") open++;
            else if (ch === ")") close++;
        }
        return { open, close };
    }

    function postCleanCommand(cmd) {
        let out = String(cmd || "").trim();
        if (!out) return "";
        const isHelpQuery = /^\/[a-zA-Z0-9_-]+\s+-\?$/.test(out) || /^\/[a-zA-Z0-9_-]+\s+--\?$/.test(out);
        if (!isHelpQuery) {
            out = out.replace(/[.!?,;:]+$/, "").trim();
        }
        while (out.endsWith(")")) {
            const { open, close } = countUnquotedParens(out);
            if (close > open) {
                out = out.slice(0, -1).trimEnd();
                if (!isHelpQuery) {
                    out = out.replace(/[.!?,;:]+$/, "").trim();
                }
            } else {
                break;
            }
        }
        return out;
    }

    function cleanRawActor(rawActor, roster) {
        if (typeof rawActor !== "string") return null;
        const stripped = rawActor
            .replace(/(?:\[[^\]]*\]\s*)+/g, " ")
            .replace(/^\s*Author\s+as\s+/i, "")
            .replace(/:\s*$/, "")
            .trim();
        const cleaned = cleanPlayerName(stripped);
        if (!cleaned || cleaned.toLowerCase() === "you") return null;
        if (roster && roster.aliasToCanon && roster.aliasToCanon[cleaned.toLowerCase()]) {
            return roster.aliasToCanon[cleaned.toLowerCase()];
        }
        return cleaned;
    }

    function unwrapCommandInputWithActor(rawInput, roster) {
        const s = String(rawInput || "").trim();
        if (!s) return { command: "", actor: null };

        // 1. Say mode (straight & curly quotes, apostrophes allowed in actor/authoring tags)
        const sayRx = /(?:^|\n)(?:>\s*)?([^\n"\u201C]+?)\s*(?:says?|asks?|exclaims?|shouts?),?\s*(?:"([\s\S]*?)"|\u201C([\s\S]*?)\u201D|'([\s\S]*?)'|\u2018([\s\S]*?)\u2019)[\s.!?]*$/i;
        const sayMatch = s.match(sayRx);
        if (sayMatch) {
            const rawActor = sayMatch[1];
            let inner = sayMatch[2] ?? sayMatch[3] ?? sayMatch[4] ?? sayMatch[5] ?? "";
            if (sayMatch[2] !== undefined) {
                const quoteCount = (inner.match(/"/g) || []).length;
                if (quoteCount % 2 === 1) inner += '"';
            }
            const cmd = postCleanCommand(inner);
            if (cmd.startsWith("/")) {
                return { command: cmd, actor: cleanRawActor(rawActor, roster) };
            }
        }

        // 2. Do mode with leading '>'
        const doMatch = s.match(/^(?:>\s*)(?:((?:\[[^\]]*\]\s*)*(?:[^\n/]+?))\s+)?(\/[a-zA-Z][a-zA-Z0-9_-]*(?:[\s\S]*?)?)$/);
        if (doMatch) {
            return {
                command: postCleanCommand(doMatch[2]),
                actor: cleanRawActor(doMatch[1] || "", roster)
            };
        }

        // 3. Raw / Story / Authoring mode
        const rawMatch = s.match(/^(?:(?:\[[^\]]*\]\s*)*(?:Author\s+as\s+([^\n/:]+):?\s+)?|(?:(You):?\s+))?(\/[a-zA-Z][a-zA-Z0-9_-]*(?:[\s\S]*?)?)$/i);
        if (rawMatch) {
            return {
                command: postCleanCommand(rawMatch[3]),
                actor: cleanRawActor(rawMatch[1] || rawMatch[2] || "", roster)
            };
        }

        return { command: postCleanCommand(s), actor: null };
    }

    function unwrapCommandInput(rawInput) {
        return unwrapCommandInputWithActor(rawInput).command;
    }

    function cloneMeta(m) {
        if (!m || typeof m !== "object") return undefined;
        const copy = { mode: m.mode };
        if (Array.isArray(m.targets)) copy.targets = [...m.targets];
        if (m.card && typeof m.card === "object") copy.card = { ...m.card };
        return copy;
    }

    function splitShellTokens(raw) {
        const s = String(raw || "");
        const tokens = [];
        let i = 0;

        while (i < s.length) {
            while (i < s.length && /\s/.test(s[i])) i++;
            if (i >= s.length) break;

            let tok = "";
            let quoted = false;
            let quote = null;
            let escaped = false;
            let parenDepth = 0;
            let unclosedParen = false;
            const looksLikeRedir = /^(?:[0-4]?(?:>>|>)|&(?:>>|>)|(?:>>|>)[+-])/.test(s.slice(i));

            while (i < s.length) {
                const ch = s[i];
                if (escaped) {
                    tok += ch;
                    escaped = false;
                    i++;
                    continue;
                }
                if (ch === "\\") {
                    tok += ch;
                    escaped = true;
                    i++;
                    continue;
                }
                if (quote) {
                    tok += ch;
                    if (ch === quote) quote = null;
                    i++;
                    continue;
                }
                if (ch === '"' || ch === "'" || ch === "\u201C" || ch === "\u2018") {
                    quoted = true;
                    quote = ch;
                    tok += ch;
                    i++;
                    continue;
                }
                if (looksLikeRedir && ch === "(") {
                    parenDepth++;
                    tok += ch;
                    i++;
                    continue;
                }
                if (looksLikeRedir && ch === ")" && parenDepth > 0) {
                    parenDepth--;
                    tok += ch;
                    i++;
                    continue;
                }
                if (parenDepth === 0 && /\s/.test(ch)) {
                    break;
                }
                tok += ch;
                i++;
            }
            if (parenDepth > 0) unclosedParen = true;
            tokens.push({ raw: tok, quoted: quoted && !looksLikeRedir, looksLikeRedir, unclosedParen });
        }
        return tokens;
    }

    function splitCommaArgs(inner) {
        const args = [];
        let cur = "";
        let quote = null;
        let escaped = false;
        for (let i = 0; i < inner.length; i++) {
            const ch = inner[i];
            if (escaped) {
                cur += ch;
                escaped = false;
                continue;
            }
            if (ch === "\\") {
                cur += ch;
                escaped = true;
                continue;
            }
            if (quote) {
                if (ch === quote) quote = null;
                else cur += ch;
                continue;
            }
            if (ch === '"' || ch === "'" || ch === "\u201C" || ch === "\u2018") {
                quote = ch;
                continue;
            }
            if (ch === ",") {
                args.push(cur.trim());
                cur = "";
                continue;
            }
            cur += ch;
        }
        if (cur.trim() !== "" || args.length > 0) {
            args.push(cur.trim());
        }
        return args.filter(Boolean);
    }

    function normalizeDestName(rawDest) {
        const d = String(rawDest || "").toLowerCase();
        if (d === "null" || d === "/dev/null" || d === "devnull") return "null";
        if (d === "toast" || d === "err") return "toast";
        if (d === "action" || d === "story") return "action";
        if (d === "llm" || d === "ai" || d === "context") return "llm";
        if (d === "storycard" || d === "card") return "storycard";
        return null;
    }

    function normalizeCardField(rawField) {
        const f = String(rawField || "").trim().toLowerCase();
        if (!f || f === "entry" || f === "value") return "entry";
        if (f === "notes" || f === "description" || f === "desc") return "description";
        if (f === "keys" || f === "triggers") return "keys";
        return null;
    }

    function parseRedirections(rawInput) {
        const redirects = { 0: "default", 1: "default", 2: "default", 3: "llm" };
        const meta = {};
        const applied = [];
        const errors = [];
        const cleanTokens = [];

        const tokens = splitShellTokens(rawInput);

        function failClosed(src, errMsg) {
            errors.push(errMsg);
            if (src === "both") {
                redirects[1] = "null";
                redirects[2] = "null";
                delete meta[1];
                delete meta[2];
            } else if (src >= 1 && src <= 4) {
                redirects[src] = "null";
                delete meta[src];
            }
        }

        function applyDest(src, op, rawDest, parenBody) {
            const mode = op === ">>" ? "append" : "overwrite";
            if (rawDest.startsWith("&")) {
                if (parenBody !== undefined) {
                    failClosed(src, `Unexpected arguments on FD duplication '${rawDest}(${parenBody})'`);
                    return;
                }
                const targetFd = parseInt(rawDest.slice(1), 10);
                if (Number.isNaN(targetFd) || targetFd < 0 || targetFd > 4) {
                    failClosed(src, `Invalid FD duplication target '${rawDest}'`);
                    return;
                }
                let effDest = redirects[targetFd];
                if (effDest === undefined || (effDest === "default" && (targetFd === 0 || targetFd === 4))) {
                    effDest = targetFd === 4 || targetFd === 0 ? "action" : "default";
                }
                const clonedMeta = cloneMeta(meta[targetFd]);
                if (src === "both") {
                    redirects[1] = effDest;
                    redirects[2] = effDest;
                    if (clonedMeta) {
                        meta[1] = cloneMeta(clonedMeta);
                        meta[2] = cloneMeta(clonedMeta);
                    } else {
                        delete meta[1];
                        delete meta[2];
                    }
                } else {
                    redirects[src] = effDest;
                    if (clonedMeta) meta[src] = clonedMeta;
                    else delete meta[src];
                }
                applied.push({ raw: `${src}>${rawDest}`, src, dest: effDest, ...(clonedMeta ? { meta: cloneMeta(clonedMeta) } : {}) });
                return;
            }

            let dest = normalizeDestName(rawDest);
            if (!dest) {
                failClosed(src, `Unknown redirection destination '${rawDest}'`);
                return;
            }

            let targetMeta;
            if (dest === "toast") {
                if (parenBody !== undefined) {
                    const targets = splitCommaArgs(parenBody);
                    if (targets.length === 1 && targets[0].toLowerCase() === "none") {
                        dest = "null";
                    } else if (targets.length > 0) {
                        targetMeta = { mode: "append", targets };
                    }
                }
                if (dest === "toast" && !targetMeta) {
                    targetMeta = { mode: "append" };
                }
            } else if (dest === "storycard") {
                if (parenBody === undefined) {
                    failClosed(src, `Story Card redirection '${rawDest}' requires (title[, field])`);
                    return;
                }
                const parts = splitCommaArgs(parenBody);
                const title = (parts[0] || "").trim();
                if (!title) {
                    failClosed(src, `Story Card redirection '${rawDest}(...)' requires a non-empty title`);
                    return;
                }
                const field = normalizeCardField(parts[1]);
                if (!field) {
                    failClosed(src, `Unknown Story Card field '${parts[1]}' (expected entry, notes, or keys)`);
                    return;
                }
                targetMeta = { mode, card: { title, field } };
            } else if (parenBody !== undefined) {
                failClosed(src, `Destination '${dest}' does not accept (...) arguments`);
                return;
            }

            if (src === "both") {
                redirects[1] = dest;
                redirects[2] = dest;
                if (targetMeta) {
                    meta[1] = cloneMeta(targetMeta);
                    meta[2] = cloneMeta(targetMeta);
                } else {
                    delete meta[1];
                    delete meta[2];
                }
            } else {
                redirects[src] = dest;
                if (targetMeta) meta[src] = cloneMeta(targetMeta);
                else delete meta[src];
            }
            applied.push({ raw: `${op}${rawDest}${parenBody !== undefined ? `(${parenBody})` : ""}`, src, dest, ...(targetMeta ? { meta: cloneMeta(targetMeta) } : {}) });
        }

        for (const tok of tokens) {
            if (tok.quoted) {
                cleanTokens.push(tok.raw);
                continue;
            }
            if (tok.looksLikeRedir && tok.unclosedParen) {
                const fdMatch = tok.raw.match(/^([0-4])?(?:>>|>)/);
                const src = tok.raw.startsWith("&") ? "both" : (fdMatch && fdMatch[1] !== undefined ? parseInt(fdMatch[1], 10) : 1);
                failClosed(src, `Unclosed '(' in redirection '${tok.raw}'`);
                continue;
            }

            // Echo shortcut: >+toast, >-toast, >+action, etc.
            const echoMatch = tok.raw.match(/^(>>|>)([+-])([a-zA-Z/][a-zA-Z0-9/_-]*)(?:\(([\s\S]*)\))?$/);
            if (echoMatch) {
                const [, op, sign, destName, parenBody] = echoMatch;
                if (sign === "-") {
                    redirects[0] = "null";
                    delete meta[0];
                } else {
                    redirects[0] = "action";
                    delete meta[0];
                }
                applyDest(1, op, destName, parenBody);
                continue;
            }

            // Both stdout + stderr: &>dest or &>>dest
            const bothMatch = tok.raw.match(/^&(>>|>)([a-zA-Z/][a-zA-Z0-9/_-]*)(?:\(([\s\S]*)\))?$/);
            if (bothMatch) {
                const [, op, destName, parenBody] = bothMatch;
                applyDest("both", op, destName, parenBody);
                continue;
            }

            // Single FD: [0-4](>|>>)dest[(...)]
            const singleMatch = tok.raw.match(/^([0-4])?(>>|>)(&[0-4]|[a-zA-Z/][a-zA-Z0-9/_-]*)(?:\(([\s\S]*)\))?$/);
            if (singleMatch) {
                const [, fdStr, op, destName, parenBody] = singleMatch;
                const src = fdStr !== undefined ? parseInt(fdStr, 10) : 1;
                applyDest(src, op, destName, parenBody);
                continue;
            }

            // If it started like a redirection but didn't match any valid grammar, fail closed
            if (tok.looksLikeRedir) {
                const fdMatch = tok.raw.match(/^([0-4])?(?:>>|>)/);
                const src = tok.raw.startsWith("&") ? "both" : (fdMatch && fdMatch[1] !== undefined ? parseInt(fdMatch[1], 10) : 1);
                failClosed(src, `Malformed redirection '${tok.raw}'`);
                continue;
            }

            cleanTokens.push(tok.raw);
        }

        return {
            cleanArgs: cleanTokens.join(" ").trim(),
            redirects,
            meta,
            applied,
            errors
        };
    }

    function emitToast(msg, env = {}, opts = {}) {
        const text = String(msg || "").trim();
        const st = env && env.state ? env.state : (typeof state === "object" ? state : null);
        if (!text || !st) return false;

        const maxChars = Number.isInteger(opts.maxToastChars) && opts.maxToastChars > 0 ? opts.maxToastChars : 1000;
        const roster = opts.roster || env.roster || (AIDMp ? AIDMp.discoverRoster({ info: env.info, storyCards: env.storyCards }) : { players: [], aliasToCanon: {}, groups: {}, isMultiplayer: false });
        const actor = opts.actor || null;

        let visibleTo = null;
        if (Array.isArray(opts.targets) && opts.targets.length > 0) {
            visibleTo = AIDMp ? AIDMp.resolveToastTargets(opts.targets, roster, actor) : [...opts.targets];
        } else if (opts.visibleTo !== undefined) {
            visibleTo = opts.visibleTo;
        } else if (opts.isCommand && roster && roster.isMultiplayer && actor) {
            const canon = (roster.aliasToCanon && roster.aliasToCanon[actor.toLowerCase()]) || actor;
            visibleTo = [canon];
        }

        if (Array.isArray(visibleTo) && visibleTo.length === 0) {
            return false;
        }

        const isTargeted = Array.isArray(visibleTo) && visibleTo.length > 0;
        if (!isTargeted && !Array.isArray(st.message)) {
            const prev = typeof st.message === "string" ? st.message.trimEnd() : "";
            const next = prev ? `${prev}\n${text}` : text;
            st.message = next.length > maxChars ? next.slice(0, maxChars - 3).trimEnd() + "..." : next;
            return true;
        }

        // Promote string state.message to AidToastEntry[] when targeted entries are used
        if (!Array.isArray(st.message)) {
            const prev = typeof st.message === "string" ? st.message.trim() : "";
            st.message = prev
                ? [{ text: prev, ...(roster && Array.isArray(roster.players) && roster.players.length > 0 ? { visibleTo: [...roster.players] } : {}) }]
                : [];
        }

        const normTargets = isTargeted ? [...visibleTo].sort().join("\u0000") : null;
        const existing = st.message.find(entry => {
            if (!entry || typeof entry !== "object") return false;
            const eKey = Array.isArray(entry.visibleTo) && entry.visibleTo.length > 0
                ? [...entry.visibleTo].sort().join("\u0000")
                : null;
            return eKey === normTargets;
        });

        if (existing) {
            const merged = existing.text ? `${existing.text.trimEnd()}\n${text}` : text;
            existing.text = merged.length > maxChars ? merged.slice(0, maxChars - 3).trimEnd() + "..." : merged;
        } else {
            const clipped = text.length > maxChars ? text.slice(0, maxChars - 3).trimEnd() + "..." : text;
            st.message.push(isTargeted ? { text: clipped, visibleTo: [...visibleTo] } : { text: clipped });
        }
        return true;
    }

    function isSystemCard(card, titleLower) {
        if (RESERVED_SYSTEM_TITLES.has(titleLower)) return true;
        if (SYSTEM_TITLE_RX.test(titleLower)) return true;
        if (!card || typeof card !== "object") return false;
        const typeLower = String(card.type || "").trim().toLowerCase();
        if (SYSTEM_CARD_TYPES.has(typeLower)) return true;
        if (SYSTEM_KEYS_RX.test(String(card.keys || ""))) return true;
        return false;
    }

    function extractTrailingStamps(str) {
        const s = String(str || "");
        const idxDll = s.indexOf(DLL_START);
        const idxStamp = s.indexOf(STAMP_START);
        let idx = -1;
        if (idxDll !== -1 && idxStamp !== -1) idx = Math.min(idxDll, idxStamp);
        else idx = Math.max(idxDll, idxStamp);
        return idx === -1 ? "" : s.slice(idx);
    }

    function writeStoryCardTarget(cardSpec, text, opts = {}) {
        if (!cardSpec || !cardSpec.card || !cardSpec.card.title) {
            return { ok: false, error: "Missing Story Card target title." };
        }
        const title = String(cardSpec.card.title).trim();
        const titleLower = title.toLowerCase();
        const field = cardSpec.card.field || "entry";
        const mode = cardSpec.mode === "append" ? "append" : "overwrite";
        const cards = Array.isArray(opts.storyCards)
            ? opts.storyCards
            : (typeof storyCards !== "undefined" && Array.isArray(storyCards) ? storyCards : null);

        if (!cards) {
            return { ok: false, error: "storyCards array is unavailable." };
        }
        if (isSystemCard(null, titleLower)) {
            return { ok: false, error: `Refused write to protected system/script card "${title}".` };
        }

        let card = cards.find(c => {
            if (!c || typeof c !== "object") return false;
            const cType = String(c.type || "").trim().toLowerCase();
            if (cType === "brain") return false;
            if (typeof c.keys === "string" && c.keys.includes('"agent"')) return false;
            return String(c.title || "").trim().toLowerCase() === titleLower;
        }) || null;

        if (card && isSystemCard(card, titleLower)) {
            return { ok: false, error: `Refused write to protected system/script card "${card.title}".` };
        }

        const payload = String(text || "");
        if (!card) {
            const initEntry = field === "entry" ? payload : "";
            const initDesc = field === "description" ? payload : "";
            const initKeys = field === "keys" ? payload : title;
            let added = false;
            if (typeof opts.addStoryCard === "function") {
                added = opts.addStoryCard(initKeys, initEntry, "lore", title, initDesc) !== false;
            } else if (typeof addStoryCard === "function") {
                added = addStoryCard(initKeys, initEntry, "lore", title, initDesc) !== false;
            }
            if (added) {
                card = cards.find(c => c && String(c.title || "").trim().toLowerCase() === titleLower)
                    || cards[cards.length - 1]
                    || null;
            }
            if (!card) {
                card = { title, keys: initKeys, type: "lore", entry: initEntry, description: initDesc };
                cards.push(card);
            }
            card.title = title;
            card.type = card.type || "lore";
            card.keys = initKeys;
            card.entry = initEntry;
            if ("value" in card) card.value = initEntry;
            card.description = initDesc;
            return { ok: true };
        }

        if (field === "keys") {
            const stamps = extractTrailingStamps(card.keys);
            const baseKeys = stamps ? card.keys.slice(0, card.keys.length - stamps.length) : String(card.keys || "");
            const nextKeys = mode === "append" && baseKeys.trim()
                ? `${baseKeys.trim()}, ${payload}`.replace(/^,\s*/, "")
                : payload;
            card.keys = nextKeys + stamps;
            return { ok: true };
        }

        const prev = String(card[field] || "");
        const nextVal = mode === "append" && prev
            ? `${prev.trimEnd()}\n${payload}`
            : payload;
        card[field] = nextVal;
        if (field === "entry" && "value" in card) {
            card.value = nextVal;
        }
        return { ok: true };
    }

    function routeOutput(streams = {}, fd = {}, ctx = {}) {
        const meta = ctx.meta || fd.meta || {};
        const redirects = fd.redirects || fd;
        const actionParts = [];
        const toastParts = [];
        const llmParts = [];
        const cardQueue = new Map();
        const errors = [];
        let cardWrites = 0;

        function pushCardWrite(fdNum, text) {
            const spec = meta[fdNum];
            if (!spec || !spec.card || !spec.card.title) {
                errors.push(`Missing Story Card metadata for FD ${fdNum}.`);
                return;
            }
            const key = `${spec.card.title.trim().toLowerCase()}\u0000${spec.card.field || "entry"}`;
            const existing = cardQueue.get(key);
            if (existing) {
                existing.chunks.push(text);
                if (spec.mode === "overwrite") existing.spec = spec;
            } else {
                cardQueue.set(key, { spec, chunks: [text] });
            }
        }

        function routeOne(fdNum, rawVal) {
            if (rawVal === undefined || rawVal === null || rawVal === "") return;
            const text = String(rawVal);
            const dest = redirects[fdNum] || (fdNum === 3 ? "llm" : (fdNum === 4 ? "action" : "default"));
            if (dest === "null") return;
            if (dest === "action") {
                actionParts.push(text);
                return;
            }
            if (dest === "llm") {
                llmParts.push(text);
                return;
            }
            if (dest === "toast") {
                const tMeta = meta[fdNum];
                toastParts.push({ text, targets: tMeta && Array.isArray(tMeta.targets) ? tMeta.targets : null });
                return;
            }
            if (dest === "storycard") {
                pushCardWrite(fdNum, text);
                return;
            }
            // "default"
            if (fdNum === 1) actionParts.push(text);
            else if (fdNum === 2) toastParts.push({ text, targets: null });
            else if (fdNum === 3) llmParts.push(text);
        }

        if (redirects[0] === "toast" || redirects[0] === "llm" || redirects[0] === "storycard") {
            routeOne(0, streams.stdin);
        }
        routeOne(1, streams.stdout);
        routeOne(2, streams.stderr);
        routeOne(3, streams.llm);
        if (redirects[4]) {
            routeOne(4, streams.llmOut);
        }

        for (const item of cardQueue.values()) {
            const res = writeStoryCardTarget(item.spec, item.chunks.join("\n"), ctx);
            if (res.ok) cardWrites++;
            else if (res.error) errors.push(res.error);
        }

        for (const t of toastParts) {
            emitToast(t.text, ctx, {
                targets: t.targets,
                actor: ctx.actor || null,
                isCommand: Boolean(ctx.isCommand),
                roster: ctx.roster
            });
        }

        for (const err of errors) {
            emitToast(err, ctx, {
                actor: ctx.actor || null,
                isCommand: true,
                roster: ctx.roster
            });
        }

        return {
            actionText: actionParts.join("\n"),
            toastText: toastParts.map(t => t.text).join("\n"),
            llmText: llmParts.join("\n"),
            cardWrites,
            errors
        };
    }

    function formatPrintf(rawArgs) {
        const s = String(rawArgs || "").trim();
        if (!s) return "";

        const args = [];
        let i = 0;
        while (i < s.length) {
            while (i < s.length && /\s/.test(s[i])) i++;
            if (i >= s.length) break;
            const q = s[i];
            if (q === '"' || q === "'" || q === "\u201C" || q === "\u2018") {
                const closeQ = q === "\u201C" ? "\u201D" : (q === "\u2018" ? "\u2019" : q);
                i++;
                let val = "";
                while (i < s.length && s[i] !== closeQ) {
                    if (s[i] === "\\" && i + 1 < s.length) {
                        const esc = s[++i];
                        if (esc === "n") val += "\n";
                        else if (esc === "t") val += "\t";
                        else val += esc;
                    } else {
                        val += s[i];
                    }
                    i++;
                }
                if (i < s.length) i++;
                args.push(val);
            } else {
                let val = "";
                while (i < s.length && !/\s/.test(s[i])) val += s[i++];
                args.push(val);
            }
        }
        if (args.length === 0) return "";
        const fmt = args[0]
            .replace(/\\n/g, "\n")
            .replace(/\\t/g, "\t")
            .replace(/\\\\/g, "\\");
        let idx = 1;
        return fmt.replace(/%([sdif%])/g, (_, spec) => {
            if (spec === "%") return "%";
            const arg = args[idx++];
            if (arg === undefined) return "";
            if (spec === "d" || spec === "i") return String(parseInt(arg, 10) || 0);
            if (spec === "f") return String(parseFloat(arg) || 0);
            return String(arg);
        });
    }

    function beginModuleInput(modId, rawInput, env = {}) {
        const st = env.state || (typeof state === "object" ? state : null);
        const turnNum = env.info && Number.isInteger(env.info.actionCount) ? env.info.actionCount : -1;
        if (st && st._aid_fd) {
            const sameTurnClaimed = Boolean(
                st._aid_fd.ownerMod &&
                st._aid_fd.ownerMod !== modId &&
                st._aid_fd.flushed &&
                !st._aid_fd.flushed.context &&
                !st._aid_fd.flushed.output &&
                (turnNum < 0 || st._aid_fd.turn === turnNum)
            );
            if (!sameTurnClaimed) {
                delete st._aid_fd;
            }
        }

        const roster = AIDMp ? AIDMp.discoverRoster({ info: env.info, storyCards: env.storyCards }) : { players: [], aliasToCanon: {}, groups: {}, isMultiplayer: false };
        const cscp = env.cscp || (typeof globalThis !== "undefined" ? globalThis.AID_CSCP : null);
        const shellTurn = cscp && typeof cscp.getShellTurn === "function" ? cscp.getShellTurn() : null;

        const { command, actor: localActor } = unwrapCommandInputWithActor(rawInput, roster);
        const isSlash = /^\/[a-zA-Z][a-zA-Z0-9_-]*(?:\s|$)/.test(command);
        const parsed = parseRedirections(command);

        const actor = (shellTurn && shellTurn.a) ? shellTurn.a : localActor;
        const redirects = (shellTurn && shellTurn.r) ? { ...shellTurn.r } : parsed.redirects;
        const meta = (shellTurn && shellTurn.m) ? { ...shellTurn.m } : parsed.meta;
        const errors = (shellTurn && Array.isArray(shellTurn.e)) ? [...shellTurn.e] : parsed.errors;

        const cleanParts = parsed.cleanArgs.split(/\s+/).filter(Boolean);
        const cleanCommand = parsed.cleanArgs;
        const cleanArgs = cleanParts.slice(1).join(" ");

        return {
            modId,
            isSlash,
            cleanCommand,
            cleanArgs,
            actor,
            roster,
            redirects,
            meta,
            errors
        };
    }

    function commitModuleCommand(modId, turnCtx, opts = {}) {
        const env = opts.env || { state: typeof state === "object" ? state : null, info: typeof info === "object" ? info : null, storyCards: typeof storyCards !== "undefined" ? storyCards : null };
        const st = env.state;
        const cscp = env.cscp || (typeof globalThis !== "undefined" ? globalThis.AID_CSCP : null);
        const redirects = { ...turnCtx.redirects };
        const meta = { ...turnCtx.meta };
        const errors = [...(turnCtx.errors || [])];

        if (opts.smartDefaultNullStdin && redirects[0] === "default") {
            redirects[0] = "null";
        }

        const allowAiTurn = Boolean(
            redirects[0] === "llm" ||
            redirects[1] === "llm" ||
            redirects[2] === "llm" ||
            (Boolean(opts.llm) && redirects[3] === "llm")
        );

        if (!allowAiTurn && redirects[4]) {
            errors.push(`Ignoring 4>${redirects[4]} because no stream was routed to >llm.`);
            delete redirects[4];
            delete meta[4];
        }

        const turnNum = env.info && Number.isInteger(env.info.actionCount) ? env.info.actionCount : -1;
        const llmQueue = [];

        if (redirects[0] === "toast" || redirects[0] === "storycard" || redirects[0] === "llm") {
            const routed0 = routeOutput({ stdin: turnCtx.cleanCommand }, { redirects: { 0: redirects[0] }, meta }, {
                ...env,
                roster: turnCtx.roster,
                actor: turnCtx.actor,
                isCommand: true
            });
            if (routed0.llmText) llmQueue.push(routed0.llmText);
        }

        for (const err of errors) {
            emitToast(err, env, { actor: turnCtx.actor, isCommand: true, roster: turnCtx.roster });
        }

        if (st) {
            st._aid_fd = {
                turn: turnNum,
                ownerMod: modId,
                actor: turnCtx.actor || null,
                cleanCommand: turnCtx.cleanCommand,
                redirects,
                meta,
                allowAiTurn,
                mirrorActionToToast: Boolean(opts.mirrorActionToToast),
                stdout: opts.stdout || "",
                stderr: opts.stderr || "",
                llm: opts.llm || "",
                flushed: { context: false, output: false },
                llmQueue
            };
        }

        if (cscp) {
            if (!allowAiTurn && typeof cscp.claimCommand === "function" && opts.prefix) {
                cscp.claimCommand(opts.prefix, { slotUid: opts.slotUid, moduleName: modId });
            }
            if (allowAiTurn && typeof cscp.claimTask === "function") {
                cscp.claimTask("shell-llm", { slotUid: opts.slotUid, moduleName: modId, priority: 30 });
            }
            if (typeof cscp.setShellTurn === "function") {
                cscp.setShellTurn({
                    a: turnCtx.actor || null,
                    r: redirects,
                    m: meta,
                    e: errors.length > 0 ? errors : undefined,
                    c: modId
                });
            }
        }

        const suppressPrompt = redirects[0] === "null" || redirects[0] === "toast" || redirects[0] === "llm" || redirects[0] === "storycard";
        const baseOut = suppressPrompt ? "\u200B" : (opts.defaultPassthroughText !== undefined ? opts.defaultPassthroughText : (opts.rawInput || ""));
        return opts.appendHandshake && !baseOut.includes(opts.appendHandshake)
            ? baseOut + opts.appendHandshake
            : baseOut;
    }

    function flushModuleContext(modId, inText, inStop, env = {}) {
        const st = env.state || (typeof state === "object" ? state : null);
        const fdState = st && st._aid_fd;
        if (!fdState || fdState.ownerMod !== modId || !fdState.flushed || fdState.flushed.context) {
            return [inText, Boolean(inStop)];
        }
        fdState.flushed.context = true;

        if (fdState.redirects) {
            const llmRedirects = {};
            if (fdState.redirects[1] === "llm") llmRedirects[1] = "llm";
            if (fdState.redirects[2] === "llm") llmRedirects[2] = "llm";
            if (fdState.redirects[3] === "llm") llmRedirects[3] = "llm";
            const routed = routeOutput(
                { stdout: fdState.stdout, stderr: fdState.stderr, llm: fdState.llm },
                { redirects: llmRedirects, meta: fdState.meta },
                {
                    ...env,
                    actor: fdState.actor,
                    isCommand: true
                }
            );
            if (routed.llmText) fdState.llmQueue.push(routed.llmText);
        }

        if (fdState.llmQueue.length > 0) {
            const block = `<SYSTEM>\n[Command Output]\n${fdState.llmQueue.join("\n")}\n</SYSTEM>`;
            return [`${String(inText || "").trimEnd()}\n\n${block}`, Boolean(inStop)];
        }
        return [inText, Boolean(inStop)];
    }

    function flushModuleOutput(modId, inText, env = {}, runtimeStreams = {}) {
        const st = env.state || (typeof state === "object" ? state : null);
        const fdState = st && st._aid_fd;
        if (!fdState || fdState.ownerMod !== modId || !fdState.flushed || fdState.flushed.output || !fdState.redirects) {
            return { handled: false, text: inText };
        }
        fdState.flushed.output = true;

        if (!fdState.allowAiTurn) {
            const stdout = runtimeStreams.stdout !== undefined ? runtimeStreams.stdout : fdState.stdout;
            const stderr = runtimeStreams.stderr !== undefined ? runtimeStreams.stderr : fdState.stderr;
            const routed = routeOutput({ stdout, stderr }, { redirects: fdState.redirects, meta: fdState.meta }, {
                ...env,
                actor: fdState.actor,
                isCommand: true
            });
            const isActionOut = fdState.redirects[1] === "action" || fdState.redirects[1] === "default";
            if (fdState.mirrorActionToToast && isActionOut && fdState.redirects[2] !== "null" && routed.actionText) {
                emitToast(routed.actionText, env, { actor: fdState.actor, isCommand: true });
            }
            delete st._aid_fd;
            const outText = isActionOut
                ? routed.actionText
                : (routed.actionText || "\u200B");
            return { handled: true, text: outText };
        }

        if (fdState.redirects[4] && fdState.redirects[4] !== "action") {
            routeOutput({ llmOut: inText }, { redirects: { 4: fdState.redirects[4] }, meta: fdState.meta }, {
                ...env,
                actor: fdState.actor,
                isCommand: true
            });
            delete st._aid_fd;
            return { handled: true, text: "\u200B" };
        }

        delete st._aid_fd;
        return { handled: false, text: inText };
    }

    function getContainerCtor() {
        if (typeof globalThis !== "undefined" && typeof globalThis.Container === "function") {
            return globalThis.Container;
        }
        if (typeof require === "function") {
            try {
                const mod = require("./container.js");
                if (mod && typeof mod.Container === "function") return mod.Container;
            } catch (_) {}
        }
        return null;
    }

    /**
     * Non-destructively wraps uncontainerized Story Card entries inside the lore
     * region of `contextText` (before `Recent Story:`), regardless of whether
     * the lore header is `World Lore:` or a custom rewritten header.
     *
     * @param {string} contextText
     * @param {Array<Object>} cards
     * @param {Object} [containerOrOpts] A `Container` instance or `Container` constructor options
     * @param {Object} [options]
     * @returns {string}
     */
    function wrapContextLore(contextText, cards, containerOrOpts = {}, options = {}) {
        const text = String(contextText ?? "");
        if (!text || !Array.isArray(cards) || cards.length === 0) return text;

        let container = null;
        if (containerOrOpts && typeof containerOrOpts.wrap === "function" && typeof containerOrOpts.isWrapped === "function") {
            container = containerOrOpts;
        } else {
            const ContainerCtor = getContainerCtor();
            if (!ContainerCtor) return text;
            container = new ContainerCtor(containerOrOpts || { style: "brace" });
        }

        const minLen = Number.isInteger(options.minLen) ? options.minLen : 15;
        const isSystemCard = typeof options.isSystemCard === "function"
            ? options.isSystemCard
            : (c) => !c || c.type === "SysConfig" || c.type === "SysTask" || c.type === "SysDict" || c.isPinned === true;

        const recentMatch = text.match(/(?:^|\n)[ \t]*Recent\s+Story\s*:/i);
        const loreEnd = recentMatch ? recentMatch.index : text.length;
        let loreSlice = text.slice(0, loreEnd);
        const tailSlice = text.slice(loreEnd);

        const entryCounts = new Map();
        const candidates = [];
        for (const c of cards) {
            if (!c || isSystemCard(c)) continue;
            const entry = String(c.entry || c.value || "").trim();
            const title = String(c.title || "").trim();
            if (!title || entry.length < minLen) continue;
            if (container.isWrapped(entry, { type: c.type, title }, true)) continue;
            if (entry.toLowerCase().startsWith(title.toLowerCase())) continue;
            entryCounts.set(entry, (entryCounts.get(entry) || 0) + 1);
            candidates.push({ card: c, entry, title });
        }

        for (const item of candidates) {
            if (entryCounts.get(item.entry) !== 1) continue;
            const idx = loreSlice.indexOf(item.entry);
            if (idx === -1) continue;
            const wrapped = container.wrap(item.entry, { type: item.card.type, title: item.title });
            loreSlice = loreSlice.slice(0, idx) + wrapped + loreSlice.slice(idx + item.entry.length);
        }

        return loreSlice + tailSlice;
    }

    // =========================================================================
    // Shared Runtime Command Alias Helper (Canonical Commands + --alias)
    // =========================================================================
    const ALIAS_NAME_RX = /^[a-z][a-z0-9_-]{0,23}$/i;

    function _escapeAliasRx(s) {
        return String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }

    function _getAliasStore(env = {}) {
        const st = env.state || (typeof state === "object" ? state : null);
        if (!st || typeof st !== "object") return null;
        if (!st._aid_aliases || typeof st._aid_aliases !== "object") {
            st._aid_aliases = {};
        }
        return st._aid_aliases;
    }

    function _normalizeAliasList(list, canonicalPrefix) {
        const canon = String(canonicalPrefix || "").trim().toLowerCase();
        const out = [];
        for (const raw of (Array.isArray(list) ? list : [])) {
            const norm = String(raw || "").trim().toLowerCase();
            if (!norm) continue;
            const prefixed = norm.startsWith("/") ? norm : "/" + norm;
            if (prefixed !== canon && !out.includes(prefixed)) {
                out.push(prefixed);
            }
        }
        return out;
    }

    const alias = {
        ALIAS_NAME_RX,
        getActiveAliases(modId, canonicalPrefix, defaultAliases = [], env = {}) {
            const store = _getAliasStore(env);
            const raw = store && Array.isArray(store[modId]) && store[modId].length > 0
                ? store[modId]
                : defaultAliases;
            const list = _normalizeAliasList(raw, canonicalPrefix);
            return list.length > 0 ? list : _normalizeAliasList(defaultAliases, canonicalPrefix);
        },
        getTriggers(modId, canonicalPrefix, defaultAliases = [], env = {}) {
            const canon = String(canonicalPrefix || "").trim().toLowerCase();
            const active = alias.getActiveAliases(modId, canon, defaultAliases, env);
            return [canon, ...active]
                .filter(Boolean)
                .sort((a, b) => b.length - a.length);
        },
        buildMatcher(modId, canonicalPrefix, defaultAliases = [], env = {}, opts = {}) {
            const triggers = alias.getTriggers(modId, canonicalPrefix, defaultAliases, env);
            const names = triggers.map(t => _escapeAliasRx(t.replace(/^\//, ""))).filter(Boolean);
            if (Array.isArray(opts.extraPatterns)) {
                for (const p of opts.extraPatterns) {
                    if (p) names.push(String(p));
                }
            }
            return new RegExp(`^\\/(?:${names.join("|")})(?=\\s|$)`, "i");
        },
        findOwner(modId, aliasPrefixed, env = {}) {
            const target = String(aliasPrefixed || "").trim().toLowerCase();
            const st = env.state || (typeof state === "object" ? state : null);
            const checkRegistry = (reg) => {
                if (!reg || typeof reg !== "object") return null;
                for (const [name, entry] of Object.entries(reg)) {
                    if (!entry || typeof entry !== "object") continue;
                    if (String(name).toLowerCase() === String(modId).toLowerCase()) continue;
                    const prefix = entry.prefix ? String(entry.prefix).trim().toLowerCase() : "";
                    if (prefix && prefix === target) return name;
                    const list = Array.isArray(entry.aliases) ? entry.aliases : [];
                    if (list.some(a => String(a || "").trim().toLowerCase() === target)) return name;
                    const cmds = Array.isArray(entry.commands) ? entry.commands : [];
                    if (cmds.some(c => String(c || "").trim().toLowerCase() === target)) return name;
                }
                return null;
            };
            const store = st && st._aid_aliases && typeof st._aid_aliases === "object" ? st._aid_aliases : null;
            if (store) {
                for (const [name, list] of Object.entries(store)) {
                    if (String(name).toLowerCase() === String(modId).toLowerCase()) continue;
                    if (Array.isArray(list) && list.some(a => String(a || "").trim().toLowerCase() === target)) return name;
                }
            }
            return (st && checkRegistry(st._aid_modules))
                || (typeof globalThis !== "undefined" && checkRegistry(globalThis.AID_MODULES))
                || null;
        },
        applyAliasCommand(opts = {}) {
            const {
                modId,
                tag = String(modId || "MOD").toUpperCase(),
                canonicalPrefix,
                defaultAliases = [],
                rawAlias,
                env = {},
                onSync
            } = opts;
            const canon = String(canonicalPrefix || "").trim().toLowerCase();
            const defaults = _normalizeAliasList(defaultAliases, canon);
            const cleaned = String(rawAlias || "").trim().replace(/^\//, "").toLowerCase();
            if (!cleaned) {
                const active = alias.getActiveAliases(modId, canon, defaults, env);
                return `/${tag} alias -> Canonical: ${canon} | Active alias(es): ${active.join(", ") || "(none)"}`;
            }
            const store = _getAliasStore(env);
            if (cleaned === "reset" || cleaned === "default") {
                if (store) store[modId] = defaults.slice();
                if (typeof onSync === "function") onSync(defaults.slice());
                return `/${tag} alias -> Reset aliases to default: ${defaults.join(", ")} (canonical: ${canon}).`;
            }
            if (!ALIAS_NAME_RX.test(cleaned)) {
                return `/${tag} error -> Invalid alias "/${cleaned}". Use 1-24 chars: letters, digits, '-' or '_', starting with a letter.`;
            }
            const nextPrefixed = "/" + cleaned;
            if (nextPrefixed === canon) {
                return `/${tag} alias -> ${canon} is already the canonical command.`;
            }
            const owner = alias.findOwner(modId, nextPrefixed, env);
            if (owner) {
                return `/${tag} error -> Alias "${nextPrefixed}" is already claimed by "${owner}". Pick another alias.`;
            }
            if (store) store[modId] = [nextPrefixed];
            if (typeof onSync === "function") onSync([nextPrefixed]);
            const amPresent = Boolean(
                typeof globalThis !== "undefined" &&
                globalThis.AID &&
                typeof globalThis.AID.register === "function"
            );
            return `/${tag} alias -> Active alias set to ${nextPrefixed} (canonical: ${canon}; AM synced: ${amPresent ? "Yes" : "No — standalone mode"}).`;
        }
    };

    return {
        cleanPlayerName,
        unwrapCommandInputWithActor,
        unwrapCommandInput,
        parseRedirections,
        emitToast,
        writeStoryCardTarget,
        routeOutput,
        formatPrintf,
        beginModuleInput,
        commitModuleCommand,
        flushModuleContext,
        flushModuleOutput,
        wrapContextLore,
        alias
    };
});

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
/**
 * ============================================================================
 * AID-CSCP Client: Cross-Slot Coordination Protocol for AI Dungeon
 * ============================================================================
 *
 * Lightweight, zero-dependency client and codec for cross-VM slot discovery,
 * waterfall order tracking, capability collision resolution, Variation-Selector
 * DLL export/import, and zero-width storyCard steganography in AI Dungeon's
 * isolated QuickJS multi-script environment.
 *
 * @version 1.2.0
 * @author Randy Viosca (@Random_Variable on AI Dungeon)
 * @license MIT
 */
(function(root, factory) {
    if (typeof module === "object" && module.exports) {
        module.exports = factory();
    } else {
        root.AID_CSCP = factory();
    }
})(typeof globalThis !== "undefined" ? globalThis : this, function cscpFactory() {
    "use strict";

    const CSCP_VERSION = 1;
    const CSCP_PROTOCOL_VERSION = "1.2.0";
    const GIT_HASH = "aac6373";
    const BUILD_TIME = "2027-01-02 07:09:02 UTC";

    const STAMP_START = "\u200D\u200C\u200D";
    const STAMP_END = "\u200D\u200B\u200D";
    const DLL_START = "\u200D\uFE00\u200D";
    const DLL_END = "\u200D\uFE0F\u200D";
    const HANDSHAKE_TOKEN = "\u200D\u200B\u200C\u200B\u200D";
    const DEDICATED_BASE_TITLE = "System Modules";
    const DEDICATED_CARD_TITLE = "System Modules [ON]";
    const SYS_CONFIG_TYPE = "SysConfig";
    const DEFAULT_CARD_KEYS = "github.com/viosca/aid-modules";

    function stripStatusBadge(t) {
        return String(t || "")
            .replace(/\s*\[(?:ON|OFF|Disabled|Slot Off|Active|Inactive)\]\s*$/i, "")
            .replace(/\s+/g, " ")
            .trim();
    }

    function isDedicatedSysCard(c) {
        if (!c || typeof c !== "object") return false;
        const base = stripStatusBadge(c.title);
        if (c.type === SYS_CONFIG_TYPE && base.toLowerCase() === "system modules") return true;
        if (/^Configure\s+System\s+Modules$/i.test(base)) return true;
        if (typeof c.keys === "string" && strip(c.keys).trim() === DEFAULT_CARD_KEYS) return true;
        return false;
    }

    function removeCardAt(cards, idx) {
        const removeCardFn = (typeof removeStoryCard === "function")
            ? removeStoryCard
            : (typeof globalThis !== "undefined" && typeof globalThis.removeStoryCard === "function" ? globalThis.removeStoryCard : null);
        if (removeCardFn) {
            removeCardFn(idx);
        } else {
            cards.splice(idx, 1);
        }
    }

    function reconcileConfigCards(packet, cards) {
        if (!packet || !packet.cardRegistry || !Array.isArray(cards)) return;
        for (const [rawBase, ownerMod] of Object.entries(packet.cardRegistry)) {
            const base = stripStatusBadge(rawBase);
            const ownerLower = String(ownerMod || "").toLowerCase().trim();
            if (!base || !ownerLower) continue;
            const isAlive = Boolean(
                (packet.modules && packet.modules[ownerLower]) ||
                (packet.slots && Object.values(packet.slots).some(s => s && Array.isArray(s.modules) && s.modules.includes(ownerLower)))
            );
            if (!isAlive) {
                const targetLower = base.toLowerCase();
                for (const c of cards) {
                    if (!c || typeof c !== "object" || typeof c.title !== "string") continue;
                    const isSys = c.type === SYS_CONFIG_TYPE || /^Configure\s+/i.test(c.title);
                    if (!isSys) continue;
                    const cardBase = stripStatusBadge(c.title).replace(/^Configure\s+/i, "").trim().toLowerCase();
                    if (cardBase === targetLower) {
                        const disabledTitle = `${base} [Disabled]`;
                        if (c.title !== disabledTitle) c.title = disabledTitle;
                        if (c.type !== SYS_CONFIG_TYPE) c.type = SYS_CONFIG_TYPE;
                    }
                }
            }
        }
    }

    const DEDICATED_ALIASES = ["dedicated", "dashboard", "visible", "true", "t", "yes", "y", "1", "on", "d"];
    const SHARED_ALIASES = ["shared", "piggyback", "stealth", "headless", "false", "f", "no", "n", "0", "off", "s"];

    function normalizeCardMode(val) {
        if (typeof val === "boolean") return val ? "dedicated" : "shared";
        if (val === null || val === undefined) return null;
        const clean = String(val).toLowerCase().replace(/[^a-z0-9]/g, "");
        if (SHARED_ALIASES.includes(clean)) return "shared";
        if (DEDICATED_ALIASES.includes(clean)) return "dedicated";
        return null;
    }

    function minifyClientSource(src) {
        return src
            .replace(/\/\*[\s\S]*?\*\//g, "")
            .split(/\r?\n/)
            .map(l => l.trim())
            .filter(l => l.length > 0 && !l.startsWith("//"))
            .join("\n");
    }

    /**
     * Encodes a JavaScript source string into a 16-Variation-Selector (\uFE00..\uFE0F)
     * invisible DLL frame (2 chars per byte, 4 bits per nibble).
     */
    function encodeDLL(jsCode) {
        if (typeof jsCode !== "string" || !jsCode) return "";
        const ascii = jsCode.replace(/[\u0080-\uFFFF]/g, (ch) => {
            return "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0");
        });
        let out = "";
        for (let i = 0; i < ascii.length; i++) {
            const b = ascii.charCodeAt(i) & 0xFF;
            out += String.fromCharCode(0xFE00 + ((b >> 4) & 0x0F))
                 + String.fromCharCode(0xFE00 + (b & 0x0F));
        }
        return DLL_START + out + DLL_END;
    }

    /**
     * Decodes a 16-Variation-Selector (\uFE00..\uFE0F) invisible DLL frame back into JS source code.
     */
    function decodeDLL(str) {
        if (typeof str !== "string") return null;
        const s = str.indexOf(DLL_START);
        if (s === -1) return null;
        const e = str.indexOf(DLL_END, s + DLL_START.length);
        if (e === -1) return null;
        const start = s + DLL_START.length;
        if (((e - start) % 2) !== 0) return null;
        let js = "";
        for (let i = start; i < e; i += 2) {
            js += String.fromCharCode(((str.charCodeAt(i) & 15) << 4) | (str.charCodeAt(i + 1) & 15));
        }
        return js;
    }

    function extractDLLFrame(str) {
        if (typeof str !== "string") return "";
        const s = str.indexOf(DLL_START);
        if (s === -1) return "";
        const e = str.indexOf(DLL_END, s + DLL_START.length);
        if (e === -1) return "";
        return str.slice(s, e + DLL_END.length);
    }

    function stripDLL(str) {
        if (typeof str !== "string") return "";
        const s = str.indexOf(DLL_START);
        if (s === -1) return str;
        const e = str.indexOf(DLL_END, s + DLL_START.length);
        if (e === -1) return str.slice(0, s);
        return str.slice(0, s) + str.slice(e + DLL_END.length);
    }

    function serialize(obj) {
        try {
            if (!obj || typeof obj !== "object") return "";
            const json = JSON.stringify(obj).replace(/[\u0080-\uFFFF]/g, (ch) => {
                return "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0");
            });
            let bits = "";
            for (let i = 0; i < json.length; i++) {
                const code = json.charCodeAt(i) & 0xFF;
                for (let b = 7; b >= 0; b--) {
                    bits += ((code >> b) & 1) ? "\u200C" : "\u200B";
                }
            }
            return STAMP_START + bits + STAMP_END;
        } catch (_) {
            return "";
        }
    }

    function deserialize(str) {
        try {
            if (typeof str !== "string") return null;
            const sIdx = str.indexOf(STAMP_START);
            if (sIdx === -1) return null;
            const eIdx = str.indexOf(STAMP_END, sIdx + STAMP_START.length);
            if (eIdx === -1) return null;
            const bits = str.slice(sIdx + STAMP_START.length, eIdx);
            if (bits.length === 0 || (bits.length % 8) !== 0) return null;
            let json = "";
            for (let i = 0; i < bits.length; i += 8) {
                let byte = 0;
                for (let b = 0; b < 8; b++) {
                    byte = (byte << 1) | (bits[i + b] === "\u200C" ? 1 : 0);
                }
                json += String.fromCharCode(byte);
            }
            const parsed = JSON.parse(json);
            return (parsed && typeof parsed === "object") ? parsed : null;
        } catch (_) {
            return null;
        }
    }

    function stripStamp(str) {
        if (typeof str !== "string") return "";
        const sIdx = str.indexOf(STAMP_START);
        if (sIdx === -1) return str;
        const eIdx = str.indexOf(STAMP_END, sIdx + STAMP_START.length);
        if (eIdx === -1) return str.slice(0, sIdx);
        return str.slice(0, sIdx) + str.slice(eIdx + STAMP_END.length);
    }

    /**
     * Strips all invisible CSCP frames (both DLL and Data Stamp), returning pure visible keys.
     */
    function strip(str) {
        return stripDLL(stripStamp(str));
    }

    function hasStamp(str) {
        if (typeof str !== "string") return false;
        const sIdx = str.indexOf(STAMP_START);
        if (sIdx === -1) return false;
        return str.indexOf(STAMP_END, sIdx + STAMP_START.length) !== -1;
    }

    function hasDLL(str) {
        if (typeof str !== "string") return false;
        const sIdx = str.indexOf(DLL_START);
        if (sIdx === -1) return false;
        return str.indexOf(DLL_END, sIdx + DLL_START.length) !== -1;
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

    function getTurnParts() {
        const inf = (typeof info !== "undefined" && info && typeof info === "object")
            ? info
            : (typeof globalThis !== "undefined" && globalThis.info && typeof globalThis.info === "object" ? globalThis.info : null);
        const hist = (typeof history !== "undefined" && Array.isArray(history))
            ? history
            : (typeof globalThis !== "undefined" && Array.isArray(globalThis.history) ? globalThis.history : null);
        const act = inf && typeof inf.actionCount === "number" ? inf.actionCount : 0;
        const hLen = hist ? hist.length : 0;
        return [act, hLen];
    }

    function getTurnKey() {
        const [act, hLen] = getTurnParts();
        return `${act}:${hLen}`;
    }

    function isLockFresh(lock) {
        if (!lock || typeof lock !== "object") return false;
        const [act, hLen] = getTurnParts();
        if (lock.t === `${act}:${hLen}`) return true;
        if (typeof lock.act === "number" && typeof lock.h === "number") {
            return lock.act === act && (hLen === lock.h || hLen === lock.h + 1);
        }
        return false;
    }

    function isSameOwner(lock, slotUid, moduleName, packet) {
        if (!lock || typeof lock !== "object") return false;
        if (slotUid && lock.slotUid === slotUid) return true;
        if (moduleName && lock.moduleName) {
            const m = String(moduleName).toLowerCase().trim();
            if (String(lock.moduleName).toLowerCase().trim() === m) {
                const cols = packet && Array.isArray(packet.collisions) ? packet.collisions : [];
                const colliding = cols.some(c => c && (c.primaryModule === m || c.yieldedModule === m));
                if (!colliding) return true;
            }
        }
        return false;
    }

    class CSCPBus {
        constructor() {
            this.version = CSCP_VERSION;
            this.protocolVersion = CSCP_PROTOCOL_VERSION;
            this.gitHash = GIT_HASH;
            this.buildTime = BUILD_TIME;
            this.STAMP_START = STAMP_START;
            this.STAMP_END = STAMP_END;
            this.DLL_START = DLL_START;
            this.DLL_END = DLL_END;
            this.HANDSHAKE_TOKEN = HANDSHAKE_TOKEN;
            this.DEDICATED_CARD_TITLE = DEDICATED_CARD_TITLE;
            this._vmSlotUid = "slot-" + Math.random().toString(36).slice(2, 8);
            this._activeSlotUid = null;
            this._dllFrame = "";
            this._config = {
                cardMode: null,
                pinCard: false,
                autoCreateCard: true
            };
        }

        /**
         * Builds (or caches) the compact Variation-Selector (\uFE00..\uFE0F) DLL frame
         * (well within AI Dungeon's storyCard keys length limit) with stamped gitHash and buildTime.
         */
        buildSelfDLLFrame() {
            if (!this._dllFrame) {
                const compactClientJs = `globalThis.AID_CSCP=(function(){const V=${CSCP_VERSION},PV=${JSON.stringify(CSCP_PROTOCOL_VERSION)},GH=${JSON.stringify(GIT_HASH)},BT=${JSON.stringify(BUILD_TIME)},S="\\u200D\\u200C\\u200D",E="\\u200D\\u200B\\u200D",DK="github.com/viosca/aid-modules";function sb(t){return String(t||"").replace(/\\s*\\[(?:ON|OFF|Disabled|Slot Off|Active|Inactive)\\]\\s*$/i,"").replace(/\\s+/g," ").trim();}function ser(o){const j=JSON.stringify(o).replace(/[\\u0080-\\uFFFF]/g,c=>"\\\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));let b="";for(let i=0;i<j.length;i++){const c=j.charCodeAt(i)&255;for(let k=7;k>=0;k--)b+=((c>>k)&1)?"\\u200C":"\\u200B";}return S+b+E;}function des(s){if(typeof s!=="string")return null;const i=s.indexOf(S);if(i===-1)return null;const e=s.indexOf(E,i+3);if(e===-1)return null;const b=s.slice(i+3,e);if(!b.length||b.length%8)return null;let j="";for(let k=0;k<b.length;k+=8){let v=0;for(let m=0;m<8;m++)v=(v<<1)|(b[k+m]==="\\u200C"?1:0);j+=String.fromCharCode(v);}return JSON.parse(j);}function stripStamp(s){if(typeof s!=="string")return"";const i=s.indexOf(S);if(i===-1)return s;const e=s.indexOf(E,i+3);return e===-1?s.slice(0,i):s.slice(0,i)+s.slice(e+3);}function isDed(c){if(!c||typeof c!=="object")return false;const b=sb(c.title);return(c.type==="SysConfig"&&b.toLowerCase()==="system modules")||/^Configure\\s+System\\s+Modules$/i.test(b)||(typeof c.keys==="string"&&stripStamp(c.keys).includes(DK));}function isDict(c){return Boolean(c&&typeof c.type==="string"&&c.type.trim().toLowerCase()==="sysdict");}function recCfg(p,sc){if(!p||!p.cardRegistry||!Array.isArray(sc))return;for(const[rb,om]of Object.entries(p.cardRegistry)){const b=sb(rb),ol=String(om||"").toLowerCase().trim();if(!b||!ol)continue;const ok=Boolean((p.modules&&p.modules[ol])||(p.slots&&Object.values(p.slots).some(s=>s&&Array.isArray(s.modules)&&s.modules.includes(ol))));if(!ok){const tl=b.toLowerCase();for(const c of sc){if(!c||typeof c.title!=="string"||(c.type!=="SysConfig"&&!/^Configure\\s+/i.test(c.title)))continue;if(sb(c.title).replace(/^Configure\\s+/i,"").trim().toLowerCase()===tl){c.title=b+" [Disabled]";c.type="SysConfig";}}}}}function getSC(){return typeof storyCards!=="undefined"&&Array.isArray(storyCards)?storyCards:(Array.isArray(globalThis.storyCards)?globalThis.storyCards:null);}function getSt(){return typeof state!=="undefined"&&state&&typeof state==="object"?state:(globalThis.state&&typeof globalThis.state==="object"?globalThis.state:null);}function getTP(){const inf=typeof info!=="undefined"&&info?info:globalThis.info;const h=typeof history!=="undefined"&&Array.isArray(history)?history:globalThis.history;return[(inf&&typeof inf.actionCount==="number")?inf.actionCount:0,h?h.length:0];}function getTK(){const p=getTP();return p[0]+":"+p[1];}function isFresh(lk){if(!lk||typeof lk!=="object")return false;const[act,h]=getTP();if(lk.t===act+":"+h)return true;if(typeof lk.act==="number"&&typeof lk.h==="number")return lk.act===act&&(h===lk.h||h===lk.h+1);return false;}function sameOwn(lk,u,m,p){if(!lk||typeof lk!=="object")return false;if(u&&lk.slotUid===u)return true;if(m&&lk.moduleName){const mn=String(m).toLowerCase().trim();if(String(lk.moduleName).toLowerCase().trim()===mn){const cols=p&&Array.isArray(p.collisions)?p.collisions:[];if(!cols.some(c=>c&&(c.primaryModule===mn||c.yieldedModule===mn)))return true;}}return false;}const vmUid="slot-"+Math.random().toString(36).slice(2,8);let actUid=null;return{version:V,protocolVersion:PV,gitHash:GH,buildTime:BT,fromDLL:true,serialize:ser,deserialize:des,stripStamp,getTurnKey:getTK,getSlotUid(m){if(actUid)return actUid;if(typeof globalThis!=="undefined"&&globalThis._aid_vm_slot_uid)return globalThis._aid_vm_slot_uid;if(m){const k=String(m).toLowerCase().trim()+"#0",st=getSt();if(st&&st._aid_slot_uids&&typeof st._aid_slot_uids[k]==="string")return st._aid_slot_uids[k];}return vmUid;},read(){const sc=getSC();if(sc){for(const c of sc){if(isDed(c)&&typeof c.keys==="string"&&c.keys.includes(S)){const d=des(c.keys);if(d&&d.v===V)return d;}}for(const c of sc){if(c&&typeof c.keys==="string"&&c.keys.includes(S)){const d=des(c.keys);if(d&&d.v===V)return d;}}}return globalThis._AID_CSCP_PACKET||null;},write(p){globalThis._AID_CSCP_PACKET=p;const sc=getSC();if(!sc)return p;const enc=ser(p);let tc=sc.find(c=>isDed(c))||sc.find(c=>c&&!isDict(c)&&typeof c.keys==="string"&&c.keys.includes(S))||sc.find(c=>c&&c.type==="SysConfig")||sc.find(c=>c&&!isDict(c)&&typeof c.title==="string"&&c.title.includes("Configure"));if(tc){tc.keys=stripStamp(tc.keys)+enc;return p;}return p;},claimCommand(cName,opts={}){const u=opts.slotUid||this.getSlotUid(),[act,h]=getTP(),tk=act+":"+h,p=this.read()||{v:V,t:tk,p:"init",mode:"dedicated",order:[],lastOrder:[],owners:{},collisions:[],slots:{},modules:{},cardRegistry:{}};p.cmd={t:tk,act,h,slotUid:u,moduleName:opts.moduleName?String(opts.moduleName):null,cmd:String(cName||"")};this.write(p);return p.cmd;},getCommand(){const p=this.read();return(p&&p.cmd&&isFresh(p.cmd))?p.cmd:null;},isForeignCommand(u,m){const p=this.read(),c=(p&&p.cmd&&isFresh(p.cmd))?p.cmd:null,me=u||this.getSlotUid();return Boolean(c&&!sameOwn(c,me,m,p));},claimTask(tName,opts={}){const u=opts.slotUid||this.getSlotUid(),[act,h]=getTP(),tk=act+":"+h,pr=typeof opts.priority==="number"?opts.priority:10,p=this.read()||{v:V,t:tk,p:"init",mode:"dedicated",order:[],lastOrder:[],owners:{},collisions:[],slots:{},modules:{},cardRegistry:{}},ex=(p.task&&isFresh(p.task))?p.task:null;if(ex&&!sameOwn(ex,u,opts.moduleName,p)&&(typeof ex.priority==="number"?ex.priority:10)>=pr)return{granted:false,holder:ex};p.task={t:tk,act,h,slotUid:u,moduleName:opts.moduleName?String(opts.moduleName):null,task:String(tName||""),priority:pr};this.write(p);return{granted:true,holder:p.task};},getTask(){const p=this.read();return(p&&p.task&&isFresh(p.task))?p.task:null;},isForeignTask(u,m){const p=this.read(),t=(p&&p.task&&isFresh(p.task))?p.task:null,me=u||this.getSlotUid();return Boolean(t&&!sameOwn(t,me,m,p));},clearTask(u,m){const p=this.read(),me=u||this.getSlotUid();if(p&&p.task&&sameOwn(p.task,me,m,p)){delete p.task;this.write(p);return true;}return false;},setShellTurn(env,o={}){const tk=getTK(),p=this.read()||{v:V,t:tk,p:"init",mode:"dedicated",order:[],lastOrder:[],owners:{},collisions:[],slots:{},modules:{},cardRegistry:{}};p.shell={t:tk,a:env&&env.a?String(env.a).slice(0,40):null,r:env&&env.r?env.r:{0:"default",1:"default",2:"default",3:"llm"},m:env&&env.m?env.m:{},...(env&&Array.isArray(env.e)&&env.e.length?{e:env.e.slice(0,6)}:{}),c:env&&env.c?String(env.c):null};this.write(p,{createCard:o.createCard!==undefined?o.createCard:false});return p.shell;},getShellTurn(){const p=this.read(),tk=getTK();return(p&&p.shell&&p.shell.t===tk)?p.shell:null;},announce(spec,opts={}){if(!spec||!spec.name)throw new Error("name required");const[act,hLen]=getTP(),tk=act+":"+hLen,ph=opts.phase||"init",nm=String(spec.name).toLowerCase().trim(),ver=String(spec.version||"1.0.0").trim(),bt=String(spec.buildType||"modular").toLowerCase().trim(),prov=Array.isArray(spec.provides)&&spec.provides.length?spec.provides.map(x=>String(x).toLowerCase().trim()):[nm],cmds=[];if(spec.prefix)cmds.push(spec.prefix);if(Array.isArray(spec.aliases))for(const al of spec.aliases)if(al&&!cmds.includes(al))cmds.push(al);if(Array.isArray(spec.commands))for(const c of spec.commands)if(c&&!cmds.includes(c))cmds.push(c);let p=this.read()||{v:V,t:tk,p:ph,mode:"dedicated",order:[],lastOrder:[],owners:{},collisions:[],slots:{},modules:{},cardRegistry:{}};p.slots??={};p.modules??={};p.order??=[];p.lastOrder??=[];p.owners??={};p.collisions??=[];p.cardRegistry??={};const isRH=(ph==="input"||ph==="context"||ph==="output");if(isRH&&(p.t!==tk||p.p!==ph)){const[pAct,pH]=String(p.t||"0:0").split(":").map(Number);const sameT=pAct===act&&(hLen===pH||hLen===pH+1);const fwd=(p.p==="init")||(p.p==="input"&&(ph==="context"||ph==="output"))||(p.p==="context"&&ph==="output");if(!sameT||!fwd){delete p.cmd;delete p.task;}if(!sameT||!fwd||ph!=="input"){delete p.shell;}if((p.p==="input"||p.p==="context"||p.p==="output")&&p.order.length){p.lastOrder=[...p.order];if(p.t!==tk||(p.p==="context"&&ph==="output")){const surv=new Set(p.lastOrder);for(const ou of Object.keys(p.slots))if(!surv.has(ou)&&(p.slots[ou].lastSeenTurn!==tk||(p.p==="context"&&ph==="output")))delete p.slots[ou];for(const[mk,mv]of Object.entries(p.modules))if(mv&&mv.slotUid&&!p.slots[mv.slotUid])delete p.modules[mk];recCfg(p,getSC());}}p.t=tk;p.p=ph;p.order=[];p.owners={};p.collisions=[];for(const s of Object.values(p.slots)){s.active=[];s.yielded=[];}}let u=opts.slotUid||actUid||(typeof globalThis!=="undefined"?globalThis._aid_vm_slot_uid:null)||null,rKey=null;if(!u){let occ=0;for(const ou of p.order){const os=p.slots[ou];if(os&&os.lastSeenTurn===tk&&(!isRH||os.lastSeenPhase===ph)&&Array.isArray(os.modules)&&os.modules.includes(nm))occ++;}rKey=nm+"#"+occ;const st=getSt();if(st&&st._aid_slot_uids&&typeof st._aid_slot_uids[rKey]==="string")u=st._aid_slot_uids[rKey];else{for(const os of Object.values(p.slots)){if(os&&os.slotKey===rKey&&typeof os.uid==="string"){u=os.uid;break;}}}if(!u){let cand=vmUid;if(p.slots[cand]||p.order.includes(cand)){const sl=nm.replace(/[^a-z0-9]/g,"").slice(0,8)||"mod";let sq=occ+1;cand="slot-"+sl+"-"+sq;while(p.slots[cand]||p.order.includes(cand)){sq++;cand="slot-"+sl+"-"+sq;}}u=cand;}if(st){st._aid_slot_uids??={};st._aid_slot_uids[rKey]=u;}}actUid=u;if(typeof globalThis!=="undefined")globalThis._aid_vm_slot_uid=u;const inst=spec.instanceId||u;if(!p.order.includes(u))p.order.push(u);const sr=p.slots[u]??={uid:u,name:nm,buildType:bt,modules:[],provides:[],active:[],yielded:[],cmds:[],lastSeenTurn:tk};sr.lastSeenTurn=tk;sr.lastSeenPhase=ph;if(rKey)sr.slotKey=rKey;if(!sr.modules.includes(nm))sr.modules.push(nm);for(const c of cmds)if(!sr.cmds.includes(c))sr.cmds.push(c);const actCap=[],yld=[];for(const cap of prov){const own=p.owners[cap];if(own&&(own.slotUid!==u||(spec.instanceId&&own.instanceId!==inst))){yld.push(cap);if(!sr.yielded.includes(cap))sr.yielded.push(cap);p.collisions.push({capability:cap,primarySlot:own.slotUid,primaryModule:own.moduleName,yieldedSlot:u,yieldedModule:nm});}else{p.owners[cap]={slotUid:u,moduleName:nm,instanceId:inst};actCap.push(cap);if(!sr.active.includes(cap))sr.active.push(cap);}}p.modules[nm]={name:nm,version:ver,buildType:bt,slotUid:u,prefix:spec.prefix||null,aliases:spec.aliases||[],description:spec.description||null,provides:prov,diagText:spec.diagText||(nm+" v"+ver+" ["+bt+"]")};if(spec.scrubInContext===false)p.modules[nm].scrubInContext=false;if(typeof spec.lang==="string"&&spec.lang.trim())p.modules[nm].lang=spec.lang.trim().toLowerCase().slice(0,16);if(Array.isArray(spec.scrubPatterns)){const sp=spec.scrubPatterns.filter(x=>typeof x==="string"&&x&&x.length<=160).slice(0,8);if(sp.length)p.modules[nm].scrubPatterns=sp;}if(spec.interop&&typeof spec.interop==="object"){const io={};if(Number.isInteger(spec.interop.turnHold))io.turnHold=spec.interop.turnHold;if(Array.isArray(spec.interop.foreignPatterns)){const fp=spec.interop.foreignPatterns.filter(x=>typeof x==="string"&&x&&x.length<=160).slice(0,16);if(fp.length)io.foreignPatterns=fp;}if(Object.keys(io).length)p.modules[nm].interop=io;}if(Array.isArray(spec.configCards))for(const rb of spec.configCards){const b=sb(rb);if(b)p.cardRegistry[b]=nm;}this.write(p);return{slotUid:u,slotOrder:p.order.indexOf(u)+1,active:actCap,yielded:yld,isColliding:yld.length>0,collisions:p.collisions,packet:p};}};})();`;
                this._dllFrame = encodeDLL(compactClientJs);
            }
            return this._dllFrame;
        }

        setDLLFrame(dllFrame) {
            if (typeof dllFrame === "string" && dllFrame.startsWith(DLL_START)) {
                this._dllFrame = dllFrame;
            }
            return this;
        }

        findActiveDLLFrame(cards) {
            if (this._dllFrame) return this._dllFrame;
            if (Array.isArray(cards)) {
                for (const c of cards) {
                    if (c && typeof c.keys === "string" && c.keys.includes(DLL_START)) {
                        const extracted = extractDLLFrame(c.keys);
                        if (extracted) {
                            this._dllFrame = extracted;
                            return extracted;
                        }
                    }
                }
            }
            return this.buildSelfDLLFrame();
        }

        configure(opts = {}) {
            if (!opts || typeof opts !== "object") return this;
            if (opts.cardMode !== undefined) {
                const norm = normalizeCardMode(opts.cardMode);
                if (norm) this._config.cardMode = norm;
            }
            if (typeof opts.pinCard === "boolean") {
                this._config.pinCard = opts.pinCard;
            }
            if (typeof opts.autoCreateCard === "boolean") {
                this._config.autoCreateCard = opts.autoCreateCard;
            }
            return this;
        }

        getSlotUid(moduleName) {
            if (this._activeSlotUid) return this._activeSlotUid;
            if (typeof globalThis !== "undefined" && globalThis._aid_vm_slot_uid) {
                return globalThis._aid_vm_slot_uid;
            }
            if (moduleName) {
                const key = `${String(moduleName).toLowerCase().trim()}#0`;
                const st = getState();
                if (st && st._aid_slot_uids && typeof st._aid_slot_uids[key] === "string") {
                    return st._aid_slot_uids[key];
                }
            }
            return this._vmSlotUid;
        }

        createEmptyPacket(mode = "dedicated") {
            return {
                v: CSCP_VERSION,
                t: getTurnKey(),
                p: "init",
                mode: normalizeCardMode(mode) || "dedicated",
                order: [],
                lastOrder: [],
                owners: {},
                collisions: [],
                slots: {},
                modules: {},
                cardRegistry: {}
            };
        }

        parseDedicatedCardEntry(card) {
            const result = { mode: "dedicated", pin: this._config.pinCard };
            if (!card || typeof card.entry !== "string") return result;

            const modeMatch = card.entry.match(/(?:Carrier\s+card\s+mode|(?:Show|Dedicated)\s+System\s+Modules\s+card)\s*:\s*([^\n\r]+)/i);
            if (modeMatch) {
                const norm = normalizeCardMode(modeMatch[1]);
                if (norm) result.mode = norm;
            }

            const pinMatch = card.entry.match(/Pin\s+this\s+config\s+card\s*:\s*([^\n\r]+)/i);
            if (pinMatch) {
                const val = pinMatch[1].toLowerCase().replace(/[^a-z0-9]/g, "");
                if (["true", "t", "yes", "y", "1", "on"].includes(val)) {
                    result.pin = true;
                } else if (["false", "f", "no", "n", "0", "off"].includes(val)) {
                    result.pin = false;
                }
            }
            return result;
        }

        resolveCardMode(existingPacket = null) {
            const cards = getStoryCards();
            if (cards) {
                let dedCard = null;
                for (let i = cards.length - 1; i >= 0; i--) {
                    if (isDedicatedSysCard(cards[i])) {
                        dedCard = cards[i];
                        break;
                    }
                }
                if (dedCard) {
                    const parsed = this.parseDedicatedCardEntry(dedCard);
                    this._config.pinCard = parsed.pin;
                    if (parsed.mode === "shared") {
                        this._config.cardMode = "shared";
                        return "shared";
                    }
                    if (this._config.cardMode === "shared") {
                        return "shared";
                    }
                    return "dedicated";
                }
            }
            if (this._config.cardMode === "shared" || this._config.cardMode === "dedicated") {
                return this._config.cardMode;
            }
            if (typeof globalThis !== "undefined" && globalThis.MainSettings && globalThis.MainSettings.SystemModules) {
                const sm = globalThis.MainSettings.SystemModules;
                const norm = normalizeCardMode(sm.CARD_MODE ?? sm.DEDICATED_CARD);
                if (norm) return norm;
            }
            if (existingPacket && existingPacket.mode) {
                const norm = normalizeCardMode(existingPacket.mode);
                if (norm) return norm;
            }
            return "dedicated";
        }

        read() {
            const cards = getStoryCards();
            if (cards) {
                for (const c of cards) {
                    if (isDedicatedSysCard(c) && typeof c.keys === "string" && c.keys.includes(STAMP_START)) {
                        if (c.keys.includes(DLL_START) && !this._dllFrame) {
                            this._dllFrame = extractDLLFrame(c.keys);
                        }
                        const decoded = deserialize(c.keys);
                        if (decoded && typeof decoded === "object" && decoded.v === CSCP_VERSION) {
                            decoded.mode = normalizeCardMode(decoded.mode) || "dedicated";
                            if (typeof globalThis !== "undefined") {
                                globalThis._AID_CSCP_PACKET = decoded;
                            }
                            return decoded;
                        }
                    }
                }
                for (const c of cards) {
                    if (c && typeof c === "object" && typeof c.keys === "string" && c.keys.includes(STAMP_START)) {
                        if (c.keys.includes(DLL_START) && !this._dllFrame) {
                            this._dllFrame = extractDLLFrame(c.keys);
                        }
                        const decoded = deserialize(c.keys);
                        if (decoded && typeof decoded === "object" && decoded.v === CSCP_VERSION) {
                            decoded.mode = normalizeCardMode(decoded.mode) || "dedicated";
                            if (typeof globalThis !== "undefined") {
                                globalThis._AID_CSCP_PACKET = decoded;
                            }
                            return decoded;
                        }
                    }
                }
            }
            if (typeof globalThis !== "undefined" && globalThis._AID_CSCP_PACKET) {
                return globalThis._AID_CSCP_PACKET;
            }
            return null;
        }

        formatDashboardCard(packet) {
            const orderedUids = (Array.isArray(packet.lastOrder) && packet.lastOrder.length >= (packet.order || []).length)
                ? packet.lastOrder
                : (packet.order || []);
            const allSlotUids = [...new Set([...orderedUids, ...Object.keys(packet.slots || {})])];
            const dllLoaded = Boolean(this._dllFrame);
            const lines = [
                `=== AID-Modules System Bus (CSCP v${CSCP_PROTOCOL_VERSION}${GIT_HASH !== "dev" ? ` / ${GIT_HASH}` : ""}) ===`,
                `> Carrier card mode: ${packet.mode === "shared" ? "shared" : "dedicated"}`,
                `> Pin this config card: ${Boolean(this._config.pinCard)}`,
                `> Client DLL Exported: ${dllLoaded ? "Yes (Variation-Selector FE00..FE0F)" : "No"}`,
                `> Turn Key: ${packet.t || "0:0"} (Phase: ${packet.p || "init"})`,
                `> Active Script Slots (${allSlotUids.length} detected):`
            ];

            if (allSlotUids.length === 0) {
                lines.push("  (No active slots announced yet)");
            } else {
                allSlotUids.forEach((uid, idx) => {
                    const slot = packet.slots && packet.slots[uid];
                    if (!slot) return;
                    const modList = Array.isArray(slot.modules) && slot.modules.length > 0
                        ? slot.modules.map(mName => {
                            const m = packet.modules && packet.modules[mName];
                            return m ? `${m.name} v${m.version}` : mName;
                        }).join(", ")
                        : (slot.name || uid);
                    const buildTag = slot.buildType ? ` [${slot.buildType}]` : "";
                    const cmdTag = Array.isArray(slot.cmds) && slot.cmds.length > 0
                        ? ` -> ${slot.cmds.join(", ")}`
                        : "";
                    const yieldTag = Array.isArray(slot.yielded) && slot.yielded.length > 0
                        ? ` (YIELDED: ${slot.yielded.join(", ")})`
                        : "";
                    lines.push(`  Slot ${idx + 1} (${uid})${buildTag}: ${modList}${cmdTag}${yieldTag}`);
                });
            }

            const activeLocks = [];
            if (packet.cmd && isLockFresh(packet.cmd)) {
                activeLocks.push(`cmd=${packet.cmd.cmd || "?"} (${packet.cmd.moduleName || packet.cmd.slotUid})`);
            }
            if (packet.task && isLockFresh(packet.task)) {
                const prio = typeof packet.task.priority === "number" ? packet.task.priority : 10;
                activeLocks.push(`task=${packet.task.task || "?"} p${prio} (${packet.task.moduleName || packet.task.slotUid})`);
            }
            if (activeLocks.length > 0) {
                lines.push(`> Turn Arbitration: ${activeLocks.join(" | ")}`);
            }

            const collisions = Array.isArray(packet.collisions) ? packet.collisions : [];
            if (collisions.length > 0) {
                lines.push(`> ⚠️ Collisions Detected (${collisions.length}):`);
                for (const col of collisions) {
                    lines.push(`  - Capability "${col.capability}" active in ${col.primarySlot} (${col.primaryModule}); bypassed in ${col.yieldedSlot} (${col.yieldedModule})`);
                }
            } else {
                lines.push(`> Status: Healthy (0 collisions)`);
            }

            const description = [
                "Cross-Slot Coordination Protocol (CSCP) active.",
                "Scripts run in waterfall order from Slot 1 downward.",
                "To hide this card and share/piggyback the registry stamp on an existing configuration card, change 'Carrier card mode: dedicated' to 'shared' (or 'piggyback' / 'stealth') above."
            ].join("\n");

            return {
                entry: lines.join("\n"),
                description
            };
        }

        findSharedCarrier(cards) {
            if (!Array.isArray(cards) || cards.length === 0) return null;
            const isSysDict = (c) => Boolean(c && typeof c.type === "string" && c.type.trim().toLowerCase() === "sysdict");
            for (const c of cards) {
                if (c && !isDedicatedSysCard(c) && !isSysDict(c) && typeof c.keys === "string" && (c.keys.includes(STAMP_START) || c.keys.includes(DLL_START))) {
                    return c;
                }
            }
            for (const c of cards) {
                if (c && !isDedicatedSysCard(c) && !isSysDict(c) && c.type === SYS_CONFIG_TYPE) {
                    return c;
                }
            }
            for (const c of cards) {
                if (c && !isDedicatedSysCard(c) && !isSysDict(c) && typeof c.title === "string" && c.title.includes("Configure")) {
                    return c;
                }
            }
            for (const c of cards) {
                if (c && !isDedicatedSysCard(c) && !isSysDict(c)) {
                    return c;
                }
            }
            return null;
        }

        write(packet, options = {}) {
            if (!packet || typeof packet !== "object") return packet;
            const mode = this.resolveCardMode(packet);
            packet.mode = mode;

            if (typeof globalThis !== "undefined") {
                globalThis._AID_CSCP_PACKET = packet;
            }

            const cards = getStoryCards();
            if (!cards) return packet;

            const dllFrame = this.findActiveDLLFrame(cards);
            const encoded = serialize(packet);
            if (!encoded) return packet;

            const addCardFn = (typeof addStoryCard === "function")
                ? addStoryCard
                : (typeof globalThis !== "undefined" && typeof globalThis.addStoryCard === "function" ? globalThis.addStoryCard : null);

            if (mode === "dedicated") {
                let dedCard = null;
                for (let i = cards.length - 1; i >= 0; i--) {
                    if (isDedicatedSysCard(cards[i])) {
                        if (!dedCard) {
                            dedCard = cards[i];
                        } else {
                            removeCardAt(cards, i);
                        }
                    }
                }
                let dedIdx = dedCard ? cards.indexOf(dedCard) : -1;
                const allowCreate = options.createCard !== undefined ? options.createCard : this._config.autoCreateCard;

                if (!dedCard && allowCreate && addCardFn) {
                    const fmt = this.formatDashboardCard(packet);
                    const fullKeys = DEFAULT_CARD_KEYS + dllFrame + encoded;
                    addCardFn(fullKeys, fmt.entry, SYS_CONFIG_TYPE, DEDICATED_CARD_TITLE, fmt.description);
                    dedIdx = cards.findIndex(c => isDedicatedSysCard(c));
                    dedCard = dedIdx !== -1 ? cards[dedIdx] : cards[cards.length - 1];
                    if (dedCard) {
                        dedCard.title = DEDICATED_CARD_TITLE;
                        dedCard.type = SYS_CONFIG_TYPE;
                        dedCard.keys = fullKeys;
                        dedCard.entry = fmt.entry;
                        dedCard.description = fmt.description;
                        dedIdx = cards.indexOf(dedCard);
                    }
                } else if (dedCard) {
                    const fmt = this.formatDashboardCard(packet);
                    const rawBaseKeys = strip(dedCard.keys || "").trim();
                    const baseKeys = (!rawBaseKeys || rawBaseKeys === DEFAULT_CARD_KEYS) ? DEFAULT_CARD_KEYS : rawBaseKeys;
                    dedCard.title = DEDICATED_CARD_TITLE;
                    dedCard.type = SYS_CONFIG_TYPE;
                    dedCard.keys = baseKeys + dllFrame + encoded;
                    dedCard.entry = fmt.entry;
                    dedCard.description = fmt.description;
                }

                if (dedCard && this._config.pinCard && dedIdx > 0) {
                    cards.splice(dedIdx, 1);
                    cards.unshift(dedCard);
                }

                if (dedCard) {
                    for (const c of cards) {
                        if (c && c !== dedCard && typeof c.keys === "string" && (c.keys.includes(STAMP_START) || c.keys.includes(DLL_START))) {
                            c.keys = strip(c.keys);
                        }
                    }
                } else {
                    const carrier = this.findSharedCarrier(cards);
                    if (carrier) {
                        carrier.keys = strip(carrier.keys || "") + dllFrame + encoded;
                    }
                }
            } else {
                for (let i = cards.length - 1; i >= 0; i--) {
                    if (isDedicatedSysCard(cards[i])) {
                        removeCardAt(cards, i);
                    }
                }
                const carrier = this.findSharedCarrier(cards);
                if (carrier) {
                    for (const c of cards) {
                        if (c && c !== carrier && typeof c.keys === "string" && (c.keys.includes(STAMP_START) || c.keys.includes(DLL_START))) {
                            c.keys = strip(c.keys);
                        }
                    }
                    carrier.keys = strip(carrier.keys || "") + dllFrame + encoded;
                }
            }

            return packet;
        }

        claimCommand(cmdName, options = {}) {
            const slotUid = options.slotUid || this.getSlotUid();
            const [act, h] = getTurnParts();
            const tk = `${act}:${h}`;
            const packet = this.read() || this.createEmptyPacket();
            packet.cmd = {
                t: tk,
                act,
                h,
                slotUid,
                moduleName: options.moduleName ? String(options.moduleName) : null,
                cmd: String(cmdName || "")
            };
            this.write(packet, { createCard: options.createCard !== undefined ? options.createCard : false });
            return packet.cmd;
        }

        getCommand() {
            const packet = this.read();
            return (packet && packet.cmd && isLockFresh(packet.cmd)) ? packet.cmd : null;
        }

        isForeignCommand(slotUid, moduleName) {
            const packet = this.read();
            const cmd = (packet && packet.cmd && isLockFresh(packet.cmd)) ? packet.cmd : null;
            const u = slotUid || this.getSlotUid();
            return Boolean(cmd && !isSameOwner(cmd, u, moduleName, packet));
        }

        claimTask(taskName, options = {}) {
            const slotUid = options.slotUid || this.getSlotUid();
            const [act, h] = getTurnParts();
            const tk = `${act}:${h}`;
            const prio = typeof options.priority === "number" ? options.priority : 10;
            const packet = this.read() || this.createEmptyPacket();
            const existing = (packet.task && isLockFresh(packet.task)) ? packet.task : null;
            if (existing && !isSameOwner(existing, slotUid, options.moduleName, packet) && (typeof existing.priority === "number" ? existing.priority : 10) >= prio) {
                return { granted: false, holder: existing };
            }
            packet.task = {
                t: tk,
                act,
                h,
                slotUid,
                moduleName: options.moduleName ? String(options.moduleName) : null,
                task: String(taskName || ""),
                priority: prio
            };
            this.write(packet, { createCard: options.createCard !== undefined ? options.createCard : false });
            return { granted: true, holder: packet.task };
        }

        getTask() {
            const packet = this.read();
            return (packet && packet.task && isLockFresh(packet.task)) ? packet.task : null;
        }

        isForeignTask(slotUid, moduleName) {
            const packet = this.read();
            const task = (packet && packet.task && isLockFresh(packet.task)) ? packet.task : null;
            const u = slotUid || this.getSlotUid();
            return Boolean(task && !isSameOwner(task, u, moduleName, packet));
        }

        clearTask(slotUid, moduleName) {
            const packet = this.read();
            const u = slotUid || this.getSlotUid();
            if (packet && packet.task && isSameOwner(packet.task, u, moduleName, packet)) {
                delete packet.task;
                this.write(packet, { createCard: false });
                return true;
            }
            return false;
        }

        setShellTurn(env, options = {}) {
            const tk = getTurnKey();
            const packet = this.read() || this.createEmptyPacket();
            packet.shell = {
                t: tk,
                a: env && env.a ? String(env.a).slice(0, 40) : null,
                r: env && env.r ? env.r : { 0: "default", 1: "default", 2: "default", 3: "llm" },
                m: env && env.m ? env.m : {},
                ...(env && Array.isArray(env.e) && env.e.length > 0 ? { e: env.e.slice(0, 6) } : {}),
                c: env && env.c ? String(env.c) : null
            };
            this.write(packet, { createCard: options.createCard !== undefined ? options.createCard : false });
            return packet.shell;
        }

        getShellTurn() {
            const packet = this.read();
            const tk = getTurnKey();
            return (packet && packet.shell && packet.shell.t === tk) ? packet.shell : null;
        }

        announce(spec, options = {}) {
            if (!spec || typeof spec !== "object" || !spec.name) {
                throw new Error("[AID-CSCP] announce() requires a spec object with a 'name' property");
            }

            const turnKey = getTurnKey();
            const phase = options.phase || "init";
            const name = String(spec.name).toLowerCase().trim();
            const version = spec.version ? String(spec.version).trim() : "1.0.0";
            const buildType = spec.buildType ? String(spec.buildType).toLowerCase().trim() : "modular";
            const provides = Array.isArray(spec.provides) && spec.provides.length > 0
                ? spec.provides.map(p => String(p).toLowerCase().trim())
                : [name];

            const cmds = [];
            if (spec.prefix) cmds.push(String(spec.prefix).trim());
            if (Array.isArray(spec.aliases)) {
                for (const al of spec.aliases) {
                    const cleanAl = String(al).trim();
                    if (cleanAl && !cmds.includes(cleanAl)) cmds.push(cleanAl);
                }
            }
            if (Array.isArray(spec.commands)) {
                for (const c of spec.commands) {
                    const cleanC = String(c).trim();
                    if (cleanC && !cmds.includes(cleanC)) cmds.push(cleanC);
                }
            }

            let packet = this.read() || this.createEmptyPacket();
            packet.slots ??= {};
            packet.modules ??= {};
            packet.order ??= [];
            packet.lastOrder ??= [];
            packet.owners ??= {};
            packet.collisions ??= [];
            packet.cardRegistry ??= {};

            const isRealHookPhase = (phase === "input" || phase === "context" || phase === "output");

            if (isRealHookPhase && (packet.t !== turnKey || packet.p !== phase)) {
                const [act, hLen] = getTurnParts();
                const [prevAct, prevH] = String(packet.t || "0:0").split(":").map(Number);
                const sameTurn = prevAct === act && (hLen === prevH || hLen === prevH + 1);
                const forwardPhase = (packet.p === "init")
                    || (packet.p === "input" && (phase === "context" || phase === "output"))
                    || (packet.p === "context" && phase === "output");
                if (!sameTurn || !forwardPhase) {
                    delete packet.cmd;
                    delete packet.task;
                }
                if (!sameTurn || !forwardPhase || phase !== "input") {
                    delete packet.shell;
                }
                if ((packet.p === "input" || packet.p === "context" || packet.p === "output") && packet.order.length > 0) {
                    packet.lastOrder = [...packet.order];
                    if (packet.t !== turnKey || (packet.p === "context" && phase === "output")) {
                        const surviving = new Set(packet.lastOrder);
                        for (const oldUid of Object.keys(packet.slots)) {
                            if (!surviving.has(oldUid) && (packet.slots[oldUid].lastSeenTurn !== turnKey || (packet.p === "context" && phase === "output"))) {
                                delete packet.slots[oldUid];
                            }
                        }
                        for (const [mKey, mVal] of Object.entries(packet.modules)) {
                            if (mVal && mVal.slotUid && !packet.slots[mVal.slotUid]) {
                                delete packet.modules[mKey];
                            }
                        }
                        reconcileConfigCards(packet, getStoryCards());
                    }
                }
                packet.t = turnKey;
                packet.p = phase;
                packet.order = [];
                packet.owners = {};
                packet.collisions = [];
                for (const s of Object.values(packet.slots)) {
                    s.active = [];
                    s.yielded = [];
                }
            }

            let slotUid = options.slotUid
                || this._activeSlotUid
                || (typeof globalThis !== "undefined" ? globalThis._aid_vm_slot_uid : null)
                || null;
            let resolvedSlotKey = null;
            if (!slotUid) {
                let occ = 0;
                for (const uid of packet.order) {
                    const s = packet.slots[uid];
                    const phaseMatch = !isRealHookPhase || (s && s.lastSeenPhase === phase);
                    if (s && s.lastSeenTurn === turnKey && phaseMatch && Array.isArray(s.modules) && s.modules.includes(name)) {
                        occ++;
                    }
                }
                resolvedSlotKey = `${name}#${occ}`;
                const st = getState();
                if (st && st._aid_slot_uids && typeof st._aid_slot_uids[resolvedSlotKey] === "string") {
                    slotUid = st._aid_slot_uids[resolvedSlotKey];
                } else {
                    for (const s of Object.values(packet.slots)) {
                        if (s && s.slotKey === resolvedSlotKey && typeof s.uid === "string") {
                            slotUid = s.uid;
                            break;
                        }
                    }
                }
                if (!slotUid) {
                    let cand = this._vmSlotUid;
                    if (packet.slots[cand] || packet.order.includes(cand)) {
                        const slug = name.replace(/[^a-z0-9]/g, "").slice(0, 8) || "mod";
                        let seq = occ + 1;
                        cand = `slot-${slug}-${seq}`;
                        while (packet.slots[cand] || packet.order.includes(cand)) {
                            seq++;
                            cand = `slot-${slug}-${seq}`;
                        }
                    }
                    slotUid = cand;
                }
                if (st) {
                    st._aid_slot_uids ??= {};
                    st._aid_slot_uids[resolvedSlotKey] = slotUid;
                }
            }
            this._activeSlotUid = slotUid;
            if (typeof globalThis !== "undefined") {
                globalThis._aid_vm_slot_uid = slotUid;
            }
            const instanceId = spec.instanceId || slotUid;

            if (!packet.order.includes(slotUid)) {
                packet.order.push(slotUid);
            }

            const slotRec = packet.slots[slotUid] ??= {
                uid: slotUid,
                name,
                buildType,
                modules: [],
                provides: [],
                active: [],
                yielded: [],
                cmds: [],
                lastSeenTurn: turnKey
            };
            slotRec.lastSeenTurn = turnKey;
            slotRec.lastSeenPhase = phase;
            if (resolvedSlotKey) slotRec.slotKey = resolvedSlotKey;
            if (buildType === "all-in-one" || slotRec.buildType === "modular") {
                slotRec.buildType = buildType;
            }
            if (!slotRec.modules.includes(name)) {
                slotRec.modules.push(name);
            }
            for (const c of cmds) {
                if (!slotRec.cmds.includes(c)) slotRec.cmds.push(c);
            }
            for (const cap of provides) {
                if (!slotRec.provides.includes(cap)) slotRec.provides.push(cap);
            }

            const active = [];
            const yielded = [];

            for (const cap of provides) {
                const existingOwner = packet.owners[cap];
                const isConflict = existingOwner && (
                    existingOwner.slotUid !== slotUid ||
                    (spec.instanceId && existingOwner.instanceId !== instanceId)
                );

                if (isConflict) {
                    yielded.push(cap);
                    if (!slotRec.yielded.includes(cap)) slotRec.yielded.push(cap);
                    const alreadyLogged = packet.collisions.some(
                        c => c.capability === cap && c.primarySlot === existingOwner.slotUid && c.yieldedSlot === slotUid
                    );
                    if (!alreadyLogged) {
                        packet.collisions.push({
                            capability: cap,
                            primarySlot: existingOwner.slotUid,
                            primaryModule: existingOwner.moduleName,
                            yieldedSlot: slotUid,
                            yieldedModule: name
                        });
                    }
                } else {
                    packet.owners[cap] = {
                        slotUid,
                        moduleName: name,
                        instanceId
                    };
                    active.push(cap);
                    if (!slotRec.active.includes(cap)) slotRec.active.push(cap);
                }
            }

            packet.modules[name] = {
                name,
                version,
                buildType,
                slotUid,
                gitHash: spec.gitHash || null,
                buildTime: spec.buildTime || null,
                author: spec.author || null,
                description: spec.description || null,
                repository: spec.repository || null,
                prefix: spec.prefix || null,
                aliases: Array.isArray(spec.aliases) ? spec.aliases : [],
                helpSummary: spec.helpSummary || null,
                provides,
                diagText: typeof spec.diag === "function"
                    ? spec.diag()
                    : (spec.diagText || `${name} v${version}${spec.gitHash && spec.gitHash !== "dev" ? ` (${spec.gitHash})` : ""} [${buildType}]`)
            };
            if (spec.scrubInContext === false) {
                packet.modules[name].scrubInContext = false;
            }
            if (typeof spec.lang === "string" && spec.lang.trim()) {
                packet.modules[name].lang = spec.lang.trim().toLowerCase().slice(0, 16);
            }
            if (Array.isArray(spec.scrubPatterns)) {
                const sp = spec.scrubPatterns.filter(x => typeof x === "string" && x && x.length <= 160).slice(0, 8);
                if (sp.length > 0) packet.modules[name].scrubPatterns = sp;
            }
            if (spec.interop && typeof spec.interop === "object") {
                const io = {};
                if (Number.isInteger(spec.interop.turnHold)) io.turnHold = spec.interop.turnHold;
                if (Array.isArray(spec.interop.foreignPatterns)) {
                    const fp = spec.interop.foreignPatterns.filter(x => typeof x === "string" && x && x.length <= 160).slice(0, 16);
                    if (fp.length > 0) io.foreignPatterns = fp;
                }
                if (Object.keys(io).length > 0) packet.modules[name].interop = io;
            }
            if (Array.isArray(spec.configCards)) {
                const regCards = [];
                for (const rawBase of spec.configCards) {
                    const base = stripStatusBadge(rawBase);
                    if (base) {
                        packet.cardRegistry[base] = name;
                        if (!regCards.includes(base)) regCards.push(base);
                    }
                }
                if (regCards.length > 0) slotRec.configCards = regCards;
            }

            this.write(packet, { createCard: options.createCard });

            const effectiveOrderList = (packet.lastOrder && packet.lastOrder.length > packet.order.length && packet.lastOrder.includes(slotUid))
                ? packet.lastOrder
                : packet.order;

            return {
                slotUid,
                slotOrder: effectiveOrderList.indexOf(slotUid) + 1,
                active,
                yielded,
                isColliding: yielded.length > 0 || packet.collisions.some(c => c.primarySlot === slotUid || c.yieldedSlot === slotUid),
                collisions: packet.collisions,
                packet
            };
        }
    }

    const cscp = new CSCPBus();
    cscp.CSCPBus = CSCPBus;
    cscp.serialize = serialize;
    cscp.deserialize = deserialize;
    cscp.strip = strip;
    cscp.stripStamp = stripStamp;
    cscp.hasStamp = hasStamp;
    cscp.encodeDLL = encodeDLL;
    cscp.decodeDLL = decodeDLL;
    cscp.extractDLLFrame = extractDLLFrame;
    cscp.stripDLL = stripDLL;
    cscp.hasDLL = hasDLL;
    cscp.getTurnKey = getTurnKey;
    cscp.normalizeCardMode = normalizeCardMode;
    cscp.stripStatusBadge = stripStatusBadge;
    cscp.reconcileConfigCards = reconcileConfigCards;

    if (typeof globalThis !== "undefined") {
        globalThis.AID_CSCP = cscp;
    }

    return cscp;
});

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
    const GIT_HASH = "aac6373";
    const BUILD_TIME = "2027-01-02 07:09:02 UTC";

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
