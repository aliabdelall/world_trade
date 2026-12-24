# bash lods.sh [name...] : the very light in-game copies. Run after baking
A=$(cd "$(dirname "$0")/../web/public/assets3d" && pwd); cp "$(dirname "$0")/lod.mjs" ${NODE_KIT:-/root/bt/webtools}/; cd ${NODE_KIT:-/root/bt/webtools}
j(){ [ -f $A/$1_heavy.glb ] && { [ -z "$W" ] || [[ " $W " == *" $1 "* ]]; } && node lod.mjs $A/$1_heavy.glb $A/$1_game.glb "${@:2}" 2>&1 | grep -E "tris|rror" | cut -c1-90; }
W="$*"; (j jet 14000 512; j bike 45000 1024; j city 34000 512 flat,block,cable,train,track,car) & (j slip 2500 512 crate,barrier; j mech 48000 1024 torso,head,arm,leg; j vesper 45000 1024) & (j bulwark 24000 512; j picket 13000 512; j anvil 20000 512; j kestrel 60000 1024; j corsair 45000 1024) & wait
