"""Local development narration service. Not a public production API."""
import io
import logging
import threading
import wave
from functools import lru_cache

import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from voice_catalog import catalog

app = FastAPI(title="MOE Narration Engine")
app.add_middleware(CORSMiddleware, allow_origins=["https://techstock66.github.io","http://localhost:8000","http://127.0.0.1:8000"], allow_methods=["GET","POST"], allow_headers=["Content-Type"])
logger = logging.getLogger(__name__)
lock = threading.Lock()
VOICES = {"test-female":"af_heart","test-male":"am_michael"}

class Narration(BaseModel):
    text: str = Field(min_length=1,max_length=2000)
    voice: str = "test-female"
    speed: float = Field(default=1.0,ge=0.7,le=1.2)

@lru_cache(maxsize=1)
def pipeline():
    from kokoro import KPipeline
    return KPipeline(lang_code="a")

@app.get("/health")
def health():
    return {"service":"moe-narration","mode":"local-development"}

@app.post("/narration")
def narration(req: Narration):
    voice = VOICES.get(req.voice)
    official = catalog().get(req.voice.removeprefix("official-")) if req.voice.startswith("official-") else None
    if (not voice and not (official and "embedding" in official)) or not req.text.strip():
        raise HTTPException(400,"Invalid voice or empty narration")
    if not lock.acquire(blocking=False):
        raise HTTPException(429,"Narration engine busy")
    try:
        if official:
            from safetensors.torch import load_file
            voice = load_file(str(official["embedding"]))["voice"]
            if voice.ndim != 3 or voice.shape[1:] != (1,256) or voice.shape[0] < 510:
                raise HTTPException(422,"The approved Kokoro embedding has an invalid shape.")
        chunks = [np.asarray(audio,dtype=np.float32) for _,_,audio in pipeline()(req.text.strip(),voice=voice,speed=req.speed) if audio is not None]
        if official:
            from safetensors.torch import load_file
            voice = load_file(str(official["embedding"]))["voice"]
            if voice.ndim != 3 or voice.shape[1:] != (1,256) or voice.shape[0] < 510:
                raise HTTPException(422,"The approved Kokoro embedding has an invalid shape.")
        chunks = [chunk.reshape(-1) for chunk in chunks if chunk.size]
        if not chunks:
            raise HTTPException(502,"No audio generated")
        samples = np.concatenate(chunks)
        if not np.isfinite(samples).all() or not np.any(samples):
            raise HTTPException(502,"Invalid audio generated")
        pcm = (samples * min(1, .794 / np.max(np.abs(samples))) * 32767).astype("<i2")
        out = io.BytesIO()
        with wave.open(out,"wb") as wav:
            wav.setnchannels(1)
            wav.setsampwidth(2)
            wav.setframerate(24000)
            wav.writeframes(pcm.tobytes())
        return Response(out.getvalue(),media_type="audio/wav",headers={"Content-Disposition":"attachment; filename=moe-narration.wav"})
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Narration generation failed")
        raise HTTPException(503,"Narration engine unavailable; check server logs") from exc
    finally:
        lock.release()
