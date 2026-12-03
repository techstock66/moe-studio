"""Administrator-mounted, explicitly approved MOE voice assets."""
import json
import os
import re
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

router = APIRouter(prefix="/api/voices")
TOKEN = re.compile(r"[a-z][a-z0-9-]{0,47}")


def catalog():
    configured = os.environ.get("MOE_VOICE_CATALOG")
    if not configured:
        return {}
    manifest = Path(configured).resolve()
    root = manifest.parent
    try:
        entries = json.loads(manifest.read_text(encoding="utf8"))
        result = {}
        for entry in entries:
            identifier = entry["id"]
            label = entry["label"]
            if not TOKEN.fullmatch(identifier) or not isinstance(label,str) or not label.strip():
                continue
            safe = {"id":identifier,"label":label[:100]}
            for key, suffix in (("sample",".wav"),("embedding",".safetensors")):
                if entry.get(key):
                    path = (root / entry[key]).resolve()
                    if path.is_relative_to(root) and path.suffix.lower() == suffix and path.is_file():
                        safe[key] = path
            if "sample" in safe or "embedding" in safe:
                result[identifier] = safe
        return result
    except (OSError,ValueError,TypeError,KeyError):
        raise HTTPException(503,"The official voice catalog could not be read.")


@router.get("")
def listing():
    return {"voices":[{"id":"official-"+voice["id"],"label":voice["label"],
                       "sample":"sample" in voice,"synthesis":"embedding" in voice}
                      for voice in catalog().values()]}


@router.get("/{voice}/sample")
def sample(voice: str):
    record = catalog().get(voice.removeprefix("official-"))
    if not record or "sample" not in record:
        raise HTTPException(404,"No approved sample is available.")
    return FileResponse(record["sample"],media_type="audio/wav")
