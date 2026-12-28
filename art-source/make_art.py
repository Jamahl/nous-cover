"""Rebuilds the three texture files used by the halftone artwork.

    pip install numpy opencv-python-headless
    python3 make_art.py        (needs gcc; takes a few minutes)

Results go to art-source/build/. Copy them over ../images/ if you want to use them,
then run `python3 make_art.py --offline` to refresh ../js/offline-art.js.
"""
import base64, os, subprocess, sys
import cv2, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); IMG = HERE + '/../images/'; OUT = HERE + '/build/'
os.makedirs(OUT, exist_ok=True)
if '--offline' in sys.argv:
    d = lambda f: 'data:image/webp;base64,' + base64.b64encode(open(IMG + f, 'rb').read()).decode()
    with open(HERE + '/../js/offline-art.js', 'w') as f:
        f.write('// Only loaded when index.html is opened straight from disk, where browsers block image files in WebGL.\n')
        f.write('window.OFFLINE_ART = {"wings.png":"%s","cloud.png":"%s","herald.png":"%s"};\n' % (d('wing-poses.webp'), d('clouds.webp'), d('hermes-halftone.webp')))
    sys.exit()

# 1. Sixteen poses of the wing, modelled and lit by rend.c, packed into one sheet
subprocess.run(['gcc', '-O2', '-o', OUT + 'rend', HERE + '/rend.c', '-lm'], check=True)
B = OUT
for i in range(16): subprocess.run([OUT + 'rend', 'wing', B + f'q{i}', f'{-1 + i * 2.2 / 15:.4f}', '1'], check=True)

S=np.zeros((1536,4096,2),'float32');S[...,0]=128
for i in range(16):
    g=cv2.imread(B+f'q{i}_g.pgm',0).astype('float32');a=cv2.imread(B+f'q{i}_a.pgm',0).astype('float32')
    ga=cv2.resize(g*a/255,(512,768),interpolation=cv2.INTER_AREA);al=cv2.resize(a,(512,768),interpolation=cv2.INTER_AREA)
    gg=np.where(al>1,ga*255/np.maximum(al,1),128).clip(0,255);gg=(gg*2.1-cv2.GaussianBlur(gg,(0,0),1.4)*1.1).clip(0,255)
    y,x=(i//8)*768,(i%8)*512;S[y:y+768,x:x+512]=np.dstack([gg,al])
S=S.astype('uint8');o=np.dstack([S[...,0]]*3+[S[...,1]]);cv2.imwrite(OUT+'wing-poses.webp',o,[cv2.IMWRITE_WEBP_QUALITY,80]);print(os.path.getsize(OUT+'wing-poses.webp'))
# cloud bank cut from the user's Hermes engraving
ink=cv2.imread(IMG+'hermes.webp',-1)[...,3]/255.
t=1-(.5*cv2.GaussianBlur(ink,(0,0),2.2)+.5*cv2.GaussianBlur(ink,(0,0),1.3));t=np.clip((t-.06)/.86,0,1)**1.35
d=cv2.GaussianBlur(ink,(0,0),5);f=(d>.10).astype('uint8');f=cv2.morphologyEx(f,cv2.MORPH_OPEN,cv2.getStructuringElement(2,(31,31)));f=cv2.morphologyEx(f,cv2.MORPH_CLOSE,cv2.getStructuringElement(2,(25,25)))
cc,_=cv2.findContours(f,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);F=np.zeros_like(f);cv2.drawContours(F,[max(cc,key=cv2.contourArea)],-1,1,-1);F=cv2.erode(F,cv2.getStructuringElement(2,(13,13)))
P=np.array([[0,840],[44,832],[95,822],[150,824],[196,832],[222,850],[234,872],[262,868],[286,884],[299,910],[298,938],[330,936],[352,950],[372,984],[386,980],[390,958],[412,940],[450,928],[492,926],[530,936],[556,958],[580,978],[612,974],[640,986],[672,1012],[692,1046],[694,1200],[0,1200]])
m=np.zeros(ink.shape,'uint8');cv2.fillPoly(m,[P],255);m=((cv2.GaussianBlur(m,(0,0),5)>128)&(F>0)).astype('float32');m=cv2.GaussianBlur(m,(0,0),1.6)
c=t[815:1175,15:700];cm=m[815:1175,15:700]
fx=np.clip((685-np.arange(685))/46.,0,1);cm=cm*(fx*fx*(3-2*fx))[None];c=np.pad(c,70);cm=np.pad(cm,70)
W,H=2600,900;T=np.zeros((H,W),'float32');A=np.zeros((H,W),'float32');rng=np.random.default_rng(11)
def stamp(x,y,s,fl,b):
    q=cv2.resize(c,None,fx=s,fy=s,interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_CUBIC);k=cv2.resize(cm,None,fx=s,fy=s)
    if fl:q=q[:,::-1];k=k[:,::-1]
    h,w=q.shape;fy=np.clip((np.linspace(0,1,h)[:,None]-.14)/.72,0,1);q=q*b*(1-.55*np.clip((fy-.55)/.45,0,1))
    x0,y0=int(x-w/2),int(y-h*.45);X0,Y0=max(x0,0),max(y0,0);X1,Y1=min(x0+w,W),min(y0+h,H)
    if X1<=X0 or Y1<=Y0:return
    q=q[Y0-y0:Y1-y0,X0-x0:X1-x0];k=k[Y0-y0:Y1-y0,X0-x0:X1-x0]
    d=cv2.GaussianBlur(k,(0,0),14)*.75;R=T[Y0:Y1,X0:X1];R*=1-d;R[:]=R*(1-k)+q*k;A[Y0:Y1,X0:X1]=np.maximum(A[Y0:Y1,X0:X1],k)
for y,s,b,n in((175,.40,.50,13),(240,.60,.64,11),(335,.86,.80,9),(470,1.25,.92,7),(660,1.8,1.,5)):
    for i in range(n): stamp((i+.5+rng.uniform(-.28,.28))*W/n,y+rng.uniform(-38,38),s*rng.uniform(.85,1.2),rng.random()<.5,b*rng.uniform(.85,1.))
fill=np.clip((np.arange(H)[:,None]-430)/120,0,1);A=np.maximum(A,fill)
o=np.dstack([(T*255).clip(0,255)]*3+[A*255]).astype('uint8');cv2.imwrite(OUT+'clouds.webp',o,[cv2.IMWRITE_WEBP_QUALITY,82]);print(os.path.getsize(OUT+'clouds.webp'))
# 3. Grey tones of the Hermes portrait, for the note and artwork option 2
a=cv2.imread(IMG+'hermes.webp',-1);ink=a[...,3]/255.
d=cv2.GaussianBlur(ink,(0,0),5);m=(d>.10).astype('uint8');m=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(2,(31,31)));m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,cv2.getStructuringElement(2,(25,25)))
n,l,st,_=cv2.connectedComponentsWithStats(m);b=(l==1+np.argmax(st[1:,4])).astype('uint8')
c,_=cv2.findContours(b,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);z=np.zeros_like(b);cv2.drawContours(z,c,-1,1,-1);cv2.fillPoly(z,[np.array([[815,560],[934,562],[933,590],[938,625],[945,655],[936,672],[912,676],[905,692],[900,715],[830,715]])],1)
z=cv2.erode(z,cv2.getStructuringElement(2,(17,17)));z=cv2.GaussianBlur(z.astype('float32'),(0,0),2.5)
t=1-cv2.GaussianBlur(ink,(0,0),2.4);t2=1-cv2.GaussianBlur(ink,(0,0),1.7);t=np.clip((.6*t+.4*t2+.02)/.92,0,1)**1.12
bg=np.clip(cv2.GaussianBlur(ink,(0,0),1.6)*2.2,0,1)*.7
zd=cv2.dilate((z>.02).astype('uint8'),cv2.getStructuringElement(2,(23,23)));bg*=1-cv2.GaussianBlur(zd.astype('float32'),(0,0),3)
o=((t*z+bg*(1-z))*255).astype('uint8');cv2.imwrite(OUT+'hermes-halftone.webp',o,[cv2.IMWRITE_WEBP_QUALITY,86])
