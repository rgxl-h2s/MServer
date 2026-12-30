# MServer Studio

MServer Studio is a beginner-friendly, browser-based workspace for preparing Minecraft server projects. This first MVP runs as a static site: it saves project profiles in your browser and exports portable ZIP packages without downloading or redistributing server binaries.

## Run it

No build step or package install is required. From the repository root, run:

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000>. On Windows, run `py -m http.server 8000` instead. To publish the site, enable GitHub Pages with the included Actions workflow; pushes to `main` deploy the repository root.

## Use the Studio

1. Choose **New server** and enter a project name, Minecraft version, server software preference, and a few optional settings.
2. The version picker reads the official Mojang version manifest. It includes releases and, when selected, snapshots. If the manifest cannot be reached, enter a version manually; the Studio will not claim that it is compatible.
3. Save the profile in this browser, then export a clean package or a configured package. Configured exports include the visual rules you authored as a JSON design file.
4. Follow the generated `README.txt`. Add a server JAR obtained from the server software project's official distribution and accept its EULA yourself before starting the server.

The Studio never silently overwrites a world, installs Java, accepts an EULA, or downloads an executable. Browser storage is local to this browser and is not a backup; export your project ZIP to keep a copy.

## What works today

- Guided server profile creation, approximate browser RAM/OS detection, and best-effort loading of Minecraft versions from Mojang's official manifest.
- Local profile persistence with explicit deletion confirmation.
- A visual IF/DO rule designer with required-field validation and profile saving.
- A browser-based isometric voxel editor with six editable starter maps, block painting, region copy/paste, camera rotation, undo/redo, spawn and border guides, local saving, and JSON import/export.
- Clean/configured portable ZIP generation with server properties, setup/start scripts for Windows and Linux, and beginner instructions. ZIPs contain no server JAR or third-party binaries.
- Responsive product pages, documentation, changelog, FAQ, and GitHub Pages deployment workflow.

## Honest MVP boundaries

This is the first functional web MVP, not yet a native desktop server manager. Selecting Paper, Fabric, or another software records a preference; it does not establish version compatibility or fetch that software. Plugin search/installation, runnable plugin generation, live server controls, crash analysis, Minecraft world-folder editing, `.schem`/`.schematic` conversion, and complete compatibility diagnostics are not implemented yet. The voxel editor saves its own JSON map format; those JSON maps are not Minecraft world files. Visual rules are saved as design data only; the exported ZIP does not execute them. The generated start scripts expect the user to provide a compatible `server.jar`.

The browser cannot inspect the host's installed Java versions or actual free memory, write to an arbitrary installation directory, or control a server process. RAM/OS detection is approximate and browser-dependent. See [the implementation roadmap](roadmap.html) for what comes next.

## Build and test

There are no third-party runtime or development dependencies.

```sh
node --test
python3 -m http.server 8000
```

The first command runs unit tests for ZIP generation, rule validation, and export contents. The second serves the app locally. See [Getting started](docs.html) for the beginner guide and [the roadmap](roadmap.html) for the staged plan.

## Project links

- [Studio](index.html)
- [Getting started](docs.html)
- [Screenshot](assets/studio-preview.png)
- [World editor screenshot](assets/map-editor-preview.png)
- [World editor](map-editor.html)
- [Full roadmap](docs/ROADMAP.md)
- [FAQ](faq.html)
- [Changelog](changelog.html)
- [Roadmap](roadmap.html)
- [GitHub repository](https://github.com/rgxl-h2s/MServer)

## License

The repository's application code is provided under the MIT License. This does not grant rights to Minecraft or third-party server software, plugins, or other assets; obtain and use those under their respective licenses.
