@echo off
echo Iniciando WaJato via PM2...
cd /d C:\Users\jotas\wajato
pm2 start "node_modules/next/dist/bin/next" --name wajato-web -- start
pm2 start --interpreter none --name wajato-worker -- npx tsx src/workers/message-worker.ts
pm2 start --interpreter none --name wajato-warmup -- npx tsx src/workers/scheduler-worker.ts
pm2 save
pm2 status
pause
