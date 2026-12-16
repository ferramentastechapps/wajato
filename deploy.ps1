# deploy.ps1
# Script local para commitar, dar push no GitHub e atualizar os serviços locais no PM2.

$ErrorActionPreference = "Stop"

Write-Host "=== 📦 1. Adicionando alterações ao Git ===" -ForegroundColor Cyan
git add .

$hasChanges = git status --porcelain
if ($hasChanges) {
    $commitMsg = Read-Host "Digite a mensagem do commit [Auto-deploy]"
    if ([string]::IsNullOrEmpty($commitMsg)) {
        $commitMsg = "Auto-deploy: atualizações gerais"
    }

    Write-Host "=== 💾 2. Criando Commit ===" -ForegroundColor Cyan
    git commit -m $commitMsg
} else {
    Write-Host "=== ℹ️  Nenhuma alteração pendente para commit ===" -ForegroundColor Yellow
}

Write-Host "=== 📤 3. Enviando para o GitHub ===" -ForegroundColor Cyan
git push

Write-Host "=== 🏗️  4. Compilando Next.js localmente ===" -ForegroundColor Cyan
pm2 stop wajato-web 2>$null | Out-Null
npm run build

Write-Host "=== ⚙️  5. Reiniciando processos locais no PM2 ===" -ForegroundColor Cyan
pm2 restart wajato-web wajato-worker wajato-warmup --update-env
pm2 save

Write-Host "=== 🎉 Atualização local finalizada com sucesso! ===" -ForegroundColor Green
