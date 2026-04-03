import { memo } from 'react'
import { Handle, Position } from 'reactflow'
import useAppStore from '../store/useAppStore'

function WaitTimerNodeRenderer({ id, data, selected }) {
  const nodeDefinitions = useAppStore(s => s.nodeDefinitions)
  const updateNodeInputValue = useAppStore(s => s.updateNodeInputValue)

  const def = nodeDefinitions.find(d => d.id === data.definitionId)
  const color = def?.color || '#f97316'

  const opts = data.inputValues?.timer_options
    ? JSON.parse(data.inputValues.timer_options)
    : { seconds: '5' }

  const updateOpt = (key, value) => {
    const updated = { ...opts, [key]: value }
    updateNodeInputValue(id, 'timer_options', JSON.stringify(updated))
  }

  return (
    <div
      className="modes-node wait-timer-node"
      style={{ borderColor: selected ? '#fb923c' : color, minWidth: 180 }}
    >
      <div className="modes-node-header" style={{ backgroundColor: color }}>
        <span className="modes-node-icon">{def?.icon || '⏱️'}</span>
        <span className="modes-node-title">{def?.name || 'Wait Timer'}</span>
      </div>

      {/* Input handle */}
      <div className="rename-node-port rename-node-port-in">
        <Handle type="target" position={Position.Left} id="trigger"
          style={{ left: -6, top: '50%' }} />
        <span className="rename-node-port-label">In</span>
      </div>

      <div style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
        <label className="rename-opt-label" style={{ margin: 0, whiteSpace: 'nowrap' }}>
          Wait
        </label>
        <input
          type="number"
          className="modes-input"
          value={opts.seconds || '5'}
          onChange={e => updateOpt('seconds', e.target.value)}
          min="0"
          step="0.5"
          style={{ width: 70, textAlign: 'center' }}
        />
        <span style={{ color: '#aaa', fontSize: 12 }}>seconds</span>
      </div>

      {/* Output handle */}
      <div className="rename-node-port rename-node-port-out">
        <span className="rename-node-port-label">Out</span>
        <Handle type="source" position={Position.Right} id="result"
          style={{ right: -6, top: '50%' }} />
      </div>
    </div>
  )
}

export default memo(WaitTimerNodeRenderer)
