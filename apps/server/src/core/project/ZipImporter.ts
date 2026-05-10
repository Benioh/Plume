import fs from "node:fs/promises";
import path from "node:path";
import AdmZip from "adm-zip";
import { ensureNoZipSlip, isSubpath } from "../security";

function isZipSymlink(entry: AdmZip.IZipEntry): boolean {
  const mode = (entry.header.attr >> 16) & 0o170000;
  return mode === 0o120000;
}

export class ZipImporter {
  async import(buffer: Buffer, targetRoot: string): Promise<void> {
    await fs.mkdir(targetRoot, { recursive: true });
    const realTarget = await fs.realpath(targetRoot);
    const zip = new AdmZip(buffer);
    for (const entry of zip.getEntries()) {
      const safeRel = ensureNoZipSlip(entry.entryName);
      const target = path.join(realTarget, safeRel);
      if (!isSubpath(realTarget, target)) {
        throw new Error(`Unsafe zip entry: ${entry.entryName}`);
      }
      if (isZipSymlink(entry)) {
        throw new Error(`Symlinks are not allowed in zip imports: ${entry.entryName}`);
      }
      if (entry.isDirectory) {
        await fs.mkdir(target, { recursive: true });
      } else {
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, entry.getData());
      }
    }
  }
}
