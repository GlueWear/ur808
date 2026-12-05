:: Injected contacts fixture: ~nec is a mutual pal until the next day.
=/  b  *bowl:gall
=.  b  b(our ~zod, src ~zod, dap %ur808, now ~2026.11.29)
=/  ag  ~(. agn b)
=/  boot  on-init:ag
=.  ag  ~(. +.boot b)
=/  save  (on-poke:ag %ur808-action !>([%save 'song-1' data]))
=.  ag  ~(. +.save b)
=/  remote  ~(. ag b(src ~nec))
=/  catalog  (on-watch:remote /catalog/~nec)
?>  =(1 (lent -.catalog))
?>  ?=(~ (mole |.((on-watch:remote /song/song-1/~nec))))
?>  ?=(~ (mole |.((on-watch:remote /catalog/~bud))))
=/  stranger  ~(. ag b(src ~bud))
?>  ?=(~ (mole |.((on-watch:stranger /catalog/~bud))))
=/  pub  (on-poke:ag %ur808-action !>([%publish 'song-1' %.y]))
=.  ag  ~(. +.pub b)
=.  remote  ~(. ag b(src ~nec))
=/  song  (on-watch:remote /song/song-1/~nec)
?>  =(1 (lent -.song))
:: Published updates go only to current pals, even for an existing subscription.
=/  subs  sup.b
=.  subs  (~(put by subs) ~[/catalog] [~nec /catalog/~nec])
=.  subs  (~(put by subs) ~[/song] [~nec /song/song-1/~nec])
=.  subs  (~(put by subs) ~[/stranger] [~bud /catalog/~bud])
=/  subscribed  b(sup subs)
=.  ag  ~(. ag subscribed)
=/  pub  (on-poke:ag %ur808-action !>([%publish 'song-1' %.y]))
?>  =(4 (lent -.pub))
:: A refresh starts only graph-derived watches, no client-supplied friend list.
=.  ag  ~(. +.pub b)
=/  refresh  (on-poke:ag %ur808-action !>([%refresh ~]))
?>  =(2 (lent -.refresh))
=.  ag  ~(. +.refresh b)
=/  listen  (on-poke:ag %ur808-action !>([%listen ~nec 'remote-song']))
?>  =(1 (lent -.listen))
=.  ag  ~(. +.listen b)
:: Feed payloads are metadata only; song parameters have a separate private path.
=/  catalog-json
  %-  pairs:enjs:format
  ~[['author' s+'~nec'] ['songs' a+~]]
=/  fed  (on-agent:ag /catalog/~nec [%fact %json !>(catalog-json)])
=.  ag  ~(. +.fed b)
=/  preview-json
  %-  pairs:enjs:format
  :~  ['id' s+'remote-song']
      ['title' s+'Remote song']
      ['author' s+'~nec']
      ['published' b+%.y]
      ['updated' s+'2026-11-29T00:00:00Z']
      ['data' data]
  ==
?>  ?=(%o -.preview-json)
=/  previewed  (on-agent:ag /listen/~nec/remote-song [%fact %json !>(preview-json)])
?>  =(1 (lent -.previewed))
=.  ag  ~(. +.previewed b)
:: Wrong host/id facts cannot be substituted into the active listening session.
=/  wrong
  preview-json(p (~(put by p.preview-json) 'author' s+'~bud'))
?>  ?=(~ (mole |.((on-agent:ag /listen/~nec/remote-song [%fact %json !>(wrong)]))))
:: Revocation drops caches, leaves both watches, and restores the local session.
=/  tomorrow  b(now ~2026.11.30)
=.  ag  ~(. ag tomorrow)
=/  revoke  (on-poke:ag %ur808-action !>([%refresh ~]))
?>  =(4 (lent -.revoke))
=.  ag  ~(. +.revoke tomorrow)
=.  remote  ~(. ag tomorrow(src ~nec))
?>  ?=(~ (mole |.((on-watch:remote /song/song-1/~nec))))
:: An already-open subscription is kicked on the next publication, too.
=.  ag  ~(. ag subscribed(now ~2026.11.30))
=/  update  (on-poke:ag %ur808-action !>([%publish 'song-1' %.y]))
?>  =(4 (lent -.update))
%passed
