(() => {
  const en = document.documentElement.lang === 'en';
  const input = document.querySelector('#lookup');
  const empty = document.querySelector('#empty');
  const count = document.querySelector('#matches');
  const chapters = [...document.querySelectorAll('nav a')].map(link => {
    const section = document.querySelector(link.hash);
    const label = section.querySelector('h2').textContent;
    const topics = [...section.querySelectorAll('.topic')].map(node => ({
      node, text: (label + ' ' + node.id + ' ' + node.textContent).toLowerCase()
    }));
    return { link, section, topics };
  });
  const total = chapters.reduce((sum, chapter) => sum + chapter.topics.length, 0);
  function highlight() {
    const shown = chapters.filter(c => !c.section.hidden);
    const active = shown.filter(c => c.section.getBoundingClientRect().top <= 90).pop() || shown[0];
    for (const chapter of chapters) {
      if (chapter === active) chapter.link.setAttribute('aria-current', 'location');
      else chapter.link.removeAttribute('aria-current');
    }
  }
  function filter() {
    const terms = input.value.toLowerCase().trim().split(/\s+/).flatMap(word =>
      /^(params|markup|outputs|pagination)\./.test(word) ? word.split('.') : [word]
    );
    let matches = 0;
    for (const {link, section, topics} of chapters) {
      let shown = 0;
      for (const {node, text} of topics) {
        node.hidden = !terms.every(term => text.includes(term));
        if (!node.hidden) shown++;
      }
      section.hidden = link.hidden = shown === 0;
      matches += shown;
    }
    count.textContent = matches + ' / ' + total;
    empty.hidden = matches > 0;
    highlight();
  }
  function clear() {
    input.value = '';
    filter();
    input.focus();
  }
  input.addEventListener('input', filter);
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') clear();
  });
  document.querySelector('#clear').addEventListener('click', clear);
  document.querySelector('.lookup').hidden = false;
  window.addEventListener('scroll', highlight, {passive: true});
  window.addEventListener('resize', highlight);
  window.addEventListener('hashchange', () => {
    const target = document.getElementById(location.hash.slice(1));
    if (target?.closest('[hidden]')) {
      input.value = '';
      filter();
      target.scrollIntoView();
    }
  });
  for (const link of document.querySelectorAll('.lang-link, .zh-source')) {
    link.addEventListener('click', () => { link.hash = location.hash; });
  }
  for (const sample of document.querySelectorAll('.snippet')) {
    const code = sample.querySelector('code');
    const button = document.createElement('button');
    const label = en ? 'Copy' : '复制';
    button.type = 'button';
    button.textContent = label;
    button.setAttribute('aria-live', 'polite');
    let timer;
    button.addEventListener('click', async () => {
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(code.textContent);
        button.textContent = en ? 'Copied' : '已复制';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        button.textContent = en ? 'Copy selection' : '请复制选区';
      }
      timer = setTimeout(() => { button.textContent = label; }, 2400);
    });
    sample.querySelector('.file').append(button);
  }
  filter();
})();
