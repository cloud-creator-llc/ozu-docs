# Ozu docs (Mintlify)

Source for [docs.ozu.studio](https://docs.ozu.studio) / [ozu.mintlify.app](https://ozu.mintlify.app).

Content migrated from the archived Starlight tree in `ozu-studio/docs-public/` (2026-08-09), with PrePrompt/Eden → Ozu renames.

## Local

```bash
npm i -g mintlify
mintlify dev
```

## Deploy

Push to `main` on `cloud-creator-llc/ozu-docs`. Mintlify deploys automatically.

## Custom domain

In Mintlify dashboard → Custom domain → add `docs.ozu.studio`, then create the TXT verification records and CNAME to `cname.mintlify.builders` (see Mintlify docs).
