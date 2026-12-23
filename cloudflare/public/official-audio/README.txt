Official Audio Folder (Angry Birds & Bad Piggies)
=================================================

All official music tracks live in ./music/ and all official sound effects live in ./sfx/.

To cleanly remove all official audio from the app:
  1. Delete this entire `public/official-audio` folder.
  2. Rebuild (`npm run build`).

The game will continue running with zero errors:
  - Music falls back cleanly to silence.
  - Sound effects fall back automatically to the built-in procedural Web Audio synthesizer.
