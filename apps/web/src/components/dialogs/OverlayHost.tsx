import { CommandPalette } from "../palette/CommandPalette";
import { QuickOpen } from "../palette/QuickOpen";
import { AssetPreviewDialog } from "./AssetPreviewDialog";
import { ConfirmDeleteDialog } from "./ConfirmDeleteDialog";
import { CreateProjectDialog } from "./CreateProjectDialog";
import { ImportZipDialog } from "./ImportZipDialog";
import { NewFileDialog } from "./NewFileDialog";
import { NewFolderDialog } from "./NewFolderDialog";
import { OpenPathDialog } from "./OpenPathDialog";
import { ProjectPickerDialog } from "./ProjectPickerDialog";
import { ProjectSettingsDialog } from "./ProjectSettingsDialog";
import { RenameDialog } from "./RenameDialog";
import { UploadAssetDialog } from "./UploadAssetDialog";

export function OverlayHost() {
  return (
    <>
      <CommandPalette />
      <QuickOpen />
      <NewFileDialog />
      <NewFolderDialog />
      <RenameDialog />
      <ConfirmDeleteDialog />
      <ProjectPickerDialog />
      <ProjectSettingsDialog />
      <CreateProjectDialog />
      <OpenPathDialog />
      <ImportZipDialog />
      <UploadAssetDialog />
      <AssetPreviewDialog />
    </>
  );
}
