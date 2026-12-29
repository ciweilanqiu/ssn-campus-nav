# Open work

## Good to pick up

These need only a computer. Open an issue first for the larger ones, so two people do not do the same work.

- Accessibility: keyboard and screen-reader use of search, the bottom sheet and navigation.
- Tamil text alongside English, starting with search, directions and voice.
- Speed on cheap Android phones: measure with Chrome's CPU slowdown, then fix the largest cost.
- Split `pages/Home.jsx` (about 1,700 lines) and `components/MapView.jsx` (about 1,150) into smaller files, one piece per pull request, with no change in behaviour.
- Rerouting can send a walker up to 59 m further than the best path. This touches the router, so it needs the Python version changed to match and full parity.

## Owner tasks

- Open the "Report a problem" Google Form to everyone, then set `REPORT_FORM_URL` in `campusHelp/CampusHelp.jsx`.
- Give Ask Campus checked college FAQs and accessibility details.
- Add the real events, menus and posters, and sponsor logos as local files once each sponsor agrees.
- Decide who publishes on fest day and who closes roads. Make the last deploy at least 3 days before the fest, so installed apps have time to update.
- Replace any old real credentials and delete retired hosting projects.

## Campus field checks

The owner made the walkway map by walking the campus and has tried most routes in person. These are the spots and phone behaviours still to confirm.

- **Unverified:** Check whether there is a separate direct walkway from the plaza at `n_99` to the corridor at `n_136`. The graph already connects those nodes via `n_193 → n_194 → n_137`, and `n_136` connects to `n_8`. Survey any separate walkway before proposing an edge. The original field investigation was removed from the tree and remains in Git history (`git show 3d5148b:FIELD_TEST_INVESTIGATION_REPORT.md`).
- **Unverified:** Trace the survey and contraction step near the `n_177`–`n_178`–`n_8` area. Were nearby degree-two nodes without destination connectors retained deliberately, or did they remain after contraction? The historical count needs rechecking against the current graph. See sections 5.1 and 7 of `ARCHITECTURAL_REVIEW.md` at `pre-cleanup` (`6217939`).
- **Unverified:** Inspect the crossings of `n_0–n_107` with `n_190–n_108` and `n_2–n_3` with `n_41–n_42`. Confirm whether paths meet physically. The user-confirmed `n_74–n_42` connection is already in the graph.
- **Unverified:** Review current long-detour findings on foot. Straight-line distance alone cannot show whether a pedestrian connection exists. Refresh the generated graph diagrams after any confirmed edit.
- **Unverified:** Reproduce GPS drift or late snapping on a physical phone, including after locking and reopening the app. Capture position, reported accuracy, and a short screen recording. Field evidence should guide whether edge-based snapping or position filtering is needed. See the GPS drift finding in `git show 1f879f1:IMPLEMENTATION_PLAN.md` and sections 5.4 and 7 of `ARCHITECTURAL_REVIEW.md` at `pre-cleanup` (`6217939`).
- **Unverified:** `UNVERIFIED_CONNECTOR_CAP_M` (in `backend/utils/router.py` and `frontend/src/offline/offlineRouter.js`) is a hardcoded per-node cap added after a field-verified bad snap. An earlier independent verification found that the nearest-node fallback could bypass the cap and that about 50 flagged nodes could repeat the symptom. That finding predates later changes; re-check it against the current code before extending the table (`git show 3d5148b:FINAL_VERIFICATION_REPORT.md`).

### Walking checklist

`frontend/scripts/verify_route_paths.mjs` checks every route from the desk and keeps this list. For each one, look for a real walkway the map is missing. Take the edit through the survey files, then remove the entry from the test.

`frontend/scripts/verify_campus_walks.mjs` walks to every place in the real app with simulated GPS. It shows the app follows the map, not that the map matches the campus.

Compared with the saved OpenStreetMap extract on 27 December 2026: none of the 13 long routes below gets more than about 10% shorter with OpenStreetMap's paths added, so it shows no missing shortcut there. It draws a footway through `n_73` (way 1065854074) and one 9 m from `n_68` (way 1365363265), so look at those two first. OpenStreetMap can miss paths too, so the list stays open.

- Path ends within 12 m of another path, so a joining walkway may be missing: just south of ECE Block (`n_48`), about 85 m north-west of Boys Hostel Office (`n_68`), about 100 m south of Boys Hostel Gate (`n_73`), and about 75 m north-west of the Cricket Ground (`n_89`).
- Paths cross without joining: beside SSN Fountain (`n_0–n_107` with `n_190–n_108`), and north of the Open Air Theatre (`n_2–n_3` with `n_41–n_42`).
- Routes more than twice the straight-line distance: Mechanical Block to Sports Complex and Main Canteen; Main Canteen to Sports Complex; CDC, IT Block and Central Library between each other; CSE Block to Open Air Theatre; SSN Fountain to ECE Block and Central Library; Boys Hostel Office to Biomedical, Chemical and Medical Center.

## Phone checks

- **Unverified:** On a real phone, check that the route line scales at once when zooming during navigation, and that the map stays steady while the phone turns.
- **Unverified:** On a real phone, check GPS, compass, offline routing and first-view tile speed.

## Cloudflare acceptance

- Drop the unused feedback table in a later migration once the owner confirms its data can be deleted. The chatbot phase will add a “Report a problem” entry that opens an external Google Form, with no in-app submission.

- **Unverified:** Verify the first Git-triggered release and the campus event QR flow on an actual phone. Check admin approval and publishing, cached reopening, closure refresh, and service worker updates during active navigation.
- **Unverified:** Measure event-day snapshot traffic and headroom on Cloudflare before large campus use.
- Keep `/snapshots/*` for the static exporter and legacy clients during the first static release. Before retiring the legacy path, give the exporter a supported public source and verify the old clients have migrated. The UTC-midnight revision collision reproduced at `6217939` can still affect legacy clients. The static visitor app orders changes by publication sequence.
- Confirm public visibility rules for unapproved event media, and cover approval and image readability with isolated Worker fixtures.
- Confirm route API response and error compatibility for any callers that still use the Worker endpoint. Review the separate analytics batch limits if optional analytics is enabled.

Historical field reports and phase notes cited by repository files remain available for investigation. Verify their observations against the current graph and Worker before applying old recommendations.
