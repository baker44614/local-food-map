import type { County } from "../config/counties";
import type { DataSourceId, FoodSource, FoodSourceKind } from "../types/food-source";

/**
 * Thrown by every adapter in this scaffold.
 * The daily sync catches it and leaves any previously stored snapshot untouched.
 */
export class AdapterNotImplementedError extends Error {
  readonly sourceId: DataSourceId;

  constructor(sourceId: DataSourceId) {
    super(
      `Source adapter "${sourceId}" is not implemented and did not return records.`,
    );
    this.name = "AdapterNotImplementedError";
    this.sourceId = sourceId;
  }
}

export interface SyncContext {
  county: County;
  /** ISO-8601 time the pipeline started. Adapters copy this onto records they accept. */
  syncedAt: string;
  /**
   * Process environment supplied by the caller.
   * This repository does not set endpoint URLs or secrets.
   */
  env: Readonly<Record<string, string | undefined>>;
}

export interface SourceAdapter {
  id: DataSourceId;
  name: string;
  description: string;
  /** Public organization or spec page. Null when this scaffold does not pin a URL. */
  homepageUrl: string | null;
  countyIds: readonly string[];
  kinds: readonly FoodSourceKind[];
  /**
   * Environment variable a future implementation may read for a base URL.
   * Null when the feed has no single endpoint yet. The value is never stored here.
   */
  endpointEnvVar: string | null;
  fetch(context: SyncContext): Promise<readonly FoodSource[]>;
}

export function defineSource(
  meta: Omit<SourceAdapter, "fetch">,
): SourceAdapter {
  return {
    ...meta,
    fetch() {
      return Promise.reject(new AdapterNotImplementedError(meta.id));
    },
  };
}
