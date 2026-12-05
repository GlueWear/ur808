::  ur-808: local parameter library and pal-only song distribution.
::  Rendering, synthesis and the audio clock run entirely in the browser.
/-  *ur808
/+  default-agent, dbug, server, ud=ur808-data, ua=ur808-assets, ub=ur808-bundled-song
|%
+$  state-1
  $:  %1
      working=(unit json)
      songs=(map @t song)
      presets=(map @t json)
      following=(set @p)
      peers=(map @p json)
      listening=(unit [host=@p id=@t])
      preview=(unit json)
  ==
+$  state-2
  $:  %2
      working=(unit json)
      songs=(map @t song)
      presets=(map @t json)
      following=(set @p)
      peers=(map @p json)
      listening=(unit [host=@p id=@t])
  ==
+$  state-3
  $:  %3
      working=(unit json)
      songs=(map @t song)
      presets=(map @t json)
      following=(set @p)
      peers=(map @p json)
      listening=(unit [host=@p id=@t])
      bundled=(set @t)
  ==
+$  card  card:agent:gall
:: Ignore names and personal playback settings when recognizing an old import.
++  song-music
  |=  j=json
  ^-  json
  ?>  ?=(%o -.j)
  =/  keys=(list @t)  ~['songUid' 'lineage' 'title' 'master' 'countIn' 'click' 'clickLevel']
  =/  fields=(map @t json)  p.j
  |-  ^-  json
  ?~  keys  [%o fields]
  $(keys t.keys, fields (~(del by fields) i.keys))
++  seed-bundled
  |=  [s=state-3 now=@da who=@p]
  ^-  state-3
  ?:  (~(has in bundled.s) id:ub)  s
  =/  template  data:ub
  =/  music  (song-music template)
  =/  known=?
    %+  lien  ~(val by songs.s)
    |=  saved=song
    ?|  =(id.saved id:ub)
        &(=(who source-ship:ub) =(id.saved source-id:ub))
        ?&  ?=(%o -.data.saved)
            (~(has by p.data.saved) 'songUid')
            =((field:ud template 'songUid') (field:ud data.saved 'songUid'))
        ==
        =((song-music data.saved) music)
    ==
  ?:  known  s(bundled (~(put in bundled.s) id:ub))
  :: A full library is preserved. Retry after its next deletion or upgrade.
  ?:  (gte ~(wyt by songs.s) 64)  s
  =/  data  (session-check:ud template)
  ?>  ?=(%o -.data)
  :: Each ship receives its own song identity; remixes from different owners
  :: must not collide merely because both started with the bundled demo.
  =/  ship-key=@t
    (crip (skip (trip (scot %ux who)) |=(c=@tD =(c '.'))))
  =.  data  data(p (~(put by p.data) 'songUid' s+(cat 3 'bundle-neon-horizon-' ship-key)))
  =/  demo=song  [id:ub (so:dejs:format (field:ud data 'title')) now %.n data]
  s(songs (~(put by songs.s) id:ub demo), bundled (~(put in bundled.s) id:ub))
++  manifest
  ^-  @t
  '{"noltbookVersion":"365K","version":"0.12.14","title":"ur-808","summary":"A procedural drum machine and synthesizer. Make a beat, borrow a sound, share a song.","permissions":["media"],"launch":{"href":"/apps/ur808","target":"embedded","width":1000,"height":900,"media":true},"artifact":{"label":"ur-808","href":"/apps/ur808","width":760,"height":760,"media":true},"actions":[{"id":"open","kind":"open","label":"Play ur-808","description":"Open your drum machine.","href":"/apps/ur808","target":"embedded","width":1000,"height":900,"media":true}]}'
++  ui
  |=  j=json
  ^-  card
  [%give %fact ~[/ui] %json !>(j)]
++  note
  |=  text=@t
  ^-  card
  (ui (frond:enjs:format 'note' s+text))
++  pals
  |=  =bowl:gall
  ^-  (set @p)
  =/  got
    %-  mole
    |.  .^(json %gx /(scot %p our.bowl)/noltbook/(scot %da now.bowl)/api/contacts/json)
  ?~  got  ~
  =/  read  (mole |.((pal-list:ud u.got)))
  ?~(read ~ (~(del in u.read) our.bowl))
++  allowed
  |=  [=bowl:gall who=@p]
  ^-  ?
  |(=(who our.bowl) (~(has in (pals bowl)) who))
++  catalog
  |=  [our=@p songs=(map @t song)]
  ^-  json
  %-  pairs:enjs:format
  :~  ['author' s+(scot %p our)]
      ['songs' a+(turn (skim ~(val by songs) |=(s=song published.s)) |=(s=song (song-json:ud our s %.n)))]
  ==
++  unavailable-peer
  |=  host=@p
  ^-  json
  %-  pairs:enjs:format
  :~  ['author' s+(scot %p host)]
      ['songs' a+~]
      ['error' s+'Cannot connect to this pal\'s ur-808. Refresh to retry.']
  ==
++  snapshot
  |=  [=bowl:gall s=state-3]
  ^-  json
  %-  pairs:enjs:format
  :~  ['our' s+(scot %p our.bowl)]
      ['working' ?~(working.s ~ u.working.s)]
      ['songs' a+(turn ~(val by songs.s) |=(s=song (song-json:ud our.bowl s %.y)))]
      ['presets' a+(turn ~(tap by presets.s) |=([id=@t data=json] (pairs:enjs:format ~[['id' s+id] ['data' data]])))]
      ['peers' a+~(val by peers.s)]
      ['listening' ?~(listening.s ~ (pairs:enjs:format ~[['host' s+(scot %p host.u.listening.s)] ['id' s+id.u.listening.s]]))]
  ==
++  public-updates
  |=  [=bowl:gall songs=(map @t song)]
  ^-  (list card)
  =/  listeners=(list [who=@p =path])
    %+  skim  ~(val by sup.bowl)
    |=  [who=@p =path]
    |(?=([%catalog @ ~] path) ?=([%song @ @ ~] path))
  ?:  =(~ listeners)  ~
  =/  pal-set  (pals bowl)
  %-  zing
  %+  turn  listeners
  |=  [who=@p =path]
  ^-  (list card)
  ?.  |(?=([%catalog @ ~] path) ?=([%song @ @ ~] path))  ~
  ?.  |(=(who our.bowl) (~(has in pal-set) who))
    ~[[%give %kick ~[path] ~]]
  ?:  ?=([%catalog @ ~] path)
    ~[[%give %fact ~[path] %json !>((catalog our.bowl songs))]]
  ?>  ?=([%song @ @ ~] path)
  =/  id=@t  i.t.path
  =/  song  (~(get by songs) id)
  ?~  song  ~[[%give %kick ~[path] ~]]
  ?.  published.u.song  ~[[%give %kick ~[path] ~]]
  ~[[%give %fact ~[path] %json !>((song-json:ud our.bowl u.song %.y))]]
++  valid-key
  |=  id=@t
  ^-  @ta
  ?>  (key-ok:ud id)
  `@ta`id
--
%-  agent:dbug
=|  state-3
=*  state  -
^-  agent:gall
|_  =bowl:gall
+*  this  .
    def   ~(. (default-agent this %|) bowl)
++  on-init
  =.  state  (seed-bundled state now.bowl our.bowl)
  [~[[%pass /eyre-bind %arvo %e %connect [~ /apps/ur808] %ur808]] this]
++  on-save  !>(state)
++  on-load
  |=  old=vase
  ^-  (quip card _this)
  =.  state
    ?+  -.q.old  !!
      %1
      =/  previous  !<(state-1 old)
      :: Discard the old full-song preview; preserve the user's own library.
      [%3 working.previous songs.previous presets.previous following.previous peers.previous listening.previous ~]
      %2
      =/  previous  !<(state-2 old)
      [%3 working.previous songs.previous presets.previous following.previous peers.previous listening.previous ~]
      %3  !<(state-3 old)
    ==
  =.  state  (seed-bundled state now.bowl our.bowl)
  [~[[%pass /eyre-bind %arvo %e %connect [~ /apps/ur808] %ur808]] this]
++  on-poke
  |=  [=mark =vase]
  ^-  (quip card _this)
  ?+    mark  (on-poke:def mark vase)
      %ur808-action
    ?>  =(src.bowl our.bowl)
    =/  act  !<(action vase)
    ?-    -.act
        %working
      =/  data  (session-check:ud data.act)
      [~[(ui (frond:enjs:format 'saved' b+%.y))] this(working `data)]
        %save
      =/  id  (valid-key id.act)
      =/  data  (session-check:ud data.act)
      ?>  |((~(has by songs) id) (lth ~(wyt by songs) 64))
      =/  previous  (~(get by songs) id)
      :: A pre-ID browser can still save an existing song without erasing its
      :: permanent identity. An explicit replacement supplies its incoming ID.
      =/  data
        ?~  previous  data
        ?>  ?=(%o -.data)
        =/  prior  data.u.previous
        ?>  ?=(%o -.prior)
        ?:  |((~(has by p.data) 'songUid') !(~(has by p.prior) 'songUid'))  data
        (session-check:ud data(p (~(put by p.data) 'songUid' (field:ud prior 'songUid'))))
      =/  s=song  [id (so:dejs:format (field:ud data 'title')) now.bowl ?~(previous %.n published.u.previous) data]
      =.  songs  (~(put by songs) id s)
      :_  this
      [(ui (snapshot bowl state)) (public-updates bowl songs)]
        %publish
      =/  old  (~(get by songs) id.act)
      ?~  old  [~[(note 'Save the song before publishing it.')] this]
      =.  songs  (~(put by songs) id.act u.old(published on.act, updated now.bowl))
      [(weld ~[(ui (snapshot bowl state))] (public-updates bowl songs)) this]
        %delete
      =.  songs  (~(del by songs) id.act)
      =.  state  (seed-bundled state now.bowl our.bowl)
      [(weld ~[(ui (snapshot bowl state))] (public-updates bowl songs)) this]
        %preset
      =/  id  (valid-key id.act)
      =/  data  (preset-check:ud data.act)
      ?>  |((~(has by presets) id) (lth ~(wyt by presets) 256))
      =.  presets  (~(put by presets) id data)
      [~[(ui (snapshot bowl state))] this]
        %drop-preset
      =.  presets  (~(del by presets) id.act)
      [~[(ui (snapshot bowl state))] this]
        %refresh
      =/  next=(set @p)  (pals bowl)
      :: Renew existing pals too: following persists even when a watch failed.
      :: Leave first so repeated refreshes cannot accumulate subscriptions.
      =/  previous=(list @p)  ~(tap in following)
      =/  current=(list @p)  ~(tap in next)
      =.  peers  (malt (skim ~(tap by peers) |=([p=@p j=json] (~(has in next) p))))
      =.  following  next
      =/  revoked=(list card)
        ?~  listening  ~
        ?:  |(=(host.u.listening our.bowl) (~(has in next) host.u.listening))  ~
        ~[[%pass /listen/(scot %p host.u.listening)/(valid-key id.u.listening) %agent [host.u.listening %ur808] %leave ~]]
      =.  listening  ?:(?=(^ revoked) ~ listening)
      :_  this
      %+  weld
        ?~(revoked ~ (weld revoked ~[(ui (frond:enjs:format 'preview' ~))]))
      %+  weld
        (turn previous |=(p=@p `card`[%pass /catalog/(scot %p p) %agent [p %ur808] %leave ~]))
      %+  weld
        (turn current |=(p=@p `card`[%pass /catalog/(scot %p p) %agent [p %ur808] %watch /catalog/(scot %p our.bowl)]))
      ~[(ui (snapshot bowl state))]
        %listen
      ?>  (allowed bowl host.act)
      =/  id  (valid-key id.act)
      =/  cards=(list card)
        ?~  listening  ~
        ~[[%pass /listen/(scot %p host.u.listening)/(valid-key id.u.listening) %agent [host.u.listening %ur808] %leave ~]]
      =.  listening  `[host.act id]
      :_  this
      (weld cards ~[`card`[%pass /listen/(scot %p host.act)/(valid-key id) %agent [host.act %ur808] %watch /song/(valid-key id)/(scot %p our.bowl)]])
        %unlisten
      =/  cards=(list card)
        ?~  listening  ~
        ~[[%pass /listen/(scot %p host.u.listening)/(valid-key id.u.listening) %agent [host.u.listening %ur808] %leave ~]]
      [(weld cards ~[(ui (frond:enjs:format 'preview' ~))]) this(listening ~)]
    ==
      %handle-http-request
    =+  !<([eyre-id=@ta =inbound-request:eyre] vase)
    ?.  authenticated.inbound-request
      [(give-simple-payload:app:server eyre-id (login-redirect:gen:server request.inbound-request)) this]
    =/  url=tape  (trip url.request.inbound-request)
    =/  query  (find "?" url)
    =/  pax  ?~(query url (scag u.query url))
    ?:  =(pax "/apps/ur808/noltbook.json")
      :_  this
      (give-simple-payload:app:server eyre-id [[200 ~[['content-type' 'application/json'] ['cache-control' 'no-store']]] `(as-octs:mimes:html manifest)])
    =/  asset  (ua (crip pax))
    ?^  asset
      =/  asset-path=path
        (weld ~[(scot %p our.bowl) q.byk.bowl (scot %da now.bowl)] file.u.asset)
      =/  body=@  .^(@ %cx asset-path)
      :_  this
      (give-simple-payload:app:server eyre-id [[200 ~[['content-type' mime.u.asset] ['cache-control' 'public, max-age=31536000, immutable'] ['x-content-type-options' 'nosniff']]] `(as-octs:mimes:html body)])
    ?.  |(=(pax "/apps/ur808") =(pax "/apps/ur808/"))
      :_  this
      (give-simple-payload:app:server eyre-id [[404 ~[['content-type' 'text/plain']]] `(as-octs:mimes:html 'Not found')])
    =/  html-path=path
      :*  (scot %p our.bowl)
          q.byk.bowl
          (scot %da now.bowl)
          /lib/ur808/index/html
      ==
    =/  body=@  .^(@ %cx html-path)
    :_  this
    (give-simple-payload:app:server eyre-id [[200 ~[['content-type' 'text/html; charset=utf-8'] ['cache-control' 'no-store']]] `(as-octs:mimes:html body)])
  ==
++  on-watch
  |=  =path
  ^-  (quip card _this)
  ?+    path  (on-watch:def path)
      [%http-response *]  `this
      [%ui ~]
    ?>  =(src.bowl our.bowl)
    [~[[%give %fact ~ %json !>((snapshot bowl state))]] this]
      [%catalog @ ~]
    ?>  =(src.bowl (slav %p i.t.path))
    ?>  (allowed bowl src.bowl)
    [~[[%give %fact ~ %json !>((catalog our.bowl songs))]] this]
      [%song @ @ ~]
    ?>  =(src.bowl (slav %p i.t.t.path))
    ?>  (allowed bowl src.bowl)
    =/  s  (~(get by songs) i.t.path)
    ?>  ?=(^ s)
    ?>  published.u.s
    [~[[%give %fact ~ %json !>((song-json:ud our.bowl u.s %.y))]] this]
  ==
++  on-peek
  |=  =path
  ^-  (unit (unit cage))
  ?>  =(src.bowl our.bowl)
  ?+  path  (on-peek:def path)
    [%x %state ~]  ``json+!>((snapshot bowl state))
  ==
++  on-agent
  |=  [=wire =sign:agent:gall]
  ^-  (quip card _this)
  ?+    wire  (on-agent:def wire sign)
      [%catalog @ ~]
    =/  host=@p  (slav %p i.t.wire)
    ?.  (~(has in following) host)  `this
    ?.  (allowed bowl host)  `this
    ?+  -.sign  `this
      %watch-ack
      ?~  p.sign  `this
      =/  j  (unavailable-peer host)
      =.  peers  (~(put by peers) host j)
      [~[(ui (frond:enjs:format 'peer' j))] this]
      %kick
      =/  j  (unavailable-peer host)
      =.  peers  (~(put by peers) host j)
      :_  this
      ~[(ui (frond:enjs:format 'peer' j)) [%pass wire %agent [host %ur808] %watch /catalog/(scot %p our.bowl)]]
      %fact
      ?>  =(%json p.cage.sign)
      =/  j  (catalog-check:ud !<(json q.cage.sign) host)
      =.  peers  (~(put by peers) host j)
      [~[(ui (frond:enjs:format 'peer' j))] this]
    ==
      [%listen @ @ ~]
    =/  host=@p  (slav %p i.t.wire)
    =/  id=@t  i.t.t.wire
    ?.  =(`[host id] listening)  `this
    ?.  (allowed bowl host)
      :_  this(listening ~)
      ~[[%pass wire %agent [host %ur808] %leave ~] (ui (frond:enjs:format 'preview' ~))]
    ?+  -.sign  `this
      %watch-ack
      ?~  p.sign  `this
      [~[(ui (frond:enjs:format 'preview' ~)) (note 'That song is unavailable or no longer published.')] this(listening ~)]
      %kick
      [~[(ui (frond:enjs:format 'preview' ~)) (note 'That song is no longer available.')] this(listening ~)]
      %fact
      ?>  =(%json p.cage.sign)
      =/  j  (published-song-check:ud !<(json q.cage.sign) host id)
      :: Relay the validated payload to browser memory without retaining it.
      [~[(ui (frond:enjs:format 'preview' j))] this]
    ==
  ==
++  on-leave  on-leave:def
++  on-arvo
  |=  [=wire =sign-arvo]
  ^-  (quip card _this)
  ?:  =(wire /eyre-bind)  `this
  (on-arvo:def wire sign-arvo)
++  on-fail  on-fail:def
--
