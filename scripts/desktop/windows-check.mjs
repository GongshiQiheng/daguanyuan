// Build the optional Windows QA companion after the archive has been verified.
// No Node.js, npm, editable manifest, admin rights or PS1 policy changes on the
// player's PC. Only run the matching ZIP in an exclusively created temp folder.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {fileDigest,layout,product,readJSON,root} from './paths.mjs';

function checksum(value) {
  assert.match(value, /^[0-9a-f]{64}$/);
  return value;
}

// PowerShell 5.1. The initial comparison run records all 12 views. Each
// subsequent circuit captures three of them, rotating through four variants.
// Keep every check in the tool itself, with no downloaded or editable script.
const hourChecks = String.raw`
  $f=$log.first;
  $s=$log.second;
  $log.stage='comparison';
  if ($f.contextLosses -ne 0 -or $s.contextLosses -ne 0 -or $f.comparisons.Count -ne 12 -or @($f.comparisons.view | Select-Object -Unique).Count -ne 12) {throw '推演或绘制中断。'};
  foreach ($v in $f.comparisons) {if ($v.frame.halves.Count -ne 2) {throw '推演画面不完整。'}};
  $log.stage='album';
  $sets='gate,pavilion,peach';
  if ((($f.garden | ForEach-Object { $_.set }) -join ',') -ne ($sets+','+$sets+','+$sets+',gate') -or
    (($s.garden | ForEach-Object { $_.set }) -join ',') -ne $sets) {throw '园景轮换不完整。'};
  if ($f.album.Count -ne 9 -or @($f.album.key | Select-Object -Unique).Count -ne 9 -or
    (ConvertTo-Json -InputObject $f.album -Compress) -cne (ConvertTo-Json -InputObject $s.album -Compress)) {throw '画册重启后不一致。'};
  for ($i=0;$i -lt 9;$i++) {
    if ((ConvertTo-Json -InputObject ($f.garden[$i].view) -Compress) -cne (ConvertTo-Json -InputObject ($f.album[$i]) -Compress)) {throw '留景与画册不一致。'};
  };
  for ($i=0;$i -lt 3;$i++) {
    if ($s.garden[$i].recalled.Count -ne 3) {throw '回看缺失。'};
    for ($j=0;$j -lt 3;$j++) {
      if ($s.garden[$i].recalled[$j].key -cne $f.album[3*$j+$i].key) {throw '回看景名不符。'};
    };
  };
  $log.stage='stress';
  $q=$f.stress;
  if ($q.minutes -ne 60 -or $q.elapsedMs -lt 3600000 -or $q.cycles.Count -lt 1) {throw '未完成 60 分钟复测。'};
  $end=0;
  $n=0;
  foreach ($c in $q.cycles) {
    if ($c.endMs -le $end -or $c.views.Count -ne 3 -or (($c.tours | ForEach-Object { $_.set }) -join ',') -ne $sets) {throw '复测轮次不完整。'};
    for ($i=0;$i -lt 3;$i++) {
      $v=$c.views[$i];
      $t=$c.tours[$i].timing;
      if ($v.view -cne $f.comparisons[4*$i+($n -band 3)].view -or $v.halves.Count -ne 2) {throw '推演轮换不符。'};
      if ($t.frames -ne 720 -or $t.source -ne 'webgl-active-raf' -or $t.drawCalls -le 720) {throw '游线采样不完整。'};
    };
    $end=$c.endMs;
    $n++;
  };
  if ($end -ne $q.elapsedMs -or $end -gt ($watch.ElapsedMilliseconds+1000)) {throw '复测计时不符。'};
  Write-Host ('持续复测通过，共 '+$n+' 轮，重启后九景已回看。');
`;

export function windowsCheck(manifest,hour=false) {
  assert.equal(typeof hour,'boolean');
  assert.equal(manifest.target,'win32-x64');
  assert.equal(manifest.fixture,false);
  assert.deepEqual(manifest.product,product);
  assert.equal(product.name,'DaguanyuanDemo');
  assert.match(product.version,/^\d+\.\d+\.\d+$/);
  const hash = path => {
    const files = manifest.files.filter(file => file.path === path);
    assert.equal(files.length,1,path);
    return checksum(files[0].sha256);
  };
  const archive = checksum(manifest.archive.sha256);
  const exe = hash('DaguanyuanDemo.exe');
  const asar = hash('resources/app.asar');

  // Use a single quoted command, with no invocation of downloaded scripts.
  // Read the user's path from the environment, never as PowerShell source.
  const ps = String.raw`
    $ErrorActionPreference='Stop';
    $ProgressPreference='SilentlyContinue';
    $base=$env:DG_CHECK_BASE;
    $tmp=[IO.Path]::GetTempPath();
    $id=[guid]::NewGuid().ToString('N');
    $work=Join-Path $tmp ('DaguanyuanCheck-'+$id);
    $name='DaguanyuanCheck${hour?'Hour':''}-'+$id.Substring(0,10)+'.json';
    $out=Join-Path $base $name;
    $token=[guid]::NewGuid().ToString('N');
    $created=$false;
    $status=1;
    $log=[ordered]@{target='win32-x64';version='${product.version}';archiveSha256='${archive}';asarSha256='${asar}';exeSha256='${exe}';deep=$true;endurance=$${hour?'true':'false'};requestedMinutes=${hour?60:0};success=$false;timedOut=$false;stage='zip'};
    $watch=[Diagnostics.Stopwatch]::StartNew();
    try {
      if (-not [Environment]::Is64BitOperatingSystem) {throw '需要 64 位 Windows。'};
      Write-Host '正在检查本地游戏压缩包。全程离线，不读取玩家存档。';
      $zip=Join-Path $base 'DaguanyuanDemo-win32-x64.zip';
      if (-not (Test-Path -LiteralPath $zip -PathType Leaf)) {throw '请将自检工具放到原始 Windows 游戏 ZIP 旁边。'};
      if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $log.archiveSha256) {throw '压缩包与此工具的校验值不同，请使用同一版完整文件。'};
      $log.stage='extract';
      New-Item -ItemType Directory -Path $work | Out-Null;
      $created=$true;
      Write-Host '压缩包校验通过，正在临时解压。';
      Expand-Archive -LiteralPath $zip -DestinationPath $work;
      $game=Join-Path $work 'DaguanyuanDemo-win32-x64';
      $exe=Join-Path $game 'DaguanyuanDemo.exe';
      $asar=Join-Path $game 'resources\app.asar';
      $log.stage='files';
      if ((Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash -ne $log.exeSha256) {throw '游戏程序校验未通过。'};
      if ((Get-FileHash -LiteralPath $asar -Algorithm SHA256).Hash -ne $log.asarSha256) {throw '游戏资源校验未通过。'};
      $env:TEMP=$work;
      $env:TMP=$work;
      $env:DAGUAN_TEST_TOKEN=$token;
      $env:DAGUAN_DEEP_TEST='1';
      $env:DAGUAN_ENDURANCE='${hour?1:0}';
      $env:DAGUAN_SOAK_MINUTES='${hour?60:0}';
      $result=Join-Path $work ('DaguanyuanSmoke-'+$token+'\result.json');
      foreach ($phase in @('first','second')) {
        $log.stage=$phase;
        $params=@('--daguan-self-test');
        if ($phase -eq 'first') {
          $limit=${hour?4320000:360000};
          Write-Host '${hour?'一小时长测。先走完剧情、推演和九景，再连续复测至少 60 分钟。请接通电源并保持唤醒。':'正在后台走完随书剧情，可能需要几分钟。'}';
        } else {
          $limit=${hour?720000:360000};
          Write-Host '正在重新启动游戏，检查章末和手动读档。';
          $params+='--resume';
          Remove-Item -LiteralPath $result;
        };
        $p=Start-Process -FilePath $exe -WorkingDirectory $game -ArgumentList $params -PassThru;
        $null=$p.Handle;
        ${hour?String.raw`
          if ($phase -eq 'first') {
            $timer=[Diagnostics.Stopwatch]::StartNew();
            while ($timer.ElapsedMilliseconds -lt ($limit - 60000) -and -not $p.WaitForExit(60000)) {
              Write-Host ('首轮游戏已运行 '+[Math]::Floor($timer.Elapsed.TotalMinutes)+' 分钟，包含剧情和九景准备时间。');
            };
            $limit=[Math]::Max(1,[int]($limit - $timer.ElapsedMilliseconds));
          };`:''}
        if (-not $p.WaitForExit($limit)) { $log.timedOut=$true; $p.Kill(); $null=$p.WaitForExit(5000); throw '游戏检查超时。' };
        if (-not (Test-Path -LiteralPath $result -PathType Leaf)) {throw '未生成自检结果。请确认本机允许启动此版本。'};
        $r=Get-Content -Raw -LiteralPath $result -Encoding UTF8 | ConvertFrom-Json;
        $log[$phase]=$r;
        if ($p.ExitCode -ne 0 -or $r.error -or $r.issues.Count -gt 0) {throw '游戏自检报告有错误。'};
        if ($r.platform -ne 'win32' -or $r.version -ne $log.version -or $r.resume -isnot [bool] -or $r.resume -ne ($phase -eq 'second')) {throw '运行版本或阶段不符。'};
      };
      $log.stage='resume';
      $k=$log.first.keepsake;
      if (!$log.first.folio.unchanged -or !$log.first.folio.replay -or !$k.concealed -or !$k.unchanged -or $k.title -cne $log.first.ending -or $k.choices -ne 3 -or $k.picture.bytes -lt 16384) {throw '对读或留笺异常。'};
      if (-not $log.first.ending -or -not $log.first.manualBeat -or $log.first.beats -lt 1 -or $log.first.actions -lt $log.first.beats) {throw '随书路线未完成。'};
      foreach ($key in @('ending','manualBeat','actions')) {
        if ($log.first.$key -ne $log.second.$key) {throw '重新启动后的存档与剧情不一致。'};
      };
      ${hour?hourChecks:''}
      $log.stage='complete';
      $log.success=$true;
      Write-Host ('自检通过。走过 '+$log.first.beats+' 幕，首幕载入 '+$log.first.stageMs+' 毫秒，自动和手动读档成功。');
      $status=0;
    } catch {
      $log.errorType=$_.Exception.GetType().Name;
      Write-Host ('自检中止。'+$_.Exception.Message);
      ${hour?String.raw`
        if ($created -and $result -and -not $log.first.stress) {
          try {
            $checkpoint=Join-Path ([IO.Path]::GetDirectoryName($result)) 'progress.json';
            $log.progress=Get-Content -Raw -LiteralPath $checkpoint -Encoding UTF8 | ConvertFrom-Json;
          } catch {};
        };`:''}
    } finally {
      if ($created) {
        $env:TEMP=$tmp;
        $env:TMP=$tmp;
        for ($i=0;$i -lt 5;$i++) {
          try {Remove-Item -LiteralPath $work -Recurse -Force; break} catch {
            if ($i -eq 4) {Write-Host ('临时目录未能清除。'+$work)} else {Start-Sleep -Milliseconds 250};
          };
        };
      };
      $log.elapsedMs=$watch.ElapsedMilliseconds;
      $json=ConvertTo-Json -InputObject $log -Depth 12 -Compress;
      try {[IO.File]::WriteAllText($out,$json)} catch {
        $out=Join-Path $tmp $name;
        [IO.File]::WriteAllText($out,$json);
      };
      Write-Host ('本机报告  '+$out);
    };
    exit $status;
  `.trim().replace(/\s*\r?\n\s*/g,' ');
  assert.doesNotMatch(ps,/["%\r\n]/);
  const command = '"%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" -NoLogo -NoProfile -NonInteractive -Command "' + ps + '"';
  assert(Buffer.byteLength(command,'utf8') < 7900,'Windows 命令过长');
  // The ASCII prologue runs first. Chinese messages are UTF-8 without BOM.
  return [
    '@echo off',
    'setlocal DisableDelayedExpansion',
    'set "DG_CHECK_BASE=%~dp0"',
    'set "DG_OLD_CP="',
    'for /f "tokens=2 delims=:" %%i in (\'chcp\') do set "DG_OLD_CP=%%i"',
    'chcp 65001 >nul',
    command,
    'set "DG_RESULT=%errorlevel%"',
    'if defined DG_OLD_CP chcp %DG_OLD_CP% >nul',
    'pause',
    'exit /b %DG_RESULT%',
    '',
  ].join('\r\n');
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const output = join(root,'.deploy/steam');
  const paths = layout(output,'win32');
  const installed = readJSON(paths.manifest);
  const scripts = [['DaguanyuanCheck.cmd',windowsCheck(installed)],['DaguanyuanCheckHour.cmd',windowsCheck(installed,true)]];
  assert.equal(await fileDigest(paths.zip),installed.archive.sha256,'压缩包与清单不符');
  for (const [file,key] of [[paths.exe,'DaguanyuanDemo.exe'],[paths.asar,'resources/app.asar']]) {
    assert.equal(await fileDigest(file),installed.files.find(item => item.path === key).sha256,key);
  }
  for (const [name,script] of scripts) {
    const target = join(output,name);
    writeFileSync(target,script);
    console.log('Windows 运行自检工具 · '+target+' · SHA-256 '+await fileDigest(target));
  }
}
