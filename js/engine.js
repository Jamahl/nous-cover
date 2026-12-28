// Drawing engine: the engraved flight (Flight) and the halftone artwork (FableArt).
const HEAD=`#version 300 es
precision highp float;
const vec3 DEEP=vec3(0.,0.,.569),MID=vec3(0.,0.,.80),PAPER=vec3(.935,.935,1.);
float hatch(float ph,float tone,float T){
 float w=max(fwidth(ph),1e-5);float l=log2(T*w);float f=fract(l),s=exp2(-floor(l));
 float q=ph*s,pw=w*s,k=floor(q+.5),d=abs(q-k),odd=mod(k,2.);
 float h=clamp(tone,0.,.9)*.5*mix(1.+f,1.-f,odd);
 return clamp((h-d)/pw+.5,0.,1.)*step(.004,h);}
float rnd(float n){return fract(sin(n*127.1)*43758.5453);}
`;
const V_FULL=`#version 300 es
in vec2 a;out vec2 q;void main(){q=a;gl_Position=vec4(a,.999,1.);}`;
const F_SKY=HEAD+`in vec2 q;out vec4 o;
uniform vec2 uRes;uniform float uPx,uT,uRay,uAsp,uHalf,uTight,uFg,uStar,uShift,uVeil,uTop;uniform vec3 uL,uBase;uniform vec2 uSun;
void over(inout vec4 c,vec3 col,float a){c=vec4(col*a+c.rgb*(1.-a),a+c.a*(1.-a));}
float seg(float d,float w){return clamp(w-d+.5,0.,1.);}
float top_(float xw,float xs){float e=abs(xs)/(uAsp*uHalf);return pow(e,2.2)*1.05*min(1.,uAsp*1.15)+.10*sin(xw*2.3)+.07*sin(xw*5.1);}
void puff(inout vec4 c,vec2 p,float shift,float base,float sc,float sd){
 vec2 u=(p+vec2(shift,-base))/sc,cell=floor(u);float best=0.,rr=1.;vec2 dd=vec2(0.);
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=cell+vec2(float(i),float(j));float id=mod(g.x,97.)*1.7+g.y*57.3+sd;
  vec2 ce=g+.5+(vec2(rnd(id),rnd(id+9.))-.5)*.62;float xw=ce.x*sc;if(ce.y*sc>top_(xw,xw-shift))continue;
  float r=.60+.36*rnd(id+3.);vec2 d=(u-ce)/r;float k=dot(d,d);if(k<1.){float z=r*sqrt(1.-k)-(ce.y-u.y)*.12;if(z>best){best=z;rr=r;dd=d;}}}
 if(best>0.){float z=sqrt(max(1.-dot(dd,dd),0.));vec3 n=vec3(dd,z);float li=max(dot(n,normalize(uL)),0.);
  float dep=max(top_(p.x+shift,p.x)/sc-u.y,0.);float t=(.03+.86*pow(li,2.6))*exp(-dep*.42);
  float e=(1.-length(dd))*rr*sc/(2.*uHalf)*uRes.y;
  float ink=hatch(length(dd-vec2(.3,-1.6))*rr*sc*32.,t,5.2*uPx);
  ink=max(ink,seg(e,1.3*uPx)*exp(-dep*.5));over(c,mix(mix(DEEP,MID,smoothstep(.45,.95,li)*exp(-dep*.4)),PAPER,ink),1.);}
}
void main(){
 vec2 p=q*vec2(uAsp,1.)*uHalf;float px=2.*uHalf/uRes.y;vec4 c=vec4(0.);float veil=mix(1.,smoothstep(uTop+.12,uTop-.22,p.y),uVeil);
 if(uFg>.5){puff(c,p,uShift*1.9+uT*.026,uBase.z,.62,91.);o=c;return;}
 for(int i=0;i<16;i++){float f=float(i);float W=uAsp*uHalf+.4;float dep=.12+.22*rnd(f+4.);
  vec2 s=vec2(mod(rnd(f)*2.*W-uShift*dep,2.*W)-W,uHalf*(.46+.52*rnd(f+31.)));vec2 d=abs(p-s)/px/uPx;float R=(9.+22.*pow(rnd(f+7.),3.))*(.9+.1*sin(uT*1.3+f));
  float arm=max(seg(d.x,max(0.,1.7*(1.-d.y/R))-.3)*step(d.y,R),seg(d.y,max(0.,1.7*(1.-d.x/R))-.3)*step(d.x,R));
  vec2 g=vec2(d.x+d.y,abs(d.x-d.y))*.7071;float R2=R*.42;arm=max(arm,seg(g.y,max(0.,1.2*(1.-g.x/R2))-.3)*step(g.x,R2));
  over(c,PAPER,arm*uStar*veil);}
 vec2 d=(p-uSun)/uTight;float r=length(d),th=atan(d.y,d.x)+uT*.012;float N=132.;
 float k=floor(th*N/6.2831853);float saw=abs(fract(th*N/6.2831853)-.5)*6.2831853/N*r*uTight;
 float inn=.95+.16*mod(k,2.),out_=2.35+.5*sin(k*2.4)+.35*sin(k*.71);
 float hw=clamp((out_-r)/1.1,0.,1.)*1.55*uPx*px;float ray=clamp((hw-saw)/px+.5,0.,1.)*smoothstep(inn,inn+.02,r)*step(r,out_)*uRay;
 over(c,PAPER,ray*.75*veil);
 for(int i=0;i<3;i++){float R=3.1+float(i)*.9;over(c,PAPER,seg(abs(r-R)*uTight/px,.5*uPx)*.28*uRay*veil);}
 puff(c,p,uShift*.55+uT*.010,uBase.x,.30,11.);puff(c,p,uShift+uT*.016,uBase.y,.42,53.);
 o=c;}`;
const PROJ=`uniform mat4 uM;uniform vec2 uP;
vec4 proj(vec3 w){float z=w.z-5.6;float n=.1,f=40.;return vec4(w.x*uP.x,w.y*uP.y,(z*(f+n)+2.*f*n)/(n-f),-z);}
`;
const V_F=`#version 300 es
precision highp float;
in vec2 a;in vec4 i0;in vec4 i1;uniform float uSide,uFlap,uFlap2,uSweep;out vec2 uvp;out vec4 k;out vec3 nn;out float dk;
`+PROJ+`void main(){
 float U=.00157;float L=i0.w,w=i1.x;float an=i0.z+uSweep*(.35+.65*i1.w);float u=a.x*L;float t=a.x;
 float cv=.10*L*t*t;vec2 dir=vec2(cos(an),-sin(an)),pe=vec2(-dir.y,dir.x)*-1.;
 float cs=cos(uSweep*.5),sn=sin(uSweep*.5);vec2 rt=vec2(i0.x*cs+(-i0.y)*sn,-i0.x*sn+(-i0.y)*cs);
 vec2 p=rt+dir*u+pe*(cv+a.y*w*1.06);
 float s=max(p.x,0.)*U;float th0=uFlap,kk=uFlap2+.0001;float th=th0+kk*s;
 float X=(sin(th)-sin(th0))/kk+min(p.x,0.)*U,Z=-(cos(th)-cos(th0))/kk;
 vec3 q=vec3((X+.45)*uSide,p.y*U,Z+i1.z-.06);
 vec3 N=normalize(vec3((-sin(th))*uSide,0.,cos(th)));vec3 pv=vec3(pe.x*uSide*cos(th),pe.y,pe.x*sin(th));N=normalize(N+pv*a.y*.55);
 vec4 W=uM*vec4(q,1.);nn=normalize(mat3(uM)*N);uvp=vec2(u,a.y*w*1.06);k=vec4(L,w,i1.y,i1.w);dk=i1.z;gl_Position=proj(W.xyz);}`;
const F_F=HEAD+`in vec2 uvp;in vec4 k;in vec3 nn;in float dk;out vec4 o;uniform vec3 uL;uniform float uPx;
void main(){float L=k.x,w=k.y,u=uvp.x,v=uvp.y,t=clamp(u/L,0.,1.);
 float ta=max((t-.62)/.38,0.);float wid=w*pow(clamp(t*7.,0.,1.),.6)*sqrt(max(1.-pow(ta,2.6),0.))*(.72+.28*t);
 float px=max(length(vec2(dFdx(u),dFdy(u))),length(vec2(dFdx(v),dFdy(v))));px=max(px,.0001);
 float ins=min(wid-abs(v),min(u,L-u));if(ins<-.2*px)discard;
 vec3 N=normalize(nn);if(!gl_FrontFacing&&false)N=-N;N*=sign(N.z+.0001);float li=clamp(dot(N,normalize(uL)),0.,1.);
 float q=v/max(wid,1.);float tone=-.10+.92*li*li-.26*q-.40*exp(-pow(t/.26,2.))+.10*t+.09*sin(t*9.+k.z);
 float sp=L>300.?9.5:7.;
 float ink=hatch((u*.80-abs(v)*1.15)/sp,clamp(tone,.05,.86),3.9*uPx);
 float gap=clamp((4.6-abs(v))/px+.5,0.,1.)*step(t,.95);ink*=1.-gap;
 float s1=.45+.45*fract(k.z*3.7),s2=fract(k.z*7.1)>.5?1.:-1.;
 ink*=1.-step(abs((u-L*s1)-abs(v)*1.1),3.2)*step(.42,abs(q))*step(0.,v*s2);
 ink=max(ink,clamp((max(2.6*(1.-t*.6),.5*px)-abs(v))/px+.5,0.,1.));
 ink*=smoothstep(3.,9.,ins);ink=max(ink,clamp((max(2.,.8*px*uPx)-ins)/px+.5,0.,1.)*.96);
 vec3 base=mix(DEEP,MID,smoothstep(.62,1.,li)*smoothstep(.1,.5,t));o=vec4(mix(base,PAPER,ink),1.);}`;
const V_E=`#version 300 es
precision highp float;
in vec2 a;uniform vec4 uBox;uniform float uZ,uHinge;out vec2 p;out vec3 nn;
`+PROJ+`void main(){p=mix(uBox.xy,uBox.zw,a*.5+.5);vec3 q=vec3(p,uZ);vec3 n=vec3(0.,0.,1.);
 float c=cos(uHinge),s=sin(uHinge);float y=p.y-.385;q.y=.385+y*c;q.z=uZ-y*s;n=vec3(0.,s,c);
 nn=normalize(mat3(uM)*n);gl_Position=proj((uM*vec4(q,1.)).xyz);}`;
const F_E=HEAD+`in vec2 p;in vec3 nn;out vec4 o;uniform vec3 uL;uniform float uPx,uFade,uOff;uniform int uKind;
float sg(vec2 a,vec2 b,vec2 q){vec2 d=b-a;return length(q-a-d*clamp(dot(q-a,d)/dot(d,d),0.,1.));}
float glyph(vec2 q){float d=sg(vec2(0.,-.055),vec2(0.,.055),q);q.x=abs(q.x);for(int i=0;i<3;i++){float f=float(i);vec2 a=vec2(0.,.022-f*.02),b=vec2(.032-f*.007,.028-f*.02),c=vec2(.062-f*.014,.048-f*.02);d=min(d,min(sg(a,b,q),sg(b,c,q)));}return d;}
void main(){vec2 E=vec2(.58,.385);float px=max(length(vec2(dFdx(p.x),dFdy(p.x))),length(vec2(dFdx(p.y),dFdy(p.y))));px=max(px,1e-5);
 vec3 N=normalize(nn);N*=sign(N.z+1e-4);float li=clamp(dot(N,normalize(uL)),0.,1.);float ink=0.,ph=0.,t=0.;vec3 base=DEEP;float lw=1.3*uPx*px;
 float bx=min(E.x-abs(p.x),E.y-abs(p.y));float u=abs(p.x)/E.x,v=p.y/E.y;
 #define LN(d,w) clamp(((w)-(d))/px+.5,0.,1.)
 if(uKind==0){ink=hatch(p.y*70.+p.x*20.,.16,6.*uPx);ink=max(ink,LN(bx,lw*1.6));}
 else if(uKind==1){ // pocket
  float top=1.-(1.-u)*1.16;if(v>top)discard;float low=-1.+(1.-u)*.98;
  if(v<low){ink=hatch(p.y*70.-abs(p.x)*13.,clamp(.40+.40*li-.18*v,0.,.88),6.*uPx);}
  else{ink=hatch(abs(p.x)*24.+p.y*70.+sin(p.x*13.)*1.2,clamp(.12+.34*li+.24*u,0.,.8),6.*uPx);ink*=.35+.65*smoothstep(0.,.16,top-v);}
  ink=max(ink,LN(abs(v-low)*E.y*.82,lw));ink=max(ink,LN(abs(top-v)*E.y*.8,lw));ink=max(ink,LN(bx,lw*1.6));}
 else if(uKind==2){ // flap + seal
  float top=1.-(1.-u)*1.16;bool inF=v>top&&u<1.;vec2 s=p-vec2(0.,-.055);float R=length(s),an=atan(s.y,s.x);float rim=.132+.006*sin(an*5.+1.)+.005*sin(an*9.);
  bool front=gl_FrontFacing;if(!inF&&!(front&&R<rim))discard;
  ink=hatch(p.y*70.+abs(p.x)*24.,clamp(.34+.52*li,0.,.86),6.*uPx);if(!front)ink=hatch(p.y*70.-abs(p.x)*9.,.30+.25*li,6.*uPx);
  ink=max(ink,LN(abs(v-top)*E.y*.8,lw*1.4));ink=max(ink,LN(E.y-p.y,lw*1.6));
  if(front){ink*=smoothstep(rim-.002,rim+.03,R);if(R<rim){vec3 n=normalize(vec3(s/rim*1.1,.7));float l2=clamp(dot(n,normalize(uL)),0.,1.);
    base=mix(DEEP,MID,l2);ink=hatch((R+.004*sin(an*4.))*130.,.10+.55*l2*l2,5.*uPx)*step(.095,R);ink=max(ink,LN(abs(R-rim+.003),lw*1.4));ink=max(ink,LN(abs(R-.092),lw));ink=max(ink,LN(glyph(s),.0052));}}}
 else{ // sheet
  if(p.y+uOff<-.365)discard;
  base=vec3(.98,.98,1.);ink=0.;vec2 S=vec2(.53,.66);vec2 c=p-vec2(0.,-.29);float m=min(S.x-abs(c.x),S.y-abs(c.y));
  ink=LN(abs(m-.03),lw*.6)*.9*(1.-uFade);ink=max(ink,LN(m,lw));
  float yy=(.42-c.y)/.06;float r=floor(yy);float len=.86*(.72+.28*rnd(r+2.));if(r>=2.&&r<15.&&mod(r,5.)!=1.&&c.x>-.43&&c.x<-.43+len)ink=max(ink,LN(abs(fract(yy)-.5)*.06,lw*.8)*(1.-uFade));
  if(r<1.&&r>=-1.&&c.x>-.43&&c.x<.1)ink=max(ink,LN(abs((.42-c.y))-.004,lw)*(1.-uFade));
  o=vec4(mix(base,vec3(0.,0.,.95),ink),1.);return;}
 o=vec4(mix(base,PAPER,ink),1.);}`;
class Flight{
 constructor(cv){this.cv=cv;const g=this.g=cv.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:true});if(!g)throw new Error('no webgl2');
  const mk=(v,f)=>{const P=g.createProgram();for(const[t,s]of[[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){const S=g.createShader(t);g.shaderSource(S,s);g.compileShader(S);if(!g.getShaderParameter(S,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(S));g.attachShader(P,S);}
   g.bindAttribLocation(P,0,'a');g.bindAttribLocation(P,1,'i0');g.bindAttribLocation(P,2,'i1');g.linkProgram(P);if(!g.getProgramParameter(P,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(P));const u={};const n=g.getProgramParameter(P,g.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=g.getActiveUniform(P,i);u[a.name]=g.getUniformLocation(P,a.name);}return{P,u};};
  this.sky=mk(V_FULL,F_SKY);this.fe=mk(V_F,F_F);this.en=mk(V_E,F_E);
  this.quad=g.createVertexArray();g.bindVertexArray(this.quad);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);
  const V=[],n=18;for(let i=0;i<n;i++)for(const[a,b]of[[0,-1],[1,-1],[0,0],[1,-1],[1,0],[0,0],[0,0],[1,0],[0,1],[1,0],[1,1],[0,1]])V.push((i+a)/n,b);this.nv=V.length/2;
  const I=[];let z=-.05,sd=0;const P=t=>[330*t+40*t*t,-330*Math.sin(t*1.45)+40*t],D=Math.PI/180;
  const row=(n,f)=>{for(let j=0;j<n;j++){const t=1-j/(n-1),[x,y]=P(t),[an,back,L,w]=f(t);I.push(x-back*Math.cos(an),y-back*Math.sin(an),an,L,w,(sd++)*1.37,z,t);z+=.0014;}z+=.004;};
  row(13,t=>[(28-88*Math.pow(t,1.15))*D,40,470+330*Math.pow(t,.8),45]);row(13,t=>[(24-84*Math.pow(t,1.1))*D,46,300+150*t,38]);row(14,t=>[(20-80*t)*D,52,190+60*t,31]);row(17,t=>[(16-76*t)*D,56,112+24*t,25]);
  this.ni=I.length/8;this.fv=g.createVertexArray();g.bindVertexArray(this.fv);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array(V),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);
  g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array(I),g.STATIC_DRAW);for(const i of[1,2]){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,4,g.FLOAT,false,32,(i-1)*16);g.vertexAttribDivisor(i,1);}

 }
 draw(p,t,mx,my,cssW,cssH,dpr){
  const g=this.g,cv=this.cv,W=Math.max(1,Math.round(cssW*dpr)),H=Math.max(1,Math.round(cssH*dpr));if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
  const ss=(a,b)=>{const x=Math.min(1,Math.max(0,(p-a)/(b-a)));return x*x*x*(x*(6*x-15)+10);},mix=(a,b,k)=>a+(b-a)*k,m3=(a,b,k)=>a.map((v,i)=>mix(v,b[i],k));
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nz=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l);};
  const asp=W/H,half=5.6*Math.tan(17.5*Math.PI/180),port=asp<1,fit=asp<1?Math.min(1,Math.max(asp,.4)):Math.min(1,asp/1.38);
  const j=0,b=ss(.02,.24),open=ss(.20,.40),sh=ss(.36,.64),fill=ss(.62,.90),veil=1-ss(.03,.18);
  const Q=x=>{x=Math.min(1,Math.max(0,x));return x*x*x*(x*(6*x-15)+10);};
  const A=port?.20:1.14*Math.min(1,asp/1.6),K=[[.10,0],[.21,1],[.325,1],[.395,-1],[.455,-1],[.525,1],[.58,1],[.65,-1],[.70,-1],[.80,0]];
  const path=q=>{if(q<=K[0][0])return 0;for(let i=1;i<K.length;i++)if(q<K[i][0])return mix(K[i-1][1],K[i][1],Q((q-K[i-1][0])/(K[i][0]-K[i-1][0])));return 0;};
  const x=path(p),v=(path(p+.004)-path(p-.004))/.008/53,jn=Math.max(0,j-b),dive=Math.min(1,Math.abs(v))*jn;
  const bob=Math.sin(t*1.7)*.035;
  const Lh=[mx*.06,(port?-.22:-.47)+bob,0],Lj=[x*A+mx*.05,(port?.55:.06)+bob*1.6-dive*.42,.15+dive*.95],L1=[0,-.42+bob*(1-open),.2];
  let L=m3(Lh,Lj,j);L=m3(L,L1,b);const S=mix(mix((port?.96:.84)*fit,port?.42:.80*Math.min(1,asp/1.5),j),1.12*fit,b);
  const roll=(-v*.62-x*.16)*jn+Math.sin(t*.9)*.03*jn,yaw=(v*.50-x*.42)*jn,pit=(-.16-.25*dive)*jn;
  const Z=nz(m3([mx*.30+Math.sin(t*.6)*.04+yaw,my*.18+.05+pit,1],[mx*.12*(1-fill),.02,1],b));let Y=nz([-Math.sin(roll),Math.cos(roll),0]);{const k=dot(Y,Z);Y=nz(Y.map((v,i)=>v-k*Z[i]));}const X=cr(Y,Z);
  const mat=(L,S)=>new Float32Array([...X.map(v=>v*S),0,...Y.map(v=>v*S),0,...Z.map(v=>v*S),0,...L,1]);const M=mat(L,S);
  const light=nz([mx*.9-.35,my*.7+.62,.85]);const px=dpr*Math.min(1,Math.max(.72,cssW/1300));
  const sft=1.1*p;
  g.viewport(0,0,W,H);g.clearColor(0,0,0,0);g.clearDepth(1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.disable(g.BLEND);
  let s=this.sky,u=s.u;g.useProgram(s.P);g.bindVertexArray(this.quad);g.depthMask(false);g.disable(g.DEPTH_TEST);
  g.uniform2f(u.uRes,W,H);g.uniform1f(u.uPx,px);g.uniform1f(u.uT,t);g.uniform1f(u.uRay,(1-.25*jn)*(1-fill));g.uniform1f(u.uTight,mix(1,port?.31:.66,jn));g.uniform1f(u.uAsp,asp);g.uniform1f(u.uHalf,half);g.uniform1f(u.uStar,.4+.5*b);g.uniform1f(u.uVeil,veil);g.uniform1f(u.uTop,port?.62:.78);g.uniform1f(u.uShift,sft);
  const lo=port?.62*jn:0;g.uniform3f(u.uBase,-lo-1.16-.14*jn-.10*dive,-lo-1.40-.16*jn+.10*dive,-lo*.7-1.78+.02*jn+.62*dive);g.uniform3fv(u.uL,light);const sun=5.6/(5.6-L[2]);g.uniform2f(u.uSun,L[0]*sun,(L[1]+.05)*sun);
  g.uniform1f(u.uFg,0);g.drawArrays(g.TRIANGLE_STRIP,0,4);
  const front=()=>{g.useProgram(this.sky.P);g.bindVertexArray(this.quad);g.uniform1f(this.sky.u.uFg,1);g.disable(g.DEPTH_TEST);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);g.drawArrays(g.TRIANGLE_STRIP,0,4);g.disable(g.BLEND);};
  if(fill>0)front();
  g.depthMask(true);g.enable(g.DEPTH_TEST);const f=1/Math.tan(17.5*Math.PI/180);
  s=this.fe;u=s.u;g.useProgram(s.P);g.bindVertexArray(this.fv);const w=3.0,fl=Math.sin(t*w),fl2=Math.sin(t*w-.9);
  g.uniformMatrix4fv(u.uM,false,M);g.uniform2f(u.uP,f/asp,f);g.uniform3fv(u.uL,light);g.uniform1f(u.uPx,px);g.uniform1f(u.uFlap,mix(-.10+.20*fl,-.05+.42*fl,jn));g.uniform1f(u.uFlap2,mix(-.12+.16*fl2,.34*fl2,jn));g.uniform1f(u.uSweep,mix(.05*fl2,.16+.10*fl2+.22*dive,jn)-.12*open);
  for(const sd of[1,-1]){g.uniform1f(u.uSide,sd);g.drawArraysInstanced(g.TRIANGLES,0,this.nv,this.ni);}
  s=this.en;u=s.u;g.useProgram(s.P);g.bindVertexArray(this.quad);g.uniform2f(u.uP,f/asp,f);g.uniform3fv(u.uL,light);g.uniform1f(u.uPx,px);
  const part=(kind,box,z,hinge,MM)=>{g.uniformMatrix4fv(u.uM,false,MM||M);g.uniform4f(u.uBox,...box);g.uniform1f(u.uZ,z);g.uniform1f(u.uHinge,hinge);g.uniform1i(u.uKind,kind);g.uniform1f(u.uFade,kind==3?ss(.64,.79):fill);g.drawArrays(g.TRIANGLE_STRIP,0,4);};
  part(0,[-.58,-.385,.58,.385],.03,0);
  if(open>.7)part(2,[-.58,-.24,.58,.385],.032,open*3.19);
  if(sh>0){const off=sh*.98;g.uniform1f(u.uOff,fill>0?9:off);const zz=.036,k=fill;const LL=m3(L.map((v,i)=>v+(Y[i]*off+Z[i]*zz)*S),[0,.29*S*1.7,3.75],k);g.uniform1f(u.uFade,ss(.64,.79));const SS=S*mix(1,1.7,k);const mm=mat(LL,SS);if(fill>.02)g.disable(g.DEPTH_TEST);
   if(fill<=.02){part(3,[-.53,-.95,.53,.37],0,0,mm);part(1,[-.58,-.385,.58,.385],.045,0);}else{g.enable(g.DEPTH_TEST);part(1,[-.58,-.385,.58,.385],.045,0);g.disable(g.DEPTH_TEST);part(3,[-.53,-.95,.53,.37],0,0,mm);g.enable(g.DEPTH_TEST);}}
  else part(1,[-.58,-.385,.58,.385],.045,0);
  if(open<=.7)part(2,[-.58,-.24,.58,.385],.052,open*3.19);
  if(fill<=0)front();
 }
}

(function (root) {
  'use strict';
  const VS = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

  const HEAD = `#version 300 es
precision highp float;precision highp int;
uniform vec2 uRes;uniform float uDpr,uP,uQ,uT;
uniform sampler2D t0,t1;
out vec4 o;
vec2 S;vec4 PN;float gCell;   // cell size (device px), full panel rect (device px), cell height in panel-heights
float h(float x){return fract(sin(x*127.1)*43758.5453);}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
// layer sample -> (grey, alpha); rect = sub-rectangle of the texture in 0..1; px = texels per cell
vec2 lay(sampler2D t,vec2 uv,vec4 rect,float px){
  if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)return vec2(0.);
  float lod=max(log2(max(px,1.)),0.);vec2 ts=vec2(textureSize(t,0));vec2 q=rect.xy+uv*rect.zw;vec2 e=.75*exp2(lod)/ts;
  q=clamp(q,rect.xy+e,rect.xy+rect.zw-e);vec4 c=textureLod(t,q,lod);return vec2(c.r,c.a);}
// shared sky pieces, in panel-height units
float rays(vec2 d,float R,float grow,float n,float len){float r=length(d),an=atan(d.y,d.x);float id=floor(an/6.2831853*n+.5);float a0=id*6.2831853/n;
  float lw=r*abs(sin(an-a0));float hr=h(id+3.);float lng=mod(id,2.)<.5?1.:(mod(id,4.)<1.5?.6:.36);
  float r0=R+.018+.012*hr,r1=R+.03+len*lng*(.6+.4*hr)*grow;
  float dash=mod(id,6.)<.5?step(.4,fract(r*26.-uT*.2)):1.;
  return (lw<gCell*.55&&r>r0&&r<r1&&grow>0.)?(1.-ss(r1*.6,r1,r))*dash:0.;}
float flares(vec2 p,float cellsz){vec2 g=floor(p/cellsz);vec2 c=(g+.2+.6*vec2(h2(g+9.),h2(g+19.)))*cellsz;vec2 d=abs(p-c);
  float sz=(.012+.03*h2(g+2.))*step(.58,h2(g+4.))*(.75+.25*sin(uT*(1.+2.*h2(g))+h2(g)*6.));
  float a=max(1.-d.x/sz,0.)*step(d.y,gCell*.6)+max(1.-d.y/sz,0.)*step(d.x,gCell*.6);
  return clamp(a*1.4,0.,1.)+step(.9965,h2(floor(p/gCell)))*.7;}
`;

  const TAIL = `
float tone(vec2 c){
  vec2 f=(c+.5)*S;vec2 uv=(f-PN.xy)/PN.zw;float row=c.y;
  float tk=floor(uT*5.);
  float gl=step(.985,h(row*.37+tk))*(h(row+tk)-.5)*.05;                       // idle scanline slips
  float burst=exp(-pow((uP-.40)/.03,2.))+exp(-pow((uQ-.07)/.04,2.))*step(.001,uQ);
  float band=floor(row/3.);
  gl+=step(.55,h(band*1.3+floor(uP*90.)+floor(uQ*90.)))*(h(band+2.)-.5)*.34*burst;   // glitch tear, scrubbed by scroll
  uv.x+=gl;
  if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)return 0.;
  float t=src(uv,PN.z/PN.w);
  float sw=fract(uT*.075)*2.6-.4;float d=(uv.x*.8+uv.y*.45)-sw;t*=.84+.34*exp(-d*d*16.);   // light sweep
  float e=min(uv.x,1.-uv.x);float tear=ss(0.,.07,e);                             // torn edges: streaks and stray dots
  t*=mix(.25+.75*step(.42,h(row*1.7+(uv.x<.5?0.:9.))+.25*h(floor(c.x/9.)+row*3.1)),1.,tear);
  t=max(t,.028+.035*h(row*.7)*step(.8,h(floor(c.x/14.)+row*7.3)));               // faint dot field on the bare panel
  float rin=clamp(((uP-.015)/.25*1.25-uv.y)*6.+h(row)*.8-.4,0.,1.);              // rows scan in top to bottom
  float rout=uQ>0.?clamp(((1.-uv.y)-uQ/.62*1.4)*6.+h(row+5.)*.8+1.,0.,1.):1.;   // rows shrink away bottom to top
  return t*rin*rout;}
void main(){
  vec2 f=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
  const vec3 PAPER=vec3(250.,250.,255.)/255.,PANEL=vec3(10.,7.,140.)/255.,INK=vec3(153.,151.,236.)/255.;
  S=vec2(max(2.,floor(3.4*uDpr+.5)));
  bool wide=uRes.x>uRes.y;vec2 m=vec2(0.);
  vec2 org=floor(m/S)*S;PN=vec4(org,ceil(uRes/S)*S);gCell=S.y/PN.w;
  // panel: a line that widens, then opens; on leaving its lower edge climbs row by row
  float gw=mix(.14,1.,ss(0.,.045,uP)),gh=ss(.02,.10,uP);
  float hh=max(S.y,floor(PN.w*gh/S.y)*S.y),ww=floor(PN.z*gw/S.x)*S.x;
  float x0=PN.x+floor((PN.z-ww)*.5/S.x)*S.x,y0=PN.y+floor((PN.w-hh)*.42/S.y)*S.y;
  float keep=1.-clamp((uQ-.09)/.45,0.,1.);float h1=floor(hh*keep/S.y)*S.y;
  if(!(uP>0.&&f.x>=x0&&f.x<x0+ww&&f.y>=y0&&f.y<y0+h1)){o=vec4(0.);return;}
  vec2 c=floor(f/S);vec2 l=f-(c+.5)*S;float a=0.;
  for(int i=-1;i<2;i++){float t=clamp(tone(c+vec2(float(i),0.)),0.,1.15);float r=S.y*(.07+.36*sqrt(t));float w=max(S.x*(.80*t-.18),0.);
    vec2 k=vec2(max(abs(l.x-float(i)*S.x)-w,0.),l.y);a=max(a,ss(.6,-.6,length(k)-r)*ss(.015,.07,t));}
  vec3 v=mix(PANEL,INK,a);
  vec2 p=(f-PN.xy)/PN.zw;                                                        // chroma strip on the tear line
  float sx=step(abs(f.x-(PN.x+PN.z*STRIPX)),uDpr*1.3);
  float rin=clamp(((uP-.015)/.25*1.25-p.y)*6.,0.,1.);
  v=mix(v,p.y<.5?vec3(.80,.16,.62):vec3(.12,.56,.86),sx*.66*step(.18,h(c.y+3.))*step(.14,p.y)*step(p.y,.84)*step(.5,rin)*step(uQ,.02));
  o=vec4(v,1.);}
`;

  /* 1 — THE WING: one enormous wing opening over mountains, cloud and a rayed sun.  t0 wings, t1 land */
  const S1 = `
#define STRIPX .925
vec3 clouds(sampler2D T,vec2 p,float asp,float top,float sc,float px,float dx){return vec3(lay(T,vec2(.5+(p.x-.5*asp+dx)*sc,(p.y-top)*sc*2600./900.),vec4(0.,0.,1.,1.),px),0.);}
float disc(vec2 d,float R){float r=length(d)/R;vec2 n=d/R;float z=sqrt(max(1.-r*r,0.));float l=clamp(dot(vec3(n,z),normalize(vec3(.42,-.50,.76))),0.,1.);
  float b=sin(n.y*19.+sin(n.x*4.)*1.3+n.x*2.)*.5+.5;return clamp(.30+.74*pow(l,.8)-.13*b*(1.-l*.6)-.16*ss(.90,1.,r),0.,1.);}
vec2 wingF(vec2 q,float i,float px){vec2 uv=vec2((q.x+.1)/1.6,(1.5-q.y)/2.4);i=clamp(i,0.,15.);return lay(t0,uv,vec4(mod(i,8.)*.125,floor(i/8.)*.5,.125,.5),px);}
float src(vec2 uv,float asp){
  bool wide=asp>1.;vec2 p=vec2(uv.x*asp,uv.y);
  float open=ss(.06,.94,uP);
  vec2 sun=wide?vec2(.775*asp,.31):vec2(.70*asp,.20);float R=wide?.155:.105;sun.y+=.10*(1.-open)-.05*uQ;vec2 d=p-sun;float r=length(d);
  float t=.02+.22*exp(-max(r-R,0.)*4.2);
  t=max(t,.66*rays(d,R+.02,ss(.18,.80,uP),104.,wide?1.5:1.1));
  t=max(t,.95*flares(p,.20)*step(R+.07,r));
  if(r<R)t=disc(d,R);
  if(abs(r-R-.016)<gCell*.5)t=.62;
  // engraved cloud sea: far bank drifts one way, near bank the other and rises as the wing opens
  float topB=(wide?.60:.62)+.05*(1.-open),topN=(wide?.74:.74)+.13*(1.-open)-.10*uQ;
  float sB=wide?.50:.78,sN=wide?.34:.52;
  vec3 cb=clouds(t1,p,asp,topB,sB,2600.*sB*gCell,.13+.03*sin(uT*.06));
  t=mix(t,cb.x*.72,cb.y);
  // the wing
  float k=wide?.97:.50;vec2 root=wide?vec2(.075*asp,1.10):vec2(-.02*asp,.93);
  float pose=-1.+1.72*open+.30*sin(uT*.9)*ss(.55,.9,uP)+uQ*.6;float fi=clamp((pose+1.)/2.2*15.,0.,15.);float i0=min(floor(fi),14.),fr=fi-i0;
  vec2 q=vec2(p.x-root.x,root.y-p.y)/k+vec2(0.,-uQ*uQ*1.4);float wpx=320.*gCell/k;
  float st=mix(.0611,.048,i0/14.),a0=-fr*st,a1=(1.-fr)*st;
  vec2 w0=wingF(mat2(cos(a0),sin(a0),-sin(a0),cos(a0))*q,i0,wpx),w1=wingF(mat2(cos(a1),sin(a1),-sin(a1),cos(a1))*q,i0+1.,wpx);
  float wa=mix(w0.y,w1.y,fr);float wt=mix(w0.x*w0.y,w1.x*w1.y,fr)/max(wa,.001);
  wt=clamp((wt-.20)*1.50,0.,1.);wt=wt*wt*(3.-2.*wt)*.62+wt*.38;
  // light from the sun falls across the feathers, the root sinks into shade
  wt*=.70+.46*ss(1.5,.15,length(p-sun));
  t=mix(t,0.,ss(.02,.40,wa)*(1.-ss(.45,.85,wa)));
  t=mix(t,wt,ss(.5,.9,wa));
  vec3 cn=clouds(t1,p,asp,topN,sN,2600.*sN*gCell,-.33+.05*sin(uT*.07+2.));
  t=mix(t,0.,ss(.05,.45,cn.y)*(1.-ss(.5,.9,cn.y)));
  t=mix(t,cn.x*.96,ss(.5,.95,cn.y));
  return t;}
`;

  /* 2 — THE MESSENGER: extreme close-up, helmet brim to eye, slow push and pan.  t0 herald */
  const S2 = `
#define STRIPX .115
float src(vec2 uv,float asp){
  bool wide=asp>1.;float e=ss(.05,1.,uP);
  vec2 c0=wide?vec2(.56,.34):vec2(.66,.38),c1=wide?vec2(.69,.46):vec2(.725,.47);
  vec2 ctr=mix(c0,c1,e)+vec2(0.,-.02*uQ);float zh=(wide?.42:.58)*mix(1.18,.92,e)*(1.-.10*uQ);
  vec2 q=ctr+vec2((uv.x-.5)*asp,uv.y-.5)*zh;
  float t=lay(t0,q,vec4(0.,0.,1.,1.),1196.*zh*gCell).x;
  t=clamp((t-.03)*1.12,0.,1.);
  // a second, slower light crossing the face
  float b=(q.x-.60)*1.6+(q.y-.45)*.7-.55+1.1*fract(uT*.045+uP*.6);
  t*=.80+.42*exp(-b*b*30.);
  return t;}
`;

  /* 3 — OLYMPUS: the sun climbs behind a mountain range above the cloud sea.  t0 land */
  const S3 = `
#define STRIPX .925
vec3 clouds(sampler2D T,vec2 p,float asp,float top,float sc,float px,float dx){return vec3(lay(T,vec2(.5+(p.x-.5*asp+dx)*sc,(p.y-top)*sc*2600./900.),vec4(0.,0.,1.,1.),px),0.);}
float disc(vec2 d,float R){float r=length(d)/R;vec2 n=d/R;float z=sqrt(max(1.-r*r,0.));float l=clamp(dot(vec3(n,z),normalize(vec3(.42,-.50,.76))),0.,1.);
  float b=sin(n.y*19.+sin(n.x*4.)*1.3+n.x*2.)*.5+.5;return clamp(.30+.74*pow(l,.8)-.13*b*(1.-l*.6)-.16*ss(.90,1.,r),0.,1.);}
float src(vec2 uv,float asp){
  bool wide=asp>1.;vec2 p=vec2(uv.x*asp,uv.y);float up=ss(.06,1.,uP);
  vec2 sun=vec2(.5*asp,(wide?.66:.60)-(wide?.30:.24)*up-.20*uQ);float R=wide?.215:.135;vec2 d=p-sun;float r=length(d);
  float t=.02+.26*(.4+.6*up)*exp(-max(r-R,0.)*3.4);
  t=max(t,.70*rays(d,R+.02,ss(.15,.85,uP),120.,wide?1.7:1.2));
  t=max(t,.95*flares(p,.19)*step(R+.07,r));
  if(r<R)t=disc(d,R);
  if(abs(r-R-.018)<gCell*.5)t=.66;
  if(abs(r-R-.055)<gCell*.5&&fract(atan(d.y,d.x)*9.+uT*.03)>.4)t=max(t,.6*up);
  float s1=wide?.50:.80,s2=wide?.33:.54;
  vec3 c1=clouds(t0,p,asp,(wide?.46:.50)+.06*(1.-up),s1,2600.*s1*gCell,.10+.03*sin(uT*.06));
  t=mix(t,c1.x*(.50+.30*up),c1.y);
  vec3 c2=clouds(t0,p,asp,(wide?.60:.64)+.12*(1.-up)-.1*uQ,s2,2600.*s2*gCell,-.28+.05*sin(uT*.07+2.));
  t=mix(t,0.,ss(.05,.45,c2.y)*(1.-ss(.5,.9,c2.y)));
  t=mix(t,c2.x*(.70+.27*up),ss(.5,.95,c2.y));
  return t;}
`;

  const SCENES = {
    1: { src: S1, tex: ['wings.png', 'cloud.png'], name: 'The Wing' },
    2: { src: S2, tex: ['herald.png'], name: 'The Messenger' },
    3: { src: S3, tex: ['cloud.png'], name: 'Olympus' }
  };

  function create(canvas, opts) {
    opts = opts || {};
    const sc = SCENES[opts.option || 1];
    const base = opts.base || '';
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, preserveDrawingBuffer: !!opts.preserve });
    if (!gl) throw new Error('WebGL2 not available');
    function sh(type, src) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, HEAD + sc.src + TAIL));
    gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(pr, n);
    const u = { res: U('uRes'), dpr: U('uDpr'), p: U('uP'), q: U('uQ'), t: U('uT') };
    const texs = [];
    function load(i) {
      return new Promise((ok, bad) => {
        const im = new Image(); 
        im.onload = () => {
          const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          texs[i] = t; ok();
        };
        im.onerror = () => bad(new Error('FableArt: cannot load ' + sc.tex[i]));
        im.src = (opts.urls && opts.urls[sc.tex[i]]) || base + sc.tex[i];
      });
    }
    sc.tex.forEach((_, i) => gl.uniform1i(U('t' + i), i));
    let dpr = 1, last = [0, 0, 0];
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
      const W = Math.round(w * dpr), H = Math.round(h * dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H);
    }
    function render(p, q, t) {
      last = [p, q, t];
      gl.useProgram(pr);
      gl.uniform2f(u.res, canvas.width, canvas.height); gl.uniform1f(u.dpr, dpr);
      gl.uniform1f(u.p, Math.min(1, Math.max(0, p))); gl.uniform1f(u.q, Math.min(1, Math.max(0, q || 0)));
      gl.uniform1f(u.t, t || 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    resize();
    const ready = Promise.all(sc.tex.map((_, i) => load(i))).then(() => { render(last[0], last[1], last[2]); });
    return {
      ready, render, name: sc.name, resize: () => { resize(); render(last[0], last[1], last[2]); },
      destroy() { texs.forEach(t => gl.deleteTexture(t)); gl.deleteProgram(pr); gl.deleteBuffer(buf); }
    };
  }
  root.FableArt = { create, scenes: SCENES };
})(typeof window !== 'undefined' ? window : this);
