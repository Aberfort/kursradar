import { neon } from '@neondatabase/serverless';
import { fetchSourceArticleData } from '../src/lib/news/auto-publisher';
import { fetchMpgFinancePosts } from '../src/lib/news/telegram-mpg-publisher';

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error('Missing DATABASE_URL');
  const sql = neon(url);

  await sql`ALTER TABLE "articles" ADD COLUMN IF NOT EXISTS "image_url" text`;
  console.log('✓ Column articles.image_url ensured');

  const rows = await sql`
    SELECT id, slug, source_url, image_url
    FROM articles
    WHERE source_url IS NOT NULL AND (image_url IS NULL OR image_url = '')
    ORDER BY id DESC
  `;
  console.log(`Found ${rows.length} existing articles with source_url needing image_url backfill`);

  let updated = 0;
  for (const row of rows) {
    const sourceUrl = String(row.source_url);
    const { imageUrl } = await fetchSourceArticleData(sourceUrl);
    if (imageUrl) {
      await sql`UPDATE articles SET image_url = ${imageUrl} WHERE id = ${row.id}`;
      updated++;
      console.log(`  [${row.id}] ${row.slug} -> ${imageUrl}`);
    } else {
      console.log(`  [${row.id}] ${row.slug} -> (no image found at ${sourceUrl})`);
    }
  }
  console.log(`✓ Backfilled ${updated}/${rows.length} articles`);

  const mpgPosts = await fetchMpgFinancePosts();
  const withPhoto = mpgPosts.filter((p) => Boolean(p.photoUrl));
  console.log(`✓ @mpg_finance check: ${mpgPosts.length} posts fetched, ${withPhoto.length} with extracted photoUrl`);
  for (const p of withPhoto.slice(0, 3)) {
    console.log(`  ${p.postId}: ${p.photoUrl}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
