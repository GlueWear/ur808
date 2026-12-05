:: Two independent Gall agents, with mutual Noltbook contacts injected by runner.
=/  b  *bowl:gall
=.  b  b(our ~zod, src ~zod, dap %ur808, now ~2026.11.29)
=/  pb  b(our ~nec, src ~nec)
=/  client  ~(. agn b)
=/  publisher  ~(. agn pb)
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
=/  cached-peer
  |=  a=agent:gall
  ^-  json
  =/  peers  (field (read-state a) 'peers')
  ?>  ?=(%a -.peers)
  (snag 0 p.peers)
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
=/  has-card
  |=  [cards=(list card:agent:gall) expected=card:agent:gall]
  ^-  ?
  (lien cards |=(c=card:agent:gall =(c expected)))
=/  watch  `card:agent:gall`[%pass /catalog/~nec %agent [~nec %ur808] %watch /catalog/~zod]
=/  leave  `card:agent:gall`[%pass /catalog/~nec %agent [~nec %ur808] %leave ~]
:: Refresh must renew an existing pal, even if an earlier watch never succeeded.
=/  fresh  (on-poke:client %ur808-action !>([%refresh ~]))
?>  (has-card -.fresh watch)
=.  client  ~(. +.fresh b)
=/  again  (on-poke:client %ur808-action !>([%refresh ~]))
?>  =(3 (lent -.again))
?>  (has-card -.again leave)
?>  (has-card -.again watch)
=.  client  ~(. +.again b)
:: A refused watch is visible and distinct from a valid empty catalog.
=/  refused  (on-agent:client /catalog/~nec [%watch-ack [~ ~]])
?>  =(1 (lent -.refused))
=.  client  ~(. +.refused b)
?>  =(a+~ (field (cached-peer client) 'songs'))
=/  error  (field (cached-peer client) 'error')
?>  ?=(%s -.error)
:: Durable following state cannot prevent renewal after an app reload.
=/  saved  on-save:client
=/  clean  ~(. agn b)
=/  loaded  (on-load:clean saved)
=.  client  ~(. +.loaded b)
=/  retry  (on-poke:client %ur808-action !>([%refresh ~]))
?>  (has-card -.retry leave)
?>  (has-card -.retry watch)
=.  client  ~(. +.retry b)
:: Read a real private publisher catalog, then deliver its fact to the subscriber.
=/  saved  (on-poke:publisher %ur808-action !>([%save 'song-1' data]))
=.  publisher  ~(. +.saved pb)
=/  remote  ~(. publisher pb(src ~zod))
=/  catalog  (on-watch:remote /catalog/~zod)
=/  received  (on-agent:client /catalog/~nec [%fact %json !>((snag 0 (facts -.catalog)))])
=.  client  ~(. +.received b)
?>  =(a+~ (field (cached-peer client) 'songs'))
=/  peer  (cached-peer client)
?>  ?=(%o -.peer)
?>  !(~(has by p.peer) 'error')
=/  ack  (on-agent:client /catalog/~nec [%watch-ack ~])
?>  =(~ -.ack)
:: Publish after the watch exists: the actual outgoing fact contains the song.
=.  pb  pb(sup (~(put by sup.pb) ~[/catalog-client] [~zod /catalog/~zod]))
=.  publisher  ~(. publisher pb)
=/  shared  (on-poke:publisher %ur808-action !>([%publish 'song-1' %.y]))
?>  =(2 (lent -.shared))
=.  publisher  ~(. +.shared pb)
=/  received  (on-agent:client /catalog/~nec [%fact %json !>((snag 1 (facts -.shared)))])
=.  client  ~(. +.received b)
=/  songs  (field (cached-peer client) 'songs')
?>  ?=(%a -.songs)
?>  =(1 (lent p.songs))
?>  =(s+'song-1' (field (snag 0 p.songs) 'id'))
?>  =(~ (field (snag 0 p.songs) 'data'))
:: Millisecond timestamps must round-trip, while malformed values stay rejected.
=/  timestamp  (field (snag 0 p.songs) 'updated')
?>  ?=(%n -.timestamp)
=/  shared-catalog  (snag 1 (facts -.shared))
?>  ?=(%o -.shared-catalog)
=/  metadata  (snag 0 p.songs)
?>  ?=(%o -.metadata)
?>  %+  levy  `(list json)`~[b+%.y ~ (numb:enjs:format 8.640.000.000.000.001) (need (de:json:html '1.5'))]
    |=  bad=json
    =/  bad-song  metadata(p (~(put by p.metadata) 'updated' bad))
    =/  bad-catalog  shared-catalog(p (~(put by p.shared-catalog) 'songs' a+~[bad-song]))
    ?=(~ (mole |.((on-agent:client /catalog/~nec [%fact %json !>(bad-catalog)]))))
:: Listen requests and validates the full published parameters separately.
=/  listen  (on-poke:client %ur808-action !>([%listen ~nec 'song-1']))
=.  client  ~(. +.listen b)
=/  remote  ~(. publisher pb(src ~zod))
=/  song  (on-watch:remote /song/song-1/~zod)
=/  before-preview  on-save:client
=/  preview  (on-agent:client /listen/~nec/song-1 [%fact %json !>((snag 0 (facts -.song)))])
?>  =(data (field (field (snag 0 (facts -.preview)) 'preview') 'data'))
=.  client  ~(. +.preview b)
:: The full payload is an outgoing UI event, never a retained Gall field.
?>  =(before-preview on-save:client)
=/  snap  (read-state client)
?>  ?=(%o -.snap)
?>  !(~(has by p.snap) 'preview')
?>  =(s+'song-1' (field (field snap 'listening') 'id'))
:: A kicked catalog cannot leave stale songs displayed; the retry can recover.
=/  kicked  (on-agent:client /catalog/~nec [%kick ~])
?>  (has-card -.kicked watch)
=.  client  ~(. +.kicked b)
?>  =(a+~ (field (cached-peer client) 'songs'))
=/  peer  (cached-peer client)
?>  ?=(%o -.peer)
?>  (~(has by p.peer) 'error')
=/  catalog  (on-watch:remote /catalog/~zod)
=/  received  (on-agent:client /catalog/~nec [%fact %json !>((snag 0 (facts -.catalog)))])
=.  client  ~(. +.received b)
?>  !=(a+~ (field (cached-peer client) 'songs'))
:: Unpublishing and deleting remove metadata and prohibit full-song access.
=/  private  (on-poke:publisher %ur808-action !>([%publish 'song-1' %.n]))
=.  publisher  ~(. +.private pb)
=/  received  (on-agent:client /catalog/~nec [%fact %json !>((snag 1 (facts -.private)))])
=.  client  ~(. +.received b)
?>  =(a+~ (field (cached-peer client) 'songs'))
=/  remote  ~(. publisher pb(src ~zod))
?>  ?=(~ (mole |.((on-watch:remote /song/song-1/~zod))))
=/  kicked  (on-agent:client /listen/~nec/song-1 [%kick ~])
=.  client  ~(. +.kicked b)
?>  =(~ (field (read-state client) 'listening'))
=/  deleted  (on-poke:publisher %ur808-action !>([%delete 'song-1']))
=.  publisher  ~(. +.deleted pb)
=/  received  (on-agent:client /catalog/~nec [%fact %json !>((snag 1 (facts -.deleted)))])
=.  client  ~(. +.received b)
?>  =(a+~ (field (cached-peer client) 'songs'))
:: Pal revocation clears the cache and ignores facts already in flight.
=/  tomorrow  b(now ~2026.11.30)
=.  client  ~(. client tomorrow)
=/  revoked  (on-poke:client %ur808-action !>([%refresh ~]))
?>  (has-card -.revoked leave)
?>  !(has-card -.revoked watch)
=.  client  ~(. +.revoked tomorrow)
?>  =(a+~ (field (read-state client) 'peers'))
=/  late  (on-agent:client /catalog/~nec [%fact %json !>((snag 0 (facts -.catalog)))])
?>  =(~ -.late)
=.  publisher  ~(. publisher pb(now ~2026.11.30, src ~zod))
?>  ?=(~ (mole |.((on-watch:publisher /catalog/~zod))))
%passed
