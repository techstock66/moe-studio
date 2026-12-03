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
