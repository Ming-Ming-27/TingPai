"""Fetch the public reference playlist locally. No cookies or credentials required by this script."""
from argparse import ArgumentParser
import json
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
BV = "BV1rrCezsEw1"

def main():
    parser = ArgumentParser(description="Download the TingPai reference parts locally with yt-dlp")
    parser.add_argument("--out", type=Path, default=ROOT / "recordings")
    parser.add_argument("--video", action="store_true", help="save MP4 video with audio instead of M4A")
    parser.add_argument("--pages", type=int, nargs="+", choices=range(1,9), default=list(range(1,9)))
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    catalog = json.loads((ROOT / "data/reference.json").read_text(encoding="utf-8"))
    if catalog["bvid"] != BV or [p["page"] for p in catalog["parts"]] != list(range(1,9)):
        raise SystemExit("Check source ID and part order")
    if args.video and not args.dry_run and not shutil.which("ffmpeg"):
        raise SystemExit("Please install FFmpeg first to merge video and audio.")
    if not args.dry_run:
        args.out.mkdir(parents=True, exist_ok=True)
    for page in dict.fromkeys(args.pages):
        print("P%d: %s" % (page, catalog["parts"][page-1]["part"]), flush=True)
        exe = shutil.which("yt-dlp")
        runner = [exe] if exe else [sys.executable, "-m", "yt_dlp"]
        command = runner + ["--ignore-config", "--no-playlist",
                   "--no-overwrites", "--no-cache-dir", "--retries", "1", "--no-mtime",
                   "-o", str(args.out / ("P%d.%%(ext)s" % page))]
        if args.video:
            command += ["-f", "bv[ext=mp4]+ba[ext=m4a]/b[ext=mp4]", "--merge-output-format", "mp4"]
        else:
            command += ["-f", "ba[ext=m4a]"]
        command += ["--", "https://www.bilibili.com/video/%s/?p=%d" % (BV, page)]
        if args.dry_run:
            print(subprocess.list2cmdline(command))
        else:
            result = subprocess.run(command, check=False)
            if result.returncode:
                raise SystemExit("Stopped at P%d. Check availability before resuming." % page)

if __name__ == "__main__":
    main()
