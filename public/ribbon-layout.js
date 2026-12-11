// Arc-length layout: every hour owns space on one uninterrupted path.
export function ribbonLayout(hours, height, previous = null, zoom = 1, anchorKey = null) {
  const radius = 36 * Math.max(0.6,zoom),
    top = 22 + radius,
    bottom = Math.max(top + 1, height - top),
    straight = bottom - top,
    period = straight + Math.PI * radius;
  // Preserve the curve phase of shared hours when the bounded date window moves.
  // Prepending history must translate the world horizontally, never flip its bends.
  let phaseOffset = 0,
    prefixLength = 0;
  const oldSlots = new Map(
    previous?.slots.map((slot) => [slot.key, slot]) || [],
  );
  const preferred=anchorKey&&oldSlots.has(anchorKey)&&hours.some(h=>(h.key||h.day+":"+h.hour)===anchorKey)?anchorKey:null;
  for (const hour of hours) {
    const key = hour.key || hour.day + ":" + hour.hour;
    if (oldSlots.has(key)&&(!preferred||preferred===key)) {
      phaseOffset =
        (previous.phaseOffset + oldSlots.get(key).start) *
          (previous.period === period ? 1 : period / previous.period) -
        prefixLength;
      break;
    }
    prefixLength += (hour.length ?? Math.max(76, hour.icons.length * 52 + 20)) * zoom;
  }
  const firstColumn = Math.floor(phaseOffset / period);
  function point(distance) {
    const column = Math.floor((distance + phaseOffset) / period),
      t = distance + phaseOffset - column * period,
      up = column % 2 === 0,
      x = 22 + radius + (column - firstColumn) * radius * 2;
    if (t <= straight)
      return { x, y: up ? bottom - t : top + t, dx: 0, dy: up ? -1 : 1 };
    const a = (t - straight) / radius;
    return {
      x: x + radius - radius * Math.cos(a),
      y: (up ? top : bottom) + (up ? -1 : 1) * radius * Math.sin(a),
      dx: Math.sin(a),
      dy: (up ? -1 : 1) * Math.cos(a),
    };
  }
  function path(start, end) {
    const first=point(start);let d='M '+first.x+' '+first.y,s=start;
    while(s<end-0.00001){const col=Math.floor((s+phaseOffset+0.000001)/period),t=s+phaseOffset-col*period;const line=t<straight-0.000001;const boundary=(col*period-phaseOffset)+(line?straight:period);const next=Math.min(end,boundary),p=point(next);if(next<=s+0.000001)break;d+=line?' L '+p.x+' '+p.y:' A '+radius+' '+radius+' 0 0 '+(col%2===0?1:0)+' '+p.x+' '+p.y;s=next;}return d;
  }
  let cursor = 0;
  const slots = hours.map((h) => {
    const key = h.key || h.day + ":" + h.hour;
    const length = (h.length ?? Math.max(76, h.icons.length * 52 + 20)) * zoom,
      start = cursor;
    cursor += length;
    return {
      ...h,
      key,
      start,
      end: cursor,
      center: point(start + length / 2),
      path: path(start, cursor),
      bubbles: h.icons.map((id, i) => ({
        id,
        distance:
          start + length / 2 + (i - (h.icons.length - 1) / 2) * 52 * zoom,
        ...point(
          start + length / 2 + (i - (h.icons.length - 1) / 2) * 52 * zoom,
        ),
      })),
    };
  });
  return {
    height,
    zoom,
    period,
    phaseOffset,
    slots,
    point,
    segment: path,
    path: path(0, cursor),
    end: point(cursor),
    width: point(cursor).x + 95,
    length: cursor,
  };
}
