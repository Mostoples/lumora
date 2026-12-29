"""Uji tanpa mikrofon: suara buatan dikirim seperti dari board, 20 ms per paket."""
import asyncio, json, sys, time, wave
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent)); sys.stdout.reconfigure(encoding="utf-8")
import aiohttp, edge_tts, server as S
async def suara(t, v="id-ID-ArdiNeural"):
    S.SUARA = v; return b"".join([p async for p in S.ucap(t)])
async def main():
    async with aiohttp.ClientSession() as h, h.ws_connect(f"http://127.0.0.1:{S.PORT}/ws") as ws:
        log = []; kini = {"s": ""}; antre = bytearray(); keluar = bytearray(); T0 = time.monotonic()
        async def terima():
            async for m in ws:
                if m.type == aiohttp.WSMsgType.BINARY: keluar.extend(m.data); continue
                d = json.loads(m.data); t = time.monotonic() - T0
                if d["type"] == "status": kini["s"] = d["nilai"]
                log.append((t, d)); print(f"{t:6.1f}", {k: v for k, v in d.items() if k != 'giliran'}, flush=True)
        async def mic():
            t = time.monotonic(); derau = S.np.random.default_rng(1)
            while True:
                b = bytes(antre[:640]); del antre[:640]; x = S.np.frombuffer(b.ljust(640, b"\0"), "<i2").astype(int) + derau.integers(-25, 25, 320); await ws.send_bytes(x.clip(-32768, 32767).astype("<i2").tobytes()); t += .02; await asyncio.sleep(max(0, t - time.monotonic()))
        tg = [asyncio.create_task(terima()), asyncio.create_task(mic())]
        await ws.send_json({"type": "hello", "aec": True})
        async def ucapkan(t, **k): print("   >>", t); antre.extend(await suara(t, **k))
        async def tunggu(d=25):
            a = time.monotonic(); await asyncio.sleep(1)
            while time.monotonic() - a < d and (antre or kini["s"] != "dengar"): await asyncio.sleep(.1)
            await asyncio.sleep(1)
        await ucapkan("Halo Lumora, kenapa planet yang jauh bergerak lebih lambat?"); await tunggu()
        await ucapkan("Terus kalau Neptunus, berapa lama satu putarannya?"); await tunggu()
        print("--- menyela"); await ucapkan("Ceritakan panjang lebar tentang cermin cekung."); 
        while kini["s"] != "bicara": await asyncio.sleep(.05)
        await asyncio.sleep(1.8); await ucapkan("Sebentar, fokusnya di mana?"); await tunggu()
        print("--- pendamping"); await ws.send_json({"type": "mode", "nilai": "pendamping"}); await asyncio.sleep(16)
        await ucapkan("Bu, nanti makan siangnya di kantin saja ya.", v="id-ID-GadisNeural"); await tunggu()
        await ucapkan("Eh Dito, rumus pembiasan itu apa sih, aku lupa.", v="id-ID-GadisNeural"); await tunggu()
        await ucapkan("Lumora, kamu masih di situ?"); await tunggu()
        print("--- lelah"); await ws.send_json({"type": "keadaan", "nilai": "lelah", "bpm": 93}); await asyncio.sleep(14); await tunggu()
        L = [d for _, d in log if d["type"] == "latensi"]; print("rata-rata sampai bersuara:", round(sum(d["suara"] for d in L) / len(L), 2), "detik dari", len(L))
        with wave.open(str(Path(__file__).parent / "keluaran.wav"), "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes(bytes(keluar))
        [t.cancel() for t in tg]
asyncio.run(main())
