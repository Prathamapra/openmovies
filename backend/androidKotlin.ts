import { createStoreZip } from './blocker';
import { buildGradleAndResourceFiles } from './androidTemplate/gradleFiles';
import { buildCoreKotlinFiles } from './androidTemplate/coreFiles';
import { buildRepositoryKotlinFiles } from './androidTemplate/repoFiles';
import { buildUiKotlinFiles } from './androidTemplate/uiFiles';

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
