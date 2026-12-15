// ============================================================================
//
//                             USE THIS VERSION
//
//                  AID-Modules & CSCP Server (Ver. 1.2.1)
//
//   Build Generation: 2026-12-15 17:40:59 UTC
//   Git Commit:       370bc4e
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
    const GIT_HASH = "370bc4e";
    const BUILD_TIME = "2026-12-15 17:40:59 UTC";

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
                const compactClientJs = `globalThis.AID_CSCP=(function(){const V=${CSCP_VERSION},PV=${JSON.stringify(CSCP_PROTOCOL_VERSION)},GH=${JSON.stringify(GIT_HASH)},BT=${JSON.stringify(BUILD_TIME)},S="\\u200D\\u200C\\u200D",E="\\u200D\\u200B\\u200D",DK="github.com/viosca/aid-modules";function sb(t){return String(t||"").replace(/\\s*\\[(?:ON|OFF|Disabled|Slot Off|Active|Inactive)\\]\\s*$/i,"").replace(/\\s+/g," ").trim();}function ser(o){const j=JSON.stringify(o).replace(/[\\u0080-\\uFFFF]/g,c=>"\\\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));let b="";for(let i=0;i<j.length;i++){const c=j.charCodeAt(i)&255;for(let k=7;k>=0;k--)b+=((c>>k)&1)?"\\u200C":"\\u200B";}return S+b+E;}function des(s){if(typeof s!=="string")return null;const i=s.indexOf(S);if(i===-1)return null;const e=s.indexOf(E,i+3);if(e===-1)return null;const b=s.slice(i+3,e);if(!b.length||b.length%8)return null;let j="";for(let k=0;k<b.length;k+=8){let v=0;for(let m=0;m<8;m++)v=(v<<1)|(b[k+m]==="\\u200C"?1:0);j+=String.fromCharCode(v);}return JSON.parse(j);}function stripStamp(s){if(typeof s!=="string")return"";const i=s.indexOf(S);if(i===-1)return s;const e=s.indexOf(E,i+3);return e===-1?s.slice(0,i):s.slice(0,i)+s.slice(e+3);}function isDed(c){if(!c||typeof c!=="object")return false;const b=sb(c.title);return(c.type==="SysConfig"&&b.toLowerCase()==="system modules")||/^Configure\\s+System\\s+Modules$/i.test(b)||(typeof c.keys==="string"&&stripStamp(c.keys).includes(DK));}function recCfg(p,sc){if(!p||!p.cardRegistry||!Array.isArray(sc))return;for(const[rb,om]of Object.entries(p.cardRegistry)){const b=sb(rb),ol=String(om||"").toLowerCase().trim();if(!b||!ol)continue;const ok=Boolean((p.modules&&p.modules[ol])||(p.slots&&Object.values(p.slots).some(s=>s&&Array.isArray(s.modules)&&s.modules.includes(ol))));if(!ok){const tl=b.toLowerCase();for(const c of sc){if(!c||typeof c.title!=="string"||(c.type!=="SysConfig"&&!/^Configure\\s+/i.test(c.title)))continue;if(sb(c.title).replace(/^Configure\\s+/i,"").trim().toLowerCase()===tl){c.title=b+" [Disabled]";c.type="SysConfig";}}}}}function getSC(){return typeof storyCards!=="undefined"&&Array.isArray(storyCards)?storyCards:(Array.isArray(globalThis.storyCards)?globalThis.storyCards:null);}function getSt(){return typeof state!=="undefined"&&state&&typeof state==="object"?state:(globalThis.state&&typeof globalThis.state==="object"?globalThis.state:null);}function getTP(){const inf=typeof info!=="undefined"&&info?info:globalThis.info;const h=typeof history!=="undefined"&&Array.isArray(history)?history:globalThis.history;return[(inf&&typeof inf.actionCount==="number")?inf.actionCount:0,h?h.length:0];}function getTK(){const p=getTP();return p[0]+":"+p[1];}function isFresh(lk){if(!lk||typeof lk!=="object")return false;const[act,h]=getTP();if(lk.t===act+":"+h)return true;if(typeof lk.act==="number"&&typeof lk.h==="number")return lk.act===act&&(h===lk.h||h===lk.h+1);return false;}function sameOwn(lk,u,m,p){if(!lk||typeof lk!=="object")return false;if(u&&lk.slotUid===u)return true;if(m&&lk.moduleName){const mn=String(m).toLowerCase().trim();if(String(lk.moduleName).toLowerCase().trim()===mn){const cols=p&&Array.isArray(p.collisions)?p.collisions:[];if(!cols.some(c=>c&&(c.primaryModule===mn||c.yieldedModule===mn)))return true;}}return false;}const vmUid="slot-"+Math.random().toString(36).slice(2,8);let actUid=null;return{version:V,protocolVersion:PV,gitHash:GH,buildTime:BT,fromDLL:true,serialize:ser,deserialize:des,stripStamp,getTurnKey:getTK,getSlotUid(m){if(actUid)return actUid;if(typeof globalThis!=="undefined"&&globalThis._aid_vm_slot_uid)return globalThis._aid_vm_slot_uid;if(m){const k=String(m).toLowerCase().trim()+"#0",st=getSt();if(st&&st._aid_slot_uids&&typeof st._aid_slot_uids[k]==="string")return st._aid_slot_uids[k];}return vmUid;},read(){const sc=getSC();if(sc){for(const c of sc){if(isDed(c)&&typeof c.keys==="string"&&c.keys.includes(S)){const d=des(c.keys);if(d&&d.v===V)return d;}}for(const c of sc){if(c&&typeof c.keys==="string"&&c.keys.includes(S)){const d=des(c.keys);if(d&&d.v===V)return d;}}}return globalThis._AID_CSCP_PACKET||null;},write(p){globalThis._AID_CSCP_PACKET=p;const sc=getSC();if(!sc)return p;const enc=ser(p);let tc=sc.find(c=>isDed(c))||sc.find(c=>c&&typeof c.keys==="string"&&c.keys.includes(S))||sc.find(c=>c&&c.type==="SysConfig")||sc.find(c=>c&&typeof c.title==="string"&&c.title.includes("Configure"));if(tc){tc.keys=stripStamp(tc.keys)+enc;return p;}return p;},claimCommand(cName,opts={}){const u=opts.slotUid||this.getSlotUid(),[act,h]=getTP(),tk=act+":"+h,p=this.read()||{v:V,t:tk,p:"init",mode:"dedicated",order:[],lastOrder:[],owners:{},collisions:[],slots:{},modules:{},cardRegistry:{}};p.cmd={t:tk,act,h,slotUid:u,moduleName:opts.moduleName?String(opts.moduleName):null,cmd:String(cName||"")};this.write(p);return p.cmd;},getCommand(){const p=this.read();return(p&&p.cmd&&isFresh(p.cmd))?p.cmd:null;},isForeignCommand(u,m){const p=this.read(),c=(p&&p.cmd&&isFresh(p.cmd))?p.cmd:null,me=u||this.getSlotUid();return Boolean(c&&!sameOwn(c,me,m,p));},claimTask(tName,opts={}){const u=opts.slotUid||this.getSlotUid(),[act,h]=getTP(),tk=act+":"+h,pr=typeof opts.priority==="number"?opts.priority:10,p=this.read()||{v:V,t:tk,p:"init",mode:"dedicated",order:[],lastOrder:[],owners:{},collisions:[],slots:{},modules:{},cardRegistry:{}},ex=(p.task&&isFresh(p.task))?p.task:null;if(ex&&!sameOwn(ex,u,opts.moduleName,p)&&(typeof ex.priority==="number"?ex.priority:10)>=pr)return{granted:false,holder:ex};p.task={t:tk,act,h,slotUid:u,moduleName:opts.moduleName?String(opts.moduleName):null,task:String(tName||""),priority:pr};this.write(p);return{granted:true,holder:p.task};},getTask(){const p=this.read();return(p&&p.task&&isFresh(p.task))?p.task:null;},isForeignTask(u,m){const p=this.read(),t=(p&&p.task&&isFresh(p.task))?p.task:null,me=u||this.getSlotUid();return Boolean(t&&!sameOwn(t,me,m,p));},clearTask(u,m){const p=this.read(),me=u||this.getSlotUid();if(p&&p.task&&sameOwn(p.task,me,m,p)){delete p.task;this.write(p);return true;}return false;},announce(spec,opts={}){if(!spec||!spec.name)throw new Error("name required");const[act,hLen]=getTP(),tk=act+":"+hLen,ph=opts.phase||"init",nm=String(spec.name).toLowerCase().trim(),ver=String(spec.version||"1.0.0").trim(),bt=String(spec.buildType||"modular").toLowerCase().trim(),prov=Array.isArray(spec.provides)&&spec.provides.length?spec.provides.map(x=>String(x).toLowerCase().trim()):[nm],cmds=[];if(spec.prefix)cmds.push(spec.prefix);if(Array.isArray(spec.aliases))for(const al of spec.aliases)if(al&&!cmds.includes(al))cmds.push(al);if(Array.isArray(spec.commands))for(const c of spec.commands)if(c&&!cmds.includes(c))cmds.push(c);let p=this.read()||{v:V,t:tk,p:ph,mode:"dedicated",order:[],lastOrder:[],owners:{},collisions:[],slots:{},modules:{},cardRegistry:{}};p.slots??={};p.modules??={};p.order??=[];p.lastOrder??=[];p.owners??={};p.collisions??=[];p.cardRegistry??={};const isRH=(ph==="input"||ph==="context"||ph==="output");if(isRH&&(p.t!==tk||p.p!==ph)){const[pAct,pH]=String(p.t||"0:0").split(":").map(Number);const sameT=pAct===act&&(hLen===pH||hLen===pH+1);const fwd=(p.p==="init")||(p.p==="input"&&(ph==="context"||ph==="output"))||(p.p==="context"&&ph==="output");if(!sameT||!fwd){delete p.cmd;delete p.task;}if((p.p==="input"||p.p==="context"||p.p==="output")&&p.order.length){p.lastOrder=[...p.order];if(p.t!==tk||(p.p==="context"&&ph==="output")){const surv=new Set(p.lastOrder);for(const ou of Object.keys(p.slots))if(!surv.has(ou)&&(p.slots[ou].lastSeenTurn!==tk||(p.p==="context"&&ph==="output")))delete p.slots[ou];for(const[mk,mv]of Object.entries(p.modules))if(mv&&mv.slotUid&&!p.slots[mv.slotUid])delete p.modules[mk];recCfg(p,getSC());}}p.t=tk;p.p=ph;p.order=[];p.owners={};p.collisions=[];for(const s of Object.values(p.slots)){s.active=[];s.yielded=[];}}let u=opts.slotUid||actUid||(typeof globalThis!=="undefined"?globalThis._aid_vm_slot_uid:null)||null,rKey=null;if(!u){let occ=0;for(const ou of p.order){const os=p.slots[ou];if(os&&os.lastSeenTurn===tk&&(!isRH||os.lastSeenPhase===ph)&&Array.isArray(os.modules)&&os.modules.includes(nm))occ++;}rKey=nm+"#"+occ;const st=getSt();if(st&&st._aid_slot_uids&&typeof st._aid_slot_uids[rKey]==="string")u=st._aid_slot_uids[rKey];else{for(const os of Object.values(p.slots)){if(os&&os.slotKey===rKey&&typeof os.uid==="string"){u=os.uid;break;}}}if(!u){let cand=vmUid;if(p.slots[cand]||p.order.includes(cand)){const sl=nm.replace(/[^a-z0-9]/g,"").slice(0,8)||"mod";let sq=occ+1;cand="slot-"+sl+"-"+sq;while(p.slots[cand]||p.order.includes(cand)){sq++;cand="slot-"+sl+"-"+sq;}}u=cand;}if(st){st._aid_slot_uids??={};st._aid_slot_uids[rKey]=u;}}actUid=u;if(typeof globalThis!=="undefined")globalThis._aid_vm_slot_uid=u;const inst=spec.instanceId||u;if(!p.order.includes(u))p.order.push(u);const sr=p.slots[u]??={uid:u,name:nm,buildType:bt,modules:[],provides:[],active:[],yielded:[],cmds:[],lastSeenTurn:tk};sr.lastSeenTurn=tk;sr.lastSeenPhase=ph;if(rKey)sr.slotKey=rKey;if(!sr.modules.includes(nm))sr.modules.push(nm);for(const c of cmds)if(!sr.cmds.includes(c))sr.cmds.push(c);const actCap=[],yld=[];for(const cap of prov){const own=p.owners[cap];if(own&&(own.slotUid!==u||(spec.instanceId&&own.instanceId!==inst))){yld.push(cap);if(!sr.yielded.includes(cap))sr.yielded.push(cap);p.collisions.push({capability:cap,primarySlot:own.slotUid,primaryModule:own.moduleName,yieldedSlot:u,yieldedModule:nm});}else{p.owners[cap]={slotUid:u,moduleName:nm,instanceId:inst};actCap.push(cap);if(!sr.active.includes(cap))sr.active.push(cap);}}p.modules[nm]={name:nm,version:ver,buildType:bt,slotUid:u,prefix:spec.prefix||null,aliases:spec.aliases||[],description:spec.description||null,provides:prov,diagText:spec.diagText||(nm+" v"+ver+" ["+bt+"]")};if(spec.scrubInContext===false)p.modules[nm].scrubInContext=false;if(Array.isArray(spec.scrubPatterns)){const sp=spec.scrubPatterns.filter(x=>typeof x==="string"&&x&&x.length<=160).slice(0,8);if(sp.length)p.modules[nm].scrubPatterns=sp;}if(spec.interop&&typeof spec.interop==="object"){const io={};if(Number.isInteger(spec.interop.turnHold))io.turnHold=spec.interop.turnHold;if(Array.isArray(spec.interop.foreignPatterns)){const fp=spec.interop.foreignPatterns.filter(x=>typeof x==="string"&&x&&x.length<=160).slice(0,16);if(fp.length)io.foreignPatterns=fp;}if(Object.keys(io).length)p.modules[nm].interop=io;}if(Array.isArray(spec.configCards))for(const rb of spec.configCards){const b=sb(rb);if(b)p.cardRegistry[b]=nm;}this.write(p);return{slotUid:u,slotOrder:p.order.indexOf(u)+1,active:actCap,yielded:yld,isColliding:yld.length>0,collisions:p.collisions,packet:p};}};})();`;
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
            for (const c of cards) {
                if (c && !isDedicatedSysCard(c) && typeof c.keys === "string" && (c.keys.includes(STAMP_START) || c.keys.includes(DLL_START))) {
                    return c;
                }
            }
            for (const c of cards) {
                if (c && !isDedicatedSysCard(c) && c.type === SYS_CONFIG_TYPE) {
                    return c;
                }
            }
            for (const c of cards) {
                if (c && !isDedicatedSysCard(c) && typeof c.title === "string" && c.title.includes("Configure")) {
                    return c;
                }
            }
            for (const c of cards) {
                if (c && !isDedicatedSysCard(c)) {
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
        const cscp = require("./cscp-client");
        module.exports = factory(cscp);
    } else {
        root.AID = factory(root.AID_CSCP);
    }
})(typeof globalThis !== "undefined" ? globalThis : this, function(cscpInstance) {
    "use strict";

    const VERSION = "1.2.1";
    const GIT_HASH = "370bc4e";
    const BUILD_TIME = "2026-12-15 17:40:59 UTC";

    if (!cscpInstance) {
        throw new Error("[AID-Modules] CSCP engine not initialized.");
    }

    // Pre-build the 16-Variation-Selector (\uFE00..\uFE0F) DLL frame from cscpFactory.toString()
    // so the server exports the client DLL onto the carrier storyCard automatically.
    if (typeof cscpInstance.buildSelfDLLFrame === "function") {
        cscpInstance.buildSelfDLLFrame();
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
            if (typeof rawInput !== "string") return "";
            let str = rawInput.trim();
            const sayMatch = str.match(/(?:^|\n)(?:>\s*)?(?:[^\n"“]+?)\s*(?:says?|asks?|exclaims?|shouts?),?\s*["“]([\s\S]*?)["”][\s.!?]*$/i);
            if (sayMatch) {
                str = sayMatch[1].trim();
                if (str.startsWith("/") && (str.match(/"/g) || []).length % 2 === 1) {
                    str += '"';
                }
            } else {
                const doMatchWithGt = str.match(/^(?:>\s*)(?:[^\n/]+?\s+)?(\/[a-zA-Z][a-zA-Z0-9_-]*(?:[\s\S]*?)?)$/i);
                if (doMatchWithGt) {
                    str = doMatchWithGt[1].trim();
                } else {
                    const doMatchRaw = str.match(/^(?:(?:\[[^\]]*\]\s*)*(?:Author\s+as\s+[^\n/]+?\s+)?|(?:You:?\s+))?(\/[a-zA-Z][a-zA-Z0-9_-]*(?:[\s\S]*?)?)$/i);
                    if (doMatchRaw) {
                        str = doMatchRaw[1].trim();
                    }
                }
            }
            str = str.replace(/(?<=\S)(?<!-)[.!?,;:)]+$/, "");
            return str;
        }

        _parseRedirections(rawInput) {
            if (typeof globalThis !== "undefined" && globalThis.AIDGetopt && typeof globalThis.AIDGetopt.parseRedirections === "function") {
                return globalThis.AIDGetopt.parseRedirections(rawInput);
            }
            const redirects = { 0: "default", 1: "action", 2: "toast", 3: "llm" };
            if (typeof rawInput !== "string" || !rawInput.includes(">")) {
                return { cleanArgs: typeof rawInput === "string" ? rawInput : "", redirects };
            }
            const normDest = d => {
                const s = String(d || "").toLowerCase();
                if (s === "action" || s === "out") return "action";
                if (s === "toast" || s === "err") return "toast";
                if (s === "llm" || s === "ai" || s === "ctx") return "llm";
                if (s === "null" || s === "none" || s === "/dev/null") return "null";
                return null;
            };
            const rSingle = /^([0-3])?>(&[0-3]|action|toast|llm|ai|ctx|err|out|null|none|\/dev\/null)$/i;
            const rBoth = /^&>(action|toast|llm|ai|ctx|null|none|\/dev\/null)$/i;
            const rEcho = /^>([+-])(action|toast|llm|ai|ctx|err|out|null|none|\/dev\/null)$/i;
            const toks = rawInput.match(/"[^"]*"|'[^']*'|[^\s]+/g) || [];
            const kept = [];
            for (const t of toks) {
                if (!(t.startsWith('"') || t.startsWith("'"))) {
                    const me = rEcho.exec(t);
                    if (me) {
                        const dest = normDest(me[2]);
                        if (dest) { redirects[0] = me[1] === "-" ? "null" : "action"; redirects[1] = dest; continue; }
                    }
                    const mb = rBoth.exec(t);
                    if (mb) {
                        const dest = normDest(mb[1]);
                        if (dest) { redirects[1] = dest; redirects[2] = dest; continue; }
                    }
                    const ms = rSingle.exec(t);
                    if (ms) {
                        const src = ms[1] !== undefined ? Number(ms[1]) : 1;
                        const rhs = ms[2];
                        const dest = rhs.startsWith("&")
                            ? (redirects[Number(rhs.slice(1))] === "default" ? "action" : redirects[Number(rhs.slice(1))])
                            : normDest(rhs);
                        if (dest) { redirects[src] = dest; continue; }
                    }
                }
                kept.push(t);
            }
            return { cleanArgs: kept.join(" "), redirects };
        }

        _routeOutput(streams, fd, st) {
            const inf = typeof info !== "undefined" ? info : globalThis.info;
            if (typeof globalThis !== "undefined" && globalThis.AIDGetopt && typeof globalThis.AIDGetopt.routeOutput === "function") {
                return globalThis.AIDGetopt.routeOutput(streams, fd, { state: st, info: inf });
            }
            const r = { 1: fd[1] || "action", 2: fd[2] || "toast", 3: fd[3] || "llm" };
            const buckets = { action: [], toast: [], llm: [] };
            const push = (dest, val) => {
                if (typeof val !== "string" || !val.trim() || dest === "null") return;
                if (buckets[dest]) buckets[dest].push(val.trim());
            };
            push(r[1], streams.stdout);
            push(r[2], streams.stderr);
            push(r[3], streams.llm);
            const actionText = buckets.action.join("\n");
            const toastText = buckets.toast.join("\n");
            const llmText = buckets.llm.join("\n");
            if (toastText && st && typeof st === "object") {
                const turn = Number.isInteger(inf?.actionCount) ? inf.actionCount : -1;
                const same = st._aid_toast_turn === turn && typeof st.message === "string" && st.message.trim() !== "";
                const combined = same ? `${st.message.trimEnd()}\n${toastText}` : toastText;
                st.message = combined.length > 1000 ? `${combined.slice(0, 997)}...` : combined;
                st._aid_toast_turn = turn;
                st._aid_toast_last = st.message;
            }
            if (llmText && st && st._aid_fd && Array.isArray(st._aid_fd.llmQueue)) {
                st._aid_fd.llmQueue.push(llmText);
            }
            return { actionText, toastText, llmText };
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

            if (!/^\/aid-modules?(?:\s|$)/i.test(trimmed)) return null;

            const rest = trimmed.replace(/^\/aid-modules?\s*/i, "");
            const redir = this._parseRedirections(rest);
            const tokens = redir.cleanArgs.split(/\s+/).filter(Boolean);
            const flags = { verbose: false, info: false, cscp: false, version: false, help: false, "card-mode": "" };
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
                return [
                    "==================================================================",
                    "  📦 AID-Modules & CSCP Command Reference",
                    "==================================================================",
                    "Usage: /aid-modules [-i, -v, --verbose] [--cscp] [--card-mode <dedicated|shared>] [--version]",
                    "Aliases: /aid-module",
                    "Options:",
                    "  -i, --info           Alias for --verbose (full module & CSCP waterfall info)",
                    "  -v, --verbose        Display full module metadata and CSCP slot waterfall",
                    "  --cscp               Display CSCP cross-slot bus and carrier status",
                    "  -m, --card-mode <m>  Set CSCP carrier mode: 'dedicated' (aliases: dashboard, visible)",
                    "                       or 'shared' (aliases: piggyback, stealth, headless)",
                    "  --version            Display aid-modules registry version and build timestamp",
                    "  -h, --help           Display this manual",
                    "Displays all active AMS & CSCP-compliant modules across all adventure slots.",
                    "=================================================================="
                ].join("\n");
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
            const cmds = new Set(["/aid-modules", "/aid-module", "/print", "/printf"]);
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

            let out = text;
            let changed = false;
            if (cmds.size > 0) {
                const escaped = Array.from(cmds)
                    .sort((a, b) => b.length - a.length)
                    .map(c => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
                const cmdAlt = escaped.join("|");
                const lineRe = new RegExp(`(?:^|\\n)(?:>[^\\n]*?\\s|>\\s*)?"?(?:${cmdAlt})(?=\\s|$|[."'!?,;:])[^\\n]*(?:\\n[\\u200B-\\u200D]+)?`, "gi");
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
            return out;
        }

        hook(phase, inText, inStop) {
            this.sync(phase);
            const st = getState();
            const inf = typeof info !== "undefined" ? info : globalThis.info;
            const curTurn = Number.isInteger(inf?.actionCount) ? inf.actionCount : -1;
            if (phase === "input") {
                if (st) {
                    delete st._aid_modules_cmd_out;
                    delete st._aid_modules_rerender_cmd;
                    delete st._aid_modules_saw_context;
                    if (st._aid_fd && (st._aid_fd.turn !== curTurn || curTurn === -1)) {
                        delete st._aid_fd;
                    }
                }
                const execRes = this._executeCommandWithFd(inText);
                if (execRes !== null) {
                    const { output: cmdOut, fd, trimmed } = execRes;
                    const allowAiTurn = fd[1] === "llm" || fd[0] === "llm";
                    if (!allowAiTurn && this.cscp && typeof this.cscp.claimCommand === "function") {
                        this.cscp.claimCommand("/aid-modules", {
                            slotUid: this.cscp.getSlotUid(),
                            moduleName: "aid-modules"
                        });
                    }
                    if (st) {
                        st._aid_fd = {
                            turn: curTurn,
                            ownerMod: "aid-modules",
                            redirects: fd,
                            allowAiTurn,
                            toastQueue: fd[0] === "toast" ? [trimmed] : [],
                            llmQueue: [
                                ...(fd[0] === "llm" ? [trimmed] : []),
                                ...(fd[1] === "llm" && cmdOut ? [cmdOut] : [])
                            ],
                            flushed: { context: false, output: false }
                        };
                        st._aid_modules_rerender_cmd = inText;
                        if (!allowAiTurn) {
                            st._aid_modules_cmd_out = cmdOut;
                        }
                    }
                    if (fd[0] === "null" || fd[0] === "toast" || fd[0] === "llm") {
                        return "\u200B";
                    }
                    return inText;
                }
                return inText;
            }
            if (phase === "context") {
                if (st && st._aid_modules_rerender_cmd) {
                    st._aid_modules_saw_context = true;
                }
                const pkt = this.cscp && typeof this.cscp.read === "function" ? this.cscp.read() : null;
                let nextText = this._scrubContextCommands(inText, pkt);
                if (st && st._aid_fd && st._aid_fd.turn === curTurn && !st._aid_fd.flushed.context && st._aid_fd.llmQueue.length > 0) {
                    st._aid_fd.flushed.context = true;
                    const injected = `\n<SYSTEM>\n[Command Output]\n${st._aid_fd.llmQueue.join("\n")}\n</SYSTEM>\n`;
                    return [`${String(nextText || "")}${injected}`, inStop];
                }
                return [nextText, inStop];
            }
            if (phase === "output") {
                const fdObj = st && st._aid_fd && st._aid_fd.turn === curTurn ? st._aid_fd : null;
                if (fdObj && fdObj.ownerMod === "aid-modules" && !fdObj.flushed.output) {
                    fdObj.flushed.output = true;
                    if (fdObj.toastQueue.length > 0) {
                        this._routeOutput({ stderr: fdObj.toastQueue.join("\n") }, { 1: "action", 2: "toast", 3: "llm" }, st);
                    }
                    let out = st._aid_modules_cmd_out || "";
                    const rerenderCmd = st._aid_modules_rerender_cmd;
                    const sawContext = Boolean(st._aid_modules_saw_context);
                    delete st._aid_modules_cmd_out;
                    delete st._aid_modules_rerender_cmd;
                    delete st._aid_modules_saw_context;
                    if (sawContext && rerenderCmd && !fdObj.allowAiTurn) {
                        const refreshed = this.executeCommandString(rerenderCmd);
                        if (refreshed !== null) out = refreshed;
                    }
                    if (!fdObj.allowAiTurn) {
                        const routed = this._routeOutput({ stdout: out }, fdObj.redirects, st);
                        if (fdObj.redirects[1] === "action") {
                            return `${routed.actionText.trim()}\n`;
                        }
                        return typeof inText === "string" && inText.trim() ? inText : " ";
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
        aliases: ["/aid-module"],
        configCards: ["System Modules"],
        helpSummary: "Display registered AI Dungeon modules and CSCP slot waterfall (/aid-modules -v)",
        exports: registry,
        diag: () => `aid-modules v${VERSION}${GIT_HASH !== "dev" ? ` (${GIT_HASH})` : ""} [${BUILD_TIME}]`
    }, { skipCSCP: true });

    if (typeof globalThis !== "undefined") {
        globalThis.stop ??= false;
        globalThis.AID = registry;
    }

    return registry;
});
