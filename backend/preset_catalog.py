"""Private provisioning of byte-verified, owner-approved preset metadata."""
import hashlib
import json
import os
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

router = APIRouter(prefix="/api/presets")
V26 = ("MOE_Signature_Preset_01_V26.json", "add98dbcb28a266785b460da1e28d1b1df8eb5869dd5650cd59ae01fb411f0d7")
SIGNATURE_SHA256 = "347b8337d29ceb6891715f26669d680211c302e9b2684dade5f55c45c0e870f9"
V28 = ("MOE_Progressive_Reveal_01_V28.json", "bb72dab8b1446efca56ede7865fdf720e8952f81f79c230cb76ec44fa5ad11e7")


def approved(root, definition):
    name, digest = definition
    path = root / name
    if not path.is_file():
        return None
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != digest:
        raise HTTPException(503, "Mounted approved preset failed its SHA-256 check.")
    return json.loads(raw)


@router.get("")
def catalog():
    configured = os.environ.get("MOE_PRESET_DIR")
    if not configured:
        return {"presets": [], "signature": False}
    root = Path(configured)
    source = approved(root, V26)
    if not source:
        return {"presets": [], "signature": False}
    caption, motion, audio, ending = (source[key] for key in ("caption","motion","audio","ending"))
    modules = {
        "caption": {
            "font": "dejavu", "size": caption["font_size_px"], "color": caption["primary_color"],
            "emphasis": caption["emphasis_color"], "outline": caption["stroke_color"],
            "strokeWidth": caption["stroke_width_px"], "align": caption["alignment"],
            "top": caption["default_overlay_top_px"], "height": caption["default_overlay_height_px"],
            "enter": caption["entrance_frames"], "exit": caption["exit_frames"],
        },
        "motion": {
            "beats": {key: {"zoom": motion[key+"_zoom"], "anchor": motion.get(key+"_anchor", [0.5,0.5])}
                      for key in ("opening","phone","decision","notebook")},
            "provenance": motion["source_note"],
        },
        "audio": {"lufs": audio["reference_integrated_lufs"], "peak": audio["reference_true_peak_dbtp"]},
        "ending": {"duration": ending["duration_seconds"]},
        "export": {"profile": "master"},
    }
    result = [{"schema": 1, "name": "MOE Signature 01 — V26", "revision": source["revision"],
               "modules": modules, "approved": True}]
    reveal = approved(root, V28)
    if reveal:
        result.append({"schema": 1, "name": "MOE Progressive Reveal 01 — V28", "revision": reveal["revision"],
                       "approved": True, "modules": {
                           "caption": {"reveal": reveal["animation"]["fade_frames_range_at_30fps"][1]},
                       }})
    signature = root / Path(audio["signature_asset"]).name
    return {"presets": result, "signature": signature.is_file()}


@router.get("/signature")
def signature():
    configured = os.environ.get("MOE_PRESET_DIR")
    root = Path(configured) if configured else None
    source = approved(root, V26) if root else None
    path = root / Path(source["audio"]["signature_asset"]).name if source else None
    if not path or not path.is_file():
        raise HTTPException(404, "The approved signature recording is not mounted.")
    if hashlib.sha256(path.read_bytes()).hexdigest() != SIGNATURE_SHA256:
        raise HTTPException(503, "Mounted signature recording failed its SHA-256 check.")
    return FileResponse(path, media_type="audio/wav", headers={"Cache-Control": "private, no-store"})


@router.get("/reference-audio/{kind}")
def reference_audio(kind: str):
    definitions = {
        "mix": ("reference_mix", "41eb18ba2011fb2ac4a2c6a200367487b4406b3f1bb72501b8df6651fcfc08f2", "audio/mp4"),
        "bed": ("sound_bed", "331ab07a87c290c9778d355477f2ad329ed859eaffd4742c0e5e7b13eb2f11f6", "audio/wav"),
    }
    configured = os.environ.get("MOE_PRESET_DIR")
    if not configured or kind not in definitions:
        raise HTTPException(404, "Approved reference audio is unavailable.")
    root = Path(configured)
    source = approved(root, V26)
    field, digest, media_type = definitions[kind]
    path = root / Path(source["audio"][field]).name if source else None
    if not path or not path.is_file():
        raise HTTPException(404, "Approved reference audio is unavailable.")
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise HTTPException(503, "Mounted audio failed its SHA-256 check.")
    return FileResponse(path,media_type=media_type,headers={"Cache-Control":"private, no-store"})
