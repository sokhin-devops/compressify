/** Reads every file from a drop, including files inside dropped folders. */
export async function filesFromDataTransfer(transfer: DataTransfer): Promise<File[]> {
  const entries = Array.from(transfer.items ?? [])
    .filter((item) => item.kind === 'file')
    .map((item) => item.webkitGetAsEntry?.() ?? null);

  // Browsers without the entries API: plain file list (folders are skipped).
  if (entries.length === 0 || entries.some((entry) => entry === null)) {
    return Array.from(transfer.files ?? []);
  }
  const files: File[] = [];
  await Promise.all(entries.map((entry) => collect(entry!, files)));
  return files;
}

async function collect(entry: FileSystemEntry, out: File[], depth = 0): Promise<void> {
  if (entry.isFile) {
    const file = await new Promise<File | null>((resolve) =>
      (entry as FileSystemFileEntry).file(resolve, () => resolve(null)),
    );
    if (file) out.push(file);
    return;
  }
  if (entry.isDirectory && depth < 8) {
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    // readEntries returns at most ~100 entries per call; read until empty.
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((resolve) =>
        reader.readEntries(resolve, () => resolve([])),
      );
      if (batch.length === 0) break;
      await Promise.all(batch.map((child) => collect(child, out, depth + 1)));
    }
  }
}

/** True when a drag carries files (not text or links). */
export function isFileDrag(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files');
}
