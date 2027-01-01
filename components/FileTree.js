import install from '@twind/with-web-components';
import config from '../twind.config';
import { fileType } from '../core/sort.js';
import { selectState } from '../core/state.js';

const withTwind = install(config);
const virtualThreshold = 600;
const rowHeight = 29;

export default class FileTree extends withTwind(HTMLElement) {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; min-width: 0; }
        #file-list { margin: 0; padding: 3px 0 12px; list-style: none; }
        .declaration-name { color: var(--inga-text); display: block; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .link { color: var(--inga-accent); fill: var(--inga-accent); flex-shrink: 0; margin-left: 4px; }
        #empty[hidden] { display: none; }
        #empty { padding: 12px; color: var(--inga-muted); font-size: 12px; }
      </style>
      <ul id="file-list"></ul>
      <div id="empty" hidden>No matching entrypoints</div>

      <template id="dir-item">
        <tree-item class="item">
          <div slot="icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14"><path d="M.513 1.513A1.75 1.75 0 0 1 1.75 1h3.5c.55 0 1.07.26 1.4.7l.9 1.2a.25.25 0 0 0 .2.1H13a1 1 0 0 1 1 1v.5H2.75a.75.75 0 0 0 0 1.5h11.978a1 1 0 0 1 .994 1.117L15 13.25A1.75 1.75 0 0 1 13.25 15H1.75A1.75 1.75 0 0 1 0 13.25V2.75c0-.464.184-.91.513-1.237Z"></path></svg>
          </div>
          <span slot="body" class="name ml-2"></span>
        </tree-item>
      </template>

      <template id="file-item">
        <tree-item class="item">
          <div slot="icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14"><path d="M2 1.75C2 .784 2.784 0 3.75 0h6.586c.464 0 .909.184 1.237.513l2.914 2.914c.329.328.513.773.513 1.237v9.586A1.75 1.75 0 0 1 13.25 16h-9.5A1.75 1.75 0 0 1 2 14.25Zm1.75-.25a.25.25 0 0 0-.25.25v12.5c0 .138.112.25.25.25h9.5a.25.25 0 0 0 .25-.25V6h-2.75A1.75 1.75 0 0 1 9 4.25V1.5Zm6.75.062V4.25c0 .138.112.25.25.25h2.688l-.011-.013-2.914-2.914-.013-.011Z"></path></svg>
          </div>
          <span slot="body" class="name ml-2"></span>
        </tree-item>
      </template>

      <template id="declaration-item-template">
        <tree-item class="declaration-item">
          <div slot="body" class="flex items-center">
            <span class="name declaration-name"></span>
            <a target="_blank" class="link">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14"><path d="M3.75 2h3.5a.75.75 0 0 1 0 1.5h-3.5a.25.25 0 0 0-.25.25v8.5c0 .138.112.25.25.25h8.5a.25.25 0 0 0 .25-.25v-3.5a.75.75 0 0 1 1.5 0v3.5A1.75 1.75 0 0 1 12.25 14h-8.5A1.75 1.75 0 0 1 2 12.25v-8.5C2 2.784 2.784 2 3.75 2Zm6.854-1h4.146a.25.25 0 0 1 .25.25v4.146a.25.25 0 0 1-.427.177L13.03 4.03 9.28 7.78a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042l3.75-3.75-1.543-1.543A.25.25 0 0 1 10.604 1Z"></path></svg>
            </a>
          </div>
        </tree-item>
      </template>
    `;

    this.fileList = this.shadowRoot.querySelector('#file-list');
    this.dirItemTemplate = this.shadowRoot.querySelector('#dir-item');
    this.fileItemTemplate = this.shadowRoot.querySelector('#file-item');
    this.declarationItemTemplate = this.shadowRoot.querySelector('#declaration-item-template');
    this.rows = [];
    this.branches = new Set();
    this.search = '';
  }

  setData(files, repoUrl, headSha, selectedIndex) {
    this.files = files;
    this.repoUrl = repoUrl;
    this.headSha = headSha;
    this.selectedIndex = selectedIndex;
    this.render();
  }

  get src() {
    return this.getAttribute('src');
  }

  set src(value) {
    this.setAttribute('src', value);
  }

  static get observedAttributes() {
    return ['src', 'repourl', 'headsha', 'defaultindex'];
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (name === 'src') {
      this.files = JSON.parse(newValue);
    }
    if (name === 'repourl') {
      this.repoUrl = newValue;
    }
    if (name === 'headsha') {
      this.headSha = newValue;
    }
    if (name === 'defaultindex') {
      this.selectedIndex = Number(newValue);
    }
    this.render();
  }

  render() {
    if (!this.files) return;
    this.stopVirtual();
    this.virtual = this.files.reduce((sum, item) => sum + 1 + (item.declarations?.length || 0), 0) > virtualThreshold;
    if (this.virtual) { this.renderVirtual(); return; }
    this.virtualItems = null;
    this.virtualBranches = null;
    this.virtualDeclarations = null;
    this.virtualRows = null;
    this.virtualRoots = null;
    this.virtualSelected = null;
    this.virtualSaved = null;
    this.fileList.style.position = '';
    this.fileList.style.height = '';
    this.fileList.innerHTML = '';
    this.rows = [];
    this.branches.clear();
    this.prevSelectItem = null;
    this.savedExpansion = null;
    const elements = new Map();
    const fragment = document.createDocumentFragment();

    for (let fi = 0; fi < this.files.length; fi += 1) {
      const pos = this.files[fi];

      const parent = elements.get(pos.nest - 1);
      const ancestors = parent ? [...parent.treeAncestors, parent] : [];
      if (pos.type === fileType.DIR) {
        const dirItemRoot = document.importNode(this.dirItemTemplate.content, true);
        const dirItem = dirItemRoot.querySelector('.item');
        dirItem.nest = pos.nest;
        const name = dirItemRoot.querySelector('.name');
        name.textContent = pos.path;
        name.title = pos.path;
        const foundElement = elements.get(pos.nest - 1);
        if (foundElement) {
          foundElement.appendChild(dirItem);
        } else {
          fragment.appendChild(dirItem);
        }
        dirItem.treeAncestors = ancestors;
        dirItem.treePath = parent ? `${parent.treePath}/${pos.path}` : pos.path;
        this.branches.add(dirItem);
        elements.set(pos.nest, dirItem);
      } else {
        const fileItemRoot = document.importNode(this.fileItemTemplate.content, true);
        const fileItem = fileItemRoot.querySelector('.item');
        fileItem.nest = pos.nest;
        fileItem.expand = pos.declarations.length <= 8;
        const name = fileItemRoot.querySelector('.name');
        name.textContent = pos.path;
        name.title = pos.path;
        const foundElement = elements.get(pos.nest - 1);
        if (foundElement) {
          foundElement.appendChild(fileItem);
        } else {
          fragment.appendChild(fileItem);
        }
        fileItem.treeAncestors = ancestors;
        fileItem.treePath = pos.declarations[0]?.path || (parent ? `${parent.treePath}/${pos.path}` : pos.path);
        this.branches.add(fileItem);
        elements.set(pos.nest, fileItem);

        for (let di = 0; di < pos.declarations.length; di += 1) {
          const declaration = pos.declarations[di];
          const declarationItemRoot = document
            .importNode(this.declarationItemTemplate.content, true);
          const decItem = declarationItemRoot.querySelector('.declaration-item');
          decItem.nest = pos.nest + 1;
          decItem.activable = true;
          decItem.querySelector('.name').textContent = declaration.name || `Line ${declaration.line}`;
          decItem.querySelector('.name').title = `${declaration.path} · ${declaration.name}`;
          this.rows.push({ item: decItem, ancestors: [...ancestors, fileItem],
            text: `${declaration.path} ${declaration.name}`.toLowerCase(),
            key: JSON.stringify([declaration.path, declaration.name, declaration.line, declaration.offset]),
            fileIndex: fi, declarationIndex: di });
          if (this.repoUrl) {
            decItem.querySelector('.link').href = `${this.repoUrl}/blob/${this.headSha}/${declaration.path}#L${declaration.line}`;
          } else {
            decItem.querySelector('.link').remove();
          }
          decItem.onStateChanged = (state) => {
            if (this.prevSelectItem?.active && state !== selectState.SELECT) {
              return;
            }
            if (state === selectState.SELECT) {
              if (this.prevSelectItem && decItem !== this.prevSelectItem) {
                this.prevSelectItem.active = false;
              }
              this.prevSelectItem = decItem;
            }
            this.dispatchEvent(new CustomEvent('itemselect', {
              bubbles: true,
              composed: true,
              detail: { state, fileIndex: fi, declarationIndex: di },
            }));
          };
          fileItem.appendChild(decItem);
        }
      }
    }
    this.fileList.appendChild(fragment);
    this.filter(this.search);
  }

  filter(text) {
    if (this.virtual) { this.filterVirtual(text); return; }
    const query = text.trim().toLowerCase();
    if (query && !this.savedExpansion) {
      this.savedExpansion = new Map([...this.branches].map((item) => [item, item.expand]));
    }
    if (!query && this.savedExpansion) {
      for (const [item, expand] of this.savedExpansion) item.expand = expand;
      this.savedExpansion = null;
    }
    this.search = text;
    const visible = new Set();
    let count = 0;
    for (const row of this.rows) {
      const matches = !query || row.text.includes(query);
      row.item.hidden = !matches;
      if (!matches) continue;
      count += 1;
      for (const item of row.ancestors) visible.add(item);
    }
    for (const item of this.branches) {
      item.hidden = !visible.has(item);
      if (query && !item.hidden) item.expand = true;
    }
    this.shadowRoot.querySelector('#empty').hidden = count > 0 || !query;
  }

  captureView() {
    if (this.virtual) return { expanded: new Map([...this.virtualBranches.values()].map((branch) => [branch.treePath, this.virtualSaved?.get(branch.treePath) ?? branch.expand])), selection: this.virtualSelected?.key };
    const row = this.rows.find(({ item }) => item === this.prevSelectItem && item.active);
    return {
      expanded: new Map([...this.branches].map((item) => [item.treePath, this.savedExpansion?.get(item) ?? item.expand])),
      selection: row?.key,
    };
  }

  restoreExpansion(view) {
    if (!view) return;
    if (this.virtual) {
      for (const branch of this.virtualBranches.values()) if (view.expanded.has(branch.treePath)) {
        if (this.virtualSaved) this.virtualSaved.set(branch.treePath, view.expanded.get(branch.treePath));
        else branch.expand = view.expanded.get(branch.treePath);
      }
      this.refreshVirtualRows();
      return;
    }
    for (const item of this.branches) {
      if (view.expanded.has(item.treePath)) item.expand = view.expanded.get(item.treePath);
    }
  }

  restoreSelection(view) {
    if (this.virtual) {
      const row = this.virtualDeclarations.find((entry) => entry.key === view?.selection);
      if (row) { this.virtualSelected = row; this.dispatchVirtual(row, selectState.SELECT); this.scheduleVirtual(); }
      return;
    }
    const row = this.rows.find(({ key }) => key === view?.selection);
    if (!row) return;
    row.item.active = true;
    this.prevSelectItem = row.item;
    this.dispatchEvent(new CustomEvent('itemselect', {
      bubbles: true,
      composed: true,
      detail: { state: selectState.SELECT, fileIndex: row.fileIndex, declarationIndex: row.declarationIndex },
    }));
  }

  clearSelection() {
    if (this.virtual) {
      const row = this.virtualSelected;
      if (row) { this.virtualSelected = null; this.dispatchVirtual(row, selectState.NORMAL); this.scheduleVirtual(); }
      return;
    }
    const row = this.rows.find(({ item }) => item === this.prevSelectItem);
    if (!row) return;
    row.item.active = false;
    this.prevSelectItem = null;
    this.dispatchEvent(new CustomEvent('itemselect', {
      bubbles: true,
      composed: true,
      detail: { state: selectState.NORMAL, fileIndex: row.fileIndex, declarationIndex: row.declarationIndex },
    }));
  }

  // Large reports may contain thousands of sidebar rows. Keep the existing
  // tree-item appearance, but instantiate only the visible rows plus overscan.
  renderVirtual() {
    this.fileList.replaceChildren();
    this.fileList.style.position = 'relative';
    this.virtualRoots = [];
    this.virtualBranches = new Map();
    this.virtualDeclarations = [];
    this.virtualItems = new Map();
    this.virtualSelected = null;
    this.virtualSaved = null;
    const parents = new Map();
    for (let fi = 0; fi < this.files.length; fi += 1) {
      const position = this.files[fi];
      const parent = parents.get(position.nest - 1);
      const dir = position.type === fileType.DIR;
      const treePath = dir ? (parent ? `${parent.treePath}/${position.path}` : position.path) : position.declarations[0]?.path || (parent ? `${parent.treePath}/${position.path}` : position.path);
      const branch = { id: `branch:${treePath}`, treePath, parent, nest: position.nest, label: position.path, dir, expand: dir || position.declarations.length <= 8, children: [] };
      this.virtualBranches.set(treePath, branch);
      (parent ? parent.children : this.virtualRoots).push(branch);
      parents.set(position.nest, branch);
      if (dir) continue;
      for (let di = 0; di < position.declarations.length; di += 1) {
        const declaration = position.declarations[di];
        const key = JSON.stringify([declaration.path, declaration.name, declaration.line, declaration.offset]);
        const row = { id: `row:${key}`, declaration, key, parent: branch, nest: position.nest + 1, text: `${declaration.path} ${declaration.name}`.toLowerCase(), fileIndex: fi, declarationIndex: di };
        branch.children.push(row);
        this.virtualDeclarations.push(row);
      }
    }
    this.virtualAbort = new AbortController();
    this.parentElement?.addEventListener('scroll', () => this.scheduleVirtual(), { passive: true, signal: this.virtualAbort.signal });
    this.virtualResize = new ResizeObserver(() => this.scheduleVirtual());
    if (this.parentElement) this.virtualResize.observe(this.parentElement);
    this.filterVirtual(this.search);
  }

  stopVirtual() {
    this.virtualAbort?.abort();
    this.virtualResize?.disconnect();
    cancelAnimationFrame(this.virtualFrame);
    this.virtualFrame = null;
  }

  disconnectedCallback() {
    this.stopVirtual();
    super.disconnectedCallback?.();
  }

  filterVirtual(text) {
    this.search = text;
    const query = text.trim().toLowerCase();
    if (query && !this.virtualSaved) this.virtualSaved = new Map([...this.virtualBranches.values()].map((branch) => [branch.treePath, branch.expand]));
    if (!query && this.virtualSaved) {
      for (const branch of this.virtualBranches.values()) branch.expand = this.virtualSaved.get(branch.treePath) ?? branch.expand;
      this.virtualSaved = null;
    }
    const visible = new Set();
    for (const row of this.virtualDeclarations) {
      row.hidden = Boolean(query && !row.text.includes(query));
      if (row.hidden) continue;
      for (let parent = row.parent; parent; parent = parent.parent) {
        visible.add(parent);
        if (query) parent.expand = true;
      }
    }
    for (const branch of this.virtualBranches.values()) branch.hidden = !visible.has(branch);
    this.shadowRoot.querySelector('#empty').hidden = visible.size > 0 || !query;
    this.refreshVirtualRows();
  }

  refreshVirtualRows() {
    this.virtualRows = [];
    const walk = (row) => {
      if (row.hidden) return;
      this.virtualRows.push(row);
      if (row.expand) row.children.forEach(walk);
    };
    this.virtualRoots.forEach(walk);
    this.fileList.style.height = `${this.virtualRows.length * rowHeight}px`;
    this.scheduleVirtual();
  }

  scheduleVirtual() {
    if (!this.virtual || this.virtualFrame) return;
    this.virtualFrame = requestAnimationFrame(() => {
      this.virtualFrame = null;
      this.drawVirtualWindow();
    });
  }

  drawVirtualWindow() {
    const top = this.parentElement?.scrollTop || 0;
    const height = this.parentElement?.clientHeight || 600;
    const start = Math.max(0, Math.floor(top / rowHeight) - 8);
    const end = Math.min(this.virtualRows.length, Math.ceil((top + height) / rowHeight) + 8);
    const visible = new Set();
    for (let index = start; index < end; index += 1) {
      const row = this.virtualRows[index];
      visible.add(row.id);
      let item = this.virtualItems.get(row.id);
      if (!item) {
        item = this.createVirtualItem(row);
        this.virtualItems.set(row.id, item);
        let next = null;
        for (let position = index + 1; position < end && !next; position += 1) next = this.virtualItems.get(this.virtualRows[position].id);
        this.fileList.insertBefore(item, next || null);
      }
      item.style.top = `${index * rowHeight}px`;
      if (row.declaration) {
        const active = this.virtualSelected?.key === row.key;
        if (item.active !== active) item.active = active;
      } else if (item.expand !== row.expand) item.expand = row.expand;
    }
    for (const [id, item] of this.virtualItems) {
      if (visible.has(id)) continue;
      item.remove(); this.virtualItems.delete(id);
    }
  }

  createVirtualItem(row) {
    const template = row.declaration ? this.declarationItemTemplate : row.dir ? this.dirItemTemplate : this.fileItemTemplate;
    const item = document.importNode(template.content, true).querySelector('tree-item');
    Object.assign(item.style, { position: 'absolute', left: '0', right: '0', height: `${rowHeight}px` });
    item.nest = row.nest;
    const name = item.querySelector('.name');
    if (row.declaration) {
      const declaration = row.declaration;
      item.activable = true;
      name.textContent = declaration.name || `Line ${declaration.line}`;
      name.title = `${declaration.path} · ${declaration.name}`;
      if (this.repoUrl) item.querySelector('.link').href = `${this.repoUrl}/blob/${this.headSha}/${declaration.path}#L${declaration.line}`;
      else item.querySelector('.link').remove();
      item.onStateChanged = (state) => {
        if (this.virtualSelected && state === selectState.OVER) return;
        if (state === selectState.SELECT) {
          const previous = this.virtualItems.get(this.virtualSelected?.id);
          if (previous && previous !== item) previous.active = false;
          this.virtualSelected = row;
        } else if (state === selectState.NORMAL && this.virtualSelected?.key === row.key && !item.active) this.virtualSelected = null;
        else if (state === selectState.NORMAL && this.virtualSelected) return;
        this.dispatchVirtual(row, state);
      };
    } else {
      name.textContent = row.label;
      name.title = row.label;
      item.expand = row.expand;
      item.setExpandable();
      item.onExpandChanged = (expanded) => {
        row.expand = expanded;
        this.refreshVirtualRows();
      };
    }
    return item;
  }

  dispatchVirtual(row, state) {
    this.dispatchEvent(new CustomEvent('itemselect', { bubbles: true, composed: true, detail: { state, fileIndex: row.fileIndex, declarationIndex: row.declarationIndex } }));
  }

}
