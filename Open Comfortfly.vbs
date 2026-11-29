' Comfortfly FRA - silent launcher
' Runs START_WINDOWS.bat minimized so you just get the website, not a terminal.
' If something goes wrong, the minimized window stays open in your taskbar
' (it won't auto-close on error) so you can click it to see what happened.

Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory = scriptDir

batPath = """" & scriptDir & "\START_WINDOWS.bat"""

' Window style 7 = minimized, not activated. "False" = don't wait for it to finish,
' since the server keeps running in that window.
shell.Run batPath, 7, False
