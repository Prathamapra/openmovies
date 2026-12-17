import { createStoreZip } from './_blocker';
import { buildGradleAndResourceFiles } from './_android/gradleFiles';
import { buildCoreKotlinFiles } from './_android/coreFiles';
import { buildRepositoryKotlinFiles } from './_android/repoFiles';
import { buildUiKotlinFiles } from './_android/uiFiles';

export interface AndroidProjectFile {
  name: string;
  content: string;
}

export function getAndroidKotlinFiles(_appUrl?: string): AndroidProjectFile[] {
  return [
    ...buildGradleAndResourceFiles(),
    ...buildCoreKotlinFiles(),
    ...buildRepositoryKotlinFiles(),
    ...buildUiKotlinFiles(),
  ];
}

export function buildAndroidKotlinZip(appUrl?: string): Uint8Array {
  return createStoreZip(getAndroidKotlinFiles(appUrl));
}
