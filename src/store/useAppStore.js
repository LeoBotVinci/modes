import { create } from 'zustand'
import { addEdge, applyNodeChanges, applyEdgeChanges } from 'reactflow'

const useAppStore = create((set, get) => ({
  nodeDefinitions: [],
  nodes: [],
  edges: [],
  isRunning: false,
  logs: [],
  pipelineName: 'Untitled Pipeline',
  selectedNodeId: null,

  // --- Registry ---

  loadRegistry: async () => {
    if (!window.modesAPI) return
    const defs = await window.modesAPI.registry.list()
    set({ nodeDefinitions: defs })
  },

  addNodeDefinition: async () => {
    if (!window.modesAPI) return null
    const result = await window.modesAPI.registry.add()
    if (result.success) {
      set(state => ({
        nodeDefinitions: [
          ...state.nodeDefinitions.filter(d => d.id !== result.manifest.id),
          result.manifest,
        ],
      }))
    }
    return result
  },

  removeNodeDefinition: async (id) => {
    if (!window.modesAPI) return
    await window.modesAPI.registry.remove(id)
    set(state => ({
      nodeDefinitions: state.nodeDefinitions.filter(d => d.id !== id),
    }))
  },

  // --- Canvas ---

  onNodesChange: (changes) => {
    set(state => ({ nodes: applyNodeChanges(changes, state.nodes) }))
  },

  onEdgesChange: (changes) => {
    set(state => ({ edges: applyEdgeChanges(changes, state.edges) }))
  },

  onConnect: (connection) => {
    set(state => ({ edges: addEdge({ ...connection, animated: true }, state.edges) }))
  },

  addNodeToCanvas: (definition, position) => {
    const id = `${definition.id}-${Date.now()}`
    const nodeType = definition.nodeType || 'modesNode'
    const newNode = {
      id,
      type: nodeType,
      position: position || { x: 200 + Math.random() * 200, y: 100 + Math.random() * 200 },
      data: {
        definitionId: definition.id,
        inputValues: {},
      },
    }
    set(state => ({ nodes: [...state.nodes, newNode] }))
    return id
  },

  updateNodeInputValue: (nodeId, inputId, value) => {
    set(state => ({
      nodes: state.nodes.map(n =>
        n.id === nodeId
          ? { ...n, data: { ...n.data, inputValues: { ...n.data.inputValues, [inputId]: value } } }
          : n
      ),
    }))
  },

  setSelectedNodeId: (id) => set({ selectedNodeId: id }),

  // --- Pipeline execution ---

  runPipeline: async () => {
    if (!window.modesAPI) return
    const { nodes, edges, nodeDefinitions } = get()
    set({ isRunning: true, logs: [] })

    window.modesAPI.pipeline.onLog((entry) => {
      set(state => ({ logs: [...state.logs, entry] }))
    })

    try {
      const result = await window.modesAPI.pipeline.run({ nodes, edges, nodeDefinitions })
      if (!result.success) {
        set(state => ({
          logs: [...state.logs, { message: `Pipeline failed: ${result.error}`, type: 'error' }],
        }))
      } else {
        set(state => ({
          logs: [...state.logs, { message: '✓ Pipeline finished successfully', type: 'success' }],
        }))
      }
    } catch (err) {
      set(state => ({
        logs: [...state.logs, { message: `Unexpected error: ${err.message}`, type: 'error' }],
      }))
    } finally {
      window.modesAPI.pipeline.offLog()
      set({ isRunning: false })
    }
  },

  clearLogs: () => set({ logs: [] }),

  // --- Save / Load ---

  savePipeline: async () => {
    if (!window.modesAPI) return
    const { nodes, edges, pipelineName } = get()
    await window.modesAPI.pipeline.save({ name: pipelineName, nodes, edges }, pipelineName)
  },

  loadPipeline: async () => {
    if (!window.modesAPI) return
    const result = await window.modesAPI.pipeline.load()
    if (result.success) {
      set({
        nodes: result.data.nodes || [],
        edges: result.data.edges || [],
        pipelineName: result.data.name || 'Untitled Pipeline',
      })
    }
  },

  setPipelineName: (name) => set({ pipelineName: name }),
}))

export default useAppStore
