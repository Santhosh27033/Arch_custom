"""npz bakes -> modular GLB files with custom baked-light attributes; scatter + height binaries; foliage atlases."""
import numpy as np, json, struct, os, glob
from PIL import Image
D='/home/claude/wd/'; O='/home/claude/web/public/models/'; RAW='/home/claude/glb_raw/'; os.makedirs(RAW,exist_ok=True)
Z=np.load(D+'house.npz'); J=json.load(open(D+'house.json')); man=J['batches']; PV={i['name']:i['pos'] for i in J['interactive']}
y=lambda v:np.stack([v[:,0],v[:,2],-v[:,1]],1)
class GLB:
    def __init__(s): s.b=bytearray(); s.bv=[]; s.ac=[]; s.me=[]; s.no=[]; s.mt=[]; s.mi={}
    def acc(s,a,ct,ty,norm=False,target=34962,mm=False):
        while len(s.b)%4: s.b.append(0)
        o=len(s.b); r=a.tobytes(); s.b+=r; n=len(a); st=len(r)//n if target==34962 else None; v=dict(buffer=0,byteOffset=o,byteLength=len(r),target=target)
        if st: v['byteStride']=st
        s.bv.append(v); c=dict(bufferView=len(s.bv)-1,componentType=ct,count=n,type=ty)
        if norm: c['normalized']=True
        if mm: c['min']=a.min(0).tolist(); c['max']=a.max(0).tolist()
        s.ac.append(c); return len(s.ac)-1
    def mesh(s,name,mat,p,n,uv,idx,ex={},t=None,extras=None):
        if mat not in s.mi: s.mi[mat]=len(s.mt); s.mt.append(dict(name=mat))
        p=np.round(p*2048)/2048; A=dict(POSITION=s.acc(p.astype(np.float32),5126,'VEC3',mm=True)); q=np.zeros((len(n),4),np.int8); q[:,:3]=np.round(np.clip(n,-1,1)*127); A['NORMAL']=s.acc(q[:,:4],5120,'VEC3',True); 
        if uv is not None: A['TEXCOORD_0']=s.acc((np.round(uv*1024)/1024).astype(np.float32),5126,'VEC2')
        for k,v in ex.items(): A[k]=s.acc(v,5121,'VEC4',True)
        big=len(p)>65535; i=s.acc(idx.ravel().astype(np.uint32 if big else np.uint16),5125 if big else 5123,'SCALAR',target=34963)
        s.me.append(dict(name=name,primitives=[dict(attributes=A,indices=i,material=s.mi[mat])])); nd=dict(name=name,mesh=len(s.me)-1)
        if t is not None: nd['translation']=[float(v) for v in t]
        if extras: nd['extras']=extras
        s.no.append(nd)
    def write(s,f):
        while len(s.b)%4: s.b.append(0)
        j=json.dumps(dict(asset=dict(version='2.0',generator='HABITAT'),scene=0,scenes=[dict(nodes=list(range(len(s.no))))],nodes=s.no,meshes=s.me,materials=s.mt,accessors=s.ac,bufferViews=s.bv,buffers=[dict(byteLength=len(s.b))]),separators=(',',':')).encode(); j+=b' '*(-len(j)%4)
        open(f,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(s.b))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(s.b),b'BIN\0')+bytes(s.b)); print(os.path.basename(f),round(os.path.getsize(f)/1e6,2))
MAX=dict(sky=1.15,sun=.5,lamp=5.,fire=1.2,ext=1.5,pool=.8); lum=lambda a:(a*[.3,.5,.2]).sum(-1)
enc=lambda v,m:np.round(np.sqrt(np.clip(v.astype(np.float64)/m,0,1))*255).astype(np.uint8)
def smooth(a,T,it):
    """edge-aware by construction: vertices are split at hard edges, so light only spreads along one surface"""
    E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); E=np.concatenate([E,E[:,::-1]]); w=np.bincount(E[:,0],minlength=len(a)).astype(np.float32)
    for _ in range(it): m=np.stack([np.bincount(E[:,0],a[E[:,1],c],minlength=len(a)) for c in range(3)],1)/np.maximum(w,1)[:,None]; a=np.where(w[:,None]>0,a*.45+m*.55,a)
    return a.astype(np.float32)
def light(pre,i,sl=slice(None),T=None):
    g=lambda k:(lambda a:smooth(a,T,2 if k=='sky' else 5) if T is not None and len(a)>24 else a)(Z[f'{pre}{k}{i}'][sl].astype(np.float32))
    return {'_SKY':np.concatenate([enc(g('sky'),MAX['sky']),enc(lum(g('fire')),MAX['fire'])[:,None]],1),'_SUN':np.concatenate([enc(g('sun'),MAX['sun']),enc(lum(g('pool')),MAX['pool'])[:,None]],1),'_LAMP':np.concatenate([enc(g('lamp'),MAX['lamp']),enc(lum(g('ext')),MAX['ext'])[:,None]],1)}
files={}
for i,k in enumerate(man):
    grp,mat=k.split('|'); mat=mat.split('.')[0]; f,fl=grp.split('.',1); g=files.setdefault(f,GLB()); p=Z[f'p{i}']; n=Z[f'n{i}']; L=light('',i,T=Z[f'i{i}']); uv=Z[f'u{i}'].copy()
    if not mat.startswith('M_'): uv[:,1]=1-uv[:,1]
    if f=='interactive': pv=np.array(PV[fl]); g.mesh(f'{fl}__{mat}',mat,y(p-pv),y(n),uv,Z[f'i{i}'],L,y(pv[None])[0])
    else: g.mesh(f'{fl}__{mat}',mat,y(p),y(n),uv,Z[f'i{i}'],L)
for f,g in files.items(): g.write(RAW+f+'.glb')
# ---- terrain
P=Z['tp']; N=340; g=GLB(); M=(np.clip(Z['tmask'],0,1)*255).astype(np.uint8); idx=np.arange(N*N).reshape(N,N); q=np.stack([idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[:-1,:-1],idx[1:,1:],idx[1:,:-1]],-1).reshape(-1,3)
GX=P.reshape(N,N,3); keep=np.ones(len(q),bool); c=P[q].mean(1); keep&=~((c[:,0]>-14)&(c[:,0]<16)&(c[:,1]>-6)&(c[:,1]<11)); g.mesh('terrain_near','M_Terrain',y(P),y(Z['tn']),None,q[keep],{**light('t',''),'_MASK':M}); 
nr,na=230,900; F=Z['fp'].reshape(nr,na,3)[::2,::3]; Fn=Z['fn'].reshape(nr,na,3)[::2,::3]; Fm=Z['fmask'].reshape(nr,na,4)[::2,::3]; a,b=F.shape[:2]; i=np.arange(a*b).reshape(a,b); r=np.roll(i,-1,1); q=np.stack([i[:-1],r[:-1],r[1:],i[:-1],r[1:],i[1:]],-1).reshape(-1,3)
pp=F.reshape(-1,3); t=pp[q[:50]]; 
if np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])[:,2].mean()<0: q=q[:,::-1]
t=P[idx[:2,:2].ravel()]; cm=Fm.reshape(-1,4).copy(); w=np.clip((260-pp[:,2])/120,0,1)*(cm[:,:3].mean(1)>.09); cm[:,:3]=cm[:,:3]*(1-w[:,None])+np.array([.019,.032,.020])*w[:,None]; cm[:,:3]=np.sqrt(np.clip(cm[:,:3],0,1)); g.mesh('terrain_far','M_Mountains',y(pp),y(Fn.reshape(-1,3)),None,q,{'_MASK':(np.clip(cm,0,1)*255).astype(np.uint8)}); g.write(RAW+'landscape.glb')
xs=GX[0,:,0]; ys=GX[:,0,1]; gx=np.arange(-256,257,2.); H=np.stack([np.interp(gx,xs,GX[k,:,2]) for k in range(N)]); H=np.stack([np.interp(gx,ys,H[:,k]) for k in range(len(gx))],1); (H*100).astype(np.int16).tofile(O+'height.bin'); print('height',H.shape)
# ---- scatter
out=bytearray(); ix={}
for f in sorted(glob.glob(D+'sc/SC_*.npy')):
    a=np.load(f); n=os.path.basename(f)[3:-4]
    if n in('Debris',): continue
    if n=='Trees_Far': a=a[np.hypot(a[:,0],a[:,1])<1450]
    m=np.zeros(len(a),[('p','<f4',3),('q','u1',4)]); m['p']=y(a[:,:3]); m['q'][:,0]=(a[:,3]/(2*np.pi)%1)*255; m['q'][:,1]=np.clip(a[:,5]/3.2*255,0,255); m['q'][:,2]=np.clip(a[:,4]/np.maximum(a[:,5],1e-3)/2*255,0,255); m['q'][:,3]=a[:,6]; ix[n]=[len(out),len(a)]; out+=m.tobytes()
open(O+'scatter.bin','wb').write(out); print('scatter',len(out)/1e6,ix)
# ---- collision + navigation proxy
g=GLB(); R=json.load(open('/mnt/user-data/uploads/HABITAT/06_Documentation/rooms.json')); B=[(-16.3,0,0,-6,8.5,7.2),(-6.3,0,0,18.5,13.3,3.9),(11,8,0,18.5,14.8,3.9),(-6.3,-2.2,3.6,21.3,8.3,7.8),(-6.3,8.3,3.9,11,13.3,7.8),(-18.9,-2.9,6.85,-6.3,8,7.3),(-19.4,-13.4,-6,21.4,8.7,0)]
for k,(a0,b0,c0,a1,b1,c1) in enumerate(B):
    v=np.array([[x,yy,z] for x in(a0,a1) for yy in(b0,b1) for z in(c0,c1)],float); q=np.array([[0,1,3],[0,3,2],[4,6,7],[4,7,5],[0,4,5],[0,5,1],[2,3,7],[2,7,6],[0,2,6],[0,6,4],[1,5,7],[1,7,3]]); g.mesh(f'COL_{k}','M_Collision',y(v),np.tile([0,1,0],(8,1)),None,q)
g.write(RAW+'collision.glb')
# ---- vegetation meshes
g=GLB()
for f in sorted(glob.glob(D+'veg/*.npz')):
    n=os.path.basename(f)[:-4]; z=np.load(f); p,nn,uv,m=z['p'],z['n'],z['uv'],z['m']
    for mid in np.unique(m):
        t=np.repeat(m==mid,3); pp,n2,u2=p[t],nn[t],uv[t].copy(); u2[:,1]=1-u2[:,1]; k=np.concatenate([np.round(pp*1000),np.round(n2*30),np.round(u2*1000)],1); _,fi,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); g.mesh(f'{n}__{["trunk","leaf"][mid]}',['bark','leaf'][mid],y(pp[fi]),y(n2[fi]),u2[fi],inv.reshape(-1,3))
g.write(RAW+'vegetation.glb')
# ---- atlases
def bleed(im):
    a=np.asarray(im.convert('RGBA'),np.float32)/255; c=a[...,:3]*a[...,3:]; w=a[...,3]; acc=c.copy(); aw=w.copy(); h=Image.fromarray; cur=np.concatenate([c,w[...,None]],-1); H_,W_=w.shape; res=a[...,:3].copy(); filled=w>.02; res=np.where(w[...,None]>.02,c/np.maximum(w[...,None],1e-3),0)
    for s in (2,4,8,16,32,64):
        sm=np.stack([np.asarray(Image.fromarray(cur[...,k]).resize((max(1,W_//s),max(1,H_//s)),Image.BOX).resize((W_,H_),Image.BILINEAR)) for k in range(4)],-1); ok=(sm[...,3]>1e-3)&~filled; res[ok]=(sm[...,:3]/np.maximum(sm[...,3:],1e-4))[ok]; filled|=ok
    return Image.fromarray((np.clip(np.concatenate([res,a[...,3:]],-1),0,1)*255).astype(np.uint8),'RGBA')
def atlas(name,W,H_,cells):
    A=np.zeros((H_,W,4),np.uint8); 
    for f,x,yy,w,h in cells: A[yy:yy+h,x:x+w]=np.asarray(bleed(Image.open(D+'veg/'+f+'.png').convert('RGBA').resize((w,h),Image.LANCZOS)))
    Image.fromarray(A,'RGBA').save(f'/home/claude/tex_tmp/{name}.png')
atlas('impostors',2048,2048,[('imp_fir_a',0,0,512,1024),('imp_fir_b',512,0,512,1024),('imp_fir_c',1024,0,512,1024),('imp_sap_a',1536,0,512,1024),('imp_sap_b',0,1024,512,1024),('imp_sap_c',512,1024,512,1024),('imp_jac',1024,1024,512,512),('imp_small',1024,1536,512,512),('imp_island',1536,1024,512,512),('imp_bare',1536,1536,512,512)])
atlas('ground',1024,1024,[('grass_0',0,0,512,256),('grass_1',512,0,512,256),('grass_dry',0,256,512,256),('flower',512,256,512,256),('shrub_a',0,512,512,512),('shrub_c',512,512,512,512)])
atlas('leaves',1024,1024,[('leaf_jac',0,0,512,512),('leaf_small',512,0,512,512),('leaf_island',0,512,512,512),('rooibos',512,512,512,512)])
json.dump(dict(max=MAX,scatter=ix,cards=json.load(open(D+'veg/cards.json')),rooms=R),open(O+'scene.json','w'))
