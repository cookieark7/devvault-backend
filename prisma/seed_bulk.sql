BEGIN;

-- -----------------------------------------------------------------------------
-- USERS
-- -----------------------------------------------------------------------------
INSERT INTO users (
  id, email, username, password_hash, display_name, bio, avatar_url, website,
  role, is_verified, created_at, updated_at
)
SELECT
  'seed_user_' || lpad(gs::text, 3, '0') AS id,
  'seed.user' || gs || '@devvault.local' AS email,
  'seed_user_' || gs AS username,
  'seeded-password-hash',
  'Seed User ' || gs,
  'Backend seed account #' || gs,
  NULL,
  'https://devvault.local/u/' || gs,
  CASE WHEN gs % 8 = 0 THEN 'ADMIN'::"Role" ELSE 'USER'::"Role" END,
  (gs % 2 = 0),
  now() - (gs || ' days')::interval,
  now()
FROM generate_series(1, 20) gs
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- COLLECTIONS (2 per user)
-- -----------------------------------------------------------------------------
INSERT INTO collections (
  id, name, description, color, icon, is_pinned,
  created_at, updated_at, user_id
)
SELECT
  'seed_col_' || lpad((u.n * 10 + c.n)::text, 4, '0'),
  'Collection ' || c.n || ' - U' || u.n,
  'Seed collection ' || c.n || ' for user ' || u.n,
  CASE c.n
    WHEN 1 THEN '#0ea5e9'
    ELSE '#22c55e'
  END,
  CASE c.n
    WHEN 1 THEN 'code'
    ELSE 'archive'
  END,
  (c.n = 1),
  now() - (u.n || ' days')::interval,
  now(),
  'seed_user_' || lpad(u.n::text, 3, '0')
FROM generate_series(1, 20) u(n)
CROSS JOIN generate_series(1, 2) c(n)
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- TAGS (4 per user)
-- -----------------------------------------------------------------------------
INSERT INTO tags (id, name, color, user_id)
SELECT
  'seed_tag_' || lpad((u.n * 10 + t.n)::text, 4, '0'),
  CASE t.n
    WHEN 1 THEN 'typescript'
    WHEN 2 THEN 'nodejs'
    WHEN 3 THEN 'database'
    ELSE 'productivity'
  END || '_u' || u.n,
  CASE t.n
    WHEN 1 THEN '#3178c6'
    WHEN 2 THEN '#16a34a'
    WHEN 3 THEN '#f97316'
    ELSE '#8b5cf6'
  END,
  'seed_user_' || lpad(u.n::text, 3, '0')
FROM generate_series(1, 20) u(n)
CROSS JOIN generate_series(1, 4) t(n)
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- SNIPPETS (120)
-- -----------------------------------------------------------------------------
INSERT INTO snippets (
  id, title, description, code, language, visibility, is_pinned,
  view_count, copy_count, created_at, updated_at, user_id, collection_id
)
SELECT
  'seed_snp_' || lpad(s.n::text, 4, '0'),
  'Snippet #' || s.n,
  'Generated snippet number ' || s.n,
  'function snippet' || s.n || '(){ return "ok-' || s.n || '"; }',
  CASE (s.n % 5)
    WHEN 0 THEN 'typescript'
    WHEN 1 THEN 'javascript'
    WHEN 2 THEN 'python'
    WHEN 3 THEN 'go'
    ELSE 'bash'
  END,
  CASE (s.n % 3)
    WHEN 0 THEN 'PUBLIC'::"Visibility"
    WHEN 1 THEN 'PRIVATE'::"Visibility"
    ELSE 'UNLISTED'::"Visibility"
  END,
  (s.n % 7 = 0),
  (s.n * 3),
  (s.n % 11),
  now() - (s.n || ' hours')::interval,
  now(),
  'seed_user_' || lpad(((s.n - 1) % 20 + 1)::text, 3, '0'),
  'seed_col_' || lpad((((((s.n - 1) % 20) + 1) * 10) + CASE WHEN s.n % 2 = 0 THEN 2 ELSE 1 END)::text, 4, '0')
FROM generate_series(1, 120) s(n)
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- BOOKMARKS (80)
-- -----------------------------------------------------------------------------
INSERT INTO bookmarks (
  id, title, url, description, favicon, og_image, visibility, is_pinned,
  created_at, updated_at, user_id, collection_id
)
SELECT
  'seed_bmk_' || lpad(b.n::text, 4, '0'),
  'Bookmark #' || b.n,
  'https://example.com/resource/' || b.n,
  'Generated bookmark number ' || b.n,
  NULL,
  NULL,
  CASE (b.n % 3)
    WHEN 0 THEN 'PUBLIC'::"Visibility"
    WHEN 1 THEN 'PRIVATE'::"Visibility"
    ELSE 'UNLISTED'::"Visibility"
  END,
  (b.n % 9 = 0),
  now() - (b.n || ' hours')::interval,
  now(),
  'seed_user_' || lpad(((b.n - 1) % 20 + 1)::text, 3, '0'),
  'seed_col_' || lpad((((((b.n - 1) % 20) + 1) * 10) + CASE WHEN b.n % 2 = 0 THEN 2 ELSE 1 END)::text, 4, '0')
FROM generate_series(1, 80) b(n)
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- NOTES (80)
-- -----------------------------------------------------------------------------
INSERT INTO notes (
  id, title, content, visibility, is_pinned,
  created_at, updated_at, user_id, collection_id
)
SELECT
  'seed_not_' || lpad(n.n::text, 4, '0'),
  'Note #' || n.n,
  '## Seed note ' || n.n || E'\n\nThis is synthetic data for FE integration testing.',
  CASE (n.n % 3)
    WHEN 0 THEN 'PUBLIC'::"Visibility"
    WHEN 1 THEN 'PRIVATE'::"Visibility"
    ELSE 'UNLISTED'::"Visibility"
  END,
  (n.n % 10 = 0),
  now() - (n.n || ' hours')::interval,
  now(),
  'seed_user_' || lpad(((n.n - 1) % 20 + 1)::text, 3, '0'),
  'seed_col_' || lpad((((((n.n - 1) % 20) + 1) * 10) + CASE WHEN n.n % 2 = 0 THEN 2 ELSE 1 END)::text, 4, '0')
FROM generate_series(1, 80) n(n)
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- TAG RELATIONS
-- -----------------------------------------------------------------------------
INSERT INTO snippet_tags (snippet_id, tag_id)
SELECT
  'seed_snp_' || lpad(s.n::text, 4, '0'),
  'seed_tag_' || lpad(((((s.n - 1) % 20 + 1) * 10) + ((s.n % 4) + 1))::text, 4, '0')
FROM generate_series(1, 120) s(n)
ON CONFLICT DO NOTHING;

INSERT INTO bookmark_tags (bookmark_id, tag_id)
SELECT
  'seed_bmk_' || lpad(b.n::text, 4, '0'),
  'seed_tag_' || lpad(((((b.n - 1) % 20 + 1) * 10) + ((b.n % 4) + 1))::text, 4, '0')
FROM generate_series(1, 80) b(n)
ON CONFLICT DO NOTHING;

INSERT INTO note_tags (note_id, tag_id)
SELECT
  'seed_not_' || lpad(n.n::text, 4, '0'),
  'seed_tag_' || lpad(((((n.n - 1) % 20 + 1) * 10) + ((n.n % 4) + 1))::text, 4, '0')
FROM generate_series(1, 80) n(n)
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- COMMENTS (160, with parent every 5th comment)
-- -----------------------------------------------------------------------------
INSERT INTO comments (
  id, content, created_at, updated_at,
  user_id, snippet_id, parent_id
)
SELECT
  'seed_cmt_' || lpad(c.n::text, 4, '0'),
  'Generated comment #' || c.n,
  now() - (c.n || ' minutes')::interval,
  now(),
  'seed_user_' || lpad(((c.n - 1) % 20 + 1)::text, 3, '0'),
  'seed_snp_' || lpad(((c.n - 1) % 120 + 1)::text, 4, '0'),
  CASE
    WHEN c.n % 5 = 0 THEN 'seed_cmt_' || lpad((c.n - 1)::text, 4, '0')
    ELSE NULL
  END
FROM generate_series(1, 160) c(n)
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- STARS (SNIPPET + BOOKMARK + NOTE)
-- -----------------------------------------------------------------------------
INSERT INTO stars (
  id, resource_type, created_at,
  user_id, snippet_id, bookmark_id, note_id
)
SELECT
  'seed_str_snp_' || lpad(s.n::text, 4, '0'),
  'SNIPPET'::"ResourceType",
  now() - (s.n || ' minutes')::interval,
  'seed_user_' || lpad(((s.n - 1) % 20 + 1)::text, 3, '0'),
  'seed_snp_' || lpad(((s.n - 1) % 120 + 1)::text, 4, '0'),
  NULL,
  NULL
FROM generate_series(1, 120) s(n)
ON CONFLICT DO NOTHING;

INSERT INTO stars (
  id, resource_type, created_at,
  user_id, snippet_id, bookmark_id, note_id
)
SELECT
  'seed_str_bmk_' || lpad(b.n::text, 4, '0'),
  'BOOKMARK'::"ResourceType",
  now() - (b.n || ' minutes')::interval,
  'seed_user_' || lpad(((b.n - 1) % 20 + 1)::text, 3, '0'),
  NULL,
  'seed_bmk_' || lpad(((b.n - 1) % 80 + 1)::text, 4, '0'),
  NULL
FROM generate_series(1, 80) b(n)
ON CONFLICT DO NOTHING;

INSERT INTO stars (
  id, resource_type, created_at,
  user_id, snippet_id, bookmark_id, note_id
)
SELECT
  'seed_str_not_' || lpad(n.n::text, 4, '0'),
  'NOTE'::"ResourceType",
  now() - (n.n || ' minutes')::interval,
  'seed_user_' || lpad(((n.n - 1) % 20 + 1)::text, 3, '0'),
  NULL,
  NULL,
  'seed_not_' || lpad(((n.n - 1) % 80 + 1)::text, 4, '0')
FROM generate_series(1, 80) n(n)
ON CONFLICT DO NOTHING;

COMMIT;
