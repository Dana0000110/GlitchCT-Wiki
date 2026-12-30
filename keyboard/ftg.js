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
  function gate(motion, beat, timeline) {
    const pad = svg('svg', { viewBox:'0 0 64 64', class:'ftg-pad', 'aria-hidden':'true' });
    pad.append(svg('circle', { cx:32, cy:32, r:25, class:'ftg-track' }));
    for (const [x,y] of xy.slice(1)) pad.append(svg('circle', { cx:x, cy:y, r:2, class:'ftg-notch' }));
    const trail = svg('path', { class:'ftg-trail' });
    const tip = svg('circle', { class:'ftg-tip', r:5 });
    pad.append(trail, tip);
    beat.append(pad);
    const strip = el('span', 'ftg-strip');
    beat.append(strip);
    let path = '';
    for (let i = 0; i < motion.length; i++) {
      const key = motion[i], prev = motion[i-1];
      const delta = (ring.indexOf(key) - ring.indexOf(prev) + 8) % 8;
      const arc = prev !== '5' && key !== '5' && (delta === 1 || delta === 7);
      path += (i === 0 ? 'M' : arc ? 'A25 25 0 0 ' + (delta === 1 ? 1 : 0) + ' ' : 'L') + xy[key].join(' ');
      const dir = el('span', 'ftg-direction', arrows[key]);
      dir.append(el('small', '', key));
      strip.append(dir);
      const segment = path;
      const draw = () => {
        trail.setAttribute('d', segment);
        tip.setAttribute('cx', xy[key][0]);
        tip.setAttribute('cy', xy[key][1]);
      };
      timeline.push({ nodes:[dir], draw, keys:[key] });
    }
    timeline.at(-1).draw();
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
          action.draw?.();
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
