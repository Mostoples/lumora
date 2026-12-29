# LUMORA

Rancangan kacamata mixed reality untuk belajar. Materi 3D tampil di ruang kelas, lalu menyesuaikan diri dengan keadaan pemakainya.

**Coba langsung:** https://lumora-id.web.app

> LUMORA masih berupa rancangan. Kacamatanya belum dirakit, gambar hologram adalah ilustrasi, dan pembacaan sensor di aplikasi disimulasikan. Keamanannya untuk mata belum diuji.

## Isi

| Folder | Isi |
|---|---|
| `index.html`, `style.css`, `main.js`, `isi.js` | Situs utama |
| `app/` | Aplikasi pendamping |
| `game/` | Game hasil bangun. Jangan diedit langsung |
| `arsip/game-sumber/` | Sumber game (WebGL, tanpa pustaka) |
| `mr/` | Mixed reality di ponsel, memakai penanda |
| `asisten/` | Teman AI: server Python dan program papan ESP32-C6 |
| `rancangan/` | [Rancangan perangkat](rancangan/LUMORA-rancangan-perangkat.pdf): komponen, optik, pengabelan, daya |
| `cetak3d/` | STL dan panduan cetak untuk Bambu Lab A1 mini |
| `3d/`, `film/` | Skrip Blender, simulasi optik, dan film |
| `cetak/`, `brand/` | Poster, brosur, penanda, dan logo |

## Menjalankan

Situs, aplikasi, dan game cukup dibuka lewat server lokal:

```
python -m http.server 8000
```

Lalu buka http://localhost:8000.

Setelah mengubah sumber game:

```
python arsip/game-sumber/bangun.py
```

Menyiapkan dan menayangkan situs (perlu akses ke proyek Firebase):

```
firebase deploy --only hosting
```

Untuk papan ESP32-C6, salin `rahasia.contoh.h` menjadi `rahasia.h`, lalu isi Wi-Fi dan alamat laptop. Untuk server, isi `asisten/.env.local`. Kedua file itu tidak ikut repo.

## Yang tidak ada di repo

- **Suara HUD (`assets/hud/`) dan film profil**, karena izin suaranya belum dipastikan. Game tetap jalan tanpa suara itu. **Jangan deploy dari salinan repo ini** sebelum file tersebut dilengkapi, karena suara dan filmnya akan hilang dari situs.
- Folder `publik/` dan bingkai render film, karena bisa dibuat ulang.
