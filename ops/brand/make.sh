#!/bin/bash
# Makes every picture of the building again. About an hour and a half on two processor cores.
# needs: Python 3 with bpy (Blender as a module), numpy, opencv-python-headless, cairocffi, Pillow, fonttools, brotli
set -e
cd "$(dirname "$0")"; mkdir -p work
python3 fonts.py; python3 textures.py
for k in news bands radio charts office; do
  python3 room.py $k work/$k.png 1220 978 34;           python3 room.py $k work/$k-dim.png 840 673 22 gelap
  python3 room.py $k work/$k-wide.png 1680 840 34 pc;   python3 room.py $k work/$k-wide-dim.png 1120 560 20 pc gelap
done
for k in news bands radio charts menu; do python3 button.py $k mati work/btn-$k-mati.png 200 40; python3 button.py $k nyala work/btn-$k-nyala.png 200 40; done
python3 button.py merek nyala work/merek.png 1000 48; python3 room.py merek work/og.png 1200 630 44 pc
python3 export.py
