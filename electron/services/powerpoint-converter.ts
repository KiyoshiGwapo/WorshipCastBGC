import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { AppError } from '../utils/errors';
import { createLogger } from '../utils/logger';

const log = createLogger('powerpoint');

export interface ConvertedSlide {
  title: string;
  notes: string;
  /** Absolute path of the slide picture in the working folder. */
  imagePath: string;
}

export type PowerPointConverter = (source: string, folder: string) => Promise<ConvertedSlide[]>;

const TIMEOUT_MS = 5 * 60_000;
const MANIFEST_NAME = 'slides.json';
const EXIT_NOT_INSTALLED = 3;
const EXIT_CANNOT_OPEN = 4;

/**
 * Drives the installed PowerPoint, which is the only program that draws every slide exactly.
 *
 * - The script is fixed text. The two paths travel as environment variables, so a file name
 *   can never become part of a command.
 * - Macros are switched off, and the file is opened read-only without a window.
 * - An open PowerPoint is shared, so it is only closed when this script started it.
 * - The "::x::" ending gives a password, so a locked file fails at once instead of asking
 *   for one in a window nobody sees. Files without a password ignore it.
 * - Pictures are 1920x1080. Other slide shapes get black bars, because the projector crops
 *   pictures to fill the screen.
 *
 * It has no double quotes: Windows would need them escaped on the command line.
 */
const SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$out = $env:WC_PPT_FOLDER
$wasOpen = @(Get-Process POWERPNT -ErrorAction SilentlyContinue).Count -gt 0
try { $app = New-Object -ComObject PowerPoint.Application } catch { [Console]::Error.WriteLine($_); exit 3 }
$deck = $null
$code = 0
try {
  $app.DisplayAlerts = 1
  $security = $app.AutomationSecurity
  $app.AutomationSecurity = 3
  try { $deck = $app.Presentations.Open($env:WC_PPT_SOURCE + '::x::', -1, 0, 0) }
  catch { [Console]::Error.WriteLine($_); $code = 4 }
  finally { $app.AutomationSecurity = $security }
  if ($deck) {
    $ratio = $deck.PageSetup.SlideWidth / $deck.PageSetup.SlideHeight
    $w = 1920; $h = 1080
    if ($ratio -lt (1920 / 1080)) { $w = [int][Math]::Round(1080 * $ratio) } else { $h = [int][Math]::Round(1920 / $ratio) }
    $list = New-Object System.Collections.ArrayList
    foreach ($slide in $deck.Slides) {
      if ($slide.SlideShowTransition.Hidden -ne 0) { continue }
      $file = Join-Path $out ('slide-{0:d3}.png' -f ($list.Count + 1))
      $slide.Export($file, 'PNG', $w, $h)
      if ($w -ne 1920 -or $h -ne 1080) {
        $picture = [Drawing.Image]::FromFile($file)
        $canvas = New-Object Drawing.Bitmap 1920, 1080
        $brush = [Drawing.Graphics]::FromImage($canvas)
        $brush.Clear([Drawing.Color]::Black)
        $brush.DrawImage($picture, [int]((1920 - $w) / 2), [int]((1080 - $h) / 2), $w, $h)
        $brush.Dispose(); $picture.Dispose()
        $canvas.Save($file, [Drawing.Imaging.ImageFormat]::Png)
        $canvas.Dispose()
      }
      $title = ''; $notes = ''
      try { if ($slide.Shapes.HasTitle) { $title = [string]$slide.Shapes.Title.TextFrame.TextRange.Text } } catch {}
      try {
        foreach ($shape in $slide.NotesPage.Shapes) {
          if ($shape.Type -eq 14 -and $shape.PlaceholderFormat.Type -eq 2) { $notes = [string]$shape.TextFrame.TextRange.Text }
        }
      } catch {}
      [void]$list.Add(@{ title = $title; notes = $notes; imagePath = $file })
    }
    $json = ConvertTo-Json -Depth 4 -InputObject @{ slides = @($list) }
    [IO.File]::WriteAllText((Join-Path $out 'slides.json'), $json)
  }
} catch { [Console]::Error.WriteLine($_); $code = 1 }
finally {
  if ($deck) { try { $deck.Close() } catch {} }
  if (-not $wasOpen) { try { if ($app.Presentations.Count -eq 0) { $app.Quit() } } catch {} }
}
exit $code
`;

export const convertWithPowerPoint: PowerPointConverter = async (source, folder) => {
  const result = await runScript(source, folder);
  if (result.code !== 0) {
    log.error(`PowerPoint conversion failed (${result.code})`, result.stderr);
    throw new AppError('IMPORT_INVALID', failureMessage(result.code));
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(folder, MANIFEST_NAME), 'utf8')) as {
    slides: ConvertedSlide[];
  };
  return manifest.slides;
};

function runScript(
  source: string,
  folder: string,
): Promise<{ code: number | 'timeout'; stderr: string }> {
  const powershell = path.join(
    process.env.SystemRoot ?? 'C:\\Windows',
    'System32',
    'WindowsPowerShell',
    'v1.0',
    'powershell.exe',
  );
  return new Promise((resolve) => {
    execFile(
      powershell,
      ['-NoProfile', '-NonInteractive', '-Command', SCRIPT],
      {
        env: { ...process.env, WC_PPT_SOURCE: source, WC_PPT_FOLDER: folder },
        timeout: TIMEOUT_MS,
        windowsHide: true,
      },
      (error, _stdout, stderr) => {
        if (!error) resolve({ code: 0, stderr });
        else if (error.killed) resolve({ code: 'timeout', stderr });
        else resolve({ code: typeof error.code === 'number' ? error.code : 1, stderr });
      },
    );
  });
}

function failureMessage(code: number | 'timeout'): string {
  if (code === EXIT_NOT_INSTALLED) {
    return 'Microsoft PowerPoint could not be started. It must be installed on this laptop to import PowerPoint files.';
  }
  if (code === EXIT_CANNOT_OPEN) {
    return 'PowerPoint could not open that file. It may be damaged or protected with a password. Open it in PowerPoint, save a copy without a password, and import the copy.';
  }
  if (code === 'timeout') {
    return 'PowerPoint did not answer. Open PowerPoint, close any message it shows, and try again.';
  }
  return 'PowerPoint could not turn those slides into pictures. Open the file in PowerPoint to check it, then try again.';
}
