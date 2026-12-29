// Satu gambar + peta kedalaman: kamera maju, paralaks, denyut cahaya LED, dan debu halus dihitung di GPU. Tanpa pustaka.
(() => {
  const cv = document.getElementById("kelas"), jb = document.getElementById("jeda"), sb = document.getElementById("suara"), diam = matchMedia("(prefers-reduced-motion: reduce)");
  if (!diam.matches) document.body.classList.add("masuk");
  const gl = cv.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  const FS = `precision highp float;uniform sampler2D g,d;uniform vec2 r,m,k;uniform float t,z;
  float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float debu(vec2 p,float s){p*=s;p+=vec2(t*.05,-t*.03);vec2 i=floor(p),f=fract(p)-.5;float a=h(i);vec2 o=vec2(h(i+3.),h(i+7.))*.7-.35;return step(.86,a)*smoothstep(.055,.0,length(f-o))*(.5+.5*sin(t*(.4+a)+a*40.));}
  void main(){vec2 v=gl_FragCoord.xy/r;vec2 c=(v-.5)*k;               // potong gambar agar menutup layar
  vec2 o=c;float e=0.;for(int i=0;i<4;i++){e=texture2D(d,vec2(.5+o.x,.5-o.y)).r;o=c*(1.-z*(.45+e*.55))-m*(e-.28)*.028;}
  vec2 u=vec2(.5+o.x,.5-o.y);vec4 D=texture2D(d,u);vec3 col=texture2D(g,u).rgb;
  float jauh=1.-smoothstep(.03,.30,D.r),lari=pow(.5+.5*sin(D.r*46.-t*1.5),6.);   // denyut cahaya merambat di LED dan layar, dari depan ruang ke meja
  col+=col*smoothstep(.35,.9,D.g)*(.05*sin(t*1.3)+.30*lari);
  vec2 s=c-vec2(-.42,.10);col+=vec3(.55,.78,1.)*exp(-dot(s,s)*9.)*(.05+.012*sin(t*.5));
  vec2 p=gl_FragCoord.xy/r.y;col+=vec3(.8,.9,1.)*(debu(p,9.)*.16+debu(p+4.,15.)*.10)*(.4+.6*jauh);
  col+=(h(gl_FragCoord.xy+fract(t))-.5)*.012;gl_FragColor=vec4(col,1.);}`;
  if (gl) {
    const P = gl.createProgram(); for (const [y, s] of [[gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}"], [gl.FRAGMENT_SHADER, FS]]) { const q = gl.createShader(y); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(q)); gl.attachShader(P, q); }
    gl.linkProgram(P); gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(P, 0, "a"); gl.vertexAttribPointer(gl.getAttribLocation(P, "a"), 2, gl.FLOAT, false, 0, 0);
    const U = {}; for (const x of ["g", "d", "r", "m", "k", "t", "z"]) U[x] = gl.getUniformLocation(P, x); gl.uniform1i(U.g, 0); gl.uniform1i(U.d, 1);
    let mode = "", ia = 16 / 9, T = 0, lalu = 0, raf = 0, q = 1, ms = 0, nf = 0, henti = false, luar = false, siap = false, tx = 0, ty = 0, mx = 0, my = 0;
    const muat = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s; });
    async function gambar() {
      const b = cv.clientWidth / cv.clientHeight <= 1 ? "hp" : "web"; if (b === mode) return; mode = b; let G; try { G = await Promise.all([muat(`assets/kelas-${b}.webp`), muat(`assets/kelas-${b}-peta.webp`)]); } catch { return; } if (b !== mode) return;
      try { G.forEach((im, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); for (const [a, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, v); }); } catch { return; }   // dibuka langsung dari file: gambar diam tetap tampil
      ia = G[0].width / G[0].height; siap = true; ukur(); lukis(); cv.classList.add("siap"); jb.hidden = diam.matches; jalan(); gerak();
    }
    // planet bergerak: putaran video Blender menggantikan gambar diam begitu siap (layar lebar saja, dan tidak saat hemat data)
    let vd = null, vt = -1; function gerak() {
      if (vd || mode !== "web" || diam.matches || navigator.connection?.saveData || location.protocol === "file:") return;
      vd = document.createElement("video"); vd.muted = vd.loop = vd.playsInline = true; vd.preload = "auto"; vd.src = "assets/kelas-gerak.mp4"; vd.play().catch(() => { });
    }
    function bingkai() { if (!vd || mode !== "web" || vd.readyState < 2 || vd.currentTime === vt) return; vt = vd.currentTime; gl.activeTexture(gl.TEXTURE0); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, vd); } catch { vd = null; } }
    function ukur() { const d = Math.min(devicePixelRatio || 1, 1.5) * q; cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; gl.viewport(0, 0, cv.width, cv.height); }
    function lukis() {
      const A = cv.clientWidth / cv.clientHeight, s = .965; mx += (tx - mx) * .05; my += (ty - my) * .05; const e = diam.matches ? 1 : 1 - Math.pow(1 - Math.min(T / 7, 1), 3);
      gl.uniform2f(U.r, cv.width, cv.height); gl.uniform2f(U.k, s * Math.min(1, A / ia), s * Math.min(1, ia / A)); gl.uniform2f(U.m, mx, my); gl.uniform1f(U.t, T); gl.uniform1f(U.z, .012 + e * .04); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const loop = w => { raf = 0; if (document.hidden || henti || luar || diam.matches) return; const x = w - lalu; lalu = w; T += Math.min(x / 1000, .05); bingkai(); lukis(); if (x < 200) { ms += x; if (++nf === 40) { if (ms / nf > 21 && q > .5) { q *= .82; ukur(); } ms = nf = 0; } } raf = requestAnimationFrame(loop); };
    const jalan = () => { if (vd) henti || luar || document.hidden || mode !== "web" ? vd.pause() : vd.play().catch(() => { }); if (siap && !raf) { lalu = performance.now(); raf = requestAnimationFrame(loop); } };
    new IntersectionObserver(E => { luar = !E.at(-1).isIntersecting; jalan(); }).observe(cv);   // berhenti saat pembuka tidak terlihat
    addEventListener("resize", () => { gambar(); if (siap) { ukur(); lukis(); } }); document.addEventListener("visibilitychange", jalan); diam.addEventListener("change", () => { jb.hidden = diam.matches; jalan(); });
    addEventListener("pointermove", e => { tx = e.clientX / innerWidth * 2 - 1; ty = 1 - e.clientY / innerHeight * 2; }, { passive: true });
    jb.onclick = () => { henti = !henti; jb.textContent = henti ? "Lanjutkan gerak" : "Jeda gerak"; jalan(); }; cv.addEventListener("webglcontextlost", () => { siap = false; cv.classList.remove("siap"); }); gambar();
  }
  // dengung lembut ruang kelas dan nada denyut, dibuat langsung di browser
  let ac, keras; sb.onclick = () => {
    if (!ac) { ac = new AudioContext(); keras = ac.createGain(); keras.gain.value = 0; keras.connect(ac.destination); const n = ac.sampleRate * 6, b = ac.createBuffer(1, n, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
      for (const [y, f, v, l] of [["lowpass", 210, .5, .07], ["bandpass", 900, .03, .19]]) { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(), o = ac.createOscillator(), a = ac.createGain(); s.buffer = b; s.loop = true; q.type = y; q.frequency.value = f; g.gain.value = v; o.frequency.value = l; a.gain.value = v * .5; o.connect(a).connect(g.gain); s.connect(q).connect(g).connect(keras); s.start(); o.start(); } }
    if (!ac.d) { ac.d = 1; for (const [f, v, l] of [[110, .05, .05], [165, .035, .08], [220, .022, .11]]) { const o = ac.createOscillator(), g = ac.createGain(), q = ac.createOscillator(), a = ac.createGain(); o.frequency.value = f; g.gain.value = v; q.frequency.value = l; a.gain.value = v * .6; q.connect(a).connect(g.gain); o.connect(g).connect(keras); o.start(); q.start(); } }
    ac.resume(); const on = sb.getAttribute("aria-pressed") !== "true"; sb.setAttribute("aria-pressed", on); sb.textContent = on ? "Suara menyala" : "Suara mati"; keras.gain.linearRampToValueAtTime(on ? .5 : 0, ac.currentTime + .8);
  };
})();
