"""Deterministic frame and signal checks for the RC2 renderer and integrations."""
import io
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
from fastapi.testclient import TestClient

import media
import metricool
from studio import app


class RenderTest(unittest.TestCase):
    def test_caption_boundary_and_delayed_limited_mix(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            blank, green, audio = [root / name for name in ("caption0","caption1","audio0")]
            for path, tint in [(blank,"black@0"),(green,"lime@1")]:
                media.ffmpeg("-f","lavfi","-i",f"color={tint}:s=1080x1920,format=rgba",
                             "-frames:v",1,"-c:v","png","-threads",1,"-f","image2",path)
            media.ffmpeg("-f","lavfi","-i","aevalsrc=0.95*sin(2*PI*440*t):s=48000:d=0.5",
                         "-f","wav",audio)
            file, report = media.render(root,{
                "scenes":[{"duration":.6,"bg":"#101010"}],
                "captionRasters":[{"asset":"caption0","frames":7},{"asset":"caption1","frames":11}],
                "audio":[{"asset":"audio0","start":.2,"volume":1} for _ in range(3)],
            },{"caption0":blank,"caption1":green,"audio0":audio})
            self.assertEqual(report["frameRate"],"30/1")
            self.assertEqual(report["duration"],.6)
            self.assertLessEqual(report["peakDbfs"],-.5)
            video = root / "pixels.raw"
            media.ffmpeg("-i",file,"-vf","crop=2:2:540:960,format=rgb24","-f","rawvideo",video)
            pixels = np.fromfile(video,dtype=np.uint8).reshape(-1,12)
            self.assertLess(pixels[6,1],35)
            self.assertGreater(pixels[7,1],170)
            audio_out = root / "samples.raw"
            media.ffmpeg("-i",file,"-vn","-ac",1,"-ar",48000,"-f","f32le",audio_out)
            samples = np.fromfile(audio_out,dtype="<f4")
            self.assertLess(np.max(np.abs(samples[:int(.18*48000)])),.02)
            onset = np.argmax(np.abs(samples) > .1) / 48000
            self.assertAlmostEqual(onset,.2,delta=.012)


class IntegrationsTest(unittest.TestCase):
    def test_official_catalog_uses_local_approved_files(self):
        with tempfile.TemporaryDirectory() as temporary, TestClient(app) as client:
            root = Path(temporary)
            wav = root / "clip.wav"
            media.ffmpeg("-f","lavfi","-i","sine=d=0.15",wav)
            catalog = root / "voices.json"
            catalog.write_text(json.dumps([
                {"id":"catalog-fixture","label":"QA sample","sample":"clip.wav"},
                {"id":"invalid","label":"Outside mount","sample":"../missing.wav"},
            ]))
            with patch.dict(os.environ,{"MOE_VOICE_CATALOG":str(catalog)}):
                data = client.get("/api/voices").json()["voices"]
                self.assertEqual(data,[{"id":"official-catalog-fixture","label":"QA sample","sample":True,"synthesis":False}])
                self.assertEqual(client.get("/api/voices/official-catalog-fixture/sample").content,wav.read_bytes())
                self.assertEqual(client.get("/api/voices/invalid/sample").status_code,404)

    def test_metricool_contract_and_missing_data(self):
        with patch.dict(os.environ,{"MOE_METRICOOL_TOKEN":"","MOE_METRICOOL_USER_ID":"","MOE_METRICOOL_BRAND_ID":""}), TestClient(app) as client:
            self.assertFalse(client.get("/api/metricool/status").json()["configured"])
            self.assertEqual(client.get("/api/metricool/tt").status_code,503)
        source = {"data":[{"shareUrl":"https://www.tiktok.com/@moe/video/1","viewCount":0,
                           "averageTimeWatched":None,"reach":3,"commentCount":2}]}
        self.assertEqual(metricool.rows(source,"tt"),[
            {"link":"https://www.tiktok.com/@moe/video/1","metrics":{"views":0,"reach":3,"comments":2}},
        ])

    def test_live_metricool_request_is_scoped_and_cached(self):
        payload = {"data":[{"shareUrl":"https://www.tiktok.com/@moe/video/1",
                            "viewCount":94,"fullVideoWatchedRate":.12}]}
        requests = []

        class Opener:
            def open(self,request,timeout):
                requests.append(request)
                return io.BytesIO(json.dumps(payload).encode())

        credentials = {"MOE_METRICOOL_TOKEN":"test-token","MOE_METRICOOL_USER_ID":"1",
                       "MOE_METRICOOL_BRAND_ID":"2"}
        with patch.dict(os.environ,credentials), patch.object(metricool,"CACHE",{}), \
                patch.object(metricool,"build_opener",return_value=Opener()), TestClient(app) as client:
            first = client.get("/api/metricool/tt")
            second = client.get("/api/metricool/tt")
            self.assertEqual(first.status_code,200)
            self.assertEqual(first.json(),second.json())
            self.assertEqual(first.json()["publications"][0]["metrics"],{"views":94,"completion":12})
            self.assertEqual(len(requests),1)
            self.assertIn("/api/v2/analytics/posts/tiktok?",requests[0].full_url)
            self.assertIn("blogId=2",requests[0].full_url)
            self.assertEqual(requests[0].get_header("X-mc-auth"),"test-token")
            self.assertNotIn("test-token",first.text)


if __name__ == "__main__":
    unittest.main()
