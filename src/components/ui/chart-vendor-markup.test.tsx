import { act, render, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartStyle } from './chart'
import { observeRechartsMarkup } from './chart-vendor-markup'

function fixture() {
  const host = document.createElement('div')
  host.innerHTML = `<div class="recharts-wrapper" width="320" height="200" style="width:320px;height:200px" aria-label="Preserved chart" role="region"><svg viewBox="0 0 320 200"><g class="recharts-cartesian-grid"><line x="10" y="20" width="300" height="150" x1="10" x2="310" y1="20" y2="20" stroke="red" /></g><g class="recharts-reference-area"><path class="recharts-reference-area-rect" x="10" y="20" width="300" height="150" y1="0" y2="5" radius="0" d="M10,20h300v150h-300Z" fill="pink" /></g><text class="recharts-text recharts-cartesian-axis-tick-value" x="12" y="190" offset="5" height="30" width="300" orientation="bottom" text-anchor="middle">Today</text><rect x="10" y="20" width="300" height="150" rx="2" /><path class="app-owned" x="7" d="M1,2L3,4" /></svg></div>`
  document.body.append(host)
  return host
}

describe('Recharts markup compatibility', () => {
  it('applies compatibility at the shared facade on a live vendor chart', async () => {
    const { container, unmount } = render(
      <ChartContainer config={{ count: { color: 'red' } }}>
        <LineChart
          data={[
            { day: 'Mon', count: 2 },
            { day: 'Tue', count: 3 },
          ]}
        >
          <CartesianGrid />
          <XAxis dataKey="day" />
          <YAxis />
          <Line
            dataKey="count"
            name="Synthetic review series"
            isAnimationActive={false}
          />
        </LineChart>
      </ChartContainer>,
    )
    await waitFor(() => {
      expect(container.querySelector('.recharts-wrapper')).toBeInTheDocument()
      expect(container.querySelector('line')).toBeInTheDocument()
      expect(container.querySelector('.recharts-wrapper')).not.toHaveAttribute(
        'width',
      )
      expect(
        container.querySelector('.recharts-cartesian-grid line'),
      ).not.toHaveAttribute('height')
      expect(container.querySelector('text.recharts-text')).not.toHaveAttribute(
        'orientation',
      )
      const curve = container.querySelector('path.recharts-line-curve')
      expect(curve).toBeInTheDocument()
      expect(curve).not.toHaveAttribute('name')
      expect(curve).not.toHaveAttribute('width')
      expect(curve).not.toHaveAttribute('height')
      expect(curve).toHaveAttribute('d')
    })
    expect(container.querySelector('line')).toHaveAttribute('x1')
    expect(container.querySelector('svg')).toHaveAttribute('viewBox')
    unmount()
  })

  it('repairs reapplied line metadata while preserving path geometry, events and accessibility', async () => {
    const host = fixture()
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('class', 'recharts-line-curve')
    path.setAttribute('d', 'M1,2L3,4')
    path.setAttribute('clip-path', 'url(#series-clip)')
    path.setAttribute('stroke', 'purple')
    path.setAttribute('aria-hidden', 'true')
    let clicks = 0
    path.addEventListener('click', () => clicks++)
    host.querySelector('svg')!.append(path)
    const stop = observeRechartsMarkup(host)
    act(() => {
      path.setAttribute('name', 'Private series title')
      path.setAttribute('width', '300')
      path.setAttribute('height', '100')
    })
    await waitFor(() => {
      expect(path).not.toHaveAttribute('name')
      expect(path).not.toHaveAttribute('width')
      expect(path).not.toHaveAttribute('height')
    })
    expect(path).toHaveAttribute('d', 'M1,2L3,4')
    expect(path).toHaveAttribute('clip-path', 'url(#series-clip)')
    expect(path).toHaveAttribute('stroke', 'purple')
    expect(path).toHaveAttribute('aria-hidden', 'true')
    path.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(clicks).toBe(1)
    stop()
    host.remove()
  })

  it('removes only the reported vendor attributes and preserves valid geometry and accessibility', () => {
    const host = fixture()
    const stop = observeRechartsMarkup(host)
    const wrapper = host.querySelector('.recharts-wrapper')!
    expect(wrapper).not.toHaveAttribute('width')
    expect(wrapper).not.toHaveAttribute('height')
    expect(wrapper).toHaveStyle({ width: '320px', height: '200px' })
    expect(wrapper).toHaveAttribute('aria-label', 'Preserved chart')
    const line = host.querySelector('line')!
    expect(line).not.toHaveAttribute('x')
    expect(line).not.toHaveAttribute('width')
    expect(line).toHaveAttribute('x1', '10')
    expect(line).toHaveAttribute('x2', '310')
    expect(line).toHaveAttribute('stroke', 'red')
    const path = host.querySelector('.recharts-reference-area-rect')!
    expect(path).not.toHaveAttribute('radius')
    expect(path).not.toHaveAttribute('y1')
    expect(path).toHaveAttribute('d', 'M10,20h300v150h-300Z')
    expect(path).toHaveAttribute('fill', 'pink')
    const text = host.querySelector('text')!
    expect(text).not.toHaveAttribute('orientation')
    expect(text).toHaveAttribute('x', '12')
    expect(text).toHaveAttribute('text-anchor', 'middle')
    expect(host.querySelector('rect')).toHaveAttribute('width', '300')
    expect(host.querySelector('rect')).toHaveAttribute('rx', '2')
    expect(host.querySelector('.app-owned')).toHaveAttribute('x', '7')
    stop()
    host.remove()
  })

  it('handles later nodes and attribute updates, then disconnects on cleanup', async () => {
    const host = fixture()
    const stop = observeRechartsMarkup(host)
    const wrapper = host.querySelector('.recharts-wrapper')!
    const line = host.querySelector('line')!
    const added = line.cloneNode() as Element
    act(() => {
      wrapper.setAttribute('width', '640')
      line.setAttribute('y', '30')
      line.setAttribute('x1', '15')
      added.setAttribute('height', '100')
      line.parentElement!.append(added)
    })
    await waitFor(() => {
      expect(wrapper).not.toHaveAttribute('width')
      expect(line).not.toHaveAttribute('y')
      expect(added).not.toHaveAttribute('height')
    })
    expect(line).toHaveAttribute('x1', '15')
    stop()
    wrapper.setAttribute('width', '900')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(wrapper).toHaveAttribute('width', '900')
    host.remove()
  })

  it('keeps dynamic chart styles in head with unique theme selectors and cleans up', () => {
    const { rerender, unmount } = render(
      <>
        <ChartStyle id="one" config={{ count: { color: 'red' } }} />
        <ChartStyle
          id="two"
          config={{ count: { theme: { light: 'blue', dark: 'green' } } }}
        />
      </>,
    )
    expect(document.body.querySelector('style')).toBeNull()
    const styles = document.head.querySelectorAll('style[data-cp-chart-style]')
    expect(styles).toHaveLength(2)
    expect(styles[0]!.textContent).toContain(
      ":is(:root, [data-cp-theme='light'], [data-cp-theme='system']) [data-chart=\"one\"]",
    )
    expect(styles[1]!.textContent).toContain('[data-chart="two"]')
    expect(styles[1]!.textContent).not.toContain('[data-chart="one"]')
    rerender(<ChartStyle id="one" config={{ count: { color: 'purple' } }} />)
    expect(
      document.head.querySelector('style[data-cp-chart-style="one"]'),
    ).toHaveTextContent('--color-count: purple')
    unmount()
    expect(document.head.querySelector('style[data-cp-chart-style]')).toBeNull()
  })
})
