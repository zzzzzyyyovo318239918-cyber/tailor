# Safe end-to-end Tailor demo using an isolated temporary directory.
# Does not touch real ~/.tailor, ~/.dsh, ~/.codex, or ~/.claude.
$ErrorActionPreference = 'Stop'

$repoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$cli = Join-Path $repoRoot 'dist\cli.js'
if (-not (Test-Path $cli)) {
  throw "Build first: run 'npm run build' in $repoRoot"
}

$tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("tailor-demo-" + [Guid]::NewGuid().ToString('N').Substring(0, 8))
$env:TAILOR_HOME = Join-Path $tmp 'tailor-home'
$env:DSH_HOME = Join-Path $tmp 'dsh'
$env:CODEX_HOME = Join-Path $tmp 'codex'
$env:CLAUDE_CONFIG_DIR = Join-Path $tmp 'claude'
$projectDir = Join-Path $tmp 'sample-project'
New-Item -ItemType Directory -Force -Path $projectDir | Out-Null

Write-Host "Using isolated demo directory: $tmp"
node $cli init
node $cli add "Answer with the conclusion first, then list the steps." --category communication --source-quote "Lead with the conclusion."
node $cli candidate "Prefer small, reviewable diffs." --category workflow --quote "Keep diffs small." --agent dsh
node $cli candidates
node $cli confirm c-0001
node $cli add "Use Conventional Commits in this repository." --scope project --project $projectDir --category project
node $cli sync --target dsh
node $cli sync --target dsh --project $projectDir
node $cli sync --target codex --dry-run
node $cli sync --target claude-code --dry-run
node $cli doctor
node $cli report --days 7
Write-Host "Demo complete. Temporary files left at: $tmp"
