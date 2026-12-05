:: Execute the real agent's installation, migration, ordinary song actions and reloads.
=/  types
  |%
  +$  stored-song  [id=@t title=@t updated=@da published=? data=json]
  +$  old-state
    $:  %2
        working=(unit json)
        songs=(map @t stored-song)
        presets=(map @t json)
        following=(set @p)
        peers=(map @p json)
        listening=(unit [host=@p id=@t])
    ==
  +$  first-state
    $:  %1
        working=(unit json)
        songs=(map @t stored-song)
        presets=(map @t json)
        following=(set @p)
        peers=(map @p json)
        listening=(unit [host=@p id=@t])
        preview=(unit json)
    ==
  +$  current-state
    $:  %3
        working=(unit json)
        songs=(map @t stored-song)
        presets=(map @t json)
        following=(set @p)
        peers=(map @p json)
        listening=(unit [host=@p id=@t])
        bundled=(set @t)
    ==
  --
=/  b  *bowl:gall
=.  b  b(our ~zod, src ~zod, dap %ur808, now ~2026.12.5)
=/  read-state
  |=  a=agent:gall
  ^-  json
  =/  peek  (on-peek:a /x/state)
  ?>  ?=(^ peek)
  ?>  ?=(^ u.peek)
  !<(json q.u.u.peek)
=/  rows
  |=  a=agent:gall
  ^-  (list json)
  =/  songs  (field:ud (read-state a) 'songs')
  ?>  ?=(%a -.songs)
  p.songs
=/  row
  |=  [a=agent:gall id=@t]
  ^-  json
  (snag 0 (skim (rows a) |=(j=json =(s+id (field:ud j 'id')))))
=/  load-old
  |=  [who=@p old=old-state:types]
  ^-  agent:gall
  =/  bowl  b(our who, src who)
  =/  fresh  ~(. agn bowl)
  =/  loaded  (on-load:fresh !>(old))
  ~(. +.loaded bowl)
:: New installs get one normal private song and no working music.
=/  fresh  ~(. agn b)
=/  boot  on-init:fresh
?>  =(1 (lent -.boot))
=/  installed  ~(. +.boot b)
?>  =(1 (lent (rows installed)))
?>  =(~ (field:ud (read-state installed) 'working'))
=/  demo  (row installed id:ub)
?>  =(s+'Neon Horizon' (field:ud demo 'title'))
?>  =(b+%.n (field:ud demo 'published'))
=/  expected  data:ub
?>  ?=(%o -.expected)
=.  expected  expected(p (~(put by p.expected) 'songUid' s+'bundle-neon-horizon-0x0'))
?>  =(expected (field:ud demo 'data'))
?>  =(expected (session-check:ud expected))
=/  private-catalog  (on-watch:installed /catalog/~zod)
?>  ?=([[%give %fact ~ %json *] ~] -.private-catalog)
=/  [paths=(list path) m=mark v=vase]  +>.i.-.private-catalog
?>  =(a+~ (field:ud !<(json v) 'songs'))
=/  saved  on-save:installed
=/  current  !<(current-state:types saved)
?>  (~(has in bundled.current) id:ub)
=/  loaded  (on-load:fresh saved)
=/  reloaded  ~(. +.loaded b)
?>  =(saved on-save:reloaded)
:: The ordinary Delete action is remembered across app upgrades.
=/  deleted  (on-poke:installed %ur808-action !>([%delete id:ub]))
=/  deleted-client  ~(. +.deleted b)
?>  =(~ (rows deleted-client))
=/  loaded  (on-load:fresh on-save:deleted-client)
=/  deleted-reloaded  ~(. +.loaded b)
?>  =(~ (rows deleted-reloaded))
:: The ordinary Save action can rename or edit the bundled song without a reset.
=/  edited  expected(p (~(put by p.expected) 'title' s+'My edited Neon Horizon'))
=.  edited  edited(p (~(put by p.edited) 'bpm' n+'93'))
=/  stored  (on-poke:installed %ur808-action !>([%save id:ub edited]))
=/  edited-client  ~(. +.stored b)
=/  loaded  (on-load:fresh on-save:edited-client)
=/  edited-reloaded  ~(. +.loaded b)
?>  =(edited (field:ud (row edited-reloaded id:ub) 'data'))
?>  =(1 (lent (rows edited-reloaded)))
:: A v2 upgrade preserves working music, private/public entries, sounds and pals.
=/  old  *old-state:types
=/  own-song  `stored-song:types`['my-song' 'My song' now.b %.y own-data]
=/  folder  (need (de:json:html '{"kind":"ur808-folder","data":{"name":"My sounds","parent":""}}'))
=/  peer  (need (de:json:html '{"author":"~nec","songs":[]}'))
=.  old
  old(working `own-data, songs (malt ~[['my-song' own-song]]), presets (malt ~[['folder' folder]]), following (silt ~[~nec]), peers (malt ~[[~nec peer]]), listening `[~nec 'pal-song'])
=/  upgraded  (load-old ~zod old)
=/  upgraded-state  !<(current-state:types on-save:upgraded)
?>  =(working.old working.upgraded-state)
?>  =(songs.old (~(del by songs.upgraded-state) id:ub))
?>  =(presets.old presets.upgraded-state)
?>  =(following.old following.upgraded-state)
?>  =(peers.old peers.upgraded-state)
?>  =(listening.old listening.upgraded-state)
?>  =(2 (lent (rows upgraded)))
:: The older full-preview state also upgrades without retaining preview audio/data.
=/  first  *first-state:types
=.  first
  first(working working.old, songs songs.old, presets presets.old, following following.old, peers peers.old, listening listening.old, preview `s+'old remote preview')
=/  first-fresh  ~(. agn b)
=/  first-load  (on-load:first-fresh !>(first))
=/  first-upgraded  ~(. +.first-load b)
?>  =(on-save:upgraded on-save:first-upgraded)
:: Mignes already owns the original: retain it even after its music was edited.
=/  original-data  data:ub
?>  ?=(%o -.original-data)
=.  original-data  original-data(p (~(put by p.original-data) 'bpm' n+'81'))
=.  original-data  original-data(p (~(put by p.original-data) 'songUid' s+'my-original-identity'))
=/  original  `stored-song:types`[source-id:ub 'My renamed original' now.b %.n original-data]
=/  original-old  old(songs (malt ~[[source-id:ub original]]))
=/  original-client  (load-old source-ship:ub original-old)
=/  original-current  !<(current-state:types on-save:original-client)
?>  =(songs.original-old songs.original-current)
?>  (~(has in bundled.original-current) id:ub)
:: Old uncredited imports are recognized by music even after a rename.
=/  imported  data:ub
?>  ?=(%o -.imported)
=.  imported  imported(p (~(del by p.imported) 'songUid'))
=.  imported  imported(p (~(del by p.imported) 'lineage'))
=.  imported  imported(p (~(put by p.imported) 'title' s+'Renamed old import'))
=/  imported-song  `stored-song:types`['old-import' 'Renamed old import' now.b %.n imported]
=/  imported-old  old(songs (malt ~[['old-import' imported-song]]))
=/  imported-client  (load-old ~nec imported-old)
=/  imported-current  !<(current-state:types on-save:imported-client)
?>  =(songs.imported-old songs.imported-current)
?>  (~(has in bundled.imported-current) id:ub)
:: Existing identified copies are recognized even after their music changes.
=/  identified  data:ub
?>  ?=(%o -.identified)
=.  identified  identified(p (~(put by p.identified) 'bpm' n+'93'))
=/  identified-song  `stored-song:types`['identified-copy' 'Edited existing copy' now.b %.n identified]
=/  identified-old  old(songs (malt ~[['identified-copy' identified-song]]))
=/  identified-client  (load-old ~nec identified-old)
=/  identified-current  !<(current-state:types on-save:identified-client)
?>  =(songs.identified-old songs.identified-current)
?>  (~(has in bundled.identified-current) id:ub)
:: A full library loses no user files; the demo arrives when a slot opens.
=/  entries
  %+  turn  (gulf 0 63)
  |=  n=@ud
  ^-  [@t stored-song:types]
  =/  id=@t  (cat 3 'full-' (scot %ud n))
  [id [id 'My song' now.b %.n own-data]]
=/  full-old  old(songs (malt entries))
=/  full  (load-old ~zod full-old)
=/  full-current  !<(current-state:types on-save:full)
?>  =(songs.full-old songs.full-current)
?>  =(~ bundled.full-current)
=/  freed  (on-poke:full %ur808-action !>([%delete 'full-0']))
=/  full-with-demo  ~(. +.freed b)
=/  full-after  !<(current-state:types on-save:full-with-demo)
?>  =(64 (lent (rows full-with-demo)))
?>  (~(has in bundled.full-after) id:ub)
?>  =((~(del by songs.full-old) 'full-0') (~(del by songs.full-after) id:ub))
:: Owners get separate permanent IDs, including long comet identities.
=/  other-fresh  ~(. agn b(our ~nec, src ~nec))
=/  other-boot  on-init:other-fresh
=/  other  ~(. +.other-boot b(our ~nec, src ~nec))
?>  !=((field:ud expected 'songUid') (field:ud (field:ud (row other id:ub) 'data') 'songUid'))
=/  comet=@p  `@p`0xffff.ffff.ffff.ffff.ffff.ffff.ffff.ffff
=/  comet-fresh  ~(. agn b(our comet, src comet))
=/  comet-boot  on-init:comet-fresh
=/  comet-client  ~(. +.comet-boot b(our comet, src comet))
=/  comet-data  (field:ud (row comet-client id:ub) 'data')
?>  =(comet-data (session-check:ud comet-data))
:: Emit compact install metadata. The full body was compared with `expected`
:: above; the runner joins that verified body to its native per-ship identity.
=/  emitted  (row installed id:ub)
?>  ?=(%o -.emitted)
=/  identity  (pairs:enjs:format ~[['songUid' (field:ud expected 'songUid')]])
=.  emitted  emitted(p (~(put by p.emitted) 'data' identity))
=/  emitted-state  (read-state installed)
?>  ?=(%o -.emitted-state)
=.  emitted-state  emitted-state(p (~(put by p.emitted-state) 'songs' a+~[emitted]))
(en:json:html emitted-state)
