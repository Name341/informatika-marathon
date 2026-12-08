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
    if (/\b(?:import\s+matplotlib|from\s+matplotlib)\b/.test(data.code)) {
      self.postMessage({type:'status',text:'Загружаем библиотеку графиков…'});
      await pyodide.loadPackage('matplotlib');
      await pyodide.runPythonAsync("import matplotlib\nmatplotlib.use('agg')");
    }
    self.postMessage({type:'status',text:'Выполняем программу…'});
    await pyodide.runPythonAsync(data.code);
    if (/\bmatplotlib\b/.test(data.code)) {
      const encoded=await pyodide.runPythonAsync("import io, base64\nimport matplotlib.pyplot as _plt\n_figures = []\nfor _n in _plt.get_fignums():\n    _buf = io.BytesIO()\n    _plt.figure(_n).savefig(_buf, format='png', bbox_inches='tight')\n    _figures.append(base64.b64encode(_buf.getvalue()).decode('ascii'))\n_figures");
      graphics=encoded.toJs().map(x=>'data:image/png;base64,'+x); encoded.destroy();
    }
    if (usesTurtle) {
      const svg=await pyodide.runPythonAsync("import turtle as _turtle_renderer\n_turtle_renderer._svg()");
      graphics.push('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg));
    }
    self.postMessage({type:'done',output:output.join('\n'),graphics});
  } catch(e) { self.postMessage({type:'done',output:output.join('\n')+(output.length?'\n':'')+String(e),graphics}); }
};

