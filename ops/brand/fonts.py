"""Installs the stencil of the site for cairo, under a name of its own (UGCat), weight 800.
usage: python3 fonts.py   (needs: fonttools, brotli)"""
import os, subprocess
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
here = os.path.dirname(os.path.abspath(__file__)); src = os.path.join(here, "..", "..", "assets", "fonts", "stick-no-bills-latin-wght-normal.woff2")
f = instantiateVariableFont(TTFont(src), {"wght": 800}); f.flavor = None
for n in f["name"].names:
    if n.nameID in (1, 3, 4, 6, 16): n.string = "UGCat"
    elif n.nameID in (2, 17): n.string = "Regular"
out = os.path.expanduser("~/.fonts"); os.makedirs(out, exist_ok=True); f.save(os.path.join(out, "UGCat.ttf")); subprocess.run(["fc-cache", "-f", out]); print("UGCat installed in", out)
