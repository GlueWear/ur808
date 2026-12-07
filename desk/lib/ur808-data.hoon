/-  *ur808
|%
++  field
  |=  [j=json key=@t]
  ^-  json
  ?>  ?=(%o -.j)
  (~(got by p.j) key)
++  integer
  |=  [j=json low=@ud high=@ud]
  ^-  @ud
  =/  n  (ni:dejs:format j)
  ?>  &((gte n low) (lte n high))
  n
++  arr
  |=  [j=json low=@ud high=@ud]
  ^-  (list json)
  ?>  ?=(%a -.j)
  ?>  &((gte (lent p.j) low) (lte (lent p.j) high))
  p.j
++  text
  |=  [j=json limit=@ud]
  ^-  @t
  =/  s  (so:dejs:format j)
  ?>  (lte (met 3 s) limit)
  s
++  key-ok
  |=  id=@t
  ^-  ?
  &((gth (met 3 id) 0) (lte (met 3 id) 64) ((sane %ta) id))
++  object
  |=  [j=json keys=(list @t)]
  ^-  ?
  ?&  ?=(%o -.j)
      =((lent keys) ~(wyt by p.j))
      (levy keys |=(k=@t (~(has by p.j) k)))
  ==
++  envelope-check
  |=  j=json
  ^-  ?
  ?>  (object j ~['attack' 'decay' 'sustain' 'release'])
  =/  times=(list @t)  ~['attack' 'decay' 'release']
  ?>  (levy times |=(k=@t =((integer (field j k) 0 10.000) (ni:dejs:format (field j k)))))
  =/  sustain  (integer (field j 'sustain') 0 1.000)
  %.y
++  design-check
  |=  j=json
  ^-  ?
  ?>  (object j ~['v' 'amp' 'filter' 'oscillators' 'routes' 'cutoff' 'envAmount' 'filterType' 'lfoWave'])
  =/  version  (integer (field j 'v') 1 1)
  ?>  (envelope-check (field j 'amp'))
  ?>  (envelope-check (field j 'filter'))
  =/  cutoff  (integer (field j 'cutoff') 0 1.000)
  =/  amount  (integer (field j 'envAmount') 0 1.000)
  =/  kind  (integer (field j 'filterType') 0 3)
  =/  wave  (integer (field j 'lfoWave') 0 3)
  ?>  %+  levy  (arr (field j 'oscillators') 2 2)
      |=  o=json
      ?>  (object o ~['wave' 'tune' 'detune' 'level'])
      =/  wave  (integer (field o 'wave') 0 5)
      =/  tune  (integer (field o 'tune') 0 48)
      =/  detune  (integer (field o 'detune') 0 2.000)
      =/  level  (integer (field o 'level') 0 1.000)
      %.y
  %+  levy  (arr (field j 'routes') 4 4)
  |=  r=json
  ?>  (object r ~['source' 'target' 'amount'])
  =/  source  (text (field r 'source') 16)
  =/  target  (text (field r 'target') 16)
  ?>  ?=(^ (find ~[source] ~['off' 'velocity' 'lfo' 'amp' 'filter']))
  ?>  ?=(^ (find ~[target] ~['cutoff' 'pitch' 'mix' 'fm' 'pan' 'drive']))
  =/  amount  (integer (field r 'amount') 0 2.000)
  %.y
++  patch-check
  |=  j=json
  ^-  json
  ?>  (lte (met 3 (en:json:html j)) 8.192)
  ?>  ?=(%o -.j)
  =/  designed  (~(has by p.j) 'design')
  =/  patch-keys=(list @t)  ?:(designed ~['name' 'engine' 'macro' 'extra' 'design'] ~['name' 'engine' 'macro' 'extra'])
  ?>  (object j patch-keys)
  ?>  ?:(designed (design-check (field j 'design')) %.y)
  =/  name  (text (field j 'name') 160)
  =/  engine  (text (field j 'engine') 16)
  ?>  ?=(^ (find ~[engine] ~['kick' 'snare' 'hat' 'clap' 'tom' 'perc' 'bass' 'synth' 'fm' 'pad']))
  =/  macro  (arr (field j 'macro') 4 4)
  ?>  (levy macro |=(n=json =((integer n 0 1.000) (ni:dejs:format n))))
  =/  extra  (field j 'extra')
  =/  keys=(list @t)  ~['attack' 'release' 'resonance' 'detune' 'noise' 'sustain' 'fmRatio' 'fmIndex' 'filterEnv' 'pan' 'gain']
  ?>  ?=(%o -.extra)
  =/  expanded=(list @t)  (weld keys ~['wave' 'oscMix' 'oscTune' 'sub' 'lfoRate' 'lfoDepth' 'lfoTarget' 'filterType' 'keyTrack' 'transient' 'fmFeedback'])
  =.  keys  ?:(=(22 ~(wyt by p.extra)) expanded keys)
  ?>  (object extra keys)
  ?>  (levy keys |=(k=@t =((integer (field extra k) 0 1.000) (ni:dejs:format (field extra k)))))
  j
++  session-v1
  |=  j=json
  ^-  json
  ?>  (lte (met 3 (en:json:html j)) 65.536)
  ?>  (object j ~['v' 'title' 'bpm' 'swing' 'master' 'root' 'bank' 'scale' 'pads' 'patterns' 'chain'])
  ?>  =(1 (integer (field j 'v') 1 1))
  =/  title  (text (field j 'title') 256)
  =/  bpm  (integer (field j 'bpm') 40 220)
  =/  swing  (integer (field j 'swing') 0 65)
  =/  master  (integer (field j 'master') 0 1.000)
  =/  root  (integer (field j 'root') 24 84)
  =/  bank  (text (field j 'bank') 16)
  ?>  ?=(^ (find ~[bank] ~['hybrid' 'drums' 'melodic']))
  =/  scale  (text (field j 'scale') 16)
  ?>  ?=(^ (find ~[scale] ~['minor' 'major' 'pentatonic']))
  =/  pads  (arr (field j 'pads') 16 16)
  ?>  %+  levy  pads
      |=  p=json
      ?>  (object p ~['patch' 'note' 'level' 'mute' 'chord'])
      =/  patch  (patch-check (field p 'patch'))
      =/  note  (integer (field p 'note') 12 108)
      =/  level  (integer (field p 'level') 0 1.000)
      =/  mute  (bo:dejs:format (field p 'mute'))
      =/  chord  (text (field p 'chord') 12)
      ?=(^ (find ~[chord] ~['single' 'major' 'minor' 'fifth' 'seventh']))
  =/  patterns  (arr (field j 'patterns') 4 4)
  ?>  %+  levy  patterns
      |=  p=json
      %+  levy  (arr p 16 16)
      |=  row=json
      %+  levy  (arr row 16 16)
      |=(n=json =((integer n 0 127) (ni:dejs:format n)))
  =/  chain  (arr (field j 'chain') 1 16)
  ?>  (levy chain |=(n=json =((integer n 0 3) (ni:dejs:format n))))
  j
++  fx-check
  |=  j=json
  ^-  ?
  ?>  (object j ~['drive' 'tone' 'echo' 'space'])
  =/  keys=(list @t)  ~['drive' 'tone' 'echo' 'space']
  %+  levy  keys
  |=(k=@t =((integer (field j k) 0 1.000) (ni:dejs:format (field j k))))
++  instrument-check
  |=  j=json
  ^-  ?
  ?:  =(j ~)  %.y
  ?>  (object j ~['name' 'kind' 'patch' 'root' 'scale' 'level' 'pan' 'mute' 'solo' 'fx' 'bars' 'quantize' 'swing' 'pads' 'events'])
  =/  name  (text (field j 'name') 160)
  =/  kind  (text (field j 'kind') 16)
  ?>  |(=(kind 'kit') =(kind 'melodic'))
  =/  patch  (patch-check (field j 'patch'))
  =/  root  (integer (field j 'root') 12 72)
  =/  scale  (text (field j 'scale') 16)
  ?>  ?=(^ (find ~[scale] ~['minor' 'major' 'pentatonic' 'chromatic']))
  =/  level  (integer (field j 'level') 0 1.000)
  =/  pan  (integer (field j 'pan') 0 1.000)
  =/  mute  (bo:dejs:format (field j 'mute'))
  =/  solo  (bo:dejs:format (field j 'solo'))
  ?>  (fx-check (field j 'fx'))
  =/  bars  (integer (field j 'bars') 1 32)
  =/  q  (integer (field j 'quantize') 0 960)
  ?>  ?=(^ (find ~[q] ~[0 960 480 240 120 640 320 160 60]))
  =/  swing  (integer (field j 'swing') 50 75)
  ?>  %+  levy  (arr (field j 'pads') 64 64)
      |=  p=json
      ?>  (object p ~['patch' 'note' 'chord' 'level' 'mute' 'fx'])
      =/  patch  (field p 'patch')
      =/  checked  ?:(=(patch ~) ~ `(patch-check patch))
      =/  note  (integer (field p 'note') 12 127)
      =/  level  (integer (field p 'level') 0 1.000)
      =/  mute  (bo:dejs:format (field p 'mute'))
      =/  chord  (text (field p 'chord') 12)
      ?>  ?=(^ (find ~[chord] ~['single' 'major' 'minor' 'fifth' 'seventh']))
      =/  fx  (field p 'fx')
      ?:(=(fx ~) %.y (fx-check fx))
  ?>  %+  levy  (arr (field j 'events') 0 1.024)
      |=  e=json
      ?>  (object e ~['id' 'pad' 'note' 'tick' 'len' 'velocity'])
      ?>  (key-ok (so:dejs:format (field e 'id')))
      =/  pad  (integer (field e 'pad') 0 63)
      =/  note  (integer (field e 'note') 12 127)
      =/  tick  (integer (field e 'tick') 0 368.639)
      =/  len  (integer (field e 'len') 1 737.280)
      =/  velocity  (integer (field e 'velocity') 1 127)
      %.y
  %.y
++  fx-v3
  |=  j=json
  ^-  ?
  =/  keys=(list @t)  ~['drive' 'tone' 'echo' 'space' 'driveType' 'crush' 'chorus' 'delayTime' 'feedback' 'reverbSize' 'low' 'high' 'comp']
  ?>  (object j keys)
  ?>  (levy keys |=(k=@t =((integer (field j k) 0 1.000) (ni:dejs:format (field j k)))))
  =/  kind  (integer (field j 'driveType') 0 4)
  =/  delay  (integer (field j 'delayTime') 0 7)
  =/  size  (integer (field j 'reverbSize') 0 4)
  %.y
++  pad-v3
  |=  j=json
  ^-  ?
  ?>  (object j ~['patch' 'note' 'chord' 'level' 'mute' 'fx'])
  =/  p  (field j 'patch')
  =/  checked  ?:(=(p ~) ~ `(patch-check p))
  =/  note  (integer (field j 'note') 12 127)
  =/  level  (integer (field j 'level') 0 1.000)
  =/  mute  (bo:dejs:format (field j 'mute'))
  =/  chord  (text (field j 'chord') 12)
  ?>  ?=(^ (find ~[chord] ~['single' 'major' 'minor' 'fifth' 'seventh']))
  =/  fx  (field j 'fx')
  ?:(=(fx ~) %.y (fx-v3 fx))
++  wam-state
  |=  [j=json depth=@ud]
  ^-  ?
  ?>  (lte depth 12)
  ?:  =(j ~)  %.y
  ?-  -.j
    %b  %.y
    %n  (lte (met 3 p.j) 64)
    %s  ?&  (lte (met 3 p.j) 4.096)
            !=("data:" (scag 5 (trip p.j)))
            !=("blob:" (scag 5 (trip p.j)))
            !=("file:" (scag 5 (trip p.j)))
        ==
    %a  &((lte (lent p.j) 1.024) (levy p.j |=(a=json (wam-state a +(depth)))))
    %o  %+  levy  ~(tap by p.j)
        |=  [k=@t v=json]
        ?&  (lte (met 3 k) 128)
            !=(k '__proto__')
            !=(k 'prototype')
            !=(k 'constructor')
            (wam-state v +(depth))
        ==
  ==
++  wam-check
  |=  j=json
  ^-  ?
  ?>  (object j ~['v' 'uid' 'id' 'name' 'version' 'url' 'hash' 'kind' 'state' 'params' 'bypass'])
  =/  v  (integer (field j 'v') 1 1)
  ?>  (key-ok (text (field j 'uid') 64))
  =/  id  (text (field j 'id') 512)
  ?>  (gth (met 3 id) 0)
  =/  name  (text (field j 'name') 320)
  ?>  (gth (met 3 name) 0)
  =/  version  (text (field j 'version') 160)
  ?>  (gth (met 3 version) 0)
  =/  url  (text (field j 'url') 2.048)
  ?>  =("https://" (scag 8 (trip url)))
  =/  host  (slag 8 (trip url))
  =/  slash  (find "/" host)
  ?>  ?=(~ (find "@" ?~(slash host (scag u.slash host))))
  =/  hash  (text (field j 'hash') 64)
  ?>  =(64 (met 3 hash))
  ?>  (levy (trip hash) |=(c=@t (lien "0123456789abcdef" |=(a=@t =(c a)))))
  =/  kind  (text (field j 'kind') 16)
  ?>  |(=(kind 'instrument') =(kind 'effect'))
  =/  bypass  (bo:dejs:format (field j 'bypass'))
  =/  state  (field j 'state')
  ?>  (lte (met 3 (en:json:html state)) 32.768)
  ?>  (wam-state state 0)
  =/  params  (field j 'params')
  ?>  ?=(%o -.params)
  ?>  (lte ~(wyt by p.params) 256)
  %+  levy  ~(tap by p.params)
  |=  [k=@t v=json]
  ?&  (gth (met 3 k) 0)
      (lte (met 3 k) 512)
      !=(k '__proto__')
      !=(k 'prototype')
      !=(k 'constructor')
      ?=(%n -.v)
      (lte (met 3 p.v) 64)
  ==
++  wam-chain
  |=  j=json
  ^-  ?
  =/  rows  (arr j 0 4)
  ?>  (levy rows |=(p=json &((wam-check p) =(s+'effect' (field p 'kind')))))
  =/  ids  (turn rows |=(p=json (so:dejs:format (field p 'uid'))))
  =((lent ids) (lent ~(tap in (silt ids))))
++  wam-parameter
  |=  param=@t
  ^-  (unit [uid=@t id=@t])
  =/  chars  (trip param)
  ?.  =("wam:" (scag 4 chars))  ~
  =/  rest  (slag 4 chars)
  =/  split  (find ":" rest)
  ?~  split  ~
  =/  uid  (crip (scag u.split rest))
  =/  id  (crip (slag +(u.split) rest))
  ?.  &((key-ok uid) (gth (met 3 id) 0) (lte (met 3 id) 512))  ~
  `[uid id]
++  sound-v3
  |=  j=json
  ^-  ?
  ?:  =(j ~)  %.y
  ?>  ?=(%o -.j)
  =/  plain  j(p (~(del by (~(del by p.j) 'wam')) 'plugins'))
  ?>  |((object plain ~['name' 'kind' 'patch' 'root' 'scale' 'level' 'pan' 'mute' 'solo' 'fx' 'pads']) (object plain ~['name' 'kind' 'mode' 'patch' 'root' 'scale' 'level' 'pan' 'mute' 'solo' 'fx' 'pads']))
  ?>  ?:  (~(has by p.j) 'wam')
        ?&  (wam-check (field j 'wam'))
            =(s+'instrument' (field (field j 'wam') 'kind'))
            =(s+'melodic' (field j 'kind'))
        ==
      %.y
  ?>  ?:((~(has by p.j) 'plugins') (wam-chain (field j 'plugins')) %.y)
  =/  voice-mode
    ?:  (~(has by p.j) 'mode')
      (text (field j 'mode') 8)
    'poly'
  ?>  |(=(voice-mode 'poly') =(voice-mode 'mono'))
  =/  name  (text (field j 'name') 160)
  =/  kind  (text (field j 'kind') 16)
  ?>  |(=(kind 'kit') =(kind 'melodic'))
  =/  patch  (patch-check (field j 'patch'))
  =/  root  (integer (field j 'root') 12 72)
  =/  scale  (text (field j 'scale') 16)
  ?>  ?=(^ (find ~[scale] ~['minor' 'major' 'pentatonic' 'chromatic']))
  =/  level  (integer (field j 'level') 0 1.000)
  =/  pan  (integer (field j 'pan') 0 1.000)
  =/  mute  (bo:dejs:format (field j 'mute'))
  =/  solo  (bo:dejs:format (field j 'solo'))
  ?>  (fx-v3 (field j 'fx'))
  (levy (arr (field j 'pads') 64 64) pad-v3)
++  unique-ids
  |=  rows=(list json)
  ^-  ?
  =/  ids  (turn rows |=(r=json (so:dejs:format (field r 'id'))))
  =((lent ids) (lent ~(tap in (silt ids))))
++  track-volume
  |=  [j=json limit=@ud]
  ^-  ?
  (bounded-points j limit 0 1.000)
++  bounded-points
  |=  [j=json limit=@ud low=@ud high=@ud]
  ^-  ?
  =/  points  (arr j 0 1.024)
  =/  previous=(unit @ud)  ~
  |-
  ?~  points  %.y
  ?>  (object i.points ~['tick' 'value'])
  =/  tick  (integer (field i.points 'tick') 0 limit)
  =/  value  (integer (field i.points 'value') low high)
  ?>  ?~(previous %.y (gth tick u.previous))
  $(points t.points, previous [~ tick])
++  track-automation
  |=  [j=json sounds=(list json) limit=@ud]
  ^-  ?
  =/  rows  (arr j 0 64)
  =/  keys=(set @t)  ~
  |-
  ?~  rows  %.y
  =/  a  i.rows
  ?>  ?=(%o -.a)
  ?>  (object a ~['v' 'target' 'inst' 'pad' 'param' 'base' 'points'])
  =/  v  (integer (field a 'v') 1 1)
  =/  target  (text (field a 'target') 16)
  ?>  ?=(^ (find ~[target] ~['track' 'instrument' 'pad']))
  =/  param  (text (field a 'param') 1.024)
  ?>  |(?=(^ (find ~[param] ~['tone' 'drive' 'pan' 'echo' 'space' 'pitchBend'])) ?=(^ (wam-parameter param)))
  ?>  |(!=(param 'pitchBend') =(target 'track'))
  =/  ceiling  ?:(=(param 'pitchBend') 16.383 1.000)
  =/  base  (integer (field a 'base') 0 ceiling)
  =/  inst  (field a 'inst')
  =/  pad  (field a 'pad')
  ?>  ?:  =(target 'track')
        &(=(inst ~) =(pad ~))
      =/  n  (integer inst 0 63)
      ?>  !=(~ (snag n sounds))
      ?:  =(target 'pad')
        =/  p  (integer pad 0 63)
        %.y
      =(pad ~)
  =/  points  (field a 'points')
  ?>  ?=(^ (arr points 1 1.024))
  ?>  (bounded-points points limit 0 ceiling)
  =/  key  (en:json:html a(p (~(del by (~(del by (~(del by p.a) 'points')) 'base')) 'v')))
  ?>  !(~(has in keys) key)
  $(rows t.rows, keys (~(put in keys) key))
++  track-v3
  |=  [j=json sounds=(list json) limit=@ud]
  ^-  ?
  ?:  =(j ~)  %.y
  ?>  ?=(%o -.j)
  ?>  (object j(p (~(del by (~(del by (~(del by (~(del by p.j) 'volume')) 'automation')) 'plugins')) 'bendRange')) ~['id' 'name' 'instrument' 'quantize' 'swing' 'level' 'pan' 'mute' 'solo' 'fx' 'events'])
  ?>  ?:((~(has by p.j) 'bendRange') (lte (integer (field j 'bendRange') 1 24) 24) %.y)
  ?>  ?:((~(has by p.j) 'plugins') (wam-chain (field j 'plugins')) %.y)
  ?>  ?:((~(has by p.j) 'volume') (track-volume (field j 'volume') limit) %.y)
  ?>  ?:((~(has by p.j) 'automation') (track-automation (field j 'automation') sounds limit) %.y)
  ?>  ?:  (~(has by p.j) 'automation')
        %+  levy  (arr (field j 'automation') 0 64)
        |=  a=json
        =/  key  (wam-parameter (so:dejs:format (field a 'param')))
        ?~  key  %.y
        =/  target  (field a 'target')
        ?>  !=(target s+'pad')
        =/  refs=(list json)
          ?:  =(target s+'track')
            ?:((~(has by p.j) 'plugins') (arr (field j 'plugins') 0 4) ~)
          =/  inst  (snag (integer (field a 'inst') 0 63) sounds)
          ?>  ?=(%o -.inst)
          =/  fx  ?:((~(has by p.inst) 'plugins') (arr (field inst 'plugins') 0 4) ~)
          ?:((~(has by p.inst) 'wam') [(field inst 'wam') fx] fx)
        %+  lien  refs
        |=  ref=json
        ?&  =(s+uid.u.key (field ref 'uid'))
            =/  params  (field ref 'params')
            ?>  ?=(%o -.params)
            (~(has by p.params) id.u.key)
        ==
      %.y
  ?>  (key-ok (so:dejs:format (field j 'id')))
  =/  name  (text (field j 'name') 160)
  =/  selected  (field j 'instrument')
  ?>  ?:  =(selected ~)
        %.y
      =/  inst  (integer selected 0 63)
      !=(~ (snag inst sounds))
  =/  q  (integer (field j 'quantize') 0 960)
  ?>  ?=(^ (find ~[q] ~[0 960 480 240 120 640 320 160 60]))
  =/  swing  (integer (field j 'swing') 50 75)
  =/  level  (integer (field j 'level') 0 1.000)
  =/  pan  (integer (field j 'pan') 0 1.000)
  =/  mute  (bo:dejs:format (field j 'mute'))
  =/  solo  (bo:dejs:format (field j 'solo'))
  ?>  (fx-v3 (field j 'fx'))
  =/  events  (arr (field j 'events') 0 1.024)
  ?>  (unique-ids events)
  %+  levy  events
  |=  e=json
  ?>  (object e ~['id' 'inst' 'pad' 'note' 'tick' 'len' 'velocity'])
  ?>  (key-ok (so:dejs:format (field e 'id')))
  =/  inst  (integer (field e 'inst') 0 63)
  ?>  !=(~ (snag inst sounds))
  =/  pad  (integer (field e 'pad') 0 63)
  =/  note  (integer (field e 'note') 12 127)
  =/  tick  (integer (field e 'tick') 0 (dec limit))
  =/  len  (integer (field e 'len') 1 (mul limit 2))
  =/  velocity  (integer (field e 'velocity') 1 127)
  %.y
++  session-v3
  |=  j=json
  ^-  json
  ?>  (lte (met 3 (en:json:html j)) 1.048.576)
  ?>  ?=(%o -.j)
  ?>  (object j(p (~(del by (~(del by (~(del by p.j) 'lineage')) 'songUid')) 'tempo')) ~['v' 'title' 'bpm' 'master' 'meter' 'countIn' 'click' 'clickLevel' 'instruments' 'sequences' 'arrangement'])
  ?>  ?:((~(has by p.j) 'lineage') (lineage-check (field j 'lineage')) %.y)
  ?>  ?:((~(has by p.j) 'songUid') (key-ok (text (field j 'songUid') 64)) %.y)
  ?>  ?:((~(has by p.j) 'tempo') (bounded-points (field j 'tempo') 38.000.000.000 40 220) %.y)
  =/  v  (integer (field j 'v') 3 4)
  =/  title  (text (field j 'title') 256)
  =/  bpm  (integer (field j 'bpm') 40 220)
  =/  master  (integer (field j 'master') 0 1.000)
  =/  count-in  (integer (field j 'countIn') 0 1)
  =/  click  (text (field j 'click') 8)
  ?>  ?=(^ (find ~[click] ~['off' 'rec' 'on']))
  =/  click-level  (integer (field j 'clickLevel') 0 1.000)
  =/  meter  (field j 'meter')
  ?>  (object meter ~['beats' 'unit'])
  =/  beats  (integer (field meter 'beats') 1 12)
  =/  unit  (integer (field meter 'unit') 4 8)
  ?>  |(=(unit 4) =(unit 8))
  =/  sounds  (arr (field j 'instruments') 64 64)
  ?>  (levy sounds sound-v3)
  =/  seqs  (arr (field j 'sequences') 1 64)
  ?>  (unique-ids seqs)
  ?>  %+  levy  seqs
      |=  q=json
      ?>  (object q ~['id' 'name' 'bars' 'tracks'])
      ?>  (key-ok (so:dejs:format (field q 'id')))
      =/  name  (text (field q 'name') 160)
      =/  bars  (integer (field q 'bars') 1 128)
      =/  limit  (mul bars (div (mul beats 3.840) unit))
      =/  tracks  (arr (field q 'tracks') 64 64)
      ?>  (unique-ids (skip tracks |=(t=json =(t ~))))
      (levy tracks |=(t=json (track-v3 t sounds limit)))
  =/  ids  (turn seqs |=(q=json (so:dejs:format (field q 'id'))))
  =/  clips  (arr (field j 'arrangement') 0 256)
  ?>  (unique-ids clips)
  ?>  %+  levy  clips
      |=  c=json
      ?>  (object c ~['id' 'seq' 'repeats'])
      ?>  (key-ok (so:dejs:format (field c 'id')))
      =/  seq  (so:dejs:format (field c 'seq'))
      ?>  ?=(^ (find ~[seq] ids))
      =/  repeats  (integer (field c 'repeats') 1 99)
      %.y
  =/  count
    %+  roll  seqs
    |=  [q=json n=@ud]
    %+  add  n
    %+  roll  (arr (field q 'tracks') 64 64)
    |=  [t=json n=@ud]
    ?:  =(t ~)  n
    (add n (lent (arr (field t 'events') 0 1.024)))
  ?>  (lte count 16.384)
  =/  auto-count
    %+  roll  seqs
    |=  [q=json n=@ud]
    %+  add  n
    %+  roll  (arr (field q 'tracks') 64 64)
    |=  [t=json n=@ud]
    ?:  =(t ~)  n
    ?>  ?=(%o -.t)
    ?:  !(~(has by p.t) 'automation')  n
    %+  add  n
    %+  roll  (arr (field t 'automation') 0 64)
    |=  [a=json n=@ud]
    (add n (lent (arr (field a 'points') 1 1.024)))
  ?>  (lte (add auto-count ?:((~(has by p.j) 'tempo') (lent (arr (field j 'tempo') 0 1.024)) 0)) 16.384)
  j
++  preset-check
  |=  j=json
  ^-  json
  ?>  (lte (met 3 (en:json:html j)) 1.048.576)
  ?>  ?=(%o -.j)
  ?:  (~(has by p.j) 'engine')  (patch-check j)
  ?>  |((object j ~['kind' 'data']) (object j ~['kind' 'data' 'folder']))
  =/  folder
    ?:  (~(has by p.j) 'folder')
      (text (field j 'folder') 64)
    ''
  ?>  |(=(folder '') (key-ok folder))
  ?:  =(s+'ur808-folder' (field j 'kind'))
    =/  data  (field j 'data')
    ?>  (object data ~['name' 'parent'])
    =/  name  (text (field data 'name') 160)
    ?>  (gth (met 3 name) 0)
    =/  parent  (text (field data 'parent') 64)
    ?>  |(=(parent '') (key-ok parent))
    j
  ?:  =(s+'ur808-sound' (field j 'kind'))
    ?>  !=(~ (field j 'data'))
    ?>  (sound-v3 (field j 'data'))
    j
  ?:  =(s+'ur808-pad' (field j 'kind'))
    ?>  (pad-v3 (field j 'data'))
    ?>  !=(~ (field (field j 'data') 'patch'))
    j
  ?>  =(s+'ur808-instrument' (field j 'kind'))
  ?>  (instrument-check (field j 'data'))
  ?>  =(a+~ (field (field j 'data') 'events'))
  j
++  session-check
  |=  j=json
  ^-  json
  ?:  =(n+'1' (field j 'v'))  (session-v1 j)
  ?:  |(=(n+'3' (field j 'v')) =(n+'4' (field j 'v')))  (session-v3 j)
  ?>  (lte (met 3 (en:json:html j)) 1.048.576)
  ?>  (object j ~['v' 'title' 'bpm' 'master' 'bars' 'meter' 'countIn' 'click' 'instruments'])
  =/  v  (integer (field j 'v') 2 2)
  =/  title  (text (field j 'title') 256)
  =/  bpm  (integer (field j 'bpm') 40 220)
  =/  master  (integer (field j 'master') 0 1.000)
  =/  bars  (integer (field j 'bars') 1 32)
  =/  meter  (field j 'meter')
  ?>  (object meter ~['beats' 'unit'])
  =/  beats  (integer (field meter 'beats') 1 12)
  =/  unit  (integer (field meter 'unit') 4 8)
  ?>  |(=(unit 4) =(unit 8))
  =/  count-in  (integer (field j 'countIn') 0 1)
  =/  click  (text (field j 'click') 8)
  ?>  ?=(^ (find ~[click] ~['off' 'rec' 'on']))
  =/  instruments  (arr (field j 'instruments') 16 16)
  ?>  (levy instruments instrument-check)
  =/  count
    %+  roll  instruments
    |=  [i=json n=@ud]
    ?:  =(i ~)  n
    (add n (lent (arr (field i 'events') 0 1.024)))
  ?>  (lte count 8.192)
  j
++  song-json
  |=  [who=@p s=song full=?]
  ^-  json
  ?>  ?=(%o -.data.s)
  =/  j
    %-  pairs:enjs:format
    :~  ['id' s+id.s]
        ['title' s+title.s]
        ['author' s+(scot %p who)]
        ['updated' (time:enjs:format updated.s)]
        ['published' b+published.s]
        ['data' ?:(full data.s ~)]
    ==
  ?>  ?=(%o -.j)
  :: Full songs already carry these credits in their data payload.
  ?:  full  j
  ?.  (~(has by p.data.s) 'lineage')  j
  j(p (~(put by p.j) 'lineage' (field data.s 'lineage')))
++  catalog-check
  |=  [j=json who=@p]
  ^-  json
  :: A bounded catalog may include the 64 songs' small contributor histories.
  ?>  (lte (met 3 (en:json:html j)) 1.050.000)
  ?>  (object j ~['author' 'songs'])
  ?>  =(s+(scot %p who) (field j 'author'))
  ?>  %+  levy  (arr (field j 'songs') 0 64)
      |=  s=json
      ?>  ?=(%o -.s)
      ?&  (object s(p (~(del by p.s) 'lineage')) ~['id' 'title' 'author' 'updated' 'published' 'data'])
          (key-ok (so:dejs:format (field s 'id')))
          =(s+(scot %p who) (field s 'author'))
          =(b+%.y (field s 'published'))
          =(~ (field s 'data'))
          =((text (field s 'title') 256) (so:dejs:format (field s 'title')))
          =((timestamp-check (field s 'updated')) (field s 'updated'))
          ?:((~(has by p.s) 'lineage') (lineage-check (field s 'lineage')) %.y)
      ==
  j
++  published-song-check
  |=  [j=json who=@p id=@t]
  ^-  json
  ?>  (lte (met 3 (en:json:html j)) 1.050.000)
  ?>  ?=(%o -.j)
  ?>  (object j(p (~(del by p.j) 'lineage')) ~['id' 'title' 'author' 'updated' 'published' 'data'])
  ?>  &(=(s+id (field j 'id')) =(s+(scot %p who) (field j 'author')))
  ?>  =(b+%.y (field j 'published'))
  =/  title  (text (field j 'title') 256)
  =/  updated  (timestamp-check (field j 'updated'))
  =/  data  (session-check (field j 'data'))
  ?>  ?=(%o -.data)
  ?>  ?:  (~(has by p.j) 'lineage')
        &((~(has by p.data) 'lineage') =((field j 'lineage') (field data 'lineage')))
      %.y
  j
++  timestamp-check
  |=  j=json
  ^-  json
  :: Gall emits Unix milliseconds; existing browser caches use ISO strings.
  ?:  ?=(%s -.j)
    =/  value  (text j 80)
    j
  =/  value  (integer j 0 8.640.000.000.000.000)
  j
++  ship-text-ok
  |=  j=json
  ^-  ?
  =/  text  (text j 180)
  =/  ship  (slaw %p text)
  ?~(ship %.n =(text (scot %p u.ship)))
++  lineage-check
  |=  j=json
  ^-  ?
  ?>  (object j ~['source' 'contributors' 'fingerprint'])
  =/  source  (field j 'source')
  ?>  (object source ~['host' 'id' 'title'])
  ?>  (ship-text-ok (field source 'host'))
  ?>  (key-ok (so:dejs:format (field source 'id')))
  =/  title  (text (field source 'title') 256)
  =/  authors  (arr (field j 'contributors') 1 64)
  ?>  (levy authors ship-text-ok)
  ?>  =((lent authors) ~(wyt in (silt authors)))
  =/  fingerprint  (text (field j 'fingerprint') 16)
  ?>  =(16 (met 3 fingerprint))
  (levy (trip fingerprint) |=(c=@t (lien "0123456789abcdef" |=(a=@t =(c a)))))
++  pal-list
  |=  j=json
  ^-  (set @p)
  =/  list  (arr (field j 'contacts') 0 10.000)
  %-  silt
  %+  murn  list
  |=  entry=json
  ^-  (unit @p)
  ?.  =(s+'mutual' (field entry 'palStatus'))  ~
  ?:  =(b+%.y (field entry 'isBlocked'))  ~
  (slaw %p (so:dejs:format (field entry 'ship')))
--
