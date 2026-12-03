#!/bin/bash
# usage: fetch.sh kind  (b|g) ; tiles 4x4 over study bbox
OP=https://maps.mail.ru/osm/tools/overpass/api/interpreter
S=24.680; W=46.620; N=24.785; E=46.750
kind=$1; n=4
for i in $(seq 0 $((n-1))); do for j in $(seq 0 $((n-1))); do
 s=$(python3 -c "print(round($S+($N-$S)*$i/$n,5))"); nn=$(python3 -c "print(round($S+($N-$S)*($i+1)/$n,5))")
 w=$(python3 -c "print(round($W+($E-$W)*$j/$n,5))"); e=$(python3 -c "print(round($W+($E-$W)*($j+1)/$n,5))")
 f=${kind}_${i}_${j}.json
 if [ -s $f ] && head -c 20 $f | grep -q '{'; then continue; fi
 if [ $kind = b ]; then Q="[out:json][timeout:180][bbox:$s,$w,$nn,$e];(way[building];rel[building];way[\"building:part\"];rel[\"building:part\"];);out tags geom qt;"
 else Q="[out:json][timeout:180][bbox:$s,$w,$nn,$e];(way[highway];way[railway];nwr[leisure];nwr[landuse];nwr[natural];nwr[water];nwr[waterway];nwr[amenity=parking];);out tags geom qt;"; fi
 for try in 1 2 3; do
  curl -s --max-time 240 $OP --data-urlencode "data=$Q" -o $f
  head -c 20 $f | grep -q '{' && break; sleep 5
 done
 echo "$f $(stat -c%s $f) $(head -c 20 $f | grep -q '{' && echo ok || echo FAIL)"
done; done
