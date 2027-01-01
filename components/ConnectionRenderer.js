import { pathPoints, pathBounds, intersects, distanceToPath } from '../core/edgeGeometry.js';
import { edgeArrowPath } from '../core/impactLayout.js';

const createCanvas = (container) => {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, { position: 'absolute', inset: '0', display: 'block', pointerEvents: 'none' });
  container.appendChild(canvas);
  return canvas;
};

export default class ConnectionRenderer {
  constructor(host, panel, edges, ports) {
    this.host = host;
    this.panel = panel;
    this.edges = edges;
    this.ports = ports;
    this.canvas = createCanvas(edges);
    this.portCanvas = createCanvas(ports);
    this.context = this.canvas.getContext('2d');
    this.portContext = this.portCanvas.getContext('2d');
    this.routes = [];
    this.portData = [];
    this.visible = [];
    this.visiblePorts = [];
    this.options = {};
    this.host.dataset.renderer = 'canvas';
    this.motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.abort = new AbortController();
    this.host.addEventListener('scroll', () => this.schedule(), { passive: true, signal: this.abort.signal });
    this.host.addEventListener('pointermove', (event) => this.updateTitle(event), { passive: true, signal: this.abort.signal });
    this.host.addEventListener('pointerleave', () => this.host.removeAttribute('title'), { signal: this.abort.signal });
    this.resizeObserver = new ResizeObserver(() => this.schedule());
    this.resizeObserver.observe(host);
    this.paletteProbe = document.createElement('span');
    this.paletteProbe.hidden = true;
    panel.appendChild(this.paletteProbe);
    this.readPalette();
    this.initialize();
  }

  async initialize() {
    let application;
    try {
      const { Application, Graphics } = await import('./ConnectionGpu.js');
      if (this.disposed) return;
      application = new Application();
      await application.init({ preference: 'webgl', width: 1, height: 1, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true, antialias: true, backgroundAlpha: 0, autoStart: false });
      if (this.disposed) { application.destroy(); return; }
      // Some environments use a software implementation even when WebGL
      // exists. If Pixi chose a canvas backend, the existing fallback is enough.
      if (application.renderer.name !== 'webgl') { application.destroy(); return; }
      this.application = application;
      this.graphics = new Graphics();
      application.stage.addChild(this.graphics);
      Object.assign(application.canvas.style, { position: 'absolute', inset: '0', display: 'block', pointerEvents: 'none' });
      this.edges.prepend(application.canvas);
      this.host.dataset.renderer = 'webgl';
      this.size = null;
      this.schedule();
    } catch {
      try { application?.destroy(); } catch { /* Initialization may have failed before a renderer existed. */ }
      // Canvas remains available if hardware acceleration is unavailable.
    }
  }

  readPalette() {
    this.palette = {};
    for (const name of ['edge', 'accent', 'impact', 'surface']) {
      this.paletteProbe.style.color = `var(--inga-${name})`;
      this.palette[name] = getComputedStyle(this.paletteProbe).color;
    }
  }

  setRoutes(routes, options) {
    this.options = options;
    this.readPalette();
    this.routes = routes.map((route) => {
      const arrow = edgeArrowPath(route, route.selected && options.changedSelection);
      const points = pathPoints(route.path);
      const arrowPoints = pathPoints(arrow);
      return { points, arrowPoints, bounds: pathBounds([...points, ...arrowPoints]), path: new Path2D(route.path), arrow: new Path2D(arrow), selected: route.selected, count: route.count, source: route.sourceFile.dataset.key, target: route.targetFile.dataset.key };
    });
    this.host.dataset.edgeCount = String(this.routes.length);
    this.schedule();
  }

  setPorts(ports) {
    this.portData = ports;
    this.schedule(false);
  }

  setHover(key) {
    if (this.hovered === key) return;
    this.hovered = key;
    this.schedule();
  }

  schedule(rebuildEdges = true) {
    this.dirtyEdges ||= rebuildEdges;
    if (this.disposed || this.frame) return;
    this.frame = requestAnimationFrame((time) => {
      this.frame = null;
      this.draw(time);
    });
  }

  // Commit freshly measured routes and ports in the same frame as the cards.
  flush() {
    cancelAnimationFrame(this.frame);
    this.frame = null;
    this.draw(performance.now());
  }

  viewport() {
    const left = this.host.scrollLeft, top = this.host.scrollTop;
    const width = Math.max(1, this.host.clientWidth), height = Math.max(1, this.host.clientHeight);
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    return { left, top, width, height, right: left + width, bottom: top + height, ratio };
  }

  resetViewportBounds() {
    // When a new report is smaller, the positioned viewport overlays must
    // not themselves extend the old scrollable area and prevent clamping.
    for (const container of [this.edges, this.ports]) {
      container.style.left = '0px';
      container.style.top = '0px';
    }
    this.schedule();
  }

  resize(view) {
    for (const container of [this.edges, this.ports]) {
      container.style.left = `${view.left}px`;
      container.style.top = `${view.top}px`;
      container.style.width = `${view.width}px`;
      container.style.height = `${view.height}px`;
    }
    const size = `${view.width}:${view.height}:${view.ratio}`;
    if (this.size === size) return;
    this.size = size;
    for (const canvas of [this.canvas, this.portCanvas]) {
      canvas.width = Math.ceil(view.width * view.ratio);
      canvas.height = Math.ceil(view.height * view.ratio);
      canvas.style.width = `${view.width}px`;
      canvas.style.height = `${view.height}px`;
    }
    if (this.application) this.application.renderer.resize(view.width, view.height, view.ratio);
  }

  style(route) {
    const { files, changedSelection, focused } = this.options;
    const hover = files && this.hovered;
    const related = hover && (route.source === hover || route.target === hover);
    const color = route.selected ? this.palette[changedSelection ? 'accent' : 'impact'] : this.palette.edge;
    const width = related ? 2 : route.selected ? (files ? 2.5 : 3) : files ? 1.25 : 2;
    const opacity = hover ? (related ? 1 : 0.08) : route.selected ? 1 : files ? (changedSelection ? 0.42 : 0.62) : (focused || changedSelection ? 0.42 : 0.7);
    return { color, width, opacity, dashed: Boolean(related || route.selected), reverse: route.selected && changedSelection };
  }

  draw(time) {
    if (this.disposed) return;
    cancelAnimationFrame(this.animation);
    this.animation = null;
    const view = this.viewport();
    const previous = this.view;
    const moved = !previous || previous.left !== view.left || previous.top !== view.top || previous.width !== view.width || previous.height !== view.height || previous.ratio !== view.ratio;
    this.view = view;
    this.resize(view);
    if (moved || this.dirtyEdges) {
      this.visible = this.routes.filter((route) => intersects(route.bounds, view)).map((route) => ({ route, style: this.style(route) }));
      this.host.dataset.visibleEdgeCount = String(this.visible.length);
      if (this.application) this.drawStatic(view);
      this.dirtyEdges = false;
    }
    this.visiblePorts = this.portData.filter(({ position }) => position.x >= view.left - 8 && position.x <= view.right + 8 && position.y >= view.top - 8 && position.y <= view.bottom + 8);
    this.drawAnimated(time);
  }

  drawStatic(view) {
    const groups = new Map();
    for (const { route, style } of this.visible) {
      if (style.dashed) continue;
      const key = `${style.color}:${style.width}:${style.opacity}`;
      if (!groups.has(key)) groups.set(key, { style, routes: [] });
      groups.get(key).routes.push(route);
    }
    this.graphics.clear();
    this.graphics.position.set(-view.left, -view.top);
    const append = (points) => {
      this.graphics.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i += 1) this.graphics.lineTo(points[i].x, points[i].y);
    };
    for (const { style, routes } of groups.values()) {
      for (const route of routes) { append(route.points); append(route.arrowPoints); }
      this.graphics.stroke({ color: style.color, width: style.width, alpha: style.opacity, join: 'round', cap: 'round' });
    }
    this.application.render();
  }

  prepareContext(context, canvas) {
    const { ratio, left, top } = this.view;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(ratio, 0, 0, ratio, -left * ratio, -top * ratio);
    context.lineJoin = 'round';
    context.lineCap = 'round';
  }

  drawAnimated(time) {
    if (this.disposed || !this.view) return;
    this.prepareContext(this.context, this.canvas);
    let animate = false;
    for (const { route, style } of this.visible) {
      if (this.application && !style.dashed) continue;
      const ctx = this.context;
      ctx.globalAlpha = style.opacity;
      ctx.strokeStyle = style.color;
      ctx.lineWidth = style.width;
      ctx.setLineDash(style.dashed ? [6, 5] : []);
      ctx.lineDashOffset = style.dashed && this.motion ? (style.reverse ? 1 : -1) * (time * 11 / 850 % 11) : 0;
      ctx.stroke(route.path);
      ctx.setLineDash([]);
      ctx.stroke(route.arrow);
      animate ||= style.dashed;
    }
    this.prepareContext(this.portContext, this.portCanvas);
    const ctx = this.portContext;
    for (const { position, selected, searching } of this.visiblePorts) {
      ctx.beginPath();
      ctx.arc(position.x, position.y, selected ? 3.8 : 3.2, 0, Math.PI * 2);
      ctx.strokeStyle = selected ? this.palette[this.options.changedSelection ? 'accent' : 'impact'] : this.palette.edge;
      ctx.fillStyle = selected ? ctx.strokeStyle : this.palette.surface;
      ctx.lineWidth = 1.5;
      ctx.fill(); ctx.stroke();
      if (searching) {
        ctx.beginPath();
        const start = this.motion ? time * Math.PI * 2 / 900 : 0;
        ctx.arc(position.x, position.y, 7, start, start + 13 / 7);
        ctx.strokeStyle = this.palette.impact;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        animate = true;
      }
    }
    if (animate && this.motion) this.animation = requestAnimationFrame((next) => this.drawAnimated(next));
  }

  updateTitle(event) {
    if (!this.options.files || !this.view || event.composedPath().some((element) => element.matches?.('.file, .service-header, #map-toolbar'))) {
      this.host.removeAttribute('title');
      return;
    }
    const bounds = this.panel.getBoundingClientRect();
    const x = event.clientX - bounds.left, y = event.clientY - bounds.top;
    let closest, distance = 3.5;
    for (const { route } of this.visible) {
      if (!intersects(route.bounds, { left: x, right: x, top: y, bottom: y })) continue;
      const next = distanceToPath(route.points, x, y);
      if (next < distance) { closest = route; distance = next; }
    }
    if (closest) this.host.title = `${closest.count} declaration connection${closest.count === 1 ? '' : 's'}`;
    else this.host.removeAttribute('title');
  }

  dispose() {
    this.disposed = true;
    this.abort.abort();
    this.resizeObserver.disconnect();
    cancelAnimationFrame(this.frame);
    cancelAnimationFrame(this.animation);
    this.application?.destroy(true, { children: true });
    this.canvas.remove();
    this.portCanvas.remove();
    this.paletteProbe.remove();
  }
}
