#!/usr/bin/env python3
"""Copy the selected Physics 25 cases from a VideoCaP work directory.

Run python3 tools/import-simulations.py /path/to/video-cap-v1/work
then verify-prompts.py --write, node tools/audit.mjs and node tools/bump.mjs. Only the four finished
MP4s, initial image, thumbnail and public task data belong on the website.
"""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys


ROOT = Path(__file__).resolve().parents[1]
ARMS = {"simulation": "solvers", "enhanced": "h3", "ours": "vcap", "original": "raw"}
# Zero-based frames for the thumbnails, chosen to make the motion visible.
PREVIEWS = {"F01": 93, "F02": 82, "F04": 108, "A01": 117, "A05": 99,
            "P04": 86, "M02": 43, "M04": 58, "T05": 123, "T01": 123}


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def validate(work, case):
    folder = work / "physics25/recolor/scene/inputs" / case
    task = read(folder / "task.json")
    seal = read(folder / "sealed.json")
    assert seal["condition"] == digest(folder / "task.json")
    assert seal["image"] == task["initial_sha256"] == digest(folder / "initial.png")
    files = {"initial.png": folder / "initial.png"}
    records = {}
    for label, arm in ARMS.items():
        result = work / "runs" / ("physics25-" + arm) / "results" / case
        records[label] = info = read(result / "summary.json")
        assert all(info[k] == task[k] for k in ("case", "seed", "initial_sha256", "instruction"))
        movie = result / "video_cap_final.mp4"
        assert digest(movie) == info["video_sha256"]
        files[label + ".mp4"] = movie
    enhanced, raw = records["enhanced"], records["original"]
    assert enhanced["h3_prompt_mode"] == "enhanced" and raw["h3_prompt_mode"] == "raw"
    pe = enhanced["prompt_enhancement"]
    assert pe["instruction"] == raw["prompt"] == task["instruction"]
    assert pe["model"] == pe["details"]["model"] == "gpt-6.3-astra"
    assert pe["mode"] == "enhanced" and pe["kind"] == "I2VA"
    assert pe["prompt"] == enhanced["prompt"] and pe["sha256"] == hashlib.sha256(pe["prompt"].encode()).hexdigest()
    assert records["ours"]["h3_stage1_pe"] == pe and records["ours"]["enhanced_prompt"] == pe["sha256"]
    pair = raw["comparison"]
    assert pair["raw"]["settings_sha256"] == pair["enhanced"]["settings_sha256"]
    assert records["ours"]["h3_sha256"] == enhanced["video_sha256"]
    assert records["ours"]["config_version"] == "v20.49"
    ref = records["simulation"]
    measures = ref["measurements"]
    assert measures["frames"] == task["num_frames"] == 124 and task["fps"] == 24
    # Only export the input and label information. Worker records contain
    # local paths, program traces and other fields that do not belong here.
    public = dict(case=case, prompt=task["instruction"], solver=ref["generator"],
                  width=task["width"], height=task["height"], frames=task["num_frames"],
                  fps=task["fps"], duration=measures["duration"], unit=measures["time_unit"],
                  panels=measures["panels"])
    return files, public


def main(work):
    selected = {}
    for key in PREVIEWS:
        folder, = (work / "physics25/recolor/scene/inputs").glob(key + "-*")
        selected[key] = validate(work, folder.name)
    data = {}
    for key, (files, public) in selected.items():
        dest = ROOT / "media/simulation" / key
        dest.mkdir(parents=True, exist_ok=True)
        for name, src in files.items():
            shutil.copyfile(src, dest / name)
        subprocess.run([
            "ffmpeg", "-v", "error", "-y", "-i", str(files["ours.mp4"]),
            "-vf", f"select=eq(n\\,{PREVIEWS[key]}),scale=480:264:force_original_aspect_ratio=decrease:force_divisible_by=2,"
                   "pad=480:264:(ow-iw)/2:(oh-ih)/2:color=0x080e18",
            "-frames:v", "1", "-q:v", "2", str(dest / "mini.jpg")
        ], check=True)
        public["sha256"] = {name: digest(dest / name) for name in [*files, "mini.jpg"]}
        data[key] = public
        print(key, public["case"], flush=True)
    (ROOT / "data/simulation.json").write_text(
        json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
