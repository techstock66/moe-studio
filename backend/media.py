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
                 * (["-af", "volumedetect,ebur128=peak=true"] if audio else []), "-f", "null", "-", level="info")
    peaks = re.findall(r"max_volume: ([-\d.]+) dB", log)
    loudness = re.findall(r"I:\s+([-\d.]+) LUFS", log)
    true_peaks = re.findall(r"Peak:\s+([-\d.]+) dBFS", log)
    crop = re.findall(r"crop=(\d+:\d+:\d+:\d+)", log)
    return {
        "width": video.get("width"), "height": video.get("height"),
        "aspect": video.get("display_aspect_ratio"), "frameRate": video.get("avg_frame_rate"), "frameCount": video.get("nb_frames"),
        "videoCodec": video.get("codec_name"), "audioCodec": audio.get("codec_name"),
        "profile": video.get("profile"), "pixelFormat": video.get("pix_fmt"),
        "sampleRate": audio.get("sample_rate"),
        "duration": float(metadata["format"]["duration"]) if "duration" in metadata["format"] else None,
        "videoStart": video.get("start_time"), "audioStart": audio.get("start_time"),
        "peakDbfs": float(peaks[-1]) if peaks else None,
        "integratedLufs": float(loudness[-1]) if loudness else None,
        "truePeakDbtp": float(true_peaks[-1]) if true_peaks else None,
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
    form = await request.form(max_files=480, max_fields=4, max_part_size=1024 * 1024)
    try:
        manifest = json.loads(form.get("manifest", "{}"))
        if not isinstance(manifest, dict):
            raise ValueError("Expected a media manifest")
        paths, size = {}, 0
        for key, upload in form.multi_items():
            if key == "manifest":
                continue
            if not re.fullmatch(r"(?:visual\d+|audio\d+|caption\d+|file)", key) or key in paths or not hasattr(upload, "read"):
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
    profile = project.get("exportProfile","master")
    if profile not in {"master","review"}:
        raise ValueError("Unknown export profile")
    encoded_width,encoded_height = (WIDTH,HEIGHT) if profile == "master" else (720,1280)
    codec_profile,quality = ("high",17) if profile == "master" else ("main",21)
    scenes = project["scenes"]
    if not isinstance(scenes, list) or not 1 <= len(scenes) <= 60:
        raise ValueError("Export supports 1–60 scenes")
    ordered, frame = [], 0
    sources = []
    for index, scene in enumerate(scenes):
        count = math.floor(number(scene["duration"], 0.5, 120) * FPS + .5)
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
            expression = f"{base}*(1+{intensity}*({factor}))"
            anchor_x,anchor_y = .5,.5
            if scene.get("camera"):
                camera = scene["camera"]
                start_zoom,end_zoom = (number(value,1,2.5) for value in camera["zoom"])
                anchor_x,anchor_y = (number(value,0,1) for value in camera["anchor"])
                expression = f"{start_zoom}+({end_zoom-start_zoom})*({eased})"
                upscaled = min(stream["width"]/encoded_width,stream["height"]/encoded_height) < max(start_zoom,end_zoom)
            filters.append(f"zoompan=z='{expression}':x='(iw-iw/zoom)*{anchor_x}':y='(ih-ih/zoom)*{anchor_y}':d={1 if kind == 'video' else count}:s={WIDTH}x{HEIGHT}:fps={FPS}")
        else:
            options = ["-f", "lavfi", "-i", f"color=c=0x{color(scene.get('bg', '#181827'))}:s={WIDTH}x{HEIGHT}:r={FPS}"]
            filters = []
        if scene.get("fade"):
            fade = min(count // 2, 9)
            filters.extend([f"fade=in:s=0:n={fade}", f"fade=out:s={count-fade}:n={fade}"])
        layers = [layer for layer in scene.get("layers", []) if layer["kind"] == "image"]
        if len(layers) > 8:
            raise ValueError("Export supports up to eight visual overlays per scene")
        chain = ["[0:v]" + (",".join(filters) or "null") + "[base0]"]
        for position, layer in enumerate(layers, start=1):
            overlay = assets[layer["asset"]]
            image_width = round(number(layer.get("width", 35), 5, 100) / 100 * WIDTH)
            x = number(layer.get("x", 50), 0, 100) / 100 * WIDTH
            y = number(layer.get("y", 50), 0, 100) / 100 * HEIGHT
            options.extend([*LOCAL_INPUT, "-i", overlay])
            chain.append(f"[{position}:v]scale={image_width}:-1,format=rgba[image{position}]")
            chain.append(f"[base{position-1}][image{position}]overlay=x={x}-overlay_w/2:y={y}-overlay_h/2:format=auto[base{position}]")
        chain.append(f"[base{len(layers)}]format=yuv420p[out]")
        ffmpeg(*options, "-filter_complex", ";".join(chain), "-map", "[out]",
               "-frames:v", count, "-an", "-c:v", "libx264", "-threads", 3,
               "-preset", "ultrafast", directory / f"segment{index}.mp4")
        sources.append({"scene": index + 1, "requiresUpscaling": upscaled})
    timeline = frame / FPS
    (directory / "segments").write_text("".join(f"file segment{i}.mp4\n" for i in range(len(scenes))))
    parameters = ["-f", "concat", "-safe", "0", "-i", directory / "segments"]
    filters = []
    cues = project.get("captionRasters")
    next_input = 1
    if cues:
        if not isinstance(cues,list) or len(cues) > 800:
            raise ValueError("Invalid caption raster timeline")
        playlist = []
        end_frame = 0
        for cue in cues:
            asset = cue["asset"]
            if not re.fullmatch(r"caption\d+", asset) or asset not in assets:
                raise ValueError("Caption raster is missing")
            count = cue["frames"]
            if type(count) is not int or not 1 <= count <= frame:
                raise ValueError("Invalid caption raster duration")
            end_frame += count
            playlist.extend([f"file {asset}", "option framerate 30", f"duration {count/FPS:.9f}"])
        if end_frame != frame:
            raise ValueError("Caption timeline duration differs from the project")
        playlist.extend([f"file {cues[-1]['asset']}", "option framerate 30"])
        (directory / "raster-segments").write_text("\n".join(playlist) + "\n")
        parameters.extend(["-protocol_whitelist","file","-format_whitelist","concat,png_pipe",
                           "-f","concat","-safe","0","-i",directory / "raster-segments"])
        filters.append("[0:v]settb=1/30,setpts=N[base];[1:v]format=rgba[caption];[base][caption]overlay=format=auto,format=yuv420p[video]")
        next_input += 1
    else:
        subtitles(directory / "captions.ass", ordered, project.get("captions", {}))
        filters.append(f"[0:v]ass={directory / 'captions.ass'}[video]")
    mix = []
    signature_coverage = "none"
    for track in project.get("audio", []):
        if track.get("mute"):
            continue
        media = assets[track["asset"]]
        volume = number(track.get("volume", 1), 0, 1)
        delay = round(number(track.get("start", 0), 0, 180) * 1000)
        source_in = number(track.get("in",0),0,36000)
        source_out = track.get("out")
        trim = f"atrim=start={source_in}"
        if source_out is not None:
            trim += f":end={number(source_out,source_in+.001,36000)}"
        if track.get("track") == "signature" and volume > 0 and delay/1000 < timeline:
            metadata = probe(media)["format"]
            duration = float(metadata["duration"]) if metadata.get("duration") else None
            end = min(float(source_out),duration) if source_out is not None and duration is not None else (
                float(source_out) if source_out is not None else duration
            )
            if end is not None and end > source_in:
                signature_coverage = "full" if delay/1000 + end-source_in <= timeline + 1/FPS else "partial"
        index = next_input + len(mix)
        parameters.extend([*LOCAL_INPUT, "-i", media])
        filters.append(f"[{index}:a]{trim},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=mono,volume={volume},adelay={delay}:all=1[a{index}]")
        mix.append(f"[a{index}]")
    if mix:
        filters.append("".join(mix) + f"amix=inputs={len(mix)}:normalize=0,alimiter=limit=0.794:level=0:latency=1,apad[audio]")
        audio_map = "[audio]"
    else:
        parameters.extend(["-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono"])
        audio_map = f"{next_input}:a"
    video_map = "[video]"
    if profile == "review":
        filters.append("[video]scale=720:1280:flags=lanczos[review]")
        video_map = "[review]"
    parameters.extend(["-filter_complex",";".join(filters),"-map",video_map,"-map",audio_map])
    output = directory / "moe-studio.mp4"
    ffmpeg(*parameters, "-t", timeline, "-r", FPS,
           "-c:v", "libx264", "-threads", 3, "-preset", "veryfast", "-crf", quality, "-profile:v", codec_profile, "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "1", "-movflags", "+faststart", output)
    report = inspect(output)
    if (report["width"], report["height"], report["videoCodec"], report["audioCodec"], report["frameRate"]) != (encoded_width, encoded_height, "h264", "aac", "30/1") or report["profile"].lower() != codec_profile or report["pixelFormat"] != "yuv420p" or report["sampleRate"] != "44100":
        raise ValueError("Output format verification failed")
    if report["frameCount"] != str(frame) or report["duration"] is None or abs(report["duration"] - timeline) > 0.07:
        raise ValueError("Output duration verification failed")
    if mix and ((report["peakDbfs"] is not None and report["peakDbfs"] >= -.1)
                or (report["truePeakDbtp"] is not None and report["truePeakDbtp"] >= 0)):
        raise ValueError("Decoded audio reached the clipping threshold. Reduce track levels and export again.")
    report["sources"] = sources
    report["signatureIncluded"] = signature_coverage != "none"
    report["signatureCoverage"] = signature_coverage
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
