import { memo, useState } from 'react'
import { Handle, Position } from 'reactflow'
import useAppStore from '../store/useAppStore'

function ScreenshotNodeRenderer({ id, data, selected }) {
  const nodeDefinitions = useAppStore(s => s.nodeDefinitions)
  const updateNodeInputValue = useAppStore(s => s.updateNodeInputValue)

  const def = nodeDefinitions.find(d => d.id === data.definitionId)
  const color = def?.color || '#ec4899'

  const [selecting, setSelecting] = useState(false)

  const opts = data.inputValues?.screenshot_options
    ? JSON.parse(data.inputValues.screenshot_options)
    : {}

  const updateOpts = (updated) => {
    updateNodeInputValue(id, 'screenshot_options', JSON.stringify(updated))
  }

  const handleSelectArea = async () => {
    setSelecting(true)
    try {
      console.log('Calling selectArea...')
      const result = await window.modesAPI.screenshot.selectArea()
      console.log('selectArea result:', result)
      if (result && result.width > 0 && result.height > 0) {
        const updated = { ...opts, ...result }
        updateNodeInputValue(id, 'screenshot_options', JSON.stringify(updated))
      }
    } catch (err) {
      console.error('Area selection failed:', err)
    }
    setSelecting(false)
  }

  const hasArea = opts.width > 0 && opts.height > 0

  return (
    <div
      className="modes-node screenshot-node"
      style={{ borderColor: selected ? '#f472b6' : color, minWidth: 240 }}
    >
      <div className="modes-node-header" style={{ backgroundColor: color }}>
        <span className="modes-node-icon">{def?.icon || '📸'}</span>
        <span className="modes-node-title">{def?.name || 'Screenshot'}</span>
      </div>

      {/* Input handle */}
      <div className="rename-node-port rename-node-port-in">
        <Handle type="target" position={Position.Left} id="trigger"
          style={{ left: -6, top: '50%' }} />
        <span className="rename-node-port-label">Trigger</span>
      </div>

      <div style={{ padding: '8px 10px' }}>
        <button
          className="screenshot-select-btn"
          onClick={handleSelectArea}
          disabled={selecting}
        >
          {selecting ? 'Selecting...' : hasArea ? '🎯 Reselect Area' : '📸 Select Area'}
        </button>

        {hasArea && (
          <div className="screenshot-area-info">
            <span>📐 {opts.width} × {opts.height}</span>
            <span style={{ color: '#999', fontSize: 10 }}>at ({opts.x}, {opts.y})</span>
          </div>
        )}

        {!hasArea && (
          <div style={{ color: '#666', fontSize: 11, textAlign: 'center', marginTop: 4 }}>
            No area selected
          </div>
        )}

        {/* Save folder */}
        <div style={{ marginTop: 6, display: 'flex', gap: 4, alignItems: 'center' }}>
          <input
            type="text"
            className="modes-input"
            placeholder="Save to folder..."
            value={opts.saveTo || ''}
            onChange={e => {
              const updated = { ...opts, saveTo: e.target.value }
              updateNodeInputValue(id, 'screenshot_options', JSON.stringify(updated))
            }}
            style={{ flex: 1, background: '#111', border: '1px solid #333', color: '#e5e5e5', borderRadius: 4, padding: '4px 6px', fontSize: 11 }}
          />
          <button
            style={{ background: '#ec4899', border: 'none', color: 'white', borderRadius: 4, padding: '4px 8px', cursor: 'pointer', fontSize: 14, flexShrink: 0 }}
            onClick={async () => {
              const p = await window.modesAPI.dialog.openPath({ type: 'folder' })
              if (p) {
                const updated = { ...opts, saveTo: p }
                updateNodeInputValue(id, 'screenshot_options', JSON.stringify(updated))
              }
            }}
          >📁</button>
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

export default memo(ScreenshotNodeRenderer)
