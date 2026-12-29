#!/bin/bash
# versi web dan poster dari film jadi
cd "$(dirname "$0")/.."; V=film/lumora-company-profile.mp4
ffmpeg -y -v error -i $V -c:v libx264 -preset slow -crf 25 -maxrate 3500k -bufsize 7000k -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart assets/profil.mp4 && ffmpeg -y -v error -ss 8.6 -i $V -frames:v 1 -vf scale=1600:-1 -c:v libwebp -quality 84 assets/profil.webp && ls -la assets/profil.*
