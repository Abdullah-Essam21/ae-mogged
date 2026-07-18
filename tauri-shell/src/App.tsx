import React, { useState, useCallback, useRef, useEffect } from 'react';
import { ReactFlow, Controls, Background, useNodesState, useEdgesState } from '@xyflow/react';
import { runOptimizationPipeline, LogEntry } from './services/compiler';

const initialNodes = [
  { id: '1', position: { x: 250, y: 20 }, data: { label: 'Output Comp' } },
  { id: '2', position: { x: 100, y: 120 }, data: { label: 'Title Layer (Gated)' } },
  { id: '3', position: { x: 400, y: 120 }, data: { label: 'Shadow Layer (Deduplicated)' } },
  { id: '4', position: { x: 250, y: 220 }, data: { label: '_opt_controller (Null)' } },
  { id: '5', position: { x: 550, y: 220 }, data: { label: 'Muted FX (Pruned)' }, style: { opacity: 0.4, borderStyle: 'dashed' } },
];

const initialEdges = [
  { id: 'e1-2', source: '1', target: '2' },
  { id: 'e1-3', source: '1', target: '3' },
  { id: 'e2-4', source: '2', target: '4', label: 'value pointer', animated: true },
  { id: 'e3-4', source: '3', target: '4', label: 'value pointer', animated: true },
];

export default function App() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [isDone, setIsDone] = useState(false);
  
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  const logsEndRef = useRef<HTMLDivElement>(null);

  const addLog = useCallback((log: LogEntry) => {
    setLogs(prev => [...prev, log]);
  }, []);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const handleStart = async () => {
    setIsRunning(true);
    setIsDone(false);
    setLogs([]);
    addLog({ id: Date.now(), text: 'Initializing optimization pipeline...', type: 'info' });
    
    await runOptimizationPipeline(addLog, () => {
      setIsDone(true);
      setIsRunning(false);
    });
  };

  return (
    <div className="app-container">
      <header className="header">
        <h1>After Effects Compiler & Optimizer</h1>
        <button 
          className="btn" 
          onClick={handleStart}
          disabled={isRunning}
        >
          {isRunning ? 'Processing...' : 'Optimize .aepx Project'}
        </button>
      </header>

      <div className="main-content">
        <aside className="sidebar">
          <div className="dashboard-card">
            <h3>Render Time Savings</h3>
            <div className="stat" style={{ color: isDone ? 'var(--success-color)' : 'var(--text-secondary)' }}>
              {isDone ? '≈ 8.5x' : '-'}
            </div>
          </div>
          
          <div className="dashboard-card">
            <h3>Static Gates Inserted</h3>
            <div className="stat" style={{ color: isDone ? 'var(--accent-color)' : 'var(--text-secondary)' }}>
              {isDone ? '42' : '-'}
            </div>
          </div>

          <div className="dashboard-card">
            <h3>Duplicate Ops Pruned</h3>
            <div className="stat" style={{ color: isDone ? 'var(--accent-color)' : 'var(--text-secondary)' }}>
              {isDone ? '14' : '-'}
            </div>
          </div>

          <div className="logs-container">
            {logs.map(log => (
              <div key={log.id} className={`log-entry ${log.type}`}>
                {log.text}
              </div>
            ))}
            <div ref={logsEndRef} />
          </div>
        </aside>

        <main className="graph-view">
          <ReactFlow 
            nodes={nodes} 
            edges={edges} 
            onNodesChange={onNodesChange} 
            onEdgesChange={onEdgesChange}
            fitView
            colorMode="dark"
          >
            <Background />
            <Controls />
          </ReactFlow>
        </main>
      </div>
    </div>
  );
}
