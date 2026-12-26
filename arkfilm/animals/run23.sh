#!/bin/bash
# run23.sh [-2] name... : (stage 2) + stage 3 + pack + cast
S=/home/user/world_trade/arkfilm/animals; if [ "$1" = -2 ]; then shift; blender -b --factory-startup -P $S/stage2.py -- "$@" 2>&1 | grep -E 'Error|, line|##|hair'; fi
blender -b --factory-startup -P $S/stage3.py -- "$@" 2>&1 | grep -E 'Error|, line'; node $S/pack.mjs "$@" | grep KB | paste -sd' '; node $S/cast.mjs
