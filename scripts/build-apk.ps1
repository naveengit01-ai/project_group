<#
.SYNOPSIS
    Builds the signed DWJD Android app to share with testers:
    artifacts\DWJD-<version>\DWJD-<version>.apk, plus install notes and checksums.

.DESCRIPTION
    1. Builds the web app (vite) and copies it into the Android project (cap sync).
    2. Builds the release APK with Gradle, signed with the key that
       android\keystore.properties points to.
    3. Checks the signature, package and version, then writes the APK,
       "How to install.txt" and SHA256SUMS.txt to artifacts\DWJD-<version>\.

    The version comes from "version" in package.json. Raise it for every build
    you share (1.0.0 -> 1.0.1 or 1.1.0) or phones won't take it as an update.

    Run from the project folder:
        npm run android:apk        build only
        npm run android:release    build, then publish to Google Drive

.PARAMETER SkipWebBuild
    Don't rebuild the web app; reuse dist\ as it is.

.PARAMETER Publish
    Also upload the APK to Google Drive (folder "DWJD Android releases") with the
    backend's publish script. Installed copies of the app then show "Update
    available" for it when they're next opened (allow up to half an hour).
    Writes the links to share to "Download link.txt" in the release folder.

.PARAMETER BackendDir
    Where back-end-project-group is (it holds the Drive login in .env).
    Default: next to this project.
#>
[CmdletBinding()]
param(
    [switch]$SkipWebBuild,
    [switch]$Publish,
    [string]$BackendDir
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 3

$root    = Split-Path $PSScriptRoot -Parent
$android = Join-Path $root 'android'
if (-not $BackendDir) { $BackendDir = Join-Path (Split-Path $root -Parent) 'back-end-project-group' }

function Write-Step([string]$Text) { Write-Host "`n==> $Text" -ForegroundColor Cyan }

function Invoke-Tool([string]$Exe, [string[]]$Arguments) {
    & $Exe @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$(Split-Path $Exe -Leaf) $($Arguments -join ' ') failed (exit code $LASTEXITCODE)" }
}

# Runs a tool and returns its output (stdout and stderr) as text. Windows
# PowerShell 5.1 would otherwise turn any stderr line into a terminating error.
function Get-ToolOutput([string]$Exe, [string[]]$Arguments) {
    $saved = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try { $lines = & $Exe @Arguments 2>&1 | ForEach-Object { "$_" } } finally { $ErrorActionPreference = $saved }
    if ($LASTEXITCODE -ne 0) { throw "$(Split-Path $Exe -Leaf) failed (exit code $LASTEXITCODE):`n$($lines -join "`n")" }
    $lines -join "`n"
}

function Read-Properties([string]$Path) {
    $map = @{}
    foreach ($line in Get-Content $Path) {
        if ($line -match '^\s*([^#!=:\s][^=:]*?)\s*[=:]\s*(.*?)\s*$') { $map[$Matches[1]] = $Matches[2] }
    }
    $map
}

# ---------------------------------------------------------------- version
$version = (Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
if ($version -notmatch '^(\d+)\.(\d{1,2})\.(\d{1,2})$') {
    throw "package.json version must look like 1.2.3 (minor and patch up to 99), not '$version'"
}
$versionCode = [int]$Matches[1] * 10000 + [int]$Matches[2] * 100 + [int]$Matches[3]

# ---------------------------------------------------------------- tools
# Gradle needs a JDK: JAVA_HOME if it has one, else the one inside Android Studio.
$jdk = @($env:JAVA_HOME, "$env:ProgramFiles\Android\Android Studio\jbr", "$env:LOCALAPPDATA\Programs\Android Studio\jbr") |
    Where-Object { $_ -and (Test-Path (Join-Path $_ 'bin\java.exe')) } | Select-Object -First 1
if (-not $jdk) { throw 'No JDK found. Install Android Studio (it includes one) or set JAVA_HOME.' }
$env:JAVA_HOME = $jdk

$sdk = $env:ANDROID_HOME
if (-not $sdk) { $sdk = $env:ANDROID_SDK_ROOT }
$localProps = Join-Path $android 'local.properties'
if (-not $sdk -and (Test-Path $localProps)) { $sdk = (Read-Properties $localProps)['sdk.dir'] -replace '\\:', ':' -replace '\\\\', '\' }
if (-not $sdk) { $sdk = "$env:LOCALAPPDATA\Android\Sdk" }
if (-not (Test-Path $sdk)) { throw "Android SDK not found at '$sdk'. Install it with Android Studio or set ANDROID_HOME." }
$env:ANDROID_HOME = $sdk

$buildTools = Get-ChildItem (Join-Path $sdk 'build-tools') -Directory |
    Where-Object { Test-Path (Join-Path $_.FullName 'apksigner.bat') } |
    Sort-Object { [version]($_.Name -replace '[^\d.].*$', '') } | Select-Object -Last 1
if (-not $buildTools) { throw "No Android build-tools with apksigner under $sdk\build-tools." }
$apksigner = Join-Path $buildTools.FullName 'apksigner.bat'
$aapt2     = Join-Path $buildTools.FullName 'aapt2.exe'
$keytool   = Join-Path $jdk 'bin\keytool.exe'

# ---------------------------------------------------------------- signing key
$keyProps = Join-Path $android 'keystore.properties'
if (-not (Test-Path $keyProps)) {
    throw "android\keystore.properties is missing, so the app can't be signed. Restore it from your backup of the _signing folder (see the README.txt in it)."
}
$key = Read-Properties $keyProps
foreach ($name in 'storeFile', 'storePassword', 'keyAlias', 'keyPassword') {
    if (-not $key[$name]) { throw "android\keystore.properties has no $name." }
}
if (-not (Test-Path $key['storeFile'])) { throw "Signing key not found at $($key['storeFile']) (storeFile in android\keystore.properties)." }

$publishScript = Join-Path $BackendDir 'scripts\publish-android-release.js'
if ($Publish) {
    if (-not (Test-Path $publishScript)) { throw "Can't publish: $publishScript not found (set -BackendDir)." }
    if (-not (Test-Path (Join-Path $BackendDir '.env'))) { throw "Can't publish: $BackendDir\.env (the Drive login) is missing." }
}

Write-Host "DWJD Android $version (versionCode $versionCode)" -ForegroundColor Green
Write-Host "JDK:         $jdk"
Write-Host "SDK:         $sdk (build-tools $($buildTools.Name))"

# ---------------------------------------------------------------- build
Push-Location $root
try {
    if (-not $SkipWebBuild) {
        Write-Step 'Building the web app'
        Invoke-Tool 'npm.cmd' @('run', 'build')
    }
    if (-not (Test-Path (Join-Path $root 'dist\index.html'))) { throw 'dist\index.html is missing; run without -SkipWebBuild.' }

    Write-Step 'Copying it into the Android project'
    Invoke-Tool 'npx.cmd' @('cap', 'sync', 'android')
} finally { Pop-Location }

Write-Step 'Building the signed release APK'
$apk = Join-Path $android 'app\build\outputs\apk\release\app-release.apk'
if (Test-Path $apk) { Remove-Item $apk }
Push-Location $android
try { Invoke-Tool '.\gradlew.bat' @('assembleRelease', '--console=plain') } finally { Pop-Location }
if (-not (Test-Path $apk)) { throw "Gradle finished but $apk is missing (an unsigned build is named app-release-unsigned.apk)." }

# ---------------------------------------------------------------- checks
Write-Step 'Checking the APK'
$badging = ((Get-ToolOutput $aapt2 @('dump', 'badging', $apk)) -split "`n")[0]
if ($badging -notmatch "name='online\.dwjd\.app' versionCode='$versionCode' versionName='$([regex]::Escape($version))'") {
    throw "Unexpected package or version: $badging"
}

$signers = Get-ToolOutput $apksigner @('verify', '--print-certs', '--min-sdk-version', '24', $apk)
if ($signers -notmatch 'Signer #1 certificate SHA-256 digest: ([0-9a-f]{64})') { throw "No signer found:`n$signers" }
$apkCert = $Matches[1]

$env:DWJD_KS_PASS = $key['storePassword']
try {
    $keyList = Get-ToolOutput $keytool @('-list', '-v', '-keystore', $key['storeFile'], '-alias', $key['keyAlias'], '-storepass:env', 'DWJD_KS_PASS')
} finally { Remove-Item Env:DWJD_KS_PASS }
if ($keyList -notmatch 'SHA256:\s*([0-9A-F:]{95})') { throw 'Could not read the signing key certificate.' }
$keyCert = ($Matches[1] -replace ':', '').ToLowerInvariant()
if ($apkCert -ne $keyCert) { throw "The APK is signed with a different key ($apkCert) than android\keystore.properties ($keyCert)." }

# ---------------------------------------------------------------- release folder
$releaseDir = Join-Path $root "artifacts\DWJD-$version"
if (Test-Path $releaseDir) { Remove-Item $releaseDir -Recurse -Force }
New-Item -ItemType Directory -Path $releaseDir | Out-Null

$apkName = "DWJD-$version.apk"
Copy-Item $apk (Join-Path $releaseDir $apkName)
$notes = (Get-Content (Join-Path $PSScriptRoot 'How to install.txt') -Raw) -replace '\{VERSION\}', $version
[IO.File]::WriteAllText((Join-Path $releaseDir 'How to install.txt'), $notes, (New-Object Text.UTF8Encoding $false))

$hash = (Get-FileHash (Join-Path $releaseDir $apkName) -Algorithm SHA256).Hash.ToLowerInvariant()
[IO.File]::WriteAllText((Join-Path $releaseDir 'SHA256SUMS.txt'), "$hash  $apkName`n", (New-Object Text.ASCIIEncoding))

$sizeMb = [math]::Round((Get-Item (Join-Path $releaseDir $apkName)).Length / 1MB, 1)
Write-Host "`nDone: $releaseDir" -ForegroundColor Green
Write-Host "  $apkName  $sizeMb MB  (version $version, versionCode $versionCode)"
Write-Host "  signed by $($apkCert.Substring(0, 16))...  sha256 $hash"

if ($Publish) {
    Write-Step 'Publishing to Google Drive'
    Push-Location $BackendDir
    try { $published = Get-ToolOutput 'node' @($publishScript, (Join-Path $releaseDir $apkName), $version) } finally { Pop-Location }
    $published -split "`n" | Where-Object { $_ -notmatch '^\[dotenv' } | ForEach-Object { Write-Host "  $_" }
    if ($published -notmatch 'Download link: (\S+)') { throw "The publish script didn't report a link:`n$published" }
    $directLink = $Matches[1]
    if ($published -notmatch 'Drive page: (\S+)') { throw "The publish script didn't report the Drive page:`n$published" }
    $drivePage = $Matches[1]
    $linkText = "DWJD $version for Android`r`n`r`n" +
                "Share this link with testers (tapping it downloads the app):`r`n$directLink`r`n`r`n" +
                "If that doesn't download, this opens the file in Google Drive instead:`r`n$drivePage`r`n`r`n" +
                "Installed copies of the app offer this version themselves (""Update available"") when they're next opened, within about half an hour.`r`n"
    [IO.File]::WriteAllText((Join-Path $releaseDir 'Download link.txt'), $linkText, (New-Object Text.UTF8Encoding $false))
    Write-Host "`nShare this link with testers: $directLink" -ForegroundColor Green
} else {
    Write-Host "Send testers the APK together with 'How to install.txt', or run 'npm run android:release' to publish it."
}
