import { create } from 'zustand';
import { 
  addEdge, 
  applyNodeChanges, 
  applyEdgeChanges, 
  Connection, 
  Edge, 
  NodeChange, 
  EdgeChange 
} from 'reactflow';
import { SynaptiaNode, Message } from '@/types';
import { v4 as uuidv4 } from 'uuid';

interface FlowState {
  nodes: SynaptiaNode[];
  edges: Edge[];
  onNodesChange: (changes: NodeChange[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect: (connection: Connection) => void;
  addNode: (type: string, position: { x: number; y: number }) => void;
  forkNode: (parentId: string) => void; 
  updateNodeMessages: (nodeId: string, message: Message) => void;
  setStreaming: (nodeId: string, isStreaming: boolean) => void;
}

const initialNode: SynaptiaNode = {
  id: 'root-1',
  type: 'chatNode',
  position: { x: 250, y: 50 },
  data: {
    label: 'Root Query',
    messages: [{ role: 'assistant', content: 'Ready. Start typing to branch thoughts.', timestamp: Date.now() }],
    modelConfig: { provider: 'openai', model: 'gpt-4-turbo', temperature: 0.7 },
    isStreaming: false,
  },
};

export const useFlowStore = create<FlowState>((set, get) => ({
  nodes: [initialNode],
  edges: [],

  onNodesChange: (changes) => set({ nodes: applyNodeChanges(changes, get().nodes) as SynaptiaNode[] }),
  onEdgesChange: (changes) => set({ edges: applyEdgeChanges(changes, get().edges) }),
  onConnect: (connection) => set({ edges: addEdge(connection, get().edges) }),

  addNode: (type, position) => {
    const newNode: SynaptiaNode = {
      id: uuidv4(),
      type: 'chatNode',
      position,
      data: {
        label: 'New Thread',
        messages: [],
        modelConfig: { provider: 'openai', model: 'gpt-4-turbo', temperature: 0.7 },
        isStreaming: false,
      },
    };
    set({ nodes: [...get().nodes, newNode] });
  },

  forkNode: (parentId) => {
    const parentNode = get().nodes.find((n) => n.id === parentId);
    if (!parentNode) return;

    const newId = uuidv4();
    
    const childPosition = {
      x: parentNode.position.x + 450,
      y: parentNode.position.y + 50, 
    };

    const newNode: SynaptiaNode = {
      id: newId,
      type: 'chatNode',
      position: childPosition,
      data: {
        ...parentNode.data,
        label: `Fork of ${parentNode.data.label}`,
        messages: [], 
        isStreaming: false,
      },
    };

    const newEdge: Edge = {
      id: `e-${parentId}-${newId}`,
      source: parentId,
      target: newId,
      type: 'smoothstep',
      animated: true,
      style: { stroke: '#94a3b8' }
    };

    set({
      nodes: [...get().nodes, newNode],
      edges: [...get().edges, newEdge],
    });
  },

  updateNodeMessages: (nodeId, message) => {
    set({
      nodes: get().nodes.map((node) => {
        if (node.id === nodeId) {
          return {
            ...node,
            data: {
              ...node.data,
              messages: [...node.data.messages, message]
            }
          };
        }
        return node;
      }),
    });
  },

  setStreaming: (nodeId, isStreaming) => {
    set({
      nodes: get().nodes.map((node) => 
        node.id === nodeId ? { ...node, data: { ...node.data, isStreaming } } : node
      ),
    });
  }
}));