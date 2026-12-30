# Backup & Restore Procedures

AmchiPDF stores **no permanent user documents**. The only persistent application state is:
- `/app/data/amchi-config.json` (branding, tool/guide toggles, AdSense config, limits, aggregate analytics counts, manual revenue/cost logs, admin credential hash, audit logs).

## Backup (Docker VPS)

```bash
mkdir -p ~/amchipdf-backups
docker run --rm \
  -v amchipdf_amchi_data:/data \
  -v ~/amchipdf-backups:/backup \
  alpine tar czf /backup/amchi-data-$(date +%F).tar.gz -C /data .
```

Keep off-server encrypted backups (e.g., S3/Backblaze/scp) for at least 30 days. Never commit `amchi-config.json` to public Git repositories because it contains your admin credential hash and operational settings.

## Restore

```bash
docker compose down
docker run --rm \
  -v amchipdf_amchi_data:/data \
  -v ~/amchipdf-backups:/backup \
  alpine sh -c "rm -rf /data/* && tar xzf /backup/amchi-data-YYYY-MM-DD.tar.gz -C /data"
docker compose up -d
curl -fsS http://127.0.0.1:3000/api/health
```

## Temporary Files

`/tmp/amchipdf-jobs` is strictly ephemeral and auto-cleaned by the server TTL sweep (`JOB_TTL_MINUTES`, default 15 minutes). Do not back up temp jobs.
