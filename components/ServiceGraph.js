import { cssomSheet } from 'twind';
import install from '@twind/with-web-components';
import config from '../twind.config';
import graph from '../core/graph.js';
import { selectState } from '../core/state.js';
import { rankFiles, routeFileEdges, routeServiceEdges, symbolPortPosition } from '../core/impactLayout.js';
import ConnectionRenderer from './ConnectionRenderer.js';

const withTwind = install(config);
const declarationHeight = 29;
const declarationPadding = 4;
const sheet = cssomSheet({ target: new CSSStyleSheet() });
sheet.target.replaceSync(`
  #panel {
    min-height: 100%;
    min-width: 100%;
    background-image: radial-gradient(var(--inga-dot) 0.8px, transparent 0.8px);
    background-size: 18px 18px;
  }
  #map-toolbar {
    position: sticky;
    top: 8px;
    left: 8px;
    z-index: 50;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    width: max-content;
    max-width: calc(100% - 16px);
    margin: 8px;
  }
  .map-legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 5px 8px;
    background: var(--inga-panel);
    border: 1px solid var(--inga-border);
    border-radius: 6px;
    font-size: 11px;
    color: var(--inga-muted);
  }
  #map-toolbar button {
    border: 1px solid var(--inga-border);
    border-radius: 5px;
    color: var(--inga-text);
    background: var(--inga-panel);
    cursor: pointer;
  }
  #map-toolbar button:hover {
    background: var(--inga-hover);
  }
  #map-toolbar button:focus-visible, #map-toolbar input:focus-visible {
    outline: 2px solid var(--inga-accent);
    outline-offset: 2px;
  }
  .map-mode, .map-scope { display: inline-flex; gap: 2px; padding: 2px; background: var(--inga-canvas); border: 1px solid var(--inga-border); border-radius: 6px; }
  #map-toolbar :is(.map-mode, .map-scope) button { border: 0; padding: 4px 9px; color: var(--inga-muted); background: transparent; font-size: 11px; }
  #map-toolbar :is(.map-mode, .map-scope) button:hover { color: var(--inga-text); background: var(--inga-hover); }
  #map-toolbar :is(.map-mode, .map-scope) button[aria-pressed="true"],
  #map-toolbar #sync-button[aria-pressed="true"] {
    background: var(--inga-surface);
    color: var(--inga-text);
    box-shadow: 0 1px 4px var(--inga-shadow);
    font-weight: 600;
  }
  #impact-scope[hidden] { display: none; }
  #map-toolbar .map-scope button:disabled { opacity: 0.6; cursor: default; }
  #panel[data-mode="services"] .rank-columns { display: none; }
  #panel[data-mode="services"] .service-header { border-bottom: 0; }
  #panel[data-mode="services"] .service:has(.file[data-focused="true"], .file.ring-2) { border-color: var(--inga-impact); }
  #panel[data-mode="files"] .declarations { max-height: 250px; overflow-y: auto; scrollbar-width: thin; }
  .map-actions { display: inline-flex; align-items: center; gap: 4px; }
  #map-toolbar .map-actions button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 28px;
    padding: 4px 7px;
    white-space: nowrap;
  }
  #map-toolbar .map-actions button[hidden],
  #map-toolbar .map-actions button.hidden { display: none; }
  #map-toolbar .map-actions .map-icon { padding: 5px; }
  #map-toolbar .map-icon svg { display: block; fill: currentColor; }
  #map-toolbar #show-all { border: 0; }
  #map-toolbar #refresh-button { color: var(--inga-accent); font-weight: 600; }
  .legend-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    display: inline-block;
    margin-right: 4px;
  }
  .service {
    box-sizing: border-box;
    width: max-content;
    min-width: 284px;
    border: 1px solid var(--inga-border);
    background: var(--inga-panel);
    border-radius: 12px;
    box-shadow: 0 4px 16px var(--inga-shadow);
  }
  .service-header {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 12px;
    border-bottom: 1px solid var(--inga-divider);
    color: var(--inga-text);
  }
  .service-name {
    font-size: 13px;
    font-weight: 650;
    overflow-wrap: anywhere;
  }
  .service-summary { color: var(--inga-muted); font-size: 11px; margin-left: auto; }
  .rank-columns {
    display: flex;
    align-items: flex-start;
    gap: 84px;
    margin: 62px 68px 18px 36px;
  }
  .rank-column {
    display: flex;
    flex-direction: column;
    gap: 18px;
    width: 190px;
    flex: 0 0 190px;
  }
  .file {
    box-sizing: border-box;
    position: relative;
    width: 100%;
    border: 1px solid var(--inga-border);
    border-radius: 9px;
    background: var(--inga-surface);
    overflow: hidden;
    box-shadow: 0 3px 9px var(--inga-shadow);
  }
  .file:hover { border-color: var(--inga-muted); }
  .file[data-muted="true"] { opacity: 0.46; filter: grayscale(0.85); }
  .file[data-muted="true"]:hover, .file[data-muted="true"]:focus-within { opacity: 1; filter: none; }
  #panel[data-mode="services"] .service[data-muted="true"] { opacity: 0.46; filter: grayscale(0.85); }
  .file[data-changed="true"] { border-color: var(--inga-accent); }
  .file[data-focused="true"] { border-color: var(--inga-impact); box-shadow: 0 0 0 1px var(--inga-impact); }
  .file-heading {
    display: grid;
    grid-template-columns: 18px minmax(0, 1fr) 15px;
    align-items: center;
    gap: 8px;
    width: 100%;
    text-align: left;
    padding: 11px 10px 9px;
    cursor: pointer;
    color: var(--inga-text);
    background: transparent;
    border: 0;
  }
  .file-heading:hover { background: var(--inga-hover); }
  .file-heading:focus-visible { outline: 2px solid var(--inga-accent); outline-offset: -3px; }
  .file-icon { width: 18px; height: 18px; color: var(--inga-muted); }
  .file[data-changed="true"] .file-icon { color: var(--inga-accent); }
  .file-label { min-width: 0; }
  .file-heading .name { display: block; font-size: 12px; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .file-directory { display: block; color: var(--inga-muted); font-size: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-top: 2px; }
  #file-tooltip {
    position: fixed;
    z-index: 100;
    box-sizing: border-box;
    width: max-content;
    max-width: 420px;
    padding: 7px 10px;
    border: 1px solid var(--inga-border);
    border-radius: 6px;
    background: var(--inga-panel);
    color: var(--inga-text);
    box-shadow: 0 4px 12px var(--inga-shadow);
    pointer-events: none;
    overflow-wrap: anywhere;
    font-size: 12px;
  }
  #file-tooltip[hidden] { display: none; }
  #file-tooltip-name { font-weight: 650; }
  #file-tooltip-directory { margin-top: 3px; font-size: 11px; color: var(--inga-muted); }
  .file-chevron { width: 14px; height: 14px; color: var(--inga-muted); transition: transform 120ms ease; }
  .file-heading[aria-expanded="true"] .file-chevron { transform: rotate(180deg); }
  .file-meta { grid-column: 2 / -1; display: flex; align-items: center; justify-content: space-between; gap: 4px; color: var(--inga-muted); font-size: 10px; }
  .file-status { border: 1px solid var(--inga-border); border-radius: 4px; padding: 1px 4px; line-height: 14px; }
  .file[data-changed="true"] .file-status { color: var(--inga-accent); background: var(--inga-accent-soft); border-color: transparent; }
  .file-status:empty { display: none; }
  .overview-edge { pointer-events: stroke; }
  .overview-edge.hover-muted { opacity: 0.08; }
  .overview-edge.hover-active { stroke-width: 2; opacity: 1; }
  .declarations { position: relative; list-style: none; border-top: 1px solid var(--inga-divider); margin: 0; padding: 4px 0; }
  .declarations::before { content: ''; display: block; height: var(--inga-list-height, 0px); }
  .service[hidden], .file[hidden], .declarations[hidden] { display: none; }
  .declaration { box-sizing: border-box; position: absolute; left: 0; right: 0; height: 29px; background-color: var(--inga-surface); color: var(--inga-text); padding: 2px 24px; }
  .declaration[data-internal-related="true"]:not(.declaration-select-changed):not(.declaration-select-impacted) {
    background-color: color-mix(in srgb, var(--inga-impact) 10%, var(--inga-surface));
  }
  .declaration .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; padding: 0; margin: 0; }
  .symbol-port { fill: var(--inga-surface); stroke: var(--inga-edge); stroke-width: 1.5; }
  .symbol-port.selected { stroke: var(--inga-impact); fill: var(--inga-impact); }
  .symbol-port.changed-selection { stroke: var(--inga-accent); fill: var(--inga-accent); }
  .symbol-loading { fill: none; stroke: var(--inga-impact); stroke-width: 1.6; stroke-dasharray: 13 32; stroke-linecap: round; transform-box: fill-box; transform-origin: center; animation: symbol-searching 0.9s linear infinite; }
  @keyframes symbol-searching { to { transform: rotate(360deg); } }
  .declaration[data-related="true"]:not([data-changed="true"]) .name { color: var(--inga-impact); }
  .declaration[data-changed="true"] .name { color: var(--inga-accent); }
  .declaration-hover {
    background-color: var(--inga-hover);
  }
  .declaration-select-impacted {
    background-color: var(--inga-impact-soft);
  }
  .declaration-select-changed {
    background-color: var(--inga-accent-soft);
  }

  .edge-select-impacted, .edge-select-changed, .overview-edge.hover-active .edge-line:not(.edge-select-impacted):not(.edge-select-changed) {
    stroke-dasharray: 6 5;
    stroke-linecap: round;
    animation: edge-reference-flow 0.85s linear infinite;
  }
  @keyframes edge-reference-flow {
    to { stroke-dashoffset: -11; }
  }
  @media (prefers-reduced-motion: reduce) {
    .edge-select-impacted, .edge-select-changed, .overview-edge.hover-active .edge-line:not(.edge-select-impacted):not(.edge-select-changed), .symbol-loading {
      animation: none;
    }
  }

  .connection-button-enable {
    fill: var(--inga-accent);
  }
  .connection-button-disable {
    fill: var(--inga-muted);
  }

  #map-toolbar #sync-button[aria-pressed="false"] {
    color: var(--inga-muted);
    background: var(--inga-canvas);
  }
  #map-toolbar #sync-button[aria-pressed="false"]:hover {
    color: var(--inga-text);
    background: var(--inga-hover);
  }

`);

export default class ServiceGraph extends withTwind(HTMLElement) {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.adoptedStyleSheets = [sheet.target];
    this.shadowRoot.innerHTML = `
      <div id="panel" class="relative" data-mode="files">
        <div id="edges" class="absolute z-10 pointer-events-none" aria-hidden="true"></div>
        <div id="nodes" class="absolute w-full h-full"></div>
        <div id="ports" class="absolute z-40 pointer-events-none" aria-hidden="true"></div>
        <div id="map-toolbar">
          <div class="map-legend">
            <span><i class="legend-dot" style="background:var(--inga-accent)"></i>Changed file</span>
            <span><i class="legend-dot" style="background:var(--inga-impact)"></i>Selected impact</span>
            <span title="Arrows point from callers to the code they reference, including indirect dependencies">References</span>
            <div class="map-mode" role="group" aria-label="Detail level">
              <button type="button" data-mode="services" aria-pressed="false" title="Show service connections">Service</button>
              <button type="button" data-mode="files" aria-pressed="true" title="Show file connections">File</button>
              <button type="button" data-mode="symbols" aria-pressed="false" title="Show symbol connections">Symbol</button>
            </div>
            <div class="map-scope" id="impact-scope" role="group" aria-label="Impact scope" hidden>
              <button type="button" data-scope="all" aria-pressed="true" disabled>All</button>
              <button type="button" data-scope="production" aria-pressed="false" disabled>Production</button>
              <button type="button" data-scope="test" aria-pressed="false" disabled>Tests</button>
            </div>
            <div class="map-actions">
              <button id="show-all" title="Show all files" hidden class="font-medium text-gray-700 hover:text-blue-600">Show all</button>
              <button id="refresh-button" type="button" title="Load updated analysis results" hidden>Refresh</button>
              <button id="sync-button" class="map-icon" title="Auto sync" aria-label="Auto sync" aria-pressed="false">
                <div aria-hidden="true">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16"><path d="M1.705 8.005a.75.75 0 0 1 .834.656 5.5 5.5 0 0 0 9.592 2.97l-1.204-1.204a.25.25 0 0 1 .177-.427h3.646a.25.25 0 0 1 .25.25v3.646a.25.25 0 0 1-.427.177l-1.38-1.38A7.002 7.002 0 0 1 1.05 8.84a.75.75 0 0 1 .656-.834ZM8 2.5a5.487 5.487 0 0 0-4.131 1.869l1.204 1.204A.25.25 0 0 1 4.896 6H1.25A.25.25 0 0 1 1 5.75V2.104a.25.25 0 0 1 .427-.177l1.38 1.38A7.002 7.002 0 0 1 14.95 7.16a.75.75 0 0 1-1.49.178A5.5 5.5 0 0 0 8 2.5Z"></path></svg>
                </div>
              </button>
              <button id="settings-button" class="map-icon" title="Settings" aria-label="Settings">
                <div aria-hidden="true">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16"><path d="M8 0a8.2 8.2 0 0 1 .701.031C9.444.095 9.99.645 10.16 1.29l.288 1.107c.018.066.079.158.212.224.231.114.454.243.668.386.123.082.233.09.299.071l1.103-.303c.644-.176 1.392.021 1.82.63.27.385.506.792.704 1.218.315.675.111 1.422-.364 1.891l-.814.806c-.049.048-.098.147-.088.294.016.257.016.515 0 .772-.01.147.038.246.088.294l.814.806c.475.469.679 1.216.364 1.891a7.977 7.977 0 0 1-.704 1.217c-.428.61-1.176.807-1.82.63l-1.102-.302c-.067-.019-.177-.011-.3.071a5.909 5.909 0 0 1-.668.386c-.133.066-.194.158-.211.224l-.29 1.106c-.168.646-.715 1.196-1.458 1.26a8.006 8.006 0 0 1-1.402 0c-.743-.064-1.289-.614-1.458-1.26l-.289-1.106c-.018-.066-.079-.158-.212-.224a5.738 5.738 0 0 1-.668-.386c-.123-.082-.233-.09-.299-.071l-1.103.303c-.644.176-1.392-.021-1.82-.63a8.12 8.12 0 0 1-.704-1.218c-.315-.675-.111-1.422.363-1.891l.815-.806c.05-.048.098-.147.088-.294a6.214 6.214 0 0 1 0-.772c.01-.147-.038-.246-.088-.294l-.815-.806C.635 6.045.431 5.298.746 4.623a7.92 7.92 0 0 1 .704-1.217c.428-.61 1.176-.807 1.82-.63l1.102.302c.067.019.177.011.3-.071.214-.143.437-.272.668-.386.133-.066.194-.158.211-.224l.29-1.106C6.009.645 6.556.095 7.299.03 7.53.01 7.764 0 8 0Zm-.571 1.525c-.036.003-.108.036-.137.146l-.289 1.105c-.147.561-.549.967-.998 1.189-.173.086-.34.183-.5.29-.417.278-.97.423-1.529.27l-1.103-.303c-.109-.03-.175.016-.195.045-.22.312-.412.644-.573.99-.014.031-.021.11.059.19l.815.806c.411.406.562.957.53 1.456a4.709 4.709 0 0 0 0 .582c.032.499-.119 1.05-.53 1.456l-.815.806c-.081.08-.073.159-.059.19.162.346.353.677.573.989.02.03.085.076.195.046l1.102-.303c.56-.153 1.113-.008 1.53.27.161.107.328.204.501.29.447.222.85.629.997 1.189l.289 1.105c.029.109.101.143.137.146a6.6 6.6 0 0 0 1.142 0c.036-.003.108-.036.137-.146l.289-1.105c.147-.561.549-.967.998-1.189.173-.086.34-.183.5-.29.417-.278.97-.423 1.529-.27l1.103.303c.109.029.175-.016.195-.045.22-.313.411-.644.573-.99.014-.031.021-.11-.059-.19l-.815-.806c-.411-.406-.562-.957-.53-1.456a4.709 4.709 0 0 0 0-.582c-.032-.499.119-1.05.53-1.456l.815-.806c.081-.08.073-.159.059-.19a6.464 6.464 0 0 0-.573-.989c-.02-.03-.085-.076-.195-.046l-1.102.303c-.56.153-1.113.008-1.53-.27a4.44 4.44 0 0 0-.501-.29c-.447-.222-.85-.629-.997-1.189l-.289-1.105c-.029-.11-.101-.143-.137-.146a6.6 6.6 0 0 0-1.142 0ZM11 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM9.5 8a1.5 1.5 0 1 0-3.001.001A1.5 1.5 0 0 0 9.5 8Z"></path></svg>
                </div>
              </button>
            </div>
          </div>
          <settings-popup id="settings-popup" class="absolute"></settings-popup>
        </div>
      </div>

      <div id="file-tooltip" role="tooltip" hidden>
        <div id="file-tooltip-name"></div>
        <div id="file-tooltip-directory"></div>
      </div>

      <template id="service-template">
        <div class="service absolute cursor-move select-none">
          <div class="service-header">
            <button id="connection-button" class="relative hover:bg-gray-200 hover:rounded-full p-2" title="Add caller hint">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="13" height="13"><path d="M6.122.392a1.75 1.75 0 0 1 1.756 0l5.25 3.045c.54.313.872.89.872 1.514V7.25a.75.75 0 0 1-1.5 0V5.677L7.75 8.432v6.384a1 1 0 0 1-1.502.865L.872 12.563A1.75 1.75 0 0 1 0 11.049V4.951c0-.624.332-1.2.872-1.514ZM7.125 1.69a.248.248 0 0 0-.25 0l-4.63 2.685L7 7.133l4.755-2.758ZM1.5 11.049a.25.25 0 0 0 .125.216l4.625 2.683V8.432L1.5 5.677Zm11.672-.282L11.999 12h3.251a.75.75 0 0 1 0 1.5h-3.251l1.173 1.233a.75.75 0 1 1-1.087 1.034l-2.378-2.5a.75.75 0 0 1 0-1.034l2.378-2.5a.75.75 0 0 1 1.087 1.034Z"></path></svg>
            </button>
            <span class="service-name"></span>
            <span class="service-summary"></span>
          </div>
          <div class="errors relative"></div>
          <div class="rank-columns"></div>
        </div>
      </template>

      <template id="error-template">
        <div class="error flex items-center rounded bg-red-100 text-red-700 mt-2 mx-3 px-4 py-2">
          <div class="fill-red-700">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16"><path d="M2.343 13.657A8 8 0 1 1 13.658 2.343 8 8 0 0 1 2.343 13.657ZM6.03 4.97a.751.751 0 0 0-1.042.018.751.751 0 0 0-.018 1.042L6.94 8 4.97 9.97a.749.749 0 0 0 .326 1.275.749.749 0 0 0 .734-.215L8 9.06l1.97 1.97a.749.749 0 0 0 1.275-.326.749.749 0 0 0-.215-.734L9.06 8l1.97-1.97a.749.749 0 0 0-.326-1.275.749.749 0 0 0-.734.215L8 6.94Z"></path></svg>
          </div>
          <span class="message ml-2"></span>
        </div>
      </template>

      <template id="file-template">
        <div class="file z-30">
          <button class="file-heading" type="button" aria-expanded="false">
            <svg class="file-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M5 2.5h6l4 4v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1Z"/><path d="M11 2.5v4h4M7 10h5M7 13h5" stroke-linecap="round"/></svg>
            <span class="file-label"><span class="name"></span><span class="file-directory"></span></span>
            <svg class="file-chevron" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m4 6 4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span class="file-meta"><span class="file-count"></span><span class="file-status"></span></span>
          </button>
          <ul class="declarations"></ul>
        </div>
      </template>

      <template id="declaration-template">
        <li class="declaration flex items-center">
          <p class="name hover:underline hover:cursor-pointer"></p>
        </li>
      </template>

    `;

    this.panel = this.shadowRoot.querySelector('#panel');
    this.nodes = this.shadowRoot.querySelector('#nodes');
    this.edges = this.shadowRoot.querySelector('#edges');
    this.ports = this.shadowRoot.querySelector('#ports');
    this.fileTooltip = this.shadowRoot.querySelector('#file-tooltip');
    this.serviceTemplate = this.shadowRoot.querySelector('#service-template');
    this.errorTemplate = this.shadowRoot.querySelector('#error-template');
    this.fileTemplate = this.shadowRoot.querySelector('#file-template');
    this.declarationTemplate = this.shadowRoot.querySelector('#declaration-template');
    this.errors = [];
    this.callerHints = new Map();
    this.filesChangedKeys = new Set();
    this.searchingKeys = new Set();
    this.progressKeys = new Set();
    this.declarations = new Map();
    this.declarationPositions = new Map();
    this.nearFiles = new Set();
    this.relatedKeys = new Set();
    this.internalNeighbors = new Map();
    this.internalSelection = new Set();
    this.internalHighlighted = new Set();
    this.hoveredDeclaration = null;
    this.files = new Set();
    this.routes = [];
    this.layoutColumns = [];
    this.focusEdges = true;
    this.expandedFiles = new Set();
    this.selectEntrypoint = '';
    this.selectEntrypointState = selectState.NORMAL;
    this.selectDeclaration = '';
    this.selectDeclarations = new Set();
    this.callbackStateChanged = () => {};
    this.callbackConnectionPressed = () => {};
    this.callbackDeclarationPressed = () => {};
    this.callbackFocusCleared = () => {};

    const modeButtons = this.shadowRoot.querySelectorAll('.map-mode button');
    const setDetail = (button) => {
      const mode = button.dataset.mode;
      if (this.panel.dataset.mode === mode) return;
      this.fileTooltip.hidden = true;
      this.focusEdges = mode !== 'symbols';
      this.setFileHover(null);
      this.panel.dataset.mode = mode;
      for (const item of modeButtons) item.setAttribute('aria-pressed', String(item === button));
      for (const file of this.files) {
        this.setFileExpanded(file, mode === 'symbols' || this.expandedFiles.has(file.dataset.key));
      }
      this.relayout(undefined, true);
    };
    modeButtons.forEach((button) => button.addEventListener('click', () => setDetail(button)));
    this.shadowRoot.querySelectorAll('#impact-scope button').forEach((button) => {
      button.addEventListener('click', () => {
        if (button.getAttribute('aria-pressed') === 'true') return;
        this.setImpactScope(button.dataset.scope);
        this.dispatchEvent(new CustomEvent('impactscopechange', { detail: button.dataset.scope }));
      });
    });
    this.shadowRoot.querySelector('#show-all').addEventListener('click', () => {
      this.callbackFocusCleared();
    });

    this.shadowRoot.querySelector('#refresh-button').addEventListener('click', () => {
      this.dispatchEvent(new Event('refreshreport'));
    });
    const syncButton = this.shadowRoot.querySelector('#sync-button');
    const handleSelectSyncButton = () => {
      if (this.enableSync) {
        this.callbackStateChanged(selectState.SELECT);
      } else {
        this.unselectChanged();
        this.scheduleConnections();
        this.callbackStateChanged(selectState.NORMAL);
      }
    };
    handleSelectSyncButton();
    syncButton.addEventListener('click', () => {
      this.enableSync = !this.enableSync;
      handleSelectSyncButton();
    });
    const settingsPopup = this.shadowRoot.querySelector('#settings-popup');
    settingsPopup.onClose = () => settingsPopup.close();
    this.shadowRoot.querySelector('#settings-button').addEventListener('click', (e) => {
      if (this.callbackSettingsPressed) {
        this.callbackSettingsPressed();
        e.stopPropagation();
        return;
      }
      settingsPopup.style.right = '7px';
      const toolbarTop = this.shadowRoot.querySelector('#map-toolbar').getBoundingClientRect().top;
      settingsPopup.style.top = `${e.currentTarget.getBoundingClientRect().bottom - toolbarTop + 5}px`;
      settingsPopup.open();
      e.stopPropagation();
    });
  }

  connectedCallback() {
    super.connectedCallback?.();
    if (!this.renderer) this.renderer = new ConnectionRenderer(this, this.panel, this.edges, this.ports);
    this.fileObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) this.nearFiles.add(entry.target);
        else this.nearFiles.delete(entry.target);
        this.refreshFileRows(entry.target);
      }
    }, { root: this, rootMargin: '160px' });
    this.rowScroll = () => {
      this.fileTooltip.hidden = true;
      this.scheduleRows();
    };
    this.addEventListener('scroll', this.rowScroll, { passive: true });
    if (this.graphs) this.scheduleRender();
  }

  disconnectedCallback() {
    this.renderer?.dispose();
    this.renderer = null;
    this.fileObserver?.disconnect();
    this.nearFiles.clear();
    this.removeEventListener('scroll', this.rowScroll);
    for (const frame of [this.renderFrame, this.layoutFrame, this.portFrame, this.progressFrame, this.rowFrame]) cancelAnimationFrame(frame);
    this.renderFrame = this.layoutFrame = this.portFrame = this.progressFrame = this.rowFrame = null;
    super.disconnectedCallback?.();
  }

  setData({ graphs, layouts, filesChangedKeys, searchingKeys, testFiles = [], errors, callerHints, repoUrl, prNumber, state }) {
    this.graphs = graphs;
    this.graphLayouts = layouts;
    this.testFiles = new Set(testFiles);
    this.filesChangedKeys = new Set(filesChangedKeys);
    this.searchingKeys = new Set(searchingKeys);
    this.errors = errors;
    this.callerHints = new Map(Object.entries(callerHints));
    this.repoUrl = repoUrl;
    this.prNumber = prNumber;
    this.state = state;
    this.selectEntrypointState = selectState.NORMAL;
    this.selectEntrypoint = '';
    this.selectedFilePath = null;
    this.shadowRoot.querySelector('#sync-button').classList.toggle('hidden', Boolean(repoUrl));
    this.scheduleRender();
  }

  scheduleRender() {
    if (this.renderFrame) return;
    this.renderFrame = requestAnimationFrame(() => {
      this.renderFrame = null;
      this.render();
    });
  }

  showImpactScope() {
    this.shadowRoot.querySelector('#impact-scope').hidden = false;
  }

  setImpactScope(scope) {
    for (const button of this.shadowRoot.querySelectorAll('#impact-scope button')) {
      button.disabled = false;
      button.setAttribute('aria-pressed', String(button.dataset.scope === scope));
    }
  }

  get enableSync() {
    return this.getAttribute('enablesync') === 'true';
  }

  set enableSync(value) {
    this.setAttribute('enablesync', value);
  }

  setRefreshAvailable(available) {
    this.shadowRoot.querySelector('#refresh-button').hidden = !available;
  }

  set onSettingsPressed(callback) {
    this.callbackSettingsPressed = callback;
    const button = this.shadowRoot.querySelector('#settings-button');
    button.title = 'Inga plugin settings';
    button.setAttribute('aria-label', button.title);
  }

  set onStateChanged(callback) {
    this.callbackStateChanged = callback;
  }

  set onConnectionPressed(callback) {
    this.callbackConnectionPressed = callback;
  }

  set onDeclarationPressed(callback) {
    this.callbackDeclarationPressed = callback;
  }

  set onFocusCleared(callback) {
    this.callbackFocusCleared = callback;
  }

  static get observedAttributes() {
    return ['src', 'errors', 'callerhints', 'fileschangedkeys', 'searchingkeys', 'analysisprogress', 'state', 'enablesync', 'repourl', 'prnumber', 'entrypointselect'];
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (name === 'src') {
      this.graphs = JSON.parse(newValue);
      this.graphLayouts = null;
      this.scheduleRender();
    }
    if (name === 'errors') {
      this.errors = JSON.parse(newValue);
      this.scheduleRender();
    }
    if (name === 'callerhints') {
      this.callerHints = new Map(Object.entries(JSON.parse(newValue)));
      this.scheduleRender();
    }
    if (name === 'fileschangedkeys') {
      this.filesChangedKeys = new Set(JSON.parse(newValue));
      this.scheduleRender();
    }
    if (name === 'searchingkeys') {
      this.searchingKeys = new Set(JSON.parse(newValue));
      this.schedulePorts();
    }
    if (name === 'analysisprogress') {
      const progress = JSON.parse(newValue);
      this.progressKeys = new Set(progress.analyzing ? (progress.positions || []).map(graph.getPosKey) : []);
      this.schedulePorts();
    }
    if (name === 'enablesync') {
      this.shadowRoot.querySelector('#sync-button').setAttribute('aria-pressed', String(this.enableSync));
    }
    if (name === 'state') {
      if (!this.enableSync) {
        return;
      }

      const previousKey = graph.getPosKey(this.state?.didChange);
      this.state = JSON.parse(newValue);
      const nextKey = graph.getPosKey(this.state?.didChange);
      if (this.selectEntrypointState === selectState.SELECT) {
        if (!nextKey || nextKey === previousKey) return;
        this.callbackFocusCleared();
        if (this.selectEntrypointState === selectState.SELECT) {
          this.selectEntrypointState = selectState.NORMAL;
          this.selectEntrypoint = '';
          this.selectedFilePath = null;
          this.scheduleRender();
        }
        return;
      }
      if (previousKey === nextKey || this.renderFrame) return;
      this.unselectChanged();
      this.selectChanged();
      this.relayout(this.selectDeclaration);
    }
    if (name === 'repourl') {
      this.repoUrl = newValue;
      if (this.repoUrl) {
        this.shadowRoot.querySelector('#sync-button').classList.add('hidden');
      }
      this.scheduleRender();
    }
    if (name === 'prnumber') {
      this.prNumber = newValue;
      this.scheduleRender();
    }
    if (name === 'entrypointselect') {
      const obj = JSON.parse(newValue);
      const wasSelected = this.selectEntrypointState === selectState.SELECT;
      const selected = obj.state === selectState.SELECT;
      const filePath = selected ? obj.filePath || null : null;
      const changedFocus = selected !== wasSelected || (selected && (this.selectEntrypoint !== obj.posKey || this.selectedFilePath !== filePath));
      this.selectedFilePath = filePath;
      const previous = this.declarations.get(this.selectEntrypoint);
      previous?.classList.remove('declaration-hover');
      this.selectEntrypoint = obj.posKey;
      this.selectEntrypointState = obj.state;
      if (selected && changedFocus) {
        this.unselectChanged();
        this.selectDeclarations.clear();
        this.scheduleRender();
      } else if (!selected && wasSelected) {
        this.scheduleRender();
      }
      // Hovering a row only changes that row's highlight. Rebuilding every
      // SVG route during a long sidebar scroll is unnecessarily expensive.
      if (obj.state === selectState.OVER) this.declarations.get(obj.posKey)?.classList.add('declaration-hover');
    }
  }

  render() {
    this.fileTooltip.hidden = true;
    this.nodes.replaceChildren();
    this.declarations.clear();
    this.declarationPositions.clear();
    this.fileObserver?.disconnect();
    this.nearFiles.clear();
    this.files.clear();
    this.relatedKeys.clear();
    this.internalNeighbors.clear();
    this.internalSelection.clear();
    this.internalHighlighted.clear();
    this.hoveredDeclaration = null;
    this.selectDeclaration = '';
    this.selectDeclarations = new Set();
    this.routes = [];
    this.hoveredFilePath = null;
    this.hoveredFilePaths = null;
    this.renderer?.setHover(null);
    this.layoutColumns = [];
    this.renderedServices = new Set();
    if (!this.graphs) return;
    this.fileSelectionKeys = new Set();
    if (this.selectEntrypointState === selectState.SELECT) {
      if (this.selectedFilePath) {
        this.fileSelectionKeys = this.fileKeys(this.selectedFilePath);
      } else {
        this.selectDeclaration = this.filesChangedKeys.has(this.selectEntrypoint) ? this.selectEntrypoint : '';
        this.selectDeclarations = this.selectDeclaration
          ? graph.findParentDeclarationKeysByKey(this.selectDeclaration, this.graphs) : new Set();
      }
    }
    this.shadowRoot.querySelector('#show-all').hidden = this.selectEntrypointState !== selectState.SELECT;
    for (let i = 0; i < this.graphs.length; i += 1) {
      this.renderGraph(this.graphs[i], i);
    }
    const selected = this.selectEntrypointState === selectState.SELECT ? this.ensureDeclaration(this.selectEntrypoint) : null;
    if (this.selectedFilePath) {
      for (const file of this.files) {
        if (file.dataset.path === this.selectedFilePath) file.dataset.focused = 'true';
      }
    }
    if (selected && this.selectEntrypointState === selectState.SELECT) {
      selected.classList.add(this.selectDeclaration ? 'declaration-select-changed' : 'declaration-select-impacted');
      const file = selected.closest('.file');
      file.dataset.focused = 'true';
      if (this.selectDeclaration) file.classList.add('ring-2');
    }
    if (this.enableSync && this.selectEntrypointState !== selectState.SELECT) {
      this.unselectChanged();
      this.selectChanged();
    }
    const targetKey = this.selectEntrypointState === selectState.SELECT ? this.selectEntrypoint : this.selectDeclaration;
    this.relayout(targetKey);
  }

  relayout(targetKey, immediate = false) {
    if (targetKey) {
      this.ensureDeclaration(targetKey);
      this.pendingTarget = targetKey;
    }
    if (this.layoutFrame && !immediate) return;
    cancelAnimationFrame(this.portFrame);
    this.portFrame = null;
    const update = () => {
      this.layoutFrame = null;
      if (!this.graphs) return;
      const targetKey = this.pendingTarget;
      this.pendingTarget = null;
      this.layoutServices();
      this.scheduleRows();
      const target = this.declarations.get(targetKey);
      const activeKey = this.selectEntrypointState === selectState.SELECT ? this.selectEntrypoint : this.selectDeclaration;
      if (targetKey === activeKey) {
        if (this.selectedFilePath) {
          const file = [...this.files].find((item) => item.dataset.path === this.selectedFilePath);
          if (file) this.scrollToTarget(this.panel.dataset.mode === 'services' ? file.closest('.service') : file.querySelector('.file-heading'));
        } else if (target && this.panel.dataset.mode !== 'services') this.scrollToDeclaration(target);
      }
      this.renderEdges();
    };
    if (immediate) {
      cancelAnimationFrame(this.layoutFrame);
      update();
    } else {
      this.layoutFrame = requestAnimationFrame(update);
    }
  }

  ensureDeclaration(key) {
    const info = this.declarationPositions.get(key);
    if (!info) return null;
    const { file, index } = info;
    this.expandedFiles.add(file.dataset.key);
    this.setFileExpanded(file, true);
    const list = file.declarationList;
    const top = index * declarationHeight + declarationPadding;
    if (this.focusEdges && (top < list.scrollTop || top + declarationHeight > list.scrollTop + list.clientHeight)) {
      list.scrollTop = top - Math.max(0, (list.clientHeight - declarationHeight) / 2);
    }
    this.refreshFileRows(file, index);
    return this.declarations.get(key);
  }

  setFileExpanded(file, expanded) {
    file.declarationList.hidden = !expanded;
    file.querySelector('.file-heading').setAttribute('aria-expanded', String(expanded));
    this.refreshFileRows(file);
  }

  scheduleRows() {
    if (this.rowFrame) return;
    this.rowFrame = requestAnimationFrame(() => {
      this.rowFrame = null;
      for (const file of this.nearFiles) this.refreshFileRows(file);
    });
  }

  refreshFileRows(file, targetIndex = null) {
    const list = file.declarationList;
    if (!list || !this.files.has(file)) return;
    const wanted = new Set();
    if (!list.hidden && this.nearFiles.has(file)) {
      const viewport = this.getBoundingClientRect();
      const bounds = list.getBoundingClientRect();
      const start = Math.max(0, Math.floor((list.scrollTop + Math.max(0, viewport.top - bounds.top) - declarationPadding) / declarationHeight) - 6);
      const visibleBottom = Math.min(bounds.bottom, viewport.bottom);
      const end = Math.min(file.declarationData.length, Math.ceil((list.scrollTop + Math.max(0, visibleBottom - bounds.top) - declarationPadding) / declarationHeight) + 6);
      for (let index = start; index < end; index += 1) wanted.add(index);
    }
    if (!list.hidden && targetIndex !== null) wanted.add(targetIndex);
    const pending = this.declarationPositions.get(this.pendingTarget);
    if (!list.hidden && pending?.file === file) wanted.add(pending.index);
    for (const [index, declaration] of file.mountedRows) {
      if (wanted.has(index)) continue;
      declaration.remove();
      file.mountedRows.delete(index);
      const { key } = file.declarationData[index];
      if (this.declarations.get(key) === declaration) this.declarations.delete(key);
      if (this.hoveredDeclaration === key) {
        this.hoveredDeclaration = null;
        this.updateInternalHighlights();
      }
    }
    if (!wanted.size) return;
    const fragment = document.createDocumentFragment();
    for (const index of wanted) {
      if (file.mountedRows.has(index)) continue;
      fragment.appendChild(this.mountDeclaration(file, index));
    }
    if (fragment.childNodes.length) list.appendChild(fragment);
  }

  layoutServices() {
    // Batch all geometry reads before changing positions to avoid repeated
    // forced layout when several service cards are present.
    const measured = this.layoutColumns.map((entries) => entries?.filter((card) => !card.hidden).map((card) => ({ card, width: card.offsetWidth, height: card.offsetHeight })));
    let left = 24;
    let height = 0;
    for (const column of measured) {
      if (!column?.length) continue;
      let top = 64;
      let width = 0;
      for (const entry of column) {
        entry.card.style.left = `${left}px`;
        entry.card.style.top = `${top}px`;
        top += entry.height + 24;
        width = Math.max(width, entry.width);
      }
      left += width + 76;
      height = Math.max(height, top);
    }
    this.renderer?.resetViewportBounds();
    this.panel.style.width = `${Math.max(this.clientWidth, left)}px`;
    this.panel.style.height = `${Math.max(this.clientHeight, height)}px`;
  }

  renderGraph(g, i, depth = 0) {
    if (this.renderedServices.has(g.service)) return;
    this.renderedServices.add(g.service);
    const serviceRoot = document.importNode(this.serviceTemplate.content, true);
    const service = serviceRoot.querySelector('.service');
    service.dataset.service = g.service;
    service.dataset.key = g.service;
    service.style.left = `${depth * 800 + 30}px`;
    service.style.top = `${i * 150 + 30}px`;
    service.querySelector('.service-name').textContent = g.service.split('/').filter(Boolean).pop() || g.service;
    service.querySelector('.service-name').title = g.service;
    (this.layoutColumns[depth] ||= []).push(service);

    const connectionButton = service.querySelector('#connection-button');
    connectionButton.classList.add(this.callerHints.get(g.service)
      ? 'connection-button-enable' : 'connection-button-disable');
    connectionButton.addEventListener('click', (e) => {
      e.stopPropagation();
      this.callbackConnectionPressed(g.service, e.currentTarget);
    });

    const error = this.errors.find((e) => e.service === g.service);
    if (error) {
      const errorRoot = document.importNode(this.errorTemplate.content, true);
      const errorDom = errorRoot.querySelector('.error');
      errorDom.querySelector('.message').innerHTML = 'Signature loading failed. Please recompile this project.';
      service.querySelector('.errors').appendChild(errorDom);
    }

    service.addEventListener('mousedown', (e) => {
      if (e.target.closest('button, .file')) return;
      const panelRect = this.panel.getBoundingClientRect();
      const offsetX = panelRect.left + e.clientX - service.getBoundingClientRect().left;
      const offsetY = panelRect.top + e.clientY - service.getBoundingClientRect().top;

      const drag = (de) => {
        service.style.left = `${de.clientX - offsetX}px`;
        service.style.top = `${de.clientY - offsetY}px`;

        this.scheduleConnections();
      };

      document.addEventListener('mousemove', drag);
      document.addEventListener('mouseup', () => {
        document.removeEventListener('mousemove', drag);
      }, { once: true });
    });

    const precomputed = this.graphLayouts?.get(g.service);
    const { impacted, origins } = precomputed || graph.groupFileDeclarations(g.innerConnections);
    const changed = new Set(origins.map((file) => file.path));
    const files = [...origins, ...impacted];
    const ranks = precomputed ? precomputed.ranks : rankFiles(files, g.innerConnections, null, this.testFiles);
    const countChanged = files.filter((file) => changed.has(file.path)).length;
    service.querySelector('.service-summary').textContent = `${files.length} files · ${countChanged} changed`;
    for (const [rank, entries] of ranks.entries()) {
      const column = document.createElement('div');
      column.className = 'rank-column';
      service.querySelector('.rank-columns').appendChild(column);
      for (const file of entries) this.renderFile(file, column, changed.has(file.path), g.service, rank);
    }
    this.nodes.appendChild(service);
    (g.neighbours || [])
      .forEach((c, ci) => c.neighbours.forEach((s) => this.renderGraph(s, ci, depth + 1)));
  }

  renderFile(pos, parent, changed, service, rank) {
    const fileRoot = document.importNode(this.fileTemplate.content, true);
    const file = fileRoot.querySelector('.file');
    file.dataset.changed = String(changed);
    file.dataset.rank = String(rank);
    const isTest = this.testFiles?.has(pos.path) || false;
    file.dataset.test = String(isTest);
    file.dataset.key = JSON.stringify([service, pos.path]);
    const parts = pos.path.split('/');
    const name = parts.pop();
    const directory = parts.join('/') || '.';
    const heading = file.querySelector('.file-heading');
    file.querySelector('.name').textContent = name;
    file.querySelector('.file-directory').textContent = directory;
    file.querySelector('.file-count').textContent = `${pos.declarations.length} ${pos.declarations.length === 1 ? 'symbol' : 'symbols'}`;
    file.querySelector('.file-status').textContent = changed ? 'Changed' : isTest ? 'Test' : '';
    heading.setAttribute('aria-description', pos.path);
    const showTooltip = () => this.showFileTooltip(heading, name, directory);
    heading.addEventListener('mouseenter', showTooltip);
    heading.addEventListener('focus', showTooltip);
    heading.addEventListener('mouseleave', () => { this.fileTooltip.hidden = true; });
    heading.addEventListener('blur', () => { this.fileTooltip.hidden = true; });
    file.dataset.path = pos.path;
    file.declarationList = file.querySelector('.declarations');
    file.declarationData = pos.declarations.map((dec) => ({ dec, key: graph.getPosKey(dec) }));
    file.mountedRows = new Map();
    file.declarationList.style.setProperty('--inga-list-height', `${file.declarationData.length * declarationHeight}px`);
    this.files.add(file);
    file.declarationData.forEach(({ key }, index) => {
      if (this.declarationPositions.has(key)) this.declarations.delete(key);
      this.declarationPositions.set(key, { file, index });
    });
    parent.appendChild(file);
    this.fileObserver?.observe(file);
    this.setFileExpanded(file, !this.focusEdges || this.expandedFiles.has(file.dataset.key));
    file.addEventListener('mouseenter', () => { if (this.focusEdges) this.setFileHover(file.dataset.path); });
    file.addEventListener('mouseleave', () => this.setFileHover(null));
    heading.addEventListener('click', () => {
      this.fileTooltip.hidden = true;
      const expanded = file.declarationList.hidden;
      if (expanded) this.expandedFiles.add(file.dataset.key);
      else this.expandedFiles.delete(file.dataset.key);
      this.setFileExpanded(file, expanded);
      this.relayout();
    });
    file.declarationList.addEventListener('scroll', () => {
      this.refreshFileRows(file);
      if (this.focusEdges) this.scheduleConnections();
    }, { passive: true });
  }

  showFileTooltip(heading, name, directory) {
    const tip = this.fileTooltip;
    const anchor = heading.getBoundingClientRect();
    const viewport = this.getBoundingClientRect();
    const left = Math.max(0, viewport.left) + 8;
    const right = Math.min(window.innerWidth, viewport.right) - 8;
    const top = Math.max(0, viewport.top) + 8;
    const bottom = Math.min(window.innerHeight, viewport.bottom) - 8;
    this.shadowRoot.querySelector('#file-tooltip-name').textContent = name;
    this.shadowRoot.querySelector('#file-tooltip-directory').textContent = directory;
    tip.style.maxWidth = `${Math.max(0, Math.min(420, right - left))}px`;
    tip.hidden = false;
    const { width, height } = tip.getBoundingClientRect();
    const below = anchor.bottom + 5;
    const y = below + height <= bottom ? below : anchor.top - height - 5;
    tip.style.left = `${Math.max(left, Math.min(anchor.left, right - width))}px`;
    tip.style.top = `${Math.max(top, Math.min(y, bottom - height))}px`;
  }

  mountDeclaration(file, index) {
    const { dec, key } = file.declarationData[index];
    const declarationRoot = document.importNode(this.declarationTemplate.content, true);
    const declaration = declarationRoot.querySelector('.declaration');
    declaration.style.top = `${declarationPadding + index * declarationHeight}px`;
    declaration.querySelector('.name').textContent = dec.name || `Line ${dec.line}`;
    declaration.querySelector('.name').title = `${dec.path}:${dec.line} — ${dec.name}`;
    declaration.dataset.key = key;
    declaration.dataset.changed = String(this.filesChangedKeys.has(key));
    if (this.relatedKeys.has(key)) declaration.dataset.related = 'true';
    if (this.internalHighlighted.has(key)) declaration.dataset.internalRelated = 'true';
    declaration.addEventListener('mouseenter', () => {
      this.hoveredDeclaration = key;
      this.updateInternalHighlights();
    });
    declaration.addEventListener('mouseleave', () => {
      if (this.hoveredDeclaration !== key) return;
      this.hoveredDeclaration = null;
      this.updateInternalHighlights();
    });
    if (key === this.selectDeclaration) declaration.classList.add('declaration-select-changed');
    else if (key === this.selectEntrypoint && this.selectEntrypointState === selectState.SELECT) declaration.classList.add('declaration-select-impacted');
    declaration.querySelector('.name').addEventListener('click', () => {
      if (this.repoUrl) {
        toSha256(dec.path).then((sha) => {
          window.open(`${this.repoUrl}/pull/${this.prNumber}/files#diff-${sha}R${dec.line}`, '_blank');
        });
      } else this.callbackDeclarationPressed(dec);
    });
    file.mountedRows.set(index, declaration);
    if (this.declarationPositions.get(key)?.file === file) this.declarations.set(key, declaration);
    return declaration;
  }

  scheduleConnections() {
    if (this.layoutFrame || this.portFrame) return;
    this.portFrame = requestAnimationFrame(() => {
      this.portFrame = null;
      this.renderEdges();
    });
  }

  schedulePorts() {
    if (this.progressFrame || this.layoutFrame || this.portFrame) return;
    this.progressFrame = requestAnimationFrame(() => {
      this.progressFrame = null;
      this.renderPorts(this.routes);
    });
  }

  edgeEndpoint(key, endpointCache, listBounds) {
    if (endpointCache.has(key)) return endpointCache.get(key);
    const info = this.declarationPositions.get(key);
    if (!info) return null;
    const { file, index } = info;
    const list = file.declarationList;
    let endpoint = this.panel.dataset.mode === 'services' ? file.closest('.service') : file;
    if (endpoint === file && !list.hidden) {
      if (!listBounds.has(file)) listBounds.set(file, { bounds: list.getBoundingClientRect(), scrollTop: list.scrollTop, clientTop: list.clientTop });
      const { bounds, scrollTop, clientTop } = listBounds.get(file);
      const top = bounds.top + clientTop + declarationPadding + index * declarationHeight - scrollTop;
      if (!this.focusEdges || (top >= bounds.top - 1 && top + declarationHeight <= bounds.bottom + 1)) {
        // Virtual rows have exactly the same geometry as mounted rows. Edges
        // crossing the viewport therefore keep their real symbol endpoints.
        const rect = { top, height: declarationHeight, left: bounds.left, right: bounds.right };
        endpoint = { dataset: { key }, closest: (selector) => selector === '.file' ? file : list, getBoundingClientRect: () => rect };
      }
    }
    endpointCache.set(key, endpoint);
    return endpoint;
  }

  renderEdges() {
    if (!this.graphs || !this.renderer) return;
    const pairs = new Map();
    const related = new Set();
    const internalNeighbors = new Map();
    const internalSelection = new Set();
    const endpointCache = new Map();
    const listBounds = new Map();
    this.collectEdges(this.graphs, (entrypoint, origin, selected) => {
      const firstKey = graph.getPosKey(entrypoint), secondKey = graph.getPosKey(origin);
      if (selected) { related.add(firstKey); related.add(secondKey); }
      if (firstKey === secondKey) return;
      if (entrypoint.path === origin.path) {
        if (!this.declarationPositions.has(firstKey) || !this.declarationPositions.has(secondKey)) return;
        for (const [key, neighbor] of [[firstKey, secondKey], [secondKey, firstKey]]) {
          if (!internalNeighbors.has(key)) internalNeighbors.set(key, new Set());
          internalNeighbors.get(key).add(neighbor);
          if (selected) internalSelection.add(key);
        }
        return;
      }
      const from = this.edgeEndpoint(firstKey, endpointCache, listBounds);
      const to = this.edgeEndpoint(secondKey, endpointCache, listBounds);
      if (!from || !to) return;
      if (from === to) return;
      const key = JSON.stringify([from.dataset.key, to.dataset.key]);
      const pair = pairs.get(key);
      if (pair) { pair.count += 1; pair.selected ||= selected; }
      else pairs.set(key, { from, to, selected, count: 1, entrypoint, origin });
    });
    for (const key of this.relatedKeys) if (!related.has(key)) this.declarations.get(key)?.removeAttribute('data-related');
    for (const key of related) {
      const declaration = this.declarations.get(key);
      if (declaration && !this.relatedKeys.has(key)) declaration.dataset.related = 'true';
    }
    this.relatedKeys = related;
    this.updateFileDimming();
    this.internalNeighbors = internalNeighbors;
    this.internalSelection = internalSelection;
    this.updateInternalHighlights();
    const serviceMode = this.panel.dataset.mode === 'services';
    const routeEdges = serviceMode ? routeServiceEdges : routeFileEdges;
    const cards = serviceMode ? [...this.nodes.querySelectorAll('.service:not([hidden])')] : [...this.files];
    const routes = routeEdges([...pairs.values()], this.panel.getBoundingClientRect(), cards);
    this.routes = routes;
    this.renderer.setRoutes(routes, { files: this.focusEdges, changedSelection: Boolean(this.selectDeclaration), focused: this.selectEntrypointState === selectState.SELECT });
    this.renderPorts(routes, endpointCache, listBounds);
    this.renderer.flush();
  }

  fileKeys(path) {
    const keys = new Set();
    const origins = new Map();
    this.collectEdges(this.graphs, (entrypoint, origin) => {
      if (entrypoint.path === path) keys.add(graph.getPosKey(entrypoint));
      if (origin.path === path) origins.set(graph.getPosKey(origin), origin);
    }, new Set(), null, new Set());
    for (const origin of origins.values()) {
      for (const key of graph.findParentDeclarationKeys(origin, this.graphs)) keys.add(key);
    }
    return keys;
  }

  setFileHover(path) {
    if (this.hoveredFilePath === path) return;
    this.hoveredFilePath = path;
    this.hoveredFilePaths = path ? new Set([path]) : null;
    const pairs = path ? new Set() : null;
    if (path && this.graphs) {
      const keys = this.fileKeys(path);
      this.collectEdges(this.graphs, (entrypoint, origin, selected) => {
        if (!selected) return;
        this.hoveredFilePaths.add(entrypoint.path);
        this.hoveredFilePaths.add(origin.path);
        pairs.add(JSON.stringify([entrypoint.path, origin.path]));
      }, new Set(), path, keys);
    }
    this.renderer?.setHover(pairs);
    this.updateFileDimming();
  }

  updateFileDimming() {
    const focused = Boolean(this.hoveredFilePaths || this.selectDeclaration || this.selectEntrypointState === selectState.SELECT);
    for (const file of this.files) {
      const relevant = this.hoveredFilePaths ? this.hoveredFilePaths.has(file.dataset.path)
        : file.dataset.path === this.selectedFilePath || file.declarationData.some(({ key }) => this.relatedKeys.has(key) || key === this.selectDeclaration || key === this.selectEntrypoint);
      file.dataset.muted = String(focused && !relevant);
    }
    for (const service of this.nodes.querySelectorAll('.service')) {
      service.dataset.muted = String(focused && !service.querySelector('.file[data-muted="false"]'));
    }
  }

  updateInternalHighlights() {
    const highlighted = new Set(this.internalSelection);
    const neighbors = this.internalNeighbors.get(this.hoveredDeclaration);
    if (neighbors?.size) {
      highlighted.add(this.hoveredDeclaration);
      for (const key of neighbors) highlighted.add(key);
    }
    for (const key of this.internalHighlighted) {
      if (!highlighted.has(key)) this.declarations.get(key)?.removeAttribute('data-internal-related');
    }
    for (const key of highlighted) {
      const declaration = this.declarations.get(key);
      if (declaration) declaration.dataset.internalRelated = 'true';
    }
    this.internalHighlighted = highlighted;
  }

  renderPorts(routes, endpointCache = new Map(), listBounds = new Map()) {
    if (!this.renderer) return;
    if (this.panel.dataset.mode === 'services') {
      this.renderer.setPorts([]);
      return;
    }
    const ports = new Map();
    const portKey = (endpoint, side) => JSON.stringify([endpoint.dataset.key, side]);
    const panel = this.panel.getBoundingClientRect();
    for (const route of routes) {
      for (const [endpoint, symbol, position, side] of [
        [route.from, route.fromSymbol, route.start, route.sourceSide],
        [route.to, route.toSymbol, route.end, route.targetSide],
      ]) {
        if (!symbol) continue;
        const key = portKey(endpoint, side);
        const existing = ports.get(key);
        if (existing) existing.selected ||= route.selected;
        else ports.set(key, { position, selected: route.selected });
      }
    }
    for (const key of new Set([...this.searchingKeys, ...this.progressKeys])) {
      const endpoint = this.edgeEndpoint(key, endpointCache, listBounds);
      if (!endpoint) continue;
      const rightKey = portKey(endpoint, 'right');
      const existing = ports.get(rightKey) || ports.get(portKey(endpoint, 'left'));
      if (existing) existing.searching = true;
      else ports.set(rightKey, { position: symbolPortPosition(endpoint, 'right', panel), searching: true });
    }
    this.renderer.setPorts([...ports.values()]);
  }

  collectEdges(graphs, visit, parentKeys = new Set(), filePath = this.selectedFilePath, fileKeys = this.fileSelectionKeys) {
    const entrySelected = (key) => this.selectEntrypointState === selectState.SELECT
      && (key === this.selectEntrypoint || parentKeys.has(key));
    const changedSelected = (entrypoint, origin) => this.selectDeclarations.has(graph.getPosKey(entrypoint))
      && this.selectDeclarations.has(graph.getPosKey(origin));
    const entrypointIsRelated = (entrypoint, origin) => entrypoint.path === filePath
      || (fileKeys?.has(graph.getPosKey(entrypoint)) && fileKeys.has(graph.getPosKey(origin)));
    for (const g of graphs) {
      const selectedOrigins = new Set();
      for (const connection of g.innerConnections) {
        for (const origin of connection.origins) {
          const selected = filePath
            ? origin.path === filePath || entrypointIsRelated(connection.entrypoint, origin)
            : this.selectDeclaration ? changedSelected(connection.entrypoint, origin)
              : entrySelected(graph.getPosKey(connection.entrypoint));
          visit(connection.entrypoint, origin, selected);
          if (selected) selectedOrigins.add(graph.getPosKey(origin));
        }
      }
      for (const connection of g.neighbours || []) {
        const nextKeys = new Set();
        for (const conn of connection.innerConnections) {
          const key = graph.getPosKey(conn.entrypoint);
          const selected = filePath
            ? entrypointIsRelated(conn.entrypoint, conn.origin) || selectedOrigins.has(key)
            : this.selectDeclaration ? changedSelected(conn.entrypoint, conn.origin)
              : entrySelected(key) || selectedOrigins.has(key);
          visit(conn.entrypoint, conn.origin, selected);
          if (selected) nextKeys.add(graph.getPosKey(conn.origin));
        }
        this.collectEdges(connection.neighbours, visit, nextKeys, filePath, fileKeys);
      }
    }
  }

  selectChanged() {
    if (!this.state?.didChange || !this.graphs) {
      return;
    }

    const key = graph.getPosKey(this.state.didChange);
    const declaration = this.ensureDeclaration(key);
    if (!declaration) return;
    this.selectDeclaration = key;
    this.selectDeclarations = graph.findParentDeclarationKeys(this.state.didChange, this.graphs);
    declaration.classList.add('declaration-select-changed');
    declaration.closest('.file').classList.add('ring-2');
  }

  unselectChanged() {
    this.declarations.get(this.selectDeclaration)?.classList.remove('declaration-select-changed');
    this.selectDeclaration = '';
    this.selectDeclarations.clear();
    for (const key of this.relatedKeys) this.declarations.get(key)?.removeAttribute('data-related');
    this.relatedKeys.clear();
    this.internalSelection.clear();
    this.updateInternalHighlights();
    for (const file of this.files) {
      file.classList.remove('ring-2');
      delete file.dataset.focused;
    }
  }

  scrollToDeclaration(declaration) {
    const list = declaration.closest('.declarations');
    if (this.focusEdges) {
      const row = declaration.getBoundingClientRect();
      const visible = list.getBoundingClientRect();
      if (row.top < visible.top || row.bottom > visible.bottom) {
        list.scrollTop += row.top - visible.top - (list.clientHeight - row.height) / 2;
      }
    }
    this.scrollToTarget(declaration);
  }

  scrollToTarget(target) {
    const row = target.getBoundingClientRect();
    const viewport = this.getBoundingClientRect();
    const toolbarHeight = this.shadowRoot.querySelector('#map-toolbar').offsetHeight + 16;
    const outsideX = row.left < viewport.left || row.right > viewport.right;
    const outsideY = row.top < viewport.top + toolbarHeight || row.bottom > viewport.bottom;
    if (outsideX || outsideY) {
      this.scrollTo(
        outsideX ? this.scrollLeft + row.left - viewport.left - (this.clientWidth - row.width) / 2 : this.scrollLeft,
        outsideY ? this.scrollTop + row.top - viewport.top - (this.clientHeight - row.height + toolbarHeight) / 2 : this.scrollTop,
      );
    }
  }
}

async function toSha256(str) {
  const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  const hashArray = Array.from(new Uint8Array(buffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}
