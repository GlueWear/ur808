const LIB_HELP=[
 ['Playing and transport',[
  ['A S D F G H J K / Z X C V B N M ,','Play the 16 pads. The current A–D bank also plays while editing a sound.'],
  ['Space / Play','Start or stop the sequence. In Library, Space plays or pauses the song preview. Text fields keep normal typing.'],
  ['REC / OVERDUB','REC replaces the selected track when its take starts; later passes overdub. OVERDUB adds notes and can add another instrument.'],
  ['AUTOMATION','Press the dot-marked AUTOMATION transport button, play, then move an outlined control in the Effects editor: CUTOFF, DRIVE, PAN, ECHO or REVERB. Track Pan, the pitch wheel and the Tempo knob on MAIN also record. The chosen Whole Instrument, One Pad or Track Effects target belongs to this track and sequence. Only the time you touch a control is overwritten; notes and preset settings stay intact. Releasing a control returns to its curve. Stop disarms; Undo restores one loop pass.'],
  ['↑ / ↓ / A–D lights','Previous or next pad bank; click an indicator to choose it directly.'],
  ['Q–I / O / P','Go to one of the eight tracks shown under TRACKS. A letter past the last track opens the instrument list; loading a sound adds the next track there, and closing the list adds nothing. O and P show the previous or next eight tracks. Moving between tracks brings up their page.'],
  ['Command / Option','Tap Command alone for Record; tap Option or Alt alone for Overdub. Modifier combinations keep their normal behavior.'],
  ['Control / Ctrl+Z / Command+Z','Tap Control alone or use the usual shortcut to Undo.'],
  ['← / → / [ / ]','Previous or next existing track.'],
  ['5 / 6 / 7','Track Mute and Solo beneath the track arrows, then metronome settings. Mute and Solo turn red when on.'],
  ['9 / 0 / −','Main, Save song and Library.'],
  ['+ / Shift+− / tempo wheel','Change the global tempo.'],
  ['Pitch wheel','Drag the wheel beside Pad Bank to bend held notes on the current track. Releasing returns it to center. The ± selector sets a range from 1 to 24 semitones. Arm AUTOMATION to record bends; PITCH BEND in Piano Roll draws or clears them. Tracks sharing an instrument bend independently.'],
  ['Tempo MAP','MAP beside the Tempo knob or TEMPO MAP in Song opens tempo changes. Set points at bars and beats; each tempo holds until the next. Starting Tempo also edits a point at the beginning. Arm AUTOMATION and play to record the Tempo knob. Song playback follows the full map; sequence playback loops the part inside its bars.'],
  ['MASTER / CLICK','MASTER changes the whole output. CLICK opens metronome mode, volume and count-in.'],
  ['1–4 / MAIN','The four keys follow the labels below the LCD. 4 opens Help on MAIN and returns to MAIN from another view or dialog.']
 ]],
 ['Library, names and saving',[
  ['Tabs / Back / ×','My Songs, My Sounds, Pals, Plug-ins and Help share one window. Left/Right switches a focused tab. Back returns to the previous Library tab; × closes. Your tab and scroll position are remembered.'],
  ['SAVE / My Songs','SAVE sits between MAIN and LIBRARY in the studio header. It adds the current song to My Songs or updates its loaded saved copy. Working edits also autosave to this device and your connected ship.'],
  ['Listen to a saved song','Each My Songs row has Listen beside Load. Listen previews the saved version without replacing your working song or unsaved edits. It changes to Stop; Stop or × restores your studio. Space pauses and resumes. Time and progress stay inside the row; footer Stop remains available when the row is out of view. Saved previews work offline, and listening does not change Last Opened order. Use Load when you want to edit a saved song.'],
  ['Names','Click LCD names or saved-song names to edit in place. Enter or a click elsewhere keeps a name; Escape cancels.'],
  ['Duplicate saved song','A saved row’s Duplicate creates a separate private copy. Its name is editable afterward; the loaded song stays as it was.'],
  ['Saved songs only','The Library lists saved copies. LOADED marks the copy in your studio. Use SAVE to keep later edits in that entry. Last Opened sorts successful song loads most recent first; cancelled loads do not count.'],
  ['Offline','Working edits and saves stay on this device and queue for your ship. Sharing saves that song first if needed. Unrelated queued items do not block it. Retry Sync keeps failed items available; Reconnect restores the ship connection.']
 ]],
 ['Files and My Sounds',[
  ['Export song','Each saved song has an Export action for its complete .ur808 file: instruments, pad banks, synthesis, effects, sequences, tracks, notes, volume, pitch bends, effect curves, tempo changes, and arrangement. Save your latest edits first.'],
  ['Export instrument','In My Sounds, Export Instrument downloads the named current instrument and all four pad banks. A saved sound’s Export downloads that specific sound.'],
  ['Import song / instrument','Import Song is at the top of My Songs; Import Instrument is in My Sounds. Song files add private saved copies without replacing the current song. Choose Load when ready. Instrument files add to My Sounds. You can also drop one .ur808 file onto Library.'],
  ['My Sounds','Click a folder to open or close it. Click a sound to hear it, double-click or choose Load to use it. Browse All Instruments opens the full folder browser for factory sounds and folder management.'],
  ['Save sound','In the sound editor, Save Sound asks for a name and optional folder. Whole instruments and individual pad sounds remain distinct.']
 ]],
 ['Pals, borrowing and sharing',[
  ['Share with pals','Save a song, then Share With Pals. The button turns green and reads SHARED when sharing is confirmed; click SHARED again to make it private. The selected song’s pending save finishes before sharing. Other queued saves do not block it. Only mutual, unblocked Noltbook pals can request it. Making it private stops sharing the original song.'],
  ['Listen / Stop','Every shared song has Listen, Download and Borrow Sound. Listen relays note and sound settings into browser memory; the app retains no full preview in ship state or persistent browser storage. It does not save a Library song or audio. Listen changes to Stop. Stop, or closing Library, clears the preview and restores your working song. Space can pause and resume a preview.'],
  ['Download / credits','Download saves a new song straight into My Songs, including while listening. If a song with the same ID or name is already saved, Replace uses the downloaded version in that saved song; Keep Both makes a separate private copy; × cancels. A song ID stays with renamed or edited revisions, while separate copies get their own IDs. Replacing the open studio song updates it when listening stops. Credits preserve the ordered contributor list. Saving musical changes adds your ship; listening, renaming and copying do not.'],
  ['Borrow sound','Available directly on every shared song. Choose an instrument and either all its banks or one specific pad, then give it a name and folder. It saves to My Sounds without replacing the working song.'],
  ['Add to note','When opened as a Noltbook tool, a shared saved song can be added to a note. The note refers to the original song; pals access and the hosting ship still apply.'],
  ['Files versus sharing','A .ur808 file carries the musical data and sound settings. WAM instruments/effects also need their exact plug-in versions and assets from an available source. Making the original private does not remove copies already saved by someone else.']
 ]],
 ['Plug-ins',[
  ['Instrument Editor / PLUG-IN','Load a WAM instrument or open its own interface. Synth-101 is included. The pad banks play its notes; editing is for the whole instrument. 4 returns to MAIN.'],
  ['Effects / PLUG-INS','Add up to four WAM effects to an instrument or track. Simple Distortion is included. Open, bypass, move or remove effects in the chain; plug-in effects run before the native effects.'],
  ['Library / Plug-ins','Add a public HTTPS WAM entry URL, usually ending in index.js. Add only code sources you trust. The plug-in must expose a compatible WAM 2 audio/state API. Legacy demo-page links cannot be loaded.'],
  ['Plug-in automation','Arm AUTOMATION and play. Move a supported control in the plug-in interface, or open PARAMETERS / AUTOMATION for the host sliders. Curves appear in the Piano Roll lower lane. Starting settings stay separate from track automation.'],
  ['Downloads and samples','Plug-in code and factory samples load directly in your browser. Songs save compact settings and source references, with a 32 KiB state limit per plug-in. Audio embedded in large preset state needs separate asset support.'],
  ['Pals and files','LISTEN loads the required plug-ins before playing. Download and Borrow Sound retain the source references. Another listener needs an available source for plug-in files and samples; files that exist only on your computer cannot be fetched by pals.']
 ]],
 ['Sequences and Piano Roll',[
  ['Song / Sequence / Track','Songs contain sequences; each sequence owns its tracks. Tracks refer to shared rack instruments and can contain notes from more than one instrument.'],
  ['New / duplicate','New tracks and sequences start blank. Duplicate Track or Duplicate Sequence copies their notes, volume and effect curves. New and duplicated tracks go after the last track; deleting a track moves the tracks after it up one number.'],
  ['Song timeline','Add whole named sequences, drag their blocks to reorder, set repeats or duplicate placements. Click the ruler to seek. FIT, zoom and FOLLOW navigate the arrangement. TIME SIG on the right of the LCD sequence row sets the meter for every sequence; Song view exposes the same setting.'],
  ['Piano Roll','SELECT drags a group selection. DRAW adds notes; Shift-drag selects while drawing. Note bodies move; end handles resize.'],
  ['Velocity / volume drawing','Choose VELOCITY or VOLUME in the lane below the grid. Click and drag across velocity stems to paint each note’s starting strength. VOLUME draws a continuous track-wide curve, including swells and fades during held notes. 100% keeps the track’s mix level; 0% silences it. The reset arrow clears the volume curve. One Undo restores a whole stroke. Mouse and touch both work.'],
  ['Effect curves','Recorded effects appear beside VELOCITY and VOLUME in the lower-lane selector, labelled by control and target. Choose one, then drag its blue curve with mouse or touch. The reset arrow clears that curve; Undo restores a stroke or reset. Knobs follow their curves during playback. Each track keeps independent curves even when it shares an instrument.'],
  ['Alt + arrows','Nudge selected notes while plain arrows navigate banks and tracks. Add Shift to move a whole bar or octave.'],
  ['Copy / Cut / Paste','Ctrl/Command+A selects; C copies, X cuts, V pastes at the ruler cursor, and D duplicates. Clipboard notes can travel between tracks, sequences and songs with their sound data.'],
  ['Navigation / swing','The arrows beneath Sequence and Track step through existing items within Piano Roll. TIME ZOOM and KEY HEIGHT sit together in the inspector; on phones, open NOTES to reach them. Wheel scrolls pitches, Shift-wheel pans time, Ctrl-wheel zooms and touch pinch navigates. FOLLOW tracks playback. Swing is per track; loop bars are shared by every track in the sequence.'],
  ['Undo / Ctrl+Z','Undo restores musical edits, recording takes, note gestures and structural changes.']
 ]],
 ['Instruments and sound design',[
  ['Whole instrument / one pad','Editing starts on the whole instrument. Choose One Pad for an independent override; the target banner states what will change.'],
  ['Oscillators / envelopes','Each oscillator has wave, tuning, detune and level. Separate Volume and Filter ADSR graphs can be dragged or set numerically. Drum sounds use their body circuit.'],
  ['Root / scale / filter','The three knobs below the envelopes set instrument root, scale and filter mode. In One Pad they set its note, chord and filter. Drag, wheel or use arrow keys; Home/End selects the limits.'],
  ['Modulation','Four routes connect LFO, note velocity or either envelope to pitch, cutoff, pan, drive, oscillator-two level or FM intensity. Amount sets depth and direction.'],
  ['Mono / poly','Mono uses the newest held note and returns to an older held note when the newest is released. Poly plays notes together.'],
  ['Effects','2 switches synthesis and effects. Pad effects feed instrument effects and then track effects. A muted track’s instrument can still be played live.']
 ]]
];
function renderLibraryHelp(root){
 const search=textInput(LIB.helpSearch||'','Find a control or topic…');search.type='search';search.id='libraryHelpSearch';search.setAttribute('aria-label','Find a control or topic');search.oninput=()=>{LIB.helpSearch=search.value;renderLibrary()};root.append(search);const query=(LIB.helpSearch||'').trim().toLowerCase();let count=0;
 for(const [index,[title,items]]of LIB_HELP.entries()){const matches=query?items.filter(([key,body])=>(title+' '+key+' '+body).toLowerCase().includes(query)):items;if(!matches.length)continue;count++;const topic=el('details','help-topic'),heading=el('summary','',title);topic.open=query?true:LIB.helpOpen?.has(index)||index===0&&LIB.helpOpen===undefined;topic.ontoggle=()=>{if(LIB.rendering)return;if(!LIB.helpOpen)LIB.helpOpen=new Set([0]);if(topic.open)LIB.helpOpen.add(index);else LIB.helpOpen.delete(index)};topic.append(heading);for(const [key,body]of matches){const item=el('div','help-item');item.append(el('strong','',key),el('p','',body));topic.append(item)}root.append(topic)}if(!count)root.append(el('p','library-empty','No controls match this search.'));
}
