import type { AssetRow, Storage } from "./index";

/** Row shape of the D1 `assets` table (see migrations/). */
type AssetRecord = { id: string; owner: string; name: string; file: string; width: number | null; height: number | null; created_at: string };

const toRow = (record: AssetRecord): AssetRow => ({
  id: record.id, owner: record.owner, name: record.name, file: record.file,
  width: record.width ?? undefined, height: record.height ?? undefined, createdAt: record.created_at,
});

/** Cloudflare storage: image files in an R2 bucket, the "My images" list in a D1 table. */
export function cloudflareStorage(bucket: R2Bucket, db: D1Database): Storage {
  const key = (name: string) => `uploads/${name}`;

  return {
    async putFile(name, file) {
      await bucket.put(key(name), await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
    },
    async getFile(name) {
      const object = await bucket.get(key(name));
      return object ? object.body : null;
    },
    async deleteFile(name) {
      await bucket.delete(key(name));
    },
    async listAssets(owner, offset, limit) {
      const [page, count] = await db.batch([
        db.prepare("SELECT * FROM assets WHERE owner = ? ORDER BY created_at DESC LIMIT ? OFFSET ?").bind(owner, limit, offset),
        db.prepare("SELECT COUNT(*) AS total FROM assets WHERE owner = ?").bind(owner),
      ]);
      return {
        rows: (page.results as AssetRecord[]).map(toRow),
        total: (count.results[0] as { total: number }).total,
      };
    },
    async insertAsset(row) {
      await db.prepare("INSERT INTO assets (id, owner, name, file, width, height, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(row.id, row.owner, row.name, row.file, row.width ?? null, row.height ?? null, row.createdAt)
        .run();
    },
    async removeAsset(owner, id) {
      const record = await db.prepare("DELETE FROM assets WHERE id = ? AND owner = ? RETURNING *").bind(id, owner).first<AssetRecord>();
      return record ? toRow(record) : null;
    },
  };
}
