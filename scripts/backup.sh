#!/bin/sh
# Nightly RiffQuest database backup, 14 days kept in ./backups on the server.
set -eu
STAMP=$(date +%Y%m%d-%H%M)
pg_dump -h riffquest-db -U riffquest -d riffquest -Fc -f "/backups/riffquest-$STAMP.dump"
find /backups -name 'riffquest-*.dump' -mtime +14 -delete
echo "backup ok $STAMP"
