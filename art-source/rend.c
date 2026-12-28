// rend.c — parametric-surface rasteriser (z-buffer, shadow map, SSAO) for the
// "Herald's Staff" artwork layers.  Original geometry, no third-party assets.
// usage: rend <scene> <out_prefix> [pose]
//   scenes: body | wing | env | mount | cloud
// writes <out>_g.pgm (grey, 255 = light) and <out>_a.pgm (coverage) at SS x size.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define PI 3.14159265358979
typedef struct{double x,y,z;}V;
static V v3(double x,double y,double z){V r={x,y,z};return r;}
static V add(V a,V b){return v3(a.x+b.x,a.y+b.y,a.z+b.z);}
static V sub(V a,V b){return v3(a.x-b.x,a.y-b.y,a.z-b.z);}
static V mul(V a,double s){return v3(a.x*s,a.y*s,a.z*s);}
static double dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static V cross(V a,V b){return v3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static V norm(V a){double l=sqrt(dot(a,a));return l>1e-12?mul(a,1/l):v3(0,0,1);}
static double clampd(double x,double a,double b){return x<a?a:x>b?b:x;}
static double sstep(double a,double b,double x){double t=clampd((x-a)/(b-a),0,1);return t*t*(3-2*t);}
static double mixd(double a,double b,double t){return a+(b-a)*t;}
static double fract(double x){return x-floor(x);}
// ---------- noise
static unsigned hsh(int x,int y,int z){unsigned h=(unsigned)x*374761393u+(unsigned)y*668265263u+(unsigned)z*2147483647u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
static double rnd(int x,int y,int z){return (hsh(x,y,z)&0xffffff)/16777216.0;}
static double vnoise(double x,double y){int xi=(int)floor(x),yi=(int)floor(y);double fx=x-xi,fy=y-yi;fx=fx*fx*fx*(fx*(fx*6-15)+10);fy=fy*fy*fy*(fy*(fy*6-15)+10);
  double a=rnd(xi,yi,7),b=rnd(xi+1,yi,7),c=rnd(xi,yi+1,7),d=rnd(xi+1,yi+1,7);return mixd(mixd(a,b,fx),mixd(c,d,fx),fy)*2-1;}
static double fbm(double x,double y,int o){double s=0,a=.5;for(int i=0;i<o;i++){s+=a*vnoise(x,y);double nx=x*1.6+y*1.2,ny=-x*1.2+y*1.6;x=nx+11.3;y=ny-4.7;a*=.5;}return s;}
static double ridged(double x,double y,int o){double s=0,a=.5,w=1;for(int i=0;i<o;i++){double n=1-fabs(vnoise(x,y));n*=n;n*=w;w=clampd(n*2.2,0,1);s+=a*n;double nx=x*1.62+y*1.18,ny=-x*1.18+y*1.62;x=nx+7.1;y=ny+3.3;a*=.5;}return s;}
static double worley(double x,double y){int xi=(int)floor(x),yi=(int)floor(y);double m=9;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){double px=xi+i+rnd(xi+i,yi+j,1),py=yi+j+rnd(xi+i,yi+j,2);double d=(px-x)*(px-x)+(py-y)*(py-y);if(d<m)m=d;}return m;}
// ---------- targets
typedef struct{int W,H,full,persp;float*z,*n,*al,*p;V eye,r,u,f;double scale,foc,cx,cy;}T;
static T*mk(int W,int H,int full){T*t=calloc(1,sizeof(T));t->W=W;t->H=H;t->full=full;t->z=malloc(sizeof(float)*W*H);for(int i=0;i<W*H;i++)t->z[i]=1e30f;
  if(full){t->n=calloc(W*H*3,4);t->al=calloc(W*H,4);t->p=calloc(W*H*3,4);}t->cx=W/2.;t->cy=H/2.;return t;}
static int proj(T*t,V P,double*s){V d=sub(P,t->eye);double x=dot(d,t->r),y=dot(d,t->u),z=dot(d,t->f);
  if(t->persp){if(z<0.05)return 0;s[0]=t->cx+t->foc*x/z;s[1]=t->cy-t->foc*y/z;}else{s[0]=t->cx+x*t->scale;s[1]=t->cy-y*t->scale;}s[2]=z;return 1;}
typedef struct{V P,N;float al;}Vx;
static void tri(T*t,Vx*a,Vx*b,Vx*c){double A[3],B[3],C[3];if(!proj(t,a->P,A)||!proj(t,b->P,B)||!proj(t,c->P,C))return;
  double mnx=fmin(A[0],fmin(B[0],C[0])),mxx=fmax(A[0],fmax(B[0],C[0])),mny=fmin(A[1],fmin(B[1],C[1])),mxy=fmax(A[1],fmax(B[1],C[1]));
  int x0=(int)floor(mnx),x1=(int)ceil(mxx),y0=(int)floor(mny),y1=(int)ceil(mxy);if(x1<0||y1<0||x0>=t->W||y0>=t->H)return;if(x1-x0>400||y1-y0>400)return;
  if(x0<0)x0=0;if(y0<0)y0=0;if(x1>=t->W)x1=t->W-1;if(y1>=t->H)y1=t->H-1;
  double den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);if(fabs(den)<1e-12)return;den=1/den;
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){double px=x+.5,py=y+.5;double w0=((B[1]-C[1])*(px-C[0])+(C[0]-B[0])*(py-C[1]))*den,w1=((C[1]-A[1])*(px-C[0])+(A[0]-C[0])*(py-C[1]))*den,w2=1-w0-w1;
    if(w0<-1e-4||w1<-1e-4||w2<-1e-4)continue;double z=w0*A[2]+w1*B[2]+w2*C[2];int i=y*t->W+x;if(z>=t->z[i])continue;t->z[i]=(float)z;
    if(t->full){V n=add(add(mul(a->N,w0),mul(b->N,w1)),mul(c->N,w2));V p=add(add(mul(a->P,w0),mul(b->P,w1)),mul(c->P,w2));
      t->n[i*3]=n.x;t->n[i*3+1]=n.y;t->n[i*3+2]=n.z;t->p[i*3]=p.x;t->p[i*3+1]=p.y;t->p[i*3+2]=p.z;t->al[i]=w0*a->al+w1*b->al+w2*c->al;}}}
static T*TG[2];static int NT=0;
typedef V(*SF)(double u,double v,void*c,double*al);
static void grid(SF f,void*c,int nu,int nv){int W=nu+1;Vx*g=malloc(sizeof(Vx)*(nu+1)*(nv+1));
  for(int j=0;j<=nv;j++)for(int i=0;i<=nu;i++){double al=1;g[j*W+i].P=f(i/(double)nu,j/(double)nv,c,&al);g[j*W+i].al=(float)al;}
  for(int j=0;j<=nv;j++)for(int i=0;i<=nu;i++){int i0=i?i-1:i,i1=i<nu?i+1:i,j0=j?j-1:j,j1=j<nv?j+1:j;
    g[j*W+i].N=norm(cross(sub(g[j*W+i1].P,g[j*W+i0].P),sub(g[j1*W+i].P,g[j0*W+i].P)));}
  for(int k=0;k<NT;k++)for(int j=0;j<nv;j++)for(int i=0;i<nu;i++){Vx*a=&g[j*W+i],*b=a+1,*d=&g[(j+1)*W+i],*e=d+1;
    if(a->al<0||b->al<0||d->al<0||e->al<0)continue;tri(TG[k],a,b,e);tri(TG[k],a,e,d);}
  free(g);}
// ---------- shading
static V LD;static double AMB=.34,DIF=.80,AOR=14,AOZ=.05,HAZE=0;
static void shade(T*t,T*s,const char*out){int W=t->W,H=t->H;unsigned char*g=malloc(W*H),*a=malloc(W*H);
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){int i=y*W+x;if(t->z[i]>1e29){g[i]=255;a[i]=0;continue;}a[i]=255;
    V n=norm(v3(t->n[i*3],t->n[i*3+1],t->n[i*3+2]));V P=v3(t->p[i*3],t->p[i*3+1],t->p[i*3+2]);
    V vd=t->persp?norm(sub(t->eye,P)):mul(t->f,-1);if(dot(n,vd)<0)n=mul(n,-1);
    double dif=fmax(0,dot(n,LD));double sh=1;
    if(s){double q[3];proj(s,add(P,mul(n,0.004)),q);double acc=0;int cnt=0;for(int dy=-2;dy<=2;dy++)for(int dx=-2;dx<=2;dx++){int sx=(int)(q[0]+dx*1.3),sy=(int)(q[1]+dy*1.3);if(sx<0||sy<0||sx>=s->W||sy>=s->H){acc+=1;cnt++;continue;}acc+=(s->z[sy*s->W+sx]>q[2]-0.006)?1:0;cnt++;}sh=acc/cnt;}
    double oc=0;int k=0;double zz=t->z[i];double zs=t->persp?zz*AOZ:AOZ;
    for(int j=0;j<16;j++){double an=j*2.39996+ (hsh(x,y,3)&255)*.0245,rr=AOR*sqrt((j+.5)/16.);int sx=x+(int)(cos(an)*rr),sy=y+(int)(sin(an)*rr);if(sx<0||sy<0||sx>=W||sy>=H)continue;k++;
      double zn=t->z[sy*W+sx];double d=zz-zn;if(d>zs*.08&&d<zs*4)oc+=sstep(zs*.08,zs,d)*(1-sstep(zs*2,zs*4,d));}
    double ao=k?1-clampd(oc/k*1.7,0,1):1;
    double hl=pow(fmax(0,dot(n,norm(add(LD,vd)))),28)*.25*sh;
    double c=t->al[i]*(AMB*(.35+.65*ao)+DIF*dif*(.25+.75*sh)*(.6+.4*ao))+hl;
    if(HAZE>0){double hz=1-exp(-fmax(0,zz-3)*HAZE);hz*=sstep(1.6,-0.1,P.y);c=mixd(c,.93,clampd(hz,0,1));}
    g[i]=(unsigned char)(clampd(c,0,1)*255+.5);}
  char fn[256];sprintf(fn,"%s_g.pgm",out);FILE*f=fopen(fn,"wb");fprintf(f,"P5\n%d %d\n255\n",W,H);fwrite(g,1,W*H,f);fclose(f);
  sprintf(fn,"%s_a.pgm",out);f=fopen(fn,"wb");fprintf(f,"P5\n%d %d\n255\n",W,H);fwrite(a,1,W*H,f);fclose(f);}
static void ortho(T*t,V eye,V f,V upv,double scale){t->persp=0;t->eye=eye;t->f=norm(f);t->r=norm(cross(t->f,upv));t->u=cross(t->r,t->f);t->scale=scale;}
static T*lightT(V c,double rad,int res){T*s=mk(res,res,0);V f=mul(LD,-1);ortho(s,add(c,mul(LD,20)),f,fabs(LD.y)>.9?v3(1,0,0):v3(0,1,0),res/(2*rad));return s;}

// ================= STAFF
static double sprof(double y){double r;
  if(y<-1.5)r=0.031*(y+1.64)/0.14; else r=0.031+0.003*(y+1.5);
  double rings[]={-1.47,-1.43,0.985,1.03};for(int i=0;i<4;i++)r+=0.016*exp(-pow((y-rings[i])/0.012,2));
  if(y>0.99&&y<1.07)r=fmax(r,0.05-0.3*fabs(y-1.03)*fabs(y-1.03)*20);
  double R=0.1,cy=1.17;if(fabs(y-cy)<R)r=fmax(r,sqrt(R*R-(y-cy)*(y-cy)));
  if(y>cy+R*0.92){double t=(y-(cy+R*.92))/(1.40-(cy+R*.92));r=fmax(0.001,0.036*(1-t)*(1-t)+0.012*exp(-pow((t-.35)/.08,2)));}
  return fmax(r,0.0008);}
static V staff(double u,double v,void*c,double*al){double y=mixd(-1.64,1.40,u),r=sprof(y),th=2*PI*v;
  double gr=pow(.5+.5*cos(6*th+34*y),6);if(y>1.0)gr=pow(.5+.5*cos(10*th),8)*(fabs(y-1.17)<.1?.6:0);
  *al=.9*(1-.33*gr);r*=1-.05*gr;return v3(r*sin(th),y,r*cos(th));}
// ================= SNAKE
#define SN 2400
typedef struct{V C[SN+1],T[SN+1],N[SN+1],B[SN+1];double S[SN+1],len;int k;}Snake;
static V bez(V a,V b,V c,V d,double t){double s=1-t;return add(add(mul(a,s*s*s),mul(b,3*s*s*t)),add(mul(c,3*s*t*t),mul(d,t*t*t)));}
static V helix(int k,double q){double y=-1.40+2.0*q;double ph=PI*k-2*PI*2.25*pow(q,.92)+PI;double A=0.05+0.22*pow(sstep(-1.5,0.45,y),1.15);return v3(A*sin(ph),y,A*cos(ph));}
static void mksnake(Snake*s,int k){s->k=k;static V raw[4001];int n=4000;double sx=helix(k,1).x>0?1:-1;
  V h1=helix(k,1),ht=norm(sub(helix(k,1),helix(k,.995)));
  V M=v3(sx*0.37,0.80,0.07),E=v3(sx*0.105,0.895,0.10);
  for(int i=0;i<=n;i++){double t=i/(double)n;V p;
    if(t<.80)p=helix(k,t/.80);
    else if(t<.90){double q=(t-.80)/.10;p=bez(h1,add(h1,mul(ht,.10)),sub(M,v3(sx*.02,.10,0)),M,q);}
    else{double q=(t-.90)/.10;p=bez(M,add(M,v3(sx*.02,.10,0.01)),add(E,v3(sx*.16,.045,0)),E,q);}
    raw[i]=p;}
  static double cs[4001];cs[0]=0;for(int i=1;i<=n;i++){V d=sub(raw[i],raw[i-1]);cs[i]=cs[i-1]+sqrt(dot(d,d));}
  s->len=cs[n];int j=0;for(int i=0;i<=SN;i++){double L=s->len*i/SN;while(j<n-1&&cs[j+1]<L)j++;double f=(L-cs[j])/fmax(1e-9,cs[j+1]-cs[j]);s->C[i]=add(raw[j],mul(sub(raw[j+1],raw[j]),f));s->S[i]=L;}
  V pn=v3(0,0,1);for(int i=0;i<=SN;i++){int a=i?i-1:0,b=i<SN?i+1:SN;s->T[i]=norm(sub(s->C[b],s->C[a]));
    V rad=norm(v3(s->C[i].x,0,s->C[i].z));double w=sstep(s->len-.42,s->len-.20,s->S[i]);V ref=norm(add(mul(rad,1-w),mul(v3(0,.75,.66),w)));
    V nn=sub(ref,mul(s->T[i],dot(ref,s->T[i])));if(dot(nn,nn)<1e-3)nn=sub(pn,mul(s->T[i],dot(pn,s->T[i])));s->N[i]=norm(nn);pn=s->N[i];s->B[i]=cross(s->T[i],s->N[i]);}}
static V snake(double u,double v,void*c,double*al){Snake*s=c;double fi=u*SN;int i=(int)fi;if(i>=SN)i=SN-1;double f=fi-i;
  V C=add(mul(s->C[i],1-f),mul(s->C[i+1],f)),N=norm(add(mul(s->N[i],1-f),mul(s->N[i+1],f))),B=norm(add(mul(s->B[i],1-f),mul(s->B[i+1],f)));
  double S=u*s->len,th=(v-.5)*2*PI; // th=0 back
  double r0=0.05,r=r0*(0.10+0.90*pow(sstep(0,.9,S),.6));double hl=0.17,w=(s->len-S)/hl;double rs=r,rv=r;
  if(w<1.25){double ww=clampd(w,0,1);double nose=sqrt(clampd(1-pow(1-fmin(ww/.42,1),2),0,1));double bul=exp(-pow((ww-.58)/.30,2));
    double neck=1-.14*exp(-pow((w-1.05)/.14,2));rs=r0*(1+.62*bul)*nose*neck*(0.50+0.50*sstep(0,.45,ww));rv=r0*(.90+.10*bul)*nose*neck*(0.40+0.60*sstep(0,.5,ww));}
  double su=S/0.021,sv=v*14;double d1=su+sv,d2=su-sv;double t1=fabs(fract(d1)-.5)*2,t2=fabs(fract(d2)-.5)*2;double e=fmax(t1,t2);
  double back=sstep(2.05,1.55,fabs(th)); // 1 on back
  double belly=1-back;double bl=fabs(fract(S/0.03)-.5)*2;
  double edge=mixd(sstep(.86,.97,bl)*.8,sstep(.80,.96,e),back);
  double blot=sstep(.15,.5,sin(S/0.085*PI)*cos(th*1.0))*back;
  double a=mixd(.97,mixd(.66,.24,blot),back);a*=1-.5*edge;
  double bump=1-.07*edge*back-.035*edge*belly;
  if(w<1.0){ // eye + mouth line + nostril
    double ex=(w-.50)*hl,ey=(fabs(th)-1.02)*r0*1.25;double d=sqrt(ex*ex+ey*ey);if(d<.021)a=d<.0125?.03:1.0;
    if(w<.47&&fabs(fabs(th)-1.72)<.085)a=.06; a=mixd(a,a*.8+.15,sstep(.3,.0,w));}
  V P=add(C,add(mul(N,cos(th)*rv*bump),mul(B,sin(th)*rs*bump)));*al=a;return P;}
// forked tongue
typedef struct{V o,d,s;double l;}Tng;
static V tongue(double u,double v,void*c,double*al){Tng*t=c;double w=0.007*(1-u*.5);double fk=u>.55?(u-.55)*.07*(v>.5?1:-1)*(fabs(v-.5)*2>.12?1:0):0;
  if(u>.55&&fabs(v-.5)<.06){*al=-1;return t->o;}*al=.12;return add(add(t->o,mul(t->d,u*t->l)),mul(t->s,(v-.5)*2*w+fk));}
// ================= FEATHER / WING
typedef struct{V B,D,S,N;double L,W,bend,camber,tilt,al,tip,z,sharp;}Fe;
static V feather(double u,double v,void*c,double*al){Fe*f=c;double vv=v*2-1;
  double sh=pow(sin(PI*pow(u,.52)),f->sharp)*(1-.25*pow(u,6));if(u<.07)sh*=.25+.75*u/.07;if(sh<0.02)sh=0.02;
  double w=f->W*sh;V cl=add(f->B,add(mul(f->D,f->L*u),mul(f->S,f->L*f->bend*u*u)));
  double z=f->z+f->camber*(1-vv*vv)*w-f->tilt*vv*w+0.012*u*f->L;
  V P=add(cl,add(mul(f->S,vv*w),mul(f->N,z)));
  double bar=.5+.5*sin(2*PI*(u*f->L*95-fabs(vv)*w*70));
  double a=f->al*(1-.16*bar*bar);
  a*=mixd(1,f->tip,sstep(.50,.98,u));
  double rach=fabs(vv)*w; if(rach<0.0035*(1.15-u))a=1.0;else if(rach<0.0075*(1.15-u))a*=.55;
  a*=mixd(1,.50,sstep(.80,1.0,fabs(vv)));
  // barb splits
  double sp=rnd((int)(u*37)+(int)(f->L*9173),(int)(f->W*77131),vv>0?5:6);(void)sp;
  *al=a;return P;}
static double POSE=0,MIR=1;static V WROOT;static double WS=1;
static V wedge(double s){ // leading edge (wing-local, right wing)
  V A=v3(0,0,0),B=v3(.22,.34,0),C=v3(.58,.30,0),D=v3(.90,.66,0);V p=bez(A,B,C,D,s);
  double a=POSE*(8+17*s)*PI/180;double ca=cos(a),sa=sin(a);return v3(MIR*(p.x*ca-p.y*sa),p.x*sa+p.y*ca,0);}
static double wang(double s){ // feather direction angle (deg)
  double a=s<.5?mixd(-86,-56,pow(s/.5,1.0)):mixd(-56,34,pow((s-.5)/.5,1.25));return a+POSE*(8+17*s)*(1-.18*POSE);}
static void addfeather(double s,double L,double W,double z,double al,double tip,double bend,double sharp,double jit){Fe f;V e=wedge(s);
  double a=(wang(s)+jit)*PI/180;f.D=v3(MIR*cos(a),sin(a),0);f.S=v3(MIR*sin(a),-cos(a),0);f.N=v3(0,0,1);
  f.B=add(WROOT,mul(sub(e,mul(f.D,0.02)),WS));f.L=L*WS;f.W=W*WS;f.bend=bend;f.camber=.34;f.tilt=.42;f.al=al;f.tip=tip;f.z=z*WS;f.sharp=sharp;
  int nu=(int)(f.L*1500)+40,nv=(int)(f.W*2*1500)+16;grid(feather,&f,nu,nv);}
static V armtube(double u,double v,void*c,double*al){double s=u*1.02;V e=wedge(fmin(s,1)),e2=wedge(fmin(s+.01,1));V t=norm(sub(e2,e));V n=v3(-t.y,t.x,0);double r=mixd(.048,.014,pow(u,.8));double th=2*PI*v;
  *al=.95;V p=add(e,add(mul(n,cos(th)*r+r*.55),mul(v3(0,0,1),sin(th)*r*.9+.085)));return add(WROOT,mul(p,WS));}
static void wing(void){
  // flight feathers: outer primaries furthest back, each inner one overlaps
  int np=11,ns=13;
  for(int i=0;i<np;i++){double q=i/(double)(np-1);double s=mixd(1.0,.53,q);double L=mixd(.50,.70,sin(PI*pow(q,.7)*.80))*(q>.8?mixd(1,.92,(q-.8)/.2):1);
    addfeather(s,L,mixd(.064,.088,q),0.000+i*.0045,.93,.72,-.10+.04*q,.56,(rnd(i,3,9)-.5)*2);}
  for(int i=0;i<ns;i++){double q=i/(double)(ns-1);double s=mixd(.49,.035,q);double L=mixd(.60,.40,pow(q,1.2));
    addfeather(s,L,.088,0.05+i*.0045,.95,.80,-.08-.10*q,.60,(rnd(i,4,9)-.5)*2);}
  // greater coverts
  int nc=25;for(int i=0;i<nc;i++){double q=i/(double)(nc-1);double s=mixd(.985,.03,q);double fl=s>.5?mixd(.50,.70,sin(PI*pow((1-s)/.47,.7)*.80)):mixd(.60,.40,(0.49-s)/.455);
    addfeather(s,fl*.47,.062,0.125+i*.002,.98,.90,-.10,.55,(rnd(i,5,9)-.5)*5);}
  int nm=30;for(int i=0;i<nm;i++){double q=i/(double)(nm-1);double s=mixd(.975,.03,q);
    addfeather(s,mixd(.19,.23,sin(PI*q))*1.0,.046,0.165+i*.0015,.99,.94,-.12,.52,(rnd(i,6,9)-.5)*7);}
  // lesser coverts: three rows of small scale-like feathers
  for(int rw=0;rw<3;rw++){int nl=34+rw*6;for(int i=0;i<nl;i++){double q=(i+.5*(rw&1))/(double)(nl-1);double s=mixd(.965,.02,q);
    addfeather(s,(.135-.033*rw)*mixd(.8,1.1,sin(PI*q)),.030-.003*rw,0.20+rw*.014+i*.0006,1.0,.96,-.1,.5,(rnd(i,7+rw,9)-.5)*9);}}
}

// ================= QUILL (single large feather, option 3)
static double qcy(double u){return 0.13*sin(PI*u*.92)-.06;}
static V quill(double u,double v,void*c,double*al){double vv=v*2-1,L=2.4;double x=-1.2+L*u;
  double vf=sstep(.185,.275,u);double uu=clampd((u-.185)/.815,0,1);double sh=pow(sin(PI*pow(uu,.50)),.55)*(1-.35*pow(uu,5));
  int bi=(int)floor(u*420);double jag=1-.07*rnd(bi,vv>0,31)-.10*pow(rnd(bi/3,vv>0,32),6);
  double w=(vv>0?.215:.135)*sh*jag*vf;double rs=mixd(.021,.0035,pow(u,.8));if(u<.045)rs*=.15+.85*u/.045;
  double lat=vv*(rs+w);double a=.95,z=0;double av=fabs(vv);
  double tw=.55*sin(PI*u*1.3+.4);
  if(fabs(lat)<rs||vf<=0){z=sqrt(fmax(0,rs*rs-lat*lat))*1.1+.004;a=.97-.25*pow(fabs(lat)/rs,3);if(u<.185)a*=.93-.10*pow(.5+.5*cos(u*260),8);if(u<.05&&fabs(lat)<rs*.12)a=.1;}
  else{double t=(fabs(lat)-rs)/fmax(w,1e-6);double rid=cos(2*PI*u*210);z=.30*(1-t*t)*w*(vv>0?1:.8)-tw*vv*w*.35+.0028*rid*sstep(0,.1,t);
    double bar=sstep(-.25,.30,sin(2*PI*(u*8.5-t*.42+.08*sin(u*31))));double dk=sstep(.22,1.0,u);
    a=mixd(.93,mixd(.60,.07,dk),bar*sstep(.22,.36,u));a*=.80+.20*(.5+.5*rid);a*=mixd(1,.6,sstep(.86,1,t));
    double sx=u*38+(vv>0?0:.5);int si=(int)floor(sx);double r=rnd(si,vv>0,41),s0=.12+.62*rnd(si,vv>0,42);
    if(r>.66&&fract(sx)<.26*sstep(s0,1.0,t)*(.5+r*.6))a=-1;
    x+=t*w*.62+.01*sin(si*1.7)*t;}
  *al=a;return v3(x,qcy(u)+lat,z);}
static void quillscene(void){grid(quill,0,9000,900);
  for(int i=0;i<34;i++){Fe f;double uq=.165+.105*rnd(i,1,50);double sd=i&1?1:-1;double a=(sd*(28+52*rnd(i,2,50)))*PI/180;
    f.D=v3(cos(a),sin(a),0);f.S=v3(sin(a),-cos(a),0);f.N=v3(0,0,1);f.B=v3(-1.2+2.4*uq,qcy(uq),0.004+.002*i);f.L=.09+.14*rnd(i,3,50);f.W=.010+.012*rnd(i,4,50);
    f.bend=sd*(-.5+1.6*rnd(i,5,50))*.35;f.camber=.3;f.tilt=.3;f.al=.93;f.tip=.75;f.z=0;f.sharp=.45;grid(feather,&f,300,24);}}
// ================= ENVELOPE (small winged messenger)
static V envq(double u,double v,void*c,double*al){double w=.36,h=.24;double x=(u-.5)*w,y=(v-.5)*h;double a=.97;
  double ax=fabs(u-.5)*2;double fy=1-v; // flap: V from top corners to centre
  double flap=fy-(.62*(1-ax));if(fabs(flap)<.035)a=.25;double lo=v-(.50*(1-ax))*1.0;if(fabs(lo)<.03&&v<.52)a=.35;
  if(u<.03||u>.97||v<.045||v>.955)a=.3;double z=.03*(1-ax*ax);
  if(fabs(u-.5)<.07&&fabs(fy-.60)<.10){double d=hypot((u-.5)/.07,(fy-.60)/.10);if(d<1)a=d<.55?.15:.5;}
  *al=a;return v3(x,y,z);}
// ================= LANDSCAPE
static double mh(double x,double z){double wx=x+.7*fbm(x*.31+3,z*.31,3),wz=z+.7*fbm(x*.31-9,z*.31+5,3);
  double gap=sstep(.9,5.2,fabs(x+.5*sin(z*.6)));double far=sstep(9,13.5,z);
  double env=gap*(1-.45*sstep(10,16,z))*(.75+.5*sstep(-1,1,fbm(x*.16+20,z*.16,2)*3))+ .34*far*(1-gap)+.05;
  env*=sstep(22,15,fabs(x))*sstep(3.6,5.6,z);
  double r=ridged(wx*.42,wz*.42,9);double h=env*(r*3.5-.55);h+=.02*fbm(x*9,z*9,3)*env;return h-.25;}
static V mount(double u,double v,void*c,double*al){double z=4.0*pow(19.0/4.0,u);double x=z*(v-.5)*2*1.02;double h=mh(x,z);
  double e=.02*z/6;double hx=(mh(x+e,z)-mh(x-e,z))/(2*e),hz=(mh(x,z+e)-mh(x,z-e))/(2*e);double sl=sqrt(hx*hx+hz*hz);
  double snow=sstep(.55,1.15,h+.25*fbm(x*2.1,z*2.1,3))*sstep(1.55,.75,sl);
  double strata=.5+.5*sin((h*9)+4*fbm(x*1.3,z*1.3,3));double rock=.27+.16*strata+.10*fbm(x*14,z*14,2);
  *al=mixd(rock,.99,snow);return v3(x,h,z);}
static double ch(double x,double z){double wx=x+.35*fbm(x*.5,z*.5,3),wz=z+.35*fbm(x*.5+7,z*.5+2,3);double h=0,a=.46,f=.42;
  for(int o=0;o<5;o++){double w=worley(wx*f+o*13.1,wz*f*1.25-o*7.7);h+=a*(1-clampd(w*1.25,0,1));a*=.52;f*=2.07;}
  h=h*h*1.15;double lump=.55+.45*sstep(-.3,.3,fbm(x*.19+4,z*.19,3));return (h*lump-.12)*.62;}
static V cloud(double u,double v,void*c,double*al){double z=1.15*pow(24.0/1.15,u);double x=z*(v-.5)*2*1.02;*al=1.0;return v3(x,ch(x,z),z);}

int main(int argc,char**argv){if(argc<3)return 1;const char*sc=argv[1],*out=argv[2];if(argc>3)POSE=atof(argv[3]);
  if(!strcmp(sc,"body")){int SS=3;double ppu=400*SS;int W=(int)(1.0*ppu),H=(int)(3.2*ppu);T*t=mk(W,H,1);ortho(t,v3(0,-.16,10),v3(0,0,-1),v3(0,1,0),ppu);
    LD=norm(v3(-.50,.55,.67));T*s=lightT(v3(0,-.1,0),1.75,6000);TG[0]=t;TG[1]=s;NT=2;AOR=26;AOZ=.07;
    grid(staff,0,5200,220);static Snake sn[2];for(int k=0;k<2;k++){mksnake(&sn[k],k);grid(snake,&sn[k],9000,200);
      Tng tg;tg.o=sn[k].C[SN];tg.d=sn[k].T[SN];tg.s=sn[k].B[SN];tg.l=.075;grid(tongue,&tg,120,40);}
    shade(t,s,out);}
  else if(!strcmp(sc,"wing")){int SS=3;double ppu=320*SS;int W=(int)(1.6*ppu),H=(int)(2.4*ppu);T*t=mk(W,H,1);if(argc>4)MIR=atof(argv[4]);ortho(t,v3(MIR*.70,.30,10),v3(0,0,-1),v3(0,1,0),ppu);
    LD=norm(v3(-.50,.55,.67));T*s=lightT(v3(MIR*.7,.2,0),1.4,6000);TG[0]=t;TG[1]=s;NT=2;AOR=20;AOZ=.045;WROOT=v3(0,0,0);WS=1;wing();shade(t,s,out);}
  else if(!strcmp(sc,"env")){int SS=4;double ppu=300*SS;int W=(int)(1.0*ppu),H=(int)(.8*ppu);T*t=mk(W,H,1);
    V f=norm(v3(-.30,-.38,-1));ortho(t,add(v3(0,.16,0),mul(f,-10)),f,v3(.10,1,0),ppu);LD=norm(v3(-.50,.55,.67));T*s=lightT(v3(0,0,0),.8,4000);TG[0]=t;TG[1]=s;NT=2;AOR=14;AOZ=.03;
    grid(envq,0,500,340);WS=.27;double p0=POSE;
    WROOT=v3(.10,.06,-.02);MIR=1;wing();WROOT=v3(-.10,.06,-.02);MIR=-1;wing();(void)p0;
    // mirrored wing: render by flipping x through a second pass with negative scale is not supported -> approximate with opposite pose root
    shade(t,s,out);}
  else if(!strcmp(sc,"quill")){int SS=3;double ppu=640*SS;int W=(int)(2.7*ppu),H=(int)(.95*ppu);T*t=mk(W,H,1);ortho(t,v3(.06,.03,10),v3(0,0,-1),v3(0,1,0),ppu);
    LD=norm(v3(-.35,.62,.70));T*s=lightT(v3(0,0,0),1.6,7000);TG[0]=t;TG[1]=s;NT=2;AOR=18;AOZ=.03;AMB=.42;DIF=.74;quillscene();shade(t,s,out);}
  else{int SS=2;int W=2600*SS,H=820*SS;T*t=mk(W,H,1);t->persp=1;t->eye=v3(0,.95,0);t->f=v3(0,0,1);t->r=v3(1,0,0);t->u=v3(0,1,0);t->foc=W/2./1.0;t->cy=H*.40;
    TG[0]=t;NT=2;
    if(!strcmp(sc,"mount")){LD=norm(v3(-.66,.50,-.38));T*s=lightT(v3(0,.5,11),22,7000);TG[1]=s;AOR=10;AOZ=.03;AMB=.30;DIF=.92;HAZE=.085;grid(mount,0,3400,5200);shade(t,s,out);}
    else{LD=norm(v3(-.62,.46,-.30));T*s=lightT(v3(0,0,12),26,7000);TG[1]=s;AOR=18;AOZ=.035;AMB=.52;DIF=.60;HAZE=0;grid(cloud,0,3600,5200);shade(t,s,out);}}
  return 0;}
