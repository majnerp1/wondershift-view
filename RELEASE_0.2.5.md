# WonderShift View 0.2.5
- Stability only: HA entity and profile refreshes no longer interrupt 2D playback or close the 3D replay overlay for the same ride. Identical state updates do not rebuild the detail card.
- Real changes are applied after replay ends/closes; selecting another valid ride still closes replay. Delayed map settings and asynchronous opening are guarded.
- No map, marker, export or archive behavior changes; real HA Android verification remains necessary.
