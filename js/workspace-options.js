(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  byId('openMethods').onclick = () => byId('methodsDialog').showModal();

  const rail = byId('analysisNavigation');
  const views = byId('modeNavigation');
  const fileBranch = rail.querySelector('.file-branch');
  const workspace = byId('workspace');
  const modes = [byId('seriesTab'), byId('summaryTab')];
  let activeMode;
  let branch = workspace.hidden ? 'files' : 'mode';

  function showBranch(next) {
    branch = next;
    fileBranch.open = next === 'files';
    views.hidden = next !== 'mode';
    for (const mode of modes) {
      mode.setAttribute('aria-expanded', String(mode === activeMode && !views.hidden));
    }
  }

  function placeViews() {
    const mode = byId(views.getAttribute('aria-labelledby'));
    if (activeMode !== mode) {
      activeMode = mode;
      if (mode.nextElementSibling !== views) mode.after(views);
      showBranch(workspace.hidden ? 'files' : 'mode');
    }
    byId('pathMode').textContent = mode.getAttribute('aria-label');
    byId('pathView').textContent = views.querySelector('[aria-pressed="true"]').getAttribute('aria-label');
  }
  new MutationObserver(placeViews).observe(views, {attributes: true, attributeFilter: ['aria-labelledby']});
  new MutationObserver(placeViews).observe(views, {subtree: true, attributes: true, attributeFilter: ['aria-pressed']});
  placeViews();

  fileBranch.querySelector('summary').addEventListener('click', event => {
    event.preventDefault();
    showBranch(branch === 'files' ? null : 'files');
  });
  for (const mode of modes) {
    mode.addEventListener('click', () => {
      if (mode === activeMode) showBranch(branch === 'mode' ? null : 'mode');
    }, true);
  }
  let hasWorkspace = !workspace.hidden;
  new MutationObserver(() => {
    if (hasWorkspace === !workspace.hidden) return;
    hasWorkspace = !workspace.hidden;
    showBranch(hasWorkspace ? 'mode' : 'files');
  }).observe(workspace, {attributes: true, attributeFilter: ['hidden']});

  const compact = window.matchMedia('(max-width: 979px)');
  function sizeNavigation() {
    rail.toggleAttribute('popover', compact.matches);
  }
  sizeNavigation();
  compact.addEventListener('change', sizeNavigation);
  rail.addEventListener('click', event => {
    if (event.target.closest('#viewTab, #statsTab') && rail.matches(':popover-open')) {
      rail.hidePopover();
      byId('openNavigation').focus({preventScroll: true});
    }
  });

  const files = byId('fileActionsMenu');
  const options = byId('workspaceOptionsMenu');
  const shell = byId('drop');
  const collapse = byId('collapseRail');
  collapse.onclick = () => {
    const mini = shell.classList.toggle('rail-collapsed');
    collapse.setAttribute('aria-expanded', String(!mini));
    collapse.title = mini ? 'Espandi sidebar' : 'Riduci sidebar';
    collapse.setAttribute('aria-label', collapse.title);
  };
  byId('startFiles').onclick = () => byId('files').click();
  byId('startDemo').onclick = () => byId('demo').click();
  byId('demo').addEventListener('click', () => {
    if (rail.matches(':popover-open')) rail.hidePopover();
  });

  function prepareOptions() {
    showBranch(null);
    for (const entry of options.querySelectorAll('[data-open-control]')) {
      const control = byId(entry.dataset.openControl);
      entry.hidden = control.disabled || control.hidden || (!['openStatsSettings', 'openOutlierSettings'].includes(control.id) && !control.getClientRects().length);
      if (control.id === 'openBaselineMap') entry.textContent = control.textContent;
    }
  }

  function connectMenu(menu, trigger, prepare) {
    const isOpen = () => menu.matches(':popover-open');
    const items = () => Array.from(menu.querySelectorAll('button:not([hidden]):not(:disabled)'));
    let startAtEnd = false;

    function position() {
      if (!isOpen()) return;
      const rect = trigger.getBoundingClientRect();
      const gap = 4, margin = 8;
      const below = window.innerHeight - rect.bottom - margin - gap;
      const above = rect.top - margin - gap;
      const upwards = below < menu.scrollHeight + 2 && above > below;
      menu.style.maxHeight = Math.max(0, upwards ? above : below) + 'px';
      menu.style.top = (upwards ? rect.top - menu.offsetHeight - gap : rect.bottom + gap) + 'px';
      menu.style.left = Math.max(margin, Math.min(rect.left, window.innerWidth - menu.offsetWidth - margin)) + 'px';
    }

    menu.addEventListener('beforetoggle', event => {
      const opening = event.newState === 'open';
      trigger.setAttribute('aria-expanded', String(opening));
      if (opening) prepare?.();
    });
    menu.addEventListener('toggle', () => {
      if (!isOpen()) return;
      position();
      items().at(startAtEnd ? -1 : 0)?.focus({preventScroll: true});
      startAtEnd = false;
    });
    trigger.addEventListener('keydown', event => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      startAtEnd = event.key === 'ArrowUp';
      if (isOpen()) items().at(startAtEnd ? -1 : 0)?.focus();
      else menu.showPopover({source: trigger});
    });
    function closeToTrigger() {
      menu.hidePopover();
      trigger.focus({preventScroll: true});
    }
    menu.addEventListener('click', event => {
      if (isOpen() && event.target.closest('button')) closeToTrigger();
    }, true);
    menu.addEventListener('keydown', event => {
      if (event.key === 'Tab' || event.key === 'Escape') {
        if (event.key === 'Escape') event.preventDefault();
        closeToTrigger();
        return;
      }
      const choices = items(), index = choices.indexOf(document.activeElement);
      const positions = {Home: 0, End: choices.length - 1, ArrowDown: index + 1, ArrowUp: index - 1};
      if (!Object.hasOwn(positions, event.key) || !choices.length) return;
      event.preventDefault();
      choices[(positions[event.key] + choices.length) % choices.length].focus();
    });
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
  }
  connectMenu(files, byId('openFileActions'));
  connectMenu(options, byId('openWorkspaceOptions'), prepareOptions);
  for (const entry of document.querySelectorAll('[data-open-control]')) {
    entry.onclick = () => byId(entry.dataset.openControl).click();
  }

  const factorSelect = byId('quickFactor');
  function syncFactor() {
    const visible = byId('groupAverages').checked;
    byId('quickFactorControl').hidden = !visible;
    if (!visible) return;
    const state = window.MetricsFactors.snapshot();
    factorSelect.replaceChildren(...state.factors.map(f => new Option(f.name, f.id)));
    factorSelect.value = state.active;
  }
  factorSelect.onchange = () => {
    const state = window.MetricsFactors.snapshot();
    window.MetricsFactors.apply({...state, active: factorSelect.value});
  };
  document.addEventListener('metrics-invalidated', syncFactor);
  let gazeOnly;
  document.addEventListener('metrics-invalidated', event => {
    const next = event.detail.mode === 'series' && !byId('metric').value;
    if (next !== gazeOnly) byId('etTimeline').open = next;
    gazeOnly = next;
  });
  document.addEventListener('metrics-dataset-replaced', () => { gazeOnly = undefined; });
})();
