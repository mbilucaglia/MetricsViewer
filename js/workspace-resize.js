(function () {
  'use strict';

  const layout = document.querySelector('.metrics-layout');
  const sidebar = document.getElementById('workspaceSidebar');
  const style = getComputedStyle(layout);
  const pixels = name => parseFloat(style.getPropertyValue(name));

  function connect({ divider, pane, vertical, property, limits, owner = layout, direction = vertical ? 1 : -1, beforeResize }) {
    const dimension = vertical ? 'height' : 'width';
    const coordinate = vertical ? 'clientY' : 'clientX';
    const size = () => Math.round(pane.getBoundingClientRect()[dimension]);
    let drag = null;

    function sync() {
      if (!divider.getClientRects().length) return;
      const { min, max } = limits();
      const current = size();
      divider.setAttribute('aria-valuemin', String(min));
      divider.setAttribute('aria-valuemax', String(max));
      divider.setAttribute('aria-valuenow', String(current));
      divider.setAttribute('aria-valuetext', current + ' pixel');
    }

    function resize(value) {
      const { min, max } = limits();
      beforeResize?.(value);
      owner.style.setProperty(property, Math.round(Math.max(min, Math.min(max, value))) + 'px');
      sync();
    }

    divider.addEventListener('pointerdown', event => {
      if (event.button !== 0 || drag) return;
      event.preventDefault();
      divider.focus({ preventScroll: true });
      drag = { id: event.pointerId, position: event[coordinate], size: size() };
      divider.setPointerCapture(event.pointerId);
      divider.classList.add('is-dragging');
    });

    document.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      const delta = event[coordinate] - drag.position;
      resize(drag.size + direction * delta);
    });

    function stopDragging(event) {
      if (!drag || (event.pointerId !== undefined && event.pointerId !== drag.id)) return;
      drag = null;
      divider.classList.remove('is-dragging');
    }
    document.addEventListener('pointerup', stopDragging);
    document.addEventListener('pointercancel', stopDragging);
    divider.addEventListener('lostpointercapture', stopDragging);
    window.addEventListener('blur', stopDragging);

    divider.addEventListener('keydown', event => {
      let value = size();
      const step = event.shiftKey ? 40 : 10;
      if (event.key === (vertical ? 'ArrowDown' : 'ArrowRight')) value += direction * step;
      else if (event.key === (vertical ? 'ArrowUp' : 'ArrowLeft')) value -= direction * step;
      else if (event.key === 'Home') value = limits().min;
      else if (event.key === 'End') value = limits().max;
      else return;
      event.preventDefault();
      resize(value);
    });

    divider.addEventListener('dblclick', () => {
      beforeResize?.(Infinity);
      owner.style.removeProperty(property);
      sync();
    });

    const observer = new ResizeObserver(sync);
    observer.observe(layout);
    observer.observe(pane);
    observer.observe(divider);
  }

  const shell = document.getElementById('drop');
  const rail = document.getElementById('analysisNavigation');
  const drawer = window.matchMedia('(max-width: 979px)');
  connect({
    divider: document.getElementById('navigationDivider'), pane: rail,
    vertical: false, direction: 1, owner: shell, property: '--navigation-width',
    limits: () => {
      const room = drawer.matches ? 32 : 736;
      return {min: 150, max: Math.max(150, shell.clientWidth - room)};
    },
    beforeResize: () => {
      if (!drawer.matches && shell.classList.contains('rail-collapsed')) {
        document.getElementById('collapseRail').click();
      }
    }
  });
  connect({
    divider: document.getElementById('workspaceDivider'), pane: sidebar, vertical: false,
    property: '--sidebar-width',
    limits: () => {
      const min = pixels('--sidebar-min');
      const available = layout.clientWidth - pixels('--workspace-main-min') - pixels('--workspace-divider-width');
      return { min, max: Math.max(min, Math.min(pixels('--sidebar-max'), available)) };
    }
  });
  connect({
    divider: document.getElementById('videoDivider'), pane: document.getElementById('stimulusMediaFrame'), vertical: true,
    property: '--workspace-video-height',
    limits: () => ({ min: pixels('--video-min'), max: pixels('--video-max') })
  });
  const desktop=window.matchMedia('(min-width: 781px)');
  let resizeFrame=null;
  connect({
    divider: document.getElementById('plotDivider'), pane: document.getElementById('workspacePlots'), vertical: true,
    property: '--workspace-chart-height', limits: () => ({min: 180, max: 2400})
  });
  function automaticHeight(){
    resizeFrame=null;
    const visible=!document.getElementById('workspace').hidden;
    if(!visible||!desktop.matches)return;
    // Measure in document coordinates so scrolling cannot change the workspace height.
    const top=layout.getBoundingClientRect().top+window.scrollY;
    const padding=parseFloat(getComputedStyle(document.getElementById('mainContent')).paddingBottom);
    const available=Math.max(240,Math.floor(window.innerHeight-top-padding));
    layout.style.setProperty('--workspace-auto-height',available+'px');
    layout.style.setProperty('--workspace-auto-video-height',Math.round(Math.max(110,Math.min(200,available*.25)))+'px');
  }
  function scheduleHeight(){if(resizeFrame===null)resizeFrame=requestAnimationFrame(automaticHeight);}
  window.addEventListener('resize',scheduleHeight);
  const chromeObserver=new ResizeObserver(scheduleHeight);
  for(const selector of ['.workspace-content > .settings','#activeWindow','#workspaceNotice','#analysisError','.page-header','#errors'])chromeObserver.observe(document.querySelector(selector));
  new MutationObserver(scheduleHeight).observe(document.getElementById('workspace'),{attributes:true,attributeFilter:['hidden']});
  const panelList = document.getElementById('panelList');
  const panelTrigger = document.getElementById('openPanelList');
  const choices = Array.from(panelList.querySelectorAll('input'), input => ({
    input, panel: document.getElementById(input.getAttribute('aria-controls'))
  }));
  function refreshPanels() {
    const visible = new Set();
    for (const {input, panel} of choices) {
      input.checked = !panel.classList.contains('panel-closed');
      input.closest('label').hidden = panel.hidden;
      if (input.checked && !panel.hidden) visible.add(panel.id);
    }
    const main = visible.has('visualPanel') || visible.has('statsPanel');
    const side = visible.has('videoCard') || visible.has('subjectPanel');
    layout.dataset.chart = String(main);
    layout.dataset.left = String(main || visible.has('etTimeline'));
    layout.dataset.side = String(side);
    layout.toggleAttribute('data-empty', !main && !side && !visible.has('etTimeline'));
    scheduleHeight();
  }
  const availability = new MutationObserver(refreshPanels);
  for (const {input, panel} of choices) {
    availability.observe(panel, {attributes: true, attributeFilter: ['hidden']});
    input.addEventListener('change', () => {
      panel.classList.toggle('panel-closed', !input.checked);
      refreshPanels();
    });
  }
  for (const id of ['viewTab', 'statsTab']) {
    const tab = document.getElementById(id);
    tab.addEventListener('click', () => {
      document.getElementById(tab.getAttribute('aria-controls')).classList.remove('panel-closed');
      refreshPanels();
    });
  }
  function positionPanelList() {
    if (!panelList.matches(':popover-open')) return;
    const rect = panelTrigger.getBoundingClientRect();
    panelList.style.setProperty('--panel-list-top', Math.max(8, rect.bottom + 4) + 'px');
    panelList.style.setProperty('--panel-list-right', Math.max(8, Math.min(window.innerWidth - rect.right, window.innerWidth - panelList.offsetWidth - 8)) + 'px');
  }
  panelList.addEventListener('toggle', positionPanelList);
  window.addEventListener('scroll', positionPanelList, true);
  window.addEventListener('resize', positionPanelList);

  const videoCard = document.getElementById('videoCard');
  const mediaFrame = document.getElementById('stimulusMediaFrame');
  function fitSoloVideo() {
    if (desktop.matches && document.getElementById('subjectPanel').matches('[hidden], .panel-closed')
        && videoCard.clientHeight && mediaFrame.clientHeight) {
      const controls = videoCard.offsetHeight - mediaFrame.offsetHeight;
      const available = Math.max(pixels('--video-min'), sidebar.clientHeight - controls);
      videoCard.style.setProperty('--solo-video-height', available + 'px');
    } else {
      videoCard.style.removeProperty('--solo-video-height');
    }
  }
  const videoSize = new ResizeObserver(() => requestAnimationFrame(fitSoloVideo));
  for (const panel of [sidebar, videoCard, mediaFrame, document.getElementById('subjectPanel')]) videoSize.observe(panel);
  refreshPanels();
  automaticHeight();
})();
