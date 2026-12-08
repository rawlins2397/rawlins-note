; Rawlins 便签 —— NSIS 安装器自定义脚本
; 目的：安装时让用户选择便签数据的存储路径，写入注册表，
;       主进程 config.ts 首次启动时读取 HKCU\Software\RawlinsNote\DataDir。
!include "nsDialogs.nsh"
!include "LogicLib.nsh"

; ---- 安装器专属：选择数据目录页面 + 写入注册表 ----
; 卸载器编译时（BUILD_UNINSTALLER 已定义）跳过，避免出现「函数未被引用」告警
!ifndef BUILD_UNINSTALLER
Var DataDirInput
Var DataDirValue

; 在「选择安装目录」页之后，插入一个「选择数据存储位置」的页面
!macro customPageAfterChangeDir
  Page custom DataDirPageCreate DataDirPageLeave
!macroend

Function DataDirPageCreate
  ${If} $DataDirValue == ""
    StrCpy $DataDirValue "$DOCUMENTS\RawlinsNote"
  ${EndIf}

  nsDialogs::Create 1018
  Pop $0
  ${If} $0 == error
    Abort
  ${EndIf}

  ${NSD_CreateLabel} 0 0 100% 26u "选择便签存储位置 —— 所有便签都会以 Markdown 文本文件写入下面的文件夹，方便备份、检索与迁移："
  Pop $0

  ${NSD_CreateDirRequest} 0 32u 100% 14u "$DataDirValue"
  Pop $DataDirInput

  ${NSD_CreateLabel} 0 52u 100% 20u "提示：留空将使用默认位置（我的文档\\RawlinsNote）。稍后也可在应用设置中修改。"
  Pop $0

  nsDialogs::Show
FunctionEnd

Function DataDirPageLeave
  ${NSD_GetText} $DataDirInput $DataDirValue
  ${If} $DataDirValue == ""
    StrCpy $DataDirValue "$DOCUMENTS\RawlinsNote"
  ${EndIf}
FunctionEnd

; 正式安装阶段：把用户选择的数据目录写入注册表
!macro customInstall
  WriteRegStr HKCU "Software\RawlinsNote" "DataDir" "$DataDirValue"
!macroend
!endif

; ---- 卸载器专属：清理注册表项（用户数据目录本身保留，避免误删）----
!macro customUnInstall
  DeleteRegValue HKCU "Software\RawlinsNote" "DataDir"
!macroend