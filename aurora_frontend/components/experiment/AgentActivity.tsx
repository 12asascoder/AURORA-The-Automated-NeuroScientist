'use client';

import { useExperimentStore } from '@/store/experimentStore';
import { Activity, Cpu, Network, FileText, Bot } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const AGENT_CONFIG = {
  acquisition: {
    icon: Activity,
    color: 'text-blue-700',
    bg: 'bg-blue-100 border-blue-300',
    name: 'Acquisition',
  },
  manifold: {
    icon: Network,
    color: 'text-purple-700',
    bg: 'bg-purple-100 border-purple-300',
    name: 'Manifold',
  },
  decoder: {
    icon: Cpu,
    color: 'text-green-700',
    bg: 'bg-green-100 border-green-300',
    name: 'Decoder',
  },
  neuroscientist: {
    icon: FileText,
    color: 'text-pink-700',
    bg: 'bg-pink-100 border-pink-300',
    name: 'Neuroscientist',
  },
};

export default function AgentActivity() {
  const { agentLogs } = useExperimentStore();

  const recentLogs = agentLogs.slice(-10).reverse();

  return (
    <div className="panel h-full">
      <div className="section-header-gradient flex items-center gap-3">
        <Bot className="w-6 h-6" />
        <h3 className="text-xl font-bold">Agent Activity</h3>
      </div>
      
      <div className="p-6">
        {recentLogs.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Cpu className="w-8 h-8 text-gray-400" />
            </div>
            <p className="text-sm text-gray-600 font-medium">No agent activity yet</p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2">
            {recentLogs.map((log) => {
              const config = AGENT_CONFIG[log.agent_name];
              const Icon = config.icon;

              return (
                <div
                  key={log.id}
                  className={`${config.bg} border-2 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center shadow-sm">
                      <Icon className={`w-6 h-6 ${config.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-2">
                        <span className={`text-sm font-bold ${config.color}`}>
                          {config.name}
                        </span>
                        <span className="text-xs text-gray-600 font-medium">
                          {formatDistanceToNow(log.timestamp)} ago
                        </span>
                      </div>
                      <p className="text-sm text-gray-800 font-medium mb-3">{log.action}</p>
                      {log.reasoning_trace.length > 0 && (
                        <div className="text-xs text-gray-700 bg-white rounded-lg px-3 py-2 mb-3 border border-gray-200">
                          {log.reasoning_trace[log.reasoning_trace.length - 1]}
                        </div>
                      )}
                      <div className="flex items-center gap-4 text-xs font-semibold">
                        <span className={log.success ? 'text-green-700' : 'text-red-700'}>
                          {log.success ? '✓ Success' : '✗ Failed'}
                        </span>
                        <span className="text-gray-600">
                          {log.execution_time_ms}ms
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
