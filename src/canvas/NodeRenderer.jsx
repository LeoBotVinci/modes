import { memo, useCallback } from 'react'
import { Handle, Position } from 'reactflow'
import useAppStore from '../store/useAppStore'

const INPUT_SPACING = 44

function NodeRenderer({ id, data, selected }) {
  const nodeDefinitions = useAppStore(s => s.nodeDefinitions)
  const updateNodeInputValue = useAppStore(s => s.updateNodeInputValue)
  const edges = useAppStore(s => s.edges)

  const def = nodeDefinitions.find(d => d.id === data.definitionId)
  if (!def) {
    return (
      <div className="node-missing">
        <span>⚠ Unknown node: {data.definitionId}</span>
      </div>
    )
  }

  const inputs = def.inputs || []
  const outputs = def.outputs || []

  const isInputConnected = useCallback(
    (inputId) => edges.some(e => e.target === id && e.targetHandle === inputId),
    [edges, id]
  )

  const nodeHeight = Math.max(inputs.length, outputs.length) * INPUT_SPACING + 64

  return (
    <div
      className="modes-node"
      style={{
        borderColor: selected ? '#818cf8' : (def.color || '#6366f1'),
        minHeight: nodeHeight,
      }}
    >
      <div
        className="modes-node-header"
        style={{ backgroundColor: def.color || '#6366f1' }}
      >
        <span className="modes-node-icon">{def.icon || '⚙'}</span>
        <span className="modes-node-title">{def.name}</span>
        {def.category && (
          <span className="modes-node-category">{def.category}</span>
        )}
      </div>

      <div className="modes-node-body">
        <div className="modes-node-inputs">
          {inputs.map((input) => {
            const connected = isInputConnected(input.id)
            return (
              <div key={input.id} className="modes-node-port-row">
                <Handle
                  type="target"
                  position={Position.Left}
                  id={input.id}
                  className="modes-handle modes-handle-input"
                  style={{ borderColor: def.color || '#6366f1' }}
                />
                <div className="modes-node-port-label">
                  <span className="port-label-text">{input.label}</span>
                  {!connected && (
                    <PortInput
                      type={input.type}
                      value={data.inputValues?.[input.id] ?? ''}
                      onChange={(val) => updateNodeInputValue(id, input.id, val)}
                    />
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <div className="modes-node-outputs">
          {outputs.map((output) => (
            <div key={output.id} className="modes-node-port-row modes-node-port-row-output">
              <span className="port-label-text port-label-right">{output.label}</span>
              <Handle
                type="source"
                position={Position.Right}
                id={output.id}
                className="modes-handle modes-handle-output"
                style={{ borderColor: def.color || '#6366f1' }}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function PortInput({ type, value, onChange }) {
  const openPath = async (pathType) => {
    if (!window.modesAPI) return
    const result = await window.modesAPI.dialog.openPath({ type: pathType })
    if (result) onChange(result)
  }

  if (type === 'path' || type === 'folder') {
    return (
      <div className="port-input-path">
        <input
          className="port-input"
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={type === 'folder' ? 'Select folder...' : 'Select file...'}
          onClick={e => e.stopPropagation()}
        />
        <button
          className="port-browse-btn"
          onClick={e => { e.stopPropagation(); openPath(type) }}
          title="Browse"
        >
          📁
        </button>
      </div>
    )
  }

  if (type === 'secret') {
    return (
      <input
        className="port-input"
        type="password"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder="Enter secret..."
        onClick={e => e.stopPropagation()}
      />
    )
  }

  if (type === 'number') {
    return (
      <input
        className="port-input"
        type="number"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder="0"
        onClick={e => e.stopPropagation()}
      />
    )
  }

  return (
    <input
      className="port-input"
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder="Enter value..."
      onClick={e => e.stopPropagation()}
    />
  )
}

export default memo(NodeRenderer)
