// One set of controls serves both the gallery card and its enlarged view.
(() => {
  const card = document.getElementById('gw-ys');
  const one = (selector) => card.querySelector(selector);
  const all = (selector) => [...card.querySelectorAll(selector)];
  const tabs = all('[role="tab"]');
  const parts = all('.ys-part');
  const viewer = one('.ys-content');
  const theatre = one('.ys-theatre');
  const expand = one('.ys-expand');

  function choose(buttons, n) {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(n === i)));
  }

  function switchView(n) {
    tabs.forEach((tab, i) => {
      tab.tabIndex = n === i ? 0 : -1;
      tab.setAttribute('aria-selected', String(i === n));
      one('#' + tab.getAttribute('aria-controls')).hidden = i !== n;
    });
    for (const selector of ['.ys-page', '.ys-main']) {
      all(selector).forEach((e, i) => {
        e.hidden = i !== n;
      });
    }
    one('.ys-seal').textContent = ['守脊', '五合', '伴读'][n];
    all('.ys-credit').forEach((e) => {
      e.textContent = ['原作 R2 · 实时 3D', '原模型分件图', 'AI 概念效果图'][n];
    });
  }

  tabs.forEach((tab, i) => {
    tab.onclick = () => switchView(i);
    tab.onkeydown = (e) => {
      const next = { ArrowLeft: (i + 2) % 3, ArrowRight: (i + 1) % 3, Home: 0, End: 2 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      switchView(next);
      tabs[next].focus();
    };
  });

  function pick(n) {
    choose(parts, n);
    const p = parts[n];
    const text = p.getAttribute('aria-label') + '　·　' + p.dataset.faces + ' 三角面';
    all('.ys-part-name').forEach((e) => {
      e.textContent = text;
    });
    const open = one('.ys-enlarge-part');
    open.textContent = '三维近看第 ' + (n + 1) + ' 件';
    open.href = './yanshou/live.html#part-' + (n + 1);
  }
  parts.forEach((p, n) => {
    p.onclick = () => pick(n);
    p.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        pick(n);
      }
    };
  });
  pick(0);

  one('[data-action="files"]').onclick = () => one('.ys-archive').showModal();

  expand.onclick = () => {
    if (theatre.open) {
      theatre.close();
      return;
    }
    card.style.minHeight = card.offsetHeight + 'px';
    theatre.append(viewer);
    expand.setAttribute('aria-label', '收起展台');
    theatre.showModal();
    expand.focus({ preventScroll: true });
  };
  theatre.onclose = () => {
    card.prepend(viewer);
    card.style.minHeight = '';
    expand.setAttribute('aria-label', '放大展台');
    expand.focus({ preventScroll: true });
  };
  for (const d of all('dialog')) {
    const close = d.querySelector('.ys-x');
    if (close) close.onclick = () => d.close();
    d.onclick = (e) => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        d.close();
    };
  }
})();
