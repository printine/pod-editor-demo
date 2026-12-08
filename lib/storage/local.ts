import { createReadStream } from "node:fs";
import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import type { AssetRow, Storage } from "./index";

/**
 * Local development storage: image files under ./data/files and the "My images"
 * list in ./data/assets.json. Fine for one developer, not for concurrent writers.
 */
export function localStorage(): Storage {
  const dataDir = path.join(process.cwd(), "data");
  const filesDir = path.join(dataDir, "files");
  const listFile = path.join(dataDir, "assets.json");

  const readList = async (): Promise<AssetRow[]> => JSON.parse(await readFile(listFile, "utf8").catch(() => "[]"));
  const writeList = async (rows: AssetRow[]) => {
    await mkdir(dataDir, { recursive: true });
    await writeFile(listFile, JSON.stringify(rows));
  };

  return {
    async putFile(name, file) {
      await mkdir(filesDir, { recursive: true });
      await writeFile(path.join(filesDir, name), Buffer.from(await file.arrayBuffer()));
    },
    async getFile(name) {
      const file = path.join(filesDir, name);
      if (!await access(file).then(() => true, () => false)) return null;
      return Readable.toWeb(createReadStream(file)) as ReadableStream;
    },
    async deleteFile(name) {
      await rm(path.join(filesDir, name), { force: true });
    },
    async listAssets(owner, offset, limit) {
      const rows = (await readList()).filter(row => row.owner === owner);
      return { rows: rows.slice(offset, offset + limit), total: rows.length };
    },
    async insertAsset(row) {
      await writeList([row, ...await readList()]);
    },
    async removeAsset(owner, id) {
      const rows = await readList();
      const row = rows.find(item => item.id === id && item.owner === owner) ?? null;
      if (row) await writeList(rows.filter(item => item.id !== id));
      return row;
    },
  };
}
