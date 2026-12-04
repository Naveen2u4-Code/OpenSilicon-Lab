/* VlogRun worker: real Icarus Verilog (ivlpp -> ivl -> vvp, WebAssembly) in a module Web Worker.
   The page posts one request and gets back streamed output lines and a final result:
     request  { files: [{ path, data }], sources: [path], defines: { NAME: true | value }, includeDirs?, top?, generation?,
                plusargs: [string], artifacts: [path], dirs: [path] }
     replies  { kind: "line", stream: "out" | "err", text }   while a stage runs
              { kind: "stage", stage, ms }                     after each stage
              { kind: "done", success, stage, exitCode, artifacts: { path: string } }
              { kind: "error", message }                       loader or worker failure
   The page terminates the worker to stop a simulation that runs too long. */
const VENDOR = new URL("../../vendor/iverilog-wasm/", import.meta.url);
const ROOT = "/.iverilog";
const PRE = ROOT + "/preprocessed.v", FLAGS = ROOT + "/ivlpp.flags", CONF = ROOT + "/ivl.conf", PROG = ROOT + "/program.vvp";

const binaries = {};
async function wasmBytes(name) {
  if (!binaries[name]) {
    const r = await fetch(new URL(name + ".wasm", VENDOR));
    if (!r.ok) throw new Error("cannot load " + name + ".wasm (" + r.status + ")");
    binaries[name] = new Uint8Array(await r.arrayBuffer());
  }
  return binaries[name];
}

async function runtime(name) {
  const factory = (await import(new URL(name + ".mjs", VENDOR).href)).default;
  return factory({
    wasmBinary: await wasmBytes(name),
    noInitialRun: true,
    print: text => postMessage({ kind: "line", stream: "out", text }),
    printErr: text => postMessage({ kind: "line", stream: "err", text }),
  });
}

function stage(rt, files, dirs) {
  rt.FS.mkdirTree("/work");
  rt.FS.mkdirTree(ROOT);
  for (const d of dirs || []) rt.FS.mkdirTree("/work/" + d);
  for (const f of files || []) {
    const dest = "/work/" + f.path;
    const dir = dest.slice(0, dest.lastIndexOf("/"));
    if (dir) rt.FS.mkdirTree(dir);
    rt.FS.writeFile(dest, f.data);
  }
  rt.FS.chdir("/work");
}

function callMain(rt, args) {
  try { return rt.callMain(args) ?? 0; }
  catch (e) {
    if (e && Number.isInteger(e.status)) return e.status;
    throw e;
  }
}

function modules(gen) {
  const m = ["system.vpi"];
  if (["2005", "2009", "2012", "2017", "2023"].includes(gen)) m.push("v2005_math.vpi");
  if (["2005-sv", "2009", "2012", "2017", "2023"].includes(gen)) m.push("v2009.vpi");
  return m;
}

async function simulate(req) {
  const gen = req.generation || "2012";
  const t = () => performance.now();

  // 1. preprocess (`define, `ifdef, `include)
  let t0 = t();
  const pp = await runtime("ivlpp");
  stage(pp, req.files, req.dirs);
  const flags = ["D:__ICARUS__=1"];
  for (const [k, v] of Object.entries(req.defines || {})) flags.push(v === true ? "D:" + k : "D:" + k + "=" + v);
  for (const d of req.includeDirs || []) flags.push("I:" + d);
  pp.FS.writeFile(FLAGS, flags.join("\n") + "\n");
  let code = callMain(pp, ["-F", FLAGS, "-L", "-o", PRE, ...req.sources]);
  postMessage({ kind: "stage", stage: "preprocess", ms: t() - t0 });
  if (code !== 0) return { success: false, stage: "preprocess", exitCode: code };
  const pre = pp.FS.readFile(PRE);

  // 2. compile (elaborate to a vvp program)
  t0 = t();
  const cc = await runtime("ivl");
  stage(cc, [], []);
  cc.FS.writeFile(PRE, pre);
  cc.FS.writeFile(CONF, [
    "basedir:/work", ...modules(gen).map(m => "module:" + m), "-t:dll", "flag:DLL=vvp.tgt",
    "generation:" + gen, "generation:no-specify", "out:" + PROG, "iwidth:32", "widthcap:65536",
    "functor:cprop", "functor:nodangle", ...(req.top ? ["root:" + req.top] : []), "",
  ].join("\n"));
  code = callMain(cc, ["-C" + CONF, "--", PRE]);
  postMessage({ kind: "stage", stage: "compile", ms: t() - t0 });
  if (code !== 0) return { success: false, stage: "compile", exitCode: code };
  const prog = cc.FS.readFile(PROG);

  // 3. run
  t0 = t();
  const vm = await runtime("vvp");
  stage(vm, req.files, req.dirs);
  vm.FS.writeFile(PROG, prog);
  code = callMain(vm, ["-n", PROG, ...(req.plusargs || [])]);
  postMessage({ kind: "stage", stage: "run", ms: t() - t0 });
  const artifacts = {};
  const dec = new TextDecoder();
  for (const a of req.artifacts || []) {
    const p = "/work/" + a;
    if (vm.FS.analyzePath(p).exists) artifacts[a] = dec.decode(vm.FS.readFile(p));
  }
  return { success: code === 0, stage: "run", exitCode: code, artifacts };
}

onmessage = async ev => {
  try {
    const r = await simulate(ev.data);
    postMessage({ kind: "done", ...r, artifacts: r.artifacts || {} });
  } catch (e) {
    postMessage({ kind: "error", message: String((e && e.message) || e) });
  }
};
