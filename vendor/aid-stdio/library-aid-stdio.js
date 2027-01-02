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
