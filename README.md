# ur-808

A browser drum machine, synthesizer and sequencer for Urbit. The desk and agent are `%ur808`; the instrument is **ur-808**.

ur-808 combines a playable 16-pad surface, procedural drum and synth voices, instrument banks, a piano roll, track automation and song arrangement. Songs and native instrument presets are small structured data files. Noltbook supplies display names and pals for sharing songs between ships.

WAM 2 plug-ins can supply additional instruments and effects. Synth-101 and Simple Distortion are bundled; other plug-ins load from available URLs. External plug-ins may have their own network or asset requirements.

**Neon Horizon** comes as an ordinary private saved song in My Songs. New Song starts blank.

## Keyboard hardware interface

The default front end is the metal keyboard design in version 0.15.4. It uses the existing synthesis, recording, Piano Roll, plug-in and sharing engines.

| Keys | Action |
| --- | --- |
| A–K / Z–comma | Play the sixteen pads |
| Space | Play / stop |
| Command alone | Record |
| Option / Alt alone | Overdub |
| Control alone, or Ctrl/Command+Z | Undo |
| Up / Down | Select pad bank A–D |
| Left / Right | Select the previous / next existing track |
| Q–I / O / P | Select one of the eight tracks shown under TRACKS / previous eight tracks / next eight tracks |
| 1–4 | The functions beneath the LCD |
| 5 / 6 / 7 | Track Mute / Solo / metronome settings |
| 9 / 0 / − | Main / Save song / Library |
| + / Shift+− / tempo wheel | Increase / decrease tempo |
| Alt + arrows in Piano Roll | Nudge selected notes; add Shift for bars or octaves |

Q–I, the TRACKS buttons and Left/Right all move between the same tracks; none of them changes a track's instrument. A letter past the last track opens the instrument list, and loading a sound adds the next track there; closing the list adds nothing. O/P stop at the first page and at the page holding the next new track. Moving between tracks shows their page. Tracks stay numbered in order: new and duplicated tracks go after the last one, and deleting a track moves the tracks after it up one number.

Arrow keys keep navigating tracks and pad banks after using the pitch wheel or song timeline. Track navigation stops at the first and last existing tracks in the sequence shown on screen, preserves the current view and leaves playback running. Space and Play/Stop stop active playback from any view. Click the song ruler to seek; Shift+Left/Right moves a selected arrangement placement.

The number row handles commands, the Q row selects tracks, and the A/Z rows play pads. Text fields retain ordinary typing. 8 is unused, and Escape has no panel binding. A mouse or touch press leaves no keyboard focus on panel buttons or knobs, so Enter and the arrows keep their keyboard meaning; a knob reached with Tab still takes the arrows.

Modifier shortcuts act on a standalone tap; typing, shortcuts, pointer gestures and focused controls retain their normal behavior. The on-screen controls also work with a mouse or touch. Space supplies Stop; there is no dedicated Stop key.

## Tempo and pitch bend

The spring-return pitch wheel beside Pad Bank bends the current track, including held notes. Its range is adjustable from ±1 to ±24 semitones; new tracks start at ±2. Arm AUTOMATION while playing to record bends. Piano Roll's PITCH BEND lane lets you draw or clear the curve. Tracks that share an instrument keep independent bends.

MAP beside Tempo opens the song's tempo map. Set changes at a bar and beat, or arm AUTOMATION and move the tempo knob during playback. Each BPM holds until the next change, and the entire song follows it. Sequence playback loops the part of the map within that sequence's length. Song playback uses the full map on the arrangement timeline. Changes, bends and bend ranges travel in song files and Pals shares.

Bends use 14-bit MIDI values. External WAM instruments receive MIDI pitch-bend and bend-range messages; Synth-101 uses a host adapter for its oscillators. MIDI device connectivity and MIDI file import/export remain separate features.

## Source layout

| Path | Contents |
| --- | --- |
| `desk/` | Complete mounted Urbit desk, including generated browser assets |
| `ui/` | Editable browser source, synthesis engine and bundled WAM source |
| `bundled-songs/` | Portable demo song, catalog and provenance |
| `scripts/` | Build and guarded test-ship staging tools |
| `tests/` | Model, audio, browser and native Gall checks |

## Build

Use Node.js 22 or later and Python 3. There is no npm install step.

```sh
node scripts/build.mjs
```

The build creates `desk/lib/ur808/index.html`, bundled plug-in assets and notices, asset routes and the bundled-song Hoon library. Generated desk assets are committed alongside their sources. The desk currently targets `[%zuse 408]`.

## Test

Model checks run directly with Node:

```sh
node tests/model-v3.test.mjs
node tests/automation-model.test.mjs
node tests/fx-automation-model.test.mjs
node tests/tempo-bend-model.test.mjs
```

Native checks require a compatible Vere executable with `eval` support. Set `UR808_VERE` if it is not available as `vere` on PATH:

```sh
export UR808_VERE=/path/to/vere
node tests/backend.test.mjs
node tests/tempo-bend-native.test.mjs
node tests/bundled-song-native.test.mjs
```

Browser checks use a local fixture server and Chrome. The default Chrome path is the macOS application binary; set `UR808_CHROME` to use another installation. The harness currently uses macOS-style temporary profile paths. Run the server in one terminal:

```sh
node tests/server.mjs
```

Then run browser tests **one at a time** in another terminal. The bundled-song browser test uses the snapshot produced by the native test above:

```sh
node tests/hardware.test.mjs
node tests/arrow-navigation.test.mjs
node tests/tempo-bend.test.mjs
node tests/sharing-status.test.mjs
node tests/library-playback-layout.test.mjs
node tests/bundled-song-browser.test.mjs
```

The fixture is available at `http://127.0.0.1:46480/apps/ur808`. It does not connect to a live ship. Test artifacts are written under ignored `tests/artifacts*` directories.

## Stage a test desk

Copy `.stage-targets.example.json` to `.stage-targets.local.json` and enter the paths of the mounted test desks. Alternatively, set `UR808_MIGNES_DESK` or `UR808_DOLTEN_DESK`.

```sh
python3 scripts/stage.py --ship mignes --check
python3 scripts/stage.py --ship mignes
python3 scripts/stage.py --ship dolten
```

The script copies only `desk/`, checks for external changes, backs up overwritten files and verifies hashes. It preserves unrelated files and does not run Dojo commands. The owner commits the staged desk with `|commit %ur808` when ready.

Only copy the contents of `desk/` into a mounted `%ur808` desk. The rest of this repository is development tooling.

## Distribution

This repository is the canonical GitHub source. The distribution ship is **~nolset**. Creating the repository does not publish or synchronize that ship; nolset distribution has not been enabled by this setup.

## License

Project code is released under the [MIT License](LICENSE). See [Third-party notices](THIRD_PARTY_NOTICES.md) for the licenses of bundled dependencies.
