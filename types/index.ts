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