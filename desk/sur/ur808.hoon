::  ur-808 keeps parameter data only. No recorded sound lives in this state.
|%
+$  song  [id=@t title=@t updated=@da published=? data=json]
+$  action
  $%  [%working data=json]
      [%save id=@t data=json]
      [%publish id=@t on=?]
      [%delete id=@t]
      [%preset id=@t data=json]
      [%drop-preset id=@t]
      [%refresh ~]
      [%listen host=@p id=@t]
      [%unlisten ~]
  ==
--
