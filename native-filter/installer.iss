[Setup]
AppId=TouchX.NativeFilter
AppName=TouchX Natural Development
AppVersion=0.8.0
DefaultDirName={commoncf64}\Adobe\Plug-Ins\CC\TouchX
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\packages
OutputBaseFilename=TouchX-Natural-Windows-x64
DisableProgramGroupPage=yes
PrivilegesRequired=admin
UninstallFilesDir={app}\Setup
[Files]
Source: "..\build-filter\Release\TouchX.8bf"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\host-tools\*"; DestDir: "{app}\Tools"; Flags: recursesubdirs createallsubdirs ignoreversion
