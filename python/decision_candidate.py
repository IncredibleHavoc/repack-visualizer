"""Generate a non-authoritative exact-quantity packing candidate for physical review.

Reads already-published packouts.json only. Never changes WMS, Suggested, or active
supervisor instructions. Uses the existing Rev4.1 geometry and strip-fill logic.
"""
from __future__ import annotations
import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
from repack_geometry import BOXES, orientations, select_default, make_pack, check_parts

def generate(data: dict, sku: str, box: str, target: int) -> dict:
    sku = str(sku).strip()
    box = str(box).strip().upper()
    if not sku or box not in BOXES or not isinstance(target, int) or target <= 0:
        raise ValueError('SKU, X/R/Z box and positive integer IP quantity are required')
    item = data.get('items', {}).get(sku)
    if not item:
        raise ValueError(f'SKU {sku} is not present in the published packout data')
    box_dims = data.get('boxes', {}).get(box)
    if not isinstance(box_dims, list) or len(box_dims) != 3 or any(float(x) <= 0 for x in box_dims):
        raise ValueError(f'Invalid/missing published {box} box dimensions')
    if any(abs(float(a)-float(b)) > 0.000001 for a, b in zip(box_dims, BOXES[box])):
        raise ValueError(f'{box} box dimensions differ from locked Rev4.1 geometry; refuse to guess')
    dims = item.get('d')
    if not isinstance(dims, list) or len(dims) != 3 or any(not math.isfinite(float(x)) or float(x) <= 0 for x in dims):
        raise ValueError('SKU has invalid dimensions')
    dims = [float(x) for x in dims]
    options = orientations(dims, box_dims, dims[2])
    default = select_default(options, dims[2])
    eligible = [option for option in options if option['count'] >= target]
    baseline = item.get('modes', {}).get(box, {}).get('suggested')
    if baseline and baseline.get('q') != default['count']:
        raise ValueError('Engine does not reproduce published Suggested quantity. Refusing to issue candidate.')
    result = {
        'schema': 'repack-decision-candidate-v1',
        'status': 'CANDIDATE_NOT_APPROVED',
        'sku': sku, 'box': box, 'decision_qty': target,
        'item_dimensions': dims, 'box_dimensions': box_dims,
        'source_version': data.get('version'), 'source_run_id': data.get('run_id'),
        'wms_assignment': item.get('wms_rp', ''),
        'suggested_qty': baseline.get('q') if baseline else None,
        'engine': 'Rev4.1 geometry; exact target; G=1.0',
        'requires_physical_verification': True,
        'modifies_live_packout': False,
        'generated_utc': datetime.now(timezone.utc).isoformat(timespec='seconds'),
    }
    if not eligible:
        result.update({'result': 'NO_NOMINAL_CANDIDATE',
                       'note': 'No candidate found using current dimensions, six orientations and strip filling. This does not establish physical impossibility.',
                       'layout': None})
        return result
    selected = default if default['count'] >= target else max(eligible, key=lambda x: x['count'])
    recipe = make_pack(selected, dims, box_dims, target)
    if recipe is None or recipe['q'] != target or sum(math.prod(s['n']) for s in recipe['s']) != target:
        raise ValueError('Generated candidate does not equal target quantity')
    check_parts(recipe['s'], dims, box_dims)
    recipe['g'] = 1.0
    recipe['d'] = dims
    descriptor = {'sku': sku, 'box': box, 'qty': target, 'segments': recipe['s'], 'dims': dims, 'engine': 'Rev4.1'}
    recipe['recipe_id'] = hashlib.sha256(json.dumps(descriptor, sort_keys=True, separators=(',', ':')).encode()).hexdigest()[:20]
    result.update({'result': 'NOMINAL_LAYOUT_FOUND', 'layout': recipe,
                   'note': 'Geometrically valid candidate only; supervisor must physically verify before activating.'})
    return result

def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--data', default='packouts.json', type=Path)
    parser.add_argument('--sku', required=True)
    parser.add_argument('--box', required=True, choices=['X', 'R', 'Z'])
    parser.add_argument('--qty', required=True, type=int)
    parser.add_argument('--output', default='decision-candidate.json', type=Path)
    args = parser.parse_args()
    if args.qty > 100000:
        parser.error('Refusing unreasonable quantity')
    data = json.loads(args.data.read_text(encoding='utf-8'))
    result = generate(data, args.sku, args.box, args.qty)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    print(f"{result['result']}: SKU {args.sku} {args.box}{args.qty}; saved {args.output}")

if __name__ == '__main__':
    main()
