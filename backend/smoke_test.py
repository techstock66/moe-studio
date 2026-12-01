import io
import json
import urllib.request
import wave

base = "http://127.0.0.1:8000"
for voice in ("test-female", "test-male"):
    req = urllib.request.Request(base + "/narration", data=json.dumps({"text":"Discipline begins with a decision.","voice":voice,"speed":1.0}).encode(), headers={"Content-Type":"application/json"})
    with urllib.request.urlopen(req, timeout=180) as response:
        data = response.read()
    with wave.open(io.BytesIO(data)) as audio:
        assert audio.getframerate() == 24000
        assert audio.getnchannels() == 1
        assert audio.getnframes() > 2400
        assert any(audio.readframes(audio.getnframes()))
    with open(voice + ".wav","wb") as output:
        output.write(data)
    print(voice, "PASS", len(data), "bytes")
