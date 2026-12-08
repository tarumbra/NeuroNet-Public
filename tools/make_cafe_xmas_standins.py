#!/usr/bin/env python3
"""Christmas's dishes, pictured till Sheet 58 is painted (Q22, Christmas Drop 1, 8 Dec 2026): each new dish borrows a
close existing dish's cooking, served and burnt pictures, saved under the Christmas dish's own names, so the painted
ones drop straight in when tools/cut_cafe_art.py cuts Sheet 58 (it writes over these). A picture that's there already
(painted) is left alone. Adds them to ui/cafe/art/manifest.js.

    python3 tools/make_cafe_xmas_standins.py
"""
import json
import os
import shutil

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "ui", "cafe", "art")
# Christmas dish -> the dish it borrows from till it's painted
STAND_IN = {
    "mincepies": "custardtart", "gingerbreadmen": "honeycake", "maplepotatoes": "bakedpotato", "pavlova": "strawberrycream",
    "yulelog": "carrotcake", "stickydate": "pumpkinpie", "xmaspudding": "berrytart", "xmasroast": "roastchicken",
    "roastturkey": "smokedturkey", "eggnog": "latte", "mulledcider": "chamomiletea", "prawncocktail": "tandooriprawns",
    "candycaneshake": "strawshake", "gingerbreadshake": "caramelshake", "whitexmasshake": "vanillamalt", "puddingshake": "chocshake",
}


def main():
    man_path = os.path.join(OUT, "manifest.js")
    text = open(man_path, encoding="utf-8").read()
    head, rest = text.split("window.CafeArtFiles = ", 1)
    files_json, tail = rest.split(";\n", 1)
    sizes = json.loads(files_json)
    made = 0
    for new, old in STAND_IN.items():
        for kind in ("cook", "dish", "burnt"):
            src, dst = f"{kind}-{old}", f"{kind}-{new}"
            if os.path.exists(os.path.join(OUT, dst + ".webp")):
                continue
            shutil.copyfile(os.path.join(OUT, src + ".webp"), os.path.join(OUT, dst + ".webp"))
            sizes[dst] = sizes[src]
            made += 1
    with open(man_path, "w", encoding="utf-8") as fh:
        fh.write(head + "window.CafeArtFiles = " + json.dumps(dict(sorted(sizes.items())), separators=(",", ":")) + ";\n" + tail)
    print(f"{made} stand-in pictures")


if __name__ == "__main__":
    main()
