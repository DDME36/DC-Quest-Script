# Signing keys

`zentyr.js` is signed so the loader inside Discord will only run a script that was
produced by whoever holds the **private** key. This stops a compromised GitHub
repo (or a man-in-the-middle) from pushing malicious code to every user.

- **`zentyr-public.key`** — base64 SPKI public key. Committed, and compiled into the
  EXE. Safe to share.
- **Private key** — lives at `~/.zentyr/zentyr-signing-key.pem` (or `$ZENTYR_SIGNING_KEY`).
  **Never commit it.** Back it up somewhere safe; if you lose it you must generate a
  new pair and rebuild/redistribute the EXE.

## One-time setup

```bash
npm run keygen        # creates the key pair (RSA-3072 by default)
```

Then build, sign and verify in one step:

```bash
npm run release       # build zentyr.js -> sign it -> verify the signature
```

Rotating keys (`npm run keygen -- --force`) invalidates every EXE built with the old
public key, so only do it if the private key may have leaked.
