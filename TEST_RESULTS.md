# AID-Modules (AM) — Test Results

- **Status:** PASS
- **Timestamp:** `2026-12-15T08:04:05.072Z` (started `2026-12-15T08:02:56.820Z`)
- **Version:** `v1.2.1` | **Branch:** `feat/fd-redirection` | **Git:** `e3007ab`
- **Build:** 2026-12-15 07:10:57 UTC
- **Runtime:** aid-modules v1.2.0 (591abc0) [2026-12-15 07:10:57 UTC] {slot-6qo5xf}
- **Draft Testbed:** Scenario `9UXfQMk_kN2K` / Adventure `4sJta_pDUC82`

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
