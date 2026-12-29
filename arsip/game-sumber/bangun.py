"""Sumber terbaca -> game/. Hanya membuang komentar, indentasi, dan spasi di sekitar tanda baca di luar string, template, dan regex."""
import re,shutil,os
import pathlib; A=pathlib.Path(__file__).resolve().parent.as_posix()+"/"; B=pathlib.Path(__file__).resolve().parents[2].as_posix()+"/game/"
def kecil(t):
    o=[];i=0;n=len(t);last=""
    P=set("{}()[];,=<>?:&|*/!%^~+-.")
    def put(s):
        nonlocal last
        o.append(s); last=s[-1]
    while i<n:
        c=t[i]
        if c in "\"'":
            j=i+1
            while t[j]!=c: j+=2 if t[j]=="\\" else 1
            put(t[i:j+1]); i=j+1
        elif c=="`":
            j=i+1;d=0
            while True:
                if t[j]=="\\": j+=2;continue
                if d==0 and t[j]=="`": break
                if t.startswith("${",j): d+=1;j+=2;continue
                if d and t[j]=="{": d+=1
                if d and t[j]=="}": d-=1
                if d and t[j]=="`":
                    j+=1
                    while t[j]!="`": j+=1
                if d and t[j] in "\"'":
                    q=t[j];j+=1
                    while t[j]!=q: j+=2 if t[j]=="\\" else 1
                j+=1
            s=t[i:j+1]
            put(s); i=j+1
        elif t.startswith("/*",i): i=t.index("*/",i)+2
        elif t.startswith("//",i): i=t.find("\n",i); i=n if i<0 else i
        elif c=="/" and (last=="" or last in "(,=:[!&|?{};"):
            j=i+1;k=False
            while t[j]!="/" or k:
                if t[j]=="\\": j+=1
                elif t[j]=="[": k=True
                elif t[j]=="]": k=False
                j+=1
            put(t[i:j+1]); i=j+1
        elif c in " \t\r\n":
            j=i
            while j<n and t[j] in " \t\r\n": j+=1
            nl="\n" in t[i:j]; nx=t[j] if j<n else ""
            if last and nx:
                if nl: 
                    if last not in "{;,([\n" and nx not in ")},;": o.append("\n"); last="\n"
                elif last not in P and nx not in P or (last in "+-" and nx==last) or (nx=="." and last.isdigit()) : put(" ")
            i=j
        else: put(c); i+=1
    return "".join(o)
def css(t): return re.sub(r"\n\s*","\n",re.sub(r"/\*.*?\*/","",t,flags=re.S))
if __name__=="__main__":
    s=0
    for f in ["mesin.js","dunia.js","sekolah.js","orang.js","efek.js","pelajaran.js","cerita.js","game.js"]:
        t=kecil(open(A+f,encoding="utf8").read()); open(B+f,"w",encoding="utf8",newline="\n").write(t); s+=len(t.encode()); assert os.system(f'node --check "{B+f}"')==0,f
    for f in ["index.html","game.css"]:
        t=open(A+f,encoding="utf8").read(); t=css(t) if f[-1]=="s" else t; open(B+f,"w",encoding="utf8",newline="\n").write(t); s+=len(t.encode())
    print("total game/",s)
