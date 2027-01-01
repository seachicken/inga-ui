import { cssomSheet } from 'twind';
import install from '@twind/with-web-components';
import config from '../twind.config';
import { selectState } from '../core/state.js';

const withTwind = install(config);
const sheet = cssomSheet({ target: new CSSStyleSheet() });
sheet.target.replaceSync(`
  :host { display: block; min-width: 0; }
  :host([hidden]) { display: none; }
  #item {
    min-height: 27px;
    margin: 1px 5px;
    border-radius: 5px;
    box-sizing: border-box;
    cursor: pointer;
  }
  #head { min-width: 0; gap: 3px; }
  #item:hover, .hover { background-color: var(--inga-hover); }
  #item.active { background-color: var(--inga-impact-soft); box-shadow: inset 2px 0 var(--inga-impact); }
  #item:focus-visible { outline: 1px solid var(--inga-impact); }
  #expand-icon { color: var(--inga-muted); fill: var(--inga-muted); flex: 0 0 16px; }
  ::slotted([slot="icon"]) { color: var(--inga-muted); fill: currentColor; flex: 0 0 14px; }
  ::slotted([slot="body"]) { color: var(--inga-text); min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .declaration-name {
    color: var(--inga-text);
  }
`);

export default class TreeItem extends withTwind(HTMLElement) {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.adoptedStyleSheets = [sheet.target];
    this.shadowRoot.innerHTML = `
      <li>
        <div id="item" class="py-1" role="button" tabindex="0">
          <div id="head" class="flex items-center">
            <div id="expand-icon" class="px-1 invisible"></div>
            <slot name="icon"></slot>
            <slot name="body"></slot>
          </div>
        </div>
        <ul id="children"></ul>
      </li>
    `;

    this.callbackStateChanged = () => {};
    this.callbackExpandChanged = () => {};
  }

  get expand() {
    return this.getAttribute('expand') === 'true';
  }

  set expand(value) {
    this.setAttribute('expand', value);
  }

  get activable() {
    return this.getAttribute('activable') === 'true';
  }

  set activable(value) {
    this.setAttribute('activable', value);
  }

  get active() {
    return this.getAttribute('active') === 'true';
  }

  set active(value) {
    if (!this.activable) {
      return;
    }
    this.setAttribute('active', value);
  }

  get nest() {
    return this.getAttribute('nest');
  }

  set nest(value) {
    this.setAttribute('nest', value);
  }

  set onStateChanged(callback) {
    this.callbackStateChanged = callback;
  }

  set onExpandChanged(callback) {
    this.callbackExpandChanged = callback;
  }

  setExpandable() {
    this.shadowRoot.querySelector('#expand-icon').classList.remove('invisible');
  }

  appendChild(child) {
    const children = this.shadowRoot.querySelector('#children');
    children.appendChild(child);
    this.setExpandable();
  }

  connectedCallback() {
    super.connectedCallback();
    if (this.listenersInstalled) return;
    this.listenersInstalled = true;

    const item = this.shadowRoot.querySelector('#item');
    if (!this.activable && !this.hasAttribute('expand')) this.expand = true;
    item.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      item.click();
    });
    if (!this.activable) {
      item.addEventListener('click', () => { this.expand = !this.expand; this.callbackExpandChanged(this.expand); });
    } else {
      item.setAttribute('aria-pressed', String(this.active));
      item.addEventListener('click', () => {
        this.active = !this.active;
        if (this.active) {
          item.classList.add('active');
          this.callbackStateChanged(selectState.SELECT);
        } else {
          item.classList.remove('active');
          this.callbackStateChanged(selectState.NORMAL);
        }
      });
      item.addEventListener('mouseenter', () => {
        if (this.active) {
          return;
        }
        item.classList.add('hover');
        this.callbackStateChanged(selectState.OVER);
      });
      item.addEventListener('mouseleave', () => {
        if (this.active) {
          return;
        }
        item.classList.remove('hover');
        this.callbackStateChanged(selectState.NORMAL);
      });
    }
  }

  static get observedAttributes() {
    return ['nest', 'expand', 'active'];
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (name === 'nest') {
      const head = this.shadowRoot.querySelector('#head');
      head.style.marginLeft = `${Number(newValue) * 10}px`;
    } else if (name === 'expand') {
      const expandIcon = this.shadowRoot.querySelector('#expand-icon');
      const children = this.shadowRoot.querySelector('#children');
      if (!this.activable) this.shadowRoot.querySelector('#item').setAttribute('aria-expanded', newValue);
      if (newValue === 'true') {
        expandIcon.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16"><path d="M12.78 5.22a.749.749 0 0 1 0 1.06l-4.25 4.25a.749.749 0 0 1-1.06 0L3.22 6.28a.749.749 0 1 1 1.06-1.06L8 8.939l3.72-3.719a.749.749 0 0 1 1.06 0Z"></path></svg>';
        children.classList.remove('hidden');
      } else {
        expandIcon.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16"><path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L9.94 8 6.22 4.28a.75.75 0 0 1 0-1.06Z"></path></svg>';
        children.classList.add('hidden');
      }
    } else if (name === 'active') {
      const item = this.shadowRoot.querySelector('#item');
      item.setAttribute('aria-pressed', newValue);
      if (newValue === 'true') {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
        item.classList.remove('hover');
      }
    }
  }
}
