/* LUMORA game, bagian 1: matematika, pembentuk mesh, dan perender WebGL2. Satuan meter, Z ke atas, +Y ke papan depan.
   Dunia dibagi zona. Tiap zona punya volume oklusi, kotak pantulan, dan cahaya sendiri, dan hanya digambar bila tampak. */
"use strict";
window.LM = {};
(() => {
const { sin, cos, tan, sqrt, abs, min, max, PI, hypot, acos } = Math;
const V = LM.V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => hypot(a[0], a[1], a[2]), norm: a => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
};
LM.jepit = (x, a, b) => min(b, max(a, x)); LM.campur = (a, b, t) => a + (b - a) * t;
LM.halus = (a, b, x) => { x = LM.jepit((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
LM.acak = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
LM.warna = h => [1, 3, 5].map(i => Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2));

const F = (...a) => new Float32Array(a);
const M = LM.M = {
  I: () => F(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1), T: (x, y, z) => F(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1),
  S: (x, y = x, z = x) => F(x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1),
  X: a => { const c = cos(a), s = sin(a); return F(1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1); },
  Y: a => { const c = cos(a), s = sin(a); return F(c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1); },
  Z: a => { const c = cos(a), s = sin(a); return F(c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); },
  kali: (...m) => m.reduce((a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[i * 4 + j] = a[j] * b[i * 4] + a[4 + j] * b[i * 4 + 1] + a[8 + j] * b[i * 4 + 2] + a[12 + j] * b[i * 4 + 3]; return o; }),
  titik: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
  klip: (m, p) => { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15], q = M.titik(m, p); return [q[0] / w, q[1] / w, w]; },
  putar: (a, b) => { const v = V.cross(a, b), c = V.dot(a, b), k = 1 / (1 + max(c, -.9999)); const [x, y, z] = v; return F(x * x * k + c, x * y * k + z, x * z * k - y, 0, x * y * k - z, y * y * k + c, y * z * k + x, 0, x * z * k + y, y * z * k - x, z * z * k + c, 0, 0, 0, 0, 1); },
  persp: (fy, a, n, f) => { const t = 1 / tan(fy / 2); return F(t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0); },
  lihat: (e, t, u = [0, 0, 1]) => { const f = V.norm(V.sub(t, e)), s = V.norm(V.cross(f, u)), w = V.cross(s, f); return F(s[0], w[0], -f[0], 0, s[1], w[1], -f[1], 0, s[2], w[2], -f[2], 0, -V.dot(s, e), -V.dot(w, e), V.dot(f, e), 1); }
};

/* Pembentuk mesh. Semua permukaan lengkung lewat jala(): fungsi f(u,v) -> titik, normal dari beda hingga. */
class Bentuk {
  constructor() { this.v = []; this.i = []; this.j = []; }
  titik(p, n, o, u, v) {
    if (o.M) { const q = M.titik(o.M, p), z = M.titik(o.M, [0, 0, 0]); n = V.norm(V.sub(M.titik(o.M, n), z)); p = q; }
    if (!(V.len(n) > .5)) n = [0, 0, 1];
    const c = typeof o.c === "function" ? o.c(u, v, p) : o.c, b = typeof o.b === "function" ? o.b(p, u, v) : o.b || [0, 0, 0], w = o.uv || [0, 0, 1, 1];
    this.v.push([p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], o.g ?? .3, o.m || 0, b[0], b[1] ?? b[0], b[2] || 0, w[0] + (w[2] - w[0]) * u, w[1] + (w[3] - w[1]) * v, o.e || 0]);
    return this.v.length - 1;
  }
  jala(nu, nv, f, o) {
    if (this.q && nu < 30) { nu = max(6, nu * this.q | 0); nv = max(1, nv * this.q + .5 | 0); }
    const e = 1e-3, s = this.v.length, I = o.t ? this.j : this.i;
    for (let b = 0; b <= nv; b++) for (let a = 0; a <= nu; a++) {
      const u = a / nu, v = b / nv, vv = LM.jepit(v, .012, .988), p = f(u, v);
      let n = V.norm(V.cross(V.sub(f(u + e, vv), f(u - e, vv)), V.sub(f(u, min(1, vv + e)), f(u, max(0, vv - e)))));
      if (o.balik) n = V.mul(n, -1);
      this.titik(p, n, o, u, v);
      if (a < nu && b < nv) { const k = s + b * (nu + 1) + a; I.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1); }
    }
    return this;
  }
  segi(p, ex, ey, o) { const n = V.norm(V.cross(ex, ey)), I = o.t ? this.j : this.i, s = this.v.length; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) this.titik(V.add(p, V.add(V.mul(ex, u), V.mul(ey, v))), o.balik ? V.mul(n, -1) : n, o, u, v); I.push(s, s + 1, s + 2, s, s + 2, s + 3); return this; }
  kotak(x, y, z, sx, sy, sz, o) {
    const h = [sx / 2, sy / 2, sz / 2], r = min(o.r || 0, h[0], h[1], h[2]), I = o.t ? this.j : this.i, c = [x, y, z];
    for (let a = 0; a < 3; a++) for (const d of [-1, 1]) {
      const b = (a + 1) % 3, k = (a + 2) % 3, L = q => r ? [-h[q], -h[q] + r, h[q] - r, h[q]] : [-h[q], h[q]], lb = L(b), lk = L(k), s = this.v.length, m = lb.length;
      lk.forEach((vk, ik) => lb.forEach((vb, ib) => {
        const p = [0, 0, 0]; p[a] = d * h[a]; p[b] = vb; p[k] = vk; let n = [0, 0, 0]; n[a] = d;
        if (r) { const q = p.map((t, i) => LM.jepit(t, -h[i] + r, h[i] - r)); n = V.norm(V.sub(p, q)); for (let i = 0; i < 3; i++) p[i] = q[i] + n[i] * r; }
        this.titik(V.add(p, c), n, o, ib / (m - 1), ik / (m - 1));
        if (ib < m - 1 && ik < m - 1) { const w = s + ik * m + ib; I.push(w, w + 1, w + m + 1, w, w + m + 1, w + m); }
      }));
    }
    return this;
  }
  ell(c, r, o) { const f = o.f; return this.jala(o.nu || 18, o.nv || 12, (u, v) => { const a = u * 2 * PI, b = v * PI, s = sin(b); let d = [cos(a) * s, sin(a) * s, cos(b)]; if (f) d = f(d, a, b); return [c[0] + d[0] * r[0], c[1] + d[1] * r[1], c[2] + d[2] * r[2]]; }, { ...o, balik: !o.balik }); }
  /* Tabung halus melalui titik [x,y,z,rx,ry], ujung membulat. */
  tabung(q, o) {
    const n = q.length - 1, cap = o.cap ?? .12, acu = o.acu || [0, 1, 0];
    const at = t => { t = LM.jepit(t, 0, 1) * n; const i = min(n - 1, t | 0), k = t - i, a = q[max(0, i - 1)], b = q[i], c = q[i + 1], d = q[min(n, i + 2)]; return [0, 1, 2, 3, 4].map(j => { const A = a[j] ?? a[3], B = b[j] ?? b[3], C = c[j] ?? c[3], D = d[j] ?? d[3]; return .5 * (2 * B + (C - A) * k + (2 * A - 5 * B + 4 * C - D) * k * k + (3 * B - A - 3 * C + D) * k * k * k); }); };
    const nb = o.nv || 10, k = cap ? (o.nu > 12 ? 4 : 2) : 0, nt = nb + 2 * k; // cincin tambahan supaya ujung benar-benar membulat
    return this.jala(o.nu || 12, nt, (u, v) => {
      if (k) { const i = v * nt; v = i < k ? i / k * cap : i > nt - k ? 1 - (nt - i) / k * cap : cap + (i - k) / nb * (1 - 2 * cap); }
      let t = v, s = 1, g = 0;
      if (cap) { t = (v - cap) / (1 - 2 * cap); if (t < 0) { const a = -t * (1 - 2 * cap) / cap * PI / 2; s = cos(a); g = -sin(a); t = 0; } else if (t > 1) { const a = (t - 1) * (1 - 2 * cap) / cap * PI / 2; s = cos(a); g = sin(a); t = 1; } }
      const p = at(t), T = V.norm(V.sub(at(t + .01), at(t - .01))), X = V.norm(V.cross(abs(V.dot(acu, T)) > .999 ? [acu[2], acu[0], acu[1]] : acu, T)), Y = V.cross(T, X), a = u * 2 * PI, e = o.kotak ? 1 / Math.pow(Math.pow(abs(cos(a)), 4) + Math.pow(abs(sin(a)), 4), .25) : 1;
      return V.add(V.add(p, V.mul(T, g * min(p[3], p[4]) * (o.tumpul ?? .8))), V.add(V.mul(X, cos(a) * p[3] * s * e), V.mul(Y, sin(a) * p[4] * s * e)));
    }, { ...o, balik: !!o.balik });
  }
}
LM.Bentuk = Bentuk;

/* ---------- Shader ---------- */
const VS = `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;layout(location=3) in uvec4 aM;layout(location=4) in vec2 aU;layout(location=5) in vec4 aE;layout(location=6) in vec4 aI;layout(location=7) in vec4 aJ;
uniform mat4 uB[16];uniform mat4 uVP;
#ifdef BAYANG
out vec2 vU;
void main(){vec4 q=vec4(aP,1.);float w=float(aM.w)/255.;vec3 p=mix((uB[aM.y]*q).xyz,(uB[aM.z]*q).xyz,w)*aJ.x;float c=cos(aI.w),s=sin(aI.w);p.xy=mat2(c,s,-s,c)*p.xy;vU=aU;gl_Position=uVP*vec4(p+aI.xyz,1.);}
#else
uniform vec4 uA;out vec3 vP,vN,vL;out vec4 vC;out vec2 vU;flat out ivec2 vM;out float vE;flat out vec4 vJ;
void main(){vec4 q=vec4(aP,1.);float w=float(aM.w)/255.;mat4 A=uB[aM.y],B=uB[aM.z];vec3 p=mix((A*q).xyz,(B*q).xyz,w)*aJ.x,n=mix(mat3(A)*aN,mat3(B)*aN,w);float c=cos(aI.w),s=sin(aI.w);mat2 r=mat2(c,s,-s,c);p.xy=r*p.xy;n.xy=r*n.xy;
vP=p+aI.xyz;
#ifdef DAUN
float g=uA.w*1.3+vP.x*.7+vP.y*.5;vP.xy+=vec2(sin(g),cos(g*.8))*.022*aE.x*16.;
#endif
vN=n*sign(aJ.x);vL=aP;vC=vec4(aC.rgb*aC.rgb,aC.a);vU=aU;vM=ivec2(int(aM.x),0);vE=aE.x*16.;vJ=aJ;gl_Position=uVP*vec4(vP,1.);}
#endif`;
const UMUM = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DShadow;`;
/* Tiap zona (ruang, selasar, halaman) memasang kotak pantulan, volume oklusi, sisi jendela, dan cahayanya sendiri. */
const FA = UMUM + `
in vec3 vP,vN,vL;in vec4 vC;in vec2 vU;flat in ivec2 vM;in float vE;flat in vec4 vJ;out vec4 o;
uniform vec3 uEye,uSun,uLp[3],uLc[3],uLo,uHi,uVo,uVs,uDim;uniform vec4 uA,uGl,uS,uJ,uZ;uniform vec2 uJr;uniform mat4 uSM,uSF;uniform sampler2DShadow uSh,uSg;uniform sampler3D uVx;uniform sampler2D uNs,uLy,uLz;
// uA: siang, lampu, mr, waktu. uS: warna layar depan rgb, w = tajam bayangan. uJ: normal jendela xy, jarak, kuat. uZ: luar (0, .5, 1), malam, kabut, papan
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float pita(float x,float a,float b,float s){return smoothstep(a-s,a+s,x)*smoothstep(b+s,b-s,x);}
vec4 vox(vec3 p){return textureLod(uVx,(p-uVo)/uVs,0.);}
/* Turunan dihitung sekali di awal. Di dalam cabang hanya textureLod/Grad, supaya cabang bahan yang tidak terpakai benar-benar dilewati GPU. */
vec3 GX,GY;float LB;void ini(){GX=dFdx(vP);GY=dFdy(vP);LB=log2(max(length(GX),length(GY))*256.+1e-5);}
vec4 N(vec2 u,float s){return textureLod(uNs,u,LB+log2(s));}
vec4 NF(vec2 s,vec2 o){return textureGrad(uNs,vP.xy*s+o,GX.xy*s,GY.xy*s);}
vec3 langit(vec3 d){float h=max(d.z,0.);vec3 c=mix(vec3(.86,.95,1.02),vec3(.13,.33,.72),pow(h,.42))*1.2;float s=max(dot(d,uSun),0.);
 vec2 q=d.xy/(h+.16)*.055+uA.w*.0004;float n=textureLod(uNs,q,0.).r*.62+textureLod(uNs,q*2.9+.2,0.).g*.38;c=mix(c,vec3(1.28,1.22,1.16),smoothstep(.47,.70,n)*smoothstep(.0,.16,h)*.85);
 c+=vec3(1.,.70,.38)*(pow(s,7.)*.42+pow(s,90.)*1.1+pow(s,1800.)*9.);
 float a=atan(d.y,d.x)*.47746,g=.030+.075*textureLod(uNs,vec2(a,.31),2.).r,g2=.012+.05*textureLod(uNs,vec2(a*2.,.77),2.).g;c=mix(vec3(.40,.56,.70),c,smoothstep(g-.003,g+.003,d.z));c=mix(vec3(.20,.33,.30),c,smoothstep(g2-.002,g2+.002,d.z));
 if(uZ.y>.001){vec3 m=mix(vec3(.030,.055,.13),vec3(.004,.008,.028),pow(h,.5));m=mix(vec3(.006,.012,.02),m,smoothstep(g-.003,g+.003,d.z));vec3 v=d*95.;float r=h3(floor(v));m+=vec3(.8,.9,1.)*step(.9935,r)*smoothstep(.42,.05,length(fract(v)-.5))*(.25+1.2*fract(r*911.))*step(.1,d.z);float b=abs(dot(d,normalize(vec3(.55,-.35,.76))));m+=vec3(.10,.12,.17)*exp(-b*b*26.)*(.2+n)*.5;c=mix(c,m,uZ.y);}
 return c*mix(vec3(1.),uDim,uA.z*.6*(1.-uZ.y));}
vec3 env(vec3 p,vec3 r,float k){
 if(uZ.x>.9)return r.z>0.?langit(r):mix(vec3(.26,.27,.24),langit(vec3(r.xy,.05)),.3+r.z*.3)*uA.x;
 vec3 q=1./(r+vec3(equal(r,vec3(0.)))*1e-4),t3=max((uLo-p)*q,(uHi-p)*q);float t=min(t3.x,min(t3.y,t3.z));vec3 h=p+r*t;float s=.015+k*t*.55;
 vec3 c=mix(vec3(.045,.05,.06),vec3(.13,.16,.2),r.z*.5+.5)*(.35+.65*min(uA.y,1.6)+.4*uA.x);
 bool bx=t==t3.x&&r.x*uJ.x>.0001,by=t==t3.y&&r.y*uJ.y>.0001;
 if(bx||by){if(uZ.x>.1)return langit(normalize(vec3(r.xy,max(r.z,.02))));float a=(bx?h.y:h.x)-uJr.x,y=abs(mod(a,3.)-1.5),w=pita(h.z,.85,2.7,s)*pita(a,0.,uJr.y-uJr.x,s)*(1.-smoothstep(1.29-s,1.29+s,y)),l=min(abs(mod(a,.5)-.25-.25*sign(mod(a,.5)-.25)),abs(mod(h.z-1.10,.5)-.25));w*=mix(1.,smoothstep(.0,.035,l),clamp(1.-s*9.,0.,1.));c=mix(c,mix(vec3(.62,.86,.72),vec3(1.05,1.35,1.6),smoothstep(.8,2.,h.z))*1.9*uA.x*uJ.w,w);}
 else if(t==t3.z&&r.z>0.&&uZ.x<.1){float a=.05,g=a/(a+s*1.6),u=mod(h.x+4.5,9.)-4.5,x=abs(abs(u)-1.78),y=abs(mod(h.y+.58,2.4)-1.2);c+=vec3(.5,.8,1.15)*4.5*min(uA.y,1.)*g*(smoothstep(a+s,a*.4,x)+smoothstep(a+s,a*.4,y)*step(abs(u),1.7));}
 else if(uZ.w>.5&&t==t3.y&&r.y>0.)c=mix(c,uS.rgb,pita(h.x,-2.02,1.72,s)*pita(h.z,.97,2.47,s));
 float oc=0.;for(int i=1;i<4;i++)oc+=vox(p+r*(.22*float(i*i))).r;return c*clamp(1.25-oc*.75,.06,1.);}
float bayang(vec3 p,vec3 n){vec4 s=uSM*vec4(p+n*.022,1.);vec2 e=abs(s.xy);float f=0.;
 if(max(e.x,e.y)<.985){vec3 q=s.xyz*.5+.5;float a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283;for(int i=0;i<6;i++){float r=sqrt((float(i)+.5)/6.)*uS.w;float b=a+float(i)*2.4;f+=textureLod(uSh,vec3(q.xy+vec2(cos(b),sin(b))*r,q.z-.0006),0.);}return f/6.;}
 s=uSF*vec4(p+n*.07,1.);vec3 q=s.xyz*.5+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return 1.;for(int i=0;i<3;i++){float b=float(i)*2.09;f+=textureLod(uSg,vec3(q.xy+vec2(cos(b),sin(b))*.0005,q.z-.0012),0.);}return f/3.;}
vec3 cahaya(vec3 n,float s,float nl,vec4 vx,float ao,float mr,float kulit){
 vec3 L=vec3(3.6,2.75,1.95)*s*nl*uA.x;
 float wl=pow(clamp(dot(n,normalize(vec3(uJ.xy,.22)))*.5+.5,0.,1.),1.6)/(1.+.30*max(0.,uJ.z-dot(uJ.xy,vP.xy)))*uJ.w;
 vec3 D=vec3(.66,.86,1.05)*1.5*wl*uA.x+vec3(.62,.80,1.)*uA.y*(.16+.44*max(0.,n.z*.65+.35))+vec3(1.,.72,.48)*vx.g*2.2*uA.x*(.6-.4*n.z)+vec3(.05,.065,.085);
 vec3 E=vec3(.50,.66,.94)*(.60+.48*n.z)+vec3(.46,.37,.26)*(.5-.5*n.z)*.7;
 L+=ao*mix(D,E*uA.x,uZ.x);
 if(kulit>.5)L+=vec3(.16,.05,.03)*(L.r*.5+.1);
 L*=mix(vec3(1.),uDim,mr)*mix(vec3(1.),vec3(.10,.13,.24),uZ.y);
 for(int i=0;i<3;i++){vec3 d=uLp[i]-vP;float q=dot(d,d);L+=uLc[i]*mix(.3,1.,ao)*max(0.,dot(n,d)/sqrt(q)*.75+.25)/(.25+q);}
 return L;}
vec3 kabut(vec3 c,float dist,float mr){vec3 f=mix(vec3(.34,.44,.55)*(.25+.5*uA.x+.2*min(uA.y,1.2)),vec3(.72,.82,.92),uZ.x)*mix(vec3(1.),mix(vec3(.28),uDim,uZ.x),mr);f=mix(f,vec3(.02,.035,.07),uZ.y);return mix(c,f,1.-exp(-max(0.,dist-1.5)*uZ.z));}
vec3 riak(vec3 c,vec3 wb,float wd,float mr,int m){float ft=exp(-pow((wd-uGl.w)*2.6,2.))*step(.001,uGl.w)*step(uGl.w,40.);
 if(ft>.01||(m==2&&mr>.01)){vec3 W=abs(GX)+abs(GY);vec2 g=(wb.z>.6?vP.xy:wb.x>.6?vP.yz:vP.xz)*4.,w=(wb.z>.6?W.xy:wb.x>.6?W.yz:W.xz)*4.;g=vec2(g.x+g.y*.5,g.y*.866);w=vec2(w.x+w.y*.5,w.y*.866)*1.2;vec2 e=min(fract(g),1.-fract(g));float l=max(max(smoothstep(w.x+.02,0.,e.x),smoothstep(w.y+.02,0.,e.y)),smoothstep(w.x+.02,0.,min(fract(g.x+g.y),1.-fract(g.x+g.y))));l*=clamp(1.-max(w.x,w.y)*1.4,0.,1.);
  c+=vec3(.35,.80,1.)*(ft*(.22+1.6*l)+(m==2?.05*l*mr*exp(-wd*wd*.10):0.));}return c;}
/* PBR: normal dari tinggi prosedural (meter), pantulan lingkungan Karis, dan kilap GGX. */
vec3 bump(vec3 n,float h){vec3 a=cross(GY,n),b=cross(n,GX);float d=dot(GX,a);return normalize(abs(d)*n-sign(d)*(dFdx(h)*a+dFdy(h)*b)+n*1e-9);}
vec3 pantul(vec3 F,float r,float nv){vec4 q=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;vec2 b=vec2(-1.04,1.04)*a+q.zw;return F*b.x+b.y;}
vec3 ggx(vec3 n,vec3 v,vec3 l,vec3 F,float r,float nv){vec3 h=normalize(v+l);float a=max(.0025,r*r),a2=a*a,nh=max(dot(n,h),0.),nl=max(dot(n,l),0.),k=a*.5,d=nh*nh*(a2-1.)+1.;return (F+(1.-F)*pow(1.-max(dot(v,h),0.),5.))*min(40.,a2/(d*d+1e-6))*.25/((nl*(1.-k)+k)*(nv*(1.-k)+k)+1e-3)*nl;}
vec3 bara(float t){return vec3(1.,.30,.045)*t*2.2+vec3(1.,.75,.25)*t*t*t*2.6;}
float kaustik(vec2 p){float a=N(p*.16+uA.w*.011,.16).r,b=N(p*.19-uA.w*.013+.4,.19).b;return pow(max(0.,1.-abs(a-b)*5.5),5.);}
`;
const FS = FA + `
void main(){
 int m=vM.x;vec3 v=normalize(uEye-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;float dist=distance(uEye,vP);
 float dz=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))),jd=1./gl_FragCoord.w;if(jd<.62&&(jd-.32)/.3<dz)discard;
 vec3 al=vC.rgb;float gl=vC.a;float wd=distance(vP,uGl.xyz),mr=uA.z*smoothstep(uGl.w+.2,uGl.w-.6,wd);
 vec3 wb=abs(vN);vec2 tu=wb.z>wb.x&&wb.z>wb.y?vL.xy:wb.x>wb.y?vL.yz:vL.xz;
 vec3 em=vec3(0.);float mt=0.,hh=0.,bs=0.;ini();vec2 UX=dFdx(vU),UY=dFdy(vU),W=abs(GX.xy)+abs(GY.xy);vec4 nz=N(tu*.9,.9);
 if(m==0){float mx=max(al.r,max(al.g,al.b)),mn=min(al.r,min(al.g,al.b));mt=smoothstep(.62,.72,gl)*smoothstep(.45,.2,mx-mn)*smoothstep(.93,.8,mx);al*=.93+.14*nz.g;gl*=.8+.4*nz.r;hh=nz.a*.0012+N(tu*5.3,5.3).r*.0004;}
 else if(m==1){vec4 g=N(vec2(vL.x*.22+vJ.y*.37,vL.y*2.6+vJ.y*.61+.05*nz.r),1.2),g2=N(vec2(vL.x*.9,vL.y*11.),5.);al=mix(vec3(.40,.185,.075),vec3(.68,.385,.18),smoothstep(.25,.75,g.r*.75+g2.g*.25));gl*=.75+.5*g.g;}
 else if(m==2){vec2 q=vP.xy/vec2(.15,2.1);float r=floor(q.x);q.y+=fract(r*.618)*1.;float id=h3(vec3(r,floor(q.y),3.));vec4 g=NF(vec2(2.7,.17),vec2(id*7.,id*3.)),g2=NF(vec2(9.,.6),vec2(id,0.));
  al*=mix(vec3(.16,.085,.052),vec3(.36,.215,.135),smoothstep(.22,.78,g.r*.7+g2.g*.3))*(.72+.5*id);vec2 e=abs(fract(q)-.5),w=W/vec2(.15,2.1);float c=max(smoothstep(.5-.018-w.x,.5-.006,e.x),smoothstep(.5-.0014-w.y,.5,e.y));al*=1.-.7*c*clamp(1.-w.x*1.6,0.,1.);gl*=(.7+.5*g2.r)*(1.-.5*c);n=normalize(n+vec3((g2.g-.5)*.012,(nz.r-.5)*.014,0.));hh=g2.r*.0011-c*.0028;}
 else if(m==3){al*=.95+.10*nz.r;n=normalize(n+(nz.gra-.5)*.02);}
 else if(m==27){vec4 k=N(vec2(tu.x*.35,tu.y*.12),.3),k2=N(tu*3.1,3.1);al*=(.90+.16*nz.r+.06*k2.g)*mix(vec3(.74,.70,.62),vec3(1.),smoothstep(-.05,.42,vP.z+(k.r-.5)*.5))*(1.-.22*smoothstep(.55,.8,k.g)*wb.x);n=normalize(n+(k2.rgb-.5)*.05);hh=k2.a*.0022+nz.b*.002;}
 else if(m==18){vec2 q=vP.xy/.5,e=abs(fract(q)-.5),w=W/.5;float id=h3(vec3(floor(q),1.)),c=max(smoothstep(.485-w.x,.496,e.x),smoothstep(.485-w.y,.496,e.y))*clamp(1.-max(w.x,w.y)*1.5,0.,1.);if(vE>0.&&mod(floor(q.x)+floor(q.y),2.)>.5)al*=vec3(.62,.70,.74);al*=(.92+.12*id)*(1.-.45*c)*(.94+.12*nz.r);gl*=(.75+.4*nz.g)*(1.-.7*c);n=normalize(n+vec3(id-.5,fract(id*7.)-.5,0.)*.012);hh=-c*.0025+nz.a*.0003;}
 else if(m==19){float a=NF(vec2(1.7),vec2(0.)).g,b=NF(vec2(2.3),vec2(.37)).a;al*=.92+.14*nz.r;al=mix(al,vec3(.24,.20,.17),smoothstep(.61,.66,a)*.75);al=mix(al,vec3(.86,.83,.78),smoothstep(.62,.68,b)*.6);vec2 q=vP.xy/1.5,e=abs(fract(q)-.5),w=W/1.5;al*=1.-.4*max(smoothstep(.495-w.x,.498,e.x),smoothstep(.495-w.y,.498,e.y))*clamp(1.-max(w.x,w.y)*3.,0.,1.);gl*=.75+.4*nz.g;}
 else if(m==20){vec4 a=NF(vec2(.045),vec2(0.)),b=NF(vec2(.8),vec2(0.)),c=NF(vec2(5.1,3.7),vec2(0.));float k=clamp(1.-dist*.03,.25,1.);al=mix(vec3(.085,.17,.035),vec3(.25,.33,.085),clamp(a.r*.75+b.g*.5-.1,0.,1.))*mix(1.,.45+1.1*c.g,k);al=mix(al,vec3(.30,.25,.14),smoothstep(.66,.8,b.r)*.45);n=normalize(n+vec3(c.r-.5,c.b-.5,0.)*.8*k);}
 else if(m==21){vec2 q=vP.xy/vec2(.24,.12);float r=floor(q.y);q.x+=mod(r,2.)*.5;vec2 f=floor(q),e=abs(fract(q)-.5),w=W/vec2(.24,.12);float id=h3(vec3(f,2.)),c=max(smoothstep(.47-w.x,.49,e.x),smoothstep(.44-w.y,.48,e.y))*clamp(1.2-max(w.x,w.y)*1.2,0.,1.);float g=NF(vec2(.11),vec2(0.)).r;al*=(.78+.34*id)*(.86+.3*nz.r);al=mix(al,vec3(.17,.20,.10),smoothstep(.52,.75,g)*c*.8);al*=1.-.5*c;n=normalize(n+vec3(id-.5,fract(id*9.)-.5,0.)*.05+(nz.gra-.5)*.06);hh=-c*.006+nz.g*.003;
  if(uZ.x>.9&&wb.z>.8){bs=smoothstep(.545,.585,NF(vec2(.037),vec2(.3)).b*.7+g*.3+c*.012-id*.012);al*=1.-.55*bs;gl=mix(gl,.955,bs);hh*=1.-bs;n=normalize(mix(n,vec3((N(vP.xy*.7+uA.w*.03,.7).rg-.5)*.03,1.),bs));}}
 else if(m==22){float c=NF(vec2(7.),vec2(0.)).g,g=NF(vec2(.13),vec2(0.)).r;al*=(.80+.4*c)*(.86+.28*g);n=normalize(n+vec3(c-.5,nz.g-.5,0.)*.16);gl*=.5+g;hh=c*.0022;}
 else if(m==23){float a=N(vP.xy*1.6,1.6).g,b=N(vP.yx*2.9,2.9).a;al=mix(vec3(.10,.14,.12),vec3(.42,.40,.32),smoothstep(.35,.7,a*.6+b*.4));em=vec3(.75,1.,.95)*kaustik(vP.xy)*.55*uA.x*mix(vec3(1.),uDim,mr)*bayang(vP,vec3(0.,0.,1.));al*=vec3(.55,.85,.82);}
 else if(m==33){vec2 q=vU*vec2(1.,5.);float r=floor(q.y),e=min(min(vU.x,1.-vU.x),min(vU.y,1.-vU.y)),id=h3(vec3(r,vE*7.,floor(dot(vL,vec3(1.,3.,7.)))));bool b=e<.13;vec2 k=b?(min(vU.x,1.-vU.x)<min(vU.y,1.-vU.y)?vU.yx:vU):vU;vec4 s=N(vec2(k.x*.35+id,k.y*2.6),2.2),s2=N(vec2(k.x*.9,k.y*9.),6.);al=mix(vec3(.30,.155,.060),vec3(.66,.42,.20),clamp(s.r*.8+s2.g*.35-.08,0.,1.))*(b?.82:.8+.3*id);float c=b?0.:smoothstep(.06,.0,min(fract(q.y),1.-fract(q.y))),l=smoothstep(.0,.012,abs(e-.13));al*=(1.-.75*c)*(.35+.65*l);hh=(b?.012:0.)-c*.006+s2.r*.0012;vec2 p=abs(vU-.5);float pk=smoothstep(.016,.010,length(p-.435));al=mix(al,vec3(.42),pk);mt=pk;gl=mix(.22+.2*s2.g,.7,pk);}
 else if(m==34){vec3 p=normalize(vL-vec3(0.));float s=min(min(abs(p.x),abs(p.y)),min(abs(length(p.xz-vec2(1.05,0.))-.78),abs(length(p.xz+vec2(1.05,0.))-.78))),w=fwidth(s),k=vE>0.?1.:smoothstep(.022-w,.022+w,s);float a=N(p.xy*2.4+p.z,30.).g,b=N(p.yz*2.4+p.x,30.).a;al*=.82+.3*nz.r;al=mix(vec3(.02),al,k);gl=vE>0.?.5:.34+.15*b;hh=vE>0.?a*.001:(a+b)*.0011*k-(1.-k)*.002;}
 else if(m==35){float a=N(tu*.55,.55).r,b=N(tu*1.9+.3,1.9).g,z=N(tu*.42+.1,.42).b,k=smoothstep(.055,.0,abs(z-.5+(b-.5)*.16)),r=vC.a;al=mix(vec3(.030,.026,.026),vec3(.17,.13,.11),a*.7+b*.35);gl=.28*b;hh=a*.05+b*.014-k*.03;em=bara(k*(.55+.45*sin(uA.w*2.+z*40.))+smoothstep(.75,1.,r)*.9)*vJ.z*3.2;}
 else if(m==36){float a=N(tu*3.,3.).r,b=N(tu*7.,7.).g,k=smoothstep(.44,.62,N(tu*2.1+vec2(0.,uA.w*.012),2.1).b*.8+.2*sin(uA.w*3.+a*30.)*.3+.08);al=mix(vec3(.018),vec3(.12,.10,.09),a*b*1.6);gl=.1;hh=a*.012+b*.004;em=bara(k*(.3+.7*a))*vE*.55;}
 else if(m==37){float a=N(vec2(tu.x*.5,tu.y*19.),14.).g;mt=1.;gl=clamp(gl+(a-.5)*.22,.1,.97);al*=.92+.14*nz.r;hh=a*.00025;}
 else if(m==24){vec4 g=N(vec2(atan(vL.y,vL.x)*.7,vL.z*.5),3.);al*=.55+.9*g.r;n=normalize(n+(g.gra-.5)*.5);}
 else if(m==25||m==5){vec3 t=pow(m==5?textureGrad(uLy,vU,UX,UY).rgb:textureGrad(uLz,vU,UX,UY).rgb,vec3(2.2));if(vE>0.){em=t*vE*mix(1.,.8,mr);al=vec3(.01);}else al=t*.82;}
 else if(m==26){vec2 q=vec2((wb.x>wb.y?vP.y:vP.x)/.26,vP.z/.13),w=vec2(wb.x>wb.y?W.y:W.x,W.x*.0+abs(GX.z)+abs(GY.z))/vec2(.26,.13);q.x+=.5*mod(floor(q.y),2.);float g=abs(fract(q.x)-.5),r=fract(q.y),k=clamp(1.3-max(w.x,w.y)*1.6,0.,1.),id=h3(vec3(floor(q),4.));al*=mix(.8,(.55+.5*smoothstep(.5,.12,g))*(.62+.5*smoothstep(0.,.35,r)),k)*(.80+.4*id)*(.8+.4*nz.r);n=normalize(n+vec3(wb.x>wb.y?0.:(fract(q.x)-.5),wb.x>wb.y?(fract(q.x)-.5):0.,0.)*.6*k);}
 else if(m==29){float x=tu.x/.038,k=floor(x),i=h3(vec3(k,floor(vP.z*2.6),floor(vP.x+vP.y))),h=.60+.36*fract(i*17.),f=fract(x);vec3 c=i<.18?vec3(.55,.20,.10):i<.36?vec3(.07,.21,.32):i<.5?vec3(.66,.60,.47):i<.66?vec3(.10,.27,.22):i<.8?vec3(.62,.38,.10):i<.9?vec3(.28,.10,.16):vec3(.35,.52,.60);c*=.75+.5*fract(i*31.);c=mix(c,vec3(.8,.74,.6),step(.68,fract(i*7.))*pita(vU.y/h,.62,.72,.01));c*=smoothstep(0.,.16,f)*smoothstep(1.,.84,f)*.8+.2;al=vU.y>h||i<.035?vec3(.022,.018,.016):c;}
 else if(m==7){float w=N(vL.xz*7.,7.).g*.6+N(vL.yz*vec2(9.,7.),8.).r*.4;al*=.8+.4*w;}
 else if(m==9){float r=length(vL.xy);if(r>1.70&&r<1.80)discard;em=al*(.55+.35*sin(r*42.))*.95;al*=.3;}
 else if(m==4)em=al*vE;
 else if(m==30){float p=fract(uA.w*1.15),b=exp(-p*8.)+.55*exp(-fract(p-.26)*9.);em=al*vE*(gl>.5?1.:.62+.75*b)*(.12+.88*uA.z);al=vec3(.2);gl=0.;}
 else if(m==32){vec3 t=pow(textureGrad(uLy,vU,UX,UY).rgb,vec3(2.2));em=t*vE*(.12+.88*uA.z);al=mix(al,vec3(.05),max(t.r,t.b));}
 else if(m==28){float f=pow(1.-max(dot(n,v),0.),2.);em=al*(.34+.62*pow(max(0.,dot(n,normalize(vec3(-.4,-.5,.75)))),1.2)+.12*nz.r)+vec3(.35,.78,1.)*f*.9*(1.-vE*.05);al*=.25;gl=0.;}
 else if(m==16){em=al*vE*min(uA.y,1.);al=mix(vec3(.5),al,min(uA.y,1.));}
 {float hj=clamp(1.6-length(GX+GY)*42.,0.,1.);if(hj>0.&&m!=6&&m!=4)n=bump(n,hh*hj);}
 vec4 vx=vox(vP+n*.17);float ao=clamp(1.28-vx.r*1.25,.12,1.);ao*=mix(1.,smoothstep(-.12,.5,vP.z),.25*(1.-uZ.x));
 float wrap=m==6?.25:0.,nl=max(0.,(dot(n,uSun)+wrap)/(1.+wrap)),s=nl>0.&&uA.x>.01&&uZ.y<.99?bayang(vP,normalize(vN)*sign(dot(vN,v))):0.;
 vec3 L=cahaya(n,s,nl,vx,ao,mr,m==6?1.:0.),c=al*L;float nv=max(dot(n,v),0.),fr=.04+.96*pow(1.-nv,5.);vec3 R=reflect(-v,n);
 if(m==13)c+=al*vec3(1.,.86,.7)*uA.x*.5*(.6+.4*wb.x);
 if(m==7)c+=al*L*.35*pow(1.-nv,3.);
 if(gl>.02){float k=clamp(1.-gl,.04,1.),ek=mix(1.,.45,uZ.x*(1.-max(bs,mt)));vec3 F=mix(vec3(.04),al,mt);c*=1.-mt;c+=env(vP,R,k*k*.55)*(pantul(F,k,nv)*mix(1.25,1.,mt)*mix(smoothstep(.0,.5,gl),1.,mt)+(m==2?.03:0.))*mix(1.,.42,mr*(1.-.4*mt))*ek*mix(1.,ao,.6);
  c+=vec3(3.6,2.75,1.95)*uA.x*(1.-uZ.y)*s*ggx(n,v,uSun,F,max(k,.07),nv)*smoothstep(.02,.3,gl);
  if(gl>.3)for(int i=0;i<3;i++)if(uLc[i].x+uLc[i].y+uLc[i].z>.01){vec3 d=uLp[i]-vP;float q=dot(d,d);c+=uLc[i]*ggx(n,v,d/sqrt(q),F,max(k,.12),nv)/(.25+q);}}
 c=kabut(c+em,dist,mr);o=vec4(riak(c,wb,wd,mr,m),1.);}`;
/* Daun: kartu kecil dengan pola lima helai, rumput: kartu dengan bilah. */
const POLA = `float pola(vec2 u,float e){if(e<.5){float k=0.;for(int i=0;i<4;i++){float f=float(i),x=u.x-.14-.24*f-(u.y*u.y)*(.09-.06*f),w=.055*(1.-u.y*(.92+.08*sin(f*5.)));k=max(k,step(abs(x),w));}return k*step(u.y,.72+.06*sin(u.x*31.));}vec2 p=u*2.-1.;return step(length(p),.22+.76*pow(abs(cos(atan(p.y,p.x)*2.5)),.65));}`;
const FD = FA + POLA + `
void main(){ini();if(pola(vU,vE)<.5)discard;vec3 v=normalize(uEye-vP),n=normalize(vN);float dist=distance(uEye,vP);if(dist<.8)discard;float wd=distance(vP,uGl.xyz),mr=uA.z*smoothstep(uGl.w+.2,uGl.w-.6,wd);
 vec4 vx=vox(vP+n*.3);float ao=clamp(1.2-vx.r*.8,.3,1.)*vC.a;float d=dot(n,uSun),s=uZ.y<.99?bayang(vP,uSun):0.;vec3 al=vC.rgb*(.82+.36*N(vP.xz*.8,.8).r);
 if(vE<.5)al*=.45+.85*vU.y;vec3 c=al*cahaya(n,s,max(0.,d*.6+.4)*.8,vx,ao,mr,0.)+al*vec3(1.3,1.5,.5)*s*pow(max(0.,dot(-v,uSun)),3.)*1.4*uA.x*(1.-uZ.y)*mix(1.,.5,mr);
 o=vec4(riak(kabut(c,dist,mr),abs(n),wd,mr,0),1.);}`;
const FP = FA + `
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+3.1;a*=.5;}return s/.94;}
void main(){vec3 v=normalize(uEye-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;vec3 q=normalize(vL),c,em=vec3(0.);int k=int(vJ.y+.5);
 if(k>9){int w=k-10;c=w==0?vec3(.92,.95,1.):w==1?vec3(.95,.13,.08):w==2?vec3(.13,.15,.18):w==3?vec3(.12,.32,.95):w==4?vec3(1.,.42,.10):w==5?vec3(.35,.78,1.):w==6?vec3(.22,.62,.14):w==7?vec3(.50,.21,.09):vec3(.95,.82,.50);float fr=pow(1.-max(dot(n,v),0.),2.4),d=max(0.,dot(n,normalize(vec3(-.45,-.5,.75)))),h=pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.45,-.5,.75)))),40.);o=vec4(c*(.22+.75*d)+vec3(.35,.78,1.)*fr*.9+h*.9,1.);return;}
 vec3 P=k==0?q*5.:k==1?q*vec3(1.5,1.5,4.)+n3(q*3.):k==2?q*2.4+1.7:k==3?q*3.:k==4?vec3(q.xy*1.6,q.z*8.):k==5?vec3(q.xy,q.z*7.):q*3.4+vec3(0.,0.,uA.w*.12);float f=fbm(P),f2=fbm(k==2?q*6.:q*8.-uA.w*.1);
 if(k==0)c=mix(vec3(.30,.27,.25),vec3(.62,.58,.54),smoothstep(.3,.7,f));
 else if(k==1)c=mix(vec3(.72,.40,.13),vec3(.97,.82,.52),smoothstep(.3,.7,f));
 else if(k==2){c=mix(vec3(.01,.10,.42),vec3(.03,.24,.55),f);c=mix(c,mix(vec3(.08,.36,.11),vec3(.42,.36,.16),f2),smoothstep(.5,.55,f));c=mix(c,vec3(.95),smoothstep(.86,.93,abs(q.z)+.1*f));c=mix(c,vec3(1.),.75*smoothstep(.54,.72,fbm(q*vec3(3.,3.,6.)+vec3(uA.w*.02,0.,5.))));}
 else if(k==3){c=mix(vec3(.40,.09,.03),vec3(.82,.33,.13),smoothstep(.3,.7,f));c=mix(c,vec3(.95,.9,.86),smoothstep(.93,.96,q.z));}
 else if(k==4){f=.5+.5*sin(q.z*17.+f*5.);c=mix(vec3(.50,.27,.15),vec3(.93,.82,.66),f);c=mix(c,vec3(.72,.20,.08),smoothstep(.2,.12,length(vec2(atan(q.y,q.x)-.6,(q.z+.36)*1.9))));}
 else if(k==5)c=mix(vec3(.66,.48,.26),vec3(.95,.84,.60),.5+.5*sin(q.z*13.+f*3.));
 else{em=mix(vec3(1.4,.22,.02),vec3(3.6,1.7,.55),smoothstep(.3,.72,f*.7+f2*.3));c=vec3(0.);}
 if(k<6)em=c*.42+vec3(.35,.78,1.)*pow(1.-max(dot(n,v),0.),2.6)*1.1;
 vec3 L=vec3(.14,.17,.22)*1.6;for(int i=0;i<3;i++){vec3 d=uLp[i]-vP;float r=dot(d,d);L+=uLc[i]*max(0.,dot(n,d)/sqrt(r)*.75+.25)/(.25+r);}
 o=vec4(c*L+em,1.);}`;
/* Bahan tembus pandang: lensa, cermin dan air hologram, kaca jendela, air kolam. */
const FB = FA + `
void main(){ini();int m=vM.x;vec3 v=normalize(uEye-vP),Na=normalize(vN),n=dot(Na,v)<0.?-Na:Na;float dist=distance(uEye,vP),wd=distance(vP,uGl.xyz),mr=uA.z*smoothstep(uGl.w+.2,uGl.w-.6,wd);
 if(m==26){vec2 a=N(vP.xy*.23+uA.w*.012,.23).rg,b=N(vP.yx*.31-uA.w*.015,.31).rg;n=normalize(vec3((a+b-1.)*.16,1.));}
 float nv=max(dot(n,v),0.),fr=.04+.96*pow(1.-nv,5.);vec3 R=reflect(-v,n);
 if(m==12){vec3 L=cahaya(n,0.,0.,vec4(0.),1.,mr,0.),e=min(env(vP,R,.02),2.)*mix(1.,.55,mr);vec3 k=vec3(.030,.034,.040)*L+e*(fr*.8+.05)*mix(1.,.6,uZ.x)+vec3(.16,.42,.55)*mr*(.015+.30*pow(1.-nv,2.5))+vec3(.5,.26,.08)*.05*smoothstep(.3,1.,vU.x);o=vec4(k,.52+.3*fr);}
 else if(m==14){float f=pow(1.-nv,2.);float g=smoothstep(.93,1.,abs(fract(vU.x*24.)-.5)*2.)+smoothstep(.93,1.,abs(fract(vU.y*6.)-.5)*2.);o=vec4((vec3(.30,.70,.95)*(.10+.9*f+.16*g)+env(vP,R,.0)*.22)*vJ.z,(.24+.2*f)*vJ.z);}
 else if(m==15){float w=sin(vL.x*42.+uA.w*1.6)*sin(vL.y*55.-uA.w*1.3),f=pow(1.-nv,3.);o=vec4((vec3(.03,.15,.24)*.34+vec3(.25,.7,.95)*(f*.35+.05*max(w,0.)))*vJ.z,.17*vJ.z);}
 else if(m==17){vec3 k=mix(vec3(1.),uDim,mr);if(dot(Na,v)>0.){float a=mix(.16,.93,smoothstep(5.,15.,dist));o=vec4((langit(vec3(R.xy,abs(R.z)+.03))*(.16+.84*fr)*.8+vec3(.012,.02,.03))*k*(a*.6+.4),a);}else o=vec4(vec3(.5,.62,.7)*(.05+fr*.4)*k*uA.x*.4,.05);}
 else if(m==26){float s=bayang(vP,vec3(0.,0.,1.));vec3 k=mix(vec3(1.),uDim,mr);vec3 c=langit(vec3(R.xy,abs(R.z)+.01))*fr*.85+vec3(.02,.09,.085)*k*(.5+.5*s);vec3 h=normalize(v+uSun);c+=vec3(3.6,2.75,1.95)*pow(max(dot(n,h),0.),700.)*s*3.;o=vec4(c,.38+.5*fr);}
 else{float f=pow(1.-nv,2.2);vec3 h=normalize(v+normalize(vec3(-.45,-.5,.75)));o=vec4((vC.rgb*(vE*.12+.9*f)+pow(max(dot(n,h),0.),60.)*.5)*vJ.z,(.10+.30*f)*vJ.z);}}`;
const FL = FA + `void main(){o=vec4(langit(normalize(vP-uEye)),1.);}`;
const FBD = UMUM + POLA + `in vec2 vU;void main(){if(pola(vU,1.)<.5)discard;}`;
/* Efek: garis, pendar, label, bayangan kontak, berkas matahari, cincin, konfeti. Satu gambar ber-instance. */
const VX = `#version 300 es
layout(location=0) in vec4 aA;layout(location=1) in vec4 aB;layout(location=2) in vec4 aC;layout(location=3) in vec4 aT;
uniform mat4 uVP;uniform vec3 uEye,uKa,uAt,uSun;out vec2 q;out vec4 c,t;flat out int k;out float g;
void main(){vec2 u=vec2(gl_VertexID&1,gl_VertexID>>1&1);q=u*2.-1.;k=int(aB.w+.5);c=aC;t=aT;g=0.;vec3 p=aA.xyz;float w=aA.w;
 if(k==0){vec3 d=aB.xyz-p,m=mix(p,aB.xyz,u.x);vec3 s=normalize(cross(d,uEye-m)+1e-6);float l=max(w,distance(uEye,m)*.0011);c*=min(1.,.35+.65*w/l);p=m+s*q.y*l*3.;g=u.x*length(d);}
 else if(k==5){float a=aB.z;mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));p.xy+=r*(q*aB.xy);}
 else if(k==6){p=mix(p,aB.xyz,u.x)-uSun*w*u.y;}
 else if(k==7)p.xy+=q*w;
 else if(k==2){p+=uKa*q.x*w*aB.x+uAt*q.y*w;}
 else if(k==4){float a=aB.x;vec2 r=mat2(cos(a),sin(a),-sin(a),cos(a))*(q*vec2(1.,cos(aB.y)*.6));p+=(uKa*r.x+uAt*r.y)*w;}
 else if(k==10){float l=length(aB.xyz);vec3 a=l>.05?aB.xyz/l:uAt,s=normalize(cross(a,uEye-p)+1e-6);p+=a*q.y*w*(1.+t.x*l)+s*q.x*w;}
 else if(k==15){vec3 s=normalize(vec3(p.y-uEye.y,uEye.x-p.x,0.)+1e-6);p+=s*q.x*w+vec3(aB.yz*u.y*u.y,aB.x*u.y);}
 else if(k==8||k==9||k==12||k==13){float a=aB.x;vec2 r=mat2(cos(a),sin(a),-sin(a),cos(a))*q;p+=(uKa*r.x+uAt*r.y)*w;}
 else p+=(uKa*q.x+uAt*q.y)*w;
 gl_Position=uVP*vec4(p,1.);}`;
const FX = UMUM + `
in vec2 q;in vec4 c,t;flat in int k;in float g;uniform sampler2D uLb,uNs;uniform highp sampler2D uDp;uniform float uT;uniform vec3 uKa,uAt,uSun,uAs;uniform vec4 uDk;out vec4 o;
/* uDk: dekat-jauh proyeksi, 1 bila peta kedalaman tersedia. uAs: cahaya untuk asap dan air. */
vec3 api(float t){t=clamp(t,0.,1.);return vec3(3.4,.62,.05)*t+vec3(4.2,2.5,.45)*t*t*t+vec3(1.,1.6,1.8)*pow(t,8.);}
float lembut(float s){if(uDk.z<.5)return 1.;float n=texelFetch(uDp,ivec2(gl_FragCoord.xy),0).r*2.-1.;return clamp((uDk.y/(n+uDk.x)-1./gl_FragCoord.w)/s,0.,1.);}
void main(){float r=length(q);
 if(k==0){float y=abs(q.y);float a=exp(-y*y*14.)+.16*exp(-y*y*3.);if(t.x>0.)a*=smoothstep(.35,.5,abs(fract(g*t.x-uT*t.y)-.5)*2.);if(t.z>0.)a*=.6+1.3*pow(.5+.5*cos((g*t.z-uT*t.w)*6.283),8.);o=vec4(c.rgb*c.a*a,0.);}
 else if(k==1){float a=pow(max(0.,1.-r),2.4);o=vec4(c.rgb*c.a*a,0.);}
 else if(k==2){vec4 x=texture(uLb,mix(t.xy,t.zw,vec2(q.x*.5+.5,.5-q.y*.5)));o=vec4(x.rgb*c.rgb,x.a)*c.a;}
 else if(k==3){float a=smoothstep(1.,.2,r);o=vec4(c.rgb*c.a*a,0.);}
 else if(k==4)o=vec4(c.rgb,1.)*c.a;
 else if(k==5){vec2 e=max(abs(q)-t.x,0.)/(1.-t.x);float a=max(0.,1.-length(e));a=a*a*(3.-2.*a);o=vec4(0.,0.,0.,a*c.a);}
 else if(k==6){float x=q.x*.5+.5,y=q.y*.5+.5;o=vec4(c.rgb*c.a*pow(max(0.,sin(x*3.1416)),1.5)*pow(clamp(1.-y,0.,1.),1.6)*smoothstep(0.,.03,y),0.);}
 else if(k==8||k==9){vec2 u=q*.105+t.x;float n=texture(uNs,u+vec2(0.,-uT*.02)).r*.6+texture(uNs,u*2.3+t.x+uT*.015).g*.4,d=1.-r-(n-.5)*(1.5+t.y*1.2),a=smoothstep(0.,.55,d)*c.a*lembut(k==8?.35:.6);if(a<.002)discard;
  vec3 nn=uKa*q.x+uAt*q.y+cross(uKa,uAt)*sqrt(max(0.,1.-r*r))+(n-.5)*1.4*uAt;float li=.42+.58*clamp(dot(nn,uSun)*.6+.45,0.,1.);vec3 s=c.rgb*uAs*li*(.65+.7*n);
  if(k==9)o=vec4(s*a,a);else{float h=clamp((smoothstep(0.,.8,d)*1.15+(n-.42)*1.5)*max(0.,1.-t.y*t.z),0.,1.);o=vec4(s*a*(1.-h)+api(h)*1.7*a*smoothstep(0.,.2,h),a*mix(1.,.72,h));}}
 else if(k==10){float a=smoothstep(1.,.55,r);if(a<.01)discard;float z=sqrt(max(0.,1.-r*r)),h=pow(max(0.,dot(normalize(uKa*q.x+uAt*q.y+cross(uKa,uAt)*z),normalize(uSun+cross(uKa,uAt)))),40.);o=vec4(mix(c.rgb,vec3(1.),.5+.5*q.y)*uAs*(.22+.75*pow(1.-z,1.5))+uAs*h*3.6,.34+.45*(1.-z))*a*c.a;}
 else if(k==12){float n=texture(uNs,q*.16+t.x).g*.55+texture(uNs,q*.5+t.x*3.).r*.45,a=smoothstep(t.y,t.y+.16,n*1.25-r*.55)*smoothstep(1.,.75,r)*c.a*lembut(.2);o=vec4(c.rgb*uAs*(.5+.7*n)*a,a*.8);}
 else if(k==13){float e=abs(q.x*q.y),s=pow(max(0.,1.-r),1.6)*(.006/(e+.006))+pow(max(0.,1.-r*1.6),6.)*2.;o=vec4(c.rgb*c.a*s*lembut(.05),0.);}
 else if(k==15){float y=q.y*.5+.5,v=uT*(.30+.1*fract(t.x*7.))*t.z;vec2 u=vec2(q.x*.11+t.x,y*.13-v);float n=texture(uNs,u).r,n2=texture(uNs,u*2.7+.4-vec2(0.,v*.6)).g,x=q.x+(n-.5)*1.7*y+(n2-.5)*.55*y,w=.78*pow(1.-y,.62)*smoothstep(-.08,.16,y),d=w-abs(x)+(n2-.5)*.75*y+(n-.5)*.35*y,a=smoothstep(0.,.17,d)*smoothstep(0.,.05,y)*c.a*lembut(.12);
  if(t.y<.5){float h=clamp(d*1.7+.16-y*.34,0.,1.);o=vec4(api(h)*c.rgb*1.15*a,a*.42);}
  else{float s=smoothstep(.36,.12,length(vec2(q.x*2.1,y-.14)));o=vec4((c.rgb*2.4*(1.1-y*.6)*(.5+1.2*smoothstep(.25,.0,d))+vec3(.35,.8,1.6)*2.4*s)*a,a*.08);}}
 else{float a=smoothstep(t.x*2.,0.,abs(r-1.+t.x*2.))+.10*step(r,1.)*r;if(t.y>0.)a*=.35+.65*step(.3,fract(atan(q.y,q.x)*.159*t.y+uT*.05));o=vec4(c.rgb*c.a*a,0.);}
}`;
const VP = `#version 300 es
out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(q*2.-1.,0.,1.);}`;
const FTurun = UMUM + `in vec2 q;out vec4 o;uniform sampler2D uX;uniform vec4 uK;void main(){vec2 p=uK.xy;vec3 c=texture(uX,q+p*vec2(-1,-1)).rgb+texture(uX,q+p*vec2(1,-1)).rgb+texture(uX,q+p*vec2(-1,1)).rgb+texture(uX,q+p).rgb;c=min(c*.25,vec3(12.));if(uK.z>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uK.z*.6,uK.z*1.8,l);}o=vec4(c,1.);}`;
const FNaik = UMUM + `in vec2 q;out vec4 o;uniform sampler2D uX;uniform vec4 uK;void main(){vec2 p=uK.xy;vec3 c=vec3(0.);for(int i=0;i<8;i++){float a=float(i)*.7854;c+=texture(uX,q+vec2(cos(a),sin(a))*p*1.8).rgb;}o=vec4((c+texture(uX,q).rgb*2.)*.1*uK.z,1.);}`;
/* Oklusi ambien layar: posisi dan normal disusun dari kedalaman, delapan contoh spiral, lalu dihaluskan dengan menghormati tepi benda. */
const AOU = UMUM + `in vec2 q;out vec4 o;uniform highp sampler2D uDp;uniform sampler2D uX;uniform vec4 uK,uPr;uniform vec2 uZz;
float jarak(ivec2 i){return uZz.y/(texelFetch(uDp,clamp(i,ivec2(0),textureSize(uDp,0)-1),0).r*2.-1.+uZz.x);}
vec3 titik(ivec2 i){float d=jarak(i);vec2 n=(vec2(i)+.5)*uK.xy*2.-1.;return vec3((n.x+uPr.z)*d/uPr.x,n.y*d/uPr.y,-d);}`;
const FAo = AOU + `void main(){ivec2 i=ivec2(q/uK.xy);vec3 p=titik(i);float D=-p.z;if(D>45.){o=vec4(1.,D,0.,1.);return;}
 vec3 a=titik(i+ivec2(1,0))-p,b=p-titik(i-ivec2(1,0)),c=titik(i+ivec2(0,1))-p,d=p-titik(i-ivec2(0,1)),n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
 float R=.62,rs=min(R*uPr.y*.5/D,.22),f0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.;
 for(int k=0;k<8;k++){float u=(float(k)+.6)/8.,g=f0+float(k)*2.3999632;vec2 e=vec2(cos(g)*uK.y/uK.x*0.+cos(g),sin(g))*u*rs;vec3 v=titik(i+ivec2(e*(1./uK.y)))-p;float vv=dot(v,v),vn=dot(v,n)-.008-.0025*D,f=max(R*R-vv,0.);s+=f*f*f*max(vn/(vv+.012),0.);}
 o=vec4(max(0.,1.-s*3.6/(R*R*R*R*R*R*8.)),D,0.,1.);}`;
const FAoH = UMUM + `in vec2 q;out vec4 o;uniform sampler2D uX;uniform vec4 uK;void main(){ivec2 i=ivec2(gl_FragCoord.xy),m=textureSize(uX,0)-1;float D=texelFetch(uX,i,0).g,s=0.,w=0.;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 t=texelFetch(uX,clamp(i+ivec2(x,y),ivec2(0),m),0).rg;float k=max(0.,1.-abs(t.g-D)/(.05+D*.03));s+=t.r*k;w+=k;}o=vec4(w>0.?s/w:1.,D,0.,1.);}`;
const FAoP = AOU + `void main(){ivec2 i=ivec2(gl_FragCoord.xy),m=textureSize(uX,0)-1;float D=jarak(i);if(D>45.){o=vec4(1.);return;}vec2 h=gl_FragCoord.xy*.5-.5,f=fract(h);ivec2 j=ivec2(floor(h));float s=0.,w=0.;for(int k=0;k<4;k++){ivec2 e=ivec2(k&1,k>>1);vec2 t=texelFetch(uX,clamp(j+e,ivec2(0),m),0).rg;float g=(e.x==1?f.x:1.-f.x)*(e.y==1?f.y:1.-f.y)*max(0.,1.-abs(t.g-D)/(.08+D*.05))+1e-5;s+=t.r*g;w+=g;}
 float a=mix(s/w,1.,smoothstep(16.,45.,D));a=mix(1.,a,uK.z);o=vec4(pow(vec3(a),vec3(1.,.96,.90)),1.);}`;
/* Adaptasi mata: rata-rata terang satu bingkai, dicampur perlahan ke tekstur 1x1. */
const FMata = UMUM + `in vec2 q;out vec4 o;uniform sampler2D uX;uniform vec4 uK;void main(){float s=0.;for(int y=0;y<6;y++)for(int x=0;x<6;x++){vec3 c=min(texture(uX,(vec2(x,y)+.5)/6.*.86+.07).rgb,vec3(6.));s+=log(dot(c,vec3(.25,.62,.13))+.01);}o=vec4(clamp(pow(uK.x/exp(s/36.),.24),.80,1.22),0.,0.,uK.y);}`;
const FAkhir = UMUM + `in vec2 q;out vec4 o;uniform sampler2D uX,uY,uEx,uNs;uniform vec4 uK,uR,uMt,uC[4],uHz[3];
// uR: rasio, aberasi, air di lensa, sinar matahari. uMt: matahari di layar, tampak, waktu. uC: gelombang kejut. uHz: sumber udara panas.
vec3 tetes(vec2 p,float k,float s){vec2 g=p*s,i=floor(g);vec4 r=textureLod(uNs,i*.137+.07,0.),r2=textureLod(uNs,i.yx*.271+.33,0.);vec2 c=.5+(r2.rg-.5)*.9,d=fract(g)-c;d.y*=.8;float a=.10+.26*r.b,l=length(d)/a;if(r.g>.32+k*.34||l>1.)return vec3(0.);return vec3(-d*(1.-l*.4)/s*2.2,smoothstep(1.,.8,l));}
void main(){vec2 p=q,A=vec2(uR.x,1.);
 for(int i=0;i<4;i++)if(uC[i].w>.001){vec2 d=(q-uC[i].xy)*A;float l=length(d),w=(l-uC[i].z)/(.03+uC[i].z*.16);p-=d/max(l,1e-4)/A*exp(-w*w)*(w<0.?1.:.6)*uC[i].w;}
 for(int i=0;i<3;i++)if(uHz[i].w>.001){vec2 d=(q-uHz[i].xy)*A/uHz[i].z;d.y=d.y>0.?d.y*.45:d.y*1.6;float a=exp(-dot(d,d)*2.2)*uHz[i].w;p+=(texture(uNs,vec2(q.x*uR.x*.55,q.y*.42-uMt.w*.11)/max(.25,uHz[i].z*4.)).rg-.5)*a;}
 float ai=0.;if(uR.z>.01){vec3 a=tetes(q*A,uR.z,9.),b=tetes(q*A+.37,uR.z*.8,21.);p+=(a.xy+b.xy)*min(1.,uR.z*3.);ai=max(a.z,b.z)*min(1.,uR.z*3.);}
 vec2 e=q-.5,k=e*dot(e,e)*uR.y;vec3 c=vec3(texture(uX,p-k).r,texture(uX,p).g,texture(uX,p+k).b);c+=texture(uY,p).rgb*uK.x*(1.+ai);
 if(uR.w>.01&&uMt.z>.01){vec2 s=uMt.xy,d=(s-q)/22.;float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),f=1.;vec2 u=q+d*j;vec3 g=vec3(0.);for(int i=0;i<22;i++){vec3 x=texture(uY,u).rgb;g+=min(x,vec3(5.))*f;f*=.94;u+=d;}c+=g*vec3(1.,.82,.58)*uR.w*uMt.z*.012;}
 c*=1.-dot(e,e)*(.55+.35*uK.y);c*=uK.w*texelFetch(uEx,ivec2(0),0).r;
c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);c=pow(c,vec3(1./2.2));c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.06);c+=(fract(sin(dot(gl_FragCoord.xy+uK.z,vec2(12.9898,78.233)))*43758.5)-.5)*.014;o=vec4(c,1.);}`;

/* ---------- Perender ---------- */
LM.Perender = function (kanvas, ponsel) {
  const gl = kanvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const hdr = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float"), aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  gl.getExtension("KHR_parallel_shader_compile");
  const prog = (v, f, d = "") => { // status baru dibaca saat dipakai, supaya peramban bisa menyusun semua shader bersamaan
    const p = gl.createProgram(), s = [[gl.VERTEX_SHADER, v.replace("300 es", "300 es\n" + d)], [gl.FRAGMENT_SHADER, f]].map(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; });
    gl.linkProgram(p); let u = null;
    return { p, get u() { if (u) return u; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("Shader: " + s.map(x => gl.getShaderInfoLog(x) || "").join("") + gl.getProgramInfoLog(p)); u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const a = gl.getActiveUniform(p, i); u[a.name.replace("[0]", "")] = gl.getUniformLocation(p, a.name); } return u; } };
  };
  const P = { utama: prog(VS, FS), daun: prog(VS, FD, "#define DAUN"), planet: prog(VS, FP), bening: prog(VS, FB), langit: prog(VS, FL), bayang: prog(VS, UMUM + "void main(){}", "#define BAYANG"), pra: prog(VS, UMUM + "void main(){float d=1./gl_FragCoord.w;if(d<.62&&(d-.32)/.3<fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))))discard;}", "#define BAYANG"), bdaun: prog(VS, FBD, "#define BAYANG"), efek: prog(VX, FX), turun: prog(VP, FTurun), naik: prog(VP, FNaik), akhir: prog(VP, FAkhir), ao: prog(VP, FAo), aoh: prog(VP, FAoH), aop: prog(VP, FAoP), mata: prog(VP, FMata) };
  const kosong = gl.createVertexArray();
  const tex = (w, h, o = {}) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, o.i || gl.RGBA8, w, h, 0, o.f || gl.RGBA, o.t || gl.UNSIGNED_BYTE, o.d || null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.min || gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.w || gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, o.w || gl.CLAMP_TO_EDGE); return t; };
  // noise dapat diulang, 3 kanal, dengan mipmap
  const N = 256, r = LM.acak(7), d = new Uint8Array(N * N * 4), kisi = {};
  const nilai = (x, y, f, k) => { const g = kisi[f + "_" + k] || (kisi[f + "_" + k] = Float32Array.from({ length: f * f }, r)); const i = x * f / N, j = y * f / N, a = i | 0, b = j | 0, S = t => t * t * (3 - 2 * t), u = S(i - a), v = S(j - b), G = (m, n) => g[(n % f) * f + m % f]; return (G(a, b) * (1 - u) + G(a + 1, b) * u) * (1 - v) + (G(a, b + 1) * (1 - u) + G(a + 1, b + 1) * u) * v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < 4; k++) { let s = 0, a = .5; for (let f = k == 1 ? 32 : 8, o = 0; o < 4 && f <= 128; o++, f *= 2, a *= .55) s += (nilai(x, y, f, k) - .5) * a; d[(y * N + x) * 4 + k] = LM.jepit(.5 + s * 1.25, 0, 1) * 255; }
  const tN = tex(N, N, { d, w: gl.REPEAT, min: gl.LINEAR_MIPMAP_LINEAR }); gl.generateMipmap(gl.TEXTURE_2D);
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  // bayangan matahari: peta dekat mengikuti pemain (bagian diam disimpan, bagian bergerak digambar tiap bingkai), peta jauh sekali jadi untuk seluruh sekolah
  const NS = ponsel ? 1024 : 1536, petaBayang = n => { const t = tex(n, n, { i: gl.DEPTH_COMPONENT24, f: gl.DEPTH_COMPONENT, t: gl.UNSIGNED_INT }), f = gl.createFramebuffer(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return { t, f, n }; };
  const bD = petaBayang(NS), bC = petaBayang(NS), bJ = petaBayang(NS);
  const sun = V.norm([-.86, -.27, .46]), LS = M.lihat(V.mul(sun, 10), [0, 0, 0]), orto = (x, y, r, z) => M.kali(F(1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -1 / z, 0, -x / r, -y / r, 0, 1), LS);
  let SM = M.I(), SF = M.I(), RS = 13, sx = 1e9, sy = 1e9, jauhSiap = false;
  // tekstur kanvas: layar dan label
  const tk = {}, unggah = (n, c, pre) => { if (!tk[n]) tk[n] = tex(1, 1, { min: gl.LINEAR_MIPMAP_LINEAR }); gl.bindTexture(gl.TEXTURE_2D, tk[n]); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!pre); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); };
  // efek
  const EM = 5200, ed = new Float32Array(EM * 16), eb = gl.createBuffer(), ev = gl.createVertexArray(); let en = 0, eb0 = 0;
  gl.bindVertexArray(ev); gl.bindBuffer(gl.ARRAY_BUFFER, eb); gl.bufferData(gl.ARRAY_BUFFER, ed.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
  const sasaran = {}; let W = 0, H = 0, sampel = 0;
  let ms = 0, mataBaru = true; const ukur = (w, h, mm = 4) => {
    if (w === W && h === H && ms === mm) return; ms = mm; W = w; H = h; kanvas.width = w; kanvas.height = h;
    const fi = hdr ? gl.RGBA16F : gl.RGBA8, ty = hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, S = sasaran;
    for (const k of ["fm", "fr"]) if (S[k]) gl.deleteFramebuffer(S[k]); for (const k of ["rc", "rd"]) if (S[k]) gl.deleteRenderbuffer(S[k]); if (S.t) { gl.deleteTexture(S.t); gl.deleteTexture(S.td); gl.deleteFramebuffer(S.fd); [...S.a, ...S.b].forEach(x => { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); }); }
    const ns = gl.getInternalformatParameter(gl.RENDERBUFFER, fi, gl.SAMPLES); sampel = ns && ns.length ? min(mm, ns[0]) : 0;
    S.fm = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, S.fm); S.rc = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, S.rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, sampel, fi, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, S.rc);
    S.rd = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, S.rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, sampel, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, S.rd);
    const fb = (w, h) => { const t = tex(w, h, { i: fi, t: ty }), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
    const a = fb(w, h); S.t = a.t; S.fr = a.f; S.b = []; S.a = [0, 1].map(() => fb(max(2, w + 1 >> 1), max(2, h + 1 >> 1)));
    S.td = tex(w, h, { i: gl.DEPTH_COMPONENT24, f: gl.DEPTH_COMPONENT, t: gl.UNSIGNED_INT, min: gl.NEAREST }); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); S.fd = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, S.fd); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, S.td, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    if (!S.m) { S.m = fb(1, 1); mataBaru = true; } for (let i = 1; i <= 5; i++) S.b.push(fb(max(2, w >> i), max(2, h >> i)));
  };
  const mesh = (b, inst) => {
    const n = b.v.length, buf = new ArrayBuffer(n * 32), f = new Float32Array(buf), i8 = new Int8Array(buf), u8 = new Uint8Array(buf), u16 = new Uint16Array(buf);
    b.v.forEach((q, i) => { const o = i * 32; f.set(q.slice(0, 3), i * 8); for (let k = 0; k < 3; k++) { i8[o + 12 + k] = q[3 + k] * 127; u8[o + 16 + k] = sqrt(LM.jepit(q[6 + k], 0, 1)) * 255; } u8[o + 19] = q[9] * 255; u8[o + 20] = q[10]; u8[o + 21] = q[11]; u8[o + 22] = q[12]; u8[o + 23] = q[13] * 255; u16[i * 16 + 12] = LM.jepit(q[14], 0, 1) * 65535; u16[i * 16 + 13] = LM.jepit(q[15], 0, 1) * 65535; u8[o + 28] = q[16] / 16 * 255; });
    const vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(b.i.concat(b.j)), gl.STATIC_DRAW);
    const susun = ibuf => { const va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 32, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 32, 16); gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 32, 20); gl.vertexAttribPointer(4, 2, gl.UNSIGNED_SHORT, true, 32, 24); gl.vertexAttribPointer(5, 4, gl.UNSIGNED_BYTE, true, 32, 28);
    for (let i = 0; i < 6; i++) gl.enableVertexAttribArray(i);
    if (ibuf) { gl.bindBuffer(gl.ARRAY_BUFFER, ibuf); for (const a of [6, 7]) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 32, (a - 6) * 16); gl.vertexAttribDivisor(a, 1); } }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bindVertexArray(null); return va; };
    const kt = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const q of b.v) for (let i = 0; i < 3; i++) { if (q[i] < kt[i]) kt[i] = q[i]; if (q[i] > kt[i + 3]) kt[i + 3] = q[i]; }
    const x = { va: null, n: b.i.length, nt: b.j.length, k: 1, b: null, inst: null, kt, zona: 0, lubang: b.v.some(q => q[10] == 9) };
    if (inst) { x.inst = new Float32Array(inst * 8); for (const q of ["ibuf", "ibuf2"]) { x[q] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, x[q]); gl.bufferData(gl.ARRAY_BUFFER, x.inst.byteLength, gl.DYNAMIC_DRAW); } x.va2 = susun(x.ibuf2); }
    x.va = susun(x.ibuf); x.jari = Math.hypot(...[0, 1, 2].map(i => max(-kt[i], kt[i + 3]))); return x;
  };
  const I = M.I(), tulang0 = new Float32Array(256); for (let i = 0; i < 16; i++) tulang0.set(I, i * 16);
  let segitiga = 0, panggilan = 0, bingkai = 0;
  /* kotak pembatas dunia untuk penyaringan; instance diam dihitung sekali */
  const batas = m => {
    if (m.bola) { const [x, y, z, r] = m.bola; return [x - r, y - r, z - r, x + r, y + r, z + r]; }
    if (m.bebas) return null; if (m.b) return m.kd || null; if (!m.inst) return m.kt; if (!m.statis) return m.kd || null; if (m.kd) return m.kd;
    const k = m.kt, r = hypot(max(-k[0], k[3]), max(-k[1], k[4])), o = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = 0; i < m.k; i++) { const a = m.inst.subarray(i * 8), s = abs(a[4]), q = [a[0] - r * s, a[1] - r * s, a[2] + k[2] * s, a[0] + r * s, a[1] + r * s, a[2] + k[5] * s]; for (let j = 0; j < 3; j++) { o[j] = min(o[j], q[j]); o[j + 3] = max(o[j + 3], q[j + 3]); } } return m.kd = o;
  };
  const bidang = m => [0, 1, 2].flatMap(i => [1, -1].map(s => [m[3] + s * m[i], m[7] + s * m[4 + i], m[11] + s * m[8 + i], m[15] + s * m[12 + i]]));
  const tampak = (Q, k) => { if (!k) return true; for (const q of Q) if (q[0] * (q[0] > 0 ? k[3] : k[0]) + q[1] * (q[1] > 0 ? k[4] : k[1]) + q[2] * (q[2] > 0 ? k[5] : k[2]) + q[3] < 0) return false; return true; };
  const ikat = (u, i, t, k = gl.TEXTURE_2D) => { if (u === undefined) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(k, t); gl.uniform1i(u, i); };
  let pakai = null, zPakai = null, SK = null, tulangAda = false;
  const lukis = (p, m, trans) => {
    const c = trans ? m.nt : m.n, k = saringan && m.kt2 !== undefined ? m.kt2 : m.k; if (!c || k < 1) return; gl.bindVertexArray(saringan && m.kt2 !== undefined ? m.va2 : m.va); if (!m.inst) { gl.vertexAttrib4f(6, 0, 0, 0, 0); gl.vertexAttrib4f(7, 1, 0, m.pudar ?? 1, 0); }
    if (m.b || p.t0 !== bingkai) { gl.uniformMatrix4fv(p.u.uB, false, m.b || tulang0); p.t0 = m.b ? -1 : bingkai; }
    segitiga += c / 3 * k; panggilan++; gl.drawElementsInstanced(gl.TRIANGLES, c, gl.UNSIGNED_INT, trans ? m.n * 4 : 0, k);
  };
  /* benda diam ber-instance (pohon, rumput, kursi): hanya yang di dalam pandangan yang digambar, dari yang terdekat */
  let saringan = false; const isi2 = new Float32Array(4096 * 8), saring = (m, Q, e) => {
    const a = [], I = m.inst; for (let i = 0; i < m.k; i++) { const o = i * 8, x = I[o], y = I[o + 1], z = I[o + 2], r = m.jari * abs(I[o + 4]); let ok = r > 0; for (const p of Q) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r * Math.hypot(p[0], p[1], p[2])) { ok = false; break; } const d = (x - e[0]) ** 2 + (y - e[1]) ** 2 + (z - e[2]) ** 2; if (ok && (!m.jauh || d < m.jauh * m.jauh)) a.push([d, o]); }
    a.sort((p, q) => p[0] - q[0]); a.forEach((q, i) => { for (let k = 0; k < 8; k++) isi2[i * 8 + k] = I[q[1] + k]; }); m.kt2 = a.length; if (a.length) { gl.bindBuffer(gl.ARRAY_BUFFER, m.ibuf2); gl.bufferSubData(gl.ARRAY_BUFFER, 0, isi2, 0, a.length * 8); } };
  const siapkan = (p, z) => { // pasang program dan seragam zona hanya bila berubah
    const s = SK, u = p.u; if (pakai !== p) { gl.useProgram(p.p); pakai = p; }
    if (p.bk !== bingkai) { p.bk = bingkai; p.z = null; gl.uniformMatrix4fv(u.uVP, false, s.VP); gl.uniformMatrix4fv(u.uSM, false, SM); gl.uniformMatrix4fv(u.uSF, false, SF); gl.uniform3fv(u.uEye, s.eye); gl.uniform3fv(u.uSun, sun); gl.uniform4fv(u.uGl, s.G); gl.uniform4f(u.uS, s.layar[0], s.layar[1], s.layar[2], .020 / (2 * RS)); gl.uniform3fv(u.uLp, s.Lp); gl.uniform3fv(u.uLc, s.Lc); ikat(u.uSh, 0, bD.t); ikat(u.uNs, 2, tN); ikat(u.uLy, 3, tk.layar); ikat(u.uLz, 5, tk.papan); ikat(u.uSg, 6, bJ.t); }
    if (p.z !== z) { p.z = z; gl.uniform3fv(u.uLo, z.lo); gl.uniform3fv(u.uHi, z.hi); gl.uniform3fv(u.uVo, z.vo); gl.uniform3fv(u.uVs, z.vs); gl.uniform3fv(u.uDim, z.redup); gl.uniform4fv(u.uJ, z.J); gl.uniform2fv(u.uJr, z.Jr); gl.uniform4f(u.uA, z.siang ?? 1, z.lampu ?? 1, s.A[2], s.A[3]); gl.uniform4f(u.uZ, z.luar, s.malam, z.kabut, z.papan ? 1 : 0); ikat(u.uVx, 1, z.tV, gl.TEXTURE_3D); }
    return p;
  };
  const bayangkan = (T, mat, L, bersih) => { gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.viewport(0, 0, T.n, T.n); if (bersih) gl.clear(gl.DEPTH_BUFFER_BIT); const Q = bidang(mat); for (const d of [0, 1]) { const p = d ? P.bdaun : P.bayang; let ada = 0; for (const m of L) if (!m.sembunyi && !m.tanpaBayang && (m.prog === "daun") == d && tampak(Q, batas(m))) { if (!ada) { ada = 1; gl.useProgram(p.p); pakai = p; p.t0 = -1; gl.uniformMatrix4fv(p.u.uVP, false, mat); } lukis(p, m); } } };
  const q0 = gl.getExtension("EXT_disjoint_timer_query_webgl2"), qs = []; let gpu = 0;
  const kubus = (() => { const b = new Bentuk(); b.kotak(0, 0, 0, 2, 2, 2, { c: [1, 1, 1] }); return mesh(b); })(); kubus.b = new Float32Array(tulang0);
  return {
    gl, mesh, unggah, ukur, sun, batas, msaa: ponsel ? 2 : 4, ukurGPU: false, get info() { return { segitiga: segitiga | 0, panggilan, gpu: +gpu.toFixed(2), efek: en, W, H, sampel, hdr }; },
    voxel(w, h, z, d) { const tV = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, tV); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, w, h, z, 0, gl.RG, gl.UNSIGNED_BYTE, d); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return tV; },
    kosongkan() { en = 0; }, batas0() { eb0 = en; }, // sebelum batas0: bayangan kontak
    fx(A, w, B, k, C, al, T) { if (en >= EM) return; const o = en++ * 16; ed[o] = A[0]; ed[o + 1] = A[1]; ed[o + 2] = A[2]; ed[o + 3] = w; ed[o + 4] = B[0]; ed[o + 5] = B[1]; ed[o + 6] = B[2]; ed[o + 7] = k; ed[o + 8] = C[0]; ed[o + 9] = C[1]; ed[o + 10] = C[2]; ed[o + 11] = al; ed[o + 12] = T ? T[0] : 0; ed[o + 13] = T ? T[1] || 0 : 0; ed[o + 14] = T ? T[2] || 0 : 0; ed[o + 15] = T ? T[3] || 0 : 0; },
    segarkanBayangan() { sx = 1e9; }, tampak: (VP, k) => tampak(bidang(VP), k),
    /* s.zona: urutan zona yang tampak (terdekat dulu), s.mesh: semua mesh dengan m.zona, s.pusat: titik tengah peta bayangan dekat */
    render(s) {
      segitiga = panggilan = 0; bingkai++; SK = s; const L = s.mesh, Q = bidang(s.VP); let qr = null;
      if (q0 && this.ukurGPU) { if (qs.length && gl.getQueryParameter(qs[0], gl.QUERY_RESULT_AVAILABLE)) { const q = qs.shift(); if (!gl.getParameter(q0.GPU_DISJOINT_EXT)) gpu += (gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6 - gpu) * .1; gl.deleteQuery(q); } if (qs.length < 4) { qr = gl.createQuery(); gl.beginQuery(q0.TIME_ELAPSED_EXT, qr); qs.push(qr); } }
      for (const m of L) if (m.inst && m.kotor !== false) { gl.bindBuffer(gl.ARRAY_BUFFER, m.ibuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.inst, 0, m.k * 8); if (m.statis) m.kotor = false; }
      gl.bindBuffer(gl.ARRAY_BUFFER, eb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ed, 0, en * 16);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
      if (!jauhSiap) { jauhSiap = true; const c = M.titik(LS, [13, 20, 0]); SF = orto(c[0], c[1], 40, 60); bayangkan(bJ, SF, L.filter(m => m.diam), true); }
      { const c = M.titik(LS, s.pusat), g = 1.5, x = Math.round(c[0] / g) * g, y = Math.round(c[1] / g) * g; if (x !== sx || y !== sy) { sx = x; sy = y; SM = orto(x, y, RS, 60); bayangkan(bC, SM, L.filter(m => m.diam), true); } }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, bC.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, bD.f); gl.blitFramebuffer(0, 0, NS, NS, 0, 0, NS, NS, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      bayangkan(bD, SM, L.filter(m => !m.diam && (m.tampakZ !== false)), false); gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sasaran.fm); gl.viewport(0, 0, W, H); gl.clearColor(.02, .03, .04, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); pakai = null;
      const per = new Map(s.zona.map(z => [z.i, []])); for (const m of L) { if (m.sembunyi || m.tampakZ === false || !per.has(m.zona) || m.k < 1 || !tampak(Q, batas(m))) continue; if (m.statis) { saring(m, Q, s.eye); if (!m.kt2) continue; } per.get(m.zona).push(m); } saringan = true;
      /* Kedalaman lebih dulu dengan program sangat ringan, supaya bahan yang mahal hanya dihitung untuk piksel yang benar-benar terlihat. */
      gl.colorMask(false, false, false, false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(.5, 2); gl.useProgram(P.pra.p); P.pra.t0 = -1; gl.uniformMatrix4fv(P.pra.u.uVP, false, s.VP);
      for (const z of s.zona) for (const m of per.get(z.i)) if (!m.prog && m.n && !m.lubang) lukis(P.pra, m);
      gl.colorMask(true, true, true, true); gl.disable(gl.POLYGON_OFFSET_FILL); pakai = null; gl.depthFunc(gl.LEQUAL);
      for (const pn of ["utama", "lubang", "daun", "planet"]) { gl.depthMask(pn != "utama"); for (const z of s.zona) for (const m of per.get(z.i)) if ((m.prog || (m.lubang ? "lubang" : "utama")) === pn && m.n) lukis(siapkan(P[pn] || P.utama, z), m); }
      if (s.langit) { const z = s.zona.find(z => z.luar == 1); if (z) { gl.depthFunc(gl.LEQUAL); const k = 110; kubus.b[0] = kubus.b[5] = kubus.b[10] = k; kubus.b[12] = s.eye[0]; kubus.b[13] = s.eye[1]; kubus.b[14] = s.eye[2]; lukis(siapkan(P.langit, z), kubus); } }
      const lulus = (p, dari, ke, k) => { gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, ke ? ke.f : null); gl.viewport(0, 0, ke ? ke.w : W, ke ? ke.h : H); if (dari) ikat(p.u.uX, 0, dari); gl.uniform4fv(p.u.uK, k); gl.drawArrays(gl.TRIANGLES, 0, 3); }, zz = [s.PR[10], s.PR[14]];
      if (s.ao) { // kedalaman disalin sekali: dipakai oklusi layar dan partikel yang melebur halus dengan benda
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sasaran.fm); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sasaran.fd); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.bindVertexArray(kosong); pakai = null;
        for (const p of [P.ao, P.aop]) { gl.useProgram(p.p); ikat(p.u.uDp, 1, sasaran.td); gl.uniform4f(p.u.uPr, s.PR[0], s.PR[5], s.PR[8], 0); gl.uniform2fv(p.u.uZz, zz); }
        lulus(P.ao, null, sasaran.a[0], [1 / W, 1 / H, 0, 0]); lulus(P.aoh, sasaran.a[0].t, sasaran.a[1], [0, 0, 0, 0]); gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); lulus(P.aop, sasaran.a[1].t, { f: sasaran.fm, w: W, h: H }, [1 / W, 1 / H, s.ao, 0]); gl.enable(gl.DEPTH_TEST);
      }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      const e = P.efek, efek = (a, n) => { if (!n) return; gl.useProgram(e.p); pakai = null; gl.uniformMatrix4fv(e.u.uVP, false, s.VP); gl.uniform3fv(e.u.uEye, s.eye); gl.uniform3fv(e.u.uSun, sun); gl.uniform3f(e.u.uKa, s.V[0], s.V[4], s.V[8]); gl.uniform3f(e.u.uAt, s.V[1], s.V[5], s.V[9]); gl.uniform1f(e.u.uT, s.A[3]); ikat(e.u.uLb, 4, tk.label); ikat(e.u.uNs, 2, tN); ikat(e.u.uDp, 1, sasaran.td); gl.uniform4f(e.u.uDk, zz[0], zz[1], s.ao ? 1 : 0, 0); gl.uniform3fv(e.u.uAs, s.asap); gl.bindVertexArray(ev); gl.bindBuffer(gl.ARRAY_BUFFER, eb); for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16 + a * 64); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };
      efek(0, eb0); for (const z of [...s.zona].reverse()) for (const m of per.get(z.i)) if (m.nt) lukis(siapkan(P.bening, z), m, true); efek(eb0, en - eb0);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sasaran.fm); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sasaran.fr); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindVertexArray(kosong); const b = sasaran.b;
      for (let i = 0; i < 5; i++) { const a = i ? b[i - 1] : { t: sasaran.t, w: W, h: H }; lulus(P.turun, a.t, b[i], [.5 / a.w, .5 / a.h, i ? 0 : s.ambang || 1.15, 0]); }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = 4; i > 0; i--) lulus(P.naik, b[i].t, b[i - 1], [1 / b[i].w, 1 / b[i].h, .85, 0]); gl.disable(gl.BLEND);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); lulus(P.mata, sasaran.t, sasaran.m, [s.target, mataBaru ? 1 : s.adaptasi, 0, 0]); mataBaru = false; gl.disable(gl.BLEND);
      const pa = P.akhir.u, c = s.pasca; gl.useProgram(P.akhir.p); ikat(pa.uY, 1, b[0].t); ikat(pa.uEx, 3, sasaran.m.t); ikat(pa.uNs, 2, tN); gl.uniform4fv(pa.uR, c.R); gl.uniform4fv(pa.uMt, c.Mt); gl.uniform4fv(pa.uC, c.C); gl.uniform4fv(pa.uHz, c.Hz); lulus(P.akhir, sasaran.t, null, [.17, s.A[2], s.diam ? 0 : (s.A[3] * 60 | 0) % 97, s.eks || 1.12]); saringan = false; if (qr) gl.endQuery(q0.TIME_ELAPSED_EXT);
    }
  };
};
})();
