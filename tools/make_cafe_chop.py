#!/usr/bin/env python3
"""The sushi bar's sound (7 Dec 2026, Cam: "The sushi counter needs to have a cutting board sound currently it sizzles
as if it is on the stove"): ui/cafe/sfx/chop.ogg, a knife on a wooden cutting board. There was no recording on any of
the computers, so like brew.ogg this one is made, not recorded: six quick chops a little uneven in time and strength,
each a sharp tick of the blade, the board's hollow wooden knock and a soft thump underneath, 2.2 s with a fade like the
other cook sounds, cut the same way (peak -1 dB, mono Opus 64k). It plays once as the sushi is started.

A real recording beats it: put it at ~/Music/Neurocafe Chopping.<mp3|wav|...> and run
    python3 tools/cut_cafe_sounds.py chop
    python3 tools/make_cafe_chop.py [out.ogg]"""
import math, os, random, re, struct, subprocess, sys, wave

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ui", "cafe", "sfx", "chop.ogg")
RATE = 48000
LEN = 2.2
# (start s, strength): a steady rhythm with a human wobble, the last one a little firmer
CHOPS = [(0.05, 0.85), (0.36, 0.7), (0.66, 0.9), (0.95, 0.65), (1.27, 0.85), (1.60, 1.0)]


def chop(buf, start, amp, rnd):
    """One knife stroke: blade tick (bright noise, ~4 ms), board knock (two wood modes, ~70 ms), thump (~40 ms)."""
    i0 = int(start * RATE)
    f1, f2 = 900 * rnd.uniform(0.94, 1.06), 2300 * rnd.uniform(0.94, 1.06)
    lp = 0.0
    for n in range(int(0.18 * RATE)):
        t = n / RATE
        if i0 + n >= len(buf):
            break
        noise = rnd.uniform(-1, 1)
        tick = noise * math.exp(-t / 0.004) * 0.9
        lp += 0.25 * (noise - lp)  # a softer noise to excite the board
        knock = (math.sin(2 * math.pi * f1 * t) * 0.55 + math.sin(2 * math.pi * f2 * t) * 0.25) * math.exp(-t / 0.035) \
            + lp * math.exp(-t / 0.02) * 0.5
        thump = math.sin(2 * math.pi * 150 * t) * math.exp(-t / 0.04) * 0.6
        buf[i0 + n] += amp * (tick + knock + thump)


def run(args):
    return subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args], check=True, capture_output=True, text=True)


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else OUT
    rnd = random.Random(7)
    buf = [0.0] * int(LEN * RATE)
    for st, amp in CHOPS:
        chop(buf, st, amp, rnd)
    peak = max(abs(v) for v in buf) or 1
    raw = out + ".wav"
    with wave.open(raw, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
        w.writeframes(b"".join(struct.pack("<h", int(v / peak * 30000)) for v in buf))
    tmp = out + ".f.wav"
    run(["-i", raw, "-af", f"highpass=f=80,afade=t=out:st={LEN - 0.4:.2f}:d=0.4", tmp])
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", tmp, "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True)
    m = re.search(r"max_volume: (-?[\d.]+) dB", r.stderr)
    gain = -1.0 - (float(m.group(1)) if m else 0.0)
    run(["-i", tmp, "-af", f"volume={gain:.2f}dB", "-ac", "1", "-c:a", "libopus", "-b:a", "64k", out])
    os.remove(raw); os.remove(tmp)
    print("made", out)


if __name__ == "__main__":
    main()
