'use client';

import Editor, { loader } from '@monaco-editor/react';

loader.config({ paths: { vs: '/monaco/0.52.2/vs' } });

export default function CodeEditor({ language, value, onChange, disabled, theme }: {
  language: string; value: string; onChange: (value: string) => void; disabled: boolean; theme: 'light' | 'dark' | 'system';
}) {
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  return <div className="practice-editor"><Editor
    height="320px"
    language={language}
    value={value}
    onChange={next => onChange(next ?? '')}
    theme={dark ? 'vs-dark' : 'light'}
    loading={<p role="status">Loading code editor…</p>}
    options={{ ariaLabel: 'Practice source code', minimap: { enabled: false }, readOnly: disabled, scrollBeyondLastLine: false, tabSize: 2, wordWrap: 'on' }}
  /></div>;
}
