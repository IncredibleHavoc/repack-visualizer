# Repack Packout Viewer

Read-only static website, designed for **GitHub Pages**. No server, credentials, or Excel/PowerPoint installation is required for employees.

## Upload to GitHub

Upload `index.html`, `styles.css`, `app.js`, and `packouts.json` into your repository's root. Do not upload your full WMS extract, Excel optimizer, or private export script.

1. In the repository, navigate to **Settings → Pages**.
2. Select **Deploy from a branch**; choose **main** and **/(root)**, then Save.
3. The site will become available at `https://YOUR-USERNAME.github.io/repack-visualizer/`.
4. Enter a SKU or scan a supported barcode to select a box and view TOP, FRONT, SIDE, and rotatable ISOMETRIC views.

## Published data

The bundled initial snapshot includes **12,724 SKUs**, from the available workbook, not the newer extraction mentioned after that workbook was created. The `packouts.json` contains only SKU, effective item dimensions, box identifiers, recommended quantities, utilization, orientations, packing recipes, and placement coordinates. It is public to all visitors (as is the entire site).

All calculations were performed **offline before publication**. Employees cannot recalculate or modify packing quantities in the browser. The snapshot was generated using the six-main-orientation + 108-strip-candidate algorithm, 5-unit standout rule, 2-inch height preference, and singleton-strip removal. The online renderer reads the precomputed placements.

**Important:** Some values may differ from your latest edited XLSM or the newest WMS extraction. Validate known SKUs and physically verify proposed packouts before operational use.

## Refreshing

Keep `build_packouts_private.py` on your own machine (outside the public repo). After you have a new approved `.xlsx` extract, generate a replacement `packouts.json` locally, verify known SKUs against Excel, then commit only the JSON file to GitHub. The script requires Python 3.9+ and uses the standard library.

Example:

```bash
python build_packouts_private.py "SKU Export.xlsx" "packouts.json"
```

The extract needs header names `SKU`, `ITEM_LENGTH`, `ITEM_WIDTH`, `ITEM_HEIGHT`; optionally `G_FACTOR`. When using the legacy `Repack Packing Algo.xlsm`, it can read the `SKUs` sheet with its legacy columns instead. No SKU descriptions or extra WMS fields are exported.

## Limitations

- Camera scanning uses the browser's built-in `BarcodeDetector` where available; it is **not supported on every phone/browser**. Manual entry and keyboard-emulating handheld scanners work regardless. Camera requires HTTPS and permission.
- To resolve scanned barcodes successfully, the barcode must equal an indexed SKU. Alternate UPC/ISBN-to-SKU mapping is **not included**.
- Visualization reflects geometric placement from the recipe, not a physically tested packing method; compression is represented using effective height.
- The first revision reproduces four views and colored strip placements. It is not yet a pixel-for-pixel reproduction of every V14 PowerPoint dimension line and package label.

## ISBN/barcode lookup (V2)

The search field accepts a SKU, ISBN, or exact vendor barcode from the approved ACS extract. Valid ISBN-10 identifiers are indexed as ISBN-13 equivalents. Duplicate identifiers return an ambiguity warning and require SKU entry. Mobile view order is Top, Front, Side, Isometric; desktop remains 2x2.

The JSON belongs in the repository root, alongside `index.html` and `app.js`. The private generation scripts and original Excel extract must not be uploaded.


## Revision 4.1 deployment
Replace the repository-root `index.html`, `styles.css`, `app.js`, and `packouts.json` together. Do not replace the JSON alone. WMS defaults to its prescribed box and exact target quantity; Suggested uses independent box recipes. WMS warnings describe estimated thickness adjustments and unresolved layouts. Barcode scanning remains available.
