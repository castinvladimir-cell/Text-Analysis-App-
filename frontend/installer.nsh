!include LogicLib.nsh

!macro customInstall
  ${If} ${FileExists} "$EXEDIR\models\ready"
    DetailPrint "Копируем модели анализа..."
    CopyFiles /SILENT "$EXEDIR\models" "$INSTDIR\resources"
  ${Else}
    DetailPrint "Скачиваем модели анализа, около 3 ГБ. Это может занять 10-20 минут..."
    nsExec::ExecToLog '"$INSTDIR\resources\python\python.exe" -E -s -u "$INSTDIR\resources\backend\download_models.py" "$INSTDIR\resources\models"'
    Pop $0
    ${If} $0 != 0
      MessageBox MB_OK|MB_ICONEXCLAMATION "Не удалось скачать модели. Проверьте интернет. Приложение установлено, модели докачаются при первом анализе."
    ${EndIf}
  ${EndIf}
!macroend
