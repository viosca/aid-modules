# AID-Modules (AM) — Test Results

- **Status:** PASS
- **Timestamp:** `2026-12-15T16:48:54.797Z` (started `2026-12-15T16:47:21.721Z`)
- **Version:** `v1.2.1` | **Branch:** `feat/fd-redirection` | **Git:** `f629876`
- **Build:** 2026-12-15 16:47:16 UTC
- **Runtime:** aid-modules v1.2.0 (f629876) [2026-12-15 16:47:16 UTC] {slot-drs6tb}
- **Draft Testbed:** Scenario `9UXfQMk_kN2K` / Adventure `CLetPiMf8AM0`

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
