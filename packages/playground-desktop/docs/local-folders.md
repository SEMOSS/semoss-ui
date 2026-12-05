# Local Folders in @semoss/playground-desktop

> Part of the [desktop guide](../AGENTS.md). How a room attaches folders from this machine, and the rules that keep every file call inside them. Read it before changing `local-folders/` or `local-fs:*` in main or the renderer.

A room can attach folders from this machine. The app gives them to the chat as
[client tools](../../../libs/chat/docs/tools.md#client-tools), all in
`renderer/features/local-folders/`:

- `desktop-folders-host.ts` is the `LocalFoldersHost` (`local-folders-host.ts`) over the
  `local-folders:*` and `local-fs:*` channels.
- `desktop-tools-host.ts` (`createDesktopToolsHost`) is the chat's `ToolsHost`, made once per
  window in `AppLayout`, which hands it to the chat's config and to `DesktopToolsContext`, where
  `useDesktopTools` reads it. It keeps a `RoomLocalFoldersStore` per room the chat has
  open, offers the `desktop_*` tools over the room's folders (`DesktopFolders`, each folder a
  top level entry), and detaches a new chat's folders when it is left before its first message.
  Each tool has its own `desktop_folder_*` setting, never the Room Files one.
- **The work happens on the server; the desktop only finds and copies.** An agent works on a
  local file the way it works on any room file, so Word, PowerPoint, Excel and PDF behave exactly
  as on the web:
  - `desktop_list` and `desktop_search` (the chat's `describeFolderTool` and `executeFolderTool`)
    run on this machine, at once.
  - `desktop_import` (`desktop-transfer-tools.ts`) copies one file, byte for byte, into Room
    Files, at `.desktop/<folder>/<path>` unless the call names another place, replacing an earlier
    copy. It runs at once: a read would send the content to the server just the same. There, the
    server's ReadFile reads PDF, DOCX, PPTX and XLSX as Markdown (Docling), and its PowerPoint
    tools and Word skill change them; a `room://` link opens the result in the same viewers.
  - **`.desktop/` is the agent's working folder.** Copies are kept, not deleted after an export:
    a copy is the agent's working file across turns and the chat's `room://` links point at it.
    The next import replaces it, and it goes with the room. The room's Files tree still lists it:
    leaving it out would take a change in the chat and the file panels, not here.
  - **The text names other desktop tools by how their name ends** (`describeDesktopTool`). In an
    agent run the server lists room tools under a prefix (`a__room___desktop_export`), and the
    run's prompt says to `SearchTools` for a tool it cannot see, which never finds client tools;
    a bare `desktop_export` in the text sent the agent searching and reporting the tool missing.
  - `desktop_export` copies one Room Files file back, byte for byte, to a path inside an attached
    folder, replacing what is there and making missing folders. It asks first.
  - Both go through the room asset reactors (`GetRoomAssetsBase64`, `SaveRoomAssetsBase64`), which
    name the room and write to its folder, the agents' working folder
    (`room-files/room-files-bytes.api.ts`). An agent set to work in another space (a project's or
    the user's assets) does not see imported files. Reads stop at 50 MB.
  - Nothing reads or changes a local file's content on this machine for the agent, and nothing
    is synced: import again to see a file as it is now. In a chat-mode room, as on the web, the
    Room Files tools cannot read Office files or PDFs as text.
  - The host still owns the retired names (`desktop_read`, `desktop_write`, …), so past calls
    render as the desktop's.
- In Files, the room's folders are one root, Desktop (`DesktopFileRoots` in the chat's
  `WorkbenchFileRoots` slot, `DesktopRoot`): one explorer over `createDesktopFilesSource`, which
  lists each folder as a top level directory (mount `desktop`). Its row's menu and its empty state
  attach a folder (`usePickFolder`); each folder's row carries Show in Finder and Detach, and its
  files Open with Default App (`desktop-host-files.tsx`).
- Attach Folder in the plus menu (`AttachFolderItem`) and "/" (`AttachFolderCommand`) attach
  to an open room, or to the room a new chat prepares (`useComposer().prepareRoom()`). An open
  room then shows its Files.
- **Search runs off the main thread.** `local-fs:search` walks the folder in a `worker_threads`
  worker (`search-folder.worker.ts`, imported with electron-vite's `?nodeWorker`), one per folder
  at a time: a newer search stops the older one. It finds what the listing shows (hidden names
  skipped), does not walk through links to folders, and stops at `MAX_FOLDER_SEARCH_RESULTS` (500)
  or 10 seconds, saying so (`isTruncated`), which Desktop shows under its results.
- Its strings are in the `desktop` namespace, under `localFolders`.

- **Only the system's folder picker attaches a folder** (`local-folders:pick`, parented to the
  window). The page never sends a path on the machine: a file call names `{ roomId, folderId }`
  and a path inside the folder, for the server in use.
- **Every path stays inside its folder** (`resolveInsideFolder`): leading slashes are dropped,
  `..` and other drives are refused, symbolic links are followed as far as the path exists and
  refused when they lead out or into a hidden entry, and `.git` is hidden and refused, in any
  case and with Windows' trailing dots and spaces (`isHiddenName`). The folder itself is never
  written, moved or deleted. Reads stop at 50 MB.
- **Deleting moves to the trash** (`shell.trashItem`). Open and Show in Finder go through
  `shell.openPath` and `shell.showItemInFolder`. Opening anything that would run (an app, a
  script, an installer, a shortcut, an executable file: `isRunnable`) asks the user first, in a
  dialog main shows.
- **Watching** (`local-folders:watch`, counted, one `unwatch` each) sends
  `local-folders-changed` `DesktopCommand`s, gathered for 200 ms. Switching or removing a server
  closes its watchers.
