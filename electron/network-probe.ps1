# Read one directory entry to exercise SMB without changing files or scanning the folder.

$ErrorActionPreference='Stop'
try {
 $folder=[Console]::In.ReadToEnd()
 $root=[IO.Path]::GetPathRoot($folder)
 Add-Type -TypeDefinition @'
using System.Runtime.InteropServices;
public static class NetworkFolderDrive {
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode)]
 public static extern uint GetDriveType(string root);
}
'@

 # UNC paths and mapped remote drives are eligible; local disks receive no periodic directory reads.

 if(!$folder.StartsWith('\\') -and [NetworkFolderDrive]::GetDriveType($root) -ne 4){exit 0}
 $entries=[IO.Directory]::EnumerateFileSystemEntries($folder).GetEnumerator()
 try {[void]$entries.MoveNext()} finally {$entries.Dispose()}
} catch {exit 1}
