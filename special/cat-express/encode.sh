#!/bin/sh
set -eu
D=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
F=${1:-film}
node "$D/render.mjs" "$F"
node "$D/mix.mjs" "$F"
ffmpeg -nostdin -loglevel error -framerate 24 -i "$F/%04d.jpg" -i "$F/foley.wav" -vf "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p" -af "volume=4dB" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libx264 -threads 4 -preset medium -crf 15 -c:a aac -b:a 224k -movflags +faststart -y "$D/Cat-Express.mp4"
