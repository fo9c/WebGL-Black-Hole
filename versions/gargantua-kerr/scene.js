// Kerr black hole with a thin accretion disk. Geometric units: G = c = M = 1.
// Null geodesics are integrated in Boyer–Lindquist coordinates using Mino time,
// where the radial and polar motions decouple:
//   d²r/dλ² = R'(r)/2,  d²θ/dλ² = Θ'(θ)/2,  dφ/dλ = Φ(r,θ)
// (Carter 1968; Bardeen 1973; James et al. 2015, Class. Quantum Grav. 32 065001).
// The spin axis is +y and the disk lies in the xz-plane, rotating towards +φ.
export const DISK_OUTER=24;

export function horizonRadius(a){return 1+Math.sqrt(Math.max(0,1-a*a));}
// Innermost stable circular orbit for prograde orbits (Bardeen, Press & Teukolsky 1972).
export function iscoRadius(a){
  const z1=1+Math.cbrt(1-a*a)*(Math.cbrt(1+a)+Math.cbrt(1-a));
  const z2=Math.sqrt(3*a*a+z1*z1);
  return 3+z2-Math.sqrt((3-z1)*(3+z1+2*z2));
}

const vertex=`attribute vec2 aPosition;varying vec2 vUv;void main(){vUv=aPosition*.5+.5;gl_Position=vec4(aPosition,0.,1.);}`;

const fragment=`
precision highp float;
varying vec2 vUv;
uniform sampler2D uFlow;
uniform vec2 uResolution;
uniform vec3 uEye;
uniform vec3 uLook;
uniform vec3 uUp;
uniform vec2 uCenter;
uniform float uSpin;
uniform float uTime;
uniform float uFov;
uniform float uRoll;
uniform float uFlowHeight;
uniform float uInner;
uniform float uOuter;
const float PI=3.14159265359;
const int MAX_STEPS=360;
// Target change per step: fraction of r radially, radians in θ.
const float STEP=.035;
// Polar cap half-angle (sin θ) for the singularity-free angular integration.
const float CAP=.1;

float diskSample(float r,float phi,float y,out vec3 light){
  light=vec3(0.);
  if(r<uInner||r>uOuter)return 0.;
  float span=uOuter-uInner;
  float radial=(r-uInner)/span;
  float angular=phi/(2.*PI);
  vec3 p=vec3(r*sin(phi),y,r*cos(phi));
  float footprint=2.*distance(uEye,p)*tan(uFov*.5)/uResolution.y;
  float viewing=abs(normalize(uEye-p).y);
  float flowLevel=clamp(log2(max(1.,footprint*uFlowHeight/span))+.28*log2(1./max(.15,viewing))-.30,0.,9.);
  // Texture motion and colour grading were tuned in Schwarzschild radii (2M).
  float rs=r*.5;
  // Crossfade two bounded advection clocks. Unbounded differential rotation
  // eventually turns any finite texture into tightly wound aliasing rings.
  float cycle=mod(uTime,24.);
  float cycleB=mod(uTime+12.,24.);
  float angularRate=.252*pow(3./rs,1.5)/(2.*PI);
  vec3 materialA=SAMPLE_TEXTURE(uFlow,vec2(angular-cycle*angularRate,radial),flowLevel).rgb;
  vec3 materialB=SAMPLE_TEXTURE(uFlow,vec2(angular-cycleB*angularRate,radial),flowLevel).rgb;
  vec3 material=mix(materialA,materialB,.5+.5*cos(cycle*2.*PI/24.));
  float filament=material.r;
  float temperature=material.g;
  float density=smoothstep(uInner,uInner+.5,r)*(1.-smoothstep(uOuter-5.,uOuter,r));
  float hot=pow(3./rs,.9);
  float doppler=clamp(1.+.34*dot(vec3(cos(phi),0.,-sin(phi)),normalize(uEye-p)),.5,1.45);
  vec3 cool=mix(vec3(.30,.40,.65),vec3(.49,.36,.64),smoothstep(.28,.77,material.b)*.70);
  vec3 warm=mix(cool,vec3(1.,.57,.22),smoothstep(.23,.82,temperature));
  float warmTip=smoothstep(.55,.87,filament)*smoothstep(.51,.79,material.b)*(1.-temperature);
  warm=mix(warm,vec3(1.,.69,.39),warmTip*.64);
  float whiteCore=clamp(smoothstep(.67,.98,temperature)*.62+smoothstep(.56,.92,filament)*.33,0.,.93);
  warm=mix(warm,vec3(1.,.965,.88),whiteCore);
  float intensity=(pow(filament,1.30)*17.0+.075)*pow(hot,1.12)*doppler;
  intensity*=.85+.40*material.b;
  light=warm*intensity*density;
  return density*.97;
}
vec3 sky(){
  return vec3(.003,.004,.007);
}
void main(){
  vec2 screen=(vUv-vec2(uCenter.x,1.-uCenter.y))*2.;screen.x*=uResolution.x/uResolution.y;
  vec3 forward=normalize(uLook-uEye);
  vec3 right=normalize(cross(forward,uUp));
  vec3 up=normalize(cross(right,forward));
  vec2 rotated=mat2(cos(uRoll),-sin(uRoll),sin(uRoll),cos(uRoll))*screen;
  vec3 rd=normalize(forward+(right*rotated.x+up*rotated.y)*tan(uFov*.5));

  // Camera position in Boyer–Lindquist coordinates (oblate spheroidal mapping).
  float a=uSpin,a2=a*a;
  float R2=dot(uEye,uEye);
  float r=sqrt(.5*((R2-a2)+sqrt((R2-a2)*(R2-a2)+4.*a2*uEye.y*uEye.y)));
  float th=acos(clamp(uEye.y/r,-1.,1.));
  float phi=atan(uEye.x,uEye.z);
  float st=sin(th),ct=cos(th);
  vec3 er=vec3(st*sin(phi),ct,st*cos(phi));
  vec3 et=vec3(ct*sin(phi),-st,ct*cos(phi));
  vec3 ep=vec3(cos(phi),0.,-sin(phi));

  // Photon arriving at a zero-angular-momentum observer along -rd.
  vec3 n=-rd;
  float nr=dot(n,er),nt=dot(n,et),np=dot(n,ep);
  float sigma=r*r+a2*ct*ct,delta=r*r-2.*r+a2;
  float A=(r*r+a2)*(r*r+a2)-a2*delta*st*st;
  float lapse=sqrt(sigma*delta/A),omega=2.*a*r/A,varpi=sqrt(A/sigma)*st;
  float energy=lapse+omega*varpi*np;
  float pr=nr*sqrt(sigma/delta)/energy;
  float pt=nt*sqrt(sigma)/energy;
  float L=np*varpi/energy;
  float Q=pt*pt+ct*ct*(L*L/max(st*st,1e-6)-a2);
  float K=(L-a)*(L-a)+Q;
  float aL=a*L;
  // Trace backwards in time: negate the Mino-time velocities.
  float vr=-delta*pr,vt=-pt;
  float t=th;
  // Near a pole the φ equation is singular (L/sin²θ). Inside a small polar cap
  // the angular motion is integrated in local Cartesian coordinates
  // X = θp sinφ, Z = θp cosφ (θp = angle from the nearer pole), where it is a
  // weak harmonic oscillator X'' = -a²X plus a uniform frame-dragging rotation.
  bool cap=false,north=true;vec2 cp=vec2(0.),cv=vec2(0.);

  float horizon=1.+sqrt(max(0.,1.-a2));
  float escape=max(r*1.3,60.);
  vec3 radiance=vec3(0.);float transmit=1.;bool captured=false;
  float y=r*cos(t);
  for(int i=0;i<MAX_STEPS;i++){
    if(!cap&&sin(t)<CAP){
      cap=true;north=t<PI*.5;
      float tp=north?t:PI-t,vp=north?vt:-vt,w=-L/(tp*tp);
      cp=tp*vec2(sin(phi),cos(phi));
      cv=vp*vec2(sin(phi),cos(phi))+tp*w*vec2(cos(phi),-sin(phi));
    }
    float del0=r*r-2.*r+a2;
    float drag0=a*(r*r+a2-aL)/del0-a;
    // Step size limits the change in ln r, θ and φ. Frame dragging is weighted
    // by √Δ/r so it does not stall the march next to the horizon.
    float rate=abs(vr)/r+.02;
    float h;
    if(cap){
      h=min(STEP*clamp(r/8.,1.,3.)/rate,.02/(length(cv)+1e-6));
    }else{
      float s=sin(t);
      h=STEP*clamp(r/8.,1.,3.)/(rate+abs(vt)+abs(L/(s*s))+abs(drag0)*sqrt(max(0.,del0))/r);
    }
    float r0=r,phi0=phi,y0=y;
    vr+=.5*h*(2.*r*(r*r+a2-aL)-(r-1.)*K);
    float rm=r+.5*h*vr,dm=rm*rm-2.*rm+a2;
    float drag=a*(rm*rm+a2-aL)/dm-a;
    r+=h*vr;
    if(cap){
      cv-=.5*h*a2*cp;
      cp+=h*cv;
      float ang=-h*drag,ca=cos(ang),sa=sin(ang);
      cp=vec2(cp.x*ca+cp.y*sa,cp.y*ca-cp.x*sa);
      cv=vec2(cv.x*ca+cv.y*sa,cv.y*ca-cv.x*sa);
      cv-=.5*h*a2*cp;
      float tp=length(cp);
      phi=atan(cp.x,cp.y);t=north?tp:PI-tp;
      if(tp>CAP*1.05){cap=false;float vp=dot(cp,cv)/tp;vt=north?vp:-vp;}
    }else{
      float s=sin(t),c=cos(t);
      vt+=.5*h*(-a2*c*s+L*L*c/(s*s*s));
      float sm=sin(t+.5*h*vt);
      phi-=h*(L/(sm*sm)+drag);
      t+=h*vt;
      s=sin(t);c=cos(t);
      vt+=.5*h*(-a2*c*s+L*L*c/(s*s*s));
      // Away from turning points, snap onto the exact first integral Θ(θ) = (dθ/dλ)².
      float Th=Q+a2*c*c-L*L*c*c/(s*s);
      if(Th>.04*(Q+a2+L*L))vt=sign(vt)*sqrt(Th);
    }
    vr+=.5*h*(2.*r*(r*r+a2-aL)-(r-1.)*K);
    // Same for R(r) = (dr/dλ)²; leapfrog alone drifts at large r.
    float P=r*r+a2-aL,Rr=P*P-(r*r-2.*r+a2)*K;
    if(Rr>.01*r*r*r*r)vr=sign(vr)*sqrt(Rr);
    y=r*cos(t);
    // Three thin emitting sheets give the disk a soft vertical profile.
    for(int layer=0;layer<3;layer++){
      float physicalLayer=y>y0?2.-float(layer):float(layer);
      float height=(1.-physicalLayer)*.09;
      if((y0<height&&y>=height)||(y0>height&&y<=height)){
        float f=(y0-height)/(y0-y);
        vec3 emission;float opacity=diskSample(mix(r0,r,f),mix(phi0,phi,f),height,emission);
        float weight=physicalLayer==1.?1.:(physicalLayer==0.?.28:.15);
        float faceLight=y>y0?.44:1.;
        radiance+=emission*transmit*weight*faceLight;
        transmit*=1.-opacity*min(1.,weight);
      }
    }
    if(r<horizon*1.01){captured=true;break;}
    if(r>escape&&vr>0.)break;
    if(transmit<.015)break;
  }
  if(!captured)radiance+=sky()*transmit;
  gl_FragColor=vec4(radiance/(1.+radiance),1.);
}`;

const blurFragment=`precision highp float;varying vec2 vUv;uniform sampler2D uInput;uniform vec2 uDirection;uniform float uExtract;void main(){vec3 c=texture2D(uInput,vUv).rgb*.227027;c+=texture2D(uInput,vUv+uDirection*1.384615).rgb*.316216;c+=texture2D(uInput,vUv-uDirection*1.384615).rgb*.316216;c+=texture2D(uInput,vUv+uDirection*3.230769).rgb*.070270;c+=texture2D(uInput,vUv-uDirection*3.230769).rgb*.070270;if(uExtract>.5)c*=smoothstep(.22,.6,max(c.r,max(c.g,c.b)));gl_FragColor=vec4(c,1.);}`;

const finalFragment=`precision highp float;varying vec2 vUv;uniform sampler2D uScene;uniform sampler2D uBloom;uniform float uTime;float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec3 base=texture2D(uScene,vUv).rgb;vec3 glow=texture2D(uBloom,vUv).rgb;base=base/max(vec3(.03),1.-base);glow=glow/max(vec3(.04),1.-glow);vec3 c=base+glow*.18;c=1.-exp(-c*1.09);c=pow(max(c,0.),vec3(.91));c*=1.-.15*pow(length(vUv-.5),2.);c+=(hash(gl_FragCoord.xy+floor(uTime*6.))-.5)/700.;gl_FragColor=vec4(max(c,0.),1.);}`;

function program(gl,vs,fs){
  const compile=(type,source)=>{
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const p=gl.createProgram(),v=compile(gl.VERTEX_SHADER,vs),f=compile(gl.FRAGMENT_SHADER,fs);
  gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  return p;
}

export function orbitCamera(azimuth=0,elevation=.16,distance=42){
  return {
    position:[Math.sin(azimuth)*Math.cos(elevation)*distance,Math.sin(elevation)*distance,Math.cos(azimuth)*Math.cos(elevation)*distance],
    target:[0,0,0],up:[0,1,0],spin:.6,fov:37,roll:0,
  };
}

const SCENE_UNIFORMS=['uFlow','uResolution','uEye','uLook','uUp','uCenter','uSpin','uTime','uFov','uRoll','uFlowHeight','uInner','uOuter'];

export class Universe{
  constructor(canvas,flowImage){
    this.canvas=canvas;
    this.gl=canvas.getContext('webgl',{alpha:false,antialias:false,powerPreference:'high-performance'});
    if(!this.gl)throw new Error('WebGL unavailable');
    const gl=this.gl;
    this.explicitLod=!!gl.getExtension('EXT_shader_texture_lod');
    const sampleHeader=this.explicitLod
      ?'#extension GL_EXT_shader_texture_lod : enable\n#define SAMPLE_TEXTURE texture2DLodEXT\n'
      :'#define SAMPLE_TEXTURE(tex,uv,lod) texture2D(tex,uv)\n';
    this.p=program(gl,vertex,sampleHeader+fragment);
    this.blur=program(gl,vertex,blurFragment);
    this.finish=program(gl,vertex,finalFragment);
    this.quad=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    this.u=Object.fromEntries(SCENE_UNIFORMS.map(n=>[n,gl.getUniformLocation(this.p,n)]));
    this.blurU=Object.fromEntries(['uInput','uDirection','uExtract'].map(n=>[n,gl.getUniformLocation(this.blur,n)]));
    this.finishU=Object.fromEntries(['uScene','uBloom','uTime'].map(n=>[n,gl.getUniformLocation(this.finish,n)]));
    this.flowHeight=flowImage.naturalHeight||flowImage.height||2048;
    this.flow=this.makeTexture(flowImage);
    this.targets=[];
    this.renderScale=1;
    this.resize();
  }
  makeTexture(source){
    const gl=this.gl,t=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    if(this.explicitLod){
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    }else{
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    }
    return t;
  }
  target(w,h){
    const gl=this.gl,texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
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
  // in the final composite. Bloom always runs at one third of the canvas.
  setRenderScale(scale){
    scale=Math.max(.5,Math.min(1,scale));
    if(Math.abs(scale-this.renderScale)<.01)return;
    this.renderScale=scale;this.buildTargets();
  }
  buildTargets(){
    const gl=this.gl,w=this.canvas.width,h=this.canvas.height;
    this.targets.forEach(t=>{gl.deleteFramebuffer(t.framebuffer);gl.deleteTexture(t.texture);});
    const sw=Math.max(1,Math.round(w*this.renderScale)),sh=Math.max(1,Math.round(h*this.renderScale));
    const bw=Math.max(1,Math.round(w/3)),bh=Math.max(1,Math.round(h/3));
    this.targets=[this.target(sw,sh),this.target(bw,bh),this.target(bw,bh)];
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  use(p){
    const gl=this.gl;
    gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
    const attr=gl.getAttribLocation(p,'aPosition');
    gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
  }
  bind(unit,texture){const gl=this.gl;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texture);}
  render(time,camera){
    const gl=this.gl,[scene,a,b]=this.targets,u=this.u;
    camera||=orbitCamera();
    const spin=Math.max(0,Math.min(.998,camera.spin??.6));
    // 1. Ray-traced scene.
    gl.bindFramebuffer(gl.FRAMEBUFFER,scene.framebuffer);gl.viewport(0,0,scene.w,scene.h);
    this.use(this.p);this.bind(0,this.flow);
    gl.uniform1i(u.uFlow,0);
    gl.uniform1f(u.uFlowHeight,this.flowHeight);
    gl.uniform1f(u.uSpin,spin);
    gl.uniform1f(u.uInner,iscoRadius(spin));
    gl.uniform1f(u.uOuter,DISK_OUTER);
    gl.uniform2f(u.uResolution,scene.w,scene.h);
    gl.uniform3f(u.uEye,...camera.position);
    gl.uniform3f(u.uLook,...camera.target);
    gl.uniform3f(u.uUp,...(camera.up||[0,1,0]));
    gl.uniform2f(u.uCenter,...(camera.center||[.5,.5]));
    gl.uniform1f(u.uTime,time);
    gl.uniform1f(u.uFov,camera.fov*Math.PI/180);
    gl.uniform1f(u.uRoll,camera.roll||0);
    gl.drawArrays(gl.TRIANGLES,0,3);
    // 2. Bloom: bright-pass + horizontal blur, then vertical blur.
    this.use(this.blur);
    gl.uniform1i(this.blurU.uInput,0);
    gl.uniform1f(this.blurU.uExtract,1);
    gl.bindFramebuffer(gl.FRAMEBUFFER,a.framebuffer);gl.viewport(0,0,a.w,a.h);
    this.bind(0,scene.texture);gl.uniform2f(this.blurU.uDirection,3/scene.w,0);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,b.framebuffer);
    gl.uniform1f(this.blurU.uExtract,0);
    this.bind(0,a.texture);gl.uniform2f(this.blurU.uDirection,0,1/a.h);
    gl.drawArrays(gl.TRIANGLES,0,3);
    // 3. Composite and tone map.
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.canvas.width,this.canvas.height);
    this.use(this.finish);this.bind(0,scene.texture);this.bind(1,b.texture);
    gl.uniform1i(this.finishU.uScene,0);gl.uniform1i(this.finishU.uBloom,1);gl.uniform1f(this.finishU.uTime,time);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
}
