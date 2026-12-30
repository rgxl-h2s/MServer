# MServer Studio implementation roadmap

## Product direction

Build a creative, beginner-first Minecraft server tool that makes safe, understandable GUI workflows the default. Keep the compatibility engine, server lifecycle, plugin sources, world editor, visual rules, export, and documentation as separable modules. Treat upstream metadata and binaries as external, licensed inputs: cite sources, validate data, and never imply support without evidence.

## Stage 1 — Browser-based project MVP (implemented)

- Deliver a responsive GitHub Pages Studio without a build chain or third-party dependencies.
- Create and locally save server profiles; read the official Mojang version manifest where network access permits.
- Let users author and validate IF/DO rule designs without presenting designs as executable plugins.
- Deliver a basic isometric voxel editor with editable starter maps, block tools, region transforms, history, spawn/border guides, local persistence, and its own validated JSON interchange format.
- Export a real ZIP with properties, scripts, setup instructions, and optional profile/rule data.
- Do not redistribute server binaries, install software, accept the EULA, or overwrite worlds.
- Include a user guide, limitations, changelog, FAQ, automated tests, and Pages deployment.

## Stage 2 — Desktop foundation and trustworthy compatibility data

- Evaluate Tauri with a TypeScript/React frontend and a narrowly scoped Rust host; preserve a web preview for Pages.
- Add explicit native permissions for filesystem access, process management, and backups; make all destructive actions previewable and recoverable.
- Build a sourced compatibility dataset from official Minecraft metadata and each server platform's documented release information. Track source URL, retrieval time, version, runtime requirements, and confidence; unknown means unknown, not compatible.
- Detect installed Java runtimes natively and explain JVM requirements without silently installing anything.

## Stage 3 — Safe server lifecycle and backups

- Start, stop, and restart user-selected server projects with supervised processes and a readable live console.
- Add property, whitelist, ban, permissions, player, and file-management screens backed by actual files/process state.
- Make backups atomic, timestamped, restorable, and opt-in; never replace worlds or configs without a visible diff and confirmation.

## Stage 4 — Verified plugin discovery and diagnostics

- Integrate only authorized plugin catalogs and documented APIs. Preserve attribution, license, checksums, and source URLs.
- Check dependencies and compatibility using verified metadata; quarantine downloads and never run an unverified artifact automatically.
- Add configuration editing, permissions, update previews, crash-log explanations, and safe, reversible fixes.

## Stage 5 — Visual rule compiler

- Define a typed, validated rule schema with events, conditions, actions, variables, permissions, delays, and explicit limits.
- Add multiple conditions, AND/OR/NOT chains, event timers, and permission-aware rule editing before compiling plugin code.
- Generate and test installable plugins for a declared platform/version matrix. Reject unknown or unsafe combinations with specific explanations.
- For ownership-based block rollback, persist ownership, handle unloaded chunks and offline players, and test crash/restart behavior before release.

## Stage 6 — Advanced 3D world editor and Minecraft interchange

- Extend the browser isometric editor with a real 3D camera/rendering pipeline, richer selection tools, and larger maps.
- Implement Minecraft world-folder and schematic import/export only after format compatibility and licensing are verified; preserve originals and test round trips.
- Deliver editable templates and end-to-end exported-world tests.

## Exit criteria for the MVP

The project is considered a working first increment when a user can open the site, create and save a server profile, author a validated visual rule, edit a voxel starter map, save/import/export its JSON format, export a readable server ZIP, run automated tests, and understand exactly what the exports do not do. The current repository meets this limited MVP scope; later stages above are not represented as shipped features.
