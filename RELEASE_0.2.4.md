# WonderShift View 0.2.4
- Video export on allowed MapLibre sources waits for the current viewport throughout the run. The ride clock and encoder pause when tiles are missing, then resume; persistent failures cancel rather than save incomplete video.
- Standardized export names: local date/time, export type, correct extension and counter.
- Retry normal download, optional Save as and native share; optional administrator-only download via own Home Assistant using a short-lived signed HTTP attachment path. Temporary files (max 256 MB each, two slots, max five minutes) are outside the archive.
- No speculative tile prefetch, no offline map cache, no external storage. Google imagery export remains disabled. Earth Studio KML remains own data only.
- New synthetic slow-map/recorder tests and real aiohttp attachment tests; real HA Android, map providers and video codecs still need practical validation.
