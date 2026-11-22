// Schwarzschild black hole with a volumetric, optically thick thin disk.
// Geometric units: G = c = M = 1. Event horizon r = 2, photon sphere r = 3,
// critical impact parameter b = 3√3, innermost stable circular orbit r = 6.
//
// Light rays are integrated exactly in their orbital plane with the Binet
// equation u'' = -u + 3u² (u = 1/r, ' = d/dφ). Every image order is a real
// ray: the direct disk, the lensed far side over the top, the secondary image
// wrapping under the shadow and the thin higher-order photon rings.
export const DISK_INNER=6;
export const DISK_OUTER=18;
const NOISE_SIZE=64;
const STREAK_W=2048,STREAK_H=1024;

const vertex=`#version 300 es
in vec2 aPosition;out vec2 vUv;
void main(){vUv=aPosition*.5+.5;gl_Position=vec4(aPosition,0.,1.);}`;

const fragment=`#version 300 es
precision highp float;
precision highp sampler3D;
in vec2 vUv;
out vec4 outColor;
uniform sampler3D uNoise;
uniform sampler2D uStreaks;
uniform vec2 uResolution;
uniform vec3 uEye;
uniform vec3 uLook;
uniform vec3 uUp;
uniform float uTime;
uniform float uFov;
uniform float uRoll;
uniform float uThickness;
uniform float uExposure;
uniform float uRelativity;
uniform float uStars;
uniform float uInner;       // disk inner edge (ISCO = 6 for a non-spinning hole)
uniform float uOuter;       // disk outer edge
uniform float uTurbulence;  // clumpiness and ragged thickness
uniform float uDust;        // extra absorbing dust in the outer disk
uniform float uGrain;       // fine dusty specks
uniform float uFalloff;     // how steeply self-emission drops with radius
uniform float uTemp;        // colour temperature shift
uniform float uHalo;        // scattered glow around the hot inner region
#define INNER uInner
#define OUTER uOuter
const float PI=3.14159265359;
const float PHOTON_B=5.19615242;
const int MAX_STEPS=320;
const float CYCLE=24.;   // advection clock period (see diskMaterial)
const float KAPPA=1.1;   // opacity per unit surface density
const int LAYERS=5;
const float LAYER_DZ=1.25; // sheet spacing in scale heights (z = -2.5…2.5)
const float KA=3.;       // 3D noise: radius of the azimuth circle in texels
const float KR=30.;      // 3D noise: texels per e-fold of radius
const float STREAK_SPAN=1.9;  // e-folds of radius covered by one streak-texture tile
const float STREAK_ROWS=${STREAK_H}.;
float pixelAngle;

vec3 hash33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}

float scaleHeight(float r){return uThickness*(.0065*r+.015);}
// Surface density: an inner edge at the ISCO with a short plunging tail,
// a soft outer edge, and extra absorbing dust further out.
float surfaceDensity(float r){
  float inner=smoothstep(INNER-1.7,INNER+.5,r);
  float outer=1.-smoothstep(mix(INNER,OUTER,.55),OUTER,r);
  float dust=1.+uDust*2.2*smoothstep(INNER*1.3,INNER*2.6,r);
  return 2.4*inner*outer*pow(INNER/r,.5)*dust;
}
vec3 diskColor(float t){
  vec3 c=mix(vec3(.32,.30,.62),vec3(.80,.26,.12),smoothstep(.05,.30,t));
  c=mix(c,vec3(1.,.46,.10),smoothstep(.26,.50,t));
  c=mix(c,vec3(1.,.70,.32),smoothstep(.46,.74,t));
  c=mix(c,vec3(1.,.95,.86),smoothstep(.74,1.,t));
  return c;
}
// Hardware trilinear value noise has creases along its voxel grid (they
// project onto the disk as straight lines). Remap the fractional texel
// position with a quintic at the two nearest mip levels and blend them, so
// the noise is smooth at every level of detail.
vec3 smoothTexel(vec3 q,float size){
  vec3 x=q*size+.5,i=floor(x),f=x-i;
  f=f*f*f*(f*(f*6.-15.)+10.);
  return (i+f-.5)/size;
}
vec4 smoothNoise(vec3 q,float lod){
  lod=max(lod,0.);
  float l0=floor(lod);
  float s0=${NOISE_SIZE}.*exp2(-l0);
  vec4 a=textureLod(uNoise,smoothTexel(q,s0),l0);
  vec4 b=textureLod(uNoise,smoothTexel(q,s0*.5),l0+1.);
  return mix(a,b,lod-l0);
}
float fbm(vec3 q,float lod){
  float n=smoothNoise(q,lod).r*.65;
  n+=textureLod(uNoise,q*2.02+vec3(.31,.17,.53),max(0.,lod+1.)).r*.35;
  return n;
}
float erfApprox(float x){
  float x2=x*x;
  return sign(x)*sqrt(1.-exp(-x2*(1.2732395+.147*x2)/(1.+.147*x2)));
}
// Exact integral of the Gaussian vertical profile along a straight piece of
// ray from height ya to yb (length len, local scale height H).
float verticalColumn(float ya,float yb,float len,float H){
  float a=ya/H,b=yb/H;
  if(abs(b-a)<1e-3)return len*exp(-.125*(a+b)*(a+b))*.3989423/H;
  return len*.5*(erfApprox(b*.7071068)-erfApprox(a*.7071068))/(H*(b-a));
}
// Gas structure in co-rotating coordinates (3D noise; the azimuth is
// embedded on a circle so it is seamless). Returns (large clumps, warp,
// fine turbulence); the fine layer is domain-warped by the large one.
vec3 clumps(float psi,float lr,float yh,float seed,float lod3){
  vec3 q=vec3(cos(psi)*KA,sin(psi)*KA,lr*KR)/${NOISE_SIZE}.+hash33(vec3(seed,7.1,3.7));
  // lod3 may be negative (magnified); each octave clamps its own level.
  float warp=textureLod(uNoise,q*.5,max(0.,lod3-1.)).g-.5;
  q.z+=warp*.06;
  float bl=floor(max(lod3,0.)+.5);
  float big=textureLod(uNoise,smoothTexel(q,${NOISE_SIZE}.*exp2(-bl)),bl).r;
  // Fine turbulence: |noise - ½| summed over octaves gives creased, cellular
  // structure (dark folds between bright knots) instead of soft blobs.
  vec3 qt=q*4.2+vec3(warp*.6,-warp*.5,warp*.7+yh*.05);
  float lt=lod3+2.07;
  float turb=abs(textureLod(uNoise,qt,max(0.,lt)).r-.5)
            +abs(textureLod(uNoise,qt*2.13+.37,max(0.,lt+1.09)).g-.5)*.6;
  return vec3(big,warp,clamp(turb*2.6,0.,1.));
}
// Source function (colour when opaque) and density scale at a disk point.
void diskMaterial(vec3 q,vec3 dir,float order,float footprint,float radialSpan,out vec3 source,out float densityScale){
  float r=length(q.xz);
  float sigma=surfaceDensity(r);
  source=vec3(0.);densityScale=0.;
  if(sigma<=0.)return;
  // Grazing rays see the disk foreshortened along the line of sight; widen
  // the radial footprint accordingly so fine filaments do not alias.
  float horiz=length(dir.xz);
  float along=horiz>1e-4?abs(dot(q.xz/r,dir.xz/horiz)):0.;
  float fp=footprint*max(1.,along/max(abs(dir.y),.04));
  // Dusty gas is opaque: a ray only sees about one optical depth into it, so
  // detail is averaged over at most that path, not the whole slab crossing.
  float tauPath=2.5*scaleHeight(r)/max(KAPPA*sigma,.02);
  radialSpan=min(radialSpan,tauPath*horiz*along);
  float lod3=log2(max(1e-3,max(fp,radialSpan)*KR/r))+order*2.5;  // may be < 0
  // A piece of ray that sweeps across radius averages the lanes it crosses:
  // filter at least over that radial span (otherwise lanes seen at different
  // depths of the translucent disk beat into moiré).
  float lodS=log2(max(1.,max(fp,radialSpan)*STREAK_ROWS/(r*STREAK_SPAN)))+order*2.5;
  float lr=log(r);
  // Keplerian shear, Ω ∝ r^-3/2. Two staggered clocks are crossfaded so the
  // pattern never winds into rings; each cycle picks a fresh noise region.
  float omega=.252*pow(INNER/r,1.5);
  float c1=mod(uTime,CYCLE),c2=mod(uTime+CYCLE*.5,CYCLE);
  float k1=floor(uTime/CYCLE),k2=floor((uTime+CYCLE*.5)/CYCLE)+.5;
  float phi=atan(q.x,q.z);
  float yh=q.y/scaleHeight(r);
  vec3 g=mix(clumps(phi-omega*c1,lr,yh,k1,lod3),clumps(phi-omega*c2,lr,yh,k2,lod3),.5+.5*cos(c1*2.*PI/CYCLE));
  // Fine orbital lanes: nearly circular, so differential rotation leaves
  // their shape unchanged and a single sample suffices (crossfading two
  // sheared copies of thin lines would cross-hatch). They drift slowly and
  // are bent by the same warp field that moves the clumps.
  vec2 st=vec2(phi/(2.*PI)+uTime*.0015,lr/STREAK_SPAN+.37+g.y*.025);
  vec2 lanes=textureLod(uStreaks,st,lodS).rg;
  // Orbital lanes dominate the hot, sheared inner disk; further out the
  // structure turns into chaotic turbulent dust.
  float outerness=smoothstep(INNER*1.3,INNER*2.6,r);
  float laneW=mix(.8,.3,outerness*uTurbulence);
  float n=clamp((g.x*.5+g.z*.5)*(1.3-laneW*.6)+(lanes.r*.6+lanes.g*.4)*laneW-.15,0.,1.);
  float filament=smoothstep(.32,.74,n);
  // Higher-order images are tiny; keep their average brightness, drop detail.
  float detail=1./(1.+order*order*.9);
  filament=mix(.40,filament,detail);
  // Turbulence: dense knots and near-empty voids instead of an even sheet.
  float knots=smoothstep(.30,.72,g.x*.35+g.z*.65);
  float clumpy=mix(1.,.08+2.1*knots*knots,uTurbulence*detail);
  // Ragged thickness: the local scale height swells and thins with the warp
  // field, throwing puffs above and below the midplane.
  float m=exp2((g.y*1.4+(g.z-.5)*1.8)*2.*uTurbulence);
  float swell=min(12.,exp(-.5*yh*yh*(1./(m*m)-1.))/m);
  // Grain: fine dusty specks, mostly in the outer dust.
  float speck=0.;
  float grainW=uGrain*detail*smoothstep(INNER,INNER*2.,r);
  if(grainW>0.){
    vec3 qg=vec3(cos(phi+uTime*.004)*KA,sin(phi+uTime*.004)*KA,lr*KR+yh*1.7)/${NOISE_SIZE}.*7.;
    speck=smoothstep(.6,.88,textureLod(uNoise,qg,max(0.,lod3+2.8)).b)*grainW;
  }
  densityScale=sigma*(.10+1.8*filament)*clumpy*swell*(1.+2.5*speck);
  float temperature=clamp(pow(INNER/max(r,4.3),.82)*(.80+.40*n)+uTemp,0.,1.);
  // Self-emission is concentrated in the hot inner disk (∝ r^-falloff); the
  // outer disk is cool dust that only scatters light from the centre.
  float hot=pow(INNER/max(r,INNER*.72),uFalloff);
  float intensity=uExposure*2.*hot*(.15+1.7*filament)*mix(1.,.25+1.5*knots,uTurbulence);
  // Dust brightness follows its structure: lit knots, dark voids, glinting specks.
  float scattered=uExposure*uHalo*.11*pow(INNER/r,2.)*(.10+mix(.9*filament,2.*knots*knots,outerness)+4.*speck);
  if(uRelativity>0.){
    // Keplerian orbit seen by a static observer: β = 1/√(r-2).
    vec3 v=vec3(q.z,0.,-q.x)/r;
    float beta=min(.75,inversesqrt(max(r-2.,1.)));
    float gamma=inversesqrt(1.-beta*beta);
    float doppler=1./(gamma*(1.-beta*dot(v,-dir)));
    float g=doppler*sqrt(max(0.,1.-2./r))/sqrt(1.-2./length(uEye));
    g=mix(1.,g,uRelativity);
    temperature=clamp(temperature*g,0.,1.);
    intensity*=g*g*g;
  }
  source=diskColor(temperature)*intensity+vec3(1.,.60,.34)*scattered;
}
// Stars are points. jx, jy are the screen-space derivatives of the lensed
// sky direction, so each star's offset is mapped back to pixels and drawn as
// a ~1.5 px dot even where lensing stretches the sky into arcs.
vec3 starField(vec3 d,vec3 jx,vec3 jy){
  vec3 col=vec3(.0015,.002,.0035);
  float a=dot(jx,jx),b=dot(jx,jy),c=dot(jy,jy),det=a*c-b*b;
  if(det<1e-24)return col;
  // Point-source flux scales with magnification: sky area per pixel versus
  // the pixel's own solid angle. Squeezed images near the shadow dim out.
  float magnification=clamp(pixelAngle*pixelAngle/sqrt(det),0.,3.);
  for(int l=0;l<2;l++){
    float scale=l==0?70.:180.;
    vec3 cell=floor(d*scale);
    vec3 h=hash33(cell+float(l)*41.);
    if(h.x<(l==0?.90:.80))continue;
    vec3 s=normalize(cell+.25+.5*hash33(cell.zxy+9.));
    vec3 delta=s-d;
    float r1=dot(jx,delta),r2=dot(jy,delta);
    vec2 px=vec2(c*r1-b*r2,a*r2-b*r1)/det;
    float mag=pow(fract(h.y*13.7),5.)*(l==0?3.2:1.1)+.04;
    vec3 tint=mix(vec3(.70,.80,1.),vec3(1.,.86,.68),h.z);
    col+=tint*mag*magnification*exp(-dot(px,px)*1.6);
  }
  return col*uStars;
}
// How strongly lensing has compressed the image, as a continuous function of
// the angle the ray has swept around the hole: 0 for anything seen directly,
// ~1 for the secondary image under the shadow, ~2 at the photon ring. (A count
// of midplane crossings would jump wherever a grazing ray crosses the
// midplane and draw seams.)
float lensOrder(float sweep){return max(0.,(sweep-.9)/PI);}
vec3 rayDirection(vec2 uv){
  vec2 screen=(uv-.5)*2.;screen.x*=uResolution.x/uResolution.y;
  vec3 forward=normalize(uLook-uEye);
  vec3 right=normalize(cross(forward,uUp));
  vec3 up=cross(right,forward);
  vec2 rotated=mat2(cos(uRoll),-sin(uRoll),sin(uRoll),cos(uRoll))*screen;
  return normalize(forward+(right*rotated.x+up*rotated.y)*tan(uFov*.5));
}
vec3 traceRay(vec3 rd,out float impact,out float transmitOut,out vec3 escape){
  float r0=length(uEye);
  vec3 e1=uEye/r0;
  float radialDot=dot(rd,e1);
  vec3 perp=rd-e1*radialDot;
  float tl=length(perp);
  impact=r0*tl/sqrt(1.-2./r0);
  escape=rd;transmitOut=radialDot<0.?0.:1.;
  if(tl<1e-5)return vec3(0.);
  vec3 e2=perp/tl;
  float u=1./r0;
  float du=sqrt(max(0.,1./(impact*impact)-u*u+2.*u*u*u));
  if(radialDot>0.)du=-du;
  float phi=0.;vec3 p=uEye;
  vec3 radiance=vec3(0.);float transmit=1.;float travelled=0.;
  bool captured=false;vec3 dir=rd;
  for(int i=0;i<MAX_STEPS;i++){
    float dphi=clamp(.56*u,.006,.045);
    // Velocity Verlet on u'' = -u + 3u².
    float half_=du+.5*dphi*(-u+3.*u*u);
    float un=u+dphi*half_;
    if(un<=1e-5)break;
    float dun=half_+.5*dphi*(-un+3.*un*un);
    float phin=phi+dphi;
    vec3 pn=(e1*cos(phin)+e2*sin(phin))/un;
    vec3 seg=pn-p;float segLen=length(seg);dir=seg/segLen;
    // Volumetric disk. Two exact-in-the-limit integrators, blended by the
    // ray's vertical slope so neither shows its weakness:
    //  · steep rays: five world-fixed sheets at heights z·H(r) (z = -2.5…2.5),
    //    each one Gaussian slice of the vertical profile. Intersections move
    //    continuously between pixels, so nothing bands.
    //  · grazing rays: the chord inside the slab is cut into pieces whose
    //    vertical column is integrated analytically, so the disk seen edge-on
    //    is a smooth volume instead of stacked sheets.
    float hs=3.6*scaleHeight(max(1./u,1./un));
    if(max(p.y,pn.y)>-hs&&min(p.y,pn.y)<hs){
      float slope=abs(dir.y);
      float sheetMix=smoothstep(.055,.1,slope);
      float horiz=length(dir.xz);
      vec3 addS=vec3(0.),addP=vec3(0.);float keepS=1.,keepP=1.;
      if(sheetMix>0.){
        float H0=scaleHeight(length(p.xz)),H1=scaleHeight(length(pn.xz));
        bool down=pn.y<p.y;
        float slant=1./max(slope,.033);
        for(int j=0;j<LAYERS;j++){
          if(keepS<.01)break;
          float z=down?2.5-LAYER_DZ*float(j):-2.5+LAYER_DZ*float(j);
          float g0=p.y-z*H0,g1=pn.y-z*H1;
          if(g0*g1>0.||g0==g1)continue;
          float f=g0/(g0-g1);
          vec3 q=mix(p,pn,f);
          float rq=length(q.xz);
          if(rq<INNER-1.7||rq>OUTER)continue;
          float along=horiz>1e-4?abs(dot(q.xz/rq,dir.xz/horiz)):0.;
          // Radial distance to the next sheet's hit: gas detail is averaged
          // over it so stacked sheets never ghost.
          float radialSpan=LAYER_DZ*scaleHeight(rq)*slant*horiz*along;
          float weight=exp(-.5*z*z)*LAYER_DZ*.3989423;
          vec3 source;float densityScale;
          diskMaterial(q,dir,lensOrder(mix(phi,phin,f)),(travelled+segLen*f)*pixelAngle,radialSpan,source,densityScale);
          float alpha=1.-exp(-KAPPA*densityScale*weight*slant);
          addS+=keepS*alpha*source;keepS*=1.-alpha;
        }
      }
      if(sheetMix<1.){
        float dy=pn.y-p.y,ta=0.,tb=1.;
        if(abs(dy)>1e-7){
          float t1=(hs-p.y)/dy,t2=(-hs-p.y)/dy;
          ta=max(0.,min(t1,t2));tb=min(1.,max(t1,t2));
        }
        // Clip to the disk's outer cylinder r ≤ OUTER, so pieces are not
        // spent on empty slab (e.g. when the camera itself is inside it).
        {
          vec2 a2=p.xz,d2=pn.xz-p.xz;
          float qa=dot(d2,d2),qb=dot(a2,d2),qc=dot(a2,a2)-OUTER*OUTER;
          float disc=qb*qb-qa*qc;
          if(disc<=0.||qa<1e-12){tb=ta;}
          else{float sq=sqrt(disc);ta=max(ta,(-qb-sq)/qa);tb=min(tb,(-qb+sq)/qa);}
        }
        if(tb>ta){
          // Piece boundaries sit on a global grid of path length along the
          // ray, so they move continuously from pixel to pixel instead of
          // jumping with the integration steps (which drew rings).
          float sA=travelled+segLen*ta,sB=travelled+segLen*tb;
          // The grid is uniform in log(path length): pieces grow with distance
          // like the pixel footprint does, and one fixed grid covers any path.
          const float LOG_STEP=.055;  // 32 pieces cover a path-length ratio of 5.8
          float m0=floor(log(max(sA,.5))/LOG_STEP);  // sA is 0 when the camera sits inside the slab
          for(int k=0;k<32;k++){
            float s0=max(sA,exp((m0+float(k))*LOG_STEP)),s1=min(sB,exp((m0+float(k)+1.)*LOG_STEP));
            if(keepP<.01)break;
            if(s0>=sB)break;
            if(s1<=s0)continue;
            vec3 qa=mix(p,pn,(s0-travelled)/segLen),qb=mix(p,pn,(s1-travelled)/segLen);
            // Gas is sampled at the grid cell's centre (extrapolated along the
            // chord), so a cell split across two integration steps samples
            // the same point on both sides and leaves no seam.
            float sc=exp((m0+float(k)+.5)*LOG_STEP);
            vec3 qm=mix(p,pn,(sc-travelled)/segLen);
            float rq=length(qm.xz);
            if(rq<INNER-1.7||rq>OUTER)continue;
            float column=verticalColumn(qa.y,qb.y,s1-s0,scaleHeight(rq));
            if(column<1e-4)continue;
            vec3 source;float densityScale;
            diskMaterial(qm,dir,lensOrder(mix(phi,phin,(sc-travelled)/segLen)),sc*pixelAngle,max(sc*(exp(LOG_STEP)-1.)*horiz,.1*horiz),source,densityScale);
            float alpha=1.-exp(-KAPPA*densityScale*column);
            addP+=keepP*alpha*source;keepP*=1.-alpha;
          }
        }
      }
      radiance+=transmit*mix(addP,addS,sheetMix);
      transmit*=mix(keepP,keepS,sheetMix);
    }
    // Scattered glow: a faint, optically thin corona of hot gas around the
    // inner disk, integrated along the bent ray. Rays that skim the photon
    // sphere travel far through it, so it gathers into a halo at the shadow.
    if(uHalo>0.){
      float ra=1./u,rb=1./un,rm=.5*(ra+rb),my=(p.y+pn.y)*.5;
      if(min(ra,rb)<14.){   // beyond this the corona is < 0.2 % of its peak
        float flat_=exp(-.5*my*my/(.09*rm*rm+.2));
        // ∫ exp(-(r-2.6)/1.7) ds along the chord, exact for its radial sweep
        // (a long radial chord would otherwise be weighted by its midpoint).
        float ea=exp(-max(ra-2.6,0.)/1.7),eb=exp(-max(rb-2.6,0.)/1.7);
        float dr=abs(rb-ra);
        float column=dr>1e-3*rm?segLen/dr*1.7*abs(ea-eb):segLen*.5*(ea+eb);
        radiance+=transmit*vec3(1.,.78,.58)*(uHalo*uExposure*.022*column*(.3+.7*flat_));
      }
    }
    travelled+=segLen;
    p=pn;u=un;du=dun;phi=phin;
    if(u>=.49){captured=true;break;}
    if(u<1./max(r0*1.3,60.)&&du<0.)break;
    if(transmit<.01)break;
  }
  // Asymptotic direction: far out the orbit is u = A·sin(φ∞ - φ), so the
  // remaining sweep is atan(u, -du). Using the
  // last chord instead would make the direction jump with the step count.
  float phiInf=phi+atan(u,-du);
  escape=e1*cos(phiInf)+e2*sin(phiInf);
  transmitOut=captured||transmit<=.01?0.:transmit;
  return radiance;
}
void main(){
  pixelAngle=2.*tan(uFov*.5)/uResolution.y;
  float impact,transmit;vec3 escape;
  vec3 color=traceRay(rayDirection(vUv),impact,transmit,escape);
  // Lensed footprint of this pixel on the sky (derivatives in uniform flow).
  vec3 jx=dFdx(escape),jy=dFdy(escape);
  color+=transmit*starField(escape,jx,jy);
  // The photon ring and the thin inner images are narrower than a pixel:
  // supersample only the annulus around the critical impact parameter.
  if(impact>PHOTON_B-.08&&impact<PHOTON_B+.3){
    vec2 px=1./uResolution;float b,t;vec3 e;
    vec2 offsets[4]=vec2[4](vec2(.375,.125),vec2(-.125,.375),vec2(-.375,-.125),vec2(.125,-.375));
    for(int k=0;k<4;k++){
      color+=traceRay(rayDirection(vUv+px*offsets[k]),b,t,e);
      color+=t*starField(e,jx,jy);
    }
    color*=.2;
  }
  outColor=vec4(color/(1.+color),1.);
}`;

// Bright-pass + separable 9-tap Gaussian (5 linear taps).
const blurFragment=`#version 300 es
precision highp float;in vec2 vUv;out vec4 outColor;
uniform sampler2D uInput;uniform vec2 uDirection;uniform float uExtract;
vec3 tap(vec2 uv){vec3 c=texture(uInput,uv).rgb;if(uExtract>.5){c=c/max(vec3(.02),1.-c);c*=smoothstep(.5,1.6,max(c.r,max(c.g,c.b)));c=c/(1.+c);}return c;}
void main(){
  vec3 c=tap(vUv)*.227027;
  c+=(tap(vUv+uDirection*1.384615)+tap(vUv-uDirection*1.384615))*.316216;
  c+=(tap(vUv+uDirection*3.230769)+tap(vUv-uDirection*3.230769))*.070270;
  outColor=vec4(c,1.);
}`;

const finalFragment=`#version 300 es
precision highp float;in vec2 vUv;out vec4 outColor;
uniform sampler2D uScene;uniform sampler2D uBloom;uniform sampler2D uBloomWide;uniform float uTime;uniform vec2 uTexel;uniform float uSharpen;uniform float uGlow;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 decode(vec3 c,float floor_){return c/max(vec3(floor_),1.-c);}
void main(){
  // Light unsharp mask on the ray-traced image (stronger when it is upscaled).
  vec3 e=texture(uScene,vUv).rgb;
  vec3 ring=texture(uScene,vUv+vec2(uTexel.x,0.)).rgb+texture(uScene,vUv-vec2(uTexel.x,0.)).rgb
           +texture(uScene,vUv+vec2(0.,uTexel.y)).rgb+texture(uScene,vUv-vec2(0.,uTexel.y)).rgb;
  e=clamp(e+uSharpen*(4.*e-ring),0.,.995);
  vec3 base=decode(e,.03);
  vec3 glow=decode(texture(uBloom,vUv).rgb,.04);
  vec3 wide=decode(texture(uBloomWide,vUv).rgb,.04);
  vec3 c=base+(glow*.14+wide*.09)*uGlow;
  c=1.-exp(-c*1.1);
  c=max(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.15),0.);
  c=pow(max(c,0.),vec3(.92));
  c*=1.-.18*pow(length(vUv-.5),2.);
  c+=(hash(gl_FragCoord.xy+floor(uTime*6.))-.5)/600.;
  outColor=vec4(max(c,0.),1.);
}`;

function program(gl,vs,fs){
  const compile=(type,source)=>{
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const p=gl.createProgram(),v=compile(gl.VERTEX_SHADER,vs),f=compile(gl.FRAGMENT_SHADER,fs);
  gl.attachShader(p,v);gl.attachShader(p,f);gl.bindAttribLocation(p,0,'aPosition');gl.linkProgram(p);
  gl.deleteShader(v);gl.deleteShader(f);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  return p;
}
const uniforms=(gl,p,names)=>Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(p,n)]));

// Tileable 3D value-noise texture: seeded random values, softened with one
// [1 2 1] pass per axis and re-stretched. Mipmapped trilinear lookups of this
// texture are the noise octaves in the shader. Four independent channels.
function noiseVolume(size,seed=1337){
  let s=seed>>>0;
  const rand=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};
  const n=size*size*size,data=new Float32Array(n*4);
  for(let i=0;i<n*4;i++)data[i]=rand();
  const tmp=new Float32Array(n*4),idx=(x,y,z)=>((z*size+y)*size+x)*4,m=size-1;
  for(const axis of [0,1,2]){
    for(let z=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const a=axis===0?idx((x+m)&m,y,z):axis===1?idx(x,(y+m)&m,z):idx(x,y,(z+m)&m);
      const b=axis===0?idx((x+1)&m,y,z):axis===1?idx(x,(y+1)&m,z):idx(x,y,(z+1)&m);
      const c=idx(x,y,z);
      for(let k=0;k<4;k++)tmp[c+k]=(data[a+k]+2*data[c+k]+data[b+k])*.25;
    }
    data.set(tmp);
  }
  // Re-stretch each channel to mean ± 2.2σ: the blur leaves values bunched
  // around ½, and a min/max stretch would keep almost no contrast.
  const out=new Uint8Array(n*4);
  for(let k=0;k<4;k++){
    let sum=0,sq=0;for(let i=k;i<n*4;i+=4){sum+=data[i];sq+=data[i]*data[i];}
    const mean=sum/n,sd=Math.sqrt(Math.max(1e-12,sq/n-mean*mean));
    for(let i=k;i<n*4;i+=4)out[i]=Math.round(Math.min(1,Math.max(0,(data[i]-mean)/(4.4*sd)+.5))*255);
  }
  return out;
}

// Tileable 2D texture of orbital filaments: u = azimuth (one tile per orbit),
// v = log radius. Random texels are smeared along the orbit with a wide box
// filter (R: long arcs, G: short arcs) and lightly along the radius, then
// contrast-shaped so thin bright lanes separate from darker gaps.
function streakTexture(w,h,seed=7331){
  let s=seed>>>0;
  const rand=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};
  const out=new Uint8Array(w*h*2),row=new Float32Array(w),tmp=new Float32Array(w),field=new Float32Array(w*h);
  const boxRow=(src,dst,radius)=>{let acc=0;for(let i=-radius;i<=radius;i++)acc+=src[(i+w)%w];
    for(let x=0;x<w;x++){dst[x]=acc/(2*radius+1);acc+=src[(x+radius+1)%w]-src[(x-radius+w)%w];}};
  for(const [channel,radius] of [[0,170],[1,45]]){
    for(let y=0;y<h;y++){
      for(let x=0;x<w;x++)row[x]=rand();
      boxRow(row,tmp,radius);boxRow(tmp,row,radius);
      field.set(row,y*w);
    }
    let lo=1,hi=0;const blurred=new Float32Array(w*h);
    for(let y=0;y<h;y++){const a=((y+h-1)%h)*w,b=y*w,c=((y+1)%h)*w;
      for(let x=0;x<w;x++){const v=(field[a+x]+2*field[b+x]+field[c+x])*.25;blurred[b+x]=v;if(v<lo)lo=v;if(v>hi)hi=v;}}
    for(let i=0;i<w*h;i++){let v=(blurred[i]-lo)/(hi-lo);v=v*v*(3-2*v);v=v*v*(3-2*v);out[i*2+channel]=Math.round(v*255);}
  }
  return out;
}

// Orbit camera around the hole plus a free look direction: yaw and pitch
// turn the view away from the hole (the head turns, the body stays). The up
// vector follows the orbit, so any elevation from -90° to 90° is valid.
export function orbitCamera(azimuth=0,elevation=.1,distance=34,yaw=0,pitch=0){
  const ce=Math.cos(elevation),se=Math.sin(elevation),ca=Math.cos(azimuth),sa=Math.sin(azimuth);
  const position=[sa*ce*distance,se*distance,ca*ce*distance];
  const f0=position.map(v=>-v/distance),up0=[-sa*se,ce,-ca*se];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const r0=cross(f0,up0);
  const f1=f0.map((v,i)=>v*Math.cos(yaw)+r0[i]*Math.sin(yaw));
  const f2=f1.map((v,i)=>v*Math.cos(pitch)+up0[i]*Math.sin(pitch));
  const up=up0.map((v,i)=>v*Math.cos(pitch)-f1[i]*Math.sin(pitch));
  return {position,target:position.map((v,i)=>v+f2[i]),up,fov:40,roll:0};
}

const SCENE_UNIFORMS=['uNoise','uStreaks','uResolution','uEye','uLook','uUp','uTime','uFov','uRoll','uThickness','uExposure','uRelativity','uStars',
  'uInner','uOuter','uTurbulence','uDust','uGrain','uFalloff','uTemp','uHalo'];

export class Universe{
  constructor(canvas){
    this.canvas=canvas;
    this.gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
    if(!this.gl)throw new Error('需要支持 WebGL2 的浏览器');
    const gl=this.gl;
    this.p=program(gl,vertex,fragment);
    this.blur=program(gl,vertex,blurFragment);
    this.finish=program(gl,vertex,finalFragment);
    this.vao=gl.createVertexArray();gl.bindVertexArray(this.vao);
    const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    this.u=uniforms(gl,this.p,SCENE_UNIFORMS);
    this.blurU=uniforms(gl,this.blur,['uInput','uDirection','uExtract']);
    this.finishU=uniforms(gl,this.finish,['uScene','uBloom','uBloomWide','uTime','uTexel','uSharpen','uGlow']);
    this.noise=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_3D,this.noise);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,NOISE_SIZE,NOISE_SIZE,NOISE_SIZE,0,gl.RGBA,gl.UNSIGNED_BYTE,noiseVolume(NOISE_SIZE));
    gl.generateMipmap(gl.TEXTURE_3D);
    gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    for(const w of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(gl.TEXTURE_3D,w,gl.REPEAT);
    this.streaks=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,this.streaks);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,STREAK_W,STREAK_H,0,gl.RG,gl.UNSIGNED_BYTE,streakTexture(STREAK_W,STREAK_H));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
    this.targets=[];
    this.renderScale=1;
    this.resize();
  }
  target(w,h){
    const gl=this.gl,texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const framebuffer=gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('Framebuffer incomplete');
    return {texture,framebuffer,w,h};
  }
  resize(){
    const ratio=Math.min(devicePixelRatio||1,2,2400/Math.max(1,innerWidth),1600/Math.max(1,innerHeight));
    this.canvas.width=Math.max(1,Math.round(innerWidth*ratio));this.canvas.height=Math.max(1,Math.round(innerHeight*ratio));
    this.buildTargets();
  }
  // The ray-traced pass renders at renderScale × canvas size and is upsampled
  // in the final composite. Bloom runs at 1/3 and 1/6 of the canvas.
  setRenderScale(scale){
    scale=Math.max(.5,Math.min(1,scale));
    if(Math.abs(scale-this.renderScale)<.01)return;
    this.renderScale=scale;this.buildTargets();
  }
  buildTargets(){
    const gl=this.gl,w=this.canvas.width,h=this.canvas.height,size=(d,k)=>Math.max(1,Math.round(d*k));
    this.targets.forEach(t=>{gl.deleteFramebuffer(t.framebuffer);gl.deleteTexture(t.texture);});
    this.targets=[
      this.target(size(w,this.renderScale),size(h,this.renderScale)),
      this.target(size(w,1/3),size(h,1/3)),this.target(size(w,1/3),size(h,1/3)),
      this.target(size(w,1/6),size(h,1/6)),this.target(size(w,1/6),size(h,1/6)),
    ];
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  bind(unit,texture){const gl=this.gl;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texture);}
  pass(target,program){
    const gl=this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER,target?target.framebuffer:null);
    gl.viewport(0,0,target?target.w:this.canvas.width,target?target.h:this.canvas.height);
    gl.useProgram(program);
  }
  blurPass(target,source,dx,dy,extract){
    const gl=this.gl;
    this.pass(target,this.blur);this.bind(0,source.texture);
    gl.uniform1i(this.blurU.uInput,0);gl.uniform1f(this.blurU.uExtract,extract);
    gl.uniform2f(this.blurU.uDirection,dx,dy);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  render(time,camera,look={}){
    const gl=this.gl,[scene,a1,b1,a2,b2]=this.targets,u=this.u;
    camera||=orbitCamera();
    gl.bindVertexArray(this.vao);
    // 1. Ray-traced scene.
    this.pass(scene,this.p);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_3D,this.noise);
    gl.uniform1i(u.uNoise,0);
    this.bind(1,this.streaks);gl.uniform1i(u.uStreaks,1);
    gl.uniform2f(u.uResolution,scene.w,scene.h);
    gl.uniform3f(u.uEye,...camera.position);
    gl.uniform3f(u.uLook,...camera.target);
    gl.uniform3f(u.uUp,...(camera.up||[0,1,0]));
    gl.uniform1f(u.uTime,time);
    gl.uniform1f(u.uFov,camera.fov*Math.PI/180);
    gl.uniform1f(u.uRoll,camera.roll||0);
    gl.uniform1f(u.uThickness,look.thickness??1);
    gl.uniform1f(u.uExposure,look.exposure??1);
    gl.uniform1f(u.uRelativity,look.relativity??0);
    gl.uniform1f(u.uStars,look.stars??1);
    gl.uniform1f(u.uInner,look.inner??DISK_INNER);
    gl.uniform1f(u.uOuter,Math.max((look.outer??DISK_OUTER),(look.inner??DISK_INNER)+2));
    gl.uniform1f(u.uTurbulence,look.turbulence??.7);
    gl.uniform1f(u.uDust,look.dust??.6);
    gl.uniform1f(u.uGrain,look.grain??.5);
    gl.uniform1f(u.uFalloff,look.falloff??3);
    gl.uniform1f(u.uTemp,look.temperature??0);
    gl.uniform1f(u.uHalo,look.halo??1);
    gl.drawArrays(gl.TRIANGLES,0,3);
    // 2. Two-level bloom: a tight glow and a wide halo.
    this.blurPass(a1,scene,2/scene.w,0,1);
    this.blurPass(b1,a1,0,1/a1.h,0);
    this.blurPass(a2,b1,1/b1.w,0,0);
    this.blurPass(b2,a2,0,1/a2.h,0);
    // 3. Composite and tone map.
    this.pass(null,this.finish);
    this.bind(0,scene.texture);this.bind(1,b1.texture);this.bind(2,b2.texture);
    gl.uniform1i(this.finishU.uScene,0);gl.uniform1i(this.finishU.uBloom,1);gl.uniform1i(this.finishU.uBloomWide,2);
    gl.uniform1f(this.finishU.uTime,time);
    gl.uniform2f(this.finishU.uTexel,1/scene.w,1/scene.h);
    gl.uniform1f(this.finishU.uSharpen,.18+.3*(1-this.renderScale));
    gl.uniform1f(this.finishU.uGlow,look.glow??1);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
}
