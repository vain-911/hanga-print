# 18 · Private file storage

**Status:** Built · **Area:** Platform · **Code:** `src/lib/storage.ts`, `src/lib/supabase/`, `src/app/api/media/design/[id]`, `src/app/api/media/proof/[id]`, `src/app/api/admin/file`

## Purpose
Store customer artwork, print files, proofs and QC photos privately. Customer designs are the customer's property and a partner's working material; none of it should be publicly guessable.

## Storage modes
| Mode | When | Where |
|---|---|---|
| **Supabase Storage** | `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SECRET_KEY` set | Private bucket `private-files` (25 MB limit; PNG, JPEG, WEBP only) |
| **Local disk** | Otherwise (development) | `STORAGE_DIR` (default `./storage`) |

The bucket is created by the initial migration with `public = false`. The app reads and writes it server-side with the secret key; no storage policies are exposed to browser clients.

## Requirements
1. Files are saved under a folder by purpose (`print`, `preview`, `uploads`, `proofs`, `qc`) with a random id and extension.
2. Allowed types: PNG, JPG/JPEG, WEBP. The type is checked by **sniffing the file's bytes**, not the extension or declared MIME type. Empty files are treated as "no file".
3. Size limits: print PNG 25 MB, preview 3 MB, original upload 15 MB, proof and QC photo 10 MB.
4. Storage keys are validated (`[a-z0-9_-/]` plus allowed extension, no `..`) before any read.
5. Files are delivered only through authorised routes:
   - **Design preview** (`/api/media/design/[id]`): the cart owner, the customer who ordered it, anyone holding the order link token, or an admin.
   - **Proof image** (`/api/media/proof/[id]`): the order's customer (session or token) or an admin.
   - **Original for cart editing** (`/api/media/design/[id]?upload=<index>`): the current cart must still contain a line for that design. An order token alone does not grant access to an original.
   - **Operator downloads** (print files, originals, QC photos): admin only via `/api/admin/file`.
6. Customer design previews and admin downloads use private, non-cacheable responses. Finalized previews authorize against the owning order or its private token. The cart cookie grants access to active cart items only.

## Acceptance criteria
- A direct request to the storage bucket URL without credentials fails.
- Another customer cannot fetch a design preview by guessing its id.
- Uploading an executable renamed to `.png` is rejected.

## Open items
Retention and deletion policy for abandoned carts' files; virus scanning if file types widen; CDN for previews if traffic grows.
