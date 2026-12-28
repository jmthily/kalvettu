/** Scale book and family-tree print leaves so each sheet fits the chosen paper. */

function clearTreePrintScale(inner: HTMLElement, host: HTMLElement) {
  inner.style.transform = "";
  inner.style.transformOrigin = "";
  inner.style.width = "";
  inner.style.zoom = "";
  host.style.height = "";
  host.style.width = "";
  host.style.overflow = "";
  host.style.zoom = "";
}

export function scalePrintFamilyTrees(root: HTMLElement, landscape: boolean) {
  // Lay out off-screen at a wide width so partner siblings are not clipped
  // during measurement. Print CSS overrides visibility/position for output.
  root.classList.add("book-print-only--measure");
  root.style.width = "3200px";
  void root.offsetWidth;

  const inners = root.querySelectorAll<HTMLElement>(".family-tree-inner");
  // Landscape A4 content width ≈ 10.5in − margins; stay under that.
  const maxWidth = landscape ? 1080 : 700;

  inners.forEach((inner) => {
    const host = inner.closest(".family-tree") as HTMLElement | null;
    if (!host) return;
    clearTreePrintScale(inner, host);

    const natural = Math.max(inner.scrollWidth, inner.offsetWidth, 1);
    const naturalHeight = Math.max(inner.scrollHeight, inner.offsetHeight, 1);
    if (natural < 40 || naturalHeight < 40) return;

    const scale = Math.min(1, maxWidth / natural);

    // Prefer zoom: it shrinks the layout box. transform:scale() leaves a wide
    // layout box that print engines clip — cutting off partner siblings.
    const supportsZoom = typeof inner.style.zoom === "string";
    if (supportsZoom) {
      inner.style.zoom = String(scale);
      host.style.overflow = "visible";
      host.style.width = "max-content";
      host.style.maxWidth = "none";
    } else {
      inner.style.transformOrigin = "top left";
      inner.style.transform = `scale(${scale})`;
      host.style.width = `${Math.ceil(natural * scale)}px`;
      host.style.height = `${Math.ceil(naturalHeight * scale) + 24}px`;
      host.style.overflow = "hidden";
    }
  });

  // Keep --measure through print so rail ResizeObservers do not see 0×0 and
  // wipe horizontal connectors. @media print forces the tree on-page/visible.
}

export function resetPrintFamilyTrees(root: HTMLElement) {
  root.classList.remove("book-print-only--measure");
  root.style.width = "";
  root.querySelectorAll<HTMLElement>(".family-tree-inner").forEach((inner) => {
    const host = inner.closest(".family-tree") as HTMLElement | null;
    if (host) clearTreePrintScale(inner, host);
    else {
      inner.style.transform = "";
      inner.style.transformOrigin = "";
      inner.style.zoom = "";
    }
  });
}

export function clearPrintBookPageScales(root: HTMLElement) {
  root
    .querySelectorAll<HTMLElement>(".book-print-page__fit")
    .forEach((el) => {
      el.style.transform = "";
      el.style.transformOrigin = "";
      el.style.zoom = "";
      el.style.width = "";
      el.style.height = "";
    });
}

/**
 * Scale each non-family print leaf so its content fits inside one A5 page
 * (no spill onto a second sheet / no vertical "scroll" in the PDF).
 */
export function scalePrintBookPages(root: HTMLElement) {
  // Measure at true A5 CSS size so scale math matches print output.
  root.classList.add("book-print-only--measure");
  root.style.width = "148mm";
  void root.offsetWidth;

  root
    .querySelectorAll<HTMLElement>(
      ".book-print-page:not(.book-print-page--family)"
    )
    .forEach((page) => {
      const fit = page.querySelector<HTMLElement>(".book-print-page__fit");
      const sheet = page.querySelector<HTMLElement>(".book-print-page__sheet");
      if (!fit || !sheet) return;

      fit.style.transform = "";
      fit.style.zoom = "";
      fit.style.width = "";
      void fit.offsetHeight;

      const availH = sheet.clientHeight || page.clientHeight;
      const availW = sheet.clientWidth || page.clientWidth;
      const contentH = Math.max(fit.scrollHeight, fit.offsetHeight, 1);
      const contentW = Math.max(fit.scrollWidth, fit.offsetWidth, 1);
      if (!availH || !availW) return;

      // Small safety margin so ornate edges / headings don't clip.
      const scale = Math.min(
        1,
        (availH * 0.98) / contentH,
        (availW * 0.98) / contentW
      );
      if (scale >= 0.995) return;

      const supportsZoom = typeof fit.style.zoom === "string";
      if (supportsZoom) {
        fit.style.zoom = String(Math.max(0.35, scale));
      } else {
        fit.style.transformOrigin = "top center";
        fit.style.transform = `scale(${Math.max(0.35, scale)})`;
        fit.style.width = `${100 / Math.max(0.35, scale)}%`;
      }
    });
}
