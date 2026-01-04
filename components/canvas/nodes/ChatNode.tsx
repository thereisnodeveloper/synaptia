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
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] p-3 rounded-lg text-sm shadow-sm ${
              m.role === 'user' 
                ? 'bg-blue-600 text-white rounded-br-none' 
                : 'bg-slate-100 text-slate-800 rounded-bl-none'
            }`}>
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