"""Read-only Metricool analytics for a privately configured Studio deployment."""
import json
import math
import os
import threading
import time
from datetime import date, timedelta
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/api/metricool")
NETWORKS = {
    "fb": ("facebook", "link", {
        "views": "videoViews", "reach": "impressionsUnique", "comments": "comments", "shares": "shares",
    }),
    "tt": ("tiktok", "shareUrl", {
        "views": "viewCount", "reach": "reach", "comments": "commentCount", "shares": "shareCount",
        "saves": "saves", "watch": "averageTimeWatched", "completion": "fullVideoWatchedRate",
    }),
    "ig": ("instagram", "url", {
        "views": "views", "reach": "reach", "comments": "comments", "shares": "shares",
        "saves": "saved", "followers": "follows",
    }),
}
LOCK = threading.Lock()
CACHE = {}


class SameEndpoint(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def config():
    token = os.environ.get("MOE_METRICOOL_TOKEN", "")
    user = os.environ.get("MOE_METRICOOL_USER_ID", "")
    brand = os.environ.get("MOE_METRICOOL_BRAND_ID", "")
    return (token,user,brand) if token and user.isdecimal() and brand.isdecimal() else None


@router.get("/status")
def status():
    return {"configured": config() is not None, "platforms": list(NETWORKS)}


def rows(payload, platform):
    if isinstance(payload,dict):
        payload = payload.get("data")
    if not isinstance(payload,list):
        raise ValueError("Unexpected Metricool results format")
    _, link_field, mapping = NETWORKS[platform]
    result = []
    for post in payload:
        if not isinstance(post,dict):
            continue
        link = post.get(link_field)
        if not isinstance(link,str) or not link.startswith("https://"):
            continue
        measurements = {}
        for key, field in mapping.items():
            value = post.get(field)
            if type(value) in (float,int) and math.isfinite(value) and value >= 0:
                measurements[key] = value
        if platform == "tt" and "completion" in measurements:
            rate = measurements.pop("completion")
            if rate <= 1:
                measurements["completion"] = rate * 100
        traffic = post.get("impressionSources") if platform == "tt" else None
        if isinstance(traffic,dict):
            traffic = {key: value for key,value in traffic.items()
                       if type(value) in (float,int) and math.isfinite(value) and value >= 0}
        result.append({"link":link,"metrics":measurements, **({"traffic":traffic} if traffic else {})})
    return result


@router.get("/{platform}")
def refresh(platform: str):
    credentials = config()
    if credentials is None:
        raise HTTPException(503,"Metricool credentials are not configured for this deployment.")
    if platform not in NETWORKS:
        raise HTTPException(404,"This platform has no automatic Metricool mapping.")
    token,user,brand = credentials
    with LOCK:
        cached = CACHE.get(platform)
        if cached and time.monotonic() - cached[0] < 900:
            return cached[1]
        today = date.today()
        query = urlencode({"userId":user,"blogId":brand,"from":f"{today-timedelta(days=89)}T00:00:00",
                           "to":f"{today}T23:59:59","timezone":"UTC"})
        network = NETWORKS[platform][0]
        request = Request(f"https://app.metricool.com/api/v2/analytics/posts/{network}?{query}",
                          headers={"X-Mc-Auth":token,"Accept":"application/json"})
        try:
            with build_opener(SameEndpoint()).open(request,timeout=15) as response:
                data = response.read(4*1024*1024+1)
                if len(data) > 4*1024*1024:
                    raise ValueError("Metricool response exceeds the size limit")
            result = {"collected":today.isoformat(),"publications":rows(json.loads(data),platform)}
        except HTTPError as exc:
            if exc.code in (401,403):
                raise HTTPException(502,"Metricool rejected the configured API access.") from exc
            raise HTTPException(502,f"Metricool returned HTTP {exc.code}.") from exc
        except (URLError,TimeoutError,ValueError) as exc:
            raise HTTPException(502,"Metricool refresh failed or returned an unrecognized response.") from exc
        CACHE[platform] = (time.monotonic(),result)
        return result
