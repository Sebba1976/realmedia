param([long]$Window)
$ErrorActionPreference='Stop'
. "$PSScriptRoot/../../electron/tv-navigation.ps1"
[void](Move-TvItem ([IntPtr]::Zero) 'up' $false)

# Read actual UIA controls without requesting foreground activation, then exercise the production geometry selector.

$read=[TvItemNavigation].GetMethod('Read',[Reflection.BindingFlags]'NonPublic,Static')
$snapshot=$read.Invoke($null,@([IntPtr]$Window))
$cards=@($snapshot.Items | Where-Object {$_.Element.Current.Name -like 'Card *'})
if($cards.Count -ne 6){throw "Expected six accessible cards, found $($cards.Count)"}
$rectangles=New-Object 'System.Windows.Rect[]' 6
for($row=0;$row -lt 2;$row++){for($column=0;$column -lt 3;$column++){$rectangles[3*$row+$column]=New-Object System.Windows.Rect((15+125*$column),(15+100*$row),110,85)}}
foreach($check in @(@(0,'right',1),@(1,'down',4),@(4,'left',3),@(3,'up',0),@(0,'left',-1),@(0,'up',-1),@(5,'right',-1),@(5,'down',-1))){if([TvItemNavigation]::Neighbour($rectangles,$check[0],$check[1]) -ne $check[2]){throw "Wrong neighbour: $check"}}
if([TvItemNavigation]::Move([IntPtr]::Zero,'right')){throw 'Unrelated window must be rejected'}
Write-Output 'PASS real Windows UIA provider reads six cards, directional grid geometry/boundaries and unrelated-window rejection; foreground input not exercised'
