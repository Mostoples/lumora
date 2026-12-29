"""Narasi film company profile (bahasa Inggris). python film/narasi.py -> film/narasi/*.wav + durasi"""
import asyncio, edge_tts, subprocess, json, pathlib, numpy as np
D = pathlib.Path(__file__).parent / "narasi"; N, S, L = "en-US-AndrewMultilingualNeural", "en-US-AnaNeural", "en-US-AvaMultilingualNeural"
B = [("1", N, "Some things are hard to learn from a page.", "-8%"), ("2", N, "This is Lumora. Mixed reality smart glasses, designed for learning.", "-6%"),
     ("3", N, "Put them on, and your classroom becomes the lesson. Planets drift between the desks, close enough to explore.", "-5%"),
     ("4", N, "See how a mirror gathers light. Watch it bend, as it enters water.", "-6%"),
     ("5", N, "A line of light shows your pulse. When you get tired, Lumora is designed to slow down, and suggest a break.", "-5%"),
     ("6a", N, "And whenever you're curious, just ask.", "-5%"), ("6b", S, "Lumora, why is the sky blue?", "-4%"), ("6c", L, "Because air scatters blue light more than the other colors.", "+0%"),
     ("7", N, "One bright display. One curved mirror. Everything you need, and nothing more.", "-4%"), ("8", N, "Lumora. Step inside the lesson.", "-10%")]
async def main():
    R = {}
    for k, v, t, r in B:
        await edge_tts.Communicate(t, v, rate=r).save(str(D / f"{k}.mp3"))
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(D / f"{k}.mp3"), "-af", "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse", "-ar", "48000", "-ac", "1", str(D / f"{k}.wav")], check=True); (D / f"{k}.mp3").unlink()
        n = (D / f"{k}.wav").stat().st_size; R[k] = round((n - 78) / 96000, 2)
    json.dump(R, open(D / "durasi.json", "w")); print(R, sum(R.values()))
asyncio.run(main())
