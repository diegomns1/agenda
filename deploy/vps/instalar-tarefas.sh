#!/bin/bash
# Instala as tarefas automáticas do Vaguinha na VPS (o Diego roda uma vez):
#   ssh root@179.198.107.151 bash /root/vaguinha/instalar-tarefas.sh
# - a cada 5 min: se tiver push novo no GitHub, publica (verificar-atualizacao.sh)
# - todo dia às 3h (Brasília): backup dos dados (backup-banco.mjs), guarda 14 dias
# - a cada 5 min: vigia (vigia.mjs) avisa por e-mail e celular se o painel cair ou o backup não rodar
# Não mexe nas outras tarefas do cron.
set -euo pipefail
cd /root/vaguinha
chmod +x verificar-atualizacao.sh atualizar.sh
git -C /root/vaguinha/atual rev-parse HEAD > /root/vaguinha/versao-publicada
( crontab -l 2>/dev/null | grep -v '/root/vaguinha/' || true
  echo '*/5 * * * * bash /root/vaguinha/verificar-atualizacao.sh >/dev/null 2>&1 # vaguinha: publica push novo'
  echo '0 6 * * * node /root/vaguinha/backup-banco.mjs >> /root/vaguinha/backups/backup.log 2>&1 # vaguinha: backup 3h BRT'
  echo '*/5 * * * * node /root/vaguinha/vigia.mjs >> /root/vaguinha/vigia.log 2>&1 # vaguinha: vigia do painel'
) | crontab -
echo "Tarefas instaladas:"
crontab -l | grep vaguinha
echo
echo "Testando o backup agora..."
node /root/vaguinha/backup-banco.mjs || echo "(o backup avisou um problema; veja a linha acima)"
echo
echo "Testando o vigia agora (vai chegar um e-mail de teste)..."
node /root/vaguinha/vigia.mjs --teste || echo "(o teste do vigia falhou; veja a linha acima)"
echo
echo "Pronto. Pode avisar o Claude."
