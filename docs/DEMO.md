# Demo video script (2:15)

Narration: ElevenLabs (`eleven_v4`, voice "Alice"). Captions: word timings from ElevenLabs Scribe, burned in as
karaoke captions and also shipped as an `.srt` file. Every app shot is a screen recording of the production build;
the scanning and app scenes run with the browser offline and the service worker serving the app.

| Time | Show | Say |
|---|---|---|
| 0:00 | Rainy wall, flood-shelter poster with a QR code; phone loses signal; "No internet connection"; DEAD LINK stamp | "When a flood hits, the network is one of the first things to fail. And every QR code on every poster becomes a dead link." |
| 0:09 | Boot screen, then the hero | "GhostDisk prints the app itself, not a link. One sheet of paper holds a whole interactive app, and your phone rebuilds it with no signal at all." |
| 0:20 | Studio: load the Emergency go-sheet template; pages, languages and stats highlight in turn; scroll to the sheet | "Here, a neighbourhood watch builds a flood go-sheet… nine of data, five of parity. Any five can go missing." |
| 0:38 | Rip a strip: five codes tear off | "Paper gets wet. Paper gets torn. So let's rip a whole strip off." |
| 0:45 | Phone (offline): camera sweeps the torn sheet, the sector grid fills in any order | "Airplane mode on. Scan what's left, in any order…" |
| 0:53 | Mount disk: terminal log, the five torn sectors rebuilt in purple | "Nine of fourteen is enough. Reed-Solomon erasure coding rebuilds the missing sectors, then every byte is checked: CRC, then schema." |
| 1:04 | Open the app: Go-bag checklist ticks, Español, Read aloud | "And the app is back… Switch to Spanish. Or have the page read aloud, with an on-device voice…" |
| 1:19 | Studio: tear six codes, scan; Mount stays disabled | "Tear off one more code than the label allows, and GhostDisk refuses. With safety information, it never guesses." |
| 1:28 | Two phones: Beam on the left, the right one scans it and resurrects | "No printer? Beam the disk from one phone's screen to another… Nothing leaves the device but light." |
| 1:38 | `.kiro/` tree; requirements → P1–P8 → fast-check; steering; hooks; three agents; test counts | "We built it spec-first with Kiro…" |
| 2:04 | Schools, Museums, Camps, the night the power goes out; lights flicker off; logo, URL | "…GhostDisk: the internet you can print." |

## Real-device footage
The phone scenes use Chrome's fake-camera feature: the camera sees a rendered, hand-held sweep of the real exported
sheet with five codes torn off, and the scanner decodes it with its normal camera pipeline. To show the physical
version, film the same moment on a real phone (print the sheet at 100%, tear off up to five codes, airplane mode on,
**Scan → Camera**) and drop it in over 0:45–1:04.
