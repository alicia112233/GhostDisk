---
inclusion: always
---

# GhostDisk product steering

GhostDisk resurrects the floppy disk as paper. A printed sheet of QR "sectors" carries a complete
structured app (a GhostPack). Scanning it rebuilds the app on the device with no network.
Reed-Solomon parity lets a torn sheet still resurrect.

## Who it is for
- Event organisers (orientation weeks, camps, festivals) with poor connectivity
- Museums and heritage sites with signal dead zones
- Community groups handing out information that must outlive a website

## Product rules
- The paper *is* the data. Never add a feature that turns a GhostDisk into a link to a server.
- After the reader is installed once, every flow (scan, resurrect, browse, tick checklists, burn, print) must work offline.
- The Halloween theme must carry meaning. "Ghost" visuals mark missing or rebuilt data; green phosphor marks verified data.
  If an effect cannot name the data state it represents, do not ship it.
- Fail loudly, never silently. A disk that cannot be verified is refused with a clear reason. We do not show partial or guessed content.
- MVP scope: small structured packs (text, callouts, checklists, schedules, FAQ, contacts). No images, video or arbitrary files.

## Vocabulary (use consistently in UI, code and docs)
| Term | Meaning |
|---|---|
| Disk | One printed GhostDisk, identified by a 32-bit disk id |
| Sector | One QR code on the disk |
| Data sector (D1..Dk) / Parity sector (P1..Pm) | Systematic Reed-Solomon shards |
| Resurrect | Rebuild missing sectors from parity |
| Pack | The GhostPack JSON app stored on the disk |
| Burn | Encode a pack into a printable disk (Studio) |
