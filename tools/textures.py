"""Build web textures: colour (ETC1S KTX2) + normal.xyz/roughness.a, terrain texture arrays, generated stones, thumbnails."""
import numpy as np, subprocess, os, sys, json
from PIL import Image
S='/home/claude/src_tex/'; O='/home/claude/web/public/textures/'; W='/home/claude/tex_tmp/'; os.makedirs(O,exist_ok=True); os.makedirs(W,exist_ok=True); os.makedirs('/home/claude/web/public/icons',exist_ok=True)
env=dict(os.environ,LD_LIBRARY_PATH='/home/claude/ktx/usr/lib'); TK='/home/claude/ktx/usr/bin/toktx'
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,None)**(1/2.4)-.055)
def load(f,n,m='RGB'): return np.asarray(Image.open(f).convert(m).resize((n,n),Image.LANCZOS),np.float32)/255
def l16(f,n):
    im=Image.open(f); a=np.asarray(im,np.float32); a=a/65535 if im.mode.startswith('I') else a/255
    if a.ndim==3: a=a[...,0]
    return np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).resize((n,n),Image.LANCZOS),np.float32)/255
def save(a,f): Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(f); return f
def ktx(out,files,srgb_,layers=0,q=160): 
    c=[TK,'--t2','--encode','etc1s','--clevel','1','--qlevel',str(q),'--genmipmap','--assign_oetf','srgb' if srgb_ else 'linear','--assign_primaries','bt709' if srgb_ else 'none','--threads','2']+(['--layers',str(layers)] if layers else [])+[O+out]+files
    r=subprocess.run(c,env=env,capture_output=True,text=True); print(out,os.path.getsize(O+out)//1024 if r.returncode==0 else r.stderr[-300:],flush=True)
def sat(a,s): 
    l=(a*[.2126,.7152,.0722]).sum(-1,keepdims=True); return l+(a-l)*s
def color(name,src,n,s=1,flat=None):
    a=sat(lin(load(S+src+'_diffuse.jpg',n)),s)
    if flat: g=a.mean(-1,keepdims=True); g=flat[0]+(np.clip((g-np.percentile(g,2))/(np.percentile(g,98)-np.percentile(g,2)),0,1))*(flat[1]-flat[0]); a=np.repeat(g,3,-1); a=a/1.1
    return a
def nr(src,n):
    return np.concatenate([load(S+src+'_nor_gl.jpg',n),load(S+src+'_rough.jpg',n,'L')[...,None]],-1)
# name: source, colour size, normal size, saturation, flat range
SETS={'concrete':('concrete_wall_009',2048,1024,.5,None),'concretedark':('smooth_concrete_floor',1024,1024,0,None),'stone':('castle_wall_slates',2048,2048,.75,None),'travertine':('marble_01',2048,1024,.7,None),
 'oakfloor':('laminate_floor_02',2048,1024,.85,None),'walnut':('walnut_veneer',2048,1024,.8,None),'oak':('oak_veneer_01',1024,1024,.75,None),'linen':('rough_linen',1024,1024,0,(.84,1.08)),
 'leather':('brown_leather',1024,1024,1,None),'plaster':('grey_plaster_03',1024,1024,0,(.95,1.02)),'gravel':('gravel_floor_02',1024,1024,.4,None),'limestone':('stone_tile_wall',1024,1024,.3,None)}
only=sys.argv[1:] 
thumbs={}
for k,(src,cn,nn,s,fl) in SETS.items():
    a=color(k,src,cn,s,fl); thumbs[k]=a
    if k=='stone': a=np.minimum(a,np.array([.34,.31,.27]))      # tame white stones (x1.25 tint applied in the material)
    ktx(k+'_c.ktx2',[save(srgb(a),W+k+'_c.png')],True); ktx(k+'_n.ktx2',[save(nr(src,nn),W+k+'_n.png')],False,q=200)
# ---- generated stones (tileable)
rng=np.random.default_rng(8)
def tn(n,f,seed):
    g=np.random.default_rng(seed).random((f,f)); x=np.arange(n)/n*f; i=x.astype(int); u=x-i; u=u*u*u*(u*(u*6-15)+10); a=lambda p,q:g[np.ix_((i+p)%f,(i+q)%f)]; U=u[None,:];V=u[:,None]; return (a(0,0)*(1-U)+a(0,1)*U)*(1-V)+(a(1,0)*(1-U)+a(1,1)*U)*V
def fb(n,f,seed,o=7): return sum(tn(n,f*2**i,seed+i)*.5**i for i in range(o))/sum(.5**i for i in range(o))
def warp(a,dx,dy,k): n=a.shape[0]; y,x=np.mgrid[0:n,0:n]; return a[(y+(dy*k*n)).astype(int)%n,(x+(dx*k*n)).astype(int)%n]
n=1024
def veined(base,vein,w,seed,cloud=.06):
    v=warp(fb(n,3,seed),fb(n,3,seed+20)-.5,fb(n,3,seed+40)-.5,.35); m=np.clip(1-np.abs(v-.5)/w,0,1)**1.5*np.clip(fb(n,4,seed+60)*2.6-.75,0,1); v2=warp(fb(n,6,seed+5),fb(n,4,seed+25)-.5,fb(n,4,seed+45)-.5,.3); m=np.maximum(m,np.clip(1-np.abs(v2-.5)/(w*.5),0,1)*.4); c=(1-cloud*(fb(n,4,seed+80)-.5)*4)[...,None]; return (np.array(base)*(1-m[...,None])+np.array(vein)*m[...,None])*c
def granite(): g=fb(n,8,300,6); s=rng.random((n,n)); s=np.asarray(Image.fromarray((s*255).astype(np.uint8)).resize((n//2,n//2)).resize((n,n),Image.BILINEAR))/255; a=.012+.02*np.clip(g-.45,0,1)+np.where(s>.80,.06*(s-.75)*4,0); return np.repeat(a[...,None],3,-1)*[1,1,1.05]
def quartz(): s=rng.random((n,n)); return np.repeat((.36+.03*(s-.5)+.05*(fb(n,5,400)-.5))[...,None],3,-1)*[1,.99,.97]
GEN={'marble':veined((.80,.78,.74),(.34,.31,.28),.035,10),'marblewarm':veined((.70,.65,.57),(.40,.31,.22),.045,110),'granite':granite(),'quartz':quartz()}
for k,a in GEN.items(): thumbs[k]=a; ktx(k+'_c.ktx2',[save(srgb(a),W+k+'_c.png')],True)
# ---- terrain arrays: 0 grass 1 dry 2 litter 3 soil 4 rock 5 gravel 6 autumn leaves 7 snow
T=[('leafy_grass',.85,(.62,.70,.40),.62),('withered_grass',.9,(.74,.66,.44),.62),('forest_leaves_02',.8,(.80,.74,.60),.75),('forest_ground_04',1,(.9,.85,.78),.75),('rock_face_03',.45,(.80,.80,.80),.95),('gravel_floor_02',.6,(.80,.74,.66),.85),('leaves_forest_ground',1,(1,.95,.85),.9),('snow_02',.5,(1,1,1),1.1)]
fc=[save(srgb(sat(lin(load(S+t[0]+'_diffuse.jpg',1024)),t[1])*t[2]*t[3]),f'{W}t{i}_c.png') for i,t in enumerate(T)]; fn=[save(nr(t[0],1024),f'{W}t{i}_n.png') for i,t in enumerate(T)]
ktx('terrain_c.ktx2',fc,True,8); ktx('terrain_n.ktx2',fn,False,8)
for f in fc: os.path.getsize(f)
# ---- plants / props
A=S+'a/'
def rgba(d,al,n): c=load(d,n); return np.concatenate([c,l16(al,n)[...,None]],-1)
P={'twig':rgba(A+'fir_tree_01_twig_diff_1k.png',A+'fir_tree_01_twig_alpha_1k.png',1024),'sapling':rgba(A+'fir_sapling_medium_twigs_diff_1k.png',A+'fir_sapling_medium_twigs_alpha_1k.png',1024),'plant1':rgba(A+'potted_plant_01_leaves_diff_1k.png',A+'potted_plant_01_leaves_alpha_1k.png',512),'plant2':rgba(A+'potted_plant_02_leaves_diff_1k.png',A+'potted_plant_02_leaves_alpha_1k.png',512),'fern':rgba(A+'fern_02_diff_1k.jpg',A+'fern_02_alpha_1k.png',512),
 'bark':load(A+'fir_tree_01_bark_diff_1k.png',512),'bark2':load(A+'jacaranda_tree_trunk_diff_1k.png',512),'rock':load(A+'rock_moss_set_01_diff_1k.jpg',1024),'lounge':load(A+'mid_century_lounge_chair_diff_1k.jpg',512),'bowl':load(A+'wooden_bowl_01_diff_1k.jpg',256),'pot1':load(A+'potted_plant_01_pot_diff_1k.png',256),'pot2':load(A+'potted_plant_02_pot_diff_1k.png',256),'barkS':load(A+'fir_sapling_medium_branches_diff_1k.png',256),'bark3':load(A+'tree_small_02_diff_1k.jpg',512),'bark4':load(A+'island_tree_02_diff_1k.jpg',512)}
for k,a in P.items(): ktx(k+'.ktx2',[save(a,W+k+'.png')],True)
np.savez(W+'thumbs.npz',**{k:v[:512,:512] for k,v in thumbs.items()})
