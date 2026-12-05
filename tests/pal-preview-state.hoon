:: State v1 kept full previews. Migrate while retaining every own entry.
=/  types
  |%
  +$  old-song  [id=@t title=@t updated=@da published=? data=json]
  +$  old-state
    $:  %1
        working=(unit json)
        songs=(map @t old-song)
        presets=(map @t json)
        following=(set @p)
        peers=(map @p json)
        listening=(unit [host=@p id=@t])
        preview=(unit json)
    ==
  +$  new-state
    $:  %3
        working=(unit json)
        songs=(map @t old-song)
        presets=(map @t json)
        following=(set @p)
        peers=(map @p json)
        listening=(unit [host=@p id=@t])
        bundled=(set @t)
    ==
  --
=/  b  *bowl:gall
=.  b  b(our ~zod, src ~zod, dap %ur808, now ~2026.11.29)
=/  field
  |=  [j=json key=@t]
  ^-  json
  ?>  ?=(%o -.j)
  (~(got by p.j) key)
=/  read-state
  |=  a=agent:gall
  ^-  json
  =/  peek  (on-peek:a /x/state)
  ?>  ?=(^ peek)
  ?>  ?=(^ u.peek)
  !<(json q.u.u.peek)
=/  facts
  |=  cards=(list card:agent:gall)
  ^-  (list json)
  %+  murn  cards
  |=  c=card:agent:gall
  ^-  (unit json)
  ?.  ?=([%give %fact *] c)  ~
  =/  [paths=(list path) m=mark v=vase]  +>.c
  ?.  =(%json m)  ~
  `!<(json v)
=/  source
  %-  pairs:enjs:format
  :~  ['id' s+'remote-song']
      ['title' s+'Memory-only preview']
      ['author' s+'~nec']
      ['updated' (time:enjs:format now.b)]
      ['published' b+%.y]
      ['data' data]
  ==
=/  peer  (pairs:enjs:format ~[['author' s+'~nec'] ['songs' a+~]])
=/  folder  (need (de:json:html '{"kind":"ur808-folder","data":{"name":"Saved sounds","parent":""}}'))
=/  private  `old-song:types`['private-copy' 'My private song' now.b %.n data]
=/  public  `old-song:types`['shared-copy' 'My shared song' now.b %.y data]
=/  legacy  *old-state:types
=.  legacy
  legacy(working `data, songs (malt ~[['private-copy' private] ['shared-copy' public]]), presets (malt ~[['folder-1' folder]]), following (silt ~[~nec]), peers (malt ~[[~nec peer]]), listening `[~nec 'remote-song'], preview `source)
=/  fresh  ~(. agn b)
=/  migrated  (on-load:fresh !>(legacy))
=/  client  ~(. +.migrated b)
=/  current  !<(new-state:types on-save:client)
?>  =(working.legacy working.current)
?>  =(songs.legacy (~(del by songs.current) 'bundled-neon-horizon'))
?>  (~(has in bundled.current) 'bundled-neon-horizon')
?>  =(presets.legacy presets.current)
?>  =(following.legacy following.current)
?>  =(peers.legacy peers.current)
?>  =(listening.legacy listening.current)
=/  snap  (read-state client)
?>  ?=(%o -.snap)
?>  !(~(has by p.snap) 'preview')
?>  =(s+'remote-song' (field (field snap 'listening') 'id'))
:: Repeated incoming payloads do not enlarge or change the saved state at all.
=/  before  on-save:client
=/  relayed  (on-agent:client /listen/~nec/remote-song [%fact %json !>(source)])
?>  =(1 (lent -.relayed))
=.  client  ~(. +.relayed b)
?>  =(before on-save:client)
=/  again  (on-agent:client /listen/~nec/remote-song [%fact %json !>(source)])
=.  client  ~(. +.again b)
?>  =(before on-save:client)
:: UI snapshots and Gall reloads cannot replay the full preview.
=/  ui  (on-watch:client /ui)
?>  ?=([[%give %fact ~ %json *] ~] -.ui)
=/  sent  (snag 0 (facts -.ui))
?>  ?=(%o -.sent)
?>  !(~(has by p.sent) 'preview')
=/  loaded  (on-load:fresh on-save:client)
=/  restored  ~(. +.loaded b)
?>  =(before on-save:restored)
:: Revocation and failed watches still send explicit preview-end events.
=/  nack  (on-agent:client /listen/~nec/remote-song [%watch-ack [~ ~]])
?>  =(2 (lent -.nack))
=/  refused  ~(. +.nack b)
?>  =(~ (field (read-state refused) 'listening'))
=/  stopped  (on-poke:client %ur808-action !>([%unlisten ~]))
=.  client  ~(. +.stopped b)
?>  =(~ (field (read-state client) 'listening'))
=/  late  (on-agent:client /listen/~nec/remote-song [%fact %json !>(source)])
?>  =(~ -.late)
%passed
