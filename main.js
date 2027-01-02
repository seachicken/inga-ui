import './theme.css';
import { install } from '@twind/core';
import config from './twind.config';
import FileTree from './components/FileTree.js';
import PopupList from './components/PopupList.js';
import ServiceGraph from './components/ServiceGraph.js';
import SettingsPopup from './components/SettingsPopup.js';
import TreeItem from './components/TreeItem.js';
import graph from './core/graph.js';
import { classifyTestFiles, createReportModel, filterResults } from './core/reportModel.js';
import { reconcileEditState, selectState } from './core/state.js';

install(config);

window.customElements.define('file-tree', FileTree);
window.customElements.define('popup-list', PopupList);
window.customElements.define('service-graph', ServiceGraph);
window.customElements.define('settings-popup', SettingsPopup);
window.customElements.define('tree-item', TreeItem);

const supportedReportVersion = '0.2';
const supportedReportErrorVersion = '0.1';
const connectionNoCaller = '(no caller)';
let report = window.inga_report;
let reportUrl = 'report/report.json';
let hasLocalReport = true;
let repoUrl = window.inga_repo_url;
let headSha = window.inga_head_sha;
let prNumber = window.inga_pr_number;
let reportHash = '';
let analysisProgress = {};
let reportLoaded = false;
let reportError = {};
let reportErrorHash = '';
let state = {};
let stateHash = '';
let entrypointTree = [];
let lastReportText;
let lastReportTag;
let reloadRevision = 0;
let lastAppliedReport;
let lastAppliedScope;
let impactScope = 'all';
let savedImpactScope = 'all';
let impactScopeRevision = 0;
let pendingImpactScope;
let testFiles = [];
let visibleEntryCount = 0;
let reportWorker;
const pendingReports = new Map();
let enableSync = false;

const hashParams = new URLSearchParams(window.location.hash.slice(1));
if (hashParams.has('reportUrl')) {
  reportUrl = hashParams.get('reportUrl');
  hasLocalReport = false;
}
if (hashParams.has('repoUrl')) {
  repoUrl = hashParams.get('repoUrl');
}
if (hashParams.has('headSha')) {
  headSha = hashParams.get('headSha');
}
if (hashParams.has('prNumber')) {
  prNumber = hashParams.get('prNumber');
}
const urlParams = new URLSearchParams(window.location.search);
const wsPort = urlParams.get('wsPort');
const theme = urlParams.get('theme');
const sourceScopeEnabled = urlParams.get('sourceScope') === 'true';
const hideFileTree = urlParams.get('hideFileTree') === 'true';
if (theme === 'light' || theme === 'dark') {
  document.documentElement.dataset.theme = theme;
}
enableSync = Boolean(wsPort) && repoUrl.length === 0;
let webSocket;
let callerHints = [];
let connectionTarget;
let selectedIdeFile;

function applyIdeFileSelection() {
  if (!enableSync || !selectedIdeFile) return;
  const entries = filterResults(report?.results || [], impactScope, testFiles).flat().filter((entry) => entry.type === 'entrypoint');
  const position = entries.find((entry) => entry.origin?.path === selectedIdeFile)?.origin
    || entries.find((entry) => entry.entrypoint?.path === selectedIdeFile)?.entrypoint;
  const serviceGraph = document.querySelector('#service-graph');
  serviceGraph?.setAttribute('entrypointselect', JSON.stringify({
    state: position ? selectState.SELECT : selectState.NORMAL,
    posKey: position ? graph.getPosKey(position) : '',
    filePath: position ? selectedIdeFile : null,
  }));
}

function sendImpactScope() {
  if (pendingImpactScope && webSocket?.readyState === WebSocket.OPEN) {
    webSocket.send(JSON.stringify({ method: 'setImpactScope', ...pendingImpactScope }));
  }
}

function restoreImpactScope() {
  const serviceGraph = document.querySelector('#service-graph');
  if (!serviceGraph || !sourceScopeEnabled) return;
  impactScope = savedImpactScope;
  serviceGraph.setImpactScope(impactScope);
  reload(enableSync ? report : lastAppliedReport).catch(() => {});
}

function connectWebSocket() {
  if (webSocket && webSocket.readyState < WebSocket.CLOSING) return;
  webSocket = new WebSocket(`ws://localhost:${wsPort}`);

  webSocket.addEventListener('message', (json) => {
    const msg = JSON.parse(json.data);
    switch (msg.method) {
      case 'selectFile':
        if (!hideFileTree) break;
        selectedIdeFile = msg.path;
        if (selectedIdeFile) {
          applyIdeFileSelection();
        } else if (enableSync) {
          const serviceGraph = document.querySelector('#service-graph');
          serviceGraph?.setAttribute('entrypointselect', JSON.stringify({ state: selectState.NORMAL, posKey: '' }));
          serviceGraph?.setAttribute('state', JSON.stringify(state));
        }
        break;
      case 'getImpactScope':
        if (!pendingImpactScope && ['all', 'production', 'test'].includes(msg.scope)) {
          savedImpactScope = msg.scope;
          restoreImpactScope();
        }
        break;
      case 'setImpactScope':
        if (pendingImpactScope?.revision === msg.revision) pendingImpactScope = undefined;
        break;
      case 'getConnectionPaths': {
        const items = msg.modulePaths.map((p) => ({
          name: p,
          active: msg.callerHint?.map((c) => c.path).includes(p) || false,
        }));
        items.unshift({
          name: connectionNoCaller,
          active: msg.callerHint ? msg.callerHint.length === 0 : false,
        });
        document.querySelector('#connection-selector')?.setAttribute('items', JSON.stringify(items));
        break;
      }
      case 'getCallerHints':
        callerHints = msg.callerHints;
        document.querySelector('#service-graph')
          ?.setAttribute('callerhints', JSON.stringify(msg.callerHints));
        break;
      default:
    }
  });

  webSocket.addEventListener('open', () => {
    webSocket?.send(JSON.stringify({
      method: 'getCallerHints',
    }));
    if (sourceScopeEnabled) {
      if (pendingImpactScope) sendImpactScope();
      else webSocket.send(JSON.stringify({ method: 'getImpactScope' }));
    }
  });

  webSocket.addEventListener('close', () => {
    setTimeout(connectWebSocket, 10000);
  });

  webSocket.addEventListener('error', () => {
    webSocket.close();
  });
}

async function loadReport() {
  const options = { cache: 'no-cache' };
  if (wsPort && hasLocalReport && lastReportTag) options.headers = { 'If-None-Match': lastReportTag };
  const response = await fetch(reportUrl, options);
  if (!response.ok) {
    return null;
  }
  const raw = await response.text();
  const tag = response.headers.get('ETag');
  if (raw === lastReportText) { lastReportTag = tag; return null; }
  const obj = JSON.parse(raw);
  lastReportText = raw;
  lastReportTag = tag;
  if (obj.version !== supportedReportVersion) {
    return {};
  }
  return obj;
}

async function loadError() {
  //const response = await fetch('report/error.json', { cache: 'no-cache' });
  //if (!response.ok) {
  //  return [];
  //}
  //const obj = await response.json();
  //if (obj.version !== supportedReportErrorVersion) {
  //  return [];
  //}
  //return obj;
  return [];
}

async function loadState() {
  const response = await fetch('report/state.json', { cache: 'no-cache' });
  if (!response.ok) {
    return null;
  }
  return response.json();
}

function updateAnalysisIndicator() {
  const indicator = document.querySelector('#analysis-progress');
  const message = indicator.querySelector('.analysis-message');
  const spinner = indicator.querySelector('.analysis-spinner');
  const hasResults = visibleEntryCount > 0;
  const waiting = Boolean(wsPort && hasLocalReport && repoUrl.length === 0 && analysisProgress.analyzing === undefined);
  const failure = analysisProgress.error;
  const loading = !failure && (waiting || analysisProgress.analyzing === true || !reportLoaded);
  indicator.classList.toggle('analysis-centered', !hasResults);
  indicator.hidden = !loading && !failure && Boolean(hasResults);
  spinner.hidden = !loading;
  message.textContent = loading ? 'Analyzing changes…' : failure ? `Analysis failed: ${failure}` : impactScope === 'all' ? 'No impacted entrypoints' : 'No impacted entrypoints in this scope';
}

function requestReportModel(reportObj, revision, scope, tests) {
  try {
    if (!reportWorker) {
      reportWorker = new Worker(new URL('./core/reportWorker.js', import.meta.url), { type: 'module' });
      reportWorker.onmessage = ({ data }) => {
        const request = pendingReports.get(data.revision);
        if (!request) return;
        pendingReports.delete(data.revision);
        if (data.error) request.reject(new Error(data.error));
        else request.resolve(data.model);
      };
      reportWorker.onerror = (error) => {
        for (const request of pendingReports.values()) request.reject(error);
        pendingReports.clear();
        reportWorker.terminate();
        reportWorker = null;
      };
    }
    return new Promise((resolve, reject) => {
      pendingReports.set(revision, { resolve, reject });
      reportWorker.postMessage({ report: reportObj, revision, scope, testFiles: tests });
    }).catch(() => createReportModel(reportObj, scope, tests));
  } catch {
    return Promise.resolve(createReportModel(reportObj, scope, tests));
  }
}

async function reload(reportObj, restoreSelection = true) {
  const revision = ++reloadRevision;
  const scope = impactScope;
  if (lastAppliedReport === reportObj && lastAppliedScope === scope && document.querySelector('#service-graph')) {
    const serviceGraph = document.querySelector('#service-graph');
    serviceGraph.setAttribute('enablesync', String(enableSync));
    if (selectedIdeFile) applyIdeFileSelection();
    else serviceGraph.setAttribute('state', JSON.stringify(state));
    return;
  }
  const paths = [...new Set((reportObj?.results || []).flat()
    .flatMap((entry) => [entry.entrypoint?.path, entry.origin?.path])
    .filter(Boolean))];
  let ideTests = [];
  if (sourceScopeEnabled && paths.length) {
    const response = await fetch('/test-files', { method: 'POST', body: JSON.stringify(paths) });
    if (!response.ok) throw new Error('Test files unavailable');
    ideTests = await response.json();
  }
  const tests = classifyTestFiles(paths, ideTests);
  if (revision !== reloadRevision) return;
  const model = await requestReportModel(reportObj, revision, scope, tests);
  if (revision !== reloadRevision) return;
  testFiles = tests;
  const previousTree = document.querySelector('#entrypoint-tree')?.captureView();
  const previousScroll = document.querySelector('#entrypoint-list')?.scrollTop || 0;
  const previousQuery = document.querySelector('#entrypoint-search')?.value || '';
  entrypointTree = model.entrypointTree;
  const initialized = Boolean(document.querySelector('#entrypoint-tree'));
  if (!initialized) {
    document.querySelector('#app').innerHTML = `
      <div class="absolute flex w-full h-full ${hideFileTree ? 'embedded-map' : ''}">
        <aside id="entrypoint-nav">
          <div class="entrypoint-header">
            <div class="entrypoint-title">Impacted entrypoints <span></span></div>
            <div class="entrypoint-filters">
              <label class="entrypoint-search"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="6.5" cy="6.5" r="4"/><path d="m9.5 9.5 4 4" stroke-linecap="round"/></svg><input type="search" id="entrypoint-search" placeholder="Filter" aria-label="Filter entrypoints" /></label>
            </div>
          </div>
          <div id="entrypoint-list"><file-tree id="entrypoint-tree"></file-tree></div>
        </aside>
        <div id="separator" class="cursor-col-resize border-1"></div>
        <service-graph id="service-graph" class="flex-1 overflow-auto bg-gray-100"></service-graph>
        <popup-list id="connection-selector" class="absolute hidden z-40" title="Add caller hint"></popup-list>
      </div>
    `;
  }

  const entrypointNav = document.querySelector('#entrypoint-nav');
  const entrypointTreeView = document.querySelector('#entrypoint-tree');
  const entrypointList = document.querySelector('#entrypoint-list');
  const entrypointSearch = document.querySelector('#entrypoint-search');
  const separator = document.querySelector('#separator');
  const serviceGraph = document.querySelector('#service-graph');
  const connectionSelector = document.querySelector('#connection-selector');
  visibleEntryCount = entrypointTree.reduce((sum, item) => sum + (item.declarations?.length || 0), 0);
  document.querySelector('.entrypoint-title span').textContent = visibleEntryCount;
  entrypointTreeView.setData(entrypointTree, repoUrl, headSha, model.selectedFileIndex);
  entrypointTreeView.restoreExpansion(previousTree);
  entrypointTreeView.filter(previousQuery);
  entrypointList.scrollTop = previousScroll;
  serviceGraph.setAttribute('enablesync', String(enableSync));
  serviceGraph.setAttribute('analysisprogress', JSON.stringify(analysisProgress));
  serviceGraph.setData({ ...model, testFiles: tests, errors: reportError.errors || [], callerHints, repoUrl, prNumber, state });
  lastAppliedReport = reportObj;
  lastAppliedScope = scope;
  updateAnalysisIndicator();
  if (!initialized) {
    if (hideFileTree && wsPort) {
      serviceGraph.onSettingsPressed = () => {
        if (webSocket?.readyState === WebSocket.OPEN) {
          webSocket.send(JSON.stringify({ method: 'openSettings' }));
        }
      };
    }
    if (sourceScopeEnabled) {
      serviceGraph.showImpactScope();
      serviceGraph.addEventListener('impactscopechange', (event) => {
        impactScope = event.detail;
        savedImpactScope = impactScope;
        if (wsPort) {
          pendingImpactScope = { scope: impactScope, revision: ++impactScopeRevision };
          sendImpactScope();
        }
        reload(enableSync ? report : lastAppliedReport).catch(() => {});
      });
    }
    entrypointSearch.addEventListener('input', () => {
      entrypointTreeView.filter(entrypointSearch.value);
      entrypointList.scrollTop = 0;
    });
    entrypointTreeView.addEventListener('itemselect', (e) => {
      serviceGraph.setAttribute(
        'entrypointselect',
        JSON.stringify({
          state: e.detail.state,
          posKey: graph.getPosKey(entrypointTree[e.detail.fileIndex]
            .declarations[e.detail.declarationIndex]),
        }),
      );
    });

    serviceGraph.onFocusCleared = () => {
      selectedIdeFile = null;
      entrypointTreeView.clearSelection();
      serviceGraph.setAttribute('entrypointselect', JSON.stringify({ state: selectState.NORMAL, posKey: '' }));
    };

    serviceGraph.onStateChanged = (s) => {
      enableSync = s === selectState.SELECT;
      if (s === selectState.SELECT) {
        initLoad().then(() => serviceGraph.setRefreshAvailable(false)).catch(() => {});
      } else {
        state = {};
        stateHash = '';
      }
    };
    serviceGraph.onConnectionPressed = (target, dom) => {
      connectionTarget = target;
      webSocket?.send(JSON.stringify({
        method: 'getConnectionPaths',
        serverPath: connectionTarget,
      }));
      connectionSelector.style.left = `${dom.getBoundingClientRect().left}px`;
      connectionSelector.style.top = `${dom.getBoundingClientRect().bottom}px`;
      connectionSelector.classList.remove('hidden');
    };
    serviceGraph.onDeclarationPressed = (dec) => {
      webSocket?.send(JSON.stringify({
        method: 'openFile',
        path: dec.path,
        line: dec.line,
        offset: dec.offset,
      }));
    };

    connectionSelector.onClose = (items) => {
      if (connectionTarget) {
        let clientPaths = [];
        if (!items.find((i) => i.name === connectionNoCaller)) {
          clientPaths = items.map((i) => i.name);
          if (clientPaths.length === 0) {
            clientPaths = null;
          }
        }
        webSocket?.send(JSON.stringify({
          method: 'addConnectionPaths',
          serverPath: connectionTarget,
          clientPaths,
        }));
        webSocket?.send(JSON.stringify({
          method: 'getCallerHints',
        }));
        connectionTarget = null;
      }
      connectionSelector.classList.add('hidden');
    };

    separator.addEventListener('mousedown', () => {
      const risizeSeperator = (e) => {
        entrypointNav.style.flexBasis = `${Math.min(window.innerWidth - 240, Math.max(180, e.clientX))}px`;
      };

      document.addEventListener('mousemove', risizeSeperator);
      document.addEventListener('mouseup', () => {
        document.removeEventListener('mousemove', risizeSeperator);
      }, { once: true });
    });

    serviceGraph.addEventListener('refreshreport', async () => {
      await reload(report);
      serviceGraph.setRefreshAvailable(false);
    });

    if (wsPort) {
      connectWebSocket();
    }
  }
  if (restoreSelection) entrypointTreeView.restoreSelection(previousTree);
  applyIdeFileSelection();
}

async function digest(msg) {
  const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(msg));
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function initLoad() {
  if (repoUrl.length === 0) {
    const [nextReport, nextError] = await Promise.all([loadReport(), loadError()]);
    if (nextReport !== null) {
      report = nextReport;
      reportLoaded = true;
    }
    reportError = nextError;
  }
  if (repoUrl.length !== 0 || !hasLocalReport) reportLoaded = true;
  if (enableSync) {
    state = reconcileEditState(state, await loadState(), report);
    stateHash = await digest(JSON.stringify(state));
  }
  reportHash = await digest(JSON.stringify(report));
  reportErrorHash = await digest(JSON.stringify(reportError));
  await reload(report);
  updateAnalysisIndicator();
}

updateAnalysisIndicator();
initLoad().catch(() => {
  // A temporary report load failure will be retried by the local report poll.
  reload(report).catch(() => {});
});

if (wsPort && repoUrl.length === 0 && hasLocalReport) {
  async function pollProgress() {
    let progress = analysisProgress;
    try {
      const response = await fetch('report/progress.json', { cache: 'no-cache' });
      if (response.ok) progress = await response.json();
    } catch {
      // The server can be temporarily unavailable while the plugin reloads.
    }
    const next = JSON.stringify(progress);
    if (JSON.stringify(analysisProgress) !== next) {
      analysisProgress = progress;
      document.querySelector('#service-graph')?.setAttribute('analysisprogress', next);
    }
    updateAnalysisIndicator();
    setTimeout(pollProgress, 250);
  }
  pollProgress();
}

if (repoUrl.length === 0 && hasLocalReport) {
  async function pollReport() {
    try {
      const [reportObj, errorObj, stateObj] = await Promise.all([
        loadReport(), loadError(), enableSync ? loadState() : Promise.resolve(null),
      ]);
      if (reportObj !== null) reportLoaded = true;
      const newReportHash = reportObj === null ? reportHash : await digest(JSON.stringify(reportObj));
      const newReportErrorHash = await digest(JSON.stringify(errorObj));
      const reportChanged = newReportHash !== reportHash;
      if (reportChanged) {
        report = reportObj;
        reportHash = newReportHash;
      }
      const nextState = enableSync ? reconcileEditState(state, stateObj, report) : state;
      const newStateHash = await digest(JSON.stringify(nextState));
      const stateChanged = newStateHash !== stateHash;
      if (enableSync) {
        state = nextState;
        stateHash = newStateHash;
      }
      const errorsChanged = newReportErrorHash !== reportErrorHash;
      if (errorsChanged) {
        reportError = errorObj;
        reportErrorHash = newReportErrorHash;
      }
      if (reportChanged && enableSync) {
        await reload(report, !stateChanged || !state?.didChange);
      } else {
        const serviceGraph = document.querySelector('#service-graph');
        if (reportChanged) serviceGraph?.setRefreshAvailable(true);
        if (errorsChanged) serviceGraph?.setAttribute('errors', JSON.stringify(reportError.errors || []));
        if (enableSync && stateChanged && !selectedIdeFile) serviceGraph?.setAttribute('state', JSON.stringify(state));
      }
    } catch {
      // A failed poll must not discard the current graph or edited selection.
    } finally {
      updateAnalysisIndicator();
      setTimeout(pollReport, 1000);
    }
  }
  setTimeout(pollReport, 1000);
}
