import { Icon } from "@/components/ui/icon";

import type { FileView } from "../state";

/** The files that are about to be handed in, with no buttons: this page is for deciding. */
export function LockedFilesPlain({ files }: { files: FileView[] }) {
  return (
    <ul className="files" aria-label="Files you chose">
      {files.map((file) => (
        <li key={file.id}>
          <Icon name="file" />
          <span className="name">{file.label}</span>
        </li>
      ))}
    </ul>
  );
}
