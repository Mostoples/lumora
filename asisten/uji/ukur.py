import sys,time,asyncio; from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent.parent)); sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, server as S, faster_whisper, faster_whisper.transcribe as T
K=["Halo Lumora, kenapa planet yang jauh bergerak lebih lambat?","Terus kalau Neptunus, berapa lama satu putarannya?","Sebentar, fokusnya di mana?","Eh Dito, rumus pembiasan itu apa sih, aku lupa.","Lumora, kamu masih di situ?"]
async def mk(t): S.SUARA="id-ID-ArdiNeural"; return np.frombuffer(b"".join([p async for p in S.ucap(t)]),"<i2").astype("f4")/32768
async def semua(): return [await mk(k) for k in K]
W=asyncio.run(semua()); asli=T.pad_or_trim
import os; print("inti",os.cpu_count())
for nama,th in (("small",4),("small",8),("large-v3-turbo",8)):
    m=faster_whisper.WhisperModel(nama,device="cpu",compute_type="int8",cpu_threads=th,local_files_only=True)
    for dtk in (30,0):
        out=[];t=[]
        for x in W:
            n=3000 if dtk else int(min(3000,max(500,(len(x)/16000+1.2)*100))//2*2)
            T.pad_or_trim=lambda a,length=3000,*k,_n=n,**kw: asli(a,_n,*k,**kw)
            a=time.perf_counter(); s,_=m.transcribe(x,language="id",beam_size=1,temperature=0,condition_on_previous_text=False,without_timestamps=True,max_new_tokens=60,initial_prompt="Halo Lumora, jelaskan cermin cekung, tata surya, dan pembiasan."); out.append("".join(g.text for g in s).strip()); t.append(time.perf_counter()-a)
        print(nama,th,"30s" if dtk else "pendek",[round(v,2) for v in t],out if not dtk else "")
