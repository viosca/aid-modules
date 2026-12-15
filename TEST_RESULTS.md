# AID-Modules (AM) — Test Results

- **Status:** PASS
- **Timestamp:** `2026-12-15T07:18:49.118Z` (started `2026-12-15T07:17:59.587Z`)
- **Version:** `v1.2.1` | **Branch:** `feat/fd-redirection` | **Git:** `94236a4`
- **Build:** 2026-12-15 07:10:57 UTC
- **Runtime:** aid-modules v1.2.0 (591abc0) [2026-12-15 07:10:57 UTC] {slot-0rwxaz}
- **Draft Testbed:** Scenario `9UXfQMk_kN2K` / Adventure `r5UVXtzdCVCK`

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
