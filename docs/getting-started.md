# Getting started

## Open MServer Studio

MServer Studio currently runs in a modern browser. Download or clone this repository, then serve the repository directory locally:

```sh
python3 -m http.server 8000
```

On Windows, use `py -m http.server 8000`. Open <http://localhost:8000>. Serving the files locally avoids browser restrictions on JavaScript modules; no dependency installation is needed.

## Create your first profile

Choose **New server**, enter a project name, and choose a Minecraft version from the Mojang manifest list. Snapshots can be included with the checkbox. If the official manifest cannot be reached, enter a version yourself; compatibility is not inferred. Choose your preferred server software, platform, RAM target, purpose, and optional notes. The OS and RAM suggestions are approximate browser hints, not a system scan.

Save the profile. It is stored in this browser only. Use **Export** to make a portable ZIP you can keep or transfer.

## Add a visual rule

Open **Rule builder**, choose one event and one action, name the rule, and save it to an existing profile. Region and timer events require event details; actions require their parameters. Rules are exported as editable JSON design data. Multiple conditions, AND/OR chains, and executable plugins are not implemented yet.

## Edit a voxel map

Open **World editor** from the Studio sidebar. Start from one of six editable starter maps, pick a tool and block, then click the isometric canvas to place, remove, or paint blocks. Use Region to mark a rectangle, Copy/Paste to duplicate it, and Rotate/Mirror to transform copied blocks. Drag to pan, Q/E or the rotation buttons to turn the view, and the wheel or zoom slider to zoom. Ctrl+Z/Ctrl+Y undo and redo edits. Maps autosave in this browser; **Export JSON** downloads a portable MServer Studio map file.

This is an isometric voxel editor, not a Minecraft world-file writer. Its JSON files are not `.schem`/`.schematic` files and cannot be dropped into a server as a playable world.

## Prepare an exported server

Unzip your package into a folder, obtain the server JAR from the official distribution page of the software you chose, and place the JAR in the folder as `server.jar`. Review the generated README and properties. Run `setup.bat` on Windows or `./setup.sh` on Linux/macOS, then accept the server software's EULA yourself by editing `eula.txt` only after reading its terms. Start with `start.bat` or `./start.sh`.

The scripts only check that Java and `server.jar` are present. They do not download or install Java or server software. The selected software/version pairing is not verified by this MVP, so consult that project's official requirements before starting.

## Keep your data safe

The Studio does not manage existing world files. Its exports are new generated packages, not backups of a running server. Local profiles can be removed only after a confirmation prompt. Browser storage can be cleared by browser settings, so keep exported ZIPs somewhere safe.
