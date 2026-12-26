#!/bin/bash
# strips.sh name... : 6 walk phases each -> work/st_<name>.png
A=(); for n in "$@"; do A+=(/root/bt/arkfilm/animals/work/st_$n.png 1200 520 "strip('$n','h')"); done; timeout 115 node /home/user/world_trade/arkfilm/animals/shot.cjs "${A[@]}"
