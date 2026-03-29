import { useState, useEffect } from 'react'
import useAppStore from '../store/useAppStore'

export default function WorkflowPanel() {
  const savedWorkflows = useAppStore(s => s.savedWorkflows)
  const loadSavedWorkflows = useAppStore(s => s.loadSavedWorkflows)
  const deleteSavedWorkflow = useAppStore(s => s.deleteSavedWorkflow)
  const openSavedWorkflow = useAppStore(s => s.openSavedWorkflow)
  const runSavedWorkflow = useAppStore(s => s.runSavedWorkflow)
  const isRunning = useAppStore(s => s.isRunning)

  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    loadSavedWorkflows()
  }, [])

  const formatDate = (iso) => {
    const d = new Date(iso)
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) +
      ' ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  }

  return (
    <div className={`workflow-panel ${expanded ? 'workflow-panel-expanded' : ''}`}>
      <button
        className="workflow-panel-tab"
        onClick={() => { setExpanded(!expanded); if (!expanded) loadSavedWorkflows() }}
      >
        <span className="workflow-panel-tab-icon">{expanded ? '▸' : '◂'}</span>
        <span className="workflow-panel-tab-label">Modes</span>
        {savedWorkflows.length > 0 && (
          <span className="workflow-panel-tab-count">{savedWorkflows.length}</span>
        )}
      </button>

      {expanded && (
        <div className="workflow-panel-content">
          <div className="workflow-panel-header">
            <span className="workflow-panel-title">Saved Workflows</span>
            <button
              className="workflow-panel-refresh"
              onClick={loadSavedWorkflows}
              title="Refresh"
            >
              ↻
            </button>
          </div>

          {savedWorkflows.length === 0 ? (
            <div className="workflow-panel-empty">
              No saved workflows yet.<br />
              Use 💾 Save to save your current setup.
            </div>
          ) : (
            <div className="workflow-panel-list">
              {savedWorkflows.map(w => (
                <div key={w.path} className="workflow-card">
                  <div className="workflow-card-info">
                    <span className="workflow-card-name">{w.name}</span>
                    <span className="workflow-card-meta">
                      {w.nodeCount} nodes · {formatDate(w.modified)}
                    </span>
                  </div>
                  <div className="workflow-card-actions">
                    <button
                      className="workflow-btn workflow-btn-run"
                      onClick={() => runSavedWorkflow(w.path, w.name)}
                      disabled={isRunning}
                      title="Run this workflow"
                    >
                      ▶
                    </button>
                    <button
                      className="workflow-btn workflow-btn-open"
                      onClick={() => openSavedWorkflow(w.path, w.name)}
                      title="Open in editor"
                    >
                      📂
                    </button>
                    <button
                      className="workflow-btn workflow-btn-delete"
                      onClick={() => {
                        if (confirm(`Delete "${w.name}"?`)) deleteSavedWorkflow(w.path)
                      }}
                      title="Delete workflow"
                    >
                      🗑
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
