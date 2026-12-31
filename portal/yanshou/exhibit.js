(() => {
  const card = document.getElementById('gw-ys');
  const one = (selector) => card.querySelector(selector);
  const all = (selector) => [...card.querySelectorAll(selector)];
  const tabs = all('[role="tab"]');
  const parts = all('.ys-part');
  const viewer = one('.ys-content');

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

  viewer.addEventListener('click', (e) => {
    if (e.target.closest('a, button, [role="button"]') || window.getSelection()?.toString()) return;
    one('.ys-title').click();
  });
  const archive = one('.ys-archive');
  one('[data-action="files"]').onclick = () => archive.showModal();
  one('.ys-x').onclick = () => archive.close();
  archive.onclick = (e) => {
    if (e.target !== archive) return;
    const r = archive.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      archive.close();
  };
})();
