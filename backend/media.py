"""Bounded media processing for the self-hosted Studio workspace."""
import asyncio
import json
import math
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

router = APIRouter(prefix="/api")
FPS = 30
WIDTH, HEIGHT = 1080, 1920
MAX_BYTES = 256 * 1024 * 1024
# Interpret uploads as media containers and disallow network/playlist demuxers.
DEMUXERS = "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,wav,mp3,aac,flac,ogg,aiff,png_pipe,jpeg_pipe,webp_pipe,gif"
LOCAL_INPUT = ("-protocol_whitelist", "file", "-format_whitelist", DEMUXERS)
MEDIA_SLOTS = asyncio.Semaphore(2)


def run(*args, timeout=180):
    try:
        result = subprocess.run(args, capture_output=True, text=True, timeout=timeout)
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise ValueError("Media processing unavailable or timed out") from exc
    if result.returncode:
        raise ValueError("Media processing failed. Check the input formats and available encoders.")
    return result.stdout or result.stderr


def probe(path):
    return json.loads(run("ffprobe", "-v", "error", *LOCAL_INPUT, "-show_streams", "-show_format", "-of", "json", str(path)))


def ffmpeg(*args, level="error"):
    return run("ffmpeg", "-nostdin", "-hide_banner", "-y", "-v", level,
               "-filter_threads", "2", "-filter_complex_threads", "2", *map(str, args))


def inspect(path):
    metadata = probe(path)
    video = next((s for s in metadata["streams"] if s["codec_type"] == "video"), {})
    audio = next((s for s in metadata["streams"] if s["codec_type"] == "audio"), {})
    log = ffmpeg("-xerror", *LOCAL_INPUT, "-i", path, "-map", "0:v:0?", "-map", "0:a:0?",
                 * (["-vf", "blackdetect=d=0.25,cropdetect,freezedetect=n=-55dB:d=0.75"] if video else []),
                 * (["-af", "volumedetect"] if audio else []), "-f", "null", "-", level="info")
    peaks = re.findall(r"max_volume: ([-\d.]+) dB", log)
    crop = re.findall(r"crop=(\d+:\d+:\d+:\d+)", log)
    return {
        "width": video.get("width"), "height": video.get("height"),
        "aspect": video.get("display_aspect_ratio"), "frameRate": video.get("avg_frame_rate"),
        "videoCodec": video.get("codec_name"), "audioCodec": audio.get("codec_name"),
        "duration": float(metadata["format"]["duration"]) if "duration" in metadata["format"] else None,
        "videoStart": video.get("start_time"), "audioStart": audio.get("start_time"),
        "peakDbfs": float(peaks[-1]) if peaks else None,
        "blackIntervals": re.findall(r"black_start:(\S+) black_end:(\S+)", log),
        "detectedCrop": crop[-1] if crop else None, "decoded": True,
        "freezeStarts": re.findall(r"freeze_start: (\S+)", log)[:50],
    }


def number(value, low, high):
    value = float(value)
    if not math.isfinite(value) or not low <= value <= high:
        raise ValueError("A timeline value is outside the supported range")
    return value


def ass_time(seconds):
    ticks = round(seconds * 100)
    minutes, remainder = divmod(ticks, 6000)
    return f"{minutes // 60}:{minutes % 60:02}:{remainder // 100:02}.{remainder % 100:02}"


def color(value):
    if not isinstance(value, str) or not re.fullmatch(r"#[0-9a-fA-F]{6}", value):
        raise ValueError("Invalid scene color")
    return value[1:]


def subtitles(path, scenes, captions):
    lines = [
        "[Script Info]", "ScriptType: v4.00+", "PlayResX: 1080", "PlayResY: 1920", "WrapStyle: 0",
        "[V4+ Styles]",
        "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding",
        "Style: Caption,Liberation Sans,80,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,2,3,5,50,50,0,1",
        "[Events]", "Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text",
    ]
    for start, end, scene in scenes:
        mode = captions.get("mode")
        words = captions.get("words", [])
        entries = [(start, end, scene.get("text", ""))]
        if mode in ("word", "phrase") and words:
            offset = number(captions.get("offset", 0), -600, 600)
            entries = []
            for index, word in enumerate(words):
                begin = max(start, number(word["start"], 0, 600) + offset)
                finish = min(end, number(word["end"], 0, 600) + offset)
                group = words[index // 3 * 3:index // 3 * 3 + 3]
                message = word["text"] if mode == "word" else " ".join(w["text"] for w in group)
                if finish > begin:
                    entries.append((begin, finish, message))
        size = round(number(scene.get("fontSize", 25), 8, 100) * 4)
        x = round(number(scene.get("x", 50), 0, 100) / 100 * WIDTH)
        y = round(number(scene.get("y", 65), 0, 100) / 100 * HEIGHT)
        width = round(number(scene.get("textWidth", 85), 10, 100) / 100 * WIDTH)
        margin = max(1, (WIDTH - width) // 2)
        align = scene.get("align")
        anchor = {"left": 4, "right": 6}.get(align, 5)
        x += {"left": -width // 2, "right": width // 2}.get(align, 0)
        rgb = color(scene.get("textColor", "#ffffff"))
        bgr = rgb[4:6] + rgb[2:4] + rgb[:2]
        bold = int(number(scene.get("textWeight", 800), 100, 900) >= 600)
        for begin, finish, message in entries:
            if not message or ass_time(begin) == ass_time(finish):
                continue
            # Full-width forms prevent subtitle override and escape injection.
            message = str(message)[:4000].translate(str.maketrans({"\\": "＼", "{": "｛", "}": "｝"}))
            message = message.replace("\r", "").replace("\n", r"\N")
            tags = rf"{{\an{anchor}\pos({x},{y})\fs{size}\b{bold}\c&H{bgr}&}}"
            lines.append(f"Dialogue: 0,{ass_time(begin)},{ass_time(finish)},Caption,,{margin},{margin},0,,{tags}{message}")
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


async def inputs(request, directory):
    form = await request.form(max_files=70, max_fields=4, max_part_size=1024 * 1024)
    try:
        manifest = json.loads(form.get("manifest", "{}"))
        if not isinstance(manifest, dict):
            raise ValueError("Expected a media manifest")
        paths, size = {}, 0
        for key, upload in form.multi_items():
            if key == "manifest":
                continue
            if not re.fullmatch(r"(?:visual\d+|audio\d+|file)", key) or key in paths or not hasattr(upload, "read"):
                raise ValueError("Invalid media field")
            path = directory / key
            with path.open("wb") as output:
                while chunk := await upload.read(1024 * 1024):
                    size += len(chunk)
                    if size > MAX_BYTES:
                        raise ValueError("Media exceeds the 256 MiB processing limit")
                    output.write(chunk)
            paths[key] = path
        return manifest, paths
    finally:
        await form.close()


def render(directory, project, assets):
    scenes = project["scenes"]
    if not isinstance(scenes, list) or not 1 <= len(scenes) <= 60:
        raise ValueError("Export supports 1–60 scenes")
    ordered, frame = [], 0
    sources = []
    for index, scene in enumerate(scenes):
        count = round(number(scene["duration"], 0.5, 120) * FPS)
        if frame + count > 180 * FPS:
            raise ValueError("Export supports up to 180 seconds")
        duration = count / FPS
        ordered.append((frame / FPS, (frame + count) / FPS, scene))
        frame += count
        media = assets.get(scene.get("asset"))
        kind = scene.get("mediaType")
        upscaled = None
        if kind in ("video", "image"):
            if media is None:
                raise ValueError("A scene asset is missing")
            metadata = probe(media)
            stream = next(s for s in metadata["streams"] if s["codec_type"] == "video")
            base = number(scene.get("zoom", 100), 100, 220) / 100
            motion = scene.get("motion43") or {}
            intensity = number(motion.get("intensity", 0), 0, 12) / 100
            mode = motion.get("mode")
            peak_zoom = base * (1 + intensity if mode in ("in", "out") else 1)
            upscaled = min(stream["width"] / WIDTH, stream["height"] / HEIGHT) < peak_zoom
            offset = number(scene.get("sourceStart", 0), 0, 36000)
            source_duration = float(stream.get("duration") or metadata["format"].get("duration") or 0)
            seek = offset % source_duration if source_duration > 0 else offset
            options = [*LOCAL_INPUT, "-i", media]
            if kind == "video":
                options = ["-stream_loop", "-1", "-ss", str(seek), *options]
            progress = f"min(1,on/{count})"
            eased = f"({progress})*({progress})*(3-2*({progress}))"
            factor = eased if mode == "in" else f"1-({eased})" if mode == "out" else "0"
            filters = [
                "scale=1440:2560:force_original_aspect_ratio=increase:force_divisible_by=2",
                "crop=1440:2560", "setsar=1",
            ]
            if kind == "video":
                filters.append(f"fps={FPS}")
            filters.append(f"zoompan=z='{base}*(1+{intensity}*({factor}))':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={1 if kind == 'video' else count}:s={WIDTH}x{HEIGHT}:fps={FPS}")
        else:
            options = ["-f", "lavfi", "-i", f"color=c=0x{color(scene.get('bg', '#181827'))}:s={WIDTH}x{HEIGHT}:r={FPS}"]
            filters = []
        if scene.get("fade"):
            fade = min(count // 2, 9)
            filters.extend([f"fade=in:s=0:n={fade}", f"fade=out:s={count-fade}:n={fade}"])
        filters.append("format=yuv420p")
        ffmpeg(*options, "-vf", ",".join(filters), "-frames:v", count, "-an", "-c:v", "libx264",
               "-threads", 3, "-preset", "ultrafast", directory / f"segment{index}.mp4")
        sources.append({"scene": index + 1, "requiresUpscaling": upscaled})
    timeline = frame / FPS
    (directory / "segments").write_text("".join(f"file segment{i}.mp4\n" for i in range(len(scenes))))
    subtitles(directory / "captions.ass", ordered, project.get("captions", {}))
    parameters = ["-f", "concat", "-safe", "0", "-i", directory / "segments"]
    mix = []
    for track in project.get("audio", []):
        if track.get("mute"):
            continue
        media = assets[track["asset"]]
        volume = number(track.get("volume", 1), 0, 1)
        delay = round(number(track.get("start", 0), 0, 180) * 1000)
        index = len(mix) + 1
        parameters.extend([*LOCAL_INPUT, "-i", media])
        mix.append(f"[{index}:a]aresample=48000,volume={volume},adelay={delay}:all=1[a{index}]")
    if mix:
        mix.append("".join(f"[a{i}]" for i in range(1, len(mix) + 1))
                   + f"amix=inputs={len(mix)}:normalize=0,alimiter=limit=0.95:level=0:latency=1,apad[audio]")
        parameters.extend(["-filter_complex", ";".join(mix), "-map", "0:v", "-map", "[audio]"])
    else:
        parameters.extend(["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-map", "0:v", "-map", "1:a"])
    output = directory / "moe-studio.mp4"
    ffmpeg(*parameters, "-vf", f"ass={directory / 'captions.ass'}", "-t", timeline,
           "-c:v", "libx264", "-threads", 3, "-preset", "veryfast", "-crf", 19, "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", output)
    report = inspect(output)
    if (report["width"], report["height"], report["videoCodec"], report["audioCodec"], report["frameRate"]) != (WIDTH, HEIGHT, "h264", "aac", "30/1"):
        raise ValueError("Output format verification failed")
    if report["duration"] is None or abs(report["duration"] - timeline) > 0.07:
        raise ValueError("Output duration verification failed")
    report["sources"] = sources
    return output, report


@router.post("/{action}")
async def media_action(action: str, request: Request):
    from starlette.concurrency import run_in_threadpool

    if action not in {"export", "inspect", "mp3"}:
        raise HTTPException(404)
    length = request.headers.get("content-length", "")
    if not length.isdecimal() or int(length) > MAX_BYTES + 1024 * 1024:
        raise HTTPException(413, "Media request exceeds the upload limit or lacks a content length")
    if MEDIA_SLOTS.locked():
        raise HTTPException(429, "Media engine busy. Retry after the current job finishes.")
    await MEDIA_SLOTS.acquire()
    directory = Path(tempfile.mkdtemp(prefix="moe-"))
    cleanup = BackgroundTask(shutil.rmtree, directory, ignore_errors=True)
    try:
        manifest, files = await inputs(request, directory)
        if action == "export":
            output, report = await run_in_threadpool(render, directory, manifest, files)
            return FileResponse(output, filename=output.name, media_type="video/mp4",
                                headers={"X-MOE-Inspection": json.dumps(report, separators=(",", ":"))}, background=cleanup)
        if action == "inspect":
            report = await run_in_threadpool(inspect, files["file"])
            await cleanup()
            return report
        output = directory / "moe-narration.mp3"
        await run_in_threadpool(ffmpeg, *LOCAL_INPUT, "-i", files["file"], "-vn", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
                                "-codec:a", "libmp3lame", "-q:a", "2", output)
        return FileResponse(output, filename=output.name, media_type="audio/mpeg", background=cleanup)
    except (ValueError, TypeError, KeyError, AttributeError, StopIteration) as exc:
        await cleanup()
        raise HTTPException(422, str(exc) or "Invalid media manifest") from exc
    except BaseException:
        await cleanup()
        raise
    finally:
        MEDIA_SLOTS.release()


@router.post("/voice/local")
async def local_voice(request: Request):
    """Generate normalized speech with an installed FFmpeg Flite voice."""
    from starlette.concurrency import run_in_threadpool

    length = request.headers.get("content-length", "")
    if not length.isdecimal() or int(length) > 20000:
        raise HTTPException(413, "Narration request exceeds the input limit")
    if MEDIA_SLOTS.locked():
        raise HTTPException(429, "Media engine busy. Retry after the current job finishes.")
    await MEDIA_SLOTS.acquire()
    directory = Path(tempfile.mkdtemp(prefix="moe-voice-"))
    cleanup = BackgroundTask(shutil.rmtree, directory, ignore_errors=True)
    try:
        payload = await request.json()
        script = payload["text"].strip()
        voice = payload["voice"]
        speed = number(payload.get("speed", 1), .7, 1.2)
        if not 1 <= len(script) <= 2000 or voice not in {"slt", "kal"}:
            raise ValueError("Choose a local voice and enter 1–2000 characters.")
        source = directory / "script.txt"
        source.write_text(script, encoding="utf-8")
        output = directory / "moe-narration.wav"
        await run_in_threadpool(ffmpeg, "-f", "lavfi", "-i", f"flite=textfile={source}:voice={voice}",
                                "-af", f"atempo={speed},loudnorm=I=-16:TP=-1.5:LRA=11",
                                "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le", output)
        if not probe(output)["streams"]:
            raise ValueError("Generated narration could not be decoded.")
        return FileResponse(output, filename=output.name, media_type="audio/wav", background=cleanup)
    except (ValueError, KeyError, TypeError, AttributeError) as exc:
        await cleanup()
        raise HTTPException(422, str(exc)) from exc
    except BaseException:
        await cleanup()
        raise
    finally:
        MEDIA_SLOTS.release()
