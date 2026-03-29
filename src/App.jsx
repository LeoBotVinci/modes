import { useEffect } from 'react'
import { ReactFlowProvider } from 'reactflow'
import Canvas from './canvas/Canvas'
import Sidebar from './canvas/Sidebar'
import LogPanel from './canvas/LogPanel'
import WorkflowPanel from './canvas/WorkflowPanel'
import useAppStore from './store/useAppStore'

export default function App() {
  const loadRegistry = useAppStore(s => s.loadRegistry)

  useEffect(() => {
    loadRegistry()
  }, [])

  return (
    <div className="app-layout">
      <Sidebar />
      <div className="app-main">
        <div className="canvas-area">
          <ReactFlowProvider>
            <Canvas />
          </ReactFlowProvider>
          <WorkflowPanel />
        </div>
        <LogPanel />
      </div>
    </div>
  )
}
