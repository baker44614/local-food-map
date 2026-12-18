import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { FoodSourceSnapshot, FoodSourceStore } from "./food-source-store";
import { foodSourcesFromSnapshotDocument, type SnapshotDocument } from "./snapshot-file";

function isNotFound(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "ENOENT";
}

/** Persists one JSON document of county-and-source snapshots. */
export class JsonFoodSourceStore implements FoodSourceStore {
  constructor(private readonly filePath: string) {}

  async readDocument(): Promise<SnapshotDocument> {
    try {
      const text = await readFile(this.filePath, "utf8");
      const parsed: unknown = JSON.parse(text);
      foodSourcesFromSnapshotDocument(parsed);
      return parsed as SnapshotDocument;
    } catch (error) {
      if (isNotFound(error)) return { snapshots: [] };
      throw error;
    }
  }

  async replaceSnapshot(snapshot: FoodSourceSnapshot): Promise<void> {
    const document = await this.readDocument();
    const snapshots = document.snapshots.filter(
      (existing) => !(existing.countyId === snapshot.countyId && existing.sourceId === snapshot.sourceId),
    );
    snapshots.push({
      countyId: snapshot.countyId,
      sourceId: snapshot.sourceId,
      syncedAt: snapshot.syncedAt,
      records: [...snapshot.records].sort((left, right) => left.id.localeCompare(right.id)),
    });
    snapshots.sort((left, right) => left.countyId.localeCompare(right.countyId) || left.sourceId.localeCompare(right.sourceId));
    await mkdir(dirname(this.filePath), { recursive: true });
    const temporary = `${this.filePath}.tmp`;
    await writeFile(temporary, `${JSON.stringify({ snapshots }, null, 2)}\n`);
    await rename(temporary, this.filePath);
  }
}
