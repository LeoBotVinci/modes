import { useEffect, useRef } from 'react'
import useAppStore from '../store/useAppStore'

const LOG_COLORS = {
  info: '#818cf8',
  stdout: '#e5e5e5',
  success: '#4ade80',
  error: '#f87171',
}

export default function LogPanel() {
  const logs = useAppStore(s => s.logs)
  const clearLogs = useAppStore(s => s.clearLogs)
  const isRunning = useAppStore(s => s.isRunning)
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [logs])

  return (
    <div className="log-panel">
      <div className="log-header">
        <span className="log-title">
          {isRunning && <span className="log-pulse">●</span>}
          Output Log
        </span>
        <button className="log-clear" onClick={clearLogs}>Clear</button>
      </div>
      <div className="log-body">
        {logs.length === 0 && (
          <span className="log-empty">Run your pipeline to see output here...</span>
        )}
        {logs.map((log, i) => (
          <div key={i} className="log-line" style={{ color: LOG_COLORS[log.type] || '#e5e5e5' }}>
            <span className="log-node-id">{log.nodeId ? `[${log.nodeId}] ` : ''}</span>
            <span>{log.message}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
