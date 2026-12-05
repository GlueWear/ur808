/-  ur808
/+  ud=ur808-data
|_  act=action:ur808
++  grab
  |%
  ++  noun  action:ur808
  ++  json
    |=  jon=^json
    ^-  action:ur808
    ?>  ?=(%o -.jon)
    ?>  =(1 ~(wyt by p.jon))
    =/  entries  ~(tap by p.jon)
    ?>  ?=(^ entries)
    =/  entry  i.entries
    =/  dat  q.entry
    ?+  p.entry  !!
      %working      [%working (field:ud dat 'data')]
      %save         [%save (so:dejs:format (field:ud dat 'id')) (field:ud dat 'data')]
      %publish      [%publish (so:dejs:format (field:ud dat 'id')) (bo:dejs:format (field:ud dat 'on'))]
      %delete       [%delete (so:dejs:format (field:ud dat 'id'))]
      %preset       [%preset (so:dejs:format (field:ud dat 'id')) (field:ud dat 'data')]
      %drop-preset  [%drop-preset (so:dejs:format (field:ud dat 'id'))]
      %refresh      [%refresh ~]
      %listen       [%listen (slav %p (so:dejs:format (field:ud dat 'host'))) (so:dejs:format (field:ud dat 'id'))]
      %unlisten     [%unlisten ~]
    ==
  --
++  grow
  |%
  ++  noun  act
  --
++  grad  %noun
--
