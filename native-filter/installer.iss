[Setup]
AppId=TouchX.NativeFilter.Shared
AppName=TouchX Natural Development
AppVersion=0.8.2
DefaultDirName={commoncf64}\\Adobe\\Plug-Ins\\CC
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\\packages
OutputBaseFilename=TouchX-Natural-Windows-x64
DisableProgramGroupPage=yes
PrivilegesRequired=admin
UninstallFilesDir={app}\\TouchX-Setup
[Files]
Source: "..\\build-filter\\Release\\TouchX.8bf"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\\host-tools\\*"; DestDir: "{app}\\TouchX-Tools"; Flags: recursesubdirs createallsubdirs ignoreversion

[Run]
Filename: "{app}\TouchX-Tools\TouchX-Retouch.ccx"; Description: "Install the TouchX Photoshop panel with Creative Cloud"; Flags: postinstall shellexec skipifsilent runasoriginaluser nowait
