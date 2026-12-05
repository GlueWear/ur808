# ur-808 development

This repository is the canonical source for `%ur808`. The application branding is `ur-808`.

- Edit browser sources in `ui/`, Gall sources in `desk/`, and the bundled song in `bundled-songs/`.
- Run `node scripts/build.mjs` after browser or bundled-song changes. Commit the generated desk assets with their sources.
- Run checks appropriate to the change; see README for the native and browser test setup. Browser tests share a fixture server and must run sequentially.
- Only `desk/` is a ship payload. Keep repository tooling, backups, test output, credentials and piers out of Clay.
- Local test-ship paths belong in the ignored `.stage-targets.local.json` or the documented environment variables. Staging must preserve and reject unexplained external desk changes. It must not execute Dojo commands.
- In this project, a request to **distribution sync commit push** means syncing the built desk to the live **~nolset** distribution ship, then committing and pushing this repository's `main` branch. Confirm the current live mount from local environment configuration; do not guess from an old pier directory.
- Git commits and Urbit `|commit %ur808` are separate operations. Follow the user's requested scope; repository setup alone does not request a distribution sync, ship commit or Treaty publication.
- Preserve bundled third-party licenses and source notices.
