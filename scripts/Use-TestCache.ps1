# Set cache locations for this PowerShell process and its test tools.
$cacheRoot = Join-Path (Split-Path $PSScriptRoot -Parent) '.local-cache'
$cacheDirs = @{
    TEMP = 'tmp'
    TMP = 'tmp'
    TMPDIR = 'tmp'
    npm_config_cache = 'npm'
    PIP_CACHE_DIR = 'pip'
    PLAYWRIGHT_BROWSERS_PATH = 'playwright'
    MONGOMS_DOWNLOAD_DIR = 'mongodb-binaries'
}
foreach ($entry in $cacheDirs.GetEnumerator()) {
    $path = Join-Path $cacheRoot $entry.Value
    [void][System.IO.Directory]::CreateDirectory($path)
    [Environment]::SetEnvironmentVariable($entry.Key, $path, 'Process')
}
