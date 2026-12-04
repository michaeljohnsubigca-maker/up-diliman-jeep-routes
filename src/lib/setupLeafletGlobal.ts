import L from 'leaflet';

if (typeof globalThis !== 'undefined') {
  (globalThis as unknown as { L: typeof L }).L = L;
}

// Guard Leaflet 1.9.4 L.Canvas._redraw against queued rAF firing after map.remove() deletes _ctx
const canvasProto = L.Canvas.prototype as unknown as {
  _redraw?: (this: { _ctx?: unknown }) => void;
};
if (typeof canvasProto._redraw === 'function') {
  const originalRedraw = canvasProto._redraw;
  canvasProto._redraw = function (this: { _ctx?: unknown }) {
    if (!this._ctx) return;
    originalRedraw.call(this);
  };
}
