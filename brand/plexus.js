// Plexus LUMORA: titik dan garis dari model H2, semua gerak dihitung di GPU. Tanpa pustaka.
(() => {
  const cv = document.getElementById("plexus"), gl = cv.getContext("webgl", { antialias: true, alpha: true, powerPreference: "low-power" });
  if (!gl) return;
  const D = window.LUMORA_PLEXUS, n = D.p.length / 3, rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
  const V = [], I = D.e.slice();                                   // x y z, titik asal x y z, jeda, jenis
  for (let i = 0; i < n; i++) {
    const x = D.p[i * 3] / 100, y = D.p[i * 3 + 1] / 100, z = D.p[i * 3 + 2] / 100, a = rnd() * 6.283, r = 14 + rnd() * 16;
    V.push(x, y, z, Math.cos(a) * r, (rnd() - .5) * 18, Math.sin(a) * r, (x + 9) / 18 * .55 + rnd() * .2, 0);
  }
  const F = 150, f = [];                                           // titik bebas di ruang sekitar
  for (let i = 0; i < F; i++) { const q = [(rnd() - .5) * 64, (rnd() - .5) * 26, -26 + rnd() * 40]; f.push(q); V.push(...q, ...q, 0, 1); }
  for (let i = 0; i < F; i++) f.map((q, j) => [Math.hypot(q[0] - f[i][0], q[1] - f[i][1], q[2] - f[i][2]), j]).sort((a, b) => a[0] - b[0]).slice(1, 4).forEach(([d, j]) => { if (j > i && d < 11) I.push(n + i, n + j); });
  const nb = Array.from({ length: n }, () => new Set()), G = [];     // bidang kaca: tiga titik yang saling terhubung
  for (let i = 0; i < D.e.length; i += 2) { nb[D.e[i]].add(D.e[i + 1]); nb[D.e[i + 1]].add(D.e[i]); }
  for (let a = 0; a < n; a++) for (const b of nb[a]) if (b > a) for (const c of nb[b]) if (c > b && nb[a].has(c)) G.push(a, b, c);
  const L = I.length; I.push(...G);
  const vs = `attribute vec3 p,o;attribute vec2 k;uniform float t,g,s,px;uniform vec2 m,r,c;varying float a;varying float w;
  void main(){float e=clamp((g-k.x)/.9,0.,1.);e=1.-pow(1.-e,4.);vec3 q=mix(o,p,e);
  q+=(k.y>.5?.7:.035)*vec3(sin(t*.31+o.y*3.),sin(t*.27+o.x*2.),cos(t*.23+o.z));
  float A=-.62+m.x*.38+sin(t*.13)*.10,B=.34+m.y*.16;if(k.y>.5){A*=.35;B*=.3;}
  q.xz=mat2(cos(A),sin(A),-sin(A),cos(A))*q.xz;q.yz=mat2(cos(B),sin(B),-sin(B),cos(B))*q.yz;
  float z=34.-q.z;gl_Position=vec4(q.x*s/r.x+c.x*z,q.y*s+c.y*z,z*.5-1.,z);
  a=clamp(1.25-(z-22.)/(k.y>.5?42.:27.),0.,1.)*(k.y>.5?.34:1.)*mix(.25,1.,e);w=k.y;gl_PointSize=px*(k.y>.5?74.:88.)/z;}`;
  const fs = `precision mediump float;uniform float d;varying float a;varying float w;
  void main(){float b=1.;if(d>.5){b=smoothstep(.5,.32,length(gl_PointCoord-.5));}vec3 c=mix(vec3(.08,.16,.21),vec3(.42,.62,.71),1.-a);if(d<-.5){gl_FragColor=vec4(.56,.78,.87,1.)*a*.13;return;}gl_FragColor=vec4(c,1.)*(a*b*(d>.5?.85:.40));}`;
  const P = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h)); gl.attachShader(P, h); }
  gl.linkProgram(P); gl.useProgram(P);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
  [["p", 3, 0], ["o", 3, 12], ["k", 2, 24]].forEach(([a, c, o]) => { const l = gl.getAttribLocation(P, a); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, 32, o); });
  const U = u => gl.getUniformLocation(P, u), u = { t: U("t"), g: U("g"), s: U("s"), px: U("px"), m: U("m"), r: U("r"), c: U("c"), d: U("d") };
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches; let W, H, dpr, tx = 0, ty = 0, mx = 0, my = 0, t0 = performance.now(), on = true, raf = 0;
  const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; gl.viewport(0, 0, cv.width, cv.height); if (still) draw(); };
  function draw() {
    const T = still ? 20 : (performance.now() - t0) / 1000, A = W / H, mid = "tengah" in cv.dataset, wide = A > 1 && !mid; mx += (tx - mx) * .05; my += (ty - my) * .05;
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(u.t, T); gl.uniform1f(u.g, T / 2.4); gl.uniform1f(u.s, wide ? 2.55 : 2.9 * A); gl.uniform1f(u.px, dpr * H / 900 * (wide ? 1 : .8)); gl.uniform2f(u.m, mx, my); gl.uniform2f(u.r, A, 1); gl.uniform2f(u.c, wide ? .30 : 0, mid ? 0 : wide ? .02 : .30);
    gl.uniform1f(u.d, -1); gl.drawElements(gl.TRIANGLES, G.length, gl.UNSIGNED_SHORT, L * 2); gl.uniform1f(u.d, 0); gl.drawElements(gl.LINES, L, gl.UNSIGNED_SHORT, 0); gl.uniform1f(u.d, 1); gl.drawArrays(gl.POINTS, 0, V.length / 8);
  }
  const loop = () => { raf = 0; if (!on || document.hidden || still) return; draw(); raf = requestAnimationFrame(loop); }, go = () => { if (!raf) raf = requestAnimationFrame(loop); };
  addEventListener("resize", size); addEventListener("pointermove", e => { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  document.addEventListener("visibilitychange", go); new IntersectionObserver(e => { on = e[0].isIntersecting; go(); }).observe(cv);
  size(); go();
})();
