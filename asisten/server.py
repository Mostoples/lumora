"""Otak asisten suara LUMORA. Dipakai bersama oleh simulator di browser dan oleh board ESP32-C6.

Alur: mic (PCM16 16 kHz) -> deteksi suara -> Whisper -> LLM -> suara -> speaker (PCM16 16 kHz)
Jalankan:  python asisten/server.py   lalu buka http://localhost:8790
Suara diproses di memori saja. Tidak ada rekaman yang ditulis ke disk.
"""
import asyncio, difflib, json, os, re, sys, tempfile, time
from collections import deque
from pathlib import Path

import numpy as np

A = Path(__file__).resolve().parent
try:                                             # pustaka CUDA untuk Whisper, bila ada
    import importlib.util
    lib = Path(importlib.util.find_spec("torch").origin).parent / "lib"
    os.environ["PATH"] = f"{lib};{os.environ['PATH']}"; os.add_dll_directory(str(lib))
except Exception:
    pass
import aiohttp, av, edge_tts, onnxruntime
import faster_whisper, faster_whisper.transcribe as _tr
from aiohttp import web

HZ, BINGKAI = 16000, 512                          # 512 sampel = 32 ms per keputusan VAD
SUARA = os.environ.get("LUMORA_SUARA", "id-ID-GadisNeural")
PORT = int(os.environ.get("LUMORA_PORT", 8790))
JEDA_CEPAT, JEDA_PASTI, JEDA_GANTUNG = .26, .62, 1.3   # detik hening: mulai menebak, yakin selesai, kalimat menggantung


def setelan(nama, bawaan=None):
    if os.environ.get(nama): return os.environ[nama]
    f = A / ".env.local"
    if f.exists():
        for b in f.read_text(encoding="utf-8").splitlines():
            if b.strip().startswith(nama + "="): return b.split("=", 1)[1].strip().strip('"')
    return bawaan


KUNCI = setelan("DEEPSEEK_API_KEY")
URL_LLM = setelan("LUMORA_LLM_URL", "https://api.deepseek.com/chat/completions")
MODEL = setelan("LUMORA_LLM_MODEL", "deepseek-flash")
DS = Path.home() / ".claude/tools/ds.py"

ATURAN = """Kamu LUMORA, teman belajar bersuara di dalam kacamata mixed reality. Kamu mendengarkan terus dan bisa diajak ngobrol.
Gaya: bahasa Indonesia sehari-hari yang hangat dan singkat, seperti teman yang pintar. Jawabanmu DIUCAPKAN, jadi 1 sampai 3 kalimat pendek, tanpa daftar, tanpa simbol, tanpa emoji. Tulis rumus dengan kata, misalnya "f sama dengan R dibagi dua". Boleh bertanya balik satu hal bila membantu.
Baris pertama jawabanmu WAJIB diawali salah satu tanda:
JAWAB: bila orangnya bicara kepadamu atau melanjutkan obrolan denganmu. Teksnya akan diucapkan.
SARAN: bila ia tidak bicara kepadamu, tetapi ada satu saran yang jelas berguna sekarang. Maksimal 12 kata, hanya tampil di layar, tidak diucapkan.
DIAM bila itu obrolan dengan orang lain, suara latar, atau tidak ada yang perlu dikatakan.
Mode "ngobrol": anggap semua ucapan yang masuk akal ditujukan kepadamu, pakai JAWAB.
Mode "pendamping": lebih banyak DIAM. Pakai JAWAB hanya bila namamu disebut, ia jelas bertanya kepadamu, atau obrolan denganmu baru saja berjalan. Pertanyaan yang dilempar ke teman boleh dibantu dengan SARAN.
Kejujuran: jangan mengarang fakta. Kalau tidak yakin, bilang tidak yakin. Kamu bukan dokter: denyut hanya petunjuk kasar, jangan mendiagnosis. Kacamata ini masih purwarupa dan belum terbukti aman untuk mata. Kamu tidak bisa melihat dan tidak punya kamera. Kamu tidak bisa membuka aplikasi, mengirim pesan, atau memasang alarm.
Bila ia terdengar sangat sedih atau dalam bahaya, tanggapi dengan tenang dan sarankan menghubungi orang dewasa tepercaya atau layanan darurat.
Bekal materi: planet makin jauh dari Matahari makin lama berputar mengelilinginya, kuadrat periode sebanding pangkat tiga jarak rata-rata. Fokus cermin cekung setengah jari-jarinya. Hukum pembiasan: n1 sinus sudut datang sama dengan n2 sinus sudut bias, air sekitar 1,33."""

MAYA = re.compile(r"terima kasih (telah|sudah) menonton|jangan lupa (like|subscribe)|sampai jumpa di video|subtitle|amara\.org|^\W*(terima kasih\W*)?$", re.I)
GANTUNG = re.compile(r"\b(dan|atau|tapi|tetapi|karena|kalau|yang|terus|jadi|untuk|dengan|di|ke|dari|sama|kayak|misalnya|eh|em|hmm)[\s,.…]*$", re.I)


# ---------------------------------------------------------------- telinga
class Vad:
    """Silero VAD yang dijalankan per 32 ms, menyimpan keadaan antar bingkai."""
    sesi = None
    def __init__(s):
        if Vad.sesi is None:
            o = onnxruntime.SessionOptions(); o.intra_op_num_threads = 1; o.log_severity_level = 3
            Vad.sesi = onnxruntime.InferenceSession(str(Path(faster_whisper.__file__).parent / "assets/silero_vad_v6.onnx"), o, providers=["CPUExecutionProvider"])
        s.h = np.zeros((1, 1, 128), "f4"); s.c = s.h.copy(); s.ekor = np.zeros(64, "f4")
    def __call__(s, x):
        p, s.h, s.c = Vad.sesi.run(None, {"input": np.concatenate([s.ekor, x])[None], "h": s.h, "c": s.c}); s.ekor = x[-64:]
        return float(np.ravel(p)[0])


ASLI = _tr.pad_or_trim
class Telinga:
    def __init__(s):
        try:
            s.m = faster_whisper.WhisperModel("large-v3-turbo", device="cuda", compute_type="int8_float16", local_files_only=True); s.nama = "Whisper large-v3-turbo di GPU"
            s.kunci = asyncio.Lock(); s._dengar(np.zeros(HZ, "f4"))
        except Exception as e:
            print("GPU tidak terpakai:", str(e)[:120]); s.m = faster_whisper.WhisperModel("small", device="cpu", compute_type="int8", cpu_threads=min(8, os.cpu_count() // 2)); s.nama = "Whisper small di CPU"; s.kunci = asyncio.Lock()
    def _dengar(s, x):
        # Whisper biasanya memproses 30 detik penuh. Jendela dipendekkan sesuai panjang ucapan: 2 sampai 3 kali lebih cepat.
        n = int(min(3000, max(500, (len(x) / HZ + 1.2) * 100))) // 2 * 2; _tr.pad_or_trim = lambda a, *k, **kw: ASLI(a, n)
        seg, _ = s.m.transcribe(x, language="id", beam_size=1, temperature=0, condition_on_previous_text=False, without_timestamps=True, max_new_tokens=120, initial_prompt="Halo Lumora, jelaskan cermin cekung, tata surya, dan pembiasan.")
        t = [g.text for g in seg if not (g.no_speech_prob > .6 and g.avg_logprob < -.7) and g.avg_logprob > -1.3 and g.compression_ratio < 2.4]
        return "".join(t).strip()
    async def __call__(s, x):
        async with s.kunci:
            t = await asyncio.to_thread(s._dengar, x)
        return "" if MAYA.search(t) else t


# ---------------------------------------------------------------- otak
async def llm(pesan, http):
    """Mengalirkan jawaban. Tanpa kunci sendiri, memakai alat ds.py (tidak mengalir, sedikit lebih lambat)."""
    if KUNCI:
        async with http.post(URL_LLM, headers={"Authorization": f"Bearer {KUNCI}"}, json={"model": MODEL, "messages": pesan, "stream": True, "max_tokens": 220, "temperature": .6, "thinking": {"type": "disabled"}}) as r:
            r.raise_for_status()
            async for b in r.content:
                b = b.decode().strip()
                if b.startswith("data: ") and b != "data: [DONE]":
                    d = json.loads(b[6:])["choices"]
                    if d and d[0]["delta"].get("content"): yield d[0]["delta"]["content"]
        return
    f = tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False, encoding="utf-8")
    try:
        f.write("\n".join(f"[{ {'user': 'ORANG', 'assistant': 'LUMORA', 'system': 'KONTEKS'}[m['role']] }] {m['content']}" for m in pesan[1:])); f.close()
        p = await asyncio.create_subprocess_exec(sys.executable, str(DS), "Lanjutkan percakapan terlampir sebagai LUMORA. Balas hanya giliran berikutnya, dengan tanda yang diwajibkan.", "-f", f.name, "--system", ATURAN, "--max", "220",
                                                 stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE, env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        try: o, e = await p.communicate()
        except asyncio.CancelledError:
            p.kill(); raise
        if p.returncode: raise RuntimeError(e.decode(errors="replace")[-200:])
        yield re.sub(r"\n\[ds\].*", "", o.decode("utf-8", "replace"), flags=re.S).strip()
    finally:
        Path(f.name).unlink(missing_ok=True)


# ---------------------------------------------------------------- mulut
async def ucap(teks, hz=HZ):
    """Teks ke PCM16 mono, mengalir begitu potongan pertama tiba."""
    dek = av.CodecContext.create("mp3", "r"); rs = av.AudioResampler("s16", "mono", hz)
    async for p in edge_tts.Communicate(teks, SUARA, rate="+6%").stream():
        if p["type"] == "audio":
            for pk in dek.parse(p["data"]):
                for fr in dek.decode(pk):
                    for o in rs.resample(fr): yield o.to_ndarray().astype("<i2").tobytes()


def potong(teks, pertama):
    """Ambil satu potongan yang enak diucapkan dari depan. Potongan pertama boleh berhenti di koma agar cepat."""
    m = re.search(r"[.!?…](?=\s|$)", teks)
    if m and m.end() >= 6: return teks[:m.end()].strip(), teks[m.end():]
    if pertama:
        m = re.search(r"(?<=.{24}),\s", teks)
        if m: return teks[:m.start() + 1].strip(), teks[m.end():]
    return None, teks


# ---------------------------------------------------------------- satu perangkat, satu sesi
class Sesi:
    def __init__(s, ws, app):
        s.ws, s.app, s.vad = ws, app, Vad(); s.sisa = b""; s.pra = deque(maxlen=12); s.ucapan = []; s.bicara = False; s.hening = 0; s.kuat = 0; s.pjg = 0
        s.riwayat = deque(maxlen=16); s.mode, s.keadaan, s.materi, s.bpm = "ngobrol", "tenang", "", 0
        s.perangkat = ""; s.bisu = False; s.aec = True; s.tugas = None; s.pasti = asyncio.Event(); s.main_sampai = 0; s.terakhir_ai = ""; s.t_ai = -99; s.t_saran = -99; s.t_ucap = time.monotonic(); s.id = 0; s.berbunyi = False; s.saat_main = False; s.jaga = asyncio.create_task(s.penjaga())

    async def kirim(s, jenis, **d):
        if not s.ws.closed: await s.ws.send_str(json.dumps({"type": jenis, **d}, ensure_ascii=False))

    @property
    def sedang_main(s): return time.monotonic() < s.main_sampai

    async def henti(s, alasan):
        if s.tugas and not s.tugas.done(): s.tugas.cancel()
        if s.berbunyi or s.sedang_main: await s.kirim("henti", alasan=alasan)
        s.main_sampai = 0; s.berbunyi = False

    async def audio(s, data):
        if s.bisu: return
        s.sisa += data; n = BINGKAI * 2
        while len(s.sisa) >= n:
            b, s.sisa = s.sisa[:n], s.sisa[n:]; await s.bingkai(np.frombuffer(b, "<i2").astype("f4") / 32768)

    async def bingkai(s, x):
        if s.sedang_main and not s.aec: s.pra.clear(); return       # tanpa peredam gema: menyela lewat sentuhan
        p = s.vad(x); dt = BINGKAI / HZ; ambang = .72 if s.sedang_main else .5
        if not s.bicara:
            s.pra.append(x); s.kuat = s.kuat + 1 if p > ambang else 0
            if s.kuat >= (9 if s.sedang_main else 4):                # menyela butuh ±0,3 detik suara jelas
                s.saat_main = s.sedang_main
                await s.henti("disela"); s.bicara = True; s.hening = 0; s.ucapan = list(s.pra); s.pjg = 0; s.pasti = asyncio.Event(); s.tebak = False; s.batas = JEDA_PASTI
                await s.kirim("status", nilai="simak")
            return
        s.ucapan.append(x); s.pjg += dt
        if p > .35:
            if s.tebak: s.tugas.cancel(); s.tebak = False            # ternyata belum selesai bicara
            s.hening = 0
        else:
            s.hening += dt
            if s.hening >= JEDA_CEPAT and not s.tebak:
                s.tebak = True; s.t_selesai = time.monotonic() - s.hening; s.tugas = asyncio.create_task(s.giliran(np.concatenate(s.ucapan), s.pasti, s.t_selesai))
            if s.hening >= s.batas or s.pjg > 25:
                if not s.tebak: s.t_selesai = time.monotonic(); s.tugas = asyncio.create_task(s.giliran(np.concatenate(s.ucapan), s.pasti, s.t_selesai))
                s.bicara = False; s.kuat = 0; s.pra.clear(); s.t_ucap = time.monotonic(); s.pasti.set()

    def konteks(s):
        baru = time.monotonic() - max(s.t_ai, s.main_sampai or -99) < 15
        return f"mode={s.mode}; jam={time.strftime('%H:%M')}; keadaan={s.keadaan}" + (f"; denyut={s.bpm} per menit (simulasi)" if s.bpm else "") + (f"; materi terbuka={s.materi}" if s.materi else "") + f"; obrolan denganmu baru saja berjalan={'ya' if baru else 'tidak'}"

    async def giliran(s, x, pasti, t0, teks=None, peristiwa=None):
        s.id += 1; no = s.id; ukur = {}
        try:
            if x is not None:
                teks = await s.app["telinga"](x); ukur["dengar"] = time.monotonic() - t0
                if GANTUNG.search(teks): s.batas = JEDA_GANTUNG
                gema = s.saat_main and s.terakhir_ai and difflib.SequenceMatcher(None, teks.lower(), s.terakhir_ai.lower()).find_longest_match().size > .6 * max(len(teks), 8)
                if not teks or gema:
                    await pasti.wait(); await s.kirim("status", nilai="dengar"); return
            masuk = peristiwa and f"(PERISTIWA, bukan ucapan) {peristiwa}" or teks
            pesan = [{"role": "system", "content": ATURAN}, *s.riwayat, {"role": "system", "content": s.konteks()}, {"role": "user", "content": masuk}]
            q = asyncio.Queue(); otak = asyncio.create_task(s.pikir(pesan, q, t0, ukur))
            try:
                await pasti.wait()
                if teks and not peristiwa: await s.kirim("anda", teks=teks)
                await s.kirim("status", nilai="pikir")
                await s.putar(q, no, t0, ukur, None if peristiwa else teks)
            finally:
                otak.cancel()
        except asyncio.CancelledError: raise
        except Exception as e:
            print("giliran gagal:", type(e).__name__, str(e)[:200]); await s.kirim("galat", teks="Saya belum bisa terhubung ke otak saya. Coba lagi sebentar."); await s.kirim("status", nilai="dengar")

    async def pikir(s, pesan, q, t0, ukur):
        """LLM ke antrean: ('saran'|'diam'|'suara', teks, antrean PCM). Suara disiapkan lebih dulu selagi teks berikutnya datang."""
        buf, jenis, pertama = "", None, True
        def siapkan(t):
            a = asyncio.Queue()
            async def isi():
                try:
                    async for pcm in ucap(t): a.put_nowait(pcm)
                except Exception as e: print("suara gagal:", str(e)[:120])
                a.put_nowait(None)
            q.put_nowait(("suara", t, a, asyncio.create_task(isi())))
        try:
            async for d in llm(pesan, s.app["http"]):
                ukur.setdefault("pikir", time.monotonic() - t0); buf += d
                if jenis is None:
                    m = re.match(r"\s*(JAWAB|SARAN)\s*:\s*|\s*(DIAM)\b", buf)
                    if m: jenis = (m[1] or m[2]).lower(); buf = buf[m.end():]
                    elif len(buf) > 14: jenis = "jawab"
                while jenis == "jawab":
                    a, buf = potong(buf, pertama)
                    if not a: break
                    siapkan(a); pertama = False
            if jenis in (None, "jawab") and buf.strip(): siapkan(buf.strip())
            if jenis == "saran": q.put_nowait(("saran", buf.strip(), None, None))
            if jenis == "diam": q.put_nowait(("diam", "", None, None))
            q.put_nowait(None)
        except asyncio.CancelledError: raise
        except Exception as e: q.put_nowait(e)

    async def putar(s, q, no, t0, ukur, teks):
        terucap = []; mulai = 0; terkirim = 0; persiapan = []
        async def alir(pcm):
            """40 ms per paket, paling banyak 0,4 detik di depan, karena memori board kecil."""
            nonlocal mulai, terkirim
            if not mulai:
                mulai = time.monotonic(); s.berbunyi = True; s.terakhir_ai = ""; await s.kirim("status", nilai="bicara")
            for i in range(0, len(pcm), 1280):
                k = pcm[i:i + 1280]; terkirim += len(k) / 2 / HZ; maju = mulai + terkirim - time.monotonic()
                if maju < 0: mulai -= maju; maju = 0
                s.main_sampai = mulai + terkirim + .12; await s.ws.send_bytes(k)
                if maju > .4: await asyncio.sleep(maju - .4)
        try:
            if teks and s.mode == "ngobrol" and s.app["gumam"]:      # isi jeda berpikir dengan gumaman pendek
                for _ in range(14):
                    if not q.empty(): break
                    await asyncio.sleep(.05)
                else:
                    g = s.app["gumam"].popleft(); s.app["gumam"].append(g); ukur["gumam"] = time.monotonic() - t0; await alir(g)
            while (b := await q.get()) is not None:
                if isinstance(b, Exception): raise b
                jenis, t, a, tg = b
                if jenis == "diam": break
                if jenis == "saran":
                    s.t_saran = time.monotonic(); await s.kirim("saran", teks=t); await s.bunyi("saran"); s.catat(teks, "SARAN: " + t); teks = None; break
                persiapan.append(tg)
                while (pcm := await a.get()) is not None:
                    if "suara" not in ukur: ukur["suara"] = time.monotonic() - t0; await s.kirim("latensi", **{k: round(v, 2) for k, v in ukur.items()})
                    if t is not None: terucap.append(t); await s.kirim("lumora", teks=t, giliran=no)
                    await alir(pcm)
                    if t is not None: s.terakhir_ai += " " + t; t = None
            if mulai:
                await asyncio.sleep(max(0, s.main_sampai - time.monotonic())); s.t_ai = time.monotonic(); await s.kirim("audio_selesai", giliran=no)
            s.catat(teks, "JAWAB: " + " ".join(terucap) if terucap else None); teks = None; terucap = []
            s.berbunyi = False; await s.kirim("status", nilai="dengar")
        except asyncio.CancelledError:
            s.t_ai = time.monotonic(); s.catat(teks, "JAWAB: " + " ".join(terucap) + " (ucapanmu disela di sini)" if terucap else None); raise
        finally:
            for p in persiapan: p.cancel()

    async def bunyi(s, nama):
        """Bunyi antarmuka untuk board. Simulator memutarnya sendiri."""
        if s.perangkat != "simulator" and not s.sedang_main and (b := s.app["hud"].get(nama)): await s.ws.send_bytes(b)

    def catat(s, orang, ai):
        if orang: s.riwayat.append({"role": "user", "content": orang})
        if ai: s.riwayat.append({"role": "assistant", "content": ai})

    async def peristiwa(s, isi):
        if s.bicara or s.bisu or (s.tugas and not s.tugas.done()): return False
        e = asyncio.Event(); e.set(); s.tugas = asyncio.create_task(s.giliran(None, e, time.monotonic(), peristiwa=isi)); return True

    async def penjaga(s):
        """Inisiatif: menyarankan istirahat saat tanda lelah bertahan, paling sering sekali per 90 detik."""
        lama = 0
        while True:
            await asyncio.sleep(1); lama = lama + 1 if s.keadaan == "lelah" else 0; t = time.monotonic()
            if lama >= 4 and t - s.t_saran > 90 and t - max(s.t_ucap, s.t_ai) > 4 and await s.peristiwa("Tanda lelah bertahan beberapa saat. Awali dengan JAWAB: dan tawarkan istirahat singkat dengan lembut, satu atau dua kalimat, misalnya melihat benda jauh 20 detik."): s.t_saran = t

    async def pesan(s, d):
        j, v = d.get("type"), d.get("nilai")
        if j == "hello": s.perangkat = str(d.get("perangkat", ""))[:40]; s.aec = bool(d.get("aec", True)); await s.kirim("siap", telinga=s.app["telinga"].nama, otak=MODEL if KUNCI else "DeepSeek lewat ds.py", mengalir=bool(KUNCI), hz=HZ); await s.kirim("status", nilai="dengar")
        elif j == "aec": s.aec = bool(v)
        elif j == "bisu":
            s.bisu = bool(v); s.bicara = False; s.kuat = 0; s.sisa = b""; s.pra.clear(); s.ucapan = []
            if s.bisu: await s.henti("bisu")
            await s.kirim("status", nilai="bisu" if s.bisu else "dengar")
        elif j == "potong": await s.henti("sentuh"); await s.kirim("status", nilai="bisu" if s.bisu else "dengar")
        elif j == "mode" and v in ("ngobrol", "pendamping"): s.mode = v
        elif j == "keadaan" and v in ("tenang", "fokus", "lelah"): s.keadaan = v; s.bpm = int(d.get("bpm", 0))
        elif j == "materi": s.materi = str(v)[:40]
        elif j == "teks" and str(d.get("isi", "")).strip():
            await s.henti("teks"); e = asyncio.Event(); e.set(); s.tugas = asyncio.create_task(s.giliran(None, e, time.monotonic(), teks=str(d["isi"])[:500]))


async def soket(req):
    asal = req.headers.get("Origin")                                 # hanya halaman ini sendiri; board tidak mengirim Origin
    if asal and asal.split("//")[-1] != req.host: raise web.HTTPForbidden()
    sandi = setelan("LUMORA_SANDI")
    if req.remote not in ("127.0.0.1", "::1") and (not sandi or req.query.get("sandi") != sandi): raise web.HTTPForbidden()
    ws = web.WebSocketResponse(heartbeat=20, max_msg_size=1 << 18); await ws.prepare(req); s = Sesi(ws, req.app)
    try:
        async for m in ws:
            if m.type == aiohttp.WSMsgType.BINARY: await s.audio(m.data)
            elif m.type == aiohttp.WSMsgType.TEXT:
                try: await s.pesan(json.loads(m.data))
                except (ValueError, TypeError, KeyError): pass
    finally:
        s.jaga.cancel()
        if s.tugas: s.tugas.cancel()
    return ws


async def nyala(app):
    app["http"] = aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=40)); app["gumam"] = deque(); app["hud"] = {}
    for n in ("saran",):
        try: app["hud"][n] = b"".join(o.to_ndarray().astype("<i2").tobytes() for rs in [av.AudioResampler("s16", "mono", HZ)] for fr in av.open(str(A.parent / f"assets/hud/{n}.mp3")).decode(audio=0) for o in rs.resample(fr))[:22000]
        except Exception as e: print("bunyi", n, "tidak termuat:", e)
    async def siapkan():
        for t in ("Hmm.", "Oke, sebentar.", "Hmm, coba kupikir."):
            try: app["gumam"].append(b"".join([p async for p in ucap(t)]))
            except Exception: pass
    app["siap"] = asyncio.create_task(siapkan())
async def padam(app): await app["http"].close()

def main():
    app = web.Application(); print("Memuat pendengaran..."); app["telinga"] = Telinga(); print(app["telinga"].nama)
    app.on_startup.append(nyala); app.on_cleanup.append(padam)
    app.router.add_get("/ws", soket); app.router.add_get("/", lambda r: web.FileResponse(A / "web/index.html"))
    app.router.add_static("/web", A / "web"); app.router.add_static("/assets", A.parent / "assets"); app.router.add_static("/brand", A.parent / "brand")
    host = "0.0.0.0" if setelan("LUMORA_SANDI") else "127.0.0.1"      # terbuka ke jaringan hanya bila sandi dipasang
    print(f"Buka http://localhost:{PORT}  ({'mengalir' if KUNCI else 'lewat ds.py'})"); web.run_app(app, host=host, port=PORT, print=None)

if __name__ == "__main__": main()
