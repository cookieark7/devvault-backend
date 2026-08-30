# Deploying DevVault

**Topology:** Frontend on **Vercel** · Backend (Node) in Docker on your **EC2** behind your **Nginx** · Postgres + **pgvector** on **Neon** (managed, free) · Knowledge hub in **S3** · Embeddings via **HuggingFace**.

---

## 0. Prerequisites (on the EC2 host)
- Docker + the Docker Compose plugin (`docker compose version`)
- Nginx installed (you already have it)
- A domain/subdomain for the API, e.g. `api.your-domain.com`, pointing (A record) at the EC2 public IP
- The `devvault-backend` repo cloned on the host

## 1. AWS: instance role + metadata hop limit
The container reads S3 using the **EC2 instance role** (no keys on disk).

1. Attach an IAM role to the instance with this policy (read **and** write, since the app now writes uploads):
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       { "Effect": "Allow", "Action": "s3:ListBucket", "Resource": "arn:aws:s3:::devvault-hub" },
       { "Effect": "Allow", "Action": ["s3:GetObject","s3:PutObject","s3:DeleteObject"], "Resource": "arn:aws:s3:::devvault-hub/knowledge/*" }
     ]
   }
   ```
2. **Raise the IMDS hop limit to 2** so containers can reach the role (IMDSv2 defaults to 1, which blocks Docker):
   ```bash
   aws ec2 modify-instance-metadata-options --instance-id <id> --http-put-response-hop-limit 2 --http-tokens required
   ```

## 2. Database: Neon (managed pgvector, free)
1. Create a free project at **https://neon.tech** — pick the region **closest to your EC2** (minimizes per-query latency; Neon compute also autosuspends when idle, so the first request after a pause has a brief cold start).
2. Grab the **direct** connection string — toggle **Connection pooling OFF** in Neon's connect widget (or use the host **without** `-pooler`). Prisma migrations need a direct session. Keep `?sslmode=require`.
3. No manual extension step — `migrate deploy` runs `CREATE EXTENSION vector` for you.

## 3. Backend: build + run (on the EC2)
```bash
cd devvault-backend
cp .env.production.example .env
```
Edit `.env`: paste the Neon **`DATABASE_URL`**; set strong `JWT_*` secrets (`openssl rand -hex 32`), `CORS_ORIGIN` = your Vercel URL, `HUGGINGFACE_API_KEY`, `KNOWLEDGE_S3_BUCKET`, `AWS_REGION`. **Do not** set `AWS_ACCESS_KEY_ID` — the instance role provides it.

Then:
```bash
docker compose up -d --build
```
This builds + starts the API, runs `prisma migrate deploy` against Neon on boot (creates the `vector` extension, all tables, and the HNSW index), and listens on `127.0.0.1:4000`.

Verify:
```bash
docker compose logs -f api        # look for "Server running on port 4000"
curl -s http://127.0.0.1:4000/health
```

> On a 1 GB t2.micro the image **build** can spike memory — add a 2 GB swapfile first:
> ```bash
> sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile && echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
> ```

## 3. Nginx + TLS
```bash
sudo cp deploy/nginx.devvault.conf /etc/nginx/sites-available/devvault
sudo sed -i 's/api.your-domain.com/api.YOURDOMAIN.com/' /etc/nginx/sites-available/devvault
sudo ln -s /etc/nginx/sites-available/devvault /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d api.YOURDOMAIN.com      # adds HTTPS + redirect
```

## 4. Frontend (Vercel)
1. Import the `devvault` (frontend) repo in Vercel — it auto-detects Next.js.
2. Set env var **`NEXT_PUBLIC_API_URL`** = `https://api.YOURDOMAIN.com/api/v1`.
3. Deploy. Then add the resulting Vercel URL to the backend's `CORS_ORIGIN` in `.env` and `docker compose up -d` again.

## 5. Post-deploy
- Register your account at the deployed frontend; make it admin if needed.
- **Embeddings:** semantic search only finds items that have been embedded. New writes embed automatically; to embed pre-existing data run:
  ```bash
  docker compose exec api node dist/src/scripts/backfill-embeddings.js
  ```
- **Knowledge hub:** uploads now go through the app (Upload button / `dv hub push`) into `s3://devvault-hub/knowledge/<userId>/…`.
- **Extension/CLI:** point them at `https://api.YOURDOMAIN.com/api/v1` and authenticate with an API key from Settings.

## 6. Updating
```bash
git pull
docker compose up -d --build        # migrations run automatically on boot
```

## Notes
- **DB:** Postgres lives on **Neon** (managed backups + branching); nothing DB-related is stored on the EC2, so a box rebuild/resize never touches your data. Watch Neon's free-tier storage/compute limits.
- **Secrets:** `.env` stays on the host, gitignored. Never commit it.
- **HNSW index:** re-created by the `restore_embedding_index` migration on every `migrate deploy`; if a future schema change drops it, add another idempotent restore migration.
