# AID-Modules (AM) — Test Results

- **Status:** PASS
- **Timestamp:** `2026-12-21T04:03:05.075Z` (started `2026-12-21T04:01:44.827Z`)
- **Version:** `v1.3.0` | **Branch:** `feat/aid-stdio-mp` | **Git:** `057e00a`
- **Build:** 2026-12-21 04:01:40 UTC
- **Runtime:** aid-modules v1.3.0 (057e00a) [2026-12-21 04:01:40 UTC] {slot-qs661b}
- **Draft Testbed:** Scenario `9UXfQMk_kN2K` / Adventure `6NKV9tk4jwVR`

## Unit Suites
- test_aid_modules.js
- test_cscp.js

## Live Regression Checks
- ✔ /aid-modules -v
- ✔ /aid-modules -d
- ✔ /aid-modules -h
- ✔ continue prose passthrough
- ✔ CSCP SysConfig card present
- ✔ /print "Hello AM" (smart default 0>null)
- ✔ /printf "HP: %d/%d" 18 20 >toast
- ✔ /aid-modules --version >-toast
- ✔ /print "Echoed" >+action (echo + action output)
- ✔ Say mode: /printf "Say: %s" "ok" >-toast
