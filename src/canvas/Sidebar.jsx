import { useState } from 'react'
import useAppStore from '../store/useAppStore'

export default function Sidebar() {
  const nodeDefinitions = useAppStore(s => s.nodeDefinitions)
  const addNodeDefinition = useAppStore(s => s.addNodeDefinition)
  const removeNodeDefinition = useAppStore(s => s.removeNodeDefinition)
  const addNodeToCanvas = useAppStore(s => s.addNodeToCanvas)
  const isRunning = useAppStore(s => s.isRunning)
  const runPipeline = useAppStore(s => s.runPipeline)
  const savePipeline = useAppStore(s => s.savePipeline)
  const loadPipeline = useAppStore(s => s.loadPipeline)
  const pipelineName = useAppStore(s => s.pipelineName)
  const setPipelineName = useAppStore(s => s.setPipelineName)

  const [addError, setAddError] = useState(null)
  const [editingName, setEditingName] = useState(false)
  const [search, setSearch] = useState('')

  const grouped = nodeDefinitions
    .filter(d => d.name.toLowerCase().includes(search.toLowerCase()))
    .reduce((acc, def) => {
      const cat = def.category || 'General'
      if (!acc[cat]) acc[cat] = []
      acc[cat].push(def)
      return acc
    }, {})

  const handleAddNode = async () => {
    setAddError(null)
    const result = await addNodeDefinition()
    if (result && !result.success && result.error) {
      setAddError(result.error)
    }
  }

  const onDragStart = (event, definition) => {
    event.dataTransfer.setData('application/modes-node', definition.id)
    event.dataTransfer.effectAllowed = 'move'
  }

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <div className="pipeline-name-row">
          {editingName ? (
            <input
              className="pipeline-name-input"
              value={pipelineName}
              onChange={e => setPipelineName(e.target.value)}
              onBlur={() => setEditingName(false)}
              onKeyDown={e => e.key === 'Enter' && setEditingName(false)}
              autoFocus
            />
          ) : (
            <span className="pipeline-name" onClick={() => setEditingName(true)} title="Click to rename">
              {pipelineName}
            </span>
          )}
        </div>

        <div className="sidebar-actions">
          <button
            className={`btn-run ${isRunning ? 'btn-run-active' : ''}`}
            onClick={runPipeline}
            disabled={isRunning}
          >
            {isRunning ? '⏳ Running...' : '▶ Run Pipeline'}
          </button>

          <div className="btn-row">
            <button className="btn-secondary" onClick={savePipeline} title="Save pipeline">
              💾 Save
            </button>
            <button className="btn-secondary" onClick={loadPipeline} title="Load pipeline">
              📂 Load
            </button>
          </div>
        </div>
      </div>

      <div className="sidebar-palette">
        <div className="palette-header">
          <span className="palette-title">Nodes</span>
          <button className="btn-add-node" onClick={handleAddNode} title="Register a new program as a node">
            + Add Node
          </button>
        </div>

        {addError && (
          <div className="add-error">
            ⚠ {addError}
          </div>
        )}

        <input
          className="palette-search"
          placeholder="Search nodes..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        {Object.keys(grouped).length === 0 && (
          <div className="palette-empty">
            <p>No nodes yet.</p>
            <p>Click <strong>+ Add Node</strong> to register your first program.</p>
          </div>
        )}

        {Object.entries(grouped).map(([category, defs]) => (
          <div key={category} className="palette-group">
            <div className="palette-group-label">{category}</div>
            {defs.map(def => (
              <div
                key={def.id}
                className="palette-node-card"
                draggable
                onDragStart={e => onDragStart(e, def)}
                onDoubleClick={() => addNodeToCanvas(def)}
                style={{ borderLeftColor: def.color || '#6366f1' }}
                title={def.description || def.name}
              >
                <span className="palette-node-icon">{def.icon || '⚙'}</span>
                <div className="palette-node-info">
                  <span className="palette-node-name">{def.name}</span>
                  {def.description && (
                    <span className="palette-node-desc">{def.description}</span>
                  )}
                </div>
                <button
                  className="palette-node-remove"
                  onClick={e => { e.stopPropagation(); removeNodeDefinition(def.id) }}
                  title="Remove from palette"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="sidebar-footer">
        <span>Drag nodes onto canvas · Double-click to add · Delete key removes</span>
      </div>
    </div>
  )
}
