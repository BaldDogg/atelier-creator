#!/usr/bin/env python3
"""Build a true adult-male MakeHuman base delta, male macro grid and fitted
wardrobe using the same pinned CC0 source archives as Character Atelier.
Usage: python tools/prepare_hive_male.py /path/to/archives
"""
import sys, tarfile, zipfile, hashlib
from pathlib import Path
from prepare_assets import REVISION, SOURCES, ROOT, obj, fitting, fitted_vertices, hidden_vertices, mesh_components, write_json, texture
cache=Path(sys.argv[1])
for name in ('makehuman.tgz','system-assets.zip'):
    assert hashlib.sha256((cache/name).read_bytes()).hexdigest()==SOURCES[name][1], name
mh=tarfile.open(cache/'makehuman.tgz')
system=zipfile.ZipFile(cache/'system-assets.zip')
assets=ROOT/'assets'
def target(name):
    txt=mh.extractfile(f'makehuman-{REVISION}/makehuman/data/targets/{name}.target').read().decode()
    return {int(f[0]):list(map(float,f[1:])) for line in txt.splitlines() if (f:=line.split()) and len(f)==4 and f[0].isdigit()}
def sparse(mapping):
    return [v for i,xyz in sorted(mapping.items()) if any(xyz) for v in (i,*xyz)]
female=target('macrodetails/caucasian-female-young')
male=target('macrodetails/caucasian-male-young')
delta={i:[a-b for a,b in zip(male.get(i,[0]*3),female.get(i,[0]*3))] for i in set(female)|set(male)}
grid={}
for m in ('min','average','max'):
    for w in ('min','average','max'):
        key=f'{m}muscle-{w}weight'
        grid[key]=sparse(target('macrodetails/universal-male-young-'+key))
write_json(assets/'male-morphs.json',{'source':REVISION,'baseDelta':sparse(delta),'macroTargets':grid,'chestTargets':[sparse(target('measure/measure-bust-circ-'+s)) for s in ('decr','incr')]})
texture(system.read('skins/young_caucasian_male2/young_lightskinned_male_diffuse2.png'),assets/'skin-male.webp',2048)
texture(system.read('skins/young_caucasian_male_special_suit/young_caucasian_male_special_suit.png'),assets/'suit-male.webp',2048)
body=obj(mh.extractfile(f'makehuman-{REVISION}/makehuman/data/3dobjs/base.obj').read().decode(),body_only=True)['vertices']
for i,d in male.items():
    body[i]=[a+b for a,b in zip(body[i],d)]
# Separate upper/lower components; some coats have disconnected buttons and
# lining, so classify by component centre relative to trousers' seam.
for key,name in [('maleCasual','male_casualsuit06'),('maleCoat','male_casualsuit05'),('maleFormal','male_elegantsuit01')]:
    p=f'clothes/{name}/{name}'
    desc=system.read(p+'.mhclo').decode()
    mesh=obj(system.read(p+'.obj').decode())
    fit=fitting(desc); coords=fitted_vertices(fit,body)
    assert len(fit['rows'])==len(mesh['vertices'])
    roots,groups=mesh_components(mesh)
    ordered=sorted(groups,key=lambda r:sum(coords[i][1] for i in groups[r])/len(groups[r]))
    lowest=ordered[0]
    bottoms={lowest}
    # Pants are the lowest connected piece and any button/lining below its
    # upper seam. Jacket and shirt components have centres well above it.
    seam=max(coords[i][1] for i in groups[lowest])
    for g in ordered[1:]:
        if max(coords[i][1] for i in groups[g])<=seam+.02: bottoms.add(g)
    hidden=hidden_vertices(desc)
    for part in ('Top','Bottom'):
        selected=[i for i in range(0,len(mesh['indices']),3) if (roots[mesh['refs'][mesh['indices'][i]]] in bottoms)==(part=='Bottom')]
        refs,uv,indices,lookup=[],[],[],{}
        for face in selected:
            for old in mesh['indices'][face:face+3]:
                if old not in lookup:
                    lookup[old]=len(refs);refs.append(mesh['refs'][old]);uv.extend(mesh['uv'][old*2:old*2+2])
                indices.append(lookup[old])
        assert indices, (name,part)
        ys=[coords[i][1] for i in refs]
        # Use overlapping masks at seam but don't delete exposed shoulders/legs.
        boundary=min(ys) if part=='Top' else max(ys)
        mask=[i for i in hidden if (body[i][1]>=boundary if part=='Top' else body[i][1]<=boundary)]
        write_json(assets/(key+part+'.json'),{'refs':refs,'uv':uv,'indices':indices,'fit':fit,'bodyMask':mask})
        print(key+part,len(indices)//3,'triangles',len(mask),'masked')
    texture(system.read(p+'_diffuse.png'),assets/(key+'.webp'),1024)
    if p+'_normal.png' in system.namelist():texture(system.read(p+'_normal.png'),assets/(key+'-normal.webp'),1024)
    if p+'_ao.png' in system.namelist():texture(system.read(p+'_ao.png'),assets/(key+'-ao.webp'),1024)
print('Prepared male CC0 morphology, two skin/suit atlases and three outfit sets.')
