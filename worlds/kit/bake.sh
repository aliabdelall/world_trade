#!/bin/bash
# bake.sh dir name lightRatio : bake every section and write heavy/light files for the page
cd "$(dirname "$0")/../$1" || exit 1
env BAKE_SAMPLES=${S:-8} blender -b out/$2.blend --factory-startup -P ../kit/build_web_glb.py -- web.json --tag $2 > /root/bt/bake_$2.log 2>&1 || { tail -5 /root/bt/bake_$2.log; exit 1; }
P=$PWD; cp ../kit/assets.mjs /root/bt/webtools/assets_w.mjs; cd /root/bt/webtools && node assets_w.mjs $P/web_work/$2_raw.glb $P/../web/public/assets3d/$2 ${3:-.6}
