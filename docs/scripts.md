# Linux scripts

These files are in `public/scripts/` and can be downloaded from their lessons. Read a script before running it, and try it on a test machine first.

| Script | What it does | Changes anything? |
| --- | --- | --- |
| `ssh-failed-logins.sh [threshold] [logfile]` | Counts failed SSH logins per address and flags any that also got in | No |
| `disk-guard.sh [percent]` | Reports file systems low on space or inodes | No |
| `backup-verify.sh SOURCE BACKUP_DIR [KEEP]` | Archives a folder, restores it to compare, then removes its own old archives | Writes and prunes in the backup folder |
| `file-integrity.sh baseline\|check LIST PATH...` | Records file hashes, and later lists differences | Writes only the list |
| `audit-host.sh` | Looks for common mistakes that let an intruder become root | No |

They need Bash and standard Linux tools. Each returns 0 when all is well and another number when something needs attention, so a scheduler or monitor can react. The exact codes are at the top of each file.

## Run one on a schedule

Example: check disks every five minutes with systemd.

`/etc/systemd/system/disk-guard.service`

```ini
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/disk-guard.sh 85
```

`/etc/systemd/system/disk-guard.timer`

```ini
[Timer]
OnCalendar=*:0/5

[Install]
WantedBy=timers.target
```

```
sudo install -o root -g root -m 755 disk-guard.sh /usr/local/sbin/
sudo systemctl daemon-reload
sudo systemctl enable --now disk-guard.timer
systemctl --failed
```

A failed check shows up in `systemctl --failed` and in the journal. Connect that to whatever sends your alerts.

## Test

`npm run test:scripts` runs every script in a throwaway Debian container, including failure cases.
