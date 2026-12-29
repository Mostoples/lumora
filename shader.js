// Seluruh scene digambar di satu fragment shader: langit, air, mercusuar, perahu, sinar.
// Mercusuar ada di titik (0,0,0); kamera di +z menghadap -z; permukaan air di y = 0.
window.LUMORA_FRAG = `#version 300 es
precision highp float;

uniform vec2  uRes;
uniform vec2  uShift;   // geser lensa, supaya menara tidak di tengah
uniform float uFocal;
uniform float uTime;
uniform vec3  uCam;
uniform vec3  uBeam;    // arah sinar
uniform float uFog;
out vec4 outColor;

const float PI = 3.14159265;
const vec3 LAMP = vec3(0., 13.1, 0.);
const vec3 WARM = vec3(1., .66, .34);

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0., a = .5;
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; }
  return s;
}

/* ---------- langit & kabut ---------- */
vec3 haze(vec3 rd, float y) {
  vec3 c = mix(vec3(.105, .150, .172), vec3(.012, .026, .043), 1. - exp(-y * 3.6));
  float az = max(dot(normalize(rd.xz), normalize(vec2(-.62, -.78))), 0.);
  return c + vec3(.27, .115, .052) * pow(az, 9.) * exp(-y * 9.);
}
vec3 sky(vec3 rd) {
  float y = max(rd.y, 0.);
  vec3 c = haze(rd, y);
  vec2 p = rd.xz / (y + .16);
  float n = fbm(p * vec2(.55, 1.1) + vec2(uTime * .008, 0.));
  return c * mix(1., .55 + .95 * n, smoothstep(.02, .3, y));
}
vec3 fogged(vec3 c, vec3 rd, float t, float y) {
  float mist = exp(-max(y, 0.) * .42) * noise(vec2(rd.x * 9. + uTime * .05, y * .5)) * .5;
  float f = 1. - exp(-pow(t * .0165 * uFog, 1.35) - mist * uFog * min(t * .03, 1.));
  return mix(c, haze(rd, .015), f);
}

/* ---------- sinar & pijar lampu (dihitung analitis, tanpa raymarch) ---------- */
float beamLit(vec3 p) {
  vec3 v = p - LAMP;
  float s = dot(v, uBeam);
  float r = .4 + max(s, 0.) * .055;
  return step(0., s) * exp(-(dot(v, v) - s * s) / (r * r)) * exp(-s * .018);
}
vec3 beam(vec3 ro, vec3 rd, float tmax) {
  vec3 w = ro - LAMP;
  float b = dot(rd, uBeam), d = dot(rd, w), e = dot(uBeam, w);
  float den = max(1. - b * b, 1e-3);
  float s = max((e - b * d) / den, 0.);
  float t = clamp(dot(LAMP + uBeam * s - ro, rd), 0., tmax);
  vec3 p = ro + rd * t;
  s = max(dot(p - LAMP, uBeam), 0.);
  vec3 off = p - LAMP - uBeam * s;
  float r = .32 + s * .055;
  float i = exp(-dot(off, off) / (r * r)) / (r * max(sqrt(den), .16)) * exp(-s * .02);
  i *= .65 + .7 * noise(p.xy * .35 + vec2(uTime * .12, p.z * .3));
  vec3 c = WARM * i * .3;
  // pijar di kabut sekitar lampu, makin terang saat sinar mengarah ke kamera
  float m = -d, h = sqrt(max(dot(w, w) - d * d, 0.) + .03);
  float g = (atan((tmax - m) / h) + atan(m / h)) / h;
  float face = pow(max(dot(uBeam, normalize(w)), 0.), 40.);
  return c + WARM * g * (.026 + .16 * face);
}

/* ---------- mercusuar & karang ---------- */
float rockH(vec2 q) {
  float h = 2.5 * exp(-dot(q * vec2(.15, .21), q * vec2(.15, .21)));
  vec2 a = q - vec2(-7.4, 2.4), b = q - vec2(6.6, -1.);
  h += 1.5 * exp(-dot(a, a) * .35) + 1.2 * exp(-dot(b, b) * .5);
  float n = abs(noise(q * .55 + 4.) - .5) * 1.7 + abs(noise(q * 1.5) - .5) * .7 + noise(q * 5.) * .16;
  return h - .75 + (n - .5) * min(h, 1.3);
}
float map(vec3 p) {
  float r = length(p.xz), y = p.y, a = atan(p.z, p.x);
  float seg = PI / 4., oct = r * cos(mod(a + seg * .5, seg) - seg * .5);
  float k = clamp((y - 1.) / 11., 0., 1.);
  float d = max(oct - mix(2.05, 1.12, sqrt(k)), y - 12.);
  d = min(d, max(oct - 1.12 - max(y - 11.2, 0.) * .6, abs(y - 11.6) - .42));   // konsol galeri
  d = min(d, max(r - 1.85, abs(y - 12.1) - .1));
  d = min(d, max(r - .8, abs(y - 13.1) - .98));
  d = min(d, max(r - mix(1.08, .1, clamp((y - 14.05) / .95, 0., 1.)), abs(y - 14.5) - .46) * .7);
  d = min(d, min(length(p - vec3(0, 15.1, 0)) - .17, max(r - .035, abs(y - 15.6) - .55)));
  float sg = PI / 9., pa = mod(a + sg * .5, sg) - sg * .5;
  float rail = min(length(vec2(r - 1.74, y - 12.95)), length(vec2(r - 1.74, y - 12.6))) - .028;
  rail = min(rail, max(length(vec2(r * cos(pa) - 1.74, r * sin(pa))) - .026, abs(y - 12.56) - .4));
  d = min(d, rail);
  if (y < 5.) d = min(d, (y - rockH(p.xz)) * .55);
  return d;
}
float march(vec3 ro, vec3 rd, int steps) {
  // hanya sinar pandang yang lewat dekat menara yang dihitung
  float a = dot(rd.xz, rd.xz), b = dot(ro.xz, rd.xz), c = dot(ro.xz, ro.xz) - 110.;
  float h = b * b - a * c;
  if (h < 0.) return -1.;
  h = sqrt(h);
  float t = max((-b - h) / a, 0.), far = (-b + h) / a;
  for (int i = 0; i < steps; i++) {
    vec3 p = ro + rd * t;
    float d = map(p);
    if (d < .0012 * t) return t;
    t += d * .92;
    if (t > far || (p.y > 16.5 && rd.y > 0.) || (p.y < -.3)) return -1.;
  }
  return -1.;
}
vec3 shadeTower(vec3 p, vec3 rd) {
  vec2 e = vec2(1, -1) * .012;
  vec3 n = normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
  float r = length(p.xz), a = atan(p.z, p.x);
  vec3 alb = vec3(.055, .06, .062);
  vec3 emit = vec3(0);
  if (p.y > 12.2 && p.y < 14.04 && r < .84) {
    float bar = smoothstep(.05, .09, abs(mod(a, PI / 4.) - PI / 8.)) * smoothstep(.03, .07, abs(p.y - 13.1));
    emit = mix(vec3(1., .7, .4), vec3(1., .86, .66), smoothstep(.75, 0., abs(p.y - 13.1))) * bar * 2.2;
  } else if (p.y < 12.01 && r < 2.3 && abs(n.y) < .5 && p.y > rockH(p.xz) + .04) {
    float stain = fbm(vec2(a * 5., p.y * .28)) * .7 + noise(vec2(a * 22., p.y * 1.3)) * .3;
    alb = vec3(.60, .59, .55) * mix(.55, 1.1, stain);
    alb = mix(alb, vec3(.27, .062, .04) * mix(.7, 1.2, stain), smoothstep(.03, 0., abs(p.y - 7.) - 1.35));
    alb *= mix(.45, 1., smoothstep(1.4, 4.5, p.y + stain));
    if (p.z > 0.) {
      vec2 w = vec2(abs(p.x), abs(p.y - 4.6)), w2 = vec2(abs(p.x), abs(p.y - 10.1));
      if (w.x < .2 && w.y < .36) { alb = vec3(.02); emit = vec3(1., .6, .28) * .55 * step(.025, w.x) * step(.03, abs(w.y - .1)); }
      if (w2.x < .15 && w2.y < .28) alb = vec3(.02);
    }
  } else if (p.y < 5.) {
    alb = mix(vec3(.022, .028, .03), vec3(.085, .088, .082), smoothstep(.2, 1.3, p.y)) * (.6 + .8 * noise(p.xz * 4.));
  }
  vec3 L = LAMP - p;
  float ll = dot(L, L);
  vec3 lit = mix(vec3(.045, .072, .088), vec3(.16, .215, .25), n.y * .5 + .5);
  lit += vec3(.62, .36, .23) * max(dot(n, normalize(vec3(-.9, .25, .12))), 0.);
  lit += WARM * max(dot(n, L) / sqrt(ll), 0.) * 9. / (4. + ll);
  return alb * lit + emit;
}

/* ---------- perahu nelayan: siluet datar, terlihat jelas saat tersorot ---------- */
void boat(vec3 ro, vec3 rd, vec3 at, float size, inout vec3 col, float tmax) {
  float t = (at.z - ro.z) / rd.z;
  if (t < 0. || t > tmax) return;
  vec3 p = ro + rd * t;
  float bob = sin(uTime * .8 + at.x) * .05;
  vec2 q = (p.xy - at.xy) / size;
  if (abs(q.x) > 4. || q.y > 5. || q.y < -.3) return;
  q = mat2(1., bob * .5, -bob * .5, 1.) * q - vec2(0., bob);
  float px = 2.2 * t / (uFocal * uRes.y * size);
  float hull = max(max(q.y - .62 - .075 * q.x * q.x, -q.y - .2), abs(q.x) - 2. - q.y * .55);
  float cabin = max(abs(q.x + .75) - .55, abs(q.y - 1.05) - .55);
  cabin = max(cabin, -max(abs(q.x + .6) - .22, abs(q.y - 1.2) - .16));
  float mast = max(abs(q.x - .35) - .035, abs(q.y - 1.9) - 1.5);
  float stay = max(abs(q.y - 3.3 + abs(q.x - .35) * 1.35) - .014, 1. - q.y);
  float k = smoothstep(px, -px, min(min(hull, cabin), min(mast, stay)));
  vec3 alb = mix(vec3(.035, .045, .05), vec3(.42, .40, .35), step(.62 + .075 * q.x * q.x, q.y) * step(q.y, 1.7));
  alb = mix(alb, vec3(.05, .20, .24), step(abs(q.y - .38 - .075 * q.x * q.x), .1));
  vec3 c = alb * (vec3(.10, .135, .155) + WARM * beamLit(p) * 5.);
  c = fogged(c, rd, t * .55, p.y + 3.);
  col = mix(col, c, k);
  vec2 g = q - vec2(.35, 3.45);
  col += WARM * (.012 / (dot(g, g) + .02)) * exp(-dot(g, g) * 1.4);
}

void boats(vec3 ro, vec3 rd, inout vec3 col, float tmax) {
  boat(ro, rd, vec3(-62., 0., -46.), 1.5, col, tmax);
  boat(ro, rd, vec3(-23., 0., -9.), .85, col, tmax);
}

/* ---------- langit, menara, karang ---------- */
vec3 above(vec3 ro, vec3 rd, int steps, out float t) {
  vec3 col = sky(rd);
  t = 400.;
  float h = march(ro, rd, steps);
  if (h > 0.) {
    vec3 p = ro + rd * h;
    if (p.y > -.05) { t = h; col = fogged(shadeTower(p, rd), rd, t, p.y); }
  }
  return col;
}

/* ---------- air: 15 gelombang, yang lebih kecil dari satu piksel diredam ---------- */
vec2 waves(vec2 p, float foot, out float lost) {
  vec2 s = vec2(0);
  float f = .32, ang = 0., gust = smoothstep(.25, .75, noise(p * .06 + uTime * .02) * .6 + noise(p * .17) * .4);
  lost = 0.;
  for (int i = 0; i < 15; i++) {
    vec2 d = vec2(sin(ang), cos(ang));
    float x = dot(d, p) * f + uTime * 1.15 * sqrt(f * 2.);
    float w = exp(sin(x) - 1.), g = w * cos(x);
    float steep = .052 * mix(1., .35 + .9 * gust, smoothstep(1., 4., f));
    float keep = exp(-pow(f * foot * .55, 2.));
    s += d * g * steep * keep;
    lost += steep * steep * .16 * (1. - keep * keep);
    p -= d * g * .22 / f;
    f *= 1.33;
    ang += 2.4;
  }
  return s;
}

void main() {
  vec2 uv = (2. * gl_FragCoord.xy - uRes) / uRes.y - uShift;
  vec3 ro = uCam, rd = normalize(vec3(uv, -uFocal));
  float t;
  vec3 col = above(ro, rd, 72, t);

  float tw = rd.y < -1e-4 ? -ro.y / rd.y : 1e5;
  if (tw < t || rd.y < -1e-4 && t > 399.) {
    vec3 p = ro + rd * tw;
    float foot = tw * tw / (ro.y * uFocal * uRes.y * .5), lost;
    vec2 s = waves(p.xz, foot, lost);
    vec3 n = normalize(vec3(-s.x, 1., -s.y));
    vec3 r = reflect(rd, n);
    r.y = sqrt(r.y * r.y + .0016) + sqrt(lost) * .55;
    r = normalize(r);
    float fr = .02 + .98 * pow(1. - max(dot(n, -rd), 0.), 5.) / (1. + 9. * sqrt(lost));
    float tr;
    vec3 refl = above(p, r, 34, tr);
    boats(p, r, refl, tr);
    refl += beam(p, r, tr);
    vec3 body = vec3(.008, .026, .032);
    // sorot jatuh di air
    float lit = beamLit(p) * exp(-tw * .006);
    body += WARM * lit * (.22 + 1.6 * max(s.y + .06, 0.) + 1.2 * abs(s.x));
    col = mix(body, refl, clamp(fr, 0., 1.));
    // jalur kilau lampu
    vec3 h = normalize(normalize(LAMP - p) - rd);
    vec2 ds = h.xz / h.y + s;
    float rough = .0011 + lost * 1.6;
    col += WARM * exp(-dot(ds, ds) / rough) * .0011 / rough * .9;
    // buih tipis di kaki karang
    if (dot(p.xz, p.xz) < 150.) {
      float edge = rockH(p.xz) + .16 + .1 * sin(uTime * .7 + p.x);
      col += vec3(.10, .13, .145) * smoothstep(-.05, .16, edge) * smoothstep(.35, .7, noise(p.xz * 4. + s * 6.));
    }
    t = min(tw, 400.);
    col = fogged(col, rd, t, 0.);
  }
  boats(ro, rd, col, t + .5);
  col += beam(ro, rd, t);

  vec2 v = gl_FragCoord.xy / uRes - .5;
  col *= 1. - dot(v, v) * .55;
  col *= 1.5;
  col = col * (2.51 * col + .03) / (col * (2.43 * col + .59) + .14);
  col = pow(clamp(col, 0., 1.), vec3(1. / 2.2));
  col += (hash(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * .014;
  outColor = vec4(col, 1.);
}`;
