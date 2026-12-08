self.onmessage = async ({data}) => {
  const output=[]; let graphics=[];
  try {
    self.postMessage({type:'status',text:'Загружаем среду Python…'});
    importScripts('https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js');
    const pyodide=await loadPyodide({stdout:line=>output.push(line),stderr:line=>output.push(line)});
    pyodide.FS.mkdirTree('/data');
    const usesTurtle = /\b(?:import\s+turtle|from\s+turtle)\b/.test(data.code);
    if (usesTurtle) {
      const shim=await fetch('./turtle_shim.py');
      if(!shim.ok) throw Error('Не удалось загрузить поддержку turtle');
      pyodide.FS.mkdirTree('/__codex_runtime');
      pyodide.FS.writeFile('/__codex_runtime/turtle.py',await shim.text());
      await pyodide.runPythonAsync("import sys\nsys.path.insert(0, '/__codex_runtime')");
    }
    for (const file of data.files) pyodide.FS.writeFile('/data/'+file.name,new Uint8Array(file.data));
    pyodide.FS.chdir('/data');
    self.postMessage({type:'status',text:'Выполняем программу…'});
    const policy = await fetch('./python-policy.py');
    if (!policy.ok) throw Error('Не удалось загрузить правила выполнения Python');
    await pyodide.runPythonAsync(await policy.text());
    const makeGlobals = pyodide.globals.get('_restricted_globals');
    let userGlobals;
    try { userGlobals = makeGlobals(data.code); }
    finally { makeGlobals.destroy(); }
    try { await pyodide.runPythonAsync(data.code, {globals: userGlobals}); }
    finally { userGlobals.destroy(); }
    if (usesTurtle) {
      const svg=await pyodide.runPythonAsync("import turtle as _turtle_renderer\n_turtle_renderer._svg()");
      graphics.push('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg));
    }
    self.postMessage({type:'done',output:output.join('\n'),graphics});
  } catch(e) { self.postMessage({type:'done',output:output.join('\n')+(output.length?'\n':'')+String(e),graphics}); }
};

