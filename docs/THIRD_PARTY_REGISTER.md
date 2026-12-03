# Third-party licensing register

Status: preliminary inventory, not commercial clearance.

Direct backend dependencies declared in backend/requirements.txt:

| Component | Declared version | Review status |
|---|---|---|
| FastAPI | unpinned | Verify resolved version and license |
| Uvicorn | unpinned | Verify resolved version and license |
| Kokoro | >=0.9.4,<1 | Verify package, model weights, voices and dependencies separately |
| NumPy | unpinned | Verify resolved version and license |
| SoundFile | unpinned | Verify resolved version and bundled native libraries |

Before commercial distribution: lock dependencies, generate a full software bill of materials, collect required notices, review transitive and native dependencies, verify media and voice permissions, and document any restrictions. No entry in this register constitutes clearance.

Additional RC dependencies and runtime components include python-multipart, FFmpeg and FFprobe, configured FFmpeg codecs and filters, Flite voice data, and the caption font. Review the actual deployed distribution and licenses for each. Playwright is used for release QA.
RC2 additionally uses Safetensors for administrator-mounted voice embeddings. Official voice model and sample rights require independent verification. The optional Metricool integration uses the provider’s HTTPS analytics API.
