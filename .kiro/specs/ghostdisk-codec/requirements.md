# Requirements: GhostDisk codec and Resurrection Mode

## Introduction
The codec turns a GhostPack (a small structured offline app) into a set of printable QR sectors and back.
It must survive physical damage up to a stated limit and must never hand the user corrupted data.

## Glossary
- **Pack**: GhostPack JSON (`src/core/pack.ts`).
- **Disk**: the k + m sectors produced for one pack.
- **Sector**: one QR code. k data sectors, m parity sectors.
- **Assembler**: `DiskAssembler`, which collects scanned sectors.

## Requirement 1: Encode a pack into sectors
**User story:** As an organiser, I want my pack burned into QR sectors, so that I can print it on one sheet.

1. WHEN a valid pack is burned THE SYSTEM SHALL compress it with deflate and split it into k data sectors of equal size.
2. WHEN a pack is burned with redundancy r THE SYSTEM SHALL add m = ceil(k * r) parity sectors (m >= 1 when r > 0).
3. THE SYSTEM SHALL encode every sector with Base45 and a `GD1:` prefix so it uses only QR alphanumeric characters.
4. WHEN the same pack is burned twice with the same options THE SYSTEM SHALL produce identical sectors.
5. IF a pack needs more than 255 sectors THEN THE SYSTEM SHALL refuse with a capacity error.
6. IF a pack fails schema validation THEN THE SYSTEM SHALL refuse to burn it and show the failing field path.

## Requirement 2: Scan sectors in any order
**User story:** As a participant, I want to sweep my camera across the sheet in any order, so that scanning is quick.

1. WHEN sectors are scanned THE SYSTEM SHALL accept them in any order.
2. WHEN a sector is scanned again THE SYSTEM SHALL ignore the duplicate without changing state.
3. WHEN a QR code that is not a GhostDisk sector is scanned THE SYSTEM SHALL ignore it silently.
4. WHEN a sector from a different disk is scanned THE SYSTEM SHALL ignore it and report it as foreign.
5. THE SYSTEM SHALL show which sectors are read, which are missing and how many more are needed.

## Requirement 3: Resurrection Mode
**User story:** As a participant with a torn sheet, I want the missing part rebuilt, so that I still get the whole app.

1. WHEN at least k distinct valid sectors of one disk are present THE SYSTEM SHALL rebuild all k data sectors, whichever sectors are missing.
2. WHEN fewer than k sectors are present THE SYSTEM SHALL NOT produce a pack and SHALL state how many more are needed.
3. WHEN a disk is resurrected THE SYSTEM SHALL regenerate the full original sector set so the disk can be reprinted identically.
4. WHEN sectors were rebuilt THE SYSTEM SHALL show which ones were resurrected.

## Requirement 4: Integrity check
**User story:** As a participant, I want to be sure what I see is what was printed.

1. WHEN a sector's CRC-32 does not match THE SYSTEM SHALL reject that sector with a reason.
2. WHEN the rebuilt payload's CRC-32 or zero padding does not match THE SYSTEM SHALL refuse the disk.
3. IF the payload fails to inflate, is not strict UTF-8, is not JSON or fails the schema THEN THE SYSTEM SHALL refuse the disk with an IntegrityError.
4. THE SYSTEM SHALL drop unknown fields and enforce size limits on everything read from paper.

## Requirement 5: Offline runtime and library
**User story:** As a participant with no signal, I want to use the recovered app and keep my progress.

1. WHEN a disk is recovered THE SYSTEM SHALL store it in the on-device Disk Library (IndexedDB).
2. WHILE offline THE SYSTEM SHALL render pages, schedules, FAQs, contacts and checklists, and search across them.
3. WHEN a checklist item is ticked THE SYSTEM SHALL persist it across reloads.
4. WHERE a pack has several languages THE SYSTEM SHALL let the user switch and default to the device language.
5. AFTER the first visit THE SYSTEM SHALL load and run with no network (service worker precache).
6. WHERE an on-device voice exists for the page language THE SYSTEM SHALL offer to read the current page aloud, using only voices installed on the device (`localService`); IF no such voice exists THEN THE SYSTEM SHALL not show the control.
