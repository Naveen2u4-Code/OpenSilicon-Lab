# OpenSilicon Lab

[Open the lab](https://naveen2u4-code.github.io/OpenSilicon-Lab/index.html) · [Choose a track](https://naveen2u4-code.github.io/OpenSilicon-Lab/index.html#tracks) · [Install EDA tools](https://naveen2u4-code.github.io/OpenSilicon-Lab/install.html)

OpenSilicon Lab teaches semiconductor devices, circuits and chip design through browser experiments and downloadable engineering labs. Start with a prediction, change one input and explain what you observe. For an RTL project, turn that prediction into a testbench, compare waveforms against the specification and review the synthesized design.

## Where to start

| Learning track | First activity |
| --- | --- |
| Semiconductor Fundamentals | [Explore device physics](https://naveen2u4-code.github.io/OpenSilicon-Lab/edc/unit-1/index.html) before studying junctions and MOS devices. |
| Digital Electronics | [Try the gate playground](https://naveen2u4-code.github.io/OpenSilicon-Lab/digital/d01-digital-electronics.html#sim-gates) and check the truth table. |
| Analog and CMOS IC Design | [Change the RC time constant](https://naveen2u4-code.github.io/OpenSilicon-Lab/analog/a01-circuit-analysis.html#sim-firstorder) before working through transistor amplifiers. |
| RTL Design and Verification | [Write Verilog](https://naveen2u4-code.github.io/OpenSilicon-Lab/digital/d03-verilog-rtl.html#lab), then build a self-checking SystemVerilog testbench. |
| FPGA Design | [Follow the FPGA flow](https://naveen2u4-code.github.io/OpenSilicon-Lab/fpga/f01-fpga-architecture-flow.html) through synthesis, constraints and board bring-up. |
| ASIC Physical Design | [Explore the implementation roadmap](https://naveen2u4-code.github.io/OpenSilicon-Lab/index.html#roadmap) and try the D00 synthesis lab. Dedicated physical implementation labs are planned. |

Use the homepage catalog to search by module code or topic and filter by subject or availability. Mark completed modules yourself. The meter counts published Digital VLSI, FPGA and Analog VLSI modules. Devices and [Python for Chip Engineers](https://naveen2u4-code.github.io/OpenSilicon-Lab/python/index.html) have separate indexes.

Progress stays in the current browser profile and site origin under `opensilicon:completed:v1`. A local preview and the live site have separate progress. Resetting the meter preserves lab and installation checklists. Clearing site data removes saved progress.

## Experiments and projects

The [featured experiments](https://naveen2u4-code.github.io/OpenSilicon-Lab/index.html#labs) include operating instructions, expected results, theory and downloadable JavaScript. The scripts use the lesson pages and shared helpers in [assets/sims/lib](assets/sims/lib).

| Experiment | Check | Reset and further work |
| --- | --- | --- |
| D01 logic gates | XOR should be high for 01 and 10 only. | Restore A to 0 and B to 1. A dedicated reset would simplify repeated trials. |
| A01 RC step | With capacitance fixed, doubling resistance doubles the time constant. | Reload for the default 1 kΩ and 1 nF. A reset for all sliders would help. |
| D02 NMOS | Hold drain voltage positive and raise gate voltage through threshold. Compare current and operating region. | Reload for the initial bias. A reset for bias and geometry would help. |
| D04 FSM | Enter 1011011 in the Moore detector. Expect two matches with overlap and one without. | Use Reset between trials. A numerical match count would complement the waveform. |

For a first project, [simulate a counter before and after synthesis](labs/d00/Makefile). Next, [test an asynchronous FIFO](labs/d06/Makefile) across clock domains. For a larger design, [compare a single-cycle RISC-V core with a reference emulator](labs/d07/Makefile).

The [D04 suite](labs/d04) includes a sequence detector, vending machine and traffic controller. From `labs/d04`, run `make` for the Verilator testbenches and `make synth` for synthesis. The lab documents Icarus 12 limitations with modports and the sv2v conversion used for Yosys 0.33. See the [Makefile](labs/d04/Makefile) for individual targets. The digital lock and physical implementation stages are planned.

## Repository layout

| Path | Contents |
| --- | --- |
| `index.html`, `assets/home.css`, `assets/home.js` | Homepage, navigation, catalog filters and progress |
| `assets/syllabus.js` | Module registry and project ideas |
| `assets/style.css`, `assets/shell.js`, `assets/app.js` | Shared lesson layout, navigation, tabs and checklists |
| `assets/sims/`, `assets/vendor/` | Interactive experiments and bundled browser engines |
| `digital/`, `analog/`, `fpga/`, `edc/`, `python/` | Lesson pages and course resources |
| `labs/` | Lab sources, testbenches, exercises and downloads |
| `install*.html`, `tool-tour.html`, `internships.html` | Setup guides, tool tour and opportunity planning calendar |

## Local development

The site uses HTML, CSS and JavaScript without a build step. From the repository root, start a local HTTP server with Python 3.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [the local homepage](http://127.0.0.1:8000/index.html). To reproduce the Pages path, use a checkout named `OpenSilicon-Lab`, run the same command from its parent directory and open [the project URL](http://127.0.0.1:8000/OpenSilicon-Lab/index.html). Stop the server with Ctrl+C. HTTP lets the browser load SVG symbols, workers and WebAssembly assets consistently.

## GitHub Pages

GitHub Pages publishes the root of `main` at [OpenSilicon Lab](https://naveen2u4-code.github.io/OpenSilicon-Lab/). Follow the [contribution guide](CONTRIBUTING.md) before merging. Maintainers can check the publishing source in **Settings → Pages**.

After a change reaches `main`, check [Actions](https://github.com/Naveen2u4-Code/OpenSilicon-Lab/actions) for a successful Pages deployment at that commit. Verify the live homepage, a deep link into a simulation and a lab download. To undo a published change, revert its commit through the usual review process and check the replacement deployment.

## Educational scope

OpenSilicon Lab provides educational semiconductor design workflows. Fabrication readiness requires process-specific sign-off, foundry-approved verification, applicable manufacturing requirements and shuttle or foundry acceptance.

## License

The repository has no project-wide license. Bundled components retain their own terms. See the [EEcircuit engine license](assets/vendor/eecircuit-engine/LICENSE) and [Icarus Verilog browser package license](assets/vendor/iverilog-wasm/LICENSE).
