#!/usr/bin/env python3
"""Cuts a case's comparison clip with no circles drawn on it.

The clip is the two raw results side by side with a gap between them: baseline | gap | Code as Causality.
The page shows the left half of the file in one panel and the right half in the other.
The optional comparison.start_frame and the poster frame both use zero-based source frames.

Run:   python3 tools/plain-cut.py RAW_ROOT ID [ID ...]
       RAW_ROOT is a checkout of the dataset named in data/sources/cases.json (source.dataset).

It writes media/cut/<ID>-cmp.mp4 and <ID>-cmp.jpg and gives the case a new "rev" in data/cuts.json.
Afterwards set comparison.circles to false for the case in data/sources/cases.json and run
node tools/bump.mjs. A case whose record has no source.baseline (S03) needs its two raw files passed
as  ID=baseline.mp4,guided.mp4  in place of the bare ID.
"""
import hashlib
import json
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
GAP = "0xfbfdfa"   # never seen on the page: each panel crops to its own half


def probe(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries",
         "stream=width,height,r_frame_rate,nb_frames", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True).stdout.strip().split(",")
    return int(out[0]), int(out[1]), out[2], int(out[3])


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    raw = pathlib.Path(sys.argv[1])
    groups = json.loads((ROOT / "data/sources/cases.json").read_text())
    cases = {clip["id"]: clip for group in groups for clip in group["clips"]}
    cuts_file = ROOT / "data/cuts.json"
    cuts = json.loads(cuts_file.read_text())

    for arg in sys.argv[2:]:
        case_id, _, pair = arg.partition("=")
        case = cases[case_id]
        if pair:
            baseline, guided = pair.split(",")
        else:
            baseline, guided = raw / case["source"]["baseline"], raw / case["source"]["guided"]
        width, height, fps, count = probe(baseline)
        if probe(guided) != (width, height, fps, count):
            sys.exit(f"{case_id}: the two results differ in size, rate or length")

        # Trim the joined stream so both panels start on exactly the same frame.
        start = case["comparison"].get("start_frame", 0)
        if not 0 <= start < count:
            sys.exit(f"{case_id}: start_frame must be between 0 and {count - 1}")
        trim = f",trim=start_frame={start},setpts=PTS-STARTPTS" if start else ""

        # The page lays a comparison out as 584 + 36 + 584, so the gap is 36/584 of one panel.
        gap = 2 * round(width * 36 / 584 / 2)
        num, _, den = fps.partition("/")
        two_seconds = round(2 * int(num) / int(den or 1))
        clip = ROOT / f"media/cut/{case_id}-cmp.mp4"
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", str(baseline), "-i", str(guided),
             "-f", "lavfi", "-i", f"color={GAP}:s={gap}x{height}:r={fps}",
             "-filter_complex",
             f"[0:v]setsar=1[a];[1:v]setsar=1[c];[2:v]setsar=1[m];[a][m][c]hstack=3:shortest=1{trim}[v]",
             "-map", "[v]", "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
             "-g", str(two_seconds), "-keyint_min", str(two_seconds), "-sc_threshold", "0", "-r", fps,
             "-movflags", "+faststart", "-map_metadata", "-1", str(clip)], check=True)

        # The poster is the frame the case was chosen for.
        frame = max(0, min(case["comparison"]["frame"], count - 1) - start)
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", str(clip), "-vf", f"select=eq(n\\,{frame})", "-frames:v", "1",
             "-q:v", "1", "-qmin", "1", "-pix_fmt", "yuvj420p", str(clip.with_suffix(".jpg"))], check=True)

        cuts[case_id]["cmp"] = {"w": 1204, "h": round(584 * height / width, 3)}
        cuts[case_id]["rev"] = hashlib.sha256(clip.read_bytes()).hexdigest()[:16]
        print(f"{case_id}: {2 * width + gap}x{height}, {count - start} frames, poster at frame {frame}")

    cuts_file.write_text(json.dumps(cuts, indent=2) + "\n")


if __name__ == "__main__":
    main()
