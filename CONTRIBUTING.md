# Contributing to OpenSilicon Lab

Start by [running the site locally](README.md#local-development). Keep each change focused on one lesson, lab or site feature.

## Add or update a lesson

1. Follow the layout of a nearby lesson. Keep relative URLs and existing fragment IDs so bookmarks and GitHub Pages links continue to work.
2. For Digital VLSI, Analog VLSI or FPGA lessons, update [assets/syllabus.js](assets/syllabus.js). Keep the track code and module number stable because progress uses them. Set `page` only when the lesson exists. Label proposed activities clearly.
3. Explain prerequisites, inputs, units, expected output and how to repeat the experiment. Give controls accessible names and support the keyboard. Include a reset when state affects the next run.
4. Keep simulation code in `assets/sims/` and downloadable lab sources in `labs/`. If you change a lab with a ZIP download, check that the archive matches its source. Record the tool versions and commands used to obtain any reported results.
5. Preserve third-party notices. Include only material you have permission to contribute. Distinguish illustrative models, measured results and planned work.

## Check the change

- Test under the `/OpenSilicon-Lab/` path. Open changed links, fragments and downloads. Check the browser console and network panel.
- For homepage changes, check 360, 768, 1024 and 1440 pixel widths. Use Tab, Enter and Escape to open and close menus. Verify touch navigation, visible focus and readable contrast.
- Filter the catalog, mark a module, reload and test both canceling and confirming a reset in a disposable browser profile. Confirm that unrelated checklists survive.
- For simulation changes, compare an ordinary input and a boundary case with the expected outputs. Run the affected lab targets when the toolchain is available.
- Run `git diff --check` and `node --check path/to/changed.js` for each changed script if Node.js is available. Review the staged diff before committing.

## Submit

Use a topic branch and open a pull request against `main`. Describe what learners can do, list the pages and tests you checked, and identify anything you could not verify. Include desktop and mobile screenshots for visible layout changes. Exclude credentials, local caches and generated build directories.
