// The article and the Wiki editor use the same renderer. The source is plain text.
(() => {
  if (!window.customElements || customElements.get('gc-ftg')) return;
  const arrows = '·↙↓↘←•→↖↑↗';
  const xy = [null, [14,50], [32,57], [50,50], [7,32], [32,32], [57,32], [14,14], [32,7], [50,14]];
  const ring = '89632147';
  function parse(source) {
    const text = source.toUpperCase().trim().replace(/\s*\+\s*/g, '+');
    if (!text || text.length > 160) return null;
    const groups = [];
    // Digits describe a continuous motion. An attack after a motion finishes it.
    // Whitespace between attacks starts a new beat, while + is simultaneous.
    for (const chunk of text.split(/\s*[,，>→]\s*/)) {
      if (!chunk) return null;
      let step;
      for (const word of chunk.split(/\s+/)) {
        const tokens = word.match(/[1-9]+|[LMH][PK]|\+/g);
        if (!tokens || tokens.join('') !== word) return null;
        let plus = false;
        for (const token of tokens) {
          if (token === '+') {
            if (plus || !step || tokens[0] === '+') return null;
            plus = true;
          } else if (/^\d/.test(token)) {
            if (plus) return null;
            step = { motion: token, buttons: [] };
            groups.push(step);
          } else {
            if (!step || (step.buttons.length && !plus)) {
              step = { motion: '', buttons: [] };
              groups.push(step);
            }
            step.buttons.push(token);
            plus = false;
          }
        }
        if (plus) return null;
      }
    }
    return groups;
  }

  const el = (name, cls, text = '') => {
    const node = document.createElement(name);
    node.className = cls;
    node.textContent = text;
    return node;
  };
  const svg = (name, attrs) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  };
  // Put a head on each edge, clear of the stick and the starting point.
  // At the midpoint of both a circular arc and a symmetric quadratic the
  // tangent is parallel to the chord. No SVG marker IDs need to be shared.
  function directedEdge(from, to, reverse) {
    const [x,y] = xy[from], [u,v] = xy[to];
    const dx = u-x, dy = v-y, length = Math.hypot(dx,dy);
    let mx = (x+u)/2, my = (y+v)/2, angle = Math.atan2(dy,dx);
    let path = 'M' + x + ' ' + y;
    if (!length) {
      // A repeated position is a self-loop, not a trip through neutral.
      const inward = from === '5' ? -Math.PI/2 : Math.atan2(32-y,32-x);
      mx = x + 16*Math.cos(inward);
      my = y + 16*Math.sin(inward);
      angle = inward + Math.PI/2;
      path += 'A8 8 0 0 1 ' + mx + ' ' + my + 'A8 8 0 0 1 ';
    } else {
      const delta = (ring.indexOf(to) - ring.indexOf(from) + 8) % 8;
      let offset = 0;
      if (reverse) {
        // Opposite directions take separate lanes, including immediate returns.
        offset = 5;
        path += 'Q' + (mx-2*offset*dy/length) + ' ' + (my+2*offset*dx/length) + ' ';
      } else if (from !== '5' && to !== '5' && (delta === 1 || delta === 7)) {
        offset = (delta === 1 ? -1 : 1) * (25 - Math.sqrt(625 - length*length/4));
        path += 'A25 25 0 0 ' + (delta === 1 ? 1 : 0) + ' ';
      } else path += 'L';
      mx -= offset*dy/length;
      my += offset*dx/length;
    }
    const edge = svg('g', { class:'ftg-edge', 'data-from':from, 'data-to':to });
    edge.append(
      svg('path', { class:'ftg-trail', d:path + u + ' ' + v }),
      svg('path', { class:'ftg-arrow', d:'M-5 -6L5 0L-5 6L-3 0Z',
        transform:'translate(' + mx + ' ' + my + ') rotate(' + angle*180/Math.PI + ')' })
    );
    return edge;
  }
  // Fold only complete, uninterrupted turns. Returning to the first direction
  // ends one lap and starts the next without a second press at the seam.
  function rotation(motion) {
    const laps = (motion.length-1)/8;
    if (!laps || !Number.isInteger(laps) || motion.includes('5')) return;
    const start = ring.indexOf(motion[0]);
    for (const sign of [1,-1]) {
      const cycle = Array.from({length:8}, (_,i)=>ring[(start+sign*i+8)%8]).join('');
      if (cycle.repeat(laps) + cycle[0] === motion) return { laps, clockwise:sign === 1 };
    }
  }
  function gate(motion, beat, timeline) {
    const pad = svg('svg', { viewBox:'-3 -3 70 70', class:'ftg-pad', 'aria-hidden':'true' });
    pad.append(svg('circle', { cx:32, cy:32, r:25, class:'ftg-track' }));
    for (const [x,y] of xy.slice(1)) pad.append(svg('circle', { cx:x, cy:y, r:2, class:'ftg-notch' }));
    const edges = new Map(), routes = svg('g', { class:'ftg-routes' });
    const [sx,sy] = xy[motion[0]];
    const start = svg('circle', { class:'ftg-start', cx:sx, cy:sy, r:4 });
    const tip = svg('circle', { class:'ftg-tip', r:4.5 });
    pad.append(routes, start, tip);
    beat.append(pad);
    const strip = el('span', 'ftg-strip');
    const turn = rotation(motion);
    let counter;
    if (turn) {
      counter = svg('text', { x:32, y:37, 'text-anchor':'middle', class:'ftg-lap', 'data-total':'×'+turn.laps });
      pad.append(counter);
      const info = el('span', 'ftg-turn');
      const heading = el('span', 'ftg-degrees', (turn.clockwise ? '↻ ' : '↺ ') + (turn.laps*360) + '°');
      info.append(heading, strip);
      beat.append(info);
    } else beat.append(strip);
    for (let i = 0; i < motion.length; i++) {
      const key = motion[i], prev = motion[i-1];
      if (prev && !edges.has(prev+key)) {
        edges.set(prev+key, directedEdge(prev, key, motion.includes(key+prev)));
      }
      const position = turn && i ? (i-1)%8+1 : i;
      let dir = strip.children[position];
      if (!dir) {
        dir = el('span', 'ftg-direction', turn ? key : arrows[key]);
        if (!turn) dir.append(el('small', '', key));
        strip.append(dir);
      }
      const draw = playing => {
        if (turn) {
          const lap = Math.max(1, Math.ceil(i/8));
          counter.textContent = playing ? lap + '/' + turn.laps : counter.dataset.total;
          if (position === 1) routes.replaceChildren();
        }
        if (prev) routes.append(edges.get(prev+key));
        else routes.replaceChildren();
        start.setAttribute('r', i && motion[0] === key ? 7.5 : 4);
        tip.setAttribute('cx', xy[key][0]);
        tip.setAttribute('cy', xy[key][1]);
      };
      draw();
      timeline.push({ nodes:[dir], draw, keys:[key] });
    }
  }

  customElements.define('gc-ftg', class extends HTMLElement {
    connectedCallback() {
      if (this.firstElementChild) return;
      const source = this.textContent.trim();
      const groups = parse(source);
      if (!groups) return; // Never discard unrecognized notation.
      const replay = el('button', 'ftg-replay');
      replay.type = 'button';
      const en = document.documentElement.lang.startsWith('en');
      replay.title = (en ? 'Replay • ' : '重放输入 · ') + source;
      replay.setAttribute('aria-label', replay.title);
      const timeline = [];
      for (const { motion, buttons } of groups) {
        if (timeline.length) replay.append(el('span', 'ftg-next', '›'));
        const beat = el('span', 'ftg-beat');
        if (motion) gate(motion, beat, timeline);
        if (buttons.length) {
          const nodes = [];
          for (const label of buttons) {
            if (nodes.length || motion) beat.append(el('span', 'ftg-plus', '+'));
            const cap = el('span', 'ftg-hit', label);
            cap.dataset.power = label[0];
            nodes.push(cap);
            beat.append(cap);
          }
          timeline.push({ nodes, keys:buttons });
        }
        replay.append(beat);
      }
      replay.append(el('span', 'ftg-play', '▶'));
      this.replaceChildren(replay);
      let active = [];
      const frame = keys => this.dispatchEvent(new CustomEvent('glitchct:ftg-frame', {detail:keys}));
      const reset = () => {
        clearTimeout(this.timer);
        active.forEach(node => node.classList.remove('is-hit'));
        replay.classList.remove('is-playing');
        for (const lap of replay.querySelectorAll('.ftg-lap')) lap.textContent = lap.dataset.total;
        frame([]);
      };
      this.stop = () => {
        reset();
        for (const action of timeline) action.draw?.();
      };
      replay.addEventListener('click', () => {
        this.stop();
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
          active = timeline.flatMap(action => action.nodes);
          active.forEach(node => node.classList.add('is-hit'));
          this.timer = setTimeout(reset, 550);
          return;
        }
        replay.classList.add('is-playing');
        const advance = index => {
          active.forEach(node => node.classList.remove('is-hit'));
          const action = timeline[index];
          if (!action) return reset();
          action.draw?.(true);
          frame(action.keys);
          active = action.nodes;
          active.forEach(node => node.classList.add('is-hit'));
          this.timer = setTimeout(() => advance(index + 1), action.draw ? 235 : 380);
        };
        advance(0);
      });
    }
    disconnectedCallback() { this.stop?.(); }
  });
})();
