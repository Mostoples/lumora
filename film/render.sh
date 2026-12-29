#!/bin/bash
# Antrean render film company profile. Aman dijalankan ulang: frame yang sudah ada dilewati.
cd "$(dirname "$0")/.."; BL="/c/Program Files/Blender Foundation/Blender 5.2/blender"; R="$PWD/film/frames"; R=$(cygpath -m "$R"); mkdir -p "$R"; export GENAP=1 BAHASA=en
A=$(cygpath -m "$PWD/film/narasi/amp.json")
# tunggu sampai memori cukup supaya tidak mengganggu pekerjaan lain di laptop
tunggu(){ until powershell.exe -NoProfile -c '$o=Get-CimInstance Win32_OperatingSystem; if($o.FreePhysicalMemory -gt 1.8MB -and $o.FreeVirtualMemory -gt 6MB){exit 0}; exit 1'; do sleep 20; done; }
baru(){ tunggu; N=$2 nice -n 10 "$BL" -b 3d/final/h2-final.blend -P 3d/film2.py -- $1 "$R/$1" 1280 720 24 > "$R/$1.log" 2>&1; }
kelas(){ tunggu; N=$2 nice -n 10 "$BL" -b 3d/final/h3-putih.blend -P 3d/gerak.py -- $1 "$R/$1" 1280 720 24 > "$R/$1.log" 2>&1; }
semua(){
kelas s3 72; kelas t2 108; kelas c1 60; kelas b2 72; kelas s1 96
tunggu; N=192 nice -n 10 "$BL" -b 3d/final/h2-final.blend -P 3d/film2.py -- teman "$R/teman" 1280 720 24 "$A" > "$R/teman.log" 2>&1
baru daya 60; baru urai 132; baru denyut 156; baru nyala 132; baru tutup 120; }
# argumen "genap": frame genap saja (film utuh versi pertama); tanpa argumen: lengkapi semuanya
[ "$1" = genap ] && export GENAP=saja; semua; echo selesai > "$R/SELESAI-${1:-semua}"
