for (const trigger of document.querySelectorAll('.compact-bar [popovertarget]')) {
  const panel = trigger.popoverTargetElement;
  function position() {
    if (!panel.matches(':popover-open')) return;
    const rect = trigger.getBoundingClientRect();
    const below = innerHeight - rect.bottom - 8;
    const above = rect.top - 8;
    const upwards = below < panel.scrollHeight + 4 && above > below;
    panel.style.maxHeight = Math.max(0, (upwards ? above : below) - 4) + 'px';
    panel.style.top = (upwards ? rect.top - panel.offsetHeight - 4 : rect.bottom + 4) + 'px';
    panel.style.left = Math.max(8, Math.min(rect.right - panel.offsetWidth, innerWidth - panel.offsetWidth - 8)) + 'px';
  }
  panel.addEventListener('toggle', position);
  new ResizeObserver(position).observe(panel);
  window.addEventListener('resize', position);
  window.addEventListener('scroll', position, true);
  panel.addEventListener('click', event => {
    if (event.target.closest('#openAoi, #openOutlierSettings, [data-open-control], #all, #none, #isolateOutliers')) {
      panel.hidePopover();
      trigger.focus({preventScroll: true});
    }
  }, true);
}
