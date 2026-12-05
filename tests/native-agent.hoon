:: Run the actual Gall agent door, including the dbug wrapper, without a pier.
=/  b  *bowl:gall
=.  b  b(our ~zod, src ~zod, dap %ur808, now ~2026.11.29)
=/  ag  ~(. agn b)
=/  boot  on-init:ag
?>  =(1 (lent -.boot))
=.  ag  ~(. +.boot b)
:: The studio subscription must not require any Noltbook scry to save privately.
=.  b  b(sup (~(put by sup.b) ~[/studio] [~zod /ui]))
=.  ag  ~(. ag b)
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
=/  read-song
  |=  a=agent:gall
  ^-  json
  =/  songs  (field (read-state a) 'songs')
  ?>  ?=(%a -.songs)
  (snag 0 (skim p.songs |=(j=json =(s+'song-1' (field j 'id')))))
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
?>  =(~ (field (read-state ag) 'working'))
=/  saved  (on-poke:ag %ur808-action !>([%working data]))
=.  ag  ~(. +.saved b)
?>  =(data (field (read-state ag) 'working'))
=/  saved  (on-poke:ag %ur808-action !>([%save 'song-1' data]))
=.  ag  ~(. +.saved b)
=/  own  (on-watch:ag /ui)
?>  ?=(^ (facts -.own))
:: The owner can see its private library; other ships cannot poke or peek it.
=/  remote  ~(. ag b(src ~nec))
?>  ?=(~ (mole |.((on-poke:remote %ur808-action !>([%working data])))))
?>  ?=(~ (mole |.((on-watch:remote /ui))))
?>  ?=(~ (mole |.((on-peek:remote /x/state))))
?>  ?=(~ (mole |.((on-watch:remote /catalog/~zod))))
?>  ?=(~ (mole |.((on-watch:ag /song/song-1/~zod))))
=/  pub  (on-poke:ag %ur808-action !>([%publish 'song-1' %.y]))
=.  ag  ~(. +.pub b)
=/  catalog  (on-watch:ag /catalog/~zod)
?>  =(1 (lent (facts -.catalog)))
=/  published  (on-watch:ag /song/song-1/~zod)
?>  =(1 (lent (facts -.published)))
=/  all  (facts -.published)
?>  ?=(^ all)
?>  =(data (field i.all 'data'))
=/  lib  (field (read-state ag) 'songs')
?>  ?=(%a -.lib)
?>  =(2 (lent p.lib))
:: Instrument patches and full songs survive Gall save/load.
?>  ?=(^ p.lib)
=/  s  (read-song ag)
=/  pads  (field (field s 'data') 'pads')
?>  ?=(%a -.pads)
?>  ?=(^ p.pads)
=/  patch  (field i.p.pads 'patch')
=/  sound  (on-poke:ag %ur808-action !>([%preset 'preset-1' patch]))
=.  ag  ~(. +.sound b)
=/  before  (read-state ag)
=/  snap  on-save:ag
=/  fresh  ~(. agn b)
=/  loaded  (on-load:fresh snap)
=/  restored  ~(. +.loaded b)
?>  =(before (read-state restored))
:: Unpublish and delete revoke the public song path immediately.
=/  unpublished  (on-poke:ag %ur808-action !>([%publish 'song-1' %.n]))
=.  ag  ~(. +.unpublished b)
?>  ?=(~ (mole |.((on-watch:ag /song/song-1/~zod))))
=/  dropped  (on-poke:ag %ur808-action !>([%delete 'song-1']))
=.  ag  ~(. +.dropped b)
=/  remaining  (field (read-state ag) 'songs')
?>  ?=(%a -.remaining)
?>  =(1 (lent p.remaining))
?>  ?=(^ p.remaining)
?>  =(s+'bundled-neon-horizon' (field i.p.remaining 'id'))
%passed
