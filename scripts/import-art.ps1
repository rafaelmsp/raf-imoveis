param([string]$ZipPath = (Join-Path $HOME 'Downloads/RAF_Imoveis_Artes_WebP.zip'))
$ErrorActionPreference = 'Stop'
$Repo = Split-Path $PSScriptRoot -Parent
Set-Location $Repo
if ((git remote get-url origin) -notmatch 'rafaelmsp/raf-imoveis') { throw 'Repositorio incorreto.' }
if ((git branch --show-current) -ne 'main') { throw 'Selecione main.' }
if (git status --porcelain) { throw 'Existem alteracoes locais. Revise antes de importar.' }
if (!(Test-Path -LiteralPath $ZipPath -PathType Leaf)) { throw "Pacote nao encontrado: $ZipPath" }
$expected = @{
 'login-mobile.webp'='47e6ce921d64b360bd2f997b97151657dc9a3cb5a480e8240f21cf683c714eb6'
 'apartamentos.webp'='54955bf59f0c3439c70de57dbe6eeddc7ff3c34a56be161a8639a0dcc8f1a8f9'
 'alugueis.webp'='7b1d9c662166c4bdc3dd98aec9e5a3ea5ea053ac0a653d957154f5a82a123a41'
 'dashboard-hero.webp'='5340daa898b1f6e7ab37355a90898038ba0cd58d1c5dbad93b393c4ceb3c026b'
 'login-desktop.webp'='b4960e7d0ff184b7813f5bd7385166acc2b5b6375528cd8e40770e2ee0998cde'
 'patrimonio.webp'='c0649dbf529506515d483e214ae6ec6be4d34e5a517b800acb8b9780ddfe8bc6'
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive=[IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $ZipPath).Path)
$temp=Join-Path ([IO.Path]::GetTempPath()) ('raf-art-'+[guid]::NewGuid())
try {
 New-Item -ItemType Directory -Path $temp | Out-Null
 foreach($name in $expected.Keys) {
  $entry=$archive.GetEntry("public/assets/art/$name")
  if (!$entry -or $entry.Length -gt 500000) {throw "Arquivo ausente ou invalido: $name"}
  $file=Join-Path $temp $name
  [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,$file)
  if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $expected[$name]) {throw "Hash invalido: $name"}
 }
 New-Item -ItemType Directory -Force -Path 'public/assets/art' | Out-Null
 foreach($name in $expected.Keys){Copy-Item -LiteralPath (Join-Path $temp $name) -Destination (Join-Path 'public/assets/art' $name) -Force}
} finally {
 $archive.Dispose()
 if (Test-Path $temp) {Remove-Item -LiteralPath $temp -Recurse -Force}
}
git add -- public/assets/art
git diff --cached --quiet
if ($LASTEXITCODE -eq 0) {Write-Output 'Artes ja importadas.'; exit 0}
git commit -m 'Add six verified cinematic WebP assets'
if($LASTEXITCODE -ne 0){throw 'Commit falhou.'}
git push origin main
if($LASTEXITCODE -ne 0){throw 'Push falhou.'}
Write-Output 'Seis imagens verificadas e enviadas ao GitHub.'
