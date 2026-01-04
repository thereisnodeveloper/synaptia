const fs = require('fs');
const path = require('path');

// --- 1. Define the File Structure & Content ---

const files = {
  'types/index.ts': `
import { Node } from 'reactflow';

export type AIProvider = 'openai' | 'anthropic';
export type AIModel = 'gpt-4-turbo' | 'claude-3-opus-20240229';

export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
}

export interface NodeData {
  label: string;
  messages: Message[];
  modelConfig: {
    provider: AIProvider;
    model: AIModel;
    temperature: number;
  };
  isStreaming: boolean;
}

export type SynaptiaNode = Node<NodeData>;
`,

  'lib/utils.ts': `
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
`,

  'lib/stores/useFlowStore.ts': `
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
        label: \`Fork of \${parentNode.data.label}\`,
        messages: [], 
        isStreaming: false,
      },
    };

    const newEdge: Edge = {
      id: \`e-\${parentId}-\${newId}\`,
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
`,

  'app/api/chat/route.ts': `
import { openai } from '@ai-sdk/openai';
import { streamText } from 'ai';

export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages, config } = await req.json();

  const result = await streamText({
    model: openai('gpt-4-turbo'),
    messages,
  });

  return result.toDataStreamResponse();
}
`,

  'components/canvas/nodes/ChatNode.tsx': `
import React, { memo, useState, useEffect } from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import { useFlowStore } from '@/lib/stores/useFlowStore';
import { useCompletion } from 'ai/react';
import { Bot, GitBranch, Send, StopCircle } from 'lucide-react';

const ChatNode = memo(({ id, data }: NodeProps) => {
  const [input, setInput] = useState('');
  const forkNode = useFlowStore((s) => s.forkNode);
  const updateNodeMessages = useFlowStore((s) => s.updateNodeMessages);
  const setStreaming = useFlowStore((s) => s.setStreaming);

  const { complete, completion, isLoading, stop } = useCompletion({
    api: '/api/chat',
    body: { config: data.modelConfig },
    onFinish: (prompt, result) => {
      updateNodeMessages(id, { role: 'assistant', content: result, timestamp: Date.now() });
      setStreaming(id, false);
    },
  });

  useEffect(() => {
    setStreaming(id, isLoading);
  }, [isLoading, id, setStreaming]);

  const handleSend = async () => {
    if (!input.trim()) return;
    
    updateNodeMessages(id, { role: 'user', content: input, timestamp: Date.now() });
    
    const currentInput = input;
    setInput('');
    await complete(currentInput);
  };

  return (
    <div className="flex flex-col w-[400px] bg-white rounded-xl shadow-xl border-2 border-slate-200 overflow-hidden font-sans transition-all hover:border-blue-300">
      <Handle type="target" position={Position.Top} className="w-3 h-3 bg-blue-500" />
      
      <div className="bg-slate-50 border-b border-slate-100 p-3 flex justify-between items-center drag-handle cursor-grab active:cursor-grabbing">
        <div className="flex items-center gap-2 text-slate-700">
          <Bot className="w-4 h-4" />
          <span className="font-semibold text-sm">{data.label}</span>
        </div>
        <button 
          onClick={() => forkNode(id)} 
          className="flex items-center gap-1 text-xs bg-purple-50 text-purple-600 px-2 py-1 rounded hover:bg-purple-100 transition border border-purple-100"
          title="Create a new branch from here"
        >
          <GitBranch className="w-3 h-3" />
          Fork
        </button>
      </div>

      <div className="h-[300px] overflow-y-auto p-4 space-y-4 bg-white nodrag cursor-text">
        {data.messages.map((m: any, i: number) => (
          <div key={i} className={\`flex \${m.role === 'user' ? 'justify-end' : 'justify-start'}\`}>
            <div className={\`max-w-[85%] p-3 rounded-lg text-sm shadow-sm \${
              m.role === 'user' 
                ? 'bg-blue-600 text-white rounded-br-none' 
                : 'bg-slate-100 text-slate-800 rounded-bl-none'
            }\`}>
              {m.content}
            </div>
          </div>
        ))}
        
        {isLoading && completion && (
           <div className="flex justify-start animate-in fade-in slide-in-from-bottom-2">
             <div className="max-w-[85%] p-3 rounded-lg text-sm bg-slate-100 text-slate-800 rounded-bl-none border-l-4 border-blue-400">
               {completion}
             </div>
           </div>
        )}
      </div>

      <div className="p-3 bg-slate-50 border-t border-slate-100 flex gap-2 nodrag">
        <input
          className="flex-1 bg-white border border-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
          placeholder="Ask Synaptia..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
        />
        {isLoading ? (
          <button onClick={stop} className="p-2 text-red-500 hover:bg-red-50 rounded-md transition">
            <StopCircle className="w-5 h-5" />
          </button>
        ) : (
          <button onClick={handleSend} className="p-2 text-blue-600 hover:bg-blue-50 rounded-md transition">
            <Send className="w-5 h-5" />
          </button>
        )}
      </div>

      <Handle type="source" position={Position.Bottom} className="w-3 h-3 bg-blue-500" />
    </div>
  );
});

ChatNode.displayName = "ChatNode";
export default ChatNode;
`,

  'components/canvas/FlowCanvas.tsx': `
'use client';

import React from 'react';
import ReactFlow, { 
  Background, 
  Controls, 
  MiniMap,
  Panel
} from 'reactflow';
import 'reactflow/dist/style.css';

import { useFlowStore } from '@/lib/stores/useFlowStore';
import ChatNode from './nodes/ChatNode';

const nodeTypes = {
  chatNode: ChatNode,
};

export default function FlowCanvas() {
  const { nodes, edges, onNodesChange, onEdgesChange, onConnect, addNode } = useFlowStore();

  return (
    <div className="w-full h-screen bg-slate-50">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        fitView
        minZoom={0.1}
      >
        <Background gap={20} color="#e2e8f0" />
        <Controls />
        <MiniMap />
        
        <Panel position="top-right">
          <button 
            onClick={() => addNode('chatNode', { x: 100, y: 100 })}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg shadow-lg hover:bg-blue-700 font-medium transition"
          >
            + New Thread
          </button>
        </Panel>
        
        <Panel position="top-left" className="bg-white/80 backdrop-blur p-4 rounded-lg border shadow-sm">
          <h1 className="text-xl font-bold text-slate-800">Synaptia <span className="text-xs font-normal text-slate-500">v0.1.0 MVP</span></h1>
          <p className="text-xs text-slate-500 mt-1">Right click node to Fork</p>
        </Panel>
      </ReactFlow>
    </div>
  );
}
`,

  'app/page.tsx': `
import FlowCanvas from '@/components/canvas/FlowCanvas';

export default function Home() {
  return (
    <main className="w-full h-screen">
      <FlowCanvas />
    </main>
  );
}
`,

  'app/globals.css': `
@tailwind base;
@tailwind components;
@tailwind utilities;

body {
  margin: 0;
  padding: 0;
  overflow: hidden;
}
`,
  '.env.local': `OPENAI_API_KEY=your-key-here`
};

// --- 2. Execution ---

console.log("Starting Synaptia MVP Scaffolding...");

Object.entries(files).forEach(([filePath, content]) => {
  const fullPath = path.join(__dirname, filePath);
  const dir = path.dirname(fullPath);

  // Ensure directory exists
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log("Created directory: " + dir);
  }

  // Write file
  fs.writeFileSync(fullPath, content.trim());
  console.log("Created file: " + filePath);
});

console.log("\nScaffolding complete!");
console.log("Add your OpenAI Key to .env.local");
console.log("Run 'npm run dev' to launch");