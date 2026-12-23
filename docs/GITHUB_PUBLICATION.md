# GitHub publication and release workflow

GKE includes repository templates and automated release workflows under the .github/workflows folder.

## What CI does

On pushes to main or master, pull requests, and manual dispatch:
1. Run the Python unit suite on Python 3.10, 3.11, and 3.12.
2. Compile-check Python source and validate the bundled dashboard JSON/JavaScript.
3. Cross-compile the standalone Windows application with MinGW-w64.
4. Run static PE, dependency, provenance, and native-source checks.
5. Upload the Windows executable and checksum as a workflow artifact.

## Publish the sanitized repository

After the GitHub account has permission to create a public repository (or write to an empty public repository), run:

    bash scripts/publish_github.sh

The helper first builds a sanitized source archive, extracts it into a temporary directory, initializes a fresh Git history, checks for local secrets/raw harvest directories, and then creates/pushes the public repository. It never pushes the existing working tree or its historical commits. You can select another repository using --repo OWNER/NAME.

To publish the versioned GitHub Release immediately after the initial branch push:

    bash scripts/publish_github.sh --release

The helper pushes a tag matching the version in pyproject.toml (for example, v1.8.0). This triggers the Release workflow.

## Manual release alternative

1. Review the release notes and confirm that the source code and datasets may be publicly redistributed.
2. Confirm that the version in pyproject.toml, native resource files, and build script matches the intended tag.
3. Push the sanitized source to the public repository.
4. Create and push a matching semantic-version tag, for example:

       git tag v1.8.0
       git push origin v1.8.0

5. The Release workflow reruns tests, builds the Windows executable, creates a sanitized source archive, generates SHA-256 checksums, and attaches all three files to a GitHub Release.

A tag whose version does not match pyproject.toml fails before publication. Releases are not signed in this workflow; add code signing and provenance attestations before making stronger authenticity claims.

## Source archive and sensitive data

scripts/package_source.py produces a source archive containing application code, docs, tests, public UI assets, reviewed reference maps, and generated public dashboard/native snapshots. It intentionally excludes raw corpus harvests, checkpoints, local configuration, environment files, credentials, compiled executables, APKs, and local build folders.

Review the archive contents before uploading it to another service. The GitHub workflows do not upload local research corpora or API credentials.

## Licensing and publication rights

This repository does not currently include an open-source license. Public visibility on GitHub does not by itself grant permission to reuse, modify, or redistribute code or datasets. The rights holder must select and approve a license before GKE is advertised as open source. Each external dataset retains its own provider terms and attribution requirements.
