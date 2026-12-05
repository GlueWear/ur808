"""Stage a built ur808 desk on one explicitly selected test ship."""
from pathlib import Path
import argparse
import hashlib
import json
import os
import shutil
import time

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'desk'
SHIPS = ('mignes', 'dolten')
parser = argparse.ArgumentParser()
parser.add_argument('--ship', choices=SHIPS, default='mignes')
parser.add_argument('--check', action='store_true')
args = parser.parse_args()
config_file = ROOT / '.stage-targets.local.json'
try:
    targets = json.loads(config_file.read_text()) if config_file.exists() else {}
    if not isinstance(targets, dict):
        raise ValueError('expected a JSON object')
except (ValueError, OSError) as error:
    raise SystemExit(f'Cannot read {config_file.name}: {error}')
setting = 'UR808_' + args.ship.upper() + '_DESK'
configured = os.environ.get(setting) or targets.get(args.ship)
if not isinstance(configured, str) or not configured.strip():
    raise SystemExit(f'Set {setting} or configure {args.ship} in {config_file.name}.')
target = Path(configured).expanduser().resolve()
if not target.is_dir():
    raise SystemExit(f'The ur808 desk must be mounted on {args.ship} before staging.')
record = ROOT / 'backups' / ('staged-hashes.json' if args.ship == 'mignes' else 'staged-hashes-dolten.json')
initial = ROOT / 'backups/initial-mounted-desk'
known = json.loads(record.read_text()) if record.exists() else {}
digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
files = sorted(p for p in SOURCE.rglob('*') if p.is_file() and p.name != '.DS_Store')
for source in files:
    rel = source.relative_to(SOURCE)
    mounted = target / rel
    original = initial / rel
    expected = known.get(str(rel)) or (digest(original) if original.exists() else None)
    if mounted.exists() and digest(mounted) not in (expected, digest(source)):
        raise SystemExit(f'Desk changed outside this build; preserve and review {args.ship}/{rel} before staging.')
if args.check:
    print(f'Checked {len(files)} source files. Target: {args.ship} / ur808. No files changed.')
    raise SystemExit(0)
backup = ROOT / 'backups' / ('before-stage-' + args.ship + '-' + time.strftime('%Y%m%d-%H%M%S'))
count = 0
for source in files:
    rel = source.relative_to(SOURCE)
    mounted = target / rel
    if mounted.exists() and digest(mounted) == digest(source):
        continue
    if mounted.exists():
        saved = backup / rel
        saved.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(mounted, saved)
    mounted.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source, mounted)
    count += 1
hashes = {str(p.relative_to(SOURCE)): digest(p) for p in files}
if any(digest(target / name) != sha for name, sha in hashes.items()):
    raise SystemExit('Verification failed: the staged desk differs from the source.')
record.parent.mkdir(parents=True, exist_ok=True)
record.write_text(json.dumps(hashes, indent=2) + '\n')
print(f'Staged {count} files on {args.ship} / ur808; verified {len(files)} files. Unrelated files preserved. No dojo commands run.')
