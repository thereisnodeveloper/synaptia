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