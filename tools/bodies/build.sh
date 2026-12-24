#!/bin/bash
# bash tools/bodies/build.sh <สคริปต์.py> <ชิ้น...>  สร้างหลายชิ้นพร้อมกัน
cd "$(dirname "$0")"; B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; O="$(cygpath -m "$PWD/../../public/models/people")"; S=$1; shift
for x in "$@"; do timeout 170 "$B" --background --factory-startup --python-exit-code 1 --python $S -- "$O" $x 2>&1 | grep -E "BUILT|Error|File \"D|line [0-9]+, in" & 
  while [ $(jobs -r | wc -l) -ge 5 ]; do sleep .3; done; done; wait
