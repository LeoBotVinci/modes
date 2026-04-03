import { memo, useState } from 'react'
import { Handle, Position } from 'reactflow'
import useAppStore from '../store/useAppStore'

function OpenUrlNodeRenderer({ id, data, selected }) {
  const nodeDefinitions = useAppStore(s => s.nodeDefinitions)
  const updateNodeInputValue = useAppStore(s => s.updateNodeInputValue)

  const def = nodeDefinitions.find(d => d.id === data.definitionId)
  const color = def?.color || '#3b82f6'

  const [picking, setPicking] = useState(false)

  const opts = data.inputValues?.url_options
    ? JSON.parse(data.inputValues.url_options)
    : { clickMode: 'none', delay: '2', keepOpen: false }

  const updateOpt = (key, value) => {
    const updated = { ...opts, [key]: value }
    updateNodeInputValue(id, 'url_options', JSON.stringify(updated))
  }

  const handlePick = async () => {
    const url = opts.url
    if (!url) return
    setPicking(true)
    try {
      const result = await window.modesAPI.browser.pickElement({ url })
      if (result.selector) {
        updateOpt('selector', result.selector)
      }
    } catch (err) {
      console.error('Pick failed:', err)
    }
    setPicking(false)
  }

  return (
    <div
      className="modes-node open-url-node"
      style={{ borderColor: selected ? '#60a5fa' : color, minWidth: 280 }}
    >
      <div className="modes-node-header" style={{ backgroundColor: color }}>
        <span className="modes-node-icon">{def?.icon || '🌐'}</span>
        <span className="modes-node-title">{def?.name || 'Open URL'}</span>
      </div>

      {/* Input handle */}
      <div className="rename-node-port rename-node-port-in">
        <Handle type="target" position={Position.Left} id="trigger"
          style={{ left: -6, top: '50%' }} />
        <span className="rename-node-port-label">Trigger</span>
      </div>

      <div className="open-url-node-body" style={{ padding: '8px 10px' }}>
        {/* URL input */}
        <div style={{ marginBottom: 6 }}>
          <label className="rename-opt-label">URL</label>
          <input
            type="text"
            className="modes-input"
            placeholder="https://example.com"
            value={opts.url || ''}
            onChange={e => updateOpt('url', e.target.value)}
            style={{ width: '100%' }}
          />
        </div>

        {/* Click mode dropdown */}
        <div style={{ marginBottom: 6 }}>
          <label className="rename-opt-label">Click Action</label>
          <select
            className="modes-select"
            value={opts.clickMode || 'none'}
            onChange={e => updateOpt('clickMode', e.target.value)}
            style={{ width: '100%' }}
          >
            <option value="none">No click</option>
            <option value="coordinates">Coordinates (X, Y)</option>
            <option value="selector">CSS Selector</option>
          </select>
        </div>

        {/* Coordinates fields */}
        {opts.clickMode === 'coordinates' && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
            <div style={{ flex: 1 }}>
              <label className="rename-opt-label">X</label>
              <input
                type="number"
                className="modes-input"
                value={opts.clickX || ''}
                onChange={e => updateOpt('clickX', e.target.value)}
                placeholder="0"
                style={{ width: '100%' }}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label className="rename-opt-label">Y</label>
              <input
                type="number"
                className="modes-input"
                value={opts.clickY || ''}
                onChange={e => updateOpt('clickY', e.target.value)}
                placeholder="0"
                style={{ width: '100%' }}
              />
            </div>
          </div>
        )}

        {/* CSS Selector field + Pick button */}
        {opts.clickMode === 'selector' && (
          <div style={{ marginBottom: 6 }}>
            <label className="rename-opt-label">CSS Selector</label>
            <div style={{ display: 'flex', gap: 4 }}>
              <input
                type="text"
                className="modes-input"
                placeholder="#submit-btn, .login, etc."
                value={opts.selector || ''}
                onChange={e => updateOpt('selector', e.target.value)}
                style={{ flex: 1 }}
              />
              <button
                className="pick-element-btn"
                onClick={handlePick}
                disabled={picking || !opts.url}
                title={!opts.url ? 'Enter a URL first' : 'Open page and click to pick an element'}
              >
                {picking ? '...' : '🎯'}
              </button>
            </div>
          </div>
        )}

        {/* Delay before click */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
          <div style={{ flex: 1 }}>
            <label className="rename-opt-label">Delay (seconds)</label>
            <input
              type="number"
              className="modes-input"
              value={opts.delay || '2'}
              onChange={e => updateOpt('delay', e.target.value)}
              min="0"
              step="0.5"
              style={{ width: '100%' }}
            />
          </div>
          <div style={{ flex: 1, display: 'flex', alignItems: 'end', gap: 4 }}>
            <input
              type="checkbox"
              id={`keep-open-${id}`}
              checked={opts.keepOpen === true || opts.keepOpen === 'true'}
              onChange={e => updateOpt('keepOpen', e.target.checked)}
            />
            <label htmlFor={`keep-open-${id}`} className="rename-opt-label" style={{ margin: 0, cursor: 'pointer' }}>
              Keep open
            </label>
          </div>
        </div>
      </div>

      {/* Output handle */}
      <div className="rename-node-port rename-node-port-out">
        <span className="rename-node-port-label">Result</span>
        <Handle type="source" position={Position.Right} id="result"
          style={{ right: -6, top: '50%' }} />
      </div>
    </div>
  )
}

export default memo(OpenUrlNodeRenderer)
