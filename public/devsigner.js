(function launchDevsigner(options = {}) {
  const exitHoldDuration = 2000;
  const exitHoldSeconds = exitHoldDuration / 1000;
  const cutoutServiceOrigin = (() => {
    try {
      const loader = options.cutoutServiceOrigin || document.currentScript?.src || document.getElementById('devsigner-loader')?.src;
      const url = new URL(loader);
      if (url.protocol === 'http:' && url.hostname === '127.0.0.1' && !url.username && !url.password) return url.origin;
    } catch {}
    return null;
  })();
  function restoreCanvasCursor(canvas) {
    if (!canvas) return;
    const id = 'devsigner-cursor-policy';
    canvas.querySelector(`#${id}`)?.remove();
    const style = canvas.ownerDocument.createElement('style');
    style.id = id;
    // A frozen page has no cursor script. Keep editor pointers independent of
    // the captured page's cursor:none/transparent rules, including !important.
    // The first cascade layer wins for important declarations.
    style.textContent = `
      @layer devsigner-canvas-cursor {
        html,body,body *,body *::before,body *::after{cursor:default!important}
        [contenteditable="true"],[contenteditable="true"] *{cursor:text!important}
        [data-devsigner-crop]{cursor:grab!important;touch-action:none!important}
        [data-devsigner-crop="drag"]{cursor:grabbing!important}
        .landing-cursor,[data-live-cursor]{display:none!important}
      }
    `;
    canvas.querySelector('head')?.prepend(style);
  }

  if (window.__devsigner) {
    // Re-running the existing loader repairs the canvas without losing edits,
    // selection or undo history in an already-open experiment.
    restoreCanvasCursor(document.getElementById('devsigner')?.shadowRoot?.querySelector('iframe')?.contentDocument?.documentElement);
    window.__devsigner.show();
    return;
  }

  const source = document.documentElement.cloneNode(true);
  source.querySelector('#devnotes')?.remove();
  source.querySelector('#devsigner')?.remove();
  source.querySelector('#devnotes-loader')?.remove();
  source.querySelector('#devsigner-loader')?.remove();
  source.querySelectorAll('script,noscript').forEach((element) => element.remove());
  source.querySelectorAll('meta[http-equiv="Content-Security-Policy" i]').forEach((element) => element.remove());

  const base = source.ownerDocument.createElement('base');
  base.href = location.href;
  source.querySelector('head')?.prepend(base);

  const selectionInk = '#3264ff';
  const guideInk = '#e5008a';
  const frozenStyle = source.ownerDocument.createElement('style');
  frozenStyle.textContent = `
    *,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
    [data-devsigner-layer]{cursor:default!important}
    html:not([data-devsigner-controls-hidden]) [data-devsigner-hover]{outline:1px dashed ${selectionInk}!important;outline-offset:2px!important}
    html:not([data-devsigner-controls-hidden]) [data-devsigner-selected]{outline:2px solid ${selectionInk}!important;outline-offset:2px!important}
    html:not([data-devsigner-controls-hidden]) [data-devsigner-selected][contenteditable="true"]{outline:2px solid #050505!important;outline-offset:3px!important}
  `;
  source.querySelector('head')?.append(frozenStyle);
  restoreCanvasCursor(source);

  const frozenMarkup = `<!doctype html>${source.outerHTML}`;
  const host = document.createElement('div');
  host.id = 'devsigner';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:auto;';
  document.documentElement.append(host);
  const root = host.attachShadow({ mode: 'open' });

  root.innerHTML = `
    <style>
      :host{all:initial;color-scheme:light;--panel-edge:30px;--toolbar-edge-x:var(--panel-edge);--toolbar-edge-y:var(--panel-edge);--inspector-edge-x:var(--panel-edge);--inspector-edge-y:var(--panel-edge);--toolbar-clearance:56px}*{box-sizing:border-box}
      button,input,select{font:600 11px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
      button{min-height:38px;padding:0 11px;border:0;border-right:1px solid #050505;border-radius:0;background:#fefefe;color:#050505;text-transform:uppercase;letter-spacing:.055em;cursor:pointer}
      button:last-child{border-right:0}button:hover,button[aria-pressed="true"]{background:#050505;color:#fefefe}button:disabled{opacity:.32;cursor:not-allowed;background:#fefefe;color:#050505}
      button:focus-visible,input:focus-visible{outline:2px solid ${selectionInk};outline-offset:3px}
      .stage{position:fixed;inset:0;overflow:hidden;background:#d9d9d6}
      .frame{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fefefe}
      .topbar{position:fixed;z-index:23;right:var(--toolbar-edge-x);bottom:var(--toolbar-edge-y);display:flex;align-items:stretch;width:max-content;max-width:calc(100vw - var(--toolbar-edge-x) - var(--toolbar-edge-x));overflow-x:auto;padding:1px;background:#fefefe;box-shadow:inset 0 0 0 1px #050505,0 5px 18px #05050518}
      .topbar[hidden]{display:none}
      .experiment-actions{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}
      .save-status{margin:0;color:#555;font:500 10px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow-wrap:anywhere}
      .save-status:empty{display:none}
      .export-json{margin-left:auto;min-height:28px;padding:0 8px;border:1px solid #888;font-size:9px;white-space:nowrap}
      .export-json:last-child{border-right:1px solid #888}
      .export-actions{display:flex;gap:5px;margin-left:auto;flex:0 0 auto}.export-actions button,.project-export-settings button{min-height:28px;padding:0 7px;border:1px solid #888;font-size:9px;white-space:nowrap}.export-actions button:last-child,.project-export-settings button:last-child{border-right:1px solid #888}.export-actions [hidden],.project-export-settings[hidden],.project-export-settings [hidden]{display:none}.project-export-settings{display:flex;align-items:center;gap:6px;justify-content:space-between;margin-top:6px}.project-export-settings p{min-width:0;margin:0;overflow-wrap:anywhere;color:#666;font:500 9px/1.3 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
      .project-export-settings .project-export-path{display:block;max-width:100%;min-height:28px;padding:0;border:0;background:transparent;color:#050505;font-weight:500;letter-spacing:0;text-align:left;text-transform:none;text-decoration:underline;text-underline-offset:2px;white-space:normal;overflow-wrap:anywhere}.project-export-settings .project-export-path:hover:not(:disabled){color:#555}.project-export-settings .project-export-path[hidden]{display:none}.project-export-status-text:not(:empty){display:block}.project-export-path:not([hidden])+.project-export-status-text:not(:empty){margin-top:4px}.project-export-drawer{margin-top:6px;padding:6px 0 0;border-top:1px solid #bbb}.project-export-drawer[hidden]{display:none}.export-drawer-heading{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:10px}.export-drawer-heading button,.export-file-row button,.notice-action{min-height:26px;padding:0 7px;border:1px solid #888;font-size:9px;white-space:nowrap}.export-drawer-heading button:last-child,.export-file-row button:last-child,.notice-action:last-child{border-right:1px solid #888}.export-drawer-location,.export-drawer-status{margin:5px 0;color:#666;font-size:9px;line-height:1.4;overflow-wrap:anywhere}.export-drawer-status:empty{display:none}.export-drawer-status[data-error]{color:#9b211a}.export-file-rows{max-height:180px;overflow:auto;overscroll-behavior:contain}.export-file-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid #ddd}.export-file-row span{min-width:0;font:500 9px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow-wrap:anywhere}.notice .notice-action{margin-top:8px;display:block;pointer-events:auto}
      .draft-actions{display:flex;align-items:center;gap:6px;margin-top:8px}.draft-actions button,.draft-list button{min-height:28px;padding:0 7px;border:1px solid #888;font-size:9px;white-space:nowrap}.draft-actions button:last-child,.draft-list button:last-child{border-right:1px solid #888}.draft-actions .drafts-open{flex:1;text-align:left}.draft-summary,.capture-summary,.draft-message{margin:6px 0 0;font:500 9px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#666;overflow-wrap:anywhere}.draft-summary:empty,.capture-summary:empty,.draft-message:empty{display:none}.draft-message[data-error]{color:#9b211a}.draft-list{margin-top:6px;border-top:1px solid #bbb;padding-top:5px}.draft-list[hidden],.draft-list [hidden]{display:none}.draft-row{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 0;border-bottom:1px solid #ddd}.draft-row div{min-width:0;font:600 10px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow-wrap:anywhere}.draft-row small{display:block;margin-top:2px;color:#666;font-size:9px;font-weight:500}.draft-row span{font-size:9px;color:#666;white-space:nowrap}.draft-return{margin-top:6px;width:100%}
      .extra-controls{display:flex;flex:0 0 auto;align-items:stretch;border-left:1px solid #050505}
      .extra-controls[hidden]{display:none}
      .save-warning{position:fixed;z-index:31;bottom:calc(var(--toolbar-edge-y) + var(--toolbar-clearance));left:var(--inspector-edge-x);max-width:min(360px,calc(100vw - var(--inspector-edge-x) - var(--inspector-edge-x)));margin:0;padding:7px 9px;border:1px solid #050505;background:#fefefe;color:#9b211a;font:600 10px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;pointer-events:none}.save-warning:empty{display:none}
      .brand{display:grid;align-content:center;min-width:max-content;padding:0 13px;border-right:1px solid #050505;font:700 11px/1.15 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.07em;text-transform:uppercase;cursor:move;user-select:none}.brand small{display:block;margin-top:3px;color:#777;font-size:8px;font-weight:500}
      .topbar-group{display:flex;flex:0 0 auto;min-width:0;border-right:1px solid #050505}.topbar-group--end{border-right:0}.layer-count{display:grid;flex:0 0 auto;min-width:62px;place-items:center;padding:0 10px;color:#666;font:500 10px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:nowrap}
      .topbar .toggle-controls{background:transparent;color:#050505}
      .inspector{position:fixed;z-index:22;left:var(--inspector-edge-x);top:var(--inspector-edge-y);width:min(356px,calc(100vw - var(--inspector-edge-x) - var(--inspector-edge-x)));max-height:calc(100svh - var(--inspector-edge-y) - var(--toolbar-edge-y) - var(--toolbar-clearance));overflow:auto;padding:13px 14px 14px;border:1px solid #050505;background:#fefefef5;box-shadow:0 8px 22px #05050516;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
      .inspector[hidden],.inspector-body[hidden],.inspector-empty[hidden]{display:none}.inspector-header{display:flex;align-items:start;justify-content:space-between;gap:12px;padding-bottom:10px;border-bottom:1px solid #bbb;cursor:move;user-select:none}.inspector-header button{min-height:28px;padding:0 7px;border:1px solid #888;font-size:8px;cursor:pointer}.layer-name{min-width:0;margin:0;font-size:12px;line-height:1.35;word-break:break-word}.source-name{display:block;margin-top:4px;color:#777;font-size:9px;font-weight:500}.inspector-empty{margin:12px 0 0;color:#666;font-size:10px;line-height:1.5}.geometry{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;margin:11px 0;background:#bbb;border:1px solid #bbb}.metric{padding:7px 6px;background:#fefefe}.metric span{display:block;color:#777;font-size:8px;text-transform:uppercase}.metric output{display:block;margin-top:3px;font-size:10px}.text-controls,.css-controls{margin:0 0 11px;padding:10px 0;border-top:1px solid #bbb;border-bottom:1px solid #bbb}.text-controls[hidden],.css-controls[hidden]{display:none}.text-controls-title,.css-controls-title{display:block;margin-bottom:8px;color:#666;font-size:9px;text-transform:uppercase;letter-spacing:.08em}.text-measures{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.text-field{display:grid;gap:4px;color:#777;font-size:8px;text-transform:uppercase}.text-field input,.text-field select,.css-property,.css-value{width:100%;min-width:0;height:30px;padding:0 6px;border:1px solid #aaa;border-radius:0;background:#fefefe;color:#050505}.text-size-actions{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;margin-top:7px;border:1px solid #050505}.text-size-actions button{min-height:30px;padding:0 5px}.text-selects{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:7px}.text-format-actions{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;margin-top:7px;border:1px solid #050505}.text-format-actions button{min-height:32px;padding:0 5px}.css-form{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr) auto;gap:5px}.css-form button{min-height:30px;padding:0 8px;border:1px solid #050505}.css-read{display:block;width:100%;margin-top:6px;min-height:30px;border:1px solid #050505}.css-error{min-height:1.4em;margin:6px 0 0;color:#b00020;font-size:9px;line-height:1.4}.css-error:empty{display:none}.css-declarations{display:grid;gap:1px;margin-top:8px;background:#bbb;border:1px solid #bbb}.css-declaration{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:6px;padding:6px;background:#fefefe}.css-declaration code{min-width:0;overflow-wrap:anywhere;font:500 9px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}.css-declaration button{min-height:25px;padding:0 6px;border:1px solid #888;font-size:8px}.css-declarations:empty{display:none}.inspector-actions{display:flex;border:1px solid #050505}.inspector-actions button{flex:1;padding:0 7px}.inspector-note{margin:10px 0 0;color:#666;font-size:9px;line-height:1.45}
      .image-controls{margin:0 0 11px;padding:10px 0;border-top:1px solid #bbb;border-bottom:1px solid #bbb}.image-controls[hidden],.image-zoom-field[hidden]{display:none}.image-source{margin:0 0 8px;color:#666;font-size:9px;line-height:1.35;overflow-wrap:anywhere}.replace-image{width:100%;min-height:30px;border:1px solid #050505}.replace-image:last-child{border-right:1px solid #050505}.image-fields{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}.image-lock-field{display:flex;align-items:center;gap:5px;color:#666;font-size:8px;text-transform:uppercase;cursor:pointer}.image-lock-field input{margin:0;accent-color:#050505}.image-error{margin:6px 0 0;color:#9b211a;font-size:9px;line-height:1.4}.image-error:empty{display:none}
      .cutout-controls{margin-top:6px}.cutout-controls[hidden],.cutout-review[hidden],.remove-background[hidden],.keep-cutout[hidden]{display:none}.remove-background{width:100%;min-height:30px;border:1px solid #050505}.cutout-review{border:1px solid #050505;padding:8px}.cutout-status{margin:0 0 8px;font-size:9px;line-height:1.45;color:#555}.cutout-actions{display:flex;gap:6px}.cutout-actions button{flex:1;min-height:30px;border:1px solid #050505}.keep-cutout{background:#050505;color:#fff}.keep-cutout:hover{background:#333;color:#fff}
      .image-crop-mode{width:100%;margin-top:6px;min-height:30px;border:1px solid #050505}.image-hint{margin:5px 0 0;color:#666;font-size:9px;line-height:1.4}.image-filters{display:grid;gap:8px;margin-top:10px;padding-top:9px;border-top:1px solid #bbb}.image-filter-toggle{display:flex;align-items:center;gap:6px;color:#666;font-size:9px;text-transform:uppercase;cursor:pointer}.image-filter-toggle input{accent-color:#050505;margin:0}.image-filter-range{display:grid;grid-template-columns:1fr auto;gap:4px;color:#666;font-size:9px;text-transform:uppercase}.image-filter-range input{grid-column:1/-1;width:100%;height:18px;margin:0;accent-color:#050505;cursor:ew-resize}.image-filter-range output{color:#050505;font-variant-numeric:tabular-nums;text-transform:none}.selection[data-cropping] .handle{display:none}
      .font-controls{display:grid;gap:5px;margin-bottom:9px}.font-identity{margin:0;overflow-wrap:anywhere;font:600 11px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#050505}.font-status{margin:0;color:#666;font:500 9px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}.font-fields{display:grid;grid-template-columns:1fr 1fr;gap:6px}.font-weight-range{width:100%;height:19px;margin:0;accent-color:#050505;cursor:ew-resize}.font-controls [hidden]{display:none!important}
      .inspector-header-actions{display:flex;align-items:center;gap:5px;flex:0 0 auto}.inspector-header-actions button[hidden],.layer-notes[hidden],.note-index[hidden],.note-pins[hidden],.note-card[hidden],.note-pin[hidden],.note-delete[hidden]{display:none!important}.add-note{white-space:nowrap}.layer-notes{margin:7px 0 0}.note-index{max-height:160px;overflow:auto;border-bottom:1px solid #bbb;padding-bottom:5px}.note-index-tools{display:flex;justify-content:space-between;align-items:center;gap:6px;color:#666;font-size:9px}.note-markers-toggle{min-height:24px;padding:0 5px;font-size:8px;border:1px solid #888}.note-row{display:flex;align-items:start;gap:7px;width:100%;min-height:30px;padding:7px 3px;text-transform:none;text-align:left;letter-spacing:0;border:0;border-bottom:1px solid #ddd;font-size:10px;line-height:1.4;white-space:normal}.note-row .note-number{flex:0 0 auto;color:#555}.note-row .note-row-text{min-width:0;overflow-wrap:anywhere}.note-row small{display:block;color:#777;font-size:9px}.note-row:hover small,.note-row:hover .note-number{color:#fefefe}
      .note-pins{position:fixed;inset:0;z-index:20;pointer-events:none}.note-pin{position:absolute;display:grid;place-items:center;min-width:25px;min-height:25px;padding:0 4px;pointer-events:auto;border:1px solid #050505!important;background:#e9f9a7;color:#050505;box-shadow:0 1px 0 #050505;font:700 10px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:0}.note-pin[data-earlier]{background:#fefefe;border-style:dashed!important}.note-pin:hover,.note-pin[aria-pressed="true"]{background:#050505;color:#e9f9a7}.note-card{position:fixed;z-index:29;width:min(310px,calc(100vw - 24px));max-height:calc(100svh - 24px);overflow:auto;padding:12px;border:1px solid #050505;background:#fefefe;box-shadow:0 8px 22px #05050523;font:500 11px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#050505}.note-card-header{display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:move;user-select:none}.note-card-title{margin:0;font-size:12px}.note-card-header button{min-height:25px;padding:0 7px;font-size:12px;border:1px solid #aaa}.note-context{margin:6px 0 9px;color:#666;font-size:9px;overflow-wrap:anywhere}.note-text{display:block;width:100%;min-height:92px;max-height:38svh;padding:8px 9px;resize:vertical;border:1px solid #aaa;border-radius:0;background:#fefefe;color:#050505;font:500 12px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}.note-text:focus-visible{outline:2px solid ${selectionInk};outline-offset:2px}.note-card-actions{display:flex;align-items:center;gap:6px;margin-top:9px}.note-card-actions button{min-height:30px;padding:0 8px;font-size:9px;border:1px solid #888}.note-card-actions .note-keep{margin-left:auto;background:#050505;color:#fff;border-color:#050505}.note-card-actions .note-keep:disabled{opacity:.35}.note-card-actions .note-keep:hover:not(:disabled){background:#333}.note-card-actions .note-delete[data-confirm]{color:#b42318;border-color:#b42318}.note-card-status{margin:6px 0 0;color:#666;font-size:9px}.note-card-status:empty{display:none}
      .css-suggestions{grid-column:1/-1;max-height:190px;overflow:auto;overscroll-behavior:contain;border:1px solid #050505;background:#fefefe;box-shadow:0 3px 8px #05050512;font:500 10px/1.3 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}.css-suggestions[hidden]{display:none}.css-suggestion{display:flex;align-items:baseline;gap:8px;justify-content:space-between;padding:5px 7px;cursor:pointer;min-width:0}.css-suggestion:hover,.css-suggestion[aria-selected="true"]{background:#eaeaea}.css-suggestion-name{min-width:0;overflow-wrap:anywhere}.css-suggestion-computed{color:#777;min-width:0;max-width:48%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:right}
      .selection{position:fixed;z-index:19;display:none;border:2px solid ${selectionInk};pointer-events:none}.selection.visible{display:block}.selection-label{position:absolute;left:-2px;top:-22px;max-width:260px;padding:4px 6px;background:${selectionInk};color:#fff;font:600 9px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:auto;cursor:move}.handle{position:absolute;width:12px;height:12px;border:2px solid ${selectionInk};background:#fefefe;pointer-events:auto}.handle-e{right:-7px;top:50%;transform:translateY(-50%);cursor:ew-resize}.handle-s{bottom:-7px;left:50%;transform:translateX(-50%);cursor:ns-resize}.handle-se{right:-7px;bottom:-7px;cursor:nwse-resize}
      .guide{position:fixed;z-index:11;background:${guideInk};pointer-events:none}.guide[hidden]{display:none}.guide-v{top:0;bottom:0;width:1px}.guide-h{left:0;right:0;height:1px}
      .notice{position:fixed;z-index:30;left:50%;bottom:calc(var(--toolbar-edge-y) + var(--toolbar-clearance));transform:translateX(-50%);width:min(520px,calc(100vw - 28px));padding:10px 13px;border:1px solid #050505;background:#fefefe;box-shadow:0 7px 22px #05050518;font:500 11px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}.notice[hidden]{display:none}
      .ui-recovery{position:fixed;z-index:31;top:var(--inspector-edge-y);left:var(--inspector-edge-x);display:flex;align-items:stretch;padding:1px;background:#fefefe;box-shadow:inset 0 0 0 1px #050505,0 5px 18px #05050518}.ui-recovery.reveal-toolbar{top:auto;left:auto;right:var(--toolbar-edge-x);bottom:var(--toolbar-edge-y)}.ui-recovery[hidden],.ui-recovery button[hidden]{display:none}.ui-recovery button{white-space:nowrap}.ui-recovery:not(.reveal-toolbar) .ui-reveal{border-right:0}
      /* The shared perimeter is drawn in the container's one-pixel padding.
         Exit recolours those same pixels without adding a second stroke. */
      .exit,.ui-exit{position:relative;touch-action:none;user-select:none}.exit::after,.ui-exit::after{content:"";position:absolute;inset:-1px;border:1px solid transparent;pointer-events:none}.exit[data-holding],.ui-exit[data-holding]{background:#b42318;color:#fff}.exit[data-holding]::after,.ui-exit[data-holding]::after{border-color:#b42318}
      .exit-hint{position:fixed;z-index:32;width:228px;max-width:calc(100vw - 24px);padding:10px 12px;border:1px solid #b42318;background:#fefefe;color:#050505;box-shadow:0 7px 22px #05050518;font:600 11px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;pointer-events:none}.exit-hint[hidden]{display:none}.exit-hint-text{display:block;line-height:1.35}.exit-hold-track{--segment:8.333333%;height:12px;margin-top:8px;overflow:hidden;background:repeating-linear-gradient(to right,#dedbd8 0 calc(var(--segment) - 2px),transparent calc(var(--segment) - 2px) var(--segment))}.exit-hold-track[hidden]{display:none}.exit-hold-progress{height:100%;background:repeating-linear-gradient(to right,#b42318 0 calc(var(--segment) - 2px),transparent calc(var(--segment) - 2px) var(--segment));clip-path:inset(0 100% 0 0)}.exit-hint[data-holding] .exit-hold-progress{animation:devsigner-exit-hold var(--hold-duration,${exitHoldDuration}ms) steps(12,end) forwards}@keyframes devsigner-exit-hold{92%,100%{clip-path:inset(0 0 0 0)}}
      .section-toggle,.drafts-open{display:flex;align-items:center;justify-content:space-between;gap:8px}.section-toggle{width:100%;min-height:24px;margin:0 0 6px;padding:0 3px;border:0;background:transparent;color:#666;text-align:left;font-size:9px;letter-spacing:.08em}.section-toggle:hover{background:#eee;color:#050505}.section-toggle[aria-expanded="false"]{margin-bottom:0}.section-toggle::after,.drafts-open::after{content:"";display:block;flex:0 0 auto;width:6px;height:6px;margin-right:3px;border:solid currentColor;border-width:0 1px 1px 0;transform:rotate(-45deg)}.section-toggle[aria-expanded="true"]::after,.drafts-open[aria-expanded="true"]::after{transform:rotate(45deg);margin-top:-3px}.section-toggle[hidden],.section-content[hidden]{display:none}.declarations-toggle{margin-top:8px;padding-top:4px;border-top:1px solid #ddd}.draft-rows{max-height:180px;overflow:auto;overscroll-behavior:contain}.css-declarations{max-height:220px;overflow:auto;overscroll-behavior:contain}.css-declarations[hidden]{display:none}
      .session-controls{margin-top:6px}.session-toggle .session-count{margin-left:auto;font-weight:500;letter-spacing:0;text-transform:none}.session-toggle[aria-expanded="true"] .session-count,.session-count:empty{display:none}
      .editing-original .selection{opacity:.45}.editing-original .inspector{opacity:.7}
      .inspector{display:flex;flex-direction:column;overflow:hidden;padding:0;max-width:calc(100vw - 16px)}
      .inspector-scroll{overflow:auto;min-height:0;padding:13px 14px 20px}
      .inspector-resize{position:absolute;bottom:0;right:0;width:20px;height:20px;min-height:0;padding:0;cursor:nwse-resize;touch-action:none;background:#fefefe;color:#666}
      .inspector-resize::after{content:"";position:absolute;inset:5px 3px 3px 5px;background:repeating-linear-gradient(135deg,transparent 0 2px,currentColor 2px 3px);clip-path:polygon(100% 0,100% 100%,0 100%)}
      .inspector-resize:focus-visible{outline-offset:-2px}
      .text-measures{grid-template-columns:repeat(3,minmax(0,1fr))}
      .font-fields,.image-fields{grid-template-columns:repeat(2,minmax(0,1fr))}
      .text-measures .text-field{min-width:0}
      .selection[hidden]{display:none}
      @media(max-width:760px){:host{--panel-edge:12px}.brand{display:none}}
    </style>
    <div class="stage">
      <iframe class="frame" title="Frozen page experiment" sandbox="allow-same-origin"></iframe>
      <div class="guide guide-v" hidden></div><div class="guide guide-h" hidden></div>
    </div>
    <div class="selection" aria-hidden="true"><span class="selection-label"></span><span class="handle handle-e" data-direction="e"></span><span class="handle handle-s" data-direction="s"></span><span class="handle handle-se" data-direction="se"></span></div><div class="note-pins" role="group" aria-label="Layer note markers" hidden></div>
    <header class="topbar" aria-label="Devsigner frozen canvas controls">
      <div class="brand" style="text-transform:none">Devsigner Beta 3<small>Experiments</small></div>
      <div class="topbar-group"><button class="view-original" type="button" aria-pressed="false">Original</button><button class="view-experiment" type="button" aria-pressed="true">Experiment</button></div>
      <div class="topbar-group"><button class="toggle-controls" type="button" aria-controls="devsigner-inspector" aria-expanded="true">Hide controls</button><button class="hide-toolbar" type="button">Hide toolbar</button><button class="hide-ui" type="button">Hide both</button></div>
      <div class="topbar-group topbar-group--end"><button class="reset" type="button" disabled>Reset</button><button class="exit" type="button" title="Hold for ${exitHoldSeconds} seconds to exit" aria-describedby="devsigner-exit-description">Exit</button></div>
      <div class="extra-controls" id="devsigner-extra-controls" role="group" aria-label="History and layer count" hidden>
        <div class="topbar-group"><button class="undo" type="button" disabled>Undo</button><button class="redo" type="button" disabled>Redo</button></div>
        <span class="layer-count">Freezing…</span>
      </div>
    </header>
    <div class="ui-recovery" role="group" aria-label="Devsigner hidden controls" hidden><button class="ui-reveal" type="button">Show UI</button><button class="ui-exit" type="button" title="Hold for ${exitHoldSeconds} seconds to exit" aria-describedby="devsigner-exit-description" hidden>Exit</button></div>
    <span id="devsigner-exit-description" hidden>Press and hold for ${exitHoldSeconds} seconds to exit. Your saved draft is retained.</span>
    <div class="exit-hint" role="status" hidden><span class="exit-hint-text"></span><div class="exit-hold-track" aria-hidden="true" hidden><div class="exit-hold-progress"></div></div></div>
    <p class="save-warning" role="alert"></p>
    <aside id="devsigner-inspector" class="inspector" data-empty="true" aria-label="Selected layer controls">
      <div class="inspector-scroll">
      <div class="inspector-header"><h2 class="layer-name">Select a layer</h2><div class="inspector-header-actions"><button class="add-note" type="button" hidden>+ Note</button><button class="hide-controls" type="button">Hide</button></div></div>
      <section class="layer-notes" aria-label="Experiment layer notes" hidden><button class="section-toggle note-index-toggle" type="button" aria-controls="devsigner-note-index" aria-expanded="false">Notes</button><div id="devsigner-note-index" class="note-index" hidden><div class="note-index-tools"><span>On this experiment</span><button class="note-markers-toggle" type="button" aria-pressed="true">Hide markers</button></div><div class="note-rows"></div></div></section>
      <section class="session-controls" aria-label="Experiments and export">
      <button class="section-toggle session-toggle" data-section="session" type="button" aria-expanded="true" aria-controls="devsigner-session-content"><span>Experiments &amp; export</span><span class="session-count"></span></button>
      <div class="section-content" id="devsigner-session-content">
      <div class="experiment-actions">
        <p class="save-status" role="status"></p>
        <div class="export-actions"><button class="download-json" type="button" hidden disabled>Download</button><button class="export-json" type="button" disabled>Export JSON</button></div>
      </div>
      <div class="project-export-settings" hidden><p class="project-export-status"><button class="project-export-path" type="button" aria-controls="devsigner-project-exports" aria-expanded="false" title="Browse saved exports. Chrome provides a relative folder label, not an absolute path." hidden></button><span class="project-export-status-text" role="status"></span></p><button class="choose-project-folder" type="button">Choose folder</button><button class="forget-project-folder" type="button" hidden>Unlink</button></div>
      <section class="project-export-drawer" id="devsigner-project-exports" aria-label="Saved project exports" hidden><div class="export-drawer-heading"><strong>Saved exports</strong><button class="export-drawer-close" type="button">Close</button></div><p class="export-drawer-location"></p><p class="export-drawer-status" role="status"></p><div class="export-file-rows"></div></section>
      <div class="draft-actions"><button class="drafts-open" type="button" aria-expanded="false" aria-controls="devsigner-drafts" disabled>Experiments</button><button class="import-json" type="button" disabled>Open JSON</button><input class="import-file" type="file" accept=".json,application/json" hidden></div>
      <p class="capture-summary"></p><p class="draft-summary" role="status"></p><p class="draft-message" role="status"></p>
      <section id="devsigner-drafts" class="draft-list" aria-label="Saved experiments" hidden><div class="draft-rows"></div><button class="draft-return" type="button" hidden>Use current viewport</button></section>
      </div>
      </section>
      <p class="inspector-empty">Click a rendered element to inspect geometry, typography and inline CSS.</p>
      <div class="inspector-body" hidden>
        <div class="geometry"><div class="metric"><span>X</span><output data-metric="x">0</output></div><div class="metric"><span>Y</span><output data-metric="y">0</output></div><div class="metric"><span>W</span><output data-metric="width">0</output></div><div class="metric"><span>H</span><output data-metric="height">0</output></div></div>
        <section class="text-controls" hidden aria-label="Text formatting">
          <button class="section-toggle" type="button" data-section="text" aria-expanded="true" aria-controls="devsigner-text-content">Text formatting</button>
          <div class="section-content" id="devsigner-text-content">
          <div class="font-controls" aria-label="Typeface and weight"><p class="font-identity"></p><p class="font-status"></p><div class="font-fields"><label class="text-field font-weight-input-field">Weight<input class="font-weight-input" type="number" min="1" max="1000" step="any" aria-label="Font weight"></label><label class="text-field font-weight-select-field" hidden>Weight<select class="font-weight-select" aria-label="Font weight"></select></label><label class="text-field">Style<select class="font-style-select" aria-label="Font style"></select></label></div><input class="font-weight-range" type="range" min="1" max="1000" step="any" aria-label="Font weight slider" hidden></div>
          <div class="text-measures"><label class="text-field">Size (px)<input class="font-size" type="number" min="1" max="1200" step="any"></label><label class="text-field">Leading (px)<input class="line-height" type="number" min="1" max="1600" step="any"></label><label class="text-field">Tracking (px)<input class="letter-spacing" type="number" min="-100" max="300" step="any"></label></div>
          <div class="text-size-actions" aria-label="Font size adjustments"><button type="button" data-size-delta="-8">−8</button><button type="button" data-size-delta="-2">−2</button><button type="button" data-size-delta="2">+2</button><button type="button" data-size-delta="8">+8</button></div>
          <div class="text-selects"><label class="text-field">Case<select class="text-transform"><option value="none">None</option><option value="uppercase">Uppercase</option><option value="lowercase">Lowercase</option><option value="capitalize">Capitalize</option></select></label><label class="text-field">Align<select class="text-align"><option value="left">Left</option><option value="center">Centre</option><option value="right">Right</option><option value="justify">Justify</option></select></label></div>
          <div class="text-format-actions"><button class="format-bold" type="button" aria-pressed="false">Bold</button><button class="format-italic" type="button" aria-pressed="false">Italic</button><button class="format-underline" type="button" aria-pressed="false">Underline</button><button class="format-strike" type="button" aria-pressed="false">Strike</button></div>
          </div>
        </section>
        <section class="image-controls" hidden aria-label="Image controls">
          <button class="section-toggle" type="button" data-section="image" aria-expanded="true" aria-controls="devsigner-image-content">Image</button>
          <div class="section-content" id="devsigner-image-content">
          <p class="image-source"></p>
          <button class="replace-image" type="button">Replace image</button>
          <input class="image-file" type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif,image/bmp" hidden>
          <div class="cutout-controls" hidden>
            <button class="remove-background" type="button">Remove background</button>
            <div class="cutout-review" hidden><p class="cutout-status" role="status"></p><div class="cutout-actions"><button class="cancel-cutout" type="button">Cancel</button><button class="keep-cutout" type="button" hidden>Keep cutout</button></div></div>
          </div>
          <div class="image-fields"><label class="text-field">Fit<select class="image-fit"><option value="fill">Fill</option><option value="contain">Contain</option><option value="cover">Cover</option><option value="none">None</option><option value="scale-down">Scale down</option></select></label><label class="text-field">Position<input class="image-position" type="text" placeholder="50% 50%" autocomplete="off"></label></div>
          <div class="image-fields"><label class="text-field image-zoom-field" hidden>Zoom (%)<input class="image-zoom" type="number" min="100" max="400" step="5"></label><label class="image-lock-field"><input class="image-lock" type="checkbox">Lock proportions</label></div>
          <button class="image-crop-mode" type="button" aria-pressed="false">Reposition image</button>
          <p class="image-hint">Double-click the image to reposition it inside its frame.</p>
          <div class="image-filters" aria-label="Image filters">
            <label class="image-filter-toggle"><input class="image-grayscale" type="checkbox">Grayscale</label>
            <label class="image-filter-range"><span>Brightness</span><output class="image-brightness-value" aria-hidden="true">100%</output><input class="image-brightness" type="range" min="0" max="200" step="1" value="100"></label>
            <label class="image-filter-range"><span>Contrast</span><output class="image-contrast-value" aria-hidden="true">100%</output><input class="image-contrast" type="range" min="0" max="200" step="1" value="100"></label>
          </div>
          <p class="image-error" role="alert"></p>
          </div>
        </section>
        <section class="css-controls" aria-label="Inline CSS">
          <button class="section-toggle" type="button" data-section="css" aria-expanded="true" aria-controls="devsigner-css-content">Inline CSS</button>
          <div class="section-content" id="devsigner-css-content">
          <form class="css-form"><input class="css-property" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="devsigner-css-suggestions" autocomplete="off" spellcheck="false" placeholder="property" aria-label="CSS property"><input class="css-value" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="devsigner-css-suggestions" autocomplete="off" spellcheck="false" placeholder="value" aria-label="CSS value"><button class="apply-css" type="submit">Apply</button><div id="devsigner-css-suggestions" class="css-suggestions" role="listbox" aria-label="CSS suggestions" hidden></div></form>
          <button class="css-read" type="button">Read computed value</button>
          <p class="css-error" role="alert"></p>
          <button class="section-toggle declarations-toggle" data-section="declarations" type="button" aria-expanded="true" aria-controls="devsigner-css-declarations" hidden>Declarations</button>
          <div id="devsigner-css-declarations" class="css-declarations" aria-label="Inline declarations"></div>
          </div>
        </section>
        <div class="inspector-actions"><button class="edit-copy" type="button">Edit copy</button><button class="select-parent" type="button">Parent</button><button class="revert-layer" type="button">Revert layer</button></div>
        <p class="inspector-note">Drag the object or its label to move it. Use the handles to resize. Double-click simple text to edit it.</p>
      </div>
      </div>
      <button class="inspector-resize" type="button" aria-label="Resize inspector" title="Drag or use arrow keys to resize. Double-click or press Enter to restore automatic sizing."></button>
    </aside>
    <section class="note-card" aria-label="Layer note" hidden><div class="note-card-header"><h2 class="note-card-title">A little note</h2><button class="note-close" type="button" aria-label="Close note">×</button></div><p class="note-context"></p><textarea class="note-text" aria-label="Note text" maxlength="20000" placeholder="What do you notice?"></textarea><p class="note-card-status" role="status"></p><div class="note-card-actions"><button class="note-delete" type="button" hidden>Delete</button><button class="note-cancel" type="button">Cancel</button><button class="note-keep" type="button" disabled>Keep</button></div></section>
    <p class="notice" role="status">Freezing the current viewport…</p>
  `;

  const frame = root.querySelector('.frame');
  const selectionBox = root.querySelector('.selection');
  const selectionLabel = root.querySelector('.selection-label');
  const verticalGuide = root.querySelector('.guide-v');
  const horizontalGuide = root.querySelector('.guide-h');
  const topbar = root.querySelector('.topbar');
  const exportButton = root.querySelector('.export-json');
  const downloadButton = root.querySelector('.download-json');
  const projectExportSettings = root.querySelector('.project-export-settings');
  const projectExportPath = root.querySelector('.project-export-path');
  const projectExportStatus = root.querySelector('.project-export-status-text');
  const projectExportDrawer = root.querySelector('.project-export-drawer');
  const projectExportDrawerClose = root.querySelector('.export-drawer-close');
  const projectExportDrawerLocation = root.querySelector('.export-drawer-location');
  const projectExportDrawerStatus = root.querySelector('.export-drawer-status');
  const projectExportRows = root.querySelector('.export-file-rows');
  const chooseProjectFolderButton = root.querySelector('.choose-project-folder');
  const forgetProjectFolderButton = root.querySelector('.forget-project-folder');
  const saveStatus = root.querySelector('.save-status');
  const saveWarning = root.querySelector('.save-warning');
  const draftsOpen = root.querySelector('.drafts-open');
  const draftList = root.querySelector('.draft-list');
  const draftRows = root.querySelector('.draft-rows');
  const draftSummary = root.querySelector('.draft-summary');
  const captureSummary = root.querySelector('.capture-summary');
  const draftMessage = root.querySelector('.draft-message');
  const draftReturn = root.querySelector('.draft-return');
  const sessionCount = root.querySelector('.session-count');
  const sectionToggles = [...root.querySelectorAll('.section-toggle[data-section]')];
  const declarationsToggle = root.querySelector('.declarations-toggle');
  const importButton = root.querySelector('.import-json');
  const importFile = root.querySelector('.import-file');
  const inspector = root.querySelector('.inspector');
  const inspectorBody = root.querySelector('.inspector-body');
  const inspectorEmpty = root.querySelector('.inspector-empty');
  const layerName = root.querySelector('.layer-name');
  const addNoteButton = root.querySelector('.add-note');
  const layerNotesSection = root.querySelector('.layer-notes');
  const noteIndexToggle = root.querySelector('.note-index-toggle');
  const noteIndex = root.querySelector('.note-index');
  const noteRows = root.querySelector('.note-rows');
  const noteMarkersToggle = root.querySelector('.note-markers-toggle');
  const notePins = root.querySelector('.note-pins');
  const noteCard = root.querySelector('.note-card');
  const noteCardTitle = root.querySelector('.note-card-title');
  const noteContextLabel = root.querySelector('.note-context');
  const noteText = root.querySelector('.note-text');
  const noteStatus = root.querySelector('.note-card-status');
  const noteKeep = root.querySelector('.note-keep');
  const noteDelete = root.querySelector('.note-delete');
  const noteClose = root.querySelector('.note-close');
  const noteCancel = root.querySelector('.note-cancel');
  const layerCount = root.querySelector('.layer-count');
  const notice = root.querySelector('.notice');
  const originalButton = root.querySelector('.view-original');
  const experimentButton = root.querySelector('.view-experiment');
  const undoButton = root.querySelector('.undo');
  const redoButton = root.querySelector('.redo');
  const resetButton = root.querySelector('.reset');
  const editCopyButton = root.querySelector('.edit-copy');
  const parentButton = root.querySelector('.select-parent');
  const revertLayerButton = root.querySelector('.revert-layer');
  const textControls = root.querySelector('.text-controls');
  const fontIdentity = root.querySelector('.font-identity');
  const fontStatus = root.querySelector('.font-status');
  const fontWeightInput = root.querySelector('.font-weight-input');
  const fontWeightSelect = root.querySelector('.font-weight-select');
  const fontWeightRange = root.querySelector('.font-weight-range');
  const fontStyleSelect = root.querySelector('.font-style-select');
  const fontSizeInput = root.querySelector('.font-size');
  const lineHeightInput = root.querySelector('.line-height');
  const letterSpacingInput = root.querySelector('.letter-spacing');
  const textTransformSelect = root.querySelector('.text-transform');
  const textAlignSelect = root.querySelector('.text-align');
  const boldButton = root.querySelector('.format-bold');
  const italicButton = root.querySelector('.format-italic');
  const underlineButton = root.querySelector('.format-underline');
  const strikeButton = root.querySelector('.format-strike');
  const sizeButtons = [...root.querySelectorAll('[data-size-delta]')];
  const toggleControlsButton = root.querySelector('.toggle-controls');
  const hideToolbarButton = root.querySelector('.hide-toolbar');
  const hideUiButton = root.querySelector('.hide-ui');
  const hideControlsButton = root.querySelector('.hide-controls');
  const uiRecovery = root.querySelector('.ui-recovery');
  const uiRevealButton = root.querySelector('.ui-reveal');
  const uiExitButton = root.querySelector('.ui-exit');
  const toolbarExitButton = root.querySelector('.exit');
  const exitHint = root.querySelector('.exit-hint');
  const exitHintText = root.querySelector('.exit-hint-text');
  const exitHoldTrack = root.querySelector('.exit-hold-track');
  const cssForm = root.querySelector('.css-form');
  const cssPropertyInput = root.querySelector('.css-property');
  const cssValueInput = root.querySelector('.css-value');
  const applyCssButton = root.querySelector('.apply-css');
  const cssReadButton = root.querySelector('.css-read');
  const cssError = root.querySelector('.css-error');
  const cssDeclarations = root.querySelector('.css-declarations');
  const cssSuggestions = root.querySelector('.css-suggestions');
  const imageControls = root.querySelector('.image-controls');
  const imageSource = root.querySelector('.image-source');
  const replaceImageButton = root.querySelector('.replace-image');
  const cutoutControls = root.querySelector('.cutout-controls');
  const removeBackgroundButton = root.querySelector('.remove-background');
  const cutoutReview = root.querySelector('.cutout-review');
  const cutoutStatus = root.querySelector('.cutout-status');
  const cancelCutoutButton = root.querySelector('.cancel-cutout');
  const keepCutoutButton = root.querySelector('.keep-cutout');
  const imageFile = root.querySelector('.image-file');
  const imageFit = root.querySelector('.image-fit');
  const imagePosition = root.querySelector('.image-position');
  const imageZoom = root.querySelector('.image-zoom');
  const imageZoomField = root.querySelector('.image-zoom-field');
  const imageLock = root.querySelector('.image-lock');
  const imageError = root.querySelector('.image-error');
  const imageCropButton = root.querySelector('.image-crop-mode');
  const imageHint = root.querySelector('.image-hint');
  const imageGrayscale = root.querySelector('.image-grayscale');
  const imageBrightness = root.querySelector('.image-brightness');
  const imageContrast = root.querySelector('.image-contrast');

  const originalPageScroll = { x: scrollX, y: scrollY };
  const pageUrl = location.href;
  // Folder writes are available only on trusted, local development origins.
  // External pages retain download-only access; no path is passed to the server.
  const projectExportSupported = window.isSecureContext && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
    && typeof window.showDirectoryPicker === 'function';
  const draftPrefix = 'devsigner:experiment:v1:';
  const inspectorPreferencesKey = 'devsigner:inspector-sections:v1';
  const viewport = options.viewport || { width: innerWidth, height: innerHeight, devicePixelRatio };
  const defaultDraftKey = (capture) => `${draftPrefix}${capture.width}x${capture.height}@${capture.devicePixelRatio}:${pageUrl}`;
  const storageKey = options.storageKey || defaultDraftKey(viewport);
  const fixedCapture = Boolean(options.viewport);
  const runtimeEvents = new AbortController();
  const sectionPreferences = readSectionPreferences();
  let frameScale = 1;
  let draftBusy = false;
  let draftLabel = options.imported?.label || '';
  let lastStored = null;
  let unmatchedRecord = null;
  let canAutosave = true;
  let updatedAt = null;
  const layers = new Map();
  const history = [];
  const notes = [];
  const notePinElements = new Map();
  const maxLayerNotes = 256;
  let nextNoteNumber = 1;
  let noteEditorState = null;
  let noteMarkersVisible = true;
  let historyCursor = 0;
  let frameDocument = null;
  let selected = null;
  let hovered = null;
  let viewMode = 'experiment';
  let drag = null;
  let resize = null;
  let cropMode = null;
  let cropDrag = null;
  let filterDraft = null;
  let fontDraft = null;
  let noticeTimer = null;
  let exitHold = null;
  let exitHintTimer = null;
  let exitHintAnchor = null;
  let virtualExitUntil = 0;
  let activeTextEdit = null;
  let savedTextRange = null;
  let toolbarVisible = true;
  let toolbarAnchor = null;
  let controlsVisible = true;
  const textDrafts = new Map();
  const imageAssets = new Map();
  const lockedImageLayers = new Set();
  let imageBusy = false;
  let imageRequest = null;
  let cutoutSupported = false;
  let cutout = null;
  const cutoutMimeTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif', 'image/bmp']);
  const cutoutInputLimit = 16 * 1024 * 1024;
  const cutoutOutputLimit = 64 * 1024 * 1024;
  let restoring = true;
  let projectFolderReady = !projectExportSupported;
  let projectFolder = null;
  let projectFolderBusy = false;
  let exportBusy = false;
  let projectFolderMessage = '';
  let projectExportDrawerRequest = 0;
  let cssContextLayer = null;
  let cssContextProperty = '';
  let cssValueDirty = false;
  let cssSuggestionInput = null;
  let cssSuggestionItems = [];
  let cssSuggestionIndex = -1;
  const panelInset = 8;

  const textBlockSelector = 'h1,h2,h3,h4,h5,h6,p,a,button,label,summary,figcaption,dt,dd,blockquote,pre,code,li';

  function showNotice(message, duration = 2600, action = null) {
    if (noticeTimer) clearTimeout(noticeTimer);
    notice.textContent = message;
    if (action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'notice-action';
      button.textContent = action.label;
      button.addEventListener('click', () => {
        clearTimeout(noticeTimer);
        notice.hidden = true;
        action.run();
      });
      notice.append(button);
    }
    notice.hidden = false;
    if (duration > 0) {
      const hideWhenIdle = () => {
        if (!action || (!notice.matches(':hover') && !notice.contains(root.activeElement))) notice.hidden = true;
        else noticeTimer = setTimeout(hideWhenIdle, 800);
      };
      noticeTimer = setTimeout(hideWhenIdle, duration);
    }
  }

  function hideExitHint() {
    clearTimeout(exitHintTimer);
    exitHintAnchor = null;
    exitHint.removeAttribute('data-holding');
    exitHoldTrack.hidden = true;
    exitHint.hidden = true;
  }

  function positionExitHint() {
    if (!exitHintAnchor || exitHint.hidden) return;
    const rect = exitHintAnchor.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.right <= 0 || rect.left >= innerWidth) {
      cancelExitHold();
      hideExitHint();
      return;
    }
    const gap = 8;
    const { width, height } = exitHint.getBoundingClientRect();
    const above = rect.top - 1 - height - gap;
    const top = above >= gap ? above : rect.bottom + 1 + gap;
    exitHint.style.left = `${keepInRange(rect.right + 1 - width, gap, Math.max(gap, innerWidth - width - gap))}px`;
    exitHint.style.top = `${keepInRange(top, gap, Math.max(gap, innerHeight - height - gap))}px`;
  }

  function showExitHint(button, message, holding = false) {
    clearTimeout(exitHintTimer);
    // Keep the hold prompt local to its control, regardless of which toolbar
    // is visible or where the reviewer has moved it.
    clearTimeout(noticeTimer);
    notice.hidden = true;
    exitHintAnchor = button;
    exitHintText.textContent = message;
    exitHint.style.setProperty('--hold-duration', `${exitHoldDuration}ms`);
    exitHint.toggleAttribute('data-holding', holding);
    exitHoldTrack.hidden = !holding;
    exitHint.hidden = false;
    positionExitHint();
    if (!holding) exitHintTimer = setTimeout(hideExitHint, 2600);
  }

  function cancelExitHold(showInstruction = false) {
    if (!exitHold) return;
    const { button, pointerId, timer } = exitHold;
    exitHold = null;
    clearTimeout(timer);
    button.removeAttribute('data-holding');
    if (pointerId !== null && button.hasPointerCapture?.(pointerId)) button.releasePointerCapture(pointerId);
    hideExitHint();
    if (showInstruction) showExitHint(button, `Hold Exit for ${exitHoldSeconds} seconds.`);
  }

  function beginExitHold(button, { pointerId = null, key = null } = {}) {
    if (exitHold || !host.isConnected) return;
    virtualExitUntil = 0;
    exitHold = { button, pointerId, key, timer: setTimeout(() => {
      if (exitHold?.button !== button || !host.isConnected) return;
      cancelExitHold();
      exitDevsigner();
    }, exitHoldDuration) };
    button.setAttribute('data-holding', '');
    showExitHint(button, 'Hold to exit · draft is kept', true);
    if (pointerId !== null && exitHold) button.setPointerCapture?.(pointerId);
  }

  function connectExitButton(button) {
    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || !event.isPrimary) return;
      beginExitHold(button, { pointerId: event.pointerId });
    });
    button.addEventListener('pointermove', (event) => {
      if (exitHold?.button !== button || exitHold.pointerId !== event.pointerId) return;
      const rect = button.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) cancelExitHold();
    });
    button.addEventListener('pointerup', (event) => {
      if (exitHold?.button === button && exitHold.pointerId === event.pointerId) cancelExitHold(true);
    });
    for (const type of ['pointercancel', 'lostpointercapture']) button.addEventListener(type, (event) => {
      if (exitHold?.button === button && exitHold.pointerId === event.pointerId) cancelExitHold();
    });
    button.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) beginExitHold(button, { key: event.key });
    });
    button.addEventListener('keyup', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (exitHold?.button === button && exitHold.key === event.key) cancelExitHold(true);
    });
    button.addEventListener('blur', () => { if (exitHold?.button === button) cancelExitHold(); });
    button.addEventListener('click', (event) => {
      event.preventDefault();
      // A screen reader or other non-pointer virtual activation cannot hold
      // a button; allow a second explicit activation as an accessible fallback.
      if (event.detail === 0 && !event.pointerType && exitHold === null) {
        if (Date.now() <= virtualExitUntil) { exitDevsigner(); return; }
        virtualExitUntil = Date.now() + 2600;
        showExitHint(button, 'Activate Exit again to close Devsigner.');
      }
    });
  }

  function meaningfulElement(element) {
    if (!(element instanceof frame.contentWindow.Element)) return false;
    if (['HTML', 'BODY', 'HEAD', 'SCRIPT', 'STYLE', 'LINK', 'META', 'BASE', 'NOSCRIPT'].includes(element.tagName)) return false;
    const rect = element.getBoundingClientRect();
    const style = frame.contentWindow.getComputedStyle(element);
    return rect.width >= 2 && rect.height >= 2 && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity || 1) > 0;
  }

  function validCapture(capture) {
    return capture && Number.isInteger(capture.width) && capture.width > 0 && capture.width <= 8192
      && Number.isInteger(capture.height) && capture.height > 0 && capture.height <= 8192
      && Number.isFinite(capture.devicePixelRatio) && capture.devicePixelRatio > 0 && capture.devicePixelRatio <= 8;
  }

  function captureMatches(a, b) {
    return a.width === b.width && a.height === b.height && a.devicePixelRatio === b.devicePixelRatio;
  }

  function fitCapture() {
    if (fixedCapture) {
      frameScale = Math.min(1, innerWidth / viewport.width, innerHeight / viewport.height);
      Object.assign(frame.style, {
        inset: 'auto', width: `${viewport.width}px`, height: `${viewport.height}px`,
        left: `${(innerWidth - viewport.width * frameScale) / 2}px`,
        top: `${(innerHeight - viewport.height * frameScale) / 2}px`,
        transformOrigin: 'top left', transform: `scale(${frameScale})`,
      });
    }
    captureSummary.textContent = `${draftLabel ? `${draftLabel} · ` : ''}Capture ${viewport.width} × ${viewport.height}${fixedCapture && frameScale < 1 ? ` · ${Math.round(frameScale * 100)}% fit` : ''}`;
  }

  function savedDrafts() {
    const records = [];
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(draftPrefix)) continue;
      try {
        const record = JSON.parse(localStorage.getItem(key));
        if (record?.schema !== 'devsigner.experiment' || record.sourceUrl !== pageUrl
          || !validCapture(record.viewport) || !Array.isArray(record.operations) || !recordHasContent(record)) continue;
        records.push({ key, viewport: record.viewport, label: typeof record.draftLabel === 'string' ? record.draftLabel : '',
          updatedAt: record.updatedAt, count: record.operations.length, cursor: record.historyCursor, noteCount: recordNotes(record).length });
      } catch { /* Leave an unreadable draft in storage. */ }
    }
    return records.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  }

  function setDraftMessage(message = '', error = false) {
    draftMessage.textContent = message;
    draftMessage.toggleAttribute('data-error', error);
  }

  function readSectionPreferences() {
    try {
      const value = JSON.parse(localStorage.getItem(inspectorPreferencesKey) || '{}');
      return Object.fromEntries(['session', 'experiments', 'text', 'image', 'css', 'declarations']
        .filter((key) => typeof value?.[key] === 'boolean').map((key) => [key, value[key]]));
    } catch { return {}; }
  }

  function rememberSection(key, open) {
    sectionPreferences[key] = open;
    try { localStorage.setItem(inspectorPreferencesKey, JSON.stringify({ ...readSectionPreferences(), [key]: open })); }
    catch { /* A blocked preference store must not prevent collapsing. */ }
  }

  function setSectionOpen(toggle, open, remember = false) {
    const content = root.getElementById(toggle.getAttribute('aria-controls'));
    toggle.setAttribute('aria-expanded', String(open));
    content.hidden = !open;
    if (!open && toggle.dataset.section === 'css') closeCssSuggestions();
    if (!open && toggle.dataset.section === 'text') finishFontDraft();
    if (remember) rememberSection(toggle.dataset.section, open);
  }

  function setDraftPanel(open, remember = false) {
    draftList.hidden = !open;
    draftsOpen.setAttribute('aria-expanded', String(open));
    if (remember) rememberSection('experiments', open);
    if (open) renderDrafts();
  }

  function renderDrafts() {
    let drafts;
    let storageUnavailable = false;
    try { drafts = savedDrafts(); } catch {
      storageUnavailable = true;
      drafts = [];
    }
    draftsOpen.textContent = drafts.length ? `Experiments (${drafts.length})` : 'Experiments';
    sessionCount.textContent = drafts.length ? `${drafts.length} saved` : '';
    draftsOpen.disabled = restoring || draftBusy;
    importButton.disabled = restoring || draftBusy;
    draftReturn.hidden = !fixedCapture && storageKey === defaultDraftKey(viewport);
    draftReturn.disabled = restoring || draftBusy;
    const others = drafts.filter((draft) => draft.key !== storageKey);
    draftSummary.textContent = storageUnavailable ? 'Local drafts unavailable in this browser.'
      : others.length ? `${others.length} other saved experiment${others.length === 1 ? '' : 's'} for this page.` : '';
    const previousScroll = draftRows.scrollTop;
    draftRows.replaceChildren();
    if (!drafts.length) {
      const empty = document.createElement('p');
      empty.className = 'draft-summary';
      empty.textContent = 'No saved experiments for this page.';
      draftRows.append(empty);
    }
    for (const draft of drafts) {
      const row = document.createElement('div');
      row.className = 'draft-row';
      const description = document.createElement('div');
      description.textContent = `${draft.label ? `${draft.label} · ` : ''}${draft.viewport.width} × ${draft.viewport.height}`;
      const detail = document.createElement('small');
      const date = new Date(draft.updatedAt);
      detail.textContent = `${Number.isNaN(date.getTime()) ? 'Saved draft' : date.toLocaleString()} · ${draft.cursor ?? draft.count}/${draft.count} changes${draft.noteCount ? ` · ${draft.noteCount} note${draft.noteCount === 1 ? '' : 's'}` : ''}`;
      description.append(detail);
      row.append(description);
      if (draft.key === storageKey) {
        const current = document.createElement('span'); current.textContent = 'Current'; row.append(current);
      } else {
        const resume = document.createElement('button');
        resume.type = 'button'; resume.textContent = 'Resume';
        resume.className = 'resume-draft';
        resume.disabled = restoring || draftBusy;
        resume.addEventListener('click', () => resumeSavedDraft(draft.key));
        row.append(resume);
      }
      draftRows.append(row);
    }
    draftRows.scrollTop = previousScroll;
  }

  function canSwitchDraft() {
    if (!canLeaveNote()) return false;
    if (cutout) cancelCutout('Background removal cancelled.');
    if (restoring || imageBusy || exportBusy || projectFolderBusy || drag || resize || cropDrag) {
      setDraftMessage('Finish the active operation before opening an experiment.', true);
      return false;
    }
    finishImageFilter();
    finishTextEdit();
    if ((history.length || notes.length) && (!canAutosave || !lastStored || saveWarning.textContent)) {
      setDraftMessage('The current experiment is not saved. Export it before exiting.', true);
      return false;
    }
    return true;
  }

  function resumeSavedDraft(key) {
    if (!canSwitchDraft()) return;
    let saved;
    try { saved = savedDrafts().find((draft) => draft.key === key); } catch {}
    if (!saved) { setDraftMessage('This saved experiment is unavailable.', true); renderDrafts(); return; }
    if (saved.viewport.devicePixelRatio !== devicePixelRatio) {
      setDraftMessage(`This experiment uses a pixel ratio of ${saved.viewport.devicePixelRatio}. Return to its browser zoom or display to resume.`, true);
      return;
    }
    exitDevsigner();
    launchDevsigner({ viewport: saved.viewport, storageKey: saved.key, showDrafts: true, cutoutServiceOrigin });
  }

  function sourceIdentity(element) {
    if (element.id) return `#${element.id}`;
    const classes = [...element.classList].filter((name) => !name.startsWith('devsigner-')).slice(0, 3);
    const suffix = classes.length ? `.${classes.join('.')}` : '';
    return `${element.tagName.toLowerCase()}${suffix}`;
  }

  function textLayer(element) {
    return element?.dataset.devsignerTextLayer === 'true';
  }

  function editableTextContent(element) {
    return textLayer(element) && !element.querySelector('img');
  }

  function imageLayer(element) {
    return element?.tagName === 'IMG';
  }

  function pictureSources(element) {
    return element.parentElement?.tagName === 'PICTURE'
      ? [...element.parentElement.children].filter((child) => child.tagName === 'SOURCE') : [];
  }

  function imageState(element) {
    const assetId = element.dataset.devsignerImageAsset || null;
    return {
      assetId,
      src: assetId ? null : element.getAttribute('src'),
      srcset: element.getAttribute('srcset'),
      sizes: element.getAttribute('sizes'),
      sources: pictureSources(element).map((source) => ({
        srcset: source.getAttribute('srcset'), sizes: source.getAttribute('sizes'),
      })),
    };
  }

  function setAttributeValue(element, name, value) {
    if (value === null) element.removeAttribute(name);
    else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
  }

  function applyImageState(element, state) {
    const src = state.assetId ? imageAssets.get(state.assetId)?.url : state.src;
    if (state.assetId && !src) throw new Error('Replacement image is unavailable');
    setAttributeValue(element, 'data-devsigner-image-asset', state.assetId);
    pictureSources(element).forEach((source, index) => {
      setAttributeValue(source, 'srcset', state.sources[index].srcset);
      setAttributeValue(source, 'sizes', state.sources[index].sizes);
    });
    setAttributeValue(element, 'srcset', state.srcset);
    setAttributeValue(element, 'sizes', state.sizes);
    setAttributeValue(element, 'src', src);
  }

  function snapshotState(element) {
    return {
      style: element.getAttribute('style'),
      html: editableTextContent(element) ? element.innerHTML : null,
      ...(imageLayer(element) ? { image: imageState(element) } : {}),
    };
  }

  function applyState(element, state) {
    if (state.style === null || state.style === undefined) element.removeAttribute('style');
    else element.setAttribute('style', state.style);
    if (state.html !== null && state.html !== undefined && editableTextContent(element)) element.innerHTML = state.html;
    if (imageLayer(element) && state.image) applyImageState(element, state.image);
  }

  function sameState(a, b) {
    return a.style === b.style && a.html === b.html && JSON.stringify(a.image) === JSON.stringify(b.image);
  }

  function layerPath(element) {
    const path = [];
    for (let node = element; node !== frameDocument.body; node = node.parentElement) {
      path.unshift([...node.parentElement.children].indexOf(node));
    }
    return path.join('.');
  }

  function assignLayers() {
    const visible = [...frameDocument.body.querySelectorAll('*')].filter(meaningfulElement);
    const candidates = visible.filter((element) => {
      const authoredTextRoot = element.closest(textBlockSelector);
      return !authoredTextRoot || authoredTextRoot === element || !meaningfulElement(authoredTextRoot);
    });
    // Preserve the capture-local IDs of existing Beta 1 layers. Images inside
    // an authored text/link root used to be omitted; add them after those IDs.
    const existing = new Set(candidates);
    candidates.push(...visible.filter((element) => imageLayer(element) && !existing.has(element)));
    candidates.forEach((element, index) => {
      const id = `layer-${index + 1}`;
      const hasText = Boolean((element.textContent || '').trim());
      const nestedTextRoot = element.querySelector(textBlockSelector);
      const isTextLayer = hasText && (element.childElementCount === 0
        || (element.matches(textBlockSelector) && !nestedTextRoot));
      element.dataset.devsignerLayer = id;
      if (isTextLayer) element.dataset.devsignerTextLayer = 'true';
      layers.set(id, {
        id,
        element,
        identity: sourceIdentity(element),
        path: layerPath(element),
        original: snapshotState(element),
      });
    });
    layerCount.textContent = `${layers.size} layers`;
  }

  function pendingCopyOperation() {
    if (!activeTextEdit || fontDraft) return null;
    const { element, before } = activeTextEdit;
    const after = snapshotState(element);
    return sameState(before, after) ? null : { layerId: element.dataset.devsignerLayer, type: 'edit-copy', before, after };
  }

  function openAssetStore() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('devsigner-assets', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('images', { keyPath: 'id' });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Image storage is blocked'));
    });
  }

  async function assetTransaction(mode, action) {
    const db = await openAssetStore();
    try {
      return await new Promise((resolve, reject) => {
        const transaction = db.transaction('images', mode);
        const request = action(transaction.objectStore('images'));
        transaction.oncomplete = () => resolve(request.result);
        transaction.onabort = () => reject(transaction.error || new Error('Image storage transaction cancelled'));
      });
    } finally {
      db.close();
    }
  }

  async function projectFolderTransaction(mode, action) {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('devsigner-project-export', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('settings');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Project-folder storage is blocked'));
    });
    try {
      return await new Promise((resolve, reject) => {
        const transaction = db.transaction('settings', mode);
        const request = action(transaction.objectStore('settings'));
        transaction.oncomplete = () => resolve(request.result);
        transaction.onabort = () => reject(transaction.error || new Error('Project-folder transaction cancelled'));
      });
    } finally {
      db.close();
    }
  }

  function projectFolderPath() {
    return projectFolder ? `${projectFolder.projectName}/.devsigner/exports` : '';
  }

  function setExportDrawerStatus(message, error = false) {
    projectExportDrawerStatus.textContent = message;
    projectExportDrawerStatus.toggleAttribute('data-error', error);
  }

  function closeProjectExports({ focus = false } = {}) {
    projectExportDrawerRequest += 1;
    projectExportDrawer.hidden = true;
    projectExportPath.setAttribute('aria-expanded', 'false');
    projectExportRows.replaceChildren();
    if (focus && !projectExportPath.hidden) projectExportPath.focus();
  }

  async function refreshProjectExports({ interactive = false } = {}) {
    const destination = projectFolder;
    if (!destination || projectExportDrawer.hidden) return;
    const request = ++projectExportDrawerRequest;
    const isCurrent = () => host.isConnected && request === projectExportDrawerRequest
      && destination === projectFolder && !projectExportDrawer.hidden;
    projectExportDrawerLocation.textContent = `${projectFolderPath()} · relative folder label`;
    projectExportRows.replaceChildren();
    setExportDrawerStatus('Reading saved exports…');
    try {
      const permission = { mode: 'read' };
      if (await destination.handle.queryPermission(permission) !== 'granted'
        && (!interactive || await destination.handle.requestPermission(permission) !== 'granted')) {
        if (isCurrent()) setExportDrawerStatus('Folder access was not granted. Close and reopen, or choose the folder again.', true);
        return;
      }
      const entries = [];
      for await (const [name, handle] of destination.handle.entries()) {
        if (!isCurrent()) return;
        if (handle.kind === 'file' && /^devsigner-\d{4}-\d{2}-\d{2}_\d{6}-\d{3}-.+\.json$/.test(name)) entries.push({ name, handle });
      }
      if (!isCurrent()) return;
      entries.sort((a, b) => b.name.localeCompare(a.name));
      for (const { name, handle } of entries) {
        const row = document.createElement('div');
        row.className = 'export-file-row';
        const filename = document.createElement('span');
        filename.textContent = name;
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Download';
        button.setAttribute('aria-label', `Download ${name}`);
        button.addEventListener('click', async () => {
          button.disabled = true;
          try {
            const file = await handle.getFile();
            if (isCurrent()) downloadExportBlob(file, name);
          } catch {
            if (isCurrent()) setExportDrawerStatus('Could not read that saved file. Close and reopen to refresh the list.', true);
          } finally { button.disabled = false; }
        });
        row.append(filename, button);
        projectExportRows.append(row);
      }
      setExportDrawerStatus(entries.length ? `${entries.length} ${entries.length === 1 ? 'export' : 'exports'} · newest first` : 'No saved exports in this folder yet.');
    } catch {
      if (isCurrent()) setExportDrawerStatus('Could not read the linked folder. Choose it again or use Download.', true);
    }
  }

  function openProjectExports({ focus = false } = {}) {
    if (!projectFolder || projectFolderBusy || exportBusy) return;
    if (!controlsVisible) setUiVisibility({ controls: true });
    setSectionOpen(sectionToggles.find(toggle => toggle.dataset.section === 'session'), true);
    projectExportDrawer.hidden = false;
    projectExportPath.setAttribute('aria-expanded', 'true');
    if (focus) projectExportDrawerClose.focus();
    refreshProjectExports({ interactive: true });
  }

  const viewExportsAction = { label: 'View exports', run: () => openProjectExports({ focus: true }) };

  async function restoreProjectFolder() {
    if (!projectExportSupported) return;
    try {
      const saved = await projectFolderTransaction('readonly', (store) => store.get('destination'));
      if (saved?.handle?.kind === 'directory' && saved.handle.name === 'exports' && typeof saved.projectName === 'string') {
        projectFolder = saved;
      }
    } catch {
      projectFolderMessage = 'Could not read the remembered folder. Downloads are available.';
    } finally {
      projectFolderReady = true;
      if (host.isConnected) updateExportAvailability();
    }
  }

  async function chooseProjectFolder() {
    if (!projectExportSupported || !projectFolderReady || projectFolderBusy || exportBusy) return;
    projectFolderBusy = true;
    projectFolderMessage = '';
    updateExportAvailability();
    try {
      // This picker must run directly inside the user's button interaction.
      const chosen = await window.showDirectoryPicker({ id: 'devsigner-project', mode: 'readwrite' });
      if (!host.isConnected) return;
      const devsignerDir = await chosen.getDirectoryHandle('.devsigner', { create: true });
      const exportsDir = await devsignerDir.getDirectoryHandle('exports', { create: true });
      const destination = { projectName: chosen.name, handle: exportsDir };
      // Retain only the dedicated output subfolder; never remember the root.
      await projectFolderTransaction('readwrite', (store) => store.put(destination, 'destination'));
      projectFolder = destination;
      closeProjectExports();
      showNotice(`Linked export folder: ${projectFolderPath()}`, 5000, viewExportsAction);
    } catch (error) {
      if (error?.name !== 'AbortError') {
        projectFolderMessage = 'Could not link the folder. The previous destination is unchanged.';
        showNotice(projectFolderMessage);
      }
    } finally {
      projectFolderBusy = false;
      if (host.isConnected) updateExportAvailability();
    }
  }

  async function forgetProjectFolder() {
    if (!projectFolder || projectFolderBusy || exportBusy) return;
    projectFolderBusy = true;
    updateExportAvailability();
    try {
      await projectFolderTransaction('readwrite', (store) => store.delete('destination'));
      projectFolder = null;
      closeProjectExports();
      projectFolderMessage = '';
      showNotice('Project folder unlinked. Existing files were not changed.');
    } catch {
      projectFolderMessage = 'Could not unlink the remembered folder.';
      showNotice(projectFolderMessage);
    } finally {
      projectFolderBusy = false;
      if (host.isConnected) updateExportAvailability();
    }
  }

  function recordNotes(record) {
    return record?.version === 3 && Array.isArray(record.notes) ? record.notes : [];
  }

  function recordHasContent(record) {
    return Boolean(record?.operations?.length || recordNotes(record).length);
  }

  function validNoteCollection(record) {
    if (record.version !== 3) return record.notes === undefined && record.nextNoteNumber === undefined;
    if (!Array.isArray(record.notes) || record.notes.length > maxLayerNotes || !Number.isSafeInteger(record.nextNoteNumber) || record.nextNoteNumber < 1) return false;
    const ids = new Set(), numbers = new Set();
    for (const note of record.notes) {
      if (!note || typeof note.id !== 'string' || !/^[a-f0-9]{32}$/.test(note.id) || ids.has(note.id)
        || !Number.isSafeInteger(note.number) || note.number < 1 || note.number >= record.nextNoteNumber || numbers.has(note.number)
        || typeof note.layerId !== 'string' || typeof note.text !== 'string' || !note.text.trim() || note.text.length > 20000
        || typeof note.createdAt !== 'string' || !Number.isFinite(Date.parse(note.createdAt))
        || typeof note.updatedAt !== 'string' || !Number.isFinite(Date.parse(note.updatedAt))
        || !note.context || !['original', 'experiment'].includes(note.context.view)
        || !Number.isSafeInteger(note.context.historyCursor) || note.context.historyCursor < 0
        || !note.context.state || ![note.context.geometry?.x, note.context.geometry?.y, note.context.geometry?.width, note.context.geometry?.height,
          note.context.scroll?.x, note.context.scroll?.y].every(Number.isFinite)
        || note.context.geometry.width < 0 || note.context.geometry.height < 0) return false;
      ids.add(note.id); numbers.add(note.number);
    }
    return true;
  }

  function imageAssetReferences(operations, layerNotes = []) {
    return new Set([...operations.flatMap((operation) => [operation.before?.image?.assetId, operation.after?.image?.assetId]),
      ...layerNotes.map(note => note?.context?.state?.image?.assetId)].filter(Boolean));
  }

  function registerImageAsset(asset) {
    const existing = imageAssets.get(asset.id);
    if (existing) return existing;
    const entry = { ...asset, url: URL.createObjectURL(asset.blob) };
    imageAssets.set(asset.id, entry);
    return entry;
  }

  async function loadImageAssets(operations, layerNotes = []) {
    for (const id of imageAssetReferences(operations, layerNotes)) {
      if (imageAssets.has(id)) continue;
      const asset = await assetTransaction('readonly', (store) => store.get(id));
      if (!asset || !(asset.blob instanceof Blob) || asset.id !== id) throw new Error('Saved replacement image is unavailable');
      if (!host.isConnected) return;
      registerImageAsset(asset);
    }
  }

  function discardUnusedImages(operations) {
    const referenced = imageAssetReferences(operations, [...notes, ...(noteEditorState ? [noteEditorState.note] : [])]);
    // Other captures and imported drafts have independent histories. Never
    // dispose a binary that remains reachable from any saved experiment.
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(draftPrefix)) continue;
        const record = JSON.parse(localStorage.getItem(key));
        if (!Array.isArray(record?.operations)) return;
        for (const id of imageAssetReferences(record.operations, recordNotes(record))) referenced.add(id);
      }
    } catch { return; }
    for (const [id, asset] of imageAssets) {
      if (referenced.has(id)) continue;
      URL.revokeObjectURL(asset.url);
      imageAssets.delete(id);
      // Only reached after successfully saving/removing this draft. References in
      // its unapplied redo tail count as live, too.
      assetTransaction('readwrite', (store) => store.delete(id)).catch(() => {});
    }
  }

  function imageAssetMetadata(operations, layerNotes = []) {
    return [...imageAssetReferences(operations, layerNotes)].map((id) => {
      const { name, blob, width, height } = imageAssets.get(id);
      return { id, name, mimeType: blob.type, byteLength: blob.size, width, height };
    });
  }

  function assetAsDataURL(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  function updateExportAvailability() {
    const hasDraft = history.length > 0 || notes.length > 0 || unmatchedRecord !== null || Boolean(pendingCopyOperation());
    exportButton.disabled = !hasDraft || restoring || exportBusy || projectFolderBusy || !projectFolderReady || Boolean(cutout);
    exportButton.title = projectFolder ? `Export dated JSON to ${projectFolderPath()}` : 'Download dated JSON';
    downloadButton.hidden = !projectFolder;
    downloadButton.disabled = !hasDraft || restoring || exportBusy || projectFolderBusy || Boolean(cutout);
    projectExportSettings.hidden = !projectExportSupported;
    projectExportPath.hidden = !projectFolder;
    projectExportPath.textContent = projectFolderPath();
    projectExportPath.disabled = restoring || !projectFolderReady || exportBusy || projectFolderBusy;
    projectExportStatus.textContent = projectFolderMessage || (projectFolderBusy ? 'Selecting export folder…'
      : projectFolder ? '' : 'Export to Downloads unless a project folder is linked.');
    chooseProjectFolderButton.textContent = projectFolder ? 'Change folder' : 'Choose folder';
    chooseProjectFolderButton.disabled = restoring || !projectFolderReady || exportBusy || projectFolderBusy;
    forgetProjectFolderButton.hidden = !projectFolder;
    forgetProjectFolderButton.disabled = restoring || exportBusy || projectFolderBusy;
  }

  function experimentRecord() {
    const pending = pendingCopyOperation();
    const operations = pending ? [...history.slice(0, historyCursor), pending] : history;
    const cursor = pending ? operations.length : historyCursor;
    const changedLayers = [...new Set([...operations.map(({ layerId }) => layerId), ...notes.map(({ layerId }) => layerId)])]
      .map((id) => {
        const { identity, path, original } = layers.get(id);
        return { id, identity, path, original };
      });
    return {
      schema: 'devsigner.experiment',
      version: notes.length || nextNoteNumber > 1 ? 3 : 2,
      sourceUrl: pageUrl,
      viewport,
      updatedAt,
      ...(draftLabel ? { draftLabel } : {}),
      layerCount: layers.size,
      layers: changedLayers,
      historyCursor: cursor,
      operations,
      ...(notes.length || nextNoteNumber > 1 ? { notes, nextNoteNumber } : {}),
      assets: imageAssetMetadata(operations, notes),
    };
  }

  function setSaveStatus(message, warning = false) {
    saveStatus.textContent = warning ? '' : message;
    saveWarning.textContent = warning ? message : '';
  }

  function saveExperiment() {
    if (!canAutosave) return;
    try {
      if (localStorage.getItem(storageKey) !== lastStored) {
        canAutosave = false;
        setSaveStatus('Saved in another tab · This tab did not overwrite it', true);
        return;
      }
      updatedAt = new Date().toISOString();
      const record = experimentRecord();
      if (recordHasContent(record)) {
        const serialized = JSON.stringify(record);
        localStorage.setItem(storageKey, serialized);
        lastStored = serialized;
        setSaveStatus('Saved locally');
      } else {
        if (lastStored !== null) localStorage.removeItem(storageKey);
        lastStored = null;
        setSaveStatus('');
      }
      // A pending text edit can temporarily serialize a truncated redo tail
      // before it is committed. Keep assets reachable by the in-memory history.
      discardUnusedImages([...record.operations, ...history]);
      renderDrafts();
    } catch {
      setSaveStatus('Not saved · Keep this tab open', true);
    }
  }

  function validateExperiment(record) {
      const nullableString = (value) => value === null || typeof value === 'string';
      const validImage = (image, baseline) => image && nullableString(image.assetId)
        && nullableString(image.src) && nullableString(image.srcset) && nullableString(image.sizes)
        && Array.isArray(image.sources) && image.sources.length === baseline.sources.length
        && image.sources.every((source) => source && nullableString(source.srcset) && nullableString(source.sizes));
      const validState = (value, baseline) => value
        && (value.style === null || typeof value.style === 'string')
        && (value.html === null || typeof value.html === 'string')
        && (baseline.image ? validImage(value.image, baseline.image) : value.image === undefined);
      if (record?.schema !== 'devsigner.experiment' || ![1, 2, 3].includes(record.version)
        || record.sourceUrl !== pageUrl
        || record.viewport?.width !== viewport.width || record.viewport.height !== viewport.height
        || record.viewport.devicePixelRatio !== viewport.devicePixelRatio
        || !Array.isArray(record.layers) || !Array.isArray(record.operations) || !validNoteCollection(record)
        || !Number.isInteger(record.historyCursor)
        || record.historyCursor < 0 || record.historyCursor > record.operations.length) {
        throw new Error('unrecognised experiment');
      }
      const matched = new Set();
      // Version 1 did not record image attributes; its operations could only
      // change styles on an image layer. Retain that legacy behaviour on replay.
      const migrateState = (state, baseline) => record.version === 1 && baseline.image && state?.image === undefined
        ? { ...state, image: baseline.image } : state;
      for (const saved of record.layers) {
        const layer = layers.get(saved.id);
        if (!layer || layer.identity !== saved.identity || layer.path !== saved.path
          || !validState(migrateState(saved.original, layer.original), layer.original)
          || !sameState(layer.original, migrateState(saved.original, layer.original))) {
          throw new Error('saved layer no longer matches');
        }
        matched.add(saved.id);
      }
      for (const op of record.operations) {
        if (!op || !matched.has(op.layerId) || typeof op.type !== 'string') throw new Error('invalid operation');
        const baseline = layers.get(op.layerId).original;
        op.before = migrateState(op.before, baseline);
        op.after = migrateState(op.after, baseline);
        if (!validState(op.before, baseline) || !validState(op.after, baseline)) throw new Error('invalid operation');
      }
      for (const note of recordNotes(record)) {
        if (!matched.has(note.layerId) || !validState(note.context.state, layers.get(note.layerId).original)) throw new Error('invalid note anchor');
      }
  }

  function installExperiment(record) {
    for (const op of record.operations) history.push(op);
    historyCursor = record.historyCursor;
    notes.splice(0, notes.length, ...recordNotes(record));
    nextNoteNumber = record.version === 3 ? record.nextNoteNumber : 1;
    updatedAt = record.updatedAt;
    draftLabel = typeof record.draftLabel === 'string' ? record.draftLabel : draftLabel;
    applyHistory(historyCursor);
    renderNoteIndex();
    fitCapture();
  }

  async function restoreExperiment() {
    if (options.imported) {
      const imported = options.imported;
      delete options.imported;
      await restoreImportedExperiment(imported);
      return;
    }
    try {
      lastStored = localStorage.getItem(storageKey);
    } catch {
      canAutosave = false;
      setSaveStatus('Storage unavailable', true);
      return;
    }
    if (lastStored === null) return;
    try {
      const record = JSON.parse(lastStored);
      validateExperiment(record);
      await loadImageAssets(record.operations, recordNotes(record));
      if (!host.isConnected) return;
      installExperiment(record);
      setSaveStatus('Saved locally');
    } catch (error) {
      canAutosave = false;
      unmatchedRecord = lastStored;
      setSaveStatus(error?.message === 'Saved replacement image is unavailable'
        ? 'Saved replacement image is missing · Not overwritten'
        : 'Saved experiment doesn’t match · Not overwritten', true);
      updateControls();
    }
  }

  function randomDraftId() {
    return [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  async function prepareImportedExperiment(file) {
    if (file.size > 128 * 1024 * 1024) throw new Error('This experiment file exceeds 128 MB.');
    let record;
    try { record = JSON.parse(await file.text()); } catch { throw new Error('Choose a valid Devsigner JSON export.'); }
    if (record?.schema !== 'devsigner.experiment' || ![1, 2, 3].includes(record.version)
      || !validCapture(record.viewport) || !Array.isArray(record.layers) || !Array.isArray(record.operations)
      || !validNoteCollection(record) || !recordHasContent(record) || !Number.isInteger(record.historyCursor)
      || record.historyCursor < 0 || record.historyCursor > record.operations.length
      || record.operations.some((op) => !op || typeof op.layerId !== 'string' || !op.before || !op.after)) {
      throw new Error('This JSON is not a supported Devsigner experiment.');
    }
    if (record.sourceUrl !== pageUrl) throw new Error(`Open the original page before importing: ${String(record.sourceUrl).slice(0, 180)}`);
    if (record.viewport.devicePixelRatio !== devicePixelRatio) throw new Error(`This file was captured at pixel ratio ${record.viewport.devicePixelRatio}. Return to its browser zoom or display first.`);
    const references = imageAssetReferences(record.operations, recordNotes(record));
    const exportedAssets = record.assets || [];
    if (!Array.isArray(exportedAssets) || references.size !== exportedAssets.length) throw new Error('The export is missing replacement image data.');
    const assetMap = new Map();
    const assets = [];
    for (const asset of exportedAssets) {
      if (!asset || !references.has(asset.id) || assetMap.has(asset.id) || typeof asset.name !== 'string'
        || !['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif', 'image/bmp'].includes(asset.mimeType)
        || typeof asset.dataUrl !== 'string' || !asset.dataUrl.startsWith(`data:${asset.mimeType};base64,`)
        || !Number.isInteger(asset.byteLength) || asset.byteLength <= 0) throw new Error('The export has invalid or missing image data.');
      let bytes;
      try { bytes = Uint8Array.from(atob(asset.dataUrl.slice(asset.dataUrl.indexOf(',') + 1)), (c) => c.charCodeAt(0)); }
      catch { throw new Error('The export has invalid image data.'); }
      if (bytes.byteLength !== asset.byteLength) throw new Error('A replacement image has an incorrect byte length.');
      const blob = new Blob([bytes], { type: asset.mimeType });
      const url = URL.createObjectURL(blob);
      try {
        const probe = new Image(); probe.src = url; await probe.decode();
        if (!probe.naturalWidth || !probe.naturalHeight || probe.naturalWidth !== asset.width || probe.naturalHeight !== asset.height) throw new Error('A replacement image has incorrect dimensions.');
      } catch { throw new Error('A replacement image could not be verified.'); }
      finally { URL.revokeObjectURL(url); }
      const id = randomDraftId();
      assetMap.set(asset.id, id);
      assets.push({ id, name: asset.name, blob, width: asset.width, height: asset.height });
    }
    const remapState = (state) => {
      if (state?.image?.assetId) {
        const id = assetMap.get(state.image.assetId);
        if (!id) throw new Error('A referenced replacement image is missing.');
        state.image.assetId = id;
      }
    };
    for (const layer of record.layers) remapState(layer.original);
    for (const op of record.operations) { remapState(op.before); remapState(op.after); }
    for (const note of recordNotes(record)) remapState(note.context.state);
    record.assets = assets.map(({ id, name, blob, width, height }) => ({ id, name, mimeType: blob.type, byteLength: blob.size, width, height }));
    const label = `Imported · ${file.name.replace(/\.json$/i, '').slice(0, 100)}`;
    record.draftLabel = label;
    return { record, assets, label };
  }

  async function restoreImportedExperiment(imported) {
    let storedAssets = false;
    try {
      const { record, assets } = imported;
      validateExperiment(record);
      if (assets.length) {
        await assetTransaction('readwrite', (store) => {
          let request;
          for (const asset of assets) request = store.add(asset);
          return request;
        });
        storedAssets = true;
      }
      if (!host.isConnected) throw new Error('Import cancelled.');
      await loadImageAssets(record.operations, recordNotes(record));
      if (!host.isConnected) throw new Error('Import cancelled.');
      installExperiment(record);
      // Commit only after validating and replaying the correct capture. Each
      // import has its own key and fresh asset IDs; existing drafts are intact.
      if (localStorage.getItem(storageKey) !== null) throw new Error('Import destination already exists.');
      updatedAt = new Date().toISOString();
      const serialized = JSON.stringify(experimentRecord());
      localStorage.setItem(storageKey, serialized);
      lastStored = serialized;
      setSaveStatus('Saved locally');
      setDraftMessage('Imported as a separate experiment.');
    } catch {
      canAutosave = false;
      if (host.isConnected) {
        try { resetAllLayers(); } catch {}
        history.splice(0); historyCursor = 0; notes.splice(0); nextNoteNumber = 1;
        renderNoteIndex();
        setSaveStatus('Import not saved · The original JSON is unchanged', true);
        setDraftMessage('Could not open this capture safely. The original JSON and other drafts remain intact. Use current viewport to return.', true);
        updateSelection();
      }
      for (const asset of imported.assets) {
        const registered = imageAssets.get(asset.id);
        if (registered) URL.revokeObjectURL(registered.url);
        imageAssets.delete(asset.id);
        if (storedAssets && lastStored === null) await assetTransaction('readwrite', (store) => store.delete(asset.id)).catch(() => {});
      }
    }
  }

  async function importExperiment(file) {
    if (!file || draftBusy || !canSwitchDraft()) return;
    draftBusy = true;
    setDraftMessage('Checking JSON and replacement images…');
    renderDrafts();
    try {
      const imported = await prepareImportedExperiment(file);
      if (!host.isConnected || !canSwitchDraft()) return;
      const storageKey = `${draftPrefix}imported:${randomDraftId()}:${pageUrl}`;
      exitDevsigner();
      launchDevsigner({ viewport: imported.record.viewport, storageKey, imported, showDrafts: true, cutoutServiceOrigin });
    } catch (error) {
      if (host.isConnected) setDraftMessage(error.message || 'Could not read this experiment.', true);
    } finally {
      draftBusy = false;
      if (host.isConnected) renderDrafts();
    }
  }

  async function serializeExperimentExport(record, rawSavedRecord, blobs) {
    let exportingUnmatched = !recordHasContent(record) && rawSavedRecord !== null;
    let warning = '';
    if (exportingUnmatched) {
      // A baseline mismatch need not make the stored image files inaccessible.
      // Preserve the raw saved record if its shape or assets can't be recovered.
      try {
        const saved = JSON.parse(rawSavedRecord);
        if ([2, 3].includes(saved.version) && Array.isArray(saved.operations) && imageAssetReferences(saved.operations, recordNotes(saved)).size) {
          await loadImageAssets(saved.operations, recordNotes(saved));
          record = { ...saved, assets: imageAssetMetadata(saved.operations, recordNotes(saved)) };
          blobs = new Map(record.assets.map(({ id }) => [id, imageAssets.get(id).blob]));
          exportingUnmatched = false;
        }
      } catch {
        warning = 'Unavailable image files are not included.';
      }
    }
    record.updatedAt ??= new Date().toISOString();
    // Keep binary data out of localStorage; include it only in the explicit
    // export so the implementation handoff is not dependent on a blob URL.
    if (record.assets.length) {
      try {
        record.assets = await Promise.all(record.assets.map(async (asset) => ({
          ...asset, dataUrl: await assetAsDataURL(blobs.get(asset.id)),
        })));
      } catch {
        throw new Error('Could not export the replacement images. The local draft is unchanged.');
      }
    }
    return { text: exportingUnmatched ? rawSavedRecord : JSON.stringify(record, null, 2) + '\n', warning };
  }

  function datedExportFilename(date) {
    const pad = (value, width = 2) => String(value).padStart(width, '0');
    const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}-${pad(date.getMilliseconds(), 3)}`;
    const label = document.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
    const nonce = [...crypto.getRandomValues(new Uint8Array(8))].map((byte) => pad(byte.toString(16))).join('');
    return `devsigner-${stamp}-${label || 'experiment'}-${nonce}.json`;
  }

  function downloadExperiment(text, filename) {
    downloadExportBlob(new Blob([text], { type: 'application/json' }), filename);
  }

  function downloadExportBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function ensureProjectFolderPermission(handle) {
    const options = { mode: 'readwrite' };
    if (await handle.queryPermission(options) === 'granted') return true;
    return await handle.requestPermission(options) === 'granted';
  }

  async function writeDatedExport(directory, text, date) {
    // Check for an existing name and generate a new random suffix on collision.
    // Never intentionally open an existing export for writing.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const filename = datedExportFilename(date);
      try {
        await directory.getFileHandle(filename);
        continue;
      } catch (error) {
        if (error?.name === 'TypeMismatchError') continue;
        if (error?.name !== 'NotFoundError') throw error;
      }
      const file = await directory.getFileHandle(filename, { create: true });
      let writer;
      try {
        writer = await file.createWritable();
        await writer.write(text);
        await writer.close();
        return filename;
      } catch (error) {
        await writer?.abort().catch(() => {});
        // Only this newly created, uniquely named output may be removed.
        try {
          if (await file.isSameEntry(await directory.getFileHandle(filename))) await directory.removeEntry(filename);
        } catch {}
        throw error;
      }
    }
    throw new Error('Could not choose a unique export filename');
  }

  async function exportExperiment({ download = false } = {}) {
    if (exportBusy || projectFolderBusy || restoring || !projectFolderReady || cutout || !canLeaveNote()) return;
    finishImageFilter();
    finishFontDraft();
    const record = structuredClone(experimentRecord());
    const rawSavedRecord = unmatchedRecord;
    if (!recordHasContent(record) && rawSavedRecord === null) return;
    const blobs = new Map(record.assets.map(({ id }) => [id, imageAssets.get(id).blob]));
    const destination = download ? null : projectFolder;
    const date = new Date();
    exportBusy = true;
    projectFolderMessage = '';
    updateExportAvailability();
    try {
      // Re-authorize before encoding potentially large images, while the
      // original Export button gesture can still satisfy Chrome's prompt.
      if (destination && !await ensureProjectFolderPermission(destination.handle)) {
        throw new Error('Project folder permission was not granted. Use Download or choose the folder again.');
      }
      const { text, warning } = await serializeExperimentExport(record, rawSavedRecord, blobs);
      if (destination) {
        const filename = await writeDatedExport(destination.handle, text, date);
        showNotice(`Saved JSON to ${destination.projectName}/.devsigner/exports/${filename}${warning ? ` · ${warning}` : ''}`, 8000, viewExportsAction);
        if (!projectExportDrawer.hidden) refreshProjectExports();
      } else {
        downloadExperiment(text, datedExportFilename(date));
        if (warning) showNotice(warning, 5000);
      }
    } catch (error) {
      const message = error?.message?.startsWith('Project folder permission') || error?.message?.startsWith('Could not export the replacement')
        ? error.message : destination ? 'Could not save to the project folder. Use Download or choose the folder again.' : 'Could not export JSON. The local draft is unchanged.';
      if (destination) projectFolderMessage = message;
      showNotice(message, 5000);
    } finally {
      exportBusy = false;
      if (host.isConnected) updateExportAvailability();
    }
  }

  function resetAllLayers() {
    for (const layer of layers.values()) applyState(layer.element, layer.original);
  }

  function applyHistory(count) {
    cancelCutout('', { update: false });
    finishImageFilter(true);
    finishFontDraft(true);
    leaveCrop();
    cssValueDirty = false;
    closeCssSuggestions();
    resetAllLayers();
    for (let index = 0; index < count; index += 1) {
      const operation = history[index];
      const layer = layers.get(operation.layerId);
      if (layer) applyState(layer.element, operation.after);
    }
    updateSelection();
    updateControls();
  }

  function commitOperation(element, before, type) {
    // A provisional material must never accidentally become part of another
    // edit's before/after state. Keep clears the transaction before committing.
    if (cutout) { cancelCutout('', { update: false }); return; }
    const after = snapshotState(element);
    if (sameState(before, after)) return;
    history.splice(historyCursor);
    history.push({ layerId: element.dataset.devsignerLayer, type, before, after });
    historyCursor = history.length;
    saveExperiment();
    updateControls();
  }

  function numericStyle(value, fallback = 0) {
    const number = Number.parseFloat(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function updateUiVisibility() {
    topbar.hidden = !toolbarVisible;
    inspector.hidden = !controlsVisible;
    selectionBox.hidden = !controlsVisible;
    frameDocument?.documentElement.toggleAttribute('data-devsigner-controls-hidden', !controlsVisible);
    toggleControlsButton.textContent = controlsVisible ? 'Hide controls' : 'Show controls';
    toggleControlsButton.setAttribute('aria-expanded', String(controlsVisible));
    const anyHidden = !toolbarVisible || !controlsVisible;
    uiRecovery.hidden = !anyHidden;
    uiRecovery.classList.toggle('reveal-toolbar', !toolbarVisible);
    uiExitButton.hidden = toolbarVisible;
    uiRevealButton.textContent = !toolbarVisible && !controlsVisible
      ? 'Show UI'
      : !toolbarVisible
        ? 'Show toolbar'
        : 'Show controls';
  }

  function setUiVisibility({toolbar = toolbarVisible, controls = controlsVisible} = {}) {
    cancelExitHold();
    hideExitHint();
    toolbarVisible = toolbar;
    controlsVisible = controls;
    if (!controlsVisible) {
      cancelCutout('', { update: false });
      finishImageFilter();
      finishFontDraft();
      leaveCrop();
      clearHover();
      clearGuides();
      closeCssSuggestions();
      updateSelection();
    }
    updateUiVisibility();
    updateNoteControls();
    if (toolbarVisible) clampFloatingPanel(topbar, toolbarAnchor);
  }

  function panelTravel(rect) {
    return {
      x: Math.max(0, innerWidth - rect.width - panelInset * 2),
      y: Math.max(0, innerHeight - rect.height - panelInset * 2),
    };
  }

  function keepInRange(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function rememberToolbarPosition() {
    const rect = topbar.getBoundingClientRect();
    const travel = panelTravel(rect);
    toolbarAnchor = {
      x: travel.x ? keepInRange((rect.left - panelInset) / travel.x, 0, 1) : toolbarAnchor?.x ?? 0.5,
      y: travel.y ? keepInRange((rect.top - panelInset) / travel.y, 0, 1) : toolbarAnchor?.y ?? 0,
    };
  }

  function clampFloatingPanel(panel, anchor = null) {
    if (panel.hidden || !panel.style.left || !panel.style.top) return;
    const rect = panel.getBoundingClientRect();
    const travel = panelTravel(rect);
    const left = anchor ? panelInset + travel.x * anchor.x : keepInRange(rect.left, panelInset, panelInset + travel.x);
    const top = anchor ? panelInset + travel.y * anchor.y : keepInRange(rect.top, panelInset, panelInset + travel.y);
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
  }

  function makeFloatingPanelDraggable(panel, handle, onDrop) {
    let panelDrag = null;

    function movePanel(event) {
      if (!panelDrag || event.pointerId !== panelDrag.pointerId) return;
      if (!panelDrag.moved) {
        if (event.clientX === panelDrag.startX && event.clientY === panelDrag.startY) return;
        panelDrag.moved = true;
      }
      const travel = panelTravel(panel.getBoundingClientRect());
      const left = keepInRange(event.clientX - panelDrag.offsetX, panelInset, panelInset + travel.x);
      const top = keepInRange(event.clientY - panelDrag.offsetY, panelInset, panelInset + travel.y);
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
      panel.style.transform = 'none';
      panel.style.left = `${left}px`;
      panel.style.top = `${top}px`;
      positionExitHint();
    }

    function finishPanelDrag(event) {
      if (!panelDrag || event.pointerId !== panelDrag.pointerId) return;
      const moved = panelDrag.moved;
      panelDrag = null;
      if (handle.hasPointerCapture?.(event.pointerId)) handle.releasePointerCapture(event.pointerId);
      if (moved) onDrop?.();
    }

    handle.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || event.target.closest?.('button,input,select,textarea,option')) return;
      const rect = panel.getBoundingClientRect();
      panelDrag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
        offsetX: event.clientX - rect.left,
        offsetY: event.clientY - rect.top,
      };
      handle.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    });
    handle.addEventListener('pointermove', movePanel);
    handle.addEventListener('pointerup', finishPanelDrag);
    handle.addEventListener('pointercancel', finishPanelDrag);
  }

  function bindInspectorResize() {
    const grip = root.querySelector('.inspector-resize');
    let start;
    const reset = () => {
      inspector.style.width = '';
      inspector.style.height = '';
      clampFloatingPanel(inspector);
    };
    function setSize(width, height) {
      const { left, top } = inspector.getBoundingClientRect();
      const maxWidth = innerWidth - left - panelInset;
      const maxHeight = innerHeight - top - panelInset;
      inspector.style.width = `${keepInRange(width, Math.min(300, maxWidth), maxWidth)}px`;
      inspector.style.height = `${keepInRange(height, Math.min(160, maxHeight), maxHeight)}px`;
    }
    grip.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      const { width, height } = inspector.getBoundingClientRect();
      start = { width, height, x: event.clientX, y: event.clientY, id: event.pointerId };
      grip.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    grip.addEventListener('pointermove', event => {
      if (start?.id !== event.pointerId) return;
      setSize(start.width + event.clientX - start.x, start.height + event.clientY - start.y);
    });
    grip.addEventListener('lostpointercapture', () => { start = null; });
    grip.addEventListener('dblclick', reset);
    grip.addEventListener('keydown', event => {
      const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
      const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
      if (!dx && !dy && event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!dx && !dy) return reset();
      const { width, height } = inspector.getBoundingClientRect();
      setSize(width + dx * 10, height + dy * 10);
    });
  }

  function updateCssDeclarations() {
    const previousScroll = cssDeclarations.scrollTop;
    cssDeclarations.replaceChildren();
    declarationsToggle.hidden = true;
    if (!selected) return;
    const properties = Array.from({ length: selected.style.length }, (_, index) => selected.style.item(index)).reverse();
    // Display the most recently changed declarations first, without changing
    // their CSSOM order (which can affect the cascade) or the replay history.
    const remaining = new Set(properties);
    const ordered = [];
    if (viewMode === 'experiment' && remaining.size) {
      const before = frameDocument.createElement('div').style;
      const after = frameDocument.createElement('div').style;
      const layerId = selected.dataset.devsignerLayer;
      for (let index = historyCursor - 1; index >= 0 && remaining.size; index -= 1) {
        const operation = history[index];
        if (operation.layerId !== layerId || operation.before.style === operation.after.style) continue;
        before.cssText = operation.before.style || '';
        after.cssText = operation.after.style || '';
        for (const property of remaining) {
          if (before.getPropertyValue(property) === after.getPropertyValue(property)
            && before.getPropertyPriority(property) === after.getPropertyPriority(property)) continue;
          ordered.push(property);
          remaining.delete(property);
        }
      }
    }
    ordered.push(...remaining);
    declarationsToggle.hidden = ordered.length === 0;
    declarationsToggle.textContent = `Declarations (${ordered.length})`;
    for (const property of ordered) {
      const row = document.createElement('div');
      row.className = 'css-declaration';
      const declaration = document.createElement('code');
      const priority = selected.style.getPropertyPriority(property);
      declaration.textContent = `${property}: ${selected.style.getPropertyValue(property)}${priority ? ' !important' : ''};`;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.dataset.cssRemove = property;
      remove.textContent = 'Remove';
      remove.disabled = viewMode !== 'experiment';
      row.append(declaration, remove);
      cssDeclarations.append(row);
    }
    cssDeclarations.scrollTop = previousScroll;
  }

  // CSSOM provides the actual property names and computed values, but not a
  // public API for enumerating every possible value. These are useful keyword
  // choices and editable examples; the capture's CSS engine filters them.
  const cssValueGroups = [
    ['box-sizing', ['border-box', 'content-box']],
    ['display', ['block', 'inline', 'inline-block', 'flex', 'inline-flex', 'grid', 'inline-grid', 'contents', 'flow-root', 'list-item', 'none', 'table', 'table-cell']],
    ['position', ['static', 'relative', 'absolute', 'fixed', 'sticky']],
    ['visibility', ['visible', 'hidden', 'collapse']],
    ['overflow overflow-x overflow-y', ['visible', 'hidden', 'clip', 'scroll', 'auto']],
    ['object-fit', ['contain', 'cover', 'fill', 'none', 'scale-down']],
    ['object-position background-position', ['center', 'top', 'bottom', 'left', 'right', '50% 50%', '0% 0%', '100% 100%']],
    ['object-view-box', ['none', 'inset(10%)', 'inset(25%)']],
    ['filter backdrop-filter', ['none', 'grayscale(100%)', 'brightness(100%)', 'contrast(100%)', 'saturate(100%)', 'blur(0px)', 'hue-rotate(0deg)', 'sepia(0%)', 'invert(0%)', 'opacity(100%)', 'drop-shadow(0 0 0 transparent)']],
    ['flex-direction', ['row', 'row-reverse', 'column', 'column-reverse']],
    ['flex-wrap', ['nowrap', 'wrap', 'wrap-reverse']],
    ['flex flex-grow flex-shrink flex-basis', ['none', 'auto', '0', '1', '0 1 auto', '1 1 0%', '100%']],
    ['align-items align-self align-content justify-items justify-self justify-content place-items place-content place-self', ['auto', 'normal', 'stretch', 'start', 'end', 'center', 'flex-start', 'flex-end', 'left', 'right', 'baseline', 'first baseline', 'last baseline', 'space-between', 'space-around', 'space-evenly']],
    ['grid-template-columns grid-template-rows grid-auto-columns grid-auto-rows', ['none', 'auto', '1fr', 'min-content', 'max-content', 'subgrid', 'repeat(2, 1fr)']],
    ['grid-auto-flow', ['row', 'column', 'dense', 'row dense', 'column dense']],
    ['font-family', ['system-ui', 'sans-serif', 'serif', 'monospace', 'cursive', 'fantasy']],
    ['font-style', ['normal', 'italic', 'oblique']],
    ['font-weight', ['normal', 'bold', 'bolder', 'lighter', '100', '200', '300', '400', '500', '600', '700', '800', '900']],
    ['font-size', ['small', 'medium', 'large', 'smaller', 'larger', '12px', '16px', '1rem', '1em']],
    ['line-height letter-spacing word-spacing', ['normal', '0', '1', '1.5', '1px', '1em']],
    ['text-align text-align-last', ['start', 'end', 'left', 'right', 'center', 'justify', 'auto']],
    ['text-transform', ['none', 'capitalize', 'uppercase', 'lowercase', 'full-width', 'full-size-kana']],
    ['text-decoration text-decoration-line', ['none', 'underline', 'overline', 'line-through']],
    ['text-decoration-style', ['solid', 'double', 'dotted', 'dashed', 'wavy']],
    ['white-space', ['normal', 'nowrap', 'pre', 'pre-wrap', 'pre-line', 'break-spaces']],
    ['word-break overflow-wrap', ['normal', 'break-all', 'keep-all', 'break-word', 'anywhere']],
    ['text-overflow', ['clip', 'ellipsis']],
    ['background-size', ['auto', 'cover', 'contain', '100% 100%']],
    ['background-repeat', ['repeat', 'repeat-x', 'repeat-y', 'no-repeat', 'space', 'round']],
    ['background-attachment', ['scroll', 'fixed', 'local']],
    ['background-clip background-origin', ['border-box', 'padding-box', 'content-box', 'text']],
    ['border-style border-top-style border-right-style border-bottom-style border-left-style outline-style', ['none', 'hidden', 'solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'inset', 'outset']],
    ['border-width outline-width', ['thin', 'medium', 'thick', '0', '1px', '2px']],
    ['border-radius border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius', ['0', '2px', '4px', '8px', '50%']],
    ['color background-color border-color outline-color fill stroke', ['transparent', 'currentcolor', 'black', 'white', '#000000', '#ffffff']],
    ['width height min-width max-width min-height max-height inline-size block-size', ['auto', 'none', '0', '100%', '100vw', '100vh', 'min-content', 'max-content', 'fit-content']],
    ['margin margin-top margin-left margin-right margin-bottom padding padding-top padding-right padding-bottom padding-left gap row-gap column-gap inset top right bottom left', ['auto', 'normal', '0', '4px', '8px', '16px', '1rem', '100%']],
    ['opacity', ['0', '0.25', '0.5', '0.75', '1']],
    ['z-index order', ['auto', '-1', '0', '1']],
    ['cursor', ['auto', 'default', 'pointer', 'text', 'move', 'grab', 'grabbing', 'crosshair', 'not-allowed', 'none']],
    ['pointer-events', ['auto', 'none']],
    ['transform translate rotate scale', ['none', '0', '1', '0deg', '0px', 'translate(0px)', 'rotate(0deg)', 'scale(1)']],
    ['mix-blend-mode background-blend-mode', ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity']],
    ['box-shadow text-shadow', ['none', '0 0 0 transparent', '0 4px 12px rgb(0 0 0 / 15%)']],
    ['aspect-ratio', ['auto', '1 / 1', '4 / 3', '16 / 9']],
    ['vertical-align', ['baseline', 'top', 'middle', 'bottom', 'text-top', 'text-bottom', 'sub', 'super']],
  ];
  const cssValueCatalog = new Map(cssValueGroups.flatMap(([properties, values]) => properties.split(' ').map((property) => [property, values])));
  const cssShorthands = ['animation', 'background', 'border', 'border-top', 'border-right', 'border-bottom', 'border-left', 'font', 'grid', 'outline', 'transition'];
  const cssWideValues = ['inherit', 'initial', 'revert', 'revert-layer', 'revert-rule', 'unset'];
  const cssFallbackValues = [...new Set(cssValueGroups.flatMap(([, values]) => values))];

  function cssPropertyName() {
    const property = cssPropertyInput.value.trim();
    return property.startsWith('--') ? property : property.toLowerCase();
  }

  function computedCssStyle() {
    return selected?.isConnected ? frame.contentWindow.getComputedStyle(selected) : null;
  }

  function syncCssComputedValue(force = false) {
    const property = cssPropertyName();
    cssValueInput.placeholder = pixelProperty(property) ? 'value (px)' : 'value';
    if (force || cssContextLayer !== selected || cssContextProperty !== property) {
      cssContextLayer = selected;
      cssContextProperty = property;
      cssValueDirty = false;
    }
    if (!cssValueDirty) cssValueInput.value = computedCssStyle()?.getPropertyValue(property).trim() || '';
  }

  function cssMatchingOptions(values, query) {
    const needle = query.trim().toLowerCase();
    if (!needle) return values;
    const prefix = [], other = [];
    for (const value of values) {
      const normalized = value.toLowerCase();
      if (normalized.startsWith(needle)) prefix.push(value);
      else if (normalized.includes(needle)) other.push(value);
    }
    return [...prefix, ...other];
  }

  function cssSuggestionOptions(input) {
    const style = computedCssStyle();
    if (!style) return [];
    const css = frame.contentWindow.CSS;
    if (input === cssPropertyInput) {
      const computedNames = Array.from({ length: style.length }, (_, index) => style.item(index));
      const names = [...new Set([...computedNames, ...cssValueCatalog.keys(), ...cssShorthands])]
        .filter((name) => name.startsWith('--') || css.supports(name, 'initial'))
        .sort((a, b) => Number(a.startsWith('-')) - Number(b.startsWith('-')) || a.localeCompare(b));
      return cssMatchingOptions(names, input.value).map((value) => ({ value, detail: style.getPropertyValue(value).trim() }));
    }
    const property = cssPropertyName();
    if (!property || !css.supports(property, 'initial')) return [];
    const examples = property.startsWith('--') ? [] : (cssValueCatalog.get(property) || cssFallbackValues);
    const values = [...new Set([...examples, ...cssWideValues])].filter((value) => css.supports(property, value));
    return cssMatchingOptions(values, input.value).map((value) => ({ value, detail: '' }));
  }

  function closeCssSuggestions() {
    for (const input of [cssPropertyInput, cssValueInput]) {
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }
    cssSuggestions.hidden = true;
    cssSuggestions.replaceChildren();
    cssSuggestionInput = null;
    cssSuggestionItems = [];
    cssSuggestionIndex = -1;
  }

  function showCssSuggestions(input) {
    closeCssSuggestions();
    if (input.disabled || !selected || !controlsVisible || restoring) return;
    const items = cssSuggestionOptions(input);
    if (!items.length) return;
    cssSuggestionInput = input;
    cssSuggestionItems = items;
    cssSuggestions.setAttribute('aria-label', input === cssPropertyInput ? 'CSS property suggestions' : 'CSS value suggestions');
    const fragment = document.createDocumentFragment();
    items.forEach(({ value, detail }, index) => {
      const option = document.createElement('div');
      option.id = `devsigner-css-option-${index}`;
      option.className = 'css-suggestion';
      option.dataset.cssSuggestion = String(index);
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');
      const name = document.createElement('span');
      name.className = 'css-suggestion-name';
      name.textContent = value;
      option.append(name);
      if (detail) {
        const computed = document.createElement('span');
        computed.className = 'css-suggestion-computed';
        computed.textContent = detail;
        computed.title = detail;
        option.append(computed);
      }
      fragment.append(option);
    });
    cssSuggestions.append(fragment);
    cssSuggestions.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  function highlightCssSuggestion(index) {
    if (!cssSuggestionItems.length) return;
    if (cssSuggestionIndex >= 0) cssSuggestions.children[cssSuggestionIndex].setAttribute('aria-selected', 'false');
    cssSuggestionIndex = (index + cssSuggestionItems.length) % cssSuggestionItems.length;
    const option = cssSuggestions.children[cssSuggestionIndex];
    option.setAttribute('aria-selected', 'true');
    cssSuggestionInput.setAttribute('aria-activedescendant', option.id);
    option.scrollIntoView({ block: 'nearest' });
  }

  function chooseCssSuggestion(index) {
    const item = cssSuggestionItems[index];
    const input = cssSuggestionInput;
    if (!item || !input) return;
    input.value = item.value;
    closeCssSuggestions();
    cssError.textContent = '';
    if (input === cssPropertyInput) {
      syncCssComputedValue(true);
      if (!cssValueInput.disabled) {
        cssValueInput.focus();
        cssValueInput.select();
      }
    } else {
      cssValueDirty = true;
      cssValueInput.focus();
    }
  }

  function readComputedCssValue() {
    cssError.textContent = '';
    if (!selected) {
      cssError.textContent = 'Select a layer first.';
      return;
    }
    const property = cssPropertyName();
    if (!property) {
      cssError.textContent = 'Enter a CSS property.';
      return;
    }
    const value = computedCssStyle()?.getPropertyValue(property).trim();
    if (!value) {
      cssError.textContent = `No computed value found for ${property}.`;
      return;
    }
    syncCssComputedValue(true);
    closeCssSuggestions();
  }

  function pixelProperty(property) {
    return /^(?:(?:min-|max-)?(?:width|height|inline-size|block-size)|top|right|bottom|left|inset(?:-(?:block|inline)(?:-(?:start|end))?)?|(?:margin|padding)(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?|(?:row-|column-)?gap|font-size|letter-spacing|word-spacing|text-indent|(?:border(?:-(?:top|right|bottom|left))?|outline)-width|border(?:-(?:top|bottom)-(?:left|right))?-radius|outline-offset|perspective|flex-basis)$/.test(property);
  }

  function pixelValue(value) {
    return /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value) ? `${value}px` : value;
  }

  function applyCssDeclaration(event) {
    event?.preventDefault();
    closeCssSuggestions();
    cssError.textContent = '';
    if (!selected || viewMode !== 'experiment') {
      cssError.textContent = 'Select a layer in Experiment first.';
      return;
    }
    const property = cssPropertyName();
    const raw = cssValueInput.value.trim();
    const value = pixelProperty(property) ? pixelValue(raw) : raw;
    if (!property || !value) {
      cssError.textContent = 'Enter both a property and value.';
      return;
    }
    const validName = property.startsWith('--') || /^-?[a-z][a-z0-9-]*$/.test(property);
    const validValue = property.startsWith('--') || frame.contentWindow.CSS.supports(property, value);
    if (!validName || !validValue) {
      cssError.textContent = `Invalid declaration: ${property}: ${value}`;
      return;
    }
    finishTextEdit();
    const before = snapshotState(selected);
    selected.style.setProperty(property, value);
    commitOperation(selected, before, 'set-css-property');
    cssPropertyInput.value = property;
    syncCssComputedValue(true);
    updateSelection();
    showNotice(`${property} applied to the selected layer.`);
  }

  function removeCssDeclaration(property) {
    if (!selected || viewMode !== 'experiment' || !property) return;
    finishTextEdit();
    const before = snapshotState(selected);
    selected.style.removeProperty(property);
    commitOperation(selected, before, 'remove-css-property');
    if (cssPropertyName() === property) syncCssComputedValue(true);
    updateSelection();
    showNotice(`${property} removed from the selected layer.`);
  }

  // Split computed CSS values without breaking nested functions (e.g. drop-shadow).
  function cssComponents(value) {
    const parts = [];
    let depth = 0, quote = '', start = 0;
    for (let i = 0; i < value.length; i++) {
      const char = value[i];
      if (char === '\\') { i++; continue; }
      if (quote) { if (char === quote) quote = ''; continue; }
      if (char === '"' || char === "'") { quote = char; continue; }
      if (char === '(') depth++;
      else if (char === ')') depth--;
      else if (!depth && /\s/.test(char)) {
        if (start < i) parts.push(value.slice(start, i));
        start = i + 1;
      }
    }
    if (start < value.length) parts.push(value.slice(start));
    return parts;
  }

  const imageFilterDefaults = { grayscale: 0, brightness: 100, contrast: 100 };
  function filterParts(value) {
    return !value || value === 'none' ? [] : cssComponents(value);
  }

  function filterAmount(parts, name) {
    if (name === 'grayscale') {
      const amounts = parts.filter((p) => p.startsWith('grayscale(')).map((p) => {
        const value = p.slice(10, -1);
        return keepInRange(numericStyle(value, 1) / (value.endsWith('%') ? 100 : 1), 0, 1);
      });
      return 100 * (1 - amounts.reduce((remaining, amount) => remaining * (1 - amount), 1));
    }
    const part = parts.findLast((p) => p.startsWith(`${name}(`));
    if (!part) return imageFilterDefaults[name];
    const amount = part.slice(name.length + 1, -1);
    return numericStyle(amount, 1) * (amount.endsWith('%') ? 1 : 100);
  }

  function filterValue(parts, name, amount) {
    const next = [...parts];
    const match = next.findLastIndex((p) => p.startsWith(`${name}(`));
    const value = `${name}(${amount / 100})`;
    if (name === 'grayscale') {
      // Preserve the position of the last grayscale operation and all other
      // filters; switching off removes every grayscale function.
      if (match < 0 && amount) next.push(value);
      else return next.flatMap((p, i) => p.startsWith('grayscale(') ? (i === match && amount ? [value] : []) : [p]).join(' ') || 'none';
    } else if (match >= 0) next[match] = value;
    else if (amount !== imageFilterDefaults[name]) next.push(value);
    return next.join(' ') || 'none';
  }

  function syncImageFilters(style) {
    const parts = filterParts(style.filter);
    const gray = filterAmount(parts, 'grayscale');
    imageGrayscale.checked = gray >= 100;
    imageGrayscale.indeterminate = gray > 0 && gray < 100;
    for (const [input, name] of [[imageBrightness, 'brightness'], [imageContrast, 'contrast']]) {
      const value = Math.round(filterAmount(parts, name));
      if (filterDraft?.input !== input) {
        input.max = String(Math.max(200, value));
        input.value = String(value);
      }
      root.querySelector(`.image-${name}-value`).textContent = `${input.value}%`;
      input.setAttribute('aria-valuetext', `${input.value}%`);
    }
  }

  function setImageFilter(element, value) {
    const before = frame.contentWindow.getComputedStyle(element).filter;
    element.style.setProperty('filter', value, element.style.getPropertyPriority('filter'));
    // Author CSS may contain !important; the experimental edit must still
    // take precedence, without touching any source declarations.
    if (value !== before && frame.contentWindow.getComputedStyle(element).filter === before) element.style.setProperty('filter', value, 'important');
  }

  function previewImageFilter(input, name) {
    if (!imageLayer(selected) || viewMode !== 'experiment' || imageBusy || restoring) return;
    if (filterDraft?.input !== input || filterDraft.element !== selected) {
      finishImageFilter();
      const filter = frame.contentWindow.getComputedStyle(selected).filter;
      filterDraft = { input, element: selected, before: snapshotState(selected), filter, parts: filterParts(filter) };
    }
    setImageFilter(filterDraft.element, filterValue(filterDraft.parts, name, Number(input.value)));
    syncImageFilters(frame.contentWindow.getComputedStyle(filterDraft.element));
  }

  function finishImageFilter(cancel = false) {
    if (!filterDraft) return;
    const { element, before, filter } = filterDraft;
    filterDraft = null;
    if (cancel || frame.contentWindow.getComputedStyle(element).filter === filter) applyState(element, before);
    else commitOperation(element, before, 'image-filter');
    updateSelection();
  }

  function applyGrayscale() {
    if (!imageLayer(selected) || viewMode !== 'experiment' || imageBusy || restoring) return;
    const enabled = imageGrayscale.checked;
    finishImageFilter();
    const before = snapshotState(selected);
    const filter = frame.contentWindow.getComputedStyle(selected).filter;
    setImageFilter(selected, filterValue(filterParts(filter), 'grayscale', enabled ? 100 : 0));
    if (frame.contentWindow.getComputedStyle(selected).filter === filter) applyState(selected, before);
    commitOperation(selected, before, 'image-filter');
    updateSelection();
  }

  // The existing zoom control stores percentage insets in object-view-box.
  // Asymmetric insets preserve the zoom while allowing the crop to travel.
  function viewBoxInsets(value) {
    if (!value || value === 'none') return [0, 0, 0, 0];
    const match = value.match(/^inset\(([^)]+)\)$/);
    if (!match) return null;
    const parts = match[1].trim().split(/\s+/);
    if (parts.length > 4 || parts.some((p) => !/^(?:(?:\d+(?:\.\d+)?|\.\d+)%|0(?:px)?)$/.test(p))) return null;
    const [t, r = t, b = t, l = r] = parts.map((p) => Number.parseFloat(p) / 100);
    return t + b < 1 && l + r < 1 ? [t, r, b, l] : null;
  }

  function updateImageControls() {
    const visible = imageLayer(selected);
    imageControls.hidden = !visible;
    const editable = visible && viewMode === 'experiment' && !imageBusy && !restoring && !cutout;
    for (const control of [replaceImageButton, imageFit, imagePosition, imageZoom, imageLock, imageCropButton, imageGrayscale, imageBrightness, imageContrast]) control.disabled = !editable;
    replaceImageButton.textContent = imageBusy ? 'Loading image…' : 'Replace image';
    cutoutControls.hidden = !cutoutSupported;
    removeBackgroundButton.disabled = !editable || !cutoutSupported;
    removeBackgroundButton.hidden = Boolean(cutout);
    cutoutReview.hidden = !cutout;
    cutoutStatus.textContent = cutout?.message || '';
    keepCutoutButton.hidden = !cutout || !['preview', 'keeping'].includes(cutout.phase);
    keepCutoutButton.disabled = cutout?.phase !== 'preview';
    keepCutoutButton.textContent = cutout?.phase === 'keeping' ? 'Saving…' : 'Keep cutout';
    if (!visible) return;
    const style = frame.contentWindow.getComputedStyle(selected);
    imageFit.value = style.objectFit;
    if (root.activeElement !== imagePosition) imagePosition.value = style.objectPosition;
    imageZoomField.hidden = !frame.contentWindow.CSS.supports('object-view-box', 'inset(10%)');
    const viewBox = style.getPropertyValue('object-view-box');
    const inset = viewBoxInsets(viewBox);
    if (root.activeElement !== imageZoom) imageZoom.value = viewBox === 'none' ? '100'
      : inset && Math.abs(inset[0] + inset[2] - inset[1] - inset[3]) < 0.0001 ? String(Math.round(100 / (1 - inset[0] - inset[2]))) : '';
    const cropping = cropMode === selected;
    imageCropButton.setAttribute('aria-pressed', String(cropping));
    imageCropButton.textContent = cropping ? 'Done repositioning' : 'Reposition image';
    imageHint.textContent = cropping ? 'Drag the image inside its frame. Esc to finish.' : 'Double-click the image to reposition it inside its frame.';
    syncImageFilters(style);
    imageLock.checked = lockedImageLayers.has(selected.dataset.devsignerLayer);
    const asset = imageAssets.get(selected.dataset.devsignerImageAsset);
    const source = asset?.name || selected.getAttribute('alt') || 'Original image';
    const width = asset?.width || selected.naturalWidth;
    const height = asset?.height || selected.naturalHeight;
    imageSource.textContent = `${source}${width && height ? ` · ${width} × ${height}` : ''}`;
  }

  function applyImageStyle(property, value) {
    imageError.textContent = '';
    if (!imageLayer(selected) || viewMode !== 'experiment' || imageBusy || restoring) return;
    if (!value || !frame.contentWindow.CSS.supports(property, value)) {
      imageError.textContent = `Invalid ${property}. Try 50% 50%.`;
      return;
    }
    finishImageFilter();
    const before = snapshotState(selected);
    selected.style.setProperty(property, value, selected.style.getPropertyPriority(property));
    const type = { 'object-fit': 'image-fit', 'object-position': 'image-position', 'object-view-box': 'image-zoom' }[property];
    commitOperation(selected, before, type);
    updateSelection();
  }

  async function replaceSelectedImage(file, request) {
    if (!file || !request || !imageLayer(request.element) || imageBusy || restoring) return;
    const { element, before, cursor } = request;
    const stillCurrent = () => host.isConnected && selected === element && viewMode === 'experiment'
      && historyCursor === cursor && sameState(before, snapshotState(element));
    if (!stillCurrent()) return;
    imageError.textContent = '';
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif', 'image/bmp'].includes(file.type)) {
      imageError.textContent = 'Choose a PNG, JPEG, WebP, AVIF, GIF, or BMP image.';
      return;
    }
    imageBusy = true;
    updateImageControls();
    updateNoteControls();
    let id = null;
    let url = null;
    let stored = false;
    let stage = 'decode';
    try {
      url = URL.createObjectURL(file);
      const probe = new Image();
      probe.src = url;
      await probe.decode();
      if (!probe.naturalWidth || !probe.naturalHeight) throw new Error('Invalid image');
      if (!stillCurrent()) return;
      id = [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
      const asset = { id, name: file.name, blob: file, width: probe.naturalWidth, height: probe.naturalHeight };
      stage = 'save';
      await assetTransaction('readwrite', (store) => store.put(asset));
      stored = true;
      if (!stillCurrent()) return;
      stage = 'apply';
      registerImageAsset(asset);
      // Lock the currently rendered box, not the replacement's intrinsic ratio.
      const style = frame.contentWindow.getComputedStyle(element);
      const { width, height } = style;
      element.style.width = width;
      element.style.height = height;
      applyImageState(element, {
        assetId: id, src: null, srcset: null, sizes: null,
        sources: pictureSources(element).map(() => ({ srcset: null, sizes: null })),
      });
      commitOperation(element, before, 'replace-image');
      updateSelection();
      showNotice('Image replaced in the experiment.');
    } catch {
      if (host.isConnected && stage === 'apply' && element.isConnected) applyState(element, before);
      if (host.isConnected && selected === element) imageError.textContent = stage === 'decode'
        ? 'Could not read this image. The original is unchanged.'
        : 'Could not save the replacement image. The original is unchanged.';
    } finally {
      if (url) URL.revokeObjectURL(url);
      if (stored && !imageAssetReferences(history).has(id)) {
        const asset = imageAssets.get(id);
        if (asset) URL.revokeObjectURL(asset.url);
        imageAssets.delete(id);
        assetTransaction('readwrite', (store) => store.delete(id)).catch(() => {});
      }
      imageBusy = false;
      if (host.isConnected) { updateImageControls(); updateNoteControls(); }
    }
  }

  async function detectCutoutSupport() {
    // The first implementation is for explicitly used local development pages.
    if (!cutoutServiceOrigin || !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return;
    try {
      const response = await fetch(`${cutoutServiceOrigin}/cutout/capability`, { signal: runtimeEvents.signal });
      cutoutSupported = response.ok && (await response.json()).supported === true;
    } catch { cutoutSupported = false; }
    if (host.isConnected) updateImageControls();
  }

  function cutoutCurrent(request, expected = request.before) {
    return cutout === request && host.isConnected && selected === request.element && request.element.isConnected
      && viewMode === 'experiment' && historyCursor === request.cursor && history.length === request.historyLength
      && sameState(expected, snapshotState(request.element));
  }

  function closeCutoutWindow(request) {
    clearInterval(request.poll);
    clearTimeout(request.timeout);
    request.controller.abort();
    try {
      if (request.popup && !request.popup.closed) {
        request.popup.postMessage({ type: 'devsigner:cutout:cancel', requestId: request.id }, cutoutServiceOrigin);
        request.popup.close();
      }
    } catch {}
  }

  function disposeCutoutAsset(request) {
    if (!request.asset || imageAssetReferences(history).has(request.asset.id)) return;
    const asset = imageAssets.get(request.asset.id);
    if (asset) URL.revokeObjectURL(asset.url);
    imageAssets.delete(request.asset.id);
    if (request.stored) {
      request.stored = false;
      assetTransaction('readwrite', store => store.delete(request.asset.id)).catch(() => {});
    }
  }

  function cancelCutout(message = '', { update = true, error = false } = {}) {
    if (!cutout) return;
    const request = cutout;
    cutout = null;
    closeCutoutWindow(request);
    if (request.previewApplied && request.element.isConnected) applyState(request.element, request.before);
    disposeCutoutAsset(request);
    if (message && selected === request.element) {
      if (error) imageError.textContent = message;
      else showNotice(message);
    }
    if (update && host.isConnected) updateSelection();
  }

  async function readCutoutSource(request) {
    const existing = imageAssets.get(request.element.dataset.devsignerImageAsset);
    if (existing) return cutoutMimeTypes.has(existing.blob.type) && existing.blob.size <= cutoutInputLimit
      ? { blob: existing.blob, name: existing.name } : { blob: null };
    const src = request.element.currentSrc || request.element.src;
    if (!src) return { blob: null };
    const url = new URL(src, frameDocument.baseURI);
    if (!['http:', 'https:', 'data:', 'blob:'].includes(url.protocol)) return { blob: null };
    // Read only the currently rendered source, with the browser's normal
    // same-origin/CORS rules. No server-side retrieval or fallback URL fetch.
    const response = await fetch(url, { credentials: 'same-origin', signal: request.controller.signal });
    const type = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!response.ok || !cutoutMimeTypes.has(type) || Number(response.headers.get('content-length')) > cutoutInputLimit || !response.body) return { blob: null };
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > cutoutInputLimit) { await reader.cancel(); return { blob: null }; }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    const name = request.element.getAttribute('alt') || 'Selected image';
    return size ? { blob: new Blob(chunks, { type }), name } : { blob: null };
  }

  function sendCutoutSource(request) {
    if (!cutoutCurrent(request) || !request.ready || !request.source || request.sent) return;
    request.sent = true;
    try {
      request.popup.postMessage({ type: 'devsigner:cutout:source', requestId: request.id, ...request.source }, cutoutServiceOrigin);
      request.message = request.source.blob ? 'Review and authorize local processing in the Devsigner window.' : 'Source unavailable in the browser. Choose a local copy in the Devsigner window.';
      request.source = null;
      updateImageControls();
    } catch { cancelCutout('Could not contact the local processor.', { error: true }); }
  }

  function startCutout() {
    if (!cutoutSupported || !cutoutServiceOrigin || cutout || !imageLayer(selected) || viewMode !== 'experiment' || imageBusy || restoring || drag || resize || cropDrag) return;
    finishImageFilter(); leaveCrop(); finishTextEdit();
    imageError.textContent = '';
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
    const url = new URL('/cutout', cutoutServiceOrigin);
    url.searchParams.set('request', id); url.searchParams.set('origin', location.origin);
    // Open during the user's gesture, before doing any asynchronous work.
    const popup = window.open(url.href, '_blank', 'popup,width=490,height=690');
    if (!popup) { imageError.textContent = 'Allow the Devsigner processing window to open, then try again.'; return; }
    const request = { id, popup, element: selected, before: snapshotState(selected), cursor: historyCursor,
      historyLength: history.length, controller: new AbortController(), phase: 'processing', message: 'Opening the local processor…',
      originalWidth: selected.naturalWidth, originalHeight: selected.naturalHeight };
    cutout = request;
    // A closed window may follow a just-posted result; defer cancellation until
    // two observations so the message already queued by the popup can arrive.
    let closed = false;
    request.poll = setInterval(() => {
      if (cutout !== request || request.phase !== 'processing') return;
      if (request.popup.closed) {
        if (closed) cancelCutout('Background removal cancelled.');
        closed = true;
      }
    }, 350);
    request.timeout = setTimeout(() => { if (cutout === request && request.phase === 'processing') cancelCutout('The local processing window timed out.', { error: true }); }, 10 * 60_000);
    updateSelection();
    readCutoutSource(request).catch(() => ({ blob: null })).then(source => {
      if (cutoutCurrent(request)) { request.source = source; sendCutoutSource(request); }
    });
  }

  async function showCutoutPreview(request, result) {
    if (!cutoutCurrent(request) || request.phase !== 'processing') return;
    request.phase = 'decoding'; request.message = 'Preparing the cutout preview…';
    closeCutoutWindow(request);
    updateImageControls();
    let url = null;
    try {
      if (!(result.blob instanceof Blob) || result.blob.type !== 'image/png' || !result.blob.size || result.blob.size > cutoutOutputLimit) throw new Error('The processor did not return a valid PNG.');
      url = URL.createObjectURL(result.blob);
      const probe = new Image(); probe.src = url;
      await probe.decode();
      if (!cutoutCurrent(request)) return;
      if (!probe.naturalWidth || !probe.naturalHeight || probe.naturalWidth !== result.sourceSize?.width || probe.naturalHeight !== result.sourceSize?.height) throw new Error('Cutout dimensions do not match the source.');
      const sourceRatio = request.originalWidth / request.originalHeight;
      if (Number.isFinite(sourceRatio) && Math.abs((probe.naturalWidth / probe.naturalHeight) / sourceRatio - 1) > 0.005) throw new Error('Choose a local copy with the selected image’s aspect ratio.');
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
      request.asset = { id, name: 'Background removed.png', blob: result.blob, width: probe.naturalWidth, height: probe.naturalHeight };
      // Register only in memory. The provisional result is not persisted and
      // not part of the operation history until the user explicitly keeps it.
      registerImageAsset(request.asset);
      const { element } = request;
      const { width, height } = frame.contentWindow.getComputedStyle(element);
      request.previewApplied = true;
      element.style.width = width; element.style.height = height;
      applyImageState(element, { assetId: id, src: null, srcset: null, sizes: null,
        sources: pictureSources(element).map(() => ({ srcset: null, sizes: null })) });
      request.preview = snapshotState(element);
      await element.decode();
      if (!cutoutCurrent(request, request.preview)) return;
      request.phase = 'preview'; request.message = 'Previewing the cutout in the existing frame. Keep it or cancel to restore the image.';
      updateSelection();
    } catch (error) {
      if (cutout === request) cancelCutout(error.message || 'Could not preview the cutout.', { error: true });
    } finally { if (url) URL.revokeObjectURL(url); }
  }

  async function keepCutout() {
    const request = cutout;
    if (!request || request.phase !== 'preview' || !cutoutCurrent(request, request.preview)) return;
    request.phase = 'keeping'; request.message = 'Saving the cutout…'; updateImageControls();
    try {
      await assetTransaction('readwrite', store => store.put(request.asset));
      request.stored = true;
      if (!cutoutCurrent(request, request.preview)) { disposeCutoutAsset(request); return; }
      cutout = null;
      commitOperation(request.element, request.before, 'remove-background');
      updateSelection();
      showNotice('Cutout kept as one reversible image operation.');
    } catch {
      if (cutout === request) cancelCutout('Could not save the cutout. The previous image is unchanged.', { error: true });
      else disposeCutoutAsset(request);
    }
  }

  addEventListener('message', event => {
    const request = cutout, data = event.data;
    if (!request || event.origin !== cutoutServiceOrigin || event.source !== request.popup || data?.requestId !== request.id || request.phase !== 'processing') return;
    if (data.type === 'devsigner:cutout:ready') { request.ready = true; sendCutoutSource(request); }
    else if (data.type === 'devsigner:cutout:result') showCutoutPreview(request, data);
    else if (data.type === 'devsigner:cutout:cancel') cancelCutout('Background removal cancelled.');
    else if (data.type === 'devsigner:cutout:error') cancelCutout(typeof data.message === 'string' ? data.message.slice(0, 350) : 'Local processing failed.', { error: true });
  }, { signal: runtimeEvents.signal });

  // FontFaceSet exposes the page's declared faces, not an inventory of the
  // OS fonts or the physical face used for each rendered glyph.
  const weightNames = new Map([[100, 'Thin'], [200, 'Extra light'], [300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'Semibold'], [700, 'Bold'], [800, 'Extra bold'], [900, 'Black']]);
  const weightLabel = value => value === null ? 'Mixed' : `${value}${weightNames.has(value) ? ` · ${weightNames.get(value)}` : ''}`;
  const styleName = value => value ? value[0].toUpperCase() + value.slice(1) : 'Mixed';
  function firstFontFamily(value) {
    return (String(value).match(/^\s*(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^,]+)/)?.[0] || '').trim().replace(/^(["'])(.*)\1$/, '$2');
  }
  function fontStyleKind(value) {
    return String(value).trim().split(/\s+/)[0];
  }
  function fontWeightDescriptor(value) {
    const values = String(value).trim().split(/\s+/).map(part => part === 'normal' ? 400 : part === 'bold' ? 700 : Number(part));
    if (!values.length || values.length > 2 || values.some(v => !Number.isFinite(v) || v < 1 || v > 1000)) return null;
    return [Math.min(...values), Math.max(...values)];
  }
  function fontFaces(family) {
    if (!family || !frameDocument?.fonts) return [];
    return [...frameDocument.fonts].filter(face => firstFontFamily(face.family).toLowerCase() === family.toLowerCase() && face.status !== 'error')
      .map(face => ({ kind: fontStyleKind(face.style), weight: fontWeightDescriptor(face.weight) }))
      .filter(face => face.weight && ['normal', 'italic', 'oblique'].includes(face.kind));
  }
  function weightIntervals(faces, kind) {
    const intervals = faces.filter(face => face.kind === kind).map(face => [...face.weight]).sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const interval of intervals) {
      const last = merged.at(-1);
      if (last && interval[0] <= last[1]) last[1] = Math.max(last[1], interval[1]);
      else merged.push(interval);
    }
    return merged;
  }
  function nearestFontWeight(value, intervals) {
    const bounded = keepInRange(value, 1, 1000);
    return intervals.length ? intervals.map(([min, max]) => keepInRange(bounded, min, max))
      .reduce((best, next) => Math.abs(next - bounded) < Math.abs(best - bounded) ? next : best) : bounded;
  }
  function variationParts(settings) {
    if (!settings || settings === 'normal') return [];
    // An axis tag can contain a comma or an escaped quote. Split only the
    // list separators and retain the other serialized settings verbatim.
    const parts = [];
    let start = 0, quote = '', escaped = false;
    for (let index = 0; index < settings.length; index++) {
      const char = settings[index];
      if (escaped) { escaped = false; continue; }
      if (char === '\\') { escaped = true; continue; }
      if (quote) { if (char === quote) quote = ''; continue; }
      if (char === '"' || char === "'") { quote = char; continue; }
      if (char === ',') { parts.push(settings.slice(start, index).trim()); start = index + 1; }
    }
    parts.push(settings.slice(start).trim());
    return parts;
  }
  function variationAxisPattern(axis) {
    return new RegExp(`^(["'])${axis}\\1\\s+(-?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?)$`);
  }
  function variationAxis(settings, axis) {
    const pattern = variationAxisPattern(axis);
    const match = variationParts(settings).map(part => part.match(pattern)).filter(Boolean).at(-1);
    return match ? Number(match[2]) : null;
  }
  function computedFontWeight(style) {
    return variationAxis(style.fontVariationSettings, 'wght') ?? numericStyle(style.fontWeight, 400);
  }
  function fontSegments(range, element) {
    if (!range) return [];
    const walker = frameDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const segments = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.length || !range.intersectsNode(node)) continue;
      const start = range.startContainer === node ? range.startOffset : 0;
      const end = range.endContainer === node ? range.endOffset : node.length;
      if (end > start) segments.push({ node, start, end });
    }
    return segments;
  }
  function fontContext() {
    const segments = fontSegments(selectedInlineRange(), selected);
    const targets = segments.length ? segments.map(({ node }) => node.parentElement) : [selected];
    const styles = targets.map(element => frame.contentWindow.getComputedStyle(element));
    const unique = values => [...new Set(values)];
    const families = unique(styles.map(style => firstFontFamily(style.fontFamily)));
    const kinds = unique(styles.map(style => fontStyleKind(style.fontStyle)));
    const weights = unique(styles.map(computedFontWeight));
    const family = families.length === 1 ? families[0] : null;
    const kind = kinds.length === 1 ? kinds[0] : null;
    const faces = fontFaces(family);
    const intervals = weightIntervals(faces, kind);
    return { segments, family, kind, weight: weights.length === 1 ? weights[0] : null, faces, intervals,
      customWeight: styles.some(style => variationAxis(style.fontVariationSettings, 'wght') !== null),
      customStyle: styles.some(style => variationAxis(style.fontVariationSettings, 'ital') !== null || variationAxis(style.fontVariationSettings, 'slnt') !== null) };
  }
  function refreshFontControls() {
    const profile = fontDraft?.profile || fontContext();
    const { family, kind, intervals, faces, segments, customWeight, customStyle } = profile;
    const weight = fontDraft?.value ?? profile.weight;
    const variable = intervals.some(([min, max]) => min !== max);
    const discrete = intervals.length > 0 && !variable;
    fontIdentity.textContent = `${family || 'Mixed families'} · ${weightLabel(weight)} · ${styleName(kind)}`;
    const declared = intervals.length ? intervals.map(([min, max]) => min === max ? min : `${min}–${max}`).join(', ') : '';
    const unmatched = weight !== null && intervals.length && nearestFontWeight(weight, intervals) !== weight;
    fontStatus.textContent = `${segments.length ? 'Selected text' : 'Text layer'} · ${declared ? `Declared weights: ${declared}${unmatched ? ' · current weight not declared' : ''}` : faces.length && kind ? 'Style not declared; CSS fallback' : 'Face availability unverified; CSS values'}${customWeight ? ' · wght axis' : ''}${customStyle ? ' · explicit style axis' : ''}`;
    fontWeightInput.parentElement.hidden = discrete;
    fontWeightSelect.parentElement.hidden = !discrete;
    fontWeightRange.hidden = !variable;
    if (!fontDraft || fontDraft.input !== fontWeightInput) fontWeightInput.value = weight === null ? '' : String(weight);
    fontWeightInput.placeholder = weight === null ? 'Mixed' : '';
    if (discrete) {
      const options = intervals.map(([value]) => new Option(weightLabel(value), String(value)));
      if (weight === null || unmatched) options.unshift(new Option(weight === null ? 'Mixed' : `${weight} · CSS`, weight === null ? '' : String(weight), true));
      fontWeightSelect.replaceChildren(...options);
      fontWeightSelect.value = weight === null ? '' : String(weight);
    }
    if (variable) {
      fontWeightRange.min = String(intervals[0][0]);
      fontWeightRange.max = String(intervals.at(-1)[1]);
      if (!fontDraft) fontWeightRange.value = String(nearestFontWeight(weight ?? 400, intervals));
      fontWeightRange.setAttribute('aria-valuetext', weightLabel(weight));
    }
    const styles = faces.length ? ['normal', 'italic', 'oblique'].filter(value => faces.some(face => face.kind === value) || value === kind) : ['normal', 'italic', 'oblique'];
    const styleOptions = styles.map(value => new Option(styleName(value), value));
    if (!kind) styleOptions.unshift(new Option('Mixed', ''));
    fontStyleSelect.replaceChildren(...styleOptions);
    fontStyleSelect.value = kind || '';
    boldButton.setAttribute('aria-pressed', String(weight !== null && weight >= 600));
    italicButton.setAttribute('aria-pressed', String(kind === 'italic' || kind === 'oblique'));
    const disabled = viewMode !== 'experiment' || Boolean(cutout) || restoring;
    for (const control of [fontWeightInput, fontWeightRange, fontWeightSelect, fontStyleSelect]) control.disabled = disabled;
    italicButton.disabled = disabled || (faces.length > 0 && !faces.some(face => face.kind === (kind === 'italic' || kind === 'oblique' ? 'normal' : 'italic')));
    italicButton.title = faces.length && !faces.some(face => face.kind === 'italic') ? 'Italic face not declared; use Inline CSS to request a fallback.' : 'Switch the selected font style.';
    boldButton.disabled = disabled || (weight !== null && intervals.length > 0 && nearestFontWeight(weight >= 600 ? 400 : 700, intervals) === weight);
  }

  function updateTextControls() {
    const visible = Boolean(selected && textLayer(selected));
    textControls.hidden = !visible;
    if (!visible) return;
    const style = frame.contentWindow.getComputedStyle(selected);
    const size = numericStyle(style.fontSize, 16);
    fontSizeInput.value = String(Math.round(size * 10) / 10);
    lineHeightInput.value = String(Math.round(numericStyle(style.lineHeight, size * 1.2) * 10) / 10);
    letterSpacingInput.value = String(Math.round(numericStyle(style.letterSpacing, 0) * 10) / 10);
    const transform = ['none', 'uppercase', 'lowercase', 'capitalize'].includes(style.textTransform)
      ? style.textTransform
      : 'none';
    const align = style.textAlign === 'start' ? 'left' : style.textAlign === 'end' ? 'right' : style.textAlign;
    textTransformSelect.value = transform;
    textAlignSelect.value = ['left', 'center', 'right', 'justify'].includes(align) ? align : 'left';
    refreshFontControls();
    const decorations = new Set(style.textDecorationLine.split(/\s+/));
    underlineButton.setAttribute('aria-pressed', String(decorations.has('underline')));
    strikeButton.setAttribute('aria-pressed', String(decorations.has('line-through')));
  }

  const noteNumberLabel = number => String(number).padStart(2, '0');

  function observeNoteLayer(element) {
    const { x, y, width, height } = element.getBoundingClientRect();
    const { scrollX, scrollY } = frame.contentWindow;
    return { view: viewMode, historyCursor: viewMode === 'experiment' ? historyCursor : 0,
      state: snapshotState(element), geometry: { x, y, width, height }, scroll: { x: scrollX, y: scrollY } };
  }

  function noteMatchesView(note, current) {
    if (!current || note.context.view !== current.view || !sameState(note.context.state, current.state)) return false;
    const a = note.context, b = current;
    return Math.abs(a.geometry.x + a.scroll.x - b.geometry.x - b.scroll.x) < 1
      && Math.abs(a.geometry.y + a.scroll.y - b.geometry.y - b.scroll.y) < 1
      && Math.abs(a.geometry.width - b.geometry.width) < 1 && Math.abs(a.geometry.height - b.geometry.height) < 1;
  }

  function noteIsDirty() {
    return Boolean(noteEditorState && noteText.value.trim() !== noteEditorState.note.text);
  }

  function canLeaveNote() {
    if (!noteIsDirty()) return true;
    if (!controlsVisible) setUiVisibility({ controls: true });
    noteStatus.textContent = 'Keep or cancel this note before continuing.';
    noteText.focus({ preventScroll: true });
    return false;
  }

  function closeNoteEditor({ focus = false } = {}) {
    const previous = noteEditorState;
    noteEditorState = null;
    noteCard.hidden = true;
    noteText.value = '';
    noteStatus.textContent = '';
    noteDelete.removeAttribute('data-confirm');
    noteDelete.textContent = 'Delete';
    if (canAutosave) {
      try { if (localStorage.getItem(storageKey) === lastStored) discardUnusedImages(history); } catch {}
    }
    if (focus) (previous && notePinElements.get(previous.note.id) || (!addNoteButton.hidden ? addNoteButton : noteIndexToggle)).focus({ preventScroll: true });
    updateNoteControls();
  }

  function placeNoteCard() {
    const inspectorRect = inspector.getBoundingClientRect();
    const rect = noteCard.getBoundingClientRect();
    const element = layers.get(noteEditorState?.note.layerId)?.element;
    const canvas = frame.getBoundingClientRect();
    const layerRect = element?.isConnected ? element.getBoundingClientRect() : null;
    const target = layerRect ? { left: canvas.left + layerRect.left * frameScale, top: canvas.top + layerRect.top * frameScale,
      right: canvas.left + layerRect.right * frameScale, bottom: canvas.top + layerRect.bottom * frameScale } : null;
    const gap = 12;
    const candidates = target ? [[target.right + gap, target.top], [target.left - rect.width - gap, target.top],
      [target.left, target.bottom + gap], [target.right - rect.width, target.bottom + gap],
      [target.left, target.top - rect.height - gap], [target.right - rect.width, target.top - rect.height - gap]] : [];
    candidates.push([inspectorRect.right + gap, inspectorRect.top], [inspectorRect.left - rect.width - gap, inspectorRect.top],
      [innerWidth - rect.width - panelInset, panelInset]);
    const travel = panelTravel(rect);
    const overlap = (box, other) => !other ? 0 : Math.max(0, Math.min(box.right, other.right) - Math.max(box.left, other.left))
      * Math.max(0, Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top));
    // Prefer space beside the annotated layer; avoid making the user move the
    // very note they just opened in order to see their subject.
    const toolbarRect = toolbarVisible ? topbar.getBoundingClientRect() : null;
    const ranked = candidates.map(([x, y]) => {
      const left = keepInRange(x, panelInset, panelInset + travel.x), top = keepInRange(y, panelInset, panelInset + travel.y);
      const box = { left, top, right: left + rect.width, bottom: top + rect.height };
      return { left, top, score: 3 * overlap(box, target) + 2 * overlap(box, inspectorRect) + 2 * overlap(box, toolbarRect) };
    }).sort((a, b) => a.score - b.score);
    noteCard.style.left = `${ranked[0].left}px`;
    noteCard.style.top = `${ranked[0].top}px`;
  }

  function renderNoteEditor() {
    if (!noteEditorState) return;
    const { note, isNew } = noteEditorState;
    const layer = layers.get(note.layerId);
    noteCardTitle.textContent = isNew ? 'A little note' : `Note ${noteNumberLabel(note.number)}`;
    const current = layer?.element.isConnected ? observeNoteLayer(layer.element) : null;
    const source = note.context.view === 'original' ? 'Original' : `Experiment · step ${note.context.historyCursor}`;
    noteContextLabel.textContent = `${layer?.identity || note.layerId} · ${source} · ${noteMatchesView(note, current) ? 'Current state' : 'Earlier state'}`;
    noteKeep.disabled = !noteText.value.trim() || !noteIsDirty() || restoring || Boolean(cutout);
    noteDelete.hidden = isNew;
  }

  function showNoteEditor(note, isNew) {
    if (!canLeaveNote()) return;
    noteEditorState = { note, isNew };
    noteText.value = note.text;
    noteStatus.textContent = '';
    noteDelete.removeAttribute('data-confirm'); noteDelete.textContent = 'Delete';
    noteCard.hidden = !controlsVisible;
    renderNoteEditor();
    placeNoteCard();
    noteText.focus({ preventScroll: true });
    updateNoteControls();
  }

  function beginLayerNote() {
    if (!selected || !canLeaveNote() || restoring || cutout || imageBusy || drag || resize || cropDrag) return;
    if (notes.length >= maxLayerNotes) { showNotice(`This experiment has ${maxLayerNotes} notes. Delete one before adding another.`); return; }
    finishImageFilter(); finishTextEdit(); leaveCrop();
    const layer = layers.get(selected.dataset.devsignerLayer);
    if (!layer || !layer.element.isConnected) return;
    const now = new Date().toISOString();
    const note = { id: randomDraftId(), number: nextNoteNumber, layerId: layer.id, text: '',
      createdAt: now, updatedAt: now, context: observeNoteLayer(layer.element) };
    showNoteEditor(note, true);
  }

  function openLayerNote(id, fromIndex = false) {
    if (noteEditorState?.note.id === id) {
      if (!controlsVisible) setUiVisibility({ controls: true });
      noteCard.hidden = false; noteText.focus({ preventScroll: true }); return;
    }
    if (!canLeaveNote() || restoring || cutout || drag || resize || cropDrag) return;
    const note = notes.find(item => item.id === id);
    if (!note) return;
    finishImageFilter(); finishTextEdit(); leaveCrop();
    const element = layers.get(note.layerId)?.element;
    if (element?.isConnected && meaningfulElement(element)) {
      if (fromIndex) element.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      selectLayer(element);
    }
    showNoteEditor(note, false);
  }

  function keepLayerNote() {
    const editor = noteEditorState, text = noteText.value.trim();
    if (!editor || !text || !noteIsDirty() || restoring || cutout) return;
    const note = { ...editor.note, text, updatedAt: new Date().toISOString() };
    if (editor.isNew) { notes.push(note); nextNoteNumber++; }
    else { const index = notes.findIndex(item => item.id === note.id); if (index < 0) return; notes[index] = note; }
    closeNoteEditor();
    saveExperiment();
    renderNoteIndex();
    updateControls();
    notePinElements.get(note.id)?.focus({ preventScroll: true });
    showNotice(saveWarning.textContent ? 'Note kept in this tab · export to preserve it.' : `Note ${noteNumberLabel(note.number)} kept.`);
  }

  function deleteLayerNote() {
    if (!noteEditorState || noteEditorState.isNew || restoring || cutout) return;
    if (!noteDelete.hasAttribute('data-confirm')) {
      noteDelete.setAttribute('data-confirm', ''); noteDelete.textContent = 'Delete note?';
      noteStatus.textContent = 'Click Delete note? again to remove this note. Cancel keeps it.'; return;
    }
    const index = notes.findIndex(note => note.id === noteEditorState.note.id);
    if (index < 0) return;
    const number = notes[index].number;
    notes.splice(index, 1); closeNoteEditor(); saveExperiment(); renderNoteIndex(); updateControls();
    showNotice(`Note ${noteNumberLabel(number)} removed.`);
  }

  function renderNoteIndex() {
    const scrollTop = noteIndex.scrollTop;
    noteRows.replaceChildren();
    for (const note of notes) {
      const row = document.createElement('button'); row.type = 'button'; row.className = 'note-row';
      const number = document.createElement('span'); number.className = 'note-number'; number.textContent = noteNumberLabel(note.number);
      const text = document.createElement('span'); text.className = 'note-row-text'; text.textContent = note.text.slice(0, 120) + (note.text.length > 120 ? '…' : '');
      const source = document.createElement('small'); source.textContent = `${layers.get(note.layerId)?.identity || note.layerId} · ${note.context.view === 'original' ? 'Original' : `Step ${note.context.historyCursor}`}`;
      text.append(source); row.append(number, text); row.addEventListener('click', () => openLayerNote(note.id, true)); noteRows.append(row);
    }
    noteIndex.scrollTop = scrollTop;
    if (!notes.length) { noteIndex.hidden = true; noteIndexToggle.setAttribute('aria-expanded', 'false'); }
  }

  function updateNoteControls() {
    addNoteButton.hidden = !selected || !layers.has(selected.dataset.devsignerLayer);
    addNoteButton.disabled = restoring || Boolean(cutout) || imageBusy || Boolean(drag || resize || cropDrag);
    layerNotesSection.hidden = notes.length === 0;
    noteIndexToggle.textContent = `Notes (${notes.length})`;
    noteMarkersToggle.textContent = noteMarkersVisible ? 'Hide markers' : 'Show markers';
    noteMarkersToggle.setAttribute('aria-pressed', String(noteMarkersVisible));
    notePins.hidden = !controlsVisible || !noteMarkersVisible || !notes.length;
    noteCard.hidden = !controlsVisible || !noteEditorState;
    const activeIds = new Set(notes.map(note => note.id));
    for (const [id, pin] of notePinElements) if (!activeIds.has(id)) { pin.remove(); notePinElements.delete(id); }
    if (!notePins.hidden && frameDocument) {
      const canvas = frame.getBoundingClientRect();
      const grouped = new Map();
      for (const note of notes) {
        const layer = layers.get(note.layerId);
        let group = grouped.get(note.layerId);
        if (!group) {
          const current = layer?.element.isConnected && meaningfulElement(layer.element) ? observeNoteLayer(layer.element) : null;
          group = { current, count: 0 }; grouped.set(note.layerId, group);
        }
        let pin = notePinElements.get(note.id);
        if (!pin) {
          pin = document.createElement('button'); pin.type = 'button'; pin.className = 'note-pin';
          pin.addEventListener('click', () => openLayerNote(note.id)); notePins.append(pin); notePinElements.set(note.id, pin);
        }
        pin.textContent = noteNumberLabel(note.number);
        pin.setAttribute('aria-label', `Note ${noteNumberLabel(note.number)} on ${layer?.identity || note.layerId}`);
        pin.title = note.text.slice(0, 120);
        pin.setAttribute('aria-pressed', String(noteEditorState?.note.id === note.id));
        pin.toggleAttribute('data-earlier', !noteMatchesView(note, group.current));
        const rect = group.current?.geometry;
        if (!rect || rect.x + rect.width < 0 || rect.y + rect.height < 0 || rect.x > frame.contentWindow.innerWidth || rect.y > frame.contentWindow.innerHeight) { pin.hidden = true; continue; }
        pin.hidden = false;
        const index = group.count++, right = Math.min(innerWidth - 2, canvas.right, canvas.left + (rect.x + rect.width) * frameScale);
        const left = Math.max(0, canvas.left, canvas.left + rect.x * frameScale);
        const columns = Math.max(1, Math.floor((right - left) / 29));
        pin.style.left = `${Math.max(left, right - 27 - (index % columns) * 29)}px`;
        pin.style.top = `${Math.max(canvas.top, 0, Math.min(innerHeight - 26, canvas.top + rect.y * frameScale - 10 + Math.floor(index / columns) * 29))}px`;
      }
    }
    if (noteEditorState) renderNoteEditor();
  }

  function updateControls() {
    const experiment = viewMode === 'experiment';
    const editable = experiment && !cutout;
    originalButton.disabled = restoring;
    experimentButton.disabled = restoring;
    originalButton.setAttribute('aria-pressed', String(!experiment));
    experimentButton.setAttribute('aria-pressed', String(experiment));
    undoButton.disabled = !experiment || historyCursor === 0;
    redoButton.disabled = !experiment || historyCursor >= history.length;
    resetButton.disabled = !experiment || (history.length === 0 && !notes.length && unmatchedRecord === null && !cutout);
    updateExportAvailability();
    draftsOpen.disabled = restoring || draftBusy;
    importButton.disabled = restoring || draftBusy;
    draftReturn.disabled = restoring || draftBusy;
    editCopyButton.disabled = !editable || !selected || !editableTextContent(selected);
    editCopyButton.textContent = activeTextEdit?.element === selected ? 'Done text' : 'Edit text';
    parentButton.disabled = Boolean(cutout) || !selected || !meaningfulElement(selected.parentElement);
    revertLayerButton.disabled = !editable || !selected || !history.some((operation, index) => index < historyCursor && operation.layerId === selected.dataset.devsignerLayer);
    for (const control of [fontSizeInput, lineHeightInput, letterSpacingInput, textTransformSelect, textAlignSelect, boldButton, italicButton, underlineButton, strikeButton, ...sizeButtons]) control.disabled = !editable || !selected || !textLayer(selected);
    for (const control of [cssPropertyInput, cssReadButton]) control.disabled = !selected || restoring || Boolean(cutout);
    for (const control of [cssValueInput, applyCssButton]) control.disabled = !editable || !selected || restoring;
    host.classList.toggle('editing-original', !experiment);
    updateTextControls();
    updateImageControls();
    syncCssComputedValue();
    updateCssDeclarations();
    updateUiVisibility();
    updateNoteControls();
  }

  function metric(name, value) {
    root.querySelector(`[data-metric="${name}"]`).textContent = String(Math.round(value));
  }

  function updateSelection() {
    if (!selected || !selected.isConnected) {
      selectionBox.classList.remove('visible');
      inspector.dataset.empty = 'true';
      inspectorBody.hidden = true;
      inspectorEmpty.hidden = false;
      layerName.textContent = 'Select a layer';
      textControls.hidden = true;
      imageControls.hidden = true;
      updateControls();
      return;
    }
    const rect = selected.getBoundingClientRect();
    const canvas = frame.getBoundingClientRect();
    selectionBox.style.left = `${canvas.left + rect.left * frameScale}px`;
    selectionBox.style.top = `${canvas.top + rect.top * frameScale}px`;
    selectionBox.style.width = `${rect.width * frameScale}px`;
    selectionBox.style.height = `${rect.height * frameScale}px`;
    selectionBox.classList.toggle('visible', rect.width > 0 && rect.height > 0 && (!fixedCapture
      || (rect.right > 0 && rect.bottom > 0 && rect.left < viewport.width && rect.top < viewport.height)));
    const identity = sourceIdentity(selected);
    selectionBox.toggleAttribute('data-cropping', cropMode === selected);
    selectionLabel.textContent = cropMode === selected ? `Crop · ${identity}` : identity;
    layerName.textContent = identity;
    const source = document.createElement('span');
    source.className = 'source-name';
    source.textContent = `${selected.tagName.toLowerCase()} · ${selected.dataset.devsignerLayer}`;
    layerName.replaceChildren(document.createTextNode(identity), source);
    metric('x', rect.left);
    metric('y', rect.top);
    metric('width', rect.width);
    metric('height', rect.height);
    inspector.dataset.empty = 'false';
    inspectorBody.hidden = false;
    inspectorEmpty.hidden = true;
    updateControls();
  }

  function selectLayer(element) {
    if (!meaningfulElement(element)) return;
    if (selected !== element) {
      cancelCutout('', { update: false });
      finishImageFilter();
      finishFontDraft();
      leaveCrop();
      imageError.textContent = '';
      cssError.textContent = '';
      closeCssSuggestions();
    }
    selected?.removeAttribute('data-devsigner-selected');
    selected = element;
    selected.setAttribute('data-devsigner-selected', '');
    updateSelection();
  }

  function clearHover() {
    hovered?.removeAttribute('data-devsigner-hover');
    hovered = null;
  }

  function parseTranslate(element) {
    const value = frame.contentWindow.getComputedStyle(element).translate;
    if (!value || value === 'none') return { x: 0, y: 0 };
    const parts = value.split(/\s+/).map((part) => Number.parseFloat(part) || 0);
    return { x: parts[0] || 0, y: parts[1] || 0 };
  }

  function clearGuides() {
    verticalGuide.hidden = true;
    horizontalGuide.hidden = true;
  }

  function alignmentCandidates(element) {
    const x = new Set([0, frame.contentWindow.innerWidth / 2, frame.contentWindow.innerWidth]);
    const y = new Set([0, frame.contentWindow.innerHeight / 2, frame.contentWindow.innerHeight]);
    for (const layer of layers.values()) {
      const candidate = layer.element;
      if (candidate === element || !candidate.isConnected || candidate.contains(element) || element.contains(candidate)) continue;
      const rect = candidate.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2 || rect.right < 0 || rect.bottom < 0 || rect.left > frame.contentWindow.innerWidth || rect.top > frame.contentWindow.innerHeight) continue;
      x.add(rect.left);x.add(rect.left + rect.width / 2);x.add(rect.right);
      y.add(rect.top);y.add(rect.top + rect.height / 2);y.add(rect.bottom);
    }
    return { x: [...x], y: [...y] };
  }

  function closestSnap(points, candidates, tolerance = 7) {
    let best = null;
    for (const point of points) {
      for (const candidate of candidates) {
        const offset = candidate - point;
        if (Math.abs(offset) <= tolerance && (!best || Math.abs(offset) < Math.abs(best.offset))) best = { candidate, offset };
      }
    }
    return best;
  }

  function beginMove(event, element, captureTarget = element) {
    if (viewMode !== 'experiment' || event.button !== 0 || element.isContentEditable) return;
    cancelCutout('', { update: false });
    finishImageFilter();
    leaveCrop();
    const translate = parseTranslate(element);
    drag = {
      pointerId: event.pointerId,
      element,
      startX: event.clientX,
      startY: event.clientY,
      eventScale: captureTarget === element ? 1 : frameScale,
      translate,
      rect: element.getBoundingClientRect(),
      candidates: alignmentCandidates(element),
      before: snapshotState(element),
      captureTarget,
    };
    captureTarget.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  }

  function movePointer(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = (event.clientX - drag.startX) / drag.eventScale;
    const dy = (event.clientY - drag.startY) / drag.eventScale;
    const proposedX = [drag.rect.left + dx, drag.rect.left + drag.rect.width / 2 + dx, drag.rect.right + dx];
    const proposedY = [drag.rect.top + dy, drag.rect.top + drag.rect.height / 2 + dy, drag.rect.bottom + dy];
    const snapX = closestSnap(proposedX, drag.candidates.x);
    const snapY = closestSnap(proposedY, drag.candidates.y);
    drag.element.style.translate = `${drag.translate.x + dx + (snapX?.offset || 0)}px ${drag.translate.y + dy + (snapY?.offset || 0)}px`;
    verticalGuide.hidden = !controlsVisible || !snapX;
    horizontalGuide.hidden = !controlsVisible || !snapY;
    const canvas = frame.getBoundingClientRect();
    if (snapX) {
      verticalGuide.style.left = `${canvas.left + snapX.candidate * frameScale}px`;
      verticalGuide.style.top = `${canvas.top}px`;
      verticalGuide.style.height = `${canvas.height}px`;
    }
    if (snapY) {
      horizontalGuide.style.top = `${canvas.top + snapY.candidate * frameScale}px`;
      horizontalGuide.style.left = `${canvas.left}px`;
      horizontalGuide.style.width = `${canvas.width}px`;
    }
    updateSelection();
  }

  function finishMove(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    drag.captureTarget.releasePointerCapture?.(event.pointerId);
    commitOperation(drag.element, drag.before, 'move-layer');
    drag = null;
    clearGuides();
    updateSelection();
  }

  function positionOffset(value, freeSpace) {
    if (value === 'center') return freeSpace / 2;
    if (value === 'left' || value === 'top') return 0;
    if (value === 'right' || value === 'bottom') return freeSpace;
    if (/^-?[\d.]+%$/.test(value)) return Number.parseFloat(value) * freeSpace / 100;
    if (/^-?[\d.]+px$/.test(value) || value === '0') return Number.parseFloat(value);
    const calc = value.match(/^calc\(([-\d.]+)%\s*([+-])\s*([\d.]+)px\)$/);
    return calc ? Number(calc[1]) * freeSpace / 100 + (calc[2] === '-' ? -1 : 1) * Number(calc[3]) : null;
  }

  function cropGeometry(element, proposedInsets = null) {
    const style = frame.contentWindow.getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const width = element.clientWidth - numericStyle(style.paddingLeft) - numericStyle(style.paddingRight);
    const height = element.clientHeight - numericStyle(style.paddingTop) - numericStyle(style.paddingBottom);
    const insets = proposedInsets ?? viewBoxInsets(style.getPropertyValue('object-view-box'));
    if (!insets || !element.naturalWidth || !element.naturalHeight || width <= 0 || height <= 0) return null;
    const [top, right, bottom, left] = insets;
    const sourceWidth = element.naturalWidth * (1 - left - right);
    const sourceHeight = element.naturalHeight * (1 - top - bottom);
    const contain = Math.min(width / sourceWidth, height / sourceHeight);
    const cover = Math.max(width / sourceWidth, height / sourceHeight);
    const scale = { contain, cover, none: 1, 'scale-down': Math.min(1, contain) }[style.objectFit];
    const renderedWidth = style.objectFit === 'fill' ? width : sourceWidth * scale;
    const renderedHeight = style.objectFit === 'fill' ? height : sourceHeight * scale;
    const freeX = width - renderedWidth, freeY = height - renderedHeight;
    const positions = cssComponents(style.objectPosition);
    if (positions.length !== 2) return null;
    const offsetX = positionOffset(positions[0], freeX), offsetY = positionOffset(positions[1], freeY);
    if (offsetX === null || offsetY === null || !Number.isFinite(freeX + freeY)) return null;
    return { insets, positions, freeX, freeY, offsetX, offsetY, width, height, renderedWidth, renderedHeight,
      fullX: renderedWidth / (1 - left - right), fullY: renderedHeight / (1 - top - bottom),
      scaleX: rect.width / element.offsetWidth || 1, scaleY: rect.height / element.offsetHeight || 1 };
  }

  function zoomAxis(frameLength, oldOffset, oldRendered, oldLeading, oldTrailing, newOffset, newRendered, newCropFraction) {
    // Use the centre of the visible image, not the centre of the source.
    // A contained image may leave empty space in the middle of the frame.
    const visibleStart = Math.max(0, oldOffset);
    const visibleEnd = Math.min(frameLength, oldOffset + oldRendered);
    const anchor = visibleStart < visibleEnd ? (visibleStart + visibleEnd) / 2 : frameLength / 2;
    const oldFraction = keepInRange((anchor - oldOffset) / oldRendered, 0, 1);
    const sourcePoint = oldLeading + oldFraction * (1 - oldLeading - oldTrailing);
    const newFraction = keepInRange((anchor - newOffset) / newRendered, 0, 1);
    const remaining = 1 - newCropFraction;
    const leading = keepInRange(sourcePoint - newFraction * newCropFraction, 0, remaining);
    return [leading, remaining - leading];
  }

  function zoomAroundVisibleFocus(element, zoom) {
    if (zoom === 100) return 'none';
    const before = cropGeometry(element);
    const fraction = 100 / zoom;
    const inset = (1 - fraction) / 2;
    // The size of the new crop determines its fitted dimensions and offsets;
    // where its source rectangle begins does not affect that geometry.
    const next = cropGeometry(element, [inset, inset, inset, inset]);
    if (!before || !next) return null;
    const [top, right, bottom, left] = before.insets;
    const [newLeft, newRight] = zoomAxis(before.width, before.offsetX, before.renderedWidth, left, right,
      next.offsetX, next.renderedWidth, fraction);
    const [newTop, newBottom] = zoomAxis(before.height, before.offsetY, before.renderedHeight, top, bottom,
      next.offsetY, next.renderedHeight, fraction);
    const values = [newTop, newRight, newBottom, newLeft].map((v) => `${Number((v * 100).toFixed(6))}%`);
    return `inset(${values.every((value) => value === values[0]) ? values[0] : values.join(' ')})`;
  }

  function enterCrop(element) {
    if (!imageLayer(element) || viewMode !== 'experiment' || !controlsVisible || imageBusy || restoring) return;
    finishImageFilter();
    finishTextEdit();
    if (cropMode && cropMode !== element) leaveCrop();
    const geometry = cropGeometry(element);
    if (!geometry) {
      showNotice('This image position or crop cannot be dragged. Use Position and Zoom in the inspector.');
      return;
    }
    cropMode = element;
    cropMode.setAttribute('data-devsigner-crop', 'ready');
    clearHover();
    clearGuides();
    updateSelection();
    if (Math.abs(geometry.freeX) < 0.01 && Math.abs(geometry.freeY) < 0.01 && geometry.insets.every((v) => !v)) {
      showNotice('The image fills its frame exactly. Increase Zoom or choose a fit with room to reposition.');
    }
  }

  function leaveCrop() {
    if (cropDrag) finishCropDrag(null, true);
    cropMode?.removeAttribute('data-devsigner-crop');
    cropMode = null;
    selectionBox.removeAttribute('data-cropping');
  }

  function beginCropDrag(event, element) {
    if (event.button !== 0 || viewMode !== 'experiment' || cropMode !== element || cropDrag || imageBusy || restoring) return;
    const geometry = cropGeometry(element);
    if (!geometry) return;
    cropDrag = { element, geometry, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
      before: snapshotState(element), changed: false };
    element.setPointerCapture?.(event.pointerId);
    element.setAttribute('data-devsigner-crop', 'drag');
    event.preventDefault();
  }

  function panAxis(delta, offset, free, full, leading, trailing, originalPosition) {
    if (Math.abs(delta) < 0.001) return { position: originalPosition, leading, trailing };
    // Object-position moves the fitted image within the frame. Any remaining
    // movement shifts the existing source crop, without changing its size.
    const moved = Math.abs(free) > 0.01 ? keepInRange(offset + delta, Math.min(0, free), Math.max(0, free)) : offset;
    const shift = full > 0 ? (delta - (moved - offset)) / full : 0;
    const nextLeading = keepInRange(leading - shift, 0, leading + trailing);
    const position = Math.abs(moved - offset) > 0.0001 ? `${Number((moved / free * 100).toFixed(4))}%` : originalPosition;
    return { position, leading: nextLeading, trailing: leading + trailing - nextLeading };
  }

  function moveCropPointer(event) {
    if (!cropDrag || cropDrag.pointerId !== event.pointerId) return;
    const { element, geometry: g, startX, startY, before } = cropDrag;
    const [t, r, b, l] = g.insets;
    const x = panAxis((event.clientX - startX) / g.scaleX, g.offsetX, g.freeX, g.fullX, l, r, g.positions[0]);
    const y = panAxis((event.clientY - startY) / g.scaleY, g.offsetY, g.freeY, g.fullY, t, b, g.positions[1]);
    const position = `${x.position} ${y.position}`;
    const insets = [y.leading, x.trailing, y.trailing, x.leading];
    const positionChanged = position !== g.positions.join(' ');
    const viewBoxChanged = insets.some((v, i) => Math.abs(v - g.insets[i]) > 0.000001);
    // Apply only the two presentation properties against the starting state;
    // a drag that returns to its origin leaves no history entry.
    setAttributeValue(element, 'style', before.style);
    if (positionChanged) element.style.setProperty('object-position', position, 'important');
    if (viewBoxChanged) element.style.setProperty('object-view-box', `inset(${insets.map((v) => `${Number((v * 100).toFixed(4))}%`).join(' ')})`, 'important');
    cropDrag.changed = positionChanged || viewBoxChanged;
    updateImageControls();
    event.preventDefault();
  }

  function finishCropDrag(event, cancel = false) {
    if (!cropDrag || (event && cropDrag.pointerId !== event.pointerId)) return;
    const { element, pointerId, before, changed } = cropDrag;
    cropDrag = null;
    if (element.hasPointerCapture?.(pointerId)) element.releasePointerCapture(pointerId);
    element.setAttribute('data-devsigner-crop', 'ready');
    if (cancel || !changed) setAttributeValue(element, 'style', before.style);
    else commitOperation(element, before, 'image-pan');
    updateSelection();
  }

  function beginResize(event) {
    if (!selected || viewMode !== 'experiment') return;
    cancelCutout('', { update: false });
    finishImageFilter();
    leaveCrop();
    const rect = selected.getBoundingClientRect();
    resize = {
      pointerId: event.pointerId,
      direction: event.currentTarget.dataset.direction,
      startX: event.clientX,
      startY: event.clientY,
      width: rect.width,
      height: rect.height,
      eventScale: frameScale,
      before: snapshotState(selected),
      element: selected,
      lockProportions: imageLayer(selected) && (event.shiftKey || lockedImageLayers.has(selected.dataset.devsignerLayer)),
      captureTarget: event.currentTarget,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    addEventListener('pointermove', resizePointer, true);
    addEventListener('pointerup', finishResize, true);
    addEventListener('pointercancel', finishResize, true);
    event.preventDefault();
    event.stopPropagation();
  }

  function resizePointer(event) {
    if (!resize || resize.pointerId !== event.pointerId) return;
    const dx = (event.clientX - resize.startX) / resize.eventScale;
    const dy = (event.clientY - resize.startY) / resize.eventScale;
    if (resize.lockProportions) {
      const horizontal = resize.direction.includes('e');
      const vertical = resize.direction.includes('s');
      const scaleX = (resize.width + dx) / resize.width;
      const scaleY = (resize.height + dy) / resize.height;
      const desired = horizontal && vertical ? (Math.abs(scaleX - 1) >= Math.abs(scaleY - 1) ? scaleX : scaleY)
        : horizontal ? scaleX : scaleY;
      const scale = Math.max(24 / resize.width, 18 / resize.height, desired);
      resize.element.style.width = `${resize.width * scale}px`;
      resize.element.style.height = `${resize.height * scale}px`;
      resize.element.style.maxWidth = 'none';
      resize.element.style.maxHeight = 'none';
      resize.element.style.boxSizing = 'border-box';
      updateSelection();
      return;
    }
    if (resize.direction.includes('e')) {
      resize.element.style.width = `${Math.max(24, resize.width + dx)}px`;
      resize.element.style.maxWidth = 'none';
    }
    if (resize.direction.includes('s')) {
      resize.element.style.height = `${Math.max(18, resize.height + dy)}px`;
      resize.element.style.maxHeight = 'none';
    }
    resize.element.style.boxSizing = 'border-box';
    updateSelection();
  }

  function finishResize(event) {
    if (!resize || resize.pointerId !== event.pointerId) return;
    resize.captureTarget.releasePointerCapture?.(event.pointerId);
    removeEventListener('pointermove', resizePointer, true);
    removeEventListener('pointerup', finishResize, true);
    removeEventListener('pointercancel', finishResize, true);
    commitOperation(resize.element, resize.before, 'resize-layer');
    resize = null;
    updateSelection();
  }

  function finishTextEdit() {
    finishFontDraft();
    if (!activeTextEdit) return;
    const { element, before } = activeTextEdit;
    element.contentEditable = 'false';
    element.removeAttribute('contenteditable');
    activeTextEdit = null;
    savedTextRange = null;
    commitOperation(element, before, 'edit-copy');
    updateSelection();
  }

  function startCopyEdit({ selectAll = true } = {}) {
    if (!selected || !editableTextContent(selected) || viewMode !== 'experiment') {
      showNotice('Select a text layer to edit its copy.');
      return;
    }
    if (activeTextEdit?.element === selected) {
      finishTextEdit();
      return;
    }
    finishTextEdit();
    const element = selected;
    activeTextEdit = { element, before: snapshotState(element) };
    savedTextRange = null;
    element.contentEditable = 'true';
    element.focus({ preventScroll: true });
    if (selectAll) {
      const range = frameDocument.createRange();
      range.selectNodeContents(element);
      const selection = frame.contentWindow.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      savedTextRange = range.cloneRange();
    }
    updateControls();
    showNotice('Text editing active. Select a word or phrase for inline formatting.');
  }

  function selectedInlineRange() {
    if (!activeTextEdit || !savedTextRange || savedTextRange.collapsed) return null;
    const ancestor = savedTextRange.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
      ? savedTextRange.commonAncestorContainer
      : savedTextRange.commonAncestorContainer.parentElement;
    return activeTextEdit.element.contains(ancestor) ? savedTextRange : null;
  }

  function flushPendingCopy() {
    const pending = pendingCopyOperation();
    if (!pending) return;
    const { element } = activeTextEdit;
    activeTextEdit.before = pending.after;
    commitOperation(element, pending.before, pending.type);
  }

  function setFontProperty(element, property, value) {
    const before = frame.contentWindow.getComputedStyle(element).getPropertyValue(property);
    element.style.setProperty(property, value, element.style.getPropertyPriority(property));
    if (value !== before && frame.contentWindow.getComputedStyle(element).getPropertyValue(property) === before) element.style.setProperty(property, value, 'important');
  }

  function setFontAxis(element, axis, value) {
    const settings = frame.contentWindow.getComputedStyle(element).fontVariationSettings;
    if (variationAxis(settings, axis) === null) return;
    const pattern = variationAxisPattern(axis);
    const next = variationParts(settings).map(part => pattern.test(part) ? `"${axis}" ${value}` : part).join(', ');
    if (next !== settings) setFontProperty(element, 'font-variation-settings', next);
  }

  function releaseExplicitStyleAxes(element) {
    const settings = frame.contentWindow.getComputedStyle(element).fontVariationSettings;
    if (variationAxis(settings, 'ital') === null && variationAxis(settings, 'slnt') === null) return;
    // Let the new CSS style choose its matching face/axis. Preserve the
    // independently authored weight, optical size and any other axes.
    const remaining = variationParts(settings).filter(part => !variationAxisPattern('ital').test(part) && !variationAxisPattern('slnt').test(part));
    setFontProperty(element, 'font-variation-settings', remaining.join(', ') || 'normal');
  }

  function setTypefaceWeight(element, value) {
    const style = frame.contentWindow.getComputedStyle(element);
    if (numericStyle(style.fontWeight, 400) !== value) setFontProperty(element, 'font-weight', String(value));
    setFontAxis(element, 'wght', value);
  }

  function setTypefaceStyle(element, kind, weight) {
    if (fontStyleKind(frame.contentWindow.getComputedStyle(element).fontStyle) !== kind) setFontProperty(element, 'font-style', kind);
    releaseExplicitStyleAxes(element);
    if (weight !== null) setTypefaceWeight(element, weight);
  }

  // Materialize just the selected characters as independently styled spans.
  // Splitting text nodes preserves surrounding author markup and decorations;
  // a repeated edit of the same full span need not create another wrapper.
  function fontTargets(profile) {
    if (!profile.segments.length) return [selected];
    const targets = [];
    const textNodes = [];
    for (const { node, start, end } of profile.segments) {
      const parent = node.parentElement;
      if (start === 0 && end === node.length && parent !== selected && parent.tagName === 'SPAN' && parent.childNodes.length === 1) {
        targets.push(parent); textNodes.push(node); continue;
      }
      if (end < node.length) node.splitText(end);
      const part = start > 0 ? node.splitText(start) : node;
      const span = frameDocument.createElement('span');
      part.replaceWith(span);
      span.append(part);
      targets.push(span); textNodes.push(part);
    }
    if (textNodes.length) {
      const range = frameDocument.createRange();
      range.setStart(textNodes[0], 0);
      range.setEnd(textNodes.at(-1), textNodes.at(-1).length);
      savedTextRange = range.cloneRange();
      if (frameDocument.hasFocus()) {
        const selection = frame.contentWindow.getSelection();
        selection.removeAllRanges(); selection.addRange(range);
      }
    }
    return targets;
  }

  function rememberFontRange(element) {
    const range = selectedInlineRange();
    if (!range) return null;
    const preceding = frameDocument.createRange();
    preceding.selectNodeContents(element);
    preceding.setEnd(range.startContainer, range.startOffset);
    return [preceding.toString().length, preceding.toString().length + range.toString().length];
  }
  function restoreFontRange(element, offsets) {
    if (!offsets || activeTextEdit?.element !== element) return;
    const walker = frameDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const range = frameDocument.createRange();
    let position = 0, hasStart = false;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const end = position + node.length;
      if (!hasStart && offsets[0] <= end) { range.setStart(node, offsets[0] - position); hasStart = true; }
      if (hasStart && offsets[1] <= end) {
        range.setEnd(node, offsets[1] - position);
        savedTextRange = range.cloneRange();
        if (frameDocument.hasFocus()) {
          const selection = frame.contentWindow.getSelection();
          selection.removeAllRanges(); selection.addRange(range);
        }
        return;
      }
      position = end;
    }
    savedTextRange = null;
  }

  function commitFontChange(element, before, inline) {
    if (activeTextEdit?.element === element) activeTextEdit.before = snapshotState(element);
    commitOperation(element, before, inline ? 'format-inline-text' : 'format-text');
  }

  function fontEditable() {
    return selected && textLayer(selected) && viewMode === 'experiment' && !cutout && !restoring;
  }

  function applyFontWeight(value) {
    finishFontDraft();
    if (!fontEditable() || !Number.isFinite(value)) return;
    const profile = fontContext();
    value = nearestFontWeight(value, profile.intervals);
    if (value === profile.weight) { refreshFontControls(); return; }
    flushPendingCopy();
    const element = selected, before = snapshotState(element);
    for (const target of fontTargets(profile)) setTypefaceWeight(target, value);
    commitFontChange(element, before, profile.segments.length > 0);
    updateSelection();
  }

  function applyFontStyle(kind) {
    finishFontDraft();
    if (!fontEditable() || !['normal', 'italic', 'oblique'].includes(kind)) return;
    const profile = fontContext();
    if (profile.kind === kind) return;
    const intervals = weightIntervals(profile.faces, kind);
    if (profile.faces.length && !intervals.length) { refreshFontControls(); return; }
    flushPendingCopy();
    const element = selected, before = snapshotState(element);
    let adjusted = false;
    for (const target of fontTargets(profile)) {
      const starting = computedFontWeight(frame.contentWindow.getComputedStyle(target));
      const value = nearestFontWeight(starting, intervals);
      adjusted ||= value !== starting;
      setTypefaceStyle(target, kind, value);
    }
    commitFontChange(element, before, profile.segments.length > 0);
    updateSelection();
    if (adjusted) showNotice('Weight adjusted to an available declared style.');
  }

  function previewFontWeight(input) {
    if (!fontEditable()) return;
    const value = Number(input.value);
    if (!Number.isFinite(value)) return;
    if (!fontDraft) {
      const profile = fontContext();
      if (!profile.intervals.some(([min, max]) => min !== max)) return;
      flushPendingCopy();
      const element = selected, before = snapshotState(element);
      fontDraft = { element, before, profile, input, value: profile.weight, offsets: rememberFontRange(element), targets: null };
    }
    const draft = fontDraft;
    draft.value = nearestFontWeight(Math.round(value * 10) / 10, draft.profile.intervals);
    input.value = String(draft.value);
    if (!draft.targets && draft.value === draft.profile.weight) { refreshFontControls(); return; }
    draft.targets ||= fontTargets(draft.profile);
    for (const target of draft.targets) setTypefaceWeight(target, draft.value);
    updateSelection();
  }

  function finishFontDraft(cancel = false) {
    if (!fontDraft) return;
    const draft = fontDraft;
    fontDraft = null;
    if (cancel || draft.value === draft.profile.weight) {
      if (draft.targets) {
        applyState(draft.element, draft.before);
        restoreFontRange(draft.element, draft.offsets);
      }
    } else if (draft.targets) commitFontChange(draft.element, draft.before, draft.profile.segments.length > 0);
    updateSelection();
  }

  function applyInlineCommand(command) {
    const range = selectedInlineRange();
    if (!range || !activeTextEdit) return false;
    const element = activeTextEdit.element;
    const before = snapshotState(element);
    element.focus({ preventScroll: true });
    const selection = frame.contentWindow.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    frameDocument.execCommand(command, false);
    const currentSelection = frame.contentWindow.getSelection();
    savedTextRange = currentSelection.rangeCount ? currentSelection.getRangeAt(0).cloneRange() : null;
    commitOperation(element, before, 'format-inline-text');
    activeTextEdit.before = snapshotState(element);
    updateSelection();
    return true;
  }

  function applyTextStyle(mutator) {
    if (!selected || !textLayer(selected) || viewMode !== 'experiment') return;
    const element = selected;
    const before = snapshotState(element);
    mutator(element, frame.contentWindow.getComputedStyle(element));
    commitOperation(element, before, 'format-text');
    if (activeTextEdit?.element === element) activeTextEdit.before = snapshotState(element);
    updateSelection();
  }

  function beginTextMeasure(input) {
    if (!selected || !textLayer(selected) || viewMode !== 'experiment') return;
    textDrafts.set(input, { element: selected, before: snapshotState(selected) });
  }

  function previewTextMeasure(input, property) {
    if (!textDrafts.has(input)) beginTextMeasure(input);
    const draft = textDrafts.get(input);
    const value = Number.parseFloat(input.value);
    if (!draft || !Number.isFinite(value)) return;
    draft.element.style[property] = `${value}px`;
    updateSelection();
  }

  function finishTextMeasure(input) {
    const draft = textDrafts.get(input);
    if (!draft) return;
    textDrafts.delete(input);
    commitOperation(draft.element, draft.before, 'format-text');
    if (activeTextEdit?.element === draft.element) activeTextEdit.before = snapshotState(draft.element);
    updateSelection();
  }

  function toggleDecoration(name) {
    const command = name === 'line-through' ? 'strikeThrough' : name;
    if (applyInlineCommand(command)) return;
    applyTextStyle((element, style) => {
      const lines = new Set(style.textDecorationLine.split(/\s+/).filter((line) => line && line !== 'none'));
      if (lines.has(name)) lines.delete(name);
      else lines.add(name);
      element.style.textDecorationLine = lines.size ? [...lines].join(' ') : 'none';
    });
  }

  function revertSelectedLayer() {
    if (!selected || viewMode !== 'experiment') return;
    finishImageFilter();
    finishTextEdit();
    const id = selected.dataset.devsignerLayer;
    const appliedKeptCount = history
      .slice(0, historyCursor)
      .filter((operation) => operation.layerId !== id)
      .length;
    const kept = history.filter((operation) => operation.layerId !== id);
    history.splice(0, history.length, ...kept);
    historyCursor = appliedKeptCount;
    applyHistory(historyCursor);
    saveExperiment();
    showNotice('Selected layer restored to its frozen state.');
  }

  function setViewMode(next) {
    finishImageFilter();
    finishTextEdit();
    viewMode = next;
    applyHistory(next === 'original' ? 0 : historyCursor);
    showNotice(next === 'original' ? 'Showing immutable original.' : 'Showing editable experiment.');
  }

  function resetExperiment() {
    if (!canLeaveNote()) return;
    cancelCutout();
    if (notes.length && !window.confirm(`Reset this experiment and delete its ${notes.length} kept note${notes.length === 1 ? '' : 's'}? Export it first to preserve them.`)) return;
    if (unmatchedRecord !== null) {
      if (!window.confirm('Discard the saved experiment that no longer matches this page? Export it first if you want to keep its JSON.')) return;
      try {
        if (localStorage.getItem(storageKey) !== unmatchedRecord) {
          setSaveStatus('Saved in another tab · Not overwritten', true);
          return;
        }
        localStorage.removeItem(storageKey);
        lastStored = null;
        unmatchedRecord = null;
        canAutosave = true;
      } catch {
        setSaveStatus('Could not clear saved experiment', true);
        return;
      }
    }
    finishImageFilter(true);
    finishTextEdit();
    clearGuides();
    history.splice(0);
    historyCursor = 0;
    closeNoteEditor(); notes.splice(0); nextNoteNumber = 1; renderNoteIndex();
    viewMode = 'experiment';
    applyHistory(0);
    saveExperiment();
    showNotice('Experiment reset. The live page was never changed.');
  }

  function exitDevsigner() {
    cancelExitHold();
    hideExitHint();
    if (!canLeaveNote()) return;
    if (notes.length && saveWarning.textContent && !window.confirm('Some notes have not been saved locally. Exit anyway? Export first to preserve them.')) return;
    cancelCutout('', { update: false });
    removeEventListener('blur', cancelExitOnBlur);
    document.removeEventListener('visibilitychange', cancelExitWhenHidden);
    finishImageFilter();
    leaveCrop();
    finishTextEdit();
    runtimeEvents.abort();
    removeEventListener('pointermove', resizePointer, true);
    removeEventListener('pointerup', finishResize, true);
    removeEventListener('pointercancel', finishResize, true);
    if (noticeTimer) clearTimeout(noticeTimer);
    clearGuides();
    selected?.removeAttribute('data-devsigner-selected');
    clearHover();
    host.remove();
    for (const asset of imageAssets.values()) URL.revokeObjectURL(asset.url);
    imageAssets.clear();
    delete window.__devsigner;
  }

  async function connectFrame() {
    frameDocument = frame.contentDocument;
    await frameDocument.fonts?.ready;
    for (const event of ['loadingdone', 'loadingerror']) frameDocument.fonts?.addEventListener(event, () => { if (host.isConnected && selected && textLayer(selected)) updateSelection(); });
    frame.contentWindow.scrollTo(originalPageScroll.x, originalPageScroll.y);
    restoring = true;
    updateControls();
    assignLayers();
    await Promise.all([restoreExperiment(), restoreProjectFolder()]);
    restoring = false;
    if (!host.isConnected) return;
    detectCutoutSupport();
    renderDrafts();
    const autoOpenDrafts = options.showDrafts || (!lastStored && draftSummary.textContent.includes('other saved experiment'));
    setDraftPanel(options.showDrafts || (sectionPreferences.experiments ?? autoOpenDrafts));

    frameDocument.addEventListener('input', (event) => {
      if (activeTextEdit?.element.contains(event.target)) {
        saveExperiment();
        updateExportAvailability();
      }
    });

    frameDocument.addEventListener('pointerover', (event) => {
      if (!controlsVisible || viewMode !== 'experiment' || drag || resize || cropMode) return;
      const element = event.target.closest?.('[data-devsigner-layer]');
      if (!element || element === selected) return;
      clearHover();
      hovered = element;
      hovered.setAttribute('data-devsigner-hover', '');
    }, true);

    frameDocument.addEventListener('pointerout', (event) => {
      if (event.target === hovered) clearHover();
    }, true);

    frameDocument.addEventListener('pointerdown', (event) => {
      const element = event.target.closest?.('[data-devsigner-layer]');
      cancelCutout();
      finishImageFilter();
      finishFontDraft();
      if (cropMode && cropMode !== element) { leaveCrop(); updateSelection(); }
      if (!element) return;
      if (cropMode === element) { beginCropDrag(event, element); return; }
      if (activeTextEdit) {
        if (activeTextEdit.element.contains(event.target)) {
          selectLayer(activeTextEdit.element);
          return;
        }
        finishTextEdit();
      }
      clearHover();
      selectLayer(element);
      beginMove(event, element);
    }, true);

    frameDocument.addEventListener('pointermove', (event) => { if (cropDrag) moveCropPointer(event); else movePointer(event); }, true);
    frameDocument.addEventListener('pointerup', (event) => { if (cropDrag) finishCropDrag(event); else finishMove(event); }, true);
    frameDocument.addEventListener('pointercancel', (event) => { if (cropDrag) finishCropDrag(event, true); else finishMove(event); }, true);
    frameDocument.addEventListener('lostpointercapture', (event) => { if (cropDrag) finishCropDrag(event, true); }, true);
    frameDocument.addEventListener('dragstart', (event) => { if (cropMode) event.preventDefault(); }, true);
    frameDocument.addEventListener('click', (event) => {
      // Editable text can itself be inside a link. Keep caret placement and
      // selection, but never let a click replace the frozen document.
      if (event.target.closest?.('a[href],area[href]')) event.preventDefault();
      if (activeTextEdit?.element.contains(event.target)) return;
      if (event.target.closest?.('[data-devsigner-layer]')) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);
    frameDocument.addEventListener('dblclick', (event) => {
      const element = event.target.closest?.('[data-devsigner-layer]');
      if (!element) return;
      if (activeTextEdit?.element === element) return;
      selectLayer(element);
      if (imageLayer(element)) enterCrop(element);
      else startCopyEdit({ selectAll: false });
    }, true);
    frameDocument.addEventListener('selectionchange', () => {
      if (!activeTextEdit || fontDraft || !frameDocument.hasFocus()) return;
      const selection = frame.contentWindow.getSelection();
      if (!selection.rangeCount) return;
      const range = selection.getRangeAt(0);
      const ancestor = range.commonAncestorContainer.nodeType === 1
        ? range.commonAncestorContainer
        : range.commonAncestorContainer.parentElement;
      if (activeTextEdit.element.contains(ancestor)) { savedTextRange = range.cloneRange(); refreshFontControls(); }
    });
    frameDocument.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && cutout) {
        event.preventDefault(); cancelCutout('Background removal cancelled.');
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) redoButton.click();
        else undoButton.click();
      } else if (event.key === 'Escape' && fontDraft) {
        event.preventDefault();
        finishFontDraft(true);
      } else if (event.key === 'Escape' && cropMode) {
        event.preventDefault();
        leaveCrop();
        updateSelection();
      } else if (event.key === 'Escape' && activeTextEdit) {
        event.preventDefault();
        finishTextEdit();
      }
    }, true);
    frameDocument.addEventListener('scroll', updateSelection, { passive: true });
    frame.contentWindow.addEventListener('resize', updateSelection);
    showNotice(`${layers.size} rendered layers frozen. Select one to begin.`, 4200);
    updateSelection();
  }

  root.querySelectorAll('.handle').forEach((handle) => {
    handle.addEventListener('pointerdown', beginResize);
    handle.addEventListener('pointermove', resizePointer);
    handle.addEventListener('pointerup', finishResize);
    handle.addEventListener('pointercancel', finishResize);
  });

  addNoteButton.addEventListener('click', beginLayerNote);
  noteIndexToggle.addEventListener('click', () => {
    noteIndex.hidden = !noteIndex.hidden;
    noteIndexToggle.setAttribute('aria-expanded', String(!noteIndex.hidden));
    if (!noteIndex.hidden) renderNoteIndex();
  });
  noteMarkersToggle.addEventListener('click', () => { noteMarkersVisible = !noteMarkersVisible; updateNoteControls(); });
  noteText.addEventListener('input', () => { noteStatus.textContent = noteIsDirty() ? 'Unsaved · Keep to save' : ''; renderNoteEditor(); });
  for (const event of ['keydown', 'keyup', 'keypress']) noteCard.addEventListener(event, keyEvent => keyEvent.stopPropagation());
  noteKeep.addEventListener('click', keepLayerNote);
  noteDelete.addEventListener('click', deleteLayerNote);
  noteClose.addEventListener('click', () => closeNoteEditor({ focus: true }));
  noteCancel.addEventListener('click', () => closeNoteEditor({ focus: true }));

  selectionLabel.addEventListener('pointerdown', (event) => {
    if (selected) beginMove(event, selected, selectionLabel);
  });
  selectionLabel.addEventListener('pointermove', movePointer);
  selectionLabel.addEventListener('pointerup', finishMove);
  selectionLabel.addEventListener('pointercancel', finishMove);

  for (const [input, property] of [
    [fontSizeInput, 'fontSize'],
    [lineHeightInput, 'lineHeight'],
    [letterSpacingInput, 'letterSpacing'],
  ]) {
    input.addEventListener('focus', () => beginTextMeasure(input));
    input.addEventListener('keydown', event => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      const delta = (event.key === 'ArrowUp' ? 1 : -1) * (event.shiftKey ? 10 : 1);
      const next = Math.round((Number(input.value) + delta) * 1000) / 1000;
      input.value = String(keepInRange(next, Number(input.min), Number(input.max)));
      previewTextMeasure(input, property);
      finishTextMeasure(input);
    });
    input.addEventListener('input', () => previewTextMeasure(input, property));
    input.addEventListener('change', () => finishTextMeasure(input));
    input.addEventListener('blur', () => finishTextMeasure(input));
  }

  textTransformSelect.addEventListener('change', () => applyTextStyle((element) => { element.style.textTransform = textTransformSelect.value; }));
  textAlignSelect.addEventListener('change', () => applyTextStyle((element) => { element.style.textAlign = textAlignSelect.value; }));
  sizeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const delta = Number(button.dataset.sizeDelta);
      applyTextStyle((element, style) => {
        element.style.fontSize = `${Math.max(1, numericStyle(style.fontSize, 16) + delta)}px`;
      });
    });
  });
  fontWeightInput.addEventListener('change', () => {
    if (!fontWeightInput.value.trim() || !Number.isFinite(Number(fontWeightInput.value))) { refreshFontControls(); return; }
    applyFontWeight(Number(fontWeightInput.value));
  });
  fontWeightSelect.addEventListener('change', () => { if (fontWeightSelect.value) applyFontWeight(Number(fontWeightSelect.value)); });
  fontStyleSelect.addEventListener('change', () => applyFontStyle(fontStyleSelect.value));
  fontWeightRange.addEventListener('input', () => previewFontWeight(fontWeightRange));
  fontWeightRange.addEventListener('change', () => finishFontDraft());
  fontWeightRange.addEventListener('blur', () => finishFontDraft());
  fontWeightRange.addEventListener('pointercancel', () => finishFontDraft(true));
  boldButton.addEventListener('click', () => { const { weight } = fontContext(); applyFontWeight(weight !== null && weight >= 600 ? 400 : 700); });
  italicButton.addEventListener('click', () => { const { kind } = fontContext(); applyFontStyle(kind === 'italic' || kind === 'oblique' ? 'normal' : 'italic'); });
  underlineButton.addEventListener('click', () => toggleDecoration('underline'));
  strikeButton.addEventListener('click', () => toggleDecoration('line-through'));

  cssForm.addEventListener('submit', applyCssDeclaration);
  cssReadButton.addEventListener('click', readComputedCssValue);
  cssPropertyInput.addEventListener('focus', () => showCssSuggestions(cssPropertyInput));
  cssPropertyInput.addEventListener('input', () => {
    cssError.textContent = '';
    syncCssComputedValue();
    showCssSuggestions(cssPropertyInput);
  });
  cssValueInput.addEventListener('focus', () => {
    if (!cssValueInput.value.trim()) showCssSuggestions(cssValueInput);
    else closeCssSuggestions();
  });
  cssValueInput.addEventListener('input', () => {
    cssValueDirty = true;
    cssError.textContent = '';
    showCssSuggestions(cssValueInput);
  });
  for (const input of [cssPropertyInput, cssValueInput]) {
    input.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const length = input === cssValueInput && pixelProperty(cssPropertyName())
          && input.value.trim().match(/^([+-]?(?:\d+\.?\d*|\.\d+))(px)?$/i);
        if (length && cssSuggestionIndex < 0) {
          event.preventDefault();
          const delta = (event.key === 'ArrowUp' ? 1 : -1) * (event.shiftKey ? 10 : 1);
          input.value = `${Math.round((Number(length[1]) + delta) * 1000) / 1000}px`;
          cssValueDirty = true;
          cssError.textContent = '';
          closeCssSuggestions();
          return;
        }
        if (cssSuggestionInput !== input) showCssSuggestions(input);
        if (!cssSuggestionItems.length) return;
        event.preventDefault();
        const index = event.key === 'ArrowDown' ? cssSuggestionIndex + 1
          : cssSuggestionIndex < 0 ? cssSuggestionItems.length - 1 : cssSuggestionIndex - 1;
        highlightCssSuggestion(index);
      } else if (event.key === 'Escape' && cssSuggestionInput === input) {
        event.preventDefault();
        closeCssSuggestions();
      } else if ((event.key === 'Enter' || (event.key === 'Tab' && !event.shiftKey)) && cssSuggestionInput === input && cssSuggestionIndex >= 0) {
        if (event.key === 'Enter' || input === cssPropertyInput) event.preventDefault();
        chooseCssSuggestion(cssSuggestionIndex);
      } else if (event.key === 'Enter' && input === cssPropertyInput) {
        event.preventDefault();
        if (frame.contentWindow.CSS.supports(cssPropertyName(), 'initial')) {
          syncCssComputedValue(true);
          closeCssSuggestions();
          if (!cssValueInput.disabled) { cssValueInput.focus(); cssValueInput.select(); }
        } else if (cssSuggestionInput === input && cssSuggestionItems.length) chooseCssSuggestion(0);
      }
    });
  }
  cssForm.addEventListener('focusout', (event) => {
    if (event.relatedTarget !== cssPropertyInput && event.relatedTarget !== cssValueInput) closeCssSuggestions();
  });
  cssSuggestions.addEventListener('pointerdown', (event) => {
    if (event.target.closest?.('[data-css-suggestion]')) event.preventDefault();
  });
  cssSuggestions.addEventListener('click', (event) => {
    const option = event.target.closest?.('[data-css-suggestion]');
    if (option) chooseCssSuggestion(Number(option.dataset.cssSuggestion));
  });
  cssDeclarations.addEventListener('click', (event) => {
    const remove = event.target.closest?.('[data-css-remove]');
    if (remove) removeCssDeclaration(remove.dataset.cssRemove);
  });
  replaceImageButton.addEventListener('click', () => {
    if (!imageLayer(selected) || viewMode !== 'experiment' || imageBusy || restoring) return;
    finishImageFilter();
    leaveCrop();
    updateSelection();
    imageRequest = { element: selected, before: snapshotState(selected), cursor: historyCursor };
    imageFile.value = '';
    imageFile.click();
  });
  imageFile.addEventListener('change', () => {
    const file = imageFile.files[0];
    const request = imageRequest;
    imageRequest = null;
    imageFile.value = '';
    replaceSelectedImage(file, request);
  });
  removeBackgroundButton.addEventListener('click', startCutout);
  cancelCutoutButton.addEventListener('click', () => cancelCutout('Background removal cancelled.'));
  keepCutoutButton.addEventListener('click', keepCutout);
  imageFit.addEventListener('change', () => applyImageStyle('object-fit', imageFit.value));
  imagePosition.addEventListener('change', () => {
    const parts = imagePosition.value.trim().split(/\s+/);
    applyImageStyle('object-position', parts.length <= 2 ? parts.map(pixelValue).join(' ') : imagePosition.value.trim());
  });
  imageZoom.addEventListener('change', () => {
    const zoom = Number(imageZoom.value);
    if (!Number.isFinite(zoom) || zoom < 100 || zoom > 400) {
      imageError.textContent = 'Choose a zoom between 100% and 400%.';
      return;
    }
    if (!imageLayer(selected) || viewMode !== 'experiment' || imageBusy || restoring) return;
    const value = zoomAroundVisibleFocus(selected, zoom);
    if (value === null) {
      imageError.textContent = 'Cannot preserve the focal point for this image or custom crop. Use Position or Inline CSS.';
      return;
    }
    applyImageStyle('object-view-box', value);
  });
  imageLock.addEventListener('change', () => {
    if (!imageLayer(selected) || viewMode !== 'experiment') return;
    if (imageLock.checked) lockedImageLayers.add(selected.dataset.devsignerLayer);
    else lockedImageLayers.delete(selected.dataset.devsignerLayer);
  });
  imageCropButton.addEventListener('click', () => {
    if (cropMode === selected) { leaveCrop(); updateSelection(); }
    else enterCrop(selected);
  });
  imageGrayscale.addEventListener('change', applyGrayscale);
  for (const [input, name] of [[imageBrightness, 'brightness'], [imageContrast, 'contrast']]) {
    input.addEventListener('input', () => previewImageFilter(input, name));
    input.addEventListener('change', () => finishImageFilter());
    input.addEventListener('blur', () => finishImageFilter());
    input.addEventListener('pointercancel', () => finishImageFilter(true));
  }

  toggleControlsButton.addEventListener('click', () => setUiVisibility({ controls: !controlsVisible }));
  hideToolbarButton.addEventListener('click', () => setUiVisibility({ toolbar: false }));
  hideUiButton.addEventListener('click', () => setUiVisibility({ toolbar: false, controls: false }));
  hideControlsButton.addEventListener('click', () => setUiVisibility({ controls: false }));
  uiRevealButton.addEventListener('click', () => setUiVisibility({ toolbar: true, controls: true }));
  connectExitButton(uiExitButton);
  connectExitButton(toolbarExitButton);
  function cancelExitOnBlur() { cancelExitHold(); }
  function cancelExitWhenHidden() { if (document.hidden) cancelExitHold(); }
  addEventListener('blur', cancelExitOnBlur);
  document.addEventListener('visibilitychange', cancelExitWhenHidden);
  makeFloatingPanelDraggable(topbar, root.querySelector('.brand'), rememberToolbarPosition);
  makeFloatingPanelDraggable(inspector, root.querySelector('.inspector-header'));
  bindInspectorResize();
  makeFloatingPanelDraggable(noteCard, root.querySelector('.note-card-header'));
  root.querySelector('.note-card-header').addEventListener('dblclick', event => { if (!event.target.closest('button')) placeNoteCard(); });

  originalButton.addEventListener('click', () => setViewMode('original'));
  experimentButton.addEventListener('click', () => setViewMode('experiment'));
  undoButton.addEventListener('click', () => { finishImageFilter();finishTextEdit();if (historyCursor > 0) { historyCursor -= 1; applyHistory(historyCursor); saveExperiment(); } });
  redoButton.addEventListener('click', () => { finishImageFilter();finishTextEdit();if (historyCursor < history.length) { historyCursor += 1; applyHistory(historyCursor); saveExperiment(); } });
  resetButton.addEventListener('click', resetExperiment);
  exportButton.addEventListener('click', () => exportExperiment());
  downloadButton.addEventListener('click', () => exportExperiment({ download: true }));
  chooseProjectFolderButton.addEventListener('click', chooseProjectFolder);
  forgetProjectFolderButton.addEventListener('click', forgetProjectFolder);
  projectExportPath.addEventListener('click', () => projectExportDrawer.hidden ? openProjectExports() : closeProjectExports());
  projectExportDrawerClose.addEventListener('click', () => closeProjectExports({ focus: true }));
  draftsOpen.addEventListener('click', () => setDraftPanel(draftList.hidden, true));
  for (const toggle of sectionToggles) {
    setSectionOpen(toggle, toggle.dataset.section === 'session' && options.showDrafts ? true : (sectionPreferences[toggle.dataset.section] ?? true));
    toggle.addEventListener('click', () => setSectionOpen(toggle, toggle.getAttribute('aria-expanded') !== 'true', true));
  }
  draftReturn.addEventListener('click', () => {
    if (!canSwitchDraft()) return;
    exitDevsigner();
    launchDevsigner({ showDrafts: true, cutoutServiceOrigin });
  });
  importButton.addEventListener('click', () => {
    if (!draftBusy && !restoring) { importFile.value = ''; importFile.click(); }
  });
  importFile.addEventListener('change', () => {
    const file = importFile.files[0]; importFile.value = '';
    importExperiment(file);
  });
  addEventListener('storage', (event) => { if (event.key === null || event.key.startsWith(draftPrefix)) renderDrafts(); }, { signal: runtimeEvents.signal });
  editCopyButton.addEventListener('click', startCopyEdit);
  parentButton.addEventListener('click', () => { finishTextEdit();if (selected?.parentElement && meaningfulElement(selected.parentElement)) selectLayer(selected.parentElement); });
  revertLayerButton.addEventListener('click', revertSelectedLayer);
  addEventListener('resize', () => {
    clampFloatingPanel(topbar, toolbarAnchor);
    clampFloatingPanel(inspector);
    clampFloatingPanel(noteCard);
    fitCapture();
    updateSelection();
    positionExitHint();
  }, { signal: runtimeEvents.signal });
  topbar.addEventListener('scroll', positionExitHint, { passive: true });
  addEventListener('keydown', (event) => {
    if (!host.isConnected) return;
    if (event.composedPath().includes(noteCard)) {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (noteDelete.hasAttribute('data-confirm')) { noteDelete.removeAttribute('data-confirm'); noteDelete.textContent = 'Delete'; noteStatus.textContent = ''; }
        else closeNoteEditor({ focus: true });
      } else if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && event.composedPath().includes(noteText)) { event.preventDefault(); keepLayerNote(); }
      return;
    }
    if (event.key === 'Escape' && cutout) {
      event.preventDefault(); cancelCutout('Background removal cancelled.');
    } else if (event.key === 'Escape' && exitHold) {
      event.preventDefault();
      cancelExitHold();
    } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) redoButton.click();
      else undoButton.click();
    } else if (event.key === 'Escape' && filterDraft) {
      event.preventDefault();
      finishImageFilter(true);
    } else if (event.key === 'Escape' && fontDraft) {
      event.preventDefault();
      finishFontDraft(true);
    } else if (event.key === 'Escape' && cropMode) {
      event.preventDefault();
      leaveCrop();
      updateSelection();
    } else if (event.key === 'Escape' && activeTextEdit) {
      event.preventDefault();
      finishTextEdit();
    }
  }, { capture: true, signal: runtimeEvents.signal });

  frame.addEventListener('load', connectFrame, { once: true });
  fitCapture();
  frame.srcdoc = frozenMarkup;

  window.__devsigner = {
    show: () => { host.style.display = ''; clampFloatingPanel(topbar, toolbarAnchor); },
    hide: () => { cancelCutout(); cancelExitHold(); finishFontDraft(); hideExitHint(); host.style.display = 'none'; },
    remove: exitDevsigner,
    reset: resetExperiment,
    exportJSON: exportExperiment,
    state: () => ({
      layers: layers.size,
      capture: { ...viewport, scale: frameScale },
      draftLabel,
      history: history.map(({ layerId, type }) => ({ layerId, type })),
      historyCursor,
      notes: notes.map(({ id, number, layerId }) => ({ id, number, layerId })),
      viewMode,
      selectedLayer: selected?.dataset.devsignerLayer || null,
      ui: { toolbarVisible, controlsVisible },
      sourceUrl: location.href,
      sourceUnchanged: true,
    }),
  };
})();
