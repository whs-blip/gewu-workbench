#!/usr/bin/env bash
# ASIA CITY R2.2 • Linux / Mesa
set -euo pipefail
cd "$(dirname "$0")"
export EGL_PLATFORM=surfaceless LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=7 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
mkdir -p build
export XDG_CACHE_HOME=$PWD/build TMPDIR=$PWD/build
sound(){
 python3 sound15.py
 python3 sound.py
 ffmpeg -loglevel error -y -i mix.wav -c:a libmp3lame -b:a 256k final.mp3
 node create.cjs
}
prepare(){
 g++ -std=c++17 -O3 draw.cpp -l:libGLESv2.so.2 -l:libEGL.so.1 -o build/draw
 python3 material.py
}
case "${1:---web}" in
 --web) node create.cjs ;;
 --sound) sound ;;
 --smoke) prepare
  node engine.cjs 960 30 2.35 6.2 12.7 15 17.8 19.7 21.9 24.1 27.35 30.2 34.75 | build/draw 960 | ffmpeg -loglevel error -y -f rawvideo -video_size 960x540 -pixel_format rgba -i - -vf vflip -threads 2 build/check%02d.png ;;
 --stills) prepare
  node engine.cjs 1920 30 2.333333333 5.933333333 12.933333333 15.0 18.233333333 20.366666667 23.833333333 26.3 28.533333333 34.9 | build/draw 1920 | ffmpeg -loglevel error -y -f rawvideo -video_size 1920x1080 -pixel_format rgba -i - -vf 'vflip,format=rgb24' -threads 2 build/ASIA-CITY-%02d.png ;;
 --film) prepare
  sound
  node engine.cjs 1920 30 1050 | build/draw 1920 | ffmpeg -loglevel error -y -f rawvideo -video_size 1920x1080 -framerate 30 -pixel_format rgba -i - -i mix.wav -f ffmetadata -i chapters.txt -map 0:v -map 1:a -map_metadata 2 -map_chapters 2 -vf 'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p' -c:v libx264 -threads 4 -preset veryfast -crf 14 -g 30 -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 288k -ar 48000 -movflags +faststart build/ASIA-CITY_rebuild.mp4 ;;
 *) echo 'bash rebuild.sh --web | --sound | --smoke | --stills | --film' >&2;exit 1 ;;
esac
