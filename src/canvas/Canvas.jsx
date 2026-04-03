import { useCallback, useRef, useEffect } from 'react'
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  BackgroundVariant,
  useReactFlow,
} from 'reactflow'
import 'reactflow/dist/style.css'
import NodeRenderer from './NodeRenderer'
import FolderNodeRenderer from './FolderNodeRenderer'
import RenameNodeRenderer from './RenameNodeRenderer'
import OpenUrlNodeRenderer from './OpenUrlNodeRenderer'
import WaitTimerNodeRenderer from './WaitTimerNodeRenderer'
import ScreenshotNodeRenderer from './ScreenshotNodeRenderer'
import EndRunNodeRenderer from './EndRunNodeRenderer'
import useAppStore from '../store/useAppStore'

const nodeTypes = { modesNode: NodeRenderer, folderNode: FolderNodeRenderer, renameNode: RenameNodeRenderer, openUrlNode: OpenUrlNodeRenderer, waitTimerNode: WaitTimerNodeRenderer, screenshotNode: ScreenshotNodeRenderer, endRunNode: EndRunNodeRenderer }

function KeyboardControls() {
  const { zoomIn, zoomOut, fitView } = useReactFlow()
  const duplicateNode = useAppStore(s => s.duplicateNode)

  useEffect(() => {
    const handler = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return
      if (e.key === '=' || e.key === '+') { e.preventDefault(); zoomIn() }
      if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomOut() }
      if (e.key === '0' || e.key === ')') { e.preventDefault(); fitView({ padding: 0.2 }) }
      if ((e.ctrlKey || e.metaKey) && e.key === 'd') { e.preventDefault(); duplicateNode() }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [zoomIn, zoomOut, fitView, duplicateNode])

  return null
}

export default function Canvas() {
  const nodes = useAppStore(s => s.nodes)
  const edges = useAppStore(s => s.edges)
  const onNodesChange = useAppStore(s => s.onNodesChange)
  const onEdgesChange = useAppStore(s => s.onEdgesChange)
  const onConnect = useAppStore(s => s.onConnect)
  const addNodeToCanvas = useAppStore(s => s.addNodeToCanvas)
  const nodeDefinitions = useAppStore(s => s.nodeDefinitions)
  const setSelectedNodeId = useAppStore(s => s.setSelectedNodeId)

  const reactFlowWrapper = useRef(null)

  const onDragOver = useCallback((event) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
  }, [])

  const onDrop = useCallback((event) => {
    event.preventDefault()
    const definitionId = event.dataTransfer.getData('application/modes-node')
    if (!definitionId) return

    const def = nodeDefinitions.find(d => d.id === definitionId)
    if (!def) return

    const bounds = reactFlowWrapper.current.getBoundingClientRect()
    const position = {
      x: event.clientX - bounds.left - 100,
      y: event.clientY - bounds.top - 40,
    }

    addNodeToCanvas(def, position)
  }, [nodeDefinitions, addNodeToCanvas])

  const onNodeClick = useCallback((_, node) => {
    setSelectedNodeId(node.id)
  }, [setSelectedNodeId])

  const onPaneClick = useCallback(() => {
    setSelectedNodeId(null)
  }, [setSelectedNodeId])

  const onEdgeContextMenu = useCallback((event, edge) => {
    event.preventDefault()
    onEdgesChange([{ id: edge.id, type: 'remove' }])
  }, [onEdgesChange])

  return (
    <div ref={reactFlowWrapper} style={{ width: '100%', height: '100%' }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onNodeClick={onNodeClick}
        onPaneClick={onPaneClick}
        onEdgeContextMenu={onEdgeContextMenu}
        fitView
        deleteKeyCode="Delete"
        defaultEdgeOptions={{ animated: true, style: { stroke: '#6366f1', strokeWidth: 2 } }}
      >
        <Background variant={BackgroundVariant.Dots} color="#333" gap={20} size={1} />
        <Controls style={{ background: '#1e1e1e', border: '1px solid #333', borderRadius: 8 }} />
        <KeyboardControls />
        <MiniMap
          nodeColor={(node) => {
            const defs = useAppStore.getState().nodeDefinitions
            const def = defs.find(d => d.id === node.data?.definitionId)
            return def?.color || '#6366f1'
          }}
          style={{ background: '#1a1a1a', border: '1px solid #333', borderRadius: 8 }}
          maskColor="rgba(0,0,0,0.6)"
        />
      </ReactFlow>
    </div>
  )
}
