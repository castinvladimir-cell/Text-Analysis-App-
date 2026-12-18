; модели скачиваются при установке, чтобы потом приложение работало без интернета
!include LogicLib.nsh

!macro customInstall
  DetailPrint "Скачиваем модели анализа, около 3 ГБ. Это может занять 10-20 минут..."
  nsExec::ExecToLog '"$INSTDIR\resources\python\python.exe" -E -s -u "$INSTDIR\resources\backend\download_models.py" "$INSTDIR\resources\models"'
  Pop $0
  ${If} $0 != 0
    MessageBox MB_OK|MB_ICONEXCLAMATION "Не удалось скачать модели. Проверьте интернет. Приложение установлено, модели докачаются при первом анализе."
  ${EndIf}
!macroend
