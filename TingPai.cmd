@echo off
setlocal
cd /d "%~dp0"
echo TingPai -- BV1rrCezsEw1 -- P1 to P8
echo 1. Download M4A for analysis
echo 2. Download MP4 with sound ^(FFmpeg required^)
echo 3. Open the local studio without downloading
choice /C 123 /N /M "Choose 1, 2 or 3: "
if errorlevel 3 goto studio
if errorlevel 2 goto video
set "format=ba[ext=m4a]"
goto download
:video
where ffmpeg.exe >nul 2>nul
if errorlevel 1 (
  echo FFmpeg is required for MP4. Choose M4A or the local studio instead.
  goto done
)
set "format=bv[ext=mp4]+ba[ext=m4a]/b[ext=mp4]"
:download
where yt-dlp.exe >nul 2>nul
if errorlevel 1 (
  echo Put the official yt-dlp.exe next to this file or add it to PATH.
  echo https://github.com/yt-dlp/yt-dlp/releases
  goto done
)
for /L %%P in (1,1,8) do (
  echo Part %%P of 8
  yt-dlp.exe --ignore-config --no-playlist --no-cache-dir --no-overwrites --retries 1 --merge-output-format mp4 -f "%format%" -o "recordings\P%%P.%%(ext)s" -- "https://www.bilibili.com/video/BV1rrCezsEw1/?p=%%P"
  if errorlevel 1 (
    echo Stopped at part %%P. Check availability or try the local studio.
    goto done
  )
)
echo Select files from recordings under Batch import in the studio.
:studio
start "" "%~dp0studio.html"
exit /b 0
:done
pause
exit /b 1
