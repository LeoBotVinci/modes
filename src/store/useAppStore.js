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
  folderRefreshKey: 0,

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
    const NODE_GAP = 350

    if (!position) {
      const { selectedNodeId, nodes } = get()
      const selected = selectedNodeId ? nodes.find(n => n.id === selectedNodeId) : null
      if (selected) {
        const insertX = selected.position.x + NODE_GAP
        const insertY = selected.position.y

        // Shift any nodes at or to the right of the insert position
        const updatedNodes = nodes.map(n => {
          if (n.position.x >= insertX && Math.abs(n.position.y - insertY) < 200) {
            return { ...n, position: { ...n.position, x: n.position.x + NODE_GAP } }
          }
          return n
        })

        position = { x: insertX, y: insertY }

        const newNode = {
          id, type: nodeType, position,
          data: { definitionId: definition.id, inputValues: {} },
        }
        set({ nodes: [...updatedNodes, newNode], selectedNodeId: id })
        return id
      } else {
        position = { x: 200 + Math.random() * 200, y: 100 + Math.random() * 200 }
      }
    }

    const newNode = {
      id, type: nodeType, position,
      data: { definitionId: definition.id, inputValues: {} },
    }
    set(state => ({ nodes: [...state.nodes, newNode], selectedNodeId: id }))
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

  duplicateNode: () => {
    const { selectedNodeId, nodes } = get()
    if (!selectedNodeId) return
    const source = nodes.find(n => n.id === selectedNodeId)
    if (!source) return
    const id = `${source.data.definitionId}-${Date.now()}`
    const newNode = {
      id,
      type: source.type,
      position: { x: source.position.x + 50, y: source.position.y + 50 },
      data: {
        definitionId: source.data.definitionId,
        inputValues: { ...source.data.inputValues },
      },
    }
    set(state => ({ nodes: [...state.nodes, newNode], selectedNodeId: id }))
  },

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
      set(state => ({ isRunning: false, folderRefreshKey: (state.folderRefreshKey || 0) + 1 }))
    }
  },

  clearLogs: () => set({ logs: [] }),

  // --- Saved Workflows ---

  savedWorkflows: [],

  loadSavedWorkflows: async () => {
    if (!window.modesAPI) return
    const list = await window.modesAPI.pipeline.list()
    set({ savedWorkflows: list })
  },

  deleteSavedWorkflow: async (filePath) => {
    if (!window.modesAPI) return
    await window.modesAPI.pipeline.delete(filePath)
    const list = await window.modesAPI.pipeline.list()
    set({ savedWorkflows: list })
  },

  openSavedWorkflow: async (filePath, name) => {
    if (!window.modesAPI) return
    const result = await window.modesAPI.pipeline.open(filePath)
    if (result.success) {
      set({
        nodes: result.data.nodes || [],
        edges: result.data.edges || [],
        pipelineName: name || result.data.name || 'Untitled Pipeline',
      })
    }
  },

  runSavedWorkflow: async (filePath, name) => {
    if (!window.modesAPI) return
    const result = await window.modesAPI.pipeline.open(filePath)
    if (!result.success) return
    set({
      nodes: result.data.nodes || [],
      edges: result.data.edges || [],
      pipelineName: name || result.data.name || 'Untitled Pipeline',
    })
    // Small delay to let state settle, then run
    setTimeout(() => get().runPipeline(), 100)
  },

  // --- Save / Load ---

  savePipeline: async () => {
    if (!window.modesAPI) return
    const { nodes, edges, pipelineName } = get()
    const result = await window.modesAPI.pipeline.save({ name: pipelineName, nodes, edges }, pipelineName)
    if (result.success) {
      const list = await window.modesAPI.pipeline.list()
      set({ savedWorkflows: list })
    }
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
