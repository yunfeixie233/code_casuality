#!/usr/bin/env python3
"""Verify the gallery against the local Code as Causal dataset and Video CaP runs.

Use the Video CaP environment. Only --write updates the public digests and cache
revisions. Never publish raw run summaries, worker paths, prompts or traces.
"""
import argparse
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import sys
import tarfile

import av
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
PROOF = DATA / "sources/prompts.json"
MODEL = "gpt-6.3-astra"
KINDS = {"t2v": ("T2VA", "fl2va_t2v"), "i2v": ("I2VA", "fl2va_i2v"), "v2v": ("Ref2VA", "ref2va")}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def digest(data):
    return sha256(data).hexdigest()


def cut_digest(key):
    content = sha256()
    for path in sorted((ROOT / "media/cut").glob(f"{key}-*")):
        content.update(path.read_bytes())
    return content.hexdigest()


def files_for(rows, dataset, runs):
    """Read each large trajectory archive once. No files are extracted to disk."""
    wanted = defaultdict(dict)
    records = defaultdict(dict)
    for key, row in rows.items():
        source = row["source"]
        case = row["case"]
        if "paired_run" in source:
            # The dataset stores this first-stage prompt with the guided run.
            # Verify both movies against the archived Studio pair.
            require(row["mode"] == "i2v" and source["dataset"] == "Hongyang-Du/code_as_causal",
                    f"{key}: expected an image-to-video pair")
            directory = runs.parent / "vcap_registry/versions" / source["paired_run"] / "results" / case
            pair = records[key]
            pair["studio"] = directory
            pair["baseline"] = dataset / source["baseline"]
            pair["guided"] = dataset / source["guided"]
            summary = dataset / source["summary"]
            require(pair["baseline"].stem == case and pair["guided"].parent.name == case
                    and summary == pair["guided"].with_name("summary.json"), f"{key}: wrong pair paths")
            pair["guided", "summary.json"] = summary.read_bytes()
            pair["guided", "edit_video.py"] = (directory / "edit_video.py").read_bytes()
            continue
        for side, names in (("baseline", ["summary.json", "prompt.txt"]),
                            ("guided", ["summary.json", "edit_video.py"])):
            path = Path(source[side])
            if "dataset" in source:
                require(path.stem == case and path.parts[0] == row["benchmark"], f"{key} has the wrong {side} path")
                archive = dataset / "trajectories" / path.parts[1] / f"{row['benchmark']}_trajectories.tar.gz"
                if side == "guided":
                    require(archive == dataset / source["trajectory"], f"{key} has the wrong trajectory")
                movie = "minimax_h3_final.mp4" if side == "baseline" else "video_cap_final.mp4"
                for name in [*names, movie]:
                    wanted[archive][case, name] = (key, side)
                records[key][side] = dataset / path
            else:
                require(path.parent.name == case, f"{key} has the wrong run directory")
                records[key][side] = runs / path
                for name in names:
                    records[key][side, name] = (runs / path.parent / name).read_bytes()
    for archive, needed in wanted.items():
        print(f"Checking {archive.parent.name}/{archive.name}", flush=True)
        with tarfile.open(archive, mode="r|gz", bufsize=1 << 20) as tar:
            for member in tar:
                case, _, name = member.name.partition("/")
                if member.isfile() and (case, name) in needed:
                    key, side = needed.pop((case, name))
                    content = tar.extractfile(member).read()
                    if name.endswith(".mp4"):
                        require(digest(content) == digest(records[key][side].read_bytes()),
                                f"{key} {side} differs from the archived output")
                    else:
                        records[key][side, name] = content
                    if not needed:
                        break
        require(not needed, f"Missing records in {archive.name}: {needed}")
    return records


def check_pe(pe, kind, h3):
    require(pe["mode"] == "enhanced" and pe["kind"] == kind, "Wrong H3 prompt mode")
    require(pe["model"] == pe["details"]["model"] == MODEL, "Wrong prompt author")
    require(pe["revision"] == h3.REV, "Wrong H3 writing guide")
    inputs = {k: v for k, v in pe.items() if k not in {"key", "prompt", "sha256", "details"}}
    require(digest(json.dumps(inputs, sort_keys=True).encode()) == pe["key"], "Wrong PE cache key")
    prompt = h3.validate(pe["prompt"], kind, pe["media"], pe["frames"] / 24)
    require(prompt != pe["instruction"] and digest(prompt.encode()) == pe["sha256"], "Wrong prompt digest")
    return pe["sha256"]


def render_prompts(render, h3):
    # A second pass includes a copy of its final render at the top level.
    if render.get("skipped_untouched_window"):
        return
    if "turn1" in render:
        for turn in ("turn1", "turn2"):
            yield from render_prompts(render[turn], h3)
    elif "windows" in render:
        for window in render["windows"]:
            yield from render_prompts(window, h3)
    else:
        prompts = render["prompt_enhancement"]
        require("target" in prompts, "Missing active render prompt")
        yield {k: check_pe(p, "T2VA", h3) for k, p in prompts.items()}


def check_conditioning(key, row, base, project, video_io):
    """Rebuild the renderer's actual cache name from the prompt and original input."""
    from benchmarks.common import minimax_h3 as runner

    render, pe = base["render"], base["prompt_enhancement"]
    if pe["kind"] == "Ref2VA":
        require(render["prompt_enhancement"] == pe, "The reference render used another prompt")
        return
    settings = dict(prompt=pe["prompt"], width=pe["width"], height=pe["height"],
                    target_frames=pe["frames"], seed=base["seed"], steps=render["steps"],
                    fl2va_unet=render["unet"])
    if pe["kind"] == "I2VA":
        path = (ROOT / "media/simulation" / key[4:] / "initial.png" if key.startswith("sim-")
                else project / row["source"]["input"])
        image = runner._extract_cond_frame_rgb({"cond_image_path": path}, pe["width"], pe["height"])
        require(video_io.rgb_hash(image) == pe["media"]["<Picture 1>"][1], "Wrong first frame")
        expected = runner.i2v_rollout_cache_path(cond_frame_rgb=image, **settings)
    else:
        expected = runner.t2v_rollout_cache_path(**settings)
    require(expected.name == Path(render["cache_mp4"]).name, "H3 cache does not match the enhanced prompt")


def frames(path, start=0):
    with av.open(str(path)) as container:
        stream = container.streams.video[0]
        stream.codec_context.thread_count = 1
        for i, frame in enumerate(container.decode(stream)):
            if i >= start:
                yield frame


def luma(frame):
    plane = frame.planes[0]
    return np.frombuffer(plane, np.uint8).reshape(frame.height, plane.line_size)[:, :frame.width]


def check_cut(key, row, files, pe, project, video_io):
    """Check alignment and both panels before signing a re-encoded web cut."""
    source, comparison = row["source"], row["comparison"]
    width, height, count = (source[k] for k in ("width", "height", "frames"))
    start = comparison.get("start_frame", 0)
    require(start <= comparison["frame"] < count, "Poster is outside the comparison")
    folder = ROOT / "media/cut"
    tracks = (frames(folder / f"{key}-cmp.mp4"), frames(files["baseline"], start), frames(files["guided"], start))
    # The only overlays in the gallery are the existing small locator circles.
    limit = 5 if comparison["circles"] else 3
    seen = 0
    for i, (pair, left, right) in enumerate(zip(*tracks, strict=True)):
        seen += 1
        if i == 0:
            offset = left.time
        require(abs(pair.time - i / source["fps"]) < .0001 and left.time == right.time
                and abs(left.time - offset - pair.time) < .0001, f"Time mismatch at frame {i}")
        pixels = luma(pair)
        require(pair.height == height and pair.width == 2 * width + 2 * round(width * 18 / 584),
                "Incorrect comparison dimensions")
        for side, original, crop in (("H3", left, pixels[:, :width]), ("guided", right, pixels[:, -width:])):
            require(cv2.mean(cv2.absdiff(luma(original), crop))[0] < limit, f"Wrong {side} frame {i}")
    require(seen == count - start, "Incorrect duration")
    if row["mode"] == "v2v":
        rgb = video_io.load_source_rgb(project / source["input"], 0, count, width, height)
        require(video_io.rgb_hash(rgb) == pe["media"]["<Video 1>"][1], "Wrong reference video")
        for i, (original, shown) in enumerate(zip(rgb, frames(folder / f"{key}-src.mp4"), strict=True)):
            diff = cv2.absdiff(original, shown.to_ndarray(format="rgb24"))
            require(abs(shown.time - i / source["fps"]) < .0001 and np.mean(cv2.mean(diff)[:3]) < 6,
                    f"Wrong input frame {i}")


def check_standalone(key, row, files, project, h3, video_io, guided):
    base = json.loads(files["baseline", "summary.json"])
    pe = base["prompt_enhancement"]
    kind, mode = KINDS[row["mode"]]
    require(base["case"] == guided["case"] == row["case"], "Different tasks")
    require(base["generator"] == "minimax_h3" and base["h3_mode"] == base["render"]["mode"] == mode,
            "Wrong H3 generator or conditioning")
    require(base["seed"] == base["render"]["seed"], "Wrong H3 seed")
    require(base["h3_prompt_mode"] == guided["h3_prompt_mode"] == "enhanced", "Raw baseline")
    require(base["h3_pe_revision"] == guided["h3_pe_revision"] == h3.REV, "Different PE revisions")
    require(pe == guided["h3_stage1_pe"] and not guided.get("stage2_retained_h3_rollout"), "Unpaired render")
    require(pe["instruction"] in base["instruction"] or base["instruction"] in pe["instruction"], "Wrong task")
    require(files["baseline", "prompt.txt"].decode().strip() == pe["prompt"], "Saved prompt differs from PE")
    check_pe(pe, kind, h3)
    check_conditioning(key, row, base, project, video_io)
    for field in ("width", "height", "frames"):
        require(pe[field] == row["source"][field] == base["num_frames" if field == "frames" else field],
                f"Wrong {field}")
    require(digest(files["baseline"].read_bytes()) == base["sha256"], "Wrong H3 output")
    return base["seed"]


def check_studio_pair(key, row, files, project, h3, video_io, guided):
    """Verify a saved H3 pair for which there is no standalone baseline summary."""
    from benchmarks.common import minimax_h3 as runner

    directory = files["studio"]
    record = read(directory / "summary.json")
    source = row["source"]
    require(record["case"] == guided["case"] == row["case"] and guided["generator"] == "vcap",
            f"{key}: different paired tasks")
    for field in ("h3_stage1_pe", "h3_prompt_mode", "h3_pe_revision", "receipt", "render"):
        require(record[field] == guided[field], f"Studio and dataset disagree on {field}")
    require(guided["h3_prompt_mode"] == "enhanced" and guided["h3_pe_revision"] == h3.REV
            and not guided.get("stage2_retained_h3_rollout"), "Expected an enhanced pair")
    pe = guided["h3_stage1_pe"]
    check_pe(pe, "I2VA", h3)
    task = (project / source["input"]).with_name("prompt.txt").read_text().strip()
    require(task == pe["instruction"] and task in record["instruction"] and task in guided["instruction"],
            "Different paired instructions")
    require(all(source[k] == pe[k] for k in ("width", "height", "frames")), "Wrong video geometry")
    image = runner._extract_cond_frame_rgb({"cond_image_path": project / source["input"]},
                                           pe["width"], pe["height"])
    require(pe["media"] == {"<Picture 1>": [list(image.shape), video_io.rgb_hash(image)]},
            "Wrong first frame for paired run")
    for side, name in (("baseline", "ref2va_edit.mp4"), ("guided", "video_cap_final.mp4")):
        require(files[side].read_bytes() == (directory / name).read_bytes(), f"Unmatched {side} video")
    decision = guided["post_render_critic"]
    require(decision["applied"] and decision["decision"]["code"].encode() == files["guided", "edit_video.py"],
            "Displayed program differs from the final edit")
    seed = guided["render"]["seed"]
    require(row["case"].endswith(f"_seed{seed}"), "Unexpected pair seed")
    return seed


def verify(key, row, files, project, h3, video_io):
    guided = json.loads(files["guided", "summary.json"])
    check = check_studio_pair if "studio" in files else check_standalone
    seed = check(key, row, files, project, h3, video_io, guided)
    pe = guided["h3_stage1_pe"]
    kind = KINDS[row["mode"]][0]
    renders = list(render_prompts(guided["render"], h3))
    require(renders, "No guided render")
    left, right = (digest(files[side].read_bytes()) for side in ("baseline", "guided"))
    require(left != right, "Duplicate sides")
    code = files["guided", "edit_video.py"]
    require(digest(code) == guided["receipt"]["code_sha256"], "Wrong program")
    proof = dict(case=row["case"], mode=pe["mode"], kind=kind, model=pe["model"], seed=seed,
                 key=pe["key"], prompt_sha256=pe["sha256"], baseline_sha256=left, guided_sha256=right,
                 program_sha256=digest(code), renders=renders)
    if "studio" in files:
        proof["paired_run"] = row["source"]["paired_run"]
    if pe["media"]:
        proof["input_rgb_sha256"] = next(iter(pe["media"].values()))[1]
    if key.startswith("sim-"):
        base = json.loads(files["baseline", "summary.json"])
        media = row["sha256"]
        require(guided["enhanced_prompt"] == pe["sha256"] and
                guided["source_rgb"] == video_io.rgb_hash(video_io.decode_video_rgb(files["baseline"])),
                "Simulation used a different baseline")
        require(left == media["enhanced.mp4"] == guided["h3_sha256"]
                and right == media["ours.mp4"] == guided["video_sha256"], "Wrong simulation pair")
        require(row["prompt"] == pe["instruction"] and media["initial.png"] == base["initial_sha256"],
                "Wrong simulation input")
    else:
        if row["source"].get("collection") == "Video CaP Studio":
            authored = read(files["guided"].parent / "authored_bundle.json")
            expected = (proof["input_rgb_sha256"] if kind == "Ref2VA" else
                        video_io.rgb_hash(video_io.decode_video_rgb(files["baseline"])))
            require(authored["case"] == row["case"] and authored["source_sha256"] == expected,
                    "Wrong video in the coding agent's input")
        check_cut(key, row, files, pe, project, video_io)
        lines = code.decode().splitlines()
        proof["lines"] = {str(i): lines[i - 1].strip() for i in row["program"]["lines"]}
        proof["cut_sha256"] = cut_digest(key)
    return proof


def main():
    cv2.setNumThreads(1)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", type=Path)
    parser.add_argument("project", type=Path)
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    sys.path[:0] = [str(args.project.resolve() / "src"), str(args.project.resolve())]
    from vcap import h3_pe, video_io
    for name in h3_pe.FILES:
        h3_pe.guide(name)
    rows = {r["id"]: r for group in read(DATA / "sources/cases.json") for r in group["clips"]}
    for key, task in read(DATA / "simulation.json").items():
        case = task["case"]
        source = dict(width=task["width"], height=task["height"], frames=task["frames"],
                      baseline=f"physics25-h3/results/{case}/minimax_h3_final.mp4",
                      guided=f"physics25-vcap/results/{case}/video_cap_final.mp4")
        rows["sim-" + key] = dict(task, mode="i2v", source=source)
    require(len({r["case"] for r in rows.values()}) == len(rows), "Duplicate case in gallery")
    cuts = read(DATA / "cuts.json")

    # Archived cuts have a media digest but no verified pair of prompt records.
    archived = read(PROOF).get("archived", {}) if PROOF.is_file() else {}
    for key, record in archived.items():
        require(key in cuts and key in rows and rows[key]["case"] == record["case"],
                f"Wrong archived case for {key}")
        media_hash = cut_digest(key)
        require(media_hash == record["cut_sha256"] and cuts[key]["rev"] == media_hash[:16],
                f"Archived media changed for {key}")
        del rows[key]

    files = files_for(rows, args.dataset, args.project / "work/runs")
    proofs = {}
    for key, row in rows.items():
        print(f"Verifying {key} {row['case']}", flush=True)
        proofs[key] = proof = verify(key, row, files[key], args.project, h3_pe, video_io)
        if "cut_sha256" in proof:
            cuts[key]["rev"] = proof["cut_sha256"][:16]
    result = dict(revision=h3_pe.REV, cases=proofs)
    if archived:
        result["archived"] = archived
    if args.write:
        for path, data in [(PROOF, result), (DATA / "cuts.json", cuts)]:
            path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    else:
        require(result == read(PROOF) and cuts == read(DATA / "cuts.json"), "Published digests are stale")
    print(f"Verified {len(proofs)} pairs with {MODEL}", dict(Counter(p["kind"] for p in proofs.values())))


if __name__ == "__main__":
    main()
