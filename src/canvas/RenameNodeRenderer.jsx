import { memo, useState } from 'react'
import { Handle, Position } from 'reactflow'
import useAppStore from '../store/useAppStore'

function RenameNodeRenderer({ id, data, selected }) {
  const nodeDefinitions = useAppStore(s => s.nodeDefinitions)
  const updateNodeInputValue = useAppStore(s => s.updateNodeInputValue)

  const def = nodeDefinitions.find(d => d.id === data.definitionId)
  const color = def?.color || '#8b5cf6'

  const [expanded, setExpanded] = useState(false)

  // Read options from inputValues
  const opts = data.inputValues?.rename_options
    ? JSON.parse(data.inputValues.rename_options)
    : {}

  const updateOpt = (key, value) => {
    const updated = { ...opts, [key]: value }
    updateNodeInputValue(id, 'rename_options', JSON.stringify(updated))
  }

  const activeCount = [
    opts.numbering && opts.numbering !== 'none',
    opts.prefix,
    opts.suffix,
    opts.findText,
    opts.changeCase && opts.changeCase !== 'none',
    opts.removeText,
  ].filter(Boolean).length

  return (
    <div
      className="modes-node rename-node"
      style={{ borderColor: selected ? '#818cf8' : color }}
    >
      <div className="modes-node-header" style={{ backgroundColor: color }}>
        <span className="modes-node-icon">{def?.icon || '✏️'}</span>
        <span className="modes-node-title">{def?.name || 'Rename Files'}</span>
        {activeCount > 0 && (
          <span className="folder-node-badge">{activeCount} active</span>
        )}
      </div>

      {/* Input */}
      <div className="rename-node-port rename-node-port-in">
        <Handle
          type="target"
          position={Position.Left}
          id="files"
          className="modes-handle modes-handle-input"
          style={{ borderColor: color }}
        />
        <span className="port-label-text">Files In</span>
      </div>

      {/* Expandable options */}
      <div className="rename-node-options-toggle">
        <button
          className="folder-node-toggle"
          onClick={e => { e.stopPropagation(); setExpanded(!expanded) }}
        >
          {expanded ? '▾' : '▸'} Rename Options
        </button>
      </div>

      {expanded && (
        <div className="rename-node-options" onClick={e => e.stopPropagation()}>
          {/* Numbering */}
          <label className="rename-opt-row">
            <span className="rename-opt-label">Numbering</span>
            <select
              className="rename-opt-select"
              value={opts.numbering || 'none'}
              onChange={e => updateOpt('numbering', e.target.value)}
            >
              <option value="none">None</option>
              <option value="prefix">001_ prefix</option>
              <option value="suffix">_001 suffix</option>
              <option value="replace">Replace name with number</option>
            </select>
          </label>

          {opts.numbering && opts.numbering !== 'none' && (
            <div className="rename-opt-sub">
              <label className="rename-opt-row">
                <span className="rename-opt-label">Start at</span>
                <input
                  className="rename-opt-input rename-opt-input-sm"
                  type="number"
                  value={opts.numberStart ?? 1}
                  onChange={e => updateOpt('numberStart', parseInt(e.target.value) || 1)}
                />
              </label>
              <label className="rename-opt-row">
                <span className="rename-opt-label">Padding</span>
                <input
                  className="rename-opt-input rename-opt-input-sm"
                  type="number"
                  value={opts.numberPad ?? 3}
                  min={1}
                  max={6}
                  onChange={e => updateOpt('numberPad', parseInt(e.target.value) || 3)}
                />
              </label>
            </div>
          )}

          {/* Prefix */}
          <label className="rename-opt-row">
            <span className="rename-opt-label">Prefix</span>
            <input
              className="rename-opt-input"
              value={opts.prefix || ''}
              onChange={e => updateOpt('prefix', e.target.value)}
              placeholder="e.g. Holiday"
            />
          </label>

          {/* Suffix */}
          <label className="rename-opt-row">
            <span className="rename-opt-label">Suffix</span>
            <input
              className="rename-opt-input"
              value={opts.suffix || ''}
              onChange={e => updateOpt('suffix', e.target.value)}
              placeholder="e.g. final"
            />
          </label>

          {/* Separator */}
          <label className="rename-opt-row">
            <span className="rename-opt-label">Separator</span>
            <select
              className="rename-opt-select"
              value={opts.separator || '_'}
              onChange={e => updateOpt('separator', e.target.value)}
            >
              <option value="_">Underscore _</option>
              <option value="-">Dash -</option>
              <option value=" ">Space</option>
              <option value=".">Dot .</option>
              <option value="">None</option>
            </select>
          </label>

          {/* Find & Replace */}
          <label className="rename-opt-row">
            <span className="rename-opt-label">Find</span>
            <input
              className="rename-opt-input"
              value={opts.findText || ''}
              onChange={e => updateOpt('findText', e.target.value)}
              placeholder="Text to find"
            />
          </label>
          <label className="rename-opt-row">
            <span className="rename-opt-label">Replace</span>
            <input
              className="rename-opt-input"
              value={opts.replaceText || ''}
              onChange={e => updateOpt('replaceText', e.target.value)}
              placeholder="Replace with"
            />
          </label>

          {/* Remove text */}
          <label className="rename-opt-row">
            <span className="rename-opt-label">Remove</span>
            <input
              className="rename-opt-input"
              value={opts.removeText || ''}
              onChange={e => updateOpt('removeText', e.target.value)}
              placeholder="Text to remove"
            />
          </label>

          {/* Change Case */}
          <label className="rename-opt-row">
            <span className="rename-opt-label">Case</span>
            <select
              className="rename-opt-select"
              value={opts.changeCase || 'none'}
              onChange={e => updateOpt('changeCase', e.target.value)}
            >
              <option value="none">No change</option>
              <option value="lower">lowercase</option>
              <option value="upper">UPPERCASE</option>
              <option value="title">Title Case</option>
            </select>
          </label>
        </div>
      )}

      {/* Output */}
      <div className="rename-node-port rename-node-port-out">
        <span className="port-label-text port-label-right">Result</span>
        <Handle
          type="source"
          position={Position.Right}
          id="result"
          className="modes-handle modes-handle-output"
          style={{ borderColor: color }}
        />
      </div>
    </div>
  )
}

export default memo(RenameNodeRenderer)
