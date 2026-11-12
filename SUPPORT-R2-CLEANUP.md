# Richiesta supporto Freebuff — pulizia build e storage R2

**Stato:** inviata.
**Inviata il:** 2026-11-11
**Da:** niko.burlando@gmail.com
**A:** support@freebuff.com
**Oggetto:** High R2 usage — request to prune obsolete deployment artifacts and report before/after usage
**Gmail message ID:** `1a1cb4b7fe531188`
**Thread ID:** `1a1cb4b7fe531188`
**Ricevuta:** `labelIds: ["SENT"]`
**Link:** https://mail.google.com/mail/u/0/#inbox/1a1cb4b7fe531188

> Prima dell’invio: sostituisci i campi tra `[...]`, verifica la clausola di autorizzazione e usa l’email del tuo account Freebuff.

## Testo email (inglese, pronto da copiare)

Hi Freebuff Support,

I operate the following Freebuff Sites project and need help investigating and reducing its R2 object storage usage.

**Project and environment**
- Site: CourtVision AI
- Site ID: `7f3c9d2a-1b4e-4c8a-9d6f-2e5b8c1a4d70`
- Production environment ID: `bc29ea55-acfc-48fc-b13b-e2479a4aacd4`
- Worker: `site-bc29ea55acfc48fcb13be2479a4aacd4`
- Account ID: `6e5a40dd9362fb315de7ecbaad2ca12b`
- URL: https://site-bc29ea55acfc48fcb13be2479a4aacd4.freebuff.page
- Publication state: published (`published: true`, no `unpublished_at`)
- Latest production deploy: `0cacf190-575a-42ef-81cf-c0cc9448094a`
- Latest `deployed_at`: `2026-11-11T15:40:04.346Z`

**Current quota snapshot**
- Quota checked at `2026-11-11T15:34:25.241Z`
- R2 object storage: **939,677,456 / 1,000,000,000 bytes (93.97%)**
- Free headroom: ~60,322,544 bytes (~57.5 MiB)
- Framework/realtime cache: 65,536 bytes (64 KiB)
- D1 database: 0 bytes
- Storage class: Standard only; Infrequent Access is not available on this hosting plan
- R2 bindings visible on production: only `NEXT_INC_CACHE_R2_BUCKET`
- There is no application-level `FILES` binding and no user-upload feature in the app

**Why I am asking**
The current deployable OpenNext bundle in my workspace is approximately **93 MB**; the public static directory is only **10,425 bytes**. The remote R2 usage is therefore much larger than one current build. The operation history shows 17 successful production deploys (plus one failed deploy), which is consistent with historical deployment artifacts or versions being retained, but I cannot confirm the contents from the available Sites tools.

There is also a discrepancy I would like you to check: an earlier production quota reading on `2026-11-08T16:44:29Z` reported `r2Bytes: 804,831,004`. On `2026-11-11` the reading before the latest deploy was **939,677,456**, and after the deploy on `0cacf190…` completed it remained **939,677,456**. The growth of **134,846,452 bytes (~128.6 MiB)** therefore does not appear to be explained by this deploy. Please help identify whether it is historical deployment storage, framework/cache data, or another bucket consumer.

**What I am requesting**
1. Inventory the R2 objects for this site by prefix and/or deployment version.
2. Identify the objects that are not referenced by the current published production deployment.
3. Delete only obsolete deployment artifacts/versions, retaining the current production deployment and its required assets.
4. Do **not** delete the site, the current production build, D1 data, secrets, environment variables, custom domains, or the active binding.
5. If any deletion could affect the live site or a rollback target, pause and list the objects/versions for approval before deleting.
6. Report the exact number of bytes and objects deleted, the `r2Bytes` value before and after, and the UTC timestamp of the measurement.
7. Confirm how long the reduction takes to appear in the quota panel.
8. Tell me whether old deployment versions can be pruned self-service, whether there is a retention limit/cap, and whether removing them affects rollback.
9. If the 939 MB is not primarily old deployments, explain what is consuming the storage and the safe way to reduce it.

**Proposed authorization (confirm before sending)**
I authorize Freebuff Support to inspect the R2 bucket for this site and to delete only obsolete deployment versions/artifacts that are not needed by the currently published production deployment. I do not authorize deletion of the site, the current live build, current assets, database, secrets, environment variables, or custom domains. If there is any uncertainty about whether an object is in use, stop and provide an inventory instead of deleting it.

**Verification after cleanup**
I will check the Sites quota again and verify that `/api/health`, `/`, `/analyst`, and `/fonti` still respond and that the production deployment remains the current one. Please leave the site published during the cleanup, or ask me first if downtime is required.

No credentials or secret values are included in this request; please use the site/environment IDs above for lookup.

Thanks,
[Your name]
[Your Freebuff account email]

## Riepilogo per te (italiano)

- **Stato attuale:** 939.677.456 byte su 1.000.000.000, cioè **93,97%**; restano circa **57,5 MiB**.
- **Build locale attuale:** circa 93 MB; `public`: 10.425 byte; cache framework: 64 KiB; D1: 0.
- **Ultimo deploy:** `0cacf190-575a-42ef-81cf-c0cc9448094a` del 11 novembre 2026; dopo il deploy `r2Bytes` è rimasto 939.677.456.
- **Cosa chiedere:** elenco degli oggetti R2, rimozione delle sole versioni/artefatti obsoleti, conservazione della produzione corrente, nessuna cancellazione del sito o dei dati.
- **Cosa misurare:** `r2Bytes` prima e dopo, byte/oggetti rimossi, timestamp UTC e ritardo di aggiornamento del pannello.
- **Punto da chiarire:** lo storage è passato da 804.831.004 byte (8 novembre) a 939.677.456 byte (11 novembre) senza un nuovo deploy visibile nella cronologia. Chiedi esplicitamente cosa ha causato la crescita.

## Tabella di misura

Compila dopo la risposta del supporto, usando sempre la stessa fonte quota:

| Momento | Timestamp UTC | `r2Bytes` | Differenza | Note |
| --- | --- | ---: | ---: | --- |
| Baseline pre-deploy | 2026-11-11T15:34:25Z | 939.677.456 | — | `sites_inspect` |
| Dopo deploy `0cacf190…` | 2026-11-11T15:40:04Z | 939.677.456 | 0 | nessun aumento misurato |
| Dopo cleanup | [da compilare] | [da compilare] | [da compilare] | [risposta supporto] |

Calcolo: `spazio liberato = 939.677.456 − r2Bytes_finale`; percentuale liberata = `spazio liberato / 1.000.000.000 × 100`.

## Controlli da fare dopo la pulizia

- `published` deve restare `true`.
- `deployed_at` non deve cambiare senza un nuovo deploy esplicito.
- `/api/health`, `/`, `/analyst` e `/fonti` devono rispondere `200`.
- Se il supporto rimuove anche un asset ancora referenziato, il sito può rompersi: meglio fermarsi e chiedere conferma prima di azioni distruttive.
