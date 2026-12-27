"""Pure Rev4.1 geometric packing functions. No corporate data ingestion."""
from __future__ import annotations
import math

BOXES={'X':[12.0,10.0,8.0], 'R':[16.0,10.75,8.75], 'Z':[18.0,12.0,12.0]}
ORIENTS=[('L','W','H'),('L','H','W'),('W','L','H'),('W','H','L'),('H','L','W'),('H','W','L')]
THIN_THRESHOLD=2.0
EPS=1e-8

def fit(space, thickness):
    return max(0,math.floor(space/thickness+EPS)) if thickness>0 else 0

def orientations(dims, box, original_h):
    bl,bw,bh=box; d=dict(zip('LWH',dims)); candidates=[]
    for oi,oo in enumerate(ORIENTS):
        cell=[d[x] for x in oo]; n=[fit(box[j],cell[j]) for j in range(3)]
        qty=math.prod(n); parts=[]; raw=qty; raw_strips=0; used=[cell[j]*n[j] for j in range(3)]
        if qty:
            parts=[{'o':','.join(oo),'n':n,'p':[0.,0.,0.]}]
            regions=[([bl-used[0],bw,bh],[used[0],0.,0.]),
                     ([used[0],bw-used[1],bh],[0.,used[1],0.]),
                     ([used[0],used[1],bh-used[2]],[0.,0.,used[2]])]
            for space,origin in regions:
                best_count=0; best=None
                for so in ORIENTS:
                    sizes=[d[x] for x in so]; counts=[fit(space[j],sizes[j]) for j in range(3)]
                    q=math.prod(counts)
                    if q>best_count:
                        best_count=q;best={'o':','.join(so),'n':counts,'p':origin[:]}
                if best is not None:
                    raw+=best_count; raw_strips+=1
                    if best_count>1 or original_h>THIN_THRESHOLD:
                        parts.append(best)
        count=sum(math.prod(s['n']) for s in parts)
        candidates.append({'oi':oi,'main':','.join(oo),'count':count,'raw':raw,'main_qty':qty,
                           'strips':raw_strips,'parts':parts})
    return candidates

def select_default(candidates,original_h):
    raws=[c['raw'] for c in candidates]
    top=max(range(6),key=lambda i:raws[i]); runner=sorted(raws,reverse=True)[1]
    if original_h>THIN_THRESHOLD or raws[top]-runner>=5:return candidates[top]
    options=[candidates[0],candidates[2]]
    valid=[c for c in options if c['main_qty']>0 and c['raw']>=raws[top]-4]
    if valid:return min(valid,key=lambda x:(x['strips'],x['oi']))
    return candidates[top]

def extent(part,dims):
    d=dict(zip('LWH',dims)); return [part['n'][j]*d[k] for j,k in enumerate(part['o'].split(','))]

def check_parts(parts,dims,box):
    for i,p in enumerate(parts):
        e=extent(p,dims)
        if any(v < -EPS or p['p'][j]+e[j]>box[j]+EPS for j,v in enumerate(p['p'])):
            raise ValueError(f'Segment outside box: {p}')
        for q in parts[:i]:
            f=extent(q,dims)
            if all(p['p'][j]<q['p'][j]+f[j]-EPS and q['p'][j]<p['p'][j]+e[j]-EPS for j in range(3)):
                raise ValueError(f'Segment overlap: {p} / {q}')

def split_prefix(part,quantity,dims):
    """Represent first quantity units of an orientation grid as up to 3 rectangles."""
    nx,ny,nz=part['n']; assert 0<=quantity<=nx*ny*nz
    if quantity==0:return []
    if quantity==nx*ny*nz:return [dict(part)]
    d=dict(zip('LWH',dims)); sx,sy,sz=[d[x] for x in part['o'].split(',')]
    ox,oy,oz=part['p']; out=[]
    z,rem=divmod(quantity,nx*ny)
    y,x=divmod(rem,nx)
    if z:out.append({'o':part['o'],'n':[nx,ny,z],'p':[ox,oy,oz]})
    if y:out.append({'o':part['o'],'n':[nx,y,1],'p':[ox,oy,oz+z*sz]})
    if x:out.append({'o':part['o'],'n':[x,1,1],'p':[ox,oy+y*sy,oz+z*sz]})
    assert sum(math.prod(p['n']) for p in out)==quantity
    return out

def make_pack(candidate,dims,box,target=None):
    desired=candidate['count'] if target is None else target
    if desired<=0 or desired>candidate['count']:return None
    remaining=desired; parts=[]
    for part in candidate['parts']:
        if not remaining:break
        amt=min(remaining, math.prod(part['n']))
        parts.extend(split_prefix(part,amt,dims))
        remaining-=amt
    if remaining:raise ValueError('Insufficient segments')
    check_parts(parts,dims,box)
    segments=[]
    for i,p in enumerate(parts):
        segments.append({'id':'M' if i==0 else f'S{i}', 'o':p['o'], 'n':p['n'], 'p':[round(v,7) for v in p['p']]})
    recipe='|'.join(f"{p['id']}:{p['o']}={p['n'][0]}L*{p['n'][1]}W*{p['n'][2]}H" for p in segments)
    return {'q':desired,'u':round(desired*math.prod(dims)/math.prod(box),5),
            'o':candidate['main'],'r':recipe,'s':segments}
