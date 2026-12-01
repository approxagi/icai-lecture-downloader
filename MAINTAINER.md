# Maintainer guide

Commit changes on main, then run one command in the project folder:

```sh
scripts/release.sh 1.5.7 "Brief description of changes"
```

The script updates the manifest version, tests, builds the extension ZIP and checksum, commits and pushes the version, and publishes a GitHub Release. It uses the project-scoped `git gh` login. Requires Git, GitHub CLI, Python 3 and Node.js. Existing tags are never overwritten. If publishing fails after a version bump, fix the error and rerun the same version as long as its tag does not exist. No GitHub Actions, Cloudflare or additional secrets. The extension checks public GitHub Releases only on demand. Installation remains manual. Use only for authorized copies.
