import { memo, useState, useEffect, useCallback } from 'react'
import { Handle, Position } from 'reactflow'
import useAppStore from '../store/useAppStore'

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function FolderNodeRenderer({ id, data, selected }) {
  const nodeDefinitions = useAppStore(s => s.nodeDefinitions)
  const updateNodeInputValue = useAppStore(s => s.updateNodeInputValue)
  const folderRefreshKey = useAppStore(s => s.folderRefreshKey)

  const def = nodeDefinitions.find(d => d.id === data.definitionId)
  const folderPath = data.inputValues?.folder_path || ''
  const selectedFiles = data.inputValues?.selected_files
    ? JSON.parse(data.inputValues.selected_files)
    : []

  const [files, setFiles] = useState([])
  const [expanded, setExpanded] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const loadFiles = useCallback(async (fp) => {
    if (!fp || !window.modesAPI) return
    setLoading(true)
    setError(null)
    const result = await window.modesAPI.fs.list(fp)
    setLoading(false)
    if (result.success) {
      setFiles(result.files.filter(f => !f.isDirectory))
      setExpanded(true)
    } else {
      setError(result.error)
      setFiles([])
    }
  }, [])

  useEffect(() => {
    if (folderPath) loadFiles(folderPath)
  }, [folderPath, loadFiles, folderRefreshKey])

  const browsePath = async () => {
    if (!window.modesAPI) return
    const result = await window.modesAPI.dialog.openPath({ type: 'folder' })
    if (result) {
      updateNodeInputValue(id, 'folder_path', result)
      // Reset selection when folder changes
      updateNodeInputValue(id, 'selected_files', '[]')
    }
  }

  const toggleFile = (filePath) => {
    const current = new Set(selectedFiles)
    if (current.has(filePath)) {
      current.delete(filePath)
    } else {
      current.add(filePath)
    }
    updateNodeInputValue(id, 'selected_files', JSON.stringify([...current]))
  }

  const selectAll = () => {
    const allPaths = files.map(f => f.path)
    updateNodeInputValue(id, 'selected_files', JSON.stringify(allPaths))
  }

  const selectNone = () => {
    updateNodeInputValue(id, 'selected_files', '[]')
  }

  const color = def?.color || '#6366f1'

  return (
    <div
      className="modes-node folder-node"
      style={{ borderColor: selected ? '#818cf8' : color }}
    >
      {/* Header */}
      <div className="modes-node-header" style={{ backgroundColor: color }}>
        <span className="modes-node-icon">{def?.icon || '📂'}</span>
        <span className="modes-node-title">{def?.name || 'Folder'}</span>
        {files.length > 0 && (
          <span className="folder-node-badge">{selectedFiles.length}/{files.length}</span>
        )}
      </div>

      {/* Input handle */}
      <div className="folder-node-input-row">
        <Handle
          type="target"
          position={Position.Left}
          id="folder_path"
          className="modes-handle modes-handle-input"
          style={{ borderColor: color }}
        />
        <span className="port-label-text">Files In</span>
      </div>

      {/* Folder picker */}
      <div className="folder-node-picker">
        <input
          className="port-input"
          value={folderPath}
          onChange={e => updateNodeInputValue(id, 'folder_path', e.target.value)}
          placeholder="Select folder..."
          onClick={e => e.stopPropagation()}
        />
        <button
          className="port-browse-btn"
          onClick={e => { e.stopPropagation(); browsePath() }}
          title="Browse"
        >
          📁
        </button>
      </div>

      {/* File list */}
      {folderPath && (
        <div className="folder-node-files">
          <div className="folder-node-toolbar">
            <button
              className="folder-node-toggle"
              onClick={e => { e.stopPropagation(); setExpanded(!expanded) }}
            >
              {expanded ? '▾' : '▸'} Files
              {files.length > 0 && <span className="folder-node-count">({files.length})</span>}
            </button>
            {expanded && files.length > 0 && (
              <div className="folder-node-select-btns">
                <button onClick={e => { e.stopPropagation(); selectAll() }}>All</button>
                <button onClick={e => { e.stopPropagation(); selectNone() }}>None</button>
              </div>
            )}
          </div>

          {expanded && (
            <div className="folder-node-list">
              {loading && <div className="folder-node-loading">Loading...</div>}
              {error && <div className="folder-node-error">⚠ {error}</div>}
              {!loading && !error && files.length === 0 && (
                <div className="folder-node-empty">Empty folder</div>
              )}
              {files.map(file => {
                const isSelected = selectedFiles.includes(file.path)
                return (
                  <label
                    key={file.path}
                    className={`folder-node-file ${isSelected ? 'folder-node-file-selected' : ''}`}
                    onClick={e => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleFile(file.path)}
                    />
                    <span className="folder-node-filename">{file.name}</span>
                    <span className="folder-node-filesize">{formatSize(file.size)}</span>
                  </label>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Output handles */}
      <div className="folder-node-output">
        <span className="port-label-text port-label-right">Selected Files</span>
        <Handle
          type="source"
          position={Position.Right}
          id="selected_files"
          className="modes-handle modes-handle-output"
          style={{ borderColor: color }}
        />
      </div>
      <div className="folder-node-output">
        <span className="port-label-text port-label-right">Entire Folder</span>
        <Handle
          type="source"
          position={Position.Right}
          id="all_files"
          className="modes-handle modes-handle-output"
          style={{ borderColor: color }}
        />
      </div>
    </div>
  )
}

export default memo(FolderNodeRenderer)
