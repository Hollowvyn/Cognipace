// Recharts 3.10.1 forwards these layout-only props to native nodes (for
// example RechartsWrapper, CartesianGrid and ReferenceArea). Nu reports them
// as invalid HTML/SVG. Keep this small compatibility list until the vendor
// filters them; valid geometry, styles, events and accessibility stay intact.
const reportedAttributes = [
  ['div.recharts-wrapper', ['width', 'height']],
  [
    '.recharts-cartesian-grid line, line.recharts-reference-line-line',
    ['x', 'y', 'width', 'height'],
  ],
  [
    '.recharts-reference-area path.recharts-reference-area-rect',
    ['y1', 'y2', 'x', 'y', 'width', 'height', 'radius'],
  ],
  ['text.recharts-text', ['offset', 'height', 'orientation', 'width']],
  ['path.recharts-line-curve', ['name', 'height', 'width']],
] as const

function repairReportedAttributes(root: Element) {
  for (const [selector, attributes] of reportedAttributes) {
    const candidates = [...root.querySelectorAll(selector)]
    if (root.matches(selector)) candidates.push(root)
    for (const candidate of candidates)
      for (const attribute of attributes)
        if (candidate.hasAttribute(attribute))
          candidate.removeAttribute(attribute)
  }
}

export function observeRechartsMarkup(root: Element) {
  repairReportedAttributes(root)
  const observer = new MutationObserver((records) => {
    // Disconnect while repairing so our own removals cannot feed another
    // observer pass. All vendor updates already in this batch are inspected.
    observer.disconnect()
    const changed = new Set<Element>()
    for (const record of records) {
      if (record.type === 'attributes' && record.target instanceof Element)
        changed.add(record.target)
      for (const node of record.addedNodes)
        if (node instanceof Element) changed.add(node)
    }
    for (const element of changed)
      if (root.contains(element)) repairReportedAttributes(element)
    observer.observe(root, options)
  })
  const options: MutationObserverInit = {
    attributes: true,
    attributeFilter: [
      'class',
      ...new Set(
        reportedAttributes.flatMap(([, attributes]) => [...attributes]),
      ),
    ],
    childList: true,
    subtree: true,
  }
  observer.observe(root, options)
  return () => observer.disconnect()
}
