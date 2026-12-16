param([string]$Output)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms,System.Drawing

# A disposable accessible app grid exercises the real Windows provider without streaming accounts or desktop input.

$form=New-Object System.Windows.Forms.Form
$form.Text='Real Media navigation test';$form.ClientSize=New-Object System.Drawing.Size(400,300);$form.ShowInTaskbar=$false
for($row=0;$row -lt 2;$row++) {for($column=0;$column -lt 3;$column++) {
 $button=New-Object System.Windows.Forms.Button
 $button.Text="Card $row $column";$button.AccessibleName=$button.Text
 $button.Location=New-Object System.Drawing.Point((15+$column*125),(15+$row*100));$button.Size=New-Object System.Drawing.Size(110,85)
 $button.Add_GotFocus({[IO.File]::WriteAllText((Join-Path $Output 'focus'),$this.Text)})
 $button.Add_Click({[IO.File]::WriteAllText((Join-Path $Output 'clicked'),$this.Text)})
 $form.Controls.Add($button)
}}
$edit=New-Object System.Windows.Forms.TextBox;$edit.Text='Editable text';$edit.AccessibleName='Test editor';$edit.Location=New-Object System.Drawing.Point(15,230);$edit.Size=New-Object System.Drawing.Size(300,30)
$edit.Add_GotFocus({[IO.File]::WriteAllText((Join-Path $Output 'focus'),'Test editor')});$form.Controls.Add($edit)
$timer=New-Object System.Windows.Forms.Timer;$timer.Interval=50
$timer.Add_Tick({if(Test-Path (Join-Path $Output 'edit')){Remove-Item -LiteralPath (Join-Path $Output 'edit');$edit.Focus()|Out-Null}})
$form.Add_Shown({$form.Activate();$form.Controls[0].Focus()|Out-Null;[IO.File]::WriteAllText((Join-Path $Output 'handle'),$form.Handle.ToInt64().ToString());$timer.Start()})
[System.Windows.Forms.Application]::Run($form)
$timer.Dispose();$form.Dispose()
