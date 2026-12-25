# Repack Unified Application — Phase 2, UI scaffold v0.1

This is a conservative additive update to the approved **Rev 4.8** GitHub Pages Packout Viewer.

## Install

Copy into the **root** of `IncredibleHavoc/repack-visualizer`:
- `index.html` — modified: added unified navigation and two new sections
- `app.js` — Rev 4.8 preserved; adds **one read-only dataset accessor** for Feedback
- `feedback.css` — *new*, styles only the integrated navigation and additional sections
- `feedback.js` — *new*, navigation, identifier lookup, baseline comparison, and explicit disconnected-state behavior
- `manifest.webmanifest`, `repack-icon-180.png`, `repack-icon-192.png`, `repack-icon-512.png` — *new* Home Screen icon and standalone display metadata

**Do not replace** your existing `styles.css` or `packouts.json`. They are intentionally excluded from this ZIP. Back up the live `index.html` and `app.js` before replacing them in GitHub. All original calculations, placements, label functions, and reverse horizontal swipe remain intact.

## What works

- Packout tab: existing four-view renderer and SKU/ISBN scanning unchanged (Rev 4.8 source).
- Feedback tab: keyboard-wedge-compatible text field for SKU/ISBN; resolves the same published JSON, including alternate identifiers and ambiguous ISBN detection; shows WMS box/quantity and Suggested quantity for the selected actual box; observation inputs.
- Audit tab: shell for supervisor metrics and review queue; no fabricated counts.
- Tab routes use `?section=packout|feedback|audit`, work on phones, support browser Back, and support iPhone Add to Home Screen.

## Explicitly not implemented yet

- **No authentication or role verification**. The Audit tab is visibly disconnected; it contains no sensitive records.
- **No submission or data persistence.** `Submit observation` reports the missing integration; it does not store, export, or transmit the badge ID or other form entries. Do not use real employee badges at this stage.
- **No SharePoint or Power Automate connector.** Deployment on public GitHub Pages by itself cannot securely authenticate against a privileged SharePoint list.
- **No offline caching/service worker.** The standalone Home Screen appearance does not guarantee offline packout access.

## Next integration gate

1. On the designated computer, scan a test badge into a plain text field and verify keyboard wedge + Enter/Tab suffix.
2. Confirm tenant-approved Microsoft 365 identity model and Power Apps/SharePoint entitlements.
3. Select a secure server-side/tenant-approved workflow (Power Apps or authorized API); do not expose secrets or privileged links in the public frontend.
4. Use immutable submit records with server timestamps and separately authenticated supervisor review. Recipe snapshots are observations, not algorithm writes.
