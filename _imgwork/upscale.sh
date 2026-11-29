#!/bin/bash
# upscale.sh <имя> — raw/<имя>.png → ×2 Real-ESRGAN (x2plus) → up/<имя>.png
set -e; cd "$(dirname "$0")"; mkdir -p up; n="$1"
[ -s "up/$n.png" ] && exit 0
U=$(~/fal-tools/fal_upload.sh "raw/$n.png" image/png)
echo "{\"image_url\":\"$U\",\"scale\":2,\"model\":\"RealESRGAN_x2plus\",\"output_format\":\"png\"}" > "up/$n.req.json"
~/fal-tools/fal_img.sh fal-ai/esrgan "up/$n.req.json" "up/$n.r" >/dev/null 2>&1 || true
url=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['image']['url'])" "up/$n.r.json")
curl -sL "$url" -o "up/$n.png.tmp" && mv "up/$n.png.tmp" "up/$n.png" && echo "OK $n"
