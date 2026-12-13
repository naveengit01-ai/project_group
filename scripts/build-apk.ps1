<#
.SYNOPSIS
    Builds the two signed Android apps to share with testers:
      DWJD        (donors; online.dwjd.app)    artifacts\DWJD-<version>\DWJD-<version>.apk
      DWJD Rider  (riders; online.dwjd.rider)  artifacts\DWJD-Rider-<version>\DWJD-Rider-<version>.apk
    each with install notes and checksums.

.DESCRIPTION
    For each app:
    1. Builds the web app for it (vite, VITE_APP_VARIANT=user or rider) and
       copies it into the Android project (cap sync).
    2. Builds that app's release APK with Gradle (product flavor user or
       rider), signed with the key that android\keystore.properties points to.
    3. Checks the package, name, version, signature and the web build inside,
       then writes the APK, "How to install.txt" and SHA256SUMS.txt to its
       release folder.
    DWJD Rider is built first, so what's left in dist\ and the Android project
    afterwards is the DWJD build, as for the website.

    The version comes from "version" in package.json and is the same for both
    apps. Raise it for every build you share (1.0.0 -> 1.0.1 or 1.1.0) or
    phones won't take it as an update.

    Run from the project folder:
        npm run android:apk                      build both apps
        npm run android:release                  build both, then publish to Google Drive
        npm run android:apk -- -App rider        just one app (user or rider)

.PARAMETER App
    user, rider or both (default).

.PARAMETER Publish
    Also upload each APK to Google Drive (folder "DWJD Android releases") with
    the backend's publish script. Installed copies of that app then show
    "Update available" for it when they're next opened (allow up to half an
    hour). Writes the links to share to "Download link.txt" in each release
    folder.

.PARAMETER BackendDir
    Where back-end-project-group is (it holds the Drive login in .env).
    Default: next to this project.
#>
[CmdletBinding()]
param(
    [ValidateSet('user', 'rider', 'both')]
    [string]$App = 'both',
    [switch]$Publish,
    [string]$BackendDir
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 3

$root    = Split-Path $PSScriptRoot -Parent
$android = Join-Path $root 'android'
if (-not $BackendDir) { $BackendDir = Join-Path (Split-Path $root -Parent) 'back-end-project-group' }

# The two apps. Flavor = the product flavor in android\app\build.gradle.
$Apps = [ordered]@{
    rider = @{ Name = 'DWJD Rider'; Package = 'online.dwjd.rider'; Flavor = 'rider'; FilePrefix = 'DWJD-Rider'; Notes = 'How to install - Rider.txt' }
    user  = @{ Name = 'DWJD';       Package = 'online.dwjd.app';   Flavor = 'user';  FilePrefix = 'DWJD';       Notes = 'How to install.txt' }
}
$selected = @($Apps.Keys | Where-Object { $App -eq 'both' -or $_ -eq $App })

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

# Which app a web build is for: app-variant.txt, written by vite.config.js.
function Get-WebVariant([string]$File) {
    if (-not (Test-Path $File)) { return '(none)' }
    (Get-Content $File -Raw).Trim()
}

# The same, read from inside an APK.
function Get-ApkWebVariant([string]$Apk) {
    Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
    $zip = [IO.Compression.ZipFile]::OpenRead($Apk)
    try {
        $entry = $zip.GetEntry('assets/public/app-variant.txt')
        if (-not $entry) { return '(none)' }
        $reader = New-Object IO.StreamReader($entry.Open())
        try { $reader.ReadToEnd().Trim() } finally { $reader.Dispose() }
    } finally { $zip.Dispose() }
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
    throw "android\keystore.properties is missing, so the apps can't be signed. Restore it from your backup of the _signing folder (see the README.txt in it)."
}
$key = Read-Properties $keyProps
foreach ($name in 'storeFile', 'storePassword', 'keyAlias', 'keyPassword') {
    if (-not $key[$name]) { throw "android\keystore.properties has no $name." }
}
if (-not (Test-Path $key['storeFile'])) { throw "Signing key not found at $($key['storeFile']) (storeFile in android\keystore.properties)." }

$env:DWJD_KS_PASS = $key['storePassword']
try {
    $keyList = Get-ToolOutput $keytool @('-list', '-v', '-keystore', $key['storeFile'], '-alias', $key['keyAlias'], '-storepass:env', 'DWJD_KS_PASS')
} finally { Remove-Item Env:DWJD_KS_PASS }
if ($keyList -notmatch 'SHA256:\s*([0-9A-F:]{95})') { throw 'Could not read the signing key certificate.' }
$keyCert = ($Matches[1] -replace ':', '').ToLowerInvariant()

$publishScript = Join-Path $BackendDir 'scripts\publish-android-release.js'
if ($Publish) {
    if (-not (Test-Path $publishScript)) { throw "Can't publish: $publishScript not found (set -BackendDir)." }
    if (-not (Test-Path (Join-Path $BackendDir '.env'))) { throw "Can't publish: $BackendDir\.env (the Drive login) is missing." }
}

Write-Host "DWJD Android apps $version (versionCode $versionCode): $(($selected | ForEach-Object { $Apps[$_].Name }) -join ', ')" -ForegroundColor Green
Write-Host "JDK:         $jdk"
Write-Host "SDK:         $sdk (build-tools $($buildTools.Name))"

$results = @()
foreach ($id in $selected) {
    $info = $Apps[$id]
    $name = $info.Name

    # ------------------------------------------------------------ build
    Push-Location $root
    try {
        Write-Step "$name`: building the web app"
        $env:VITE_APP_VARIANT = $id
        try { Invoke-Tool 'npm.cmd' @('run', 'build') } finally { Remove-Item Env:VITE_APP_VARIANT }
        $built = Get-WebVariant (Join-Path $root 'dist\app-variant.txt')
        if ($built -ne $id) { throw "dist\ holds the '$built' web build, not '$id'." }

        Write-Step "$name`: copying it into the Android project"
        Invoke-Tool 'npx.cmd' @('cap', 'sync', 'android')
        $synced = Get-WebVariant (Join-Path $android 'app\src\main\assets\public\app-variant.txt')
        if ($synced -ne $id) { throw "The Android project holds the '$synced' web build after cap sync, not '$id'." }
    } finally { Pop-Location }

    Write-Step "$name`: building the signed release APK"
    $flavor = $info.Flavor
    $task = 'assemble' + $flavor.Substring(0, 1).ToUpperInvariant() + $flavor.Substring(1) + 'Release'
    $apk = Join-Path $android "app\build\outputs\apk\$flavor\release\app-$flavor-release.apk"
    if (Test-Path $apk) { Remove-Item $apk }
    Push-Location $android
    try { Invoke-Tool '.\gradlew.bat' @($task, '--console=plain') } finally { Pop-Location }
    if (-not (Test-Path $apk)) { throw "Gradle finished but $apk is missing (an unsigned build is named app-$flavor-release-unsigned.apk)." }

    # ------------------------------------------------------------ checks
    Write-Step "$name`: checking the APK"
    $badging = Get-ToolOutput $aapt2 @('dump', 'badging', $apk)
    $first = ($badging -split "`n")[0]
    if ($first -notmatch "name='$([regex]::Escape($info.Package))' versionCode='$versionCode' versionName='$([regex]::Escape($version))'") {
        throw "Unexpected package or version: $first"
    }
    if ($badging -notmatch "(?m)^application-label:'$([regex]::Escape($name))'") {
        throw "The app isn't called '$name': $((($badging -split "`n") | Where-Object { $_ -like 'application-label:*' }) -join ' ')"
    }
    $inside = Get-ApkWebVariant $apk
    if ($inside -ne $id) { throw "$name's APK holds the '$inside' web build, not '$id'." }

    $signers = Get-ToolOutput $apksigner @('verify', '--print-certs', '--min-sdk-version', '24', $apk)
    if ($signers -notmatch 'Signer #1 certificate SHA-256 digest: ([0-9a-f]{64})') { throw "No signer found:`n$signers" }
    $apkCert = $Matches[1]
    if ($apkCert -ne $keyCert) { throw "$name is signed with a different key ($apkCert) than android\keystore.properties ($keyCert)." }

    # ------------------------------------------------------------ release folder
    $prefix = $info.FilePrefix
    $releaseDir = Join-Path $root "artifacts\$prefix-$version"
    if (Test-Path $releaseDir) { Remove-Item $releaseDir -Recurse -Force }
    New-Item -ItemType Directory -Path $releaseDir | Out-Null

    $apkName = "$prefix-$version.apk"
    Copy-Item $apk (Join-Path $releaseDir $apkName)
    $notes = (Get-Content (Join-Path $PSScriptRoot $info.Notes) -Raw) -replace '\{VERSION\}', $version
    [IO.File]::WriteAllText((Join-Path $releaseDir 'How to install.txt'), $notes, (New-Object Text.UTF8Encoding $false))

    $hash = (Get-FileHash (Join-Path $releaseDir $apkName) -Algorithm SHA256).Hash.ToLowerInvariant()
    [IO.File]::WriteAllText((Join-Path $releaseDir 'SHA256SUMS.txt'), "$hash  $apkName`n", (New-Object Text.ASCIIEncoding))

    $sizeMb = [math]::Round((Get-Item (Join-Path $releaseDir $apkName)).Length / 1MB, 1)
    Write-Host "`n$name done: $releaseDir" -ForegroundColor Green
    Write-Host "  $apkName  $sizeMb MB  ($($info.Package), version $version, versionCode $versionCode)"
    Write-Host "  signed by $($apkCert.Substring(0, 16))...  sha256 $hash"

    $directLink = $null
    if ($Publish) {
        Write-Step "$name`: publishing to Google Drive"
        Push-Location $BackendDir
        try { $published = Get-ToolOutput 'node' @($publishScript, (Join-Path $releaseDir $apkName), $version, $id) } finally { Pop-Location }
        $published -split "`n" | Where-Object { $_ -notmatch '^\[dotenv' } | ForEach-Object { Write-Host "  $_" }
        if ($published -notmatch 'Download link: (\S+)') { throw "The publish script didn't report a link:`n$published" }
        $directLink = $Matches[1]
        if ($published -notmatch 'Drive page: (\S+)') { throw "The publish script didn't report the Drive page:`n$published" }
        $drivePage = $Matches[1]
        $linkText = "$name $version for Android`r`n`r`n" +
                    "Share this link with testers (tapping it downloads the app):`r`n$directLink`r`n`r`n" +
                    "If that doesn't download, this opens the file in Google Drive instead:`r`n$drivePage`r`n`r`n" +
                    "Installed copies of $name offer this version themselves (""Update available"") when they're next opened, within about half an hour.`r`n"
        [IO.File]::WriteAllText((Join-Path $releaseDir 'Download link.txt'), $linkText, (New-Object Text.UTF8Encoding $false))
    }
    $results += [pscustomobject]@{ Name = $name; Folder = $releaseDir; Link = $directLink }
}

Write-Host ''
foreach ($r in $results) {
    if ($r.Link) { Write-Host "$($r.Name): share this link with testers: $($r.Link)" -ForegroundColor Green }
    else { Write-Host "$($r.Name): $($r.Folder)" -ForegroundColor Green }
}
if (-not $Publish) {
    Write-Host "Send testers each APK together with its 'How to install.txt', or run 'npm run android:release' to publish them."
}
