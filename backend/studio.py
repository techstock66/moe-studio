"""Self-hosted Studio entry point. Run behind private access controls."""
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse

from media import router
from narration import narration, health
from metricool import router as metricool_router
from voice_catalog import router as voice_router
from preset_catalog import router as preset_router

app = FastAPI(title="MOE Studio")
root = Path(__file__).resolve().parent.parent
app.include_router(router)
app.include_router(metricool_router)
app.include_router(voice_router)
app.include_router(preset_router)
app.get("/health")(health)
app.post("/narration")(narration)


@app.get("/")
def editor():
    return FileResponse(root / "index.html")


@app.get("/{asset:path}")
def static_asset(asset: str):
    allowed = {
        "index.html", "legacy.html", "preview/index.html", "preview/retention.html",
        "preview/studio.js", "preview/presets.js", "preview/DejaVuSans.woff2", "preview/compositor.js", "manifest.webmanifest", "service-worker.js",
        "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png",
    }
    if asset not in allowed:
        from fastapi import HTTPException
        raise HTTPException(404)
    return FileResponse(root / asset)
