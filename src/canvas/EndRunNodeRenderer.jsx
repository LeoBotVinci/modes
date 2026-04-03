import { memo } from 'react'
import { Handle, Position } from 'reactflow'
import useAppStore from '../store/useAppStore'

function EndRunNodeRenderer({ id, data, selected }) {
  const nodeDefinitions = useAppStore(s => s.nodeDefinitions)
  const def = nodeDefinitions.find(d => d.id === data.definitionId)
  const color = def?.color || '#ef4444'

  return (
    <div
      className="modes-node end-run-node"
      style={{ borderColor: selected ? '#f87171' : color, minWidth: 120, textAlign: 'center' }}
    >
      <div className="modes-node-header" style={{ backgroundColor: color }}>
        <span className="modes-node-icon">{def?.icon || '🏁'}</span>
        <span className="modes-node-title">{def?.name || 'End'}</span>
      </div>

      <div className="rename-node-port rename-node-port-in" style={{ padding: '12px 10px' }}>
        <Handle type="target" position={Position.Left} id="trigger"
          style={{ left: -6, top: '50%' }} />
        <span className="rename-node-port-label">In</span>
      </div>
    </div>
  )
}

export default memo(EndRunNodeRenderer)
