import { useState } from 'react';
import ResultCard, { ResultList } from './ResultCard';
import { askDocumentQuestion } from '../services/api';

const ICONS = {
  summary: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  ),
  facts: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  clauses: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
    </svg>
  ),
  rights: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
    </svg>
  ),
  dates: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  ),
  phrases: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
    </svg>
  ),
  risks: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
    </svg>
  ),
  acts: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
    </svg>
  ),
};

function ResultDashboard({ analysis, fileName, onReset }) {
  const [copied, setCopied] = useState(false);
  const [question, setQuestion] = useState('');
  const [qaLoading, setQaLoading] = useState(false);
  const [qaResult, setQaResult] = useState(null);
  const [qaError, setQaError] = useState('');

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(analysis.summary || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify({ fileName, analysis }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(fileName || 'analysis').replace(/\.[^.]+$/, '')}_analysis.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadMarkdown = () => {
    const lines = [
      `# Legal Document Analysis: ${fileName || 'Document'}`,
      `Inference Mode: ${analysis.inferenceMode || 'qwen-lora-model'}`,
      '',
      '> **Disclaimer:** Informational analysis only — not formal legal advice. Consult a qualified legal professional.',
      '',
      '## Summary',
      analysis.summary || 'N/A',
      '',
      '## Key Facts',
      ...(analysis.keyFacts || []).map((x) => `- ${x}`),
      '',
      '## Important Clauses',
      ...(analysis.clauses || []).map((x) => `- ${x}`),
      '',
      '## Potential Risks',
      ...(analysis.risks || []).map((x) => `- ${x}`),
      '',
      '## Matched Statutory Provisions',
      ...(analysis.matchedActs || []).map((a) => `- **${a.actName}** (${a.section}): ${a.excerpt}`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(fileName || 'analysis').replace(/\.[^.]+$/, '')}_report.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAsk = async (e) => {
    e.preventDefault();
    if (!question.trim()) return;
    setQaLoading(true);
    setQaError('');
    try {
      const contextText = [
        analysis.summary,
        ...(analysis.keyFacts || []),
        ...(analysis.clauses || []),
        ...(analysis.rights || []),
        ...(analysis.risks || []),
      ].filter(Boolean).join('\n');
      const res = await askDocumentQuestion(null, question.trim(), contextText);
      setQaResult(res);
    } catch (err) {
      setQaError(err.response?.data?.error || err.message || 'Could not answer question.');
    } finally {
      setQaLoading(false);
    }
  };

  const sections = [
    {
      key: 'summary',
      title: 'Document Summary',
      variant: 'summary',
      icon: ICONS.summary,
      content: (
        <p className="text-sm leading-relaxed">{analysis.summary || 'No summary available.'}</p>
      ),
      fullWidth: true,
    },
    {
      key: 'keyFacts',
      title: 'Key Facts',
      icon: ICONS.facts,
      content: <ResultList items={analysis.keyFacts} emptyMessage="No key facts identified." />,
    },
    {
      key: 'clauses',
      title: 'Important Clauses',
      icon: ICONS.clauses,
      content: <ResultList items={analysis.clauses} emptyMessage="No clauses identified." />,
    },
    {
      key: 'rights',
      title: 'Rights & Obligations',
      icon: ICONS.rights,
      content: <ResultList items={analysis.rights} emptyMessage="No rights or obligations identified." />,
    },
    {
      key: 'dates',
      title: 'Important Dates',
      variant: 'highlight',
      icon: ICONS.dates,
      content: analysis.dates?.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {analysis.dates.map((date, i) => (
            <span key={i} className="inline-flex items-center px-3 py-1.5 bg-amber-100 text-amber-800 rounded-full text-sm font-medium">
              {date}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-sm text-gray-500 italic">No dates identified.</p>
      ),
    },
    {
      key: 'legalPhrases',
      title: 'Legal Phrases',
      icon: ICONS.phrases,
      content: <ResultList items={analysis.legalPhrases} emptyMessage="No legal phrases identified." />,
    },
    {
      key: 'risks',
      title: 'Risk Analysis',
      variant: 'risk',
      icon: ICONS.risks,
      content: <ResultList items={analysis.risks} emptyMessage="No risks identified." />,
      fullWidth: true,
    },
    {
      key: 'matchedActs',
      title: 'Referenced Indian Legal Acts & Sections',
      variant: 'default',
      icon: ICONS.acts,
      content: analysis.matchedActs?.length > 0 ? (
        <div className="space-y-3">
          {analysis.matchedActs.map((act, idx) => (
            <div key={idx} className="p-3 rounded-lg bg-gray-50 border border-gray-200">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <span className="font-semibold text-sm text-primary-700">{act.actName}</span>
                <span className="text-xs px-2 py-0.5 rounded bg-primary-100 text-primary-800 font-medium">
                  Section {act.section}
                </span>
              </div>
              <p className="text-xs text-gray-600 leading-relaxed">{act.excerpt}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-gray-500 italic">No direct statutory Act matches found in the corpus.</p>
      ),
      fullWidth: true,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Analysis Results</h2>
          <div className="flex flex-wrap items-center gap-3 mt-1 text-sm text-gray-500">
            {fileName && (
              <span>
                Document: <span className="font-medium text-gray-700">{fileName}</span>
              </span>
            )}
            {analysis.wordCount > 0 && (
              <span>• {analysis.wordCount} words • {analysis.sentenceCount} sentences</span>
            )}
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${analysis.inferenceMode === 'lightweight-rag-fallback' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
              {analysis.inferenceMode === 'lightweight-rag-fallback' ? 'Lightweight RAG Fallback' : 'Qwen 2.5 + LoRA Model'}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button type="button" onClick={handleCopySummary} className="btn-secondary text-sm py-2 px-4">
            {copied ? 'Copied!' : 'Copy Summary'}
          </button>
          <button type="button" onClick={handleDownloadMarkdown} className="btn-secondary text-sm py-2 px-4">
            Download Report (.md)
          </button>
          <button type="button" onClick={handleDownloadJson} className="btn-secondary text-sm py-2 px-4">
            Export JSON
          </button>
          <button type="button" onClick={() => window.print()} className="btn-secondary text-sm py-2 px-4">
            Print / PDF
          </button>
          <button type="button" onClick={onReset} className="btn-primary text-sm py-2 px-4">
            Analyze Another
          </button>
        </div>
      </div>

      <div className="mb-6 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm">
        <strong>Legal Information Disclaimer:</strong> This tool provides automated informational analysis and statutory retrieval only. It does not constitute legal advice or create an attorney-client relationship. Verify all clauses and citations with a qualified advocate.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {sections.map((section) => (
          <ResultCard
            key={section.key}
            title={section.title}
            icon={section.icon}
            variant={section.variant}
            className={section.fullWidth ? 'lg:col-span-2' : ''}
          >
            {section.content}
          </ResultCard>
        ))}
      </div>

      <div className="mt-6 bg-white border border-gray-200 rounded-xl p-5 shadow-sm print:hidden">
        <h3 className="text-base font-semibold text-gray-900 mb-2">Ask a Question About This Document</h3>
        <form onSubmit={handleAsk} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g., What are the termination notice requirements or penalties?"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <button type="submit" disabled={qaLoading} className="btn-primary text-sm py-2 px-4">
            {qaLoading ? 'Answering...' : 'Ask AI'}
          </button>
        </form>
        {qaError && <p className="mt-2 text-sm text-red-600">{qaError}</p>}
        {qaResult && (
          <div className="mt-4 p-4 rounded-lg bg-gray-50 border border-gray-200 text-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-gray-800">Answer</span>
              <span className="text-xs text-gray-500">Mode: {qaResult.inferenceMode}</span>
            </div>
            <p className="whitespace-pre-line text-gray-700">{qaResult.answer}</p>
            {qaResult.citations?.length > 0 && (
              <div className="pt-2 border-t border-gray-200">
                <p className="text-xs font-semibold text-gray-600 mb-1">Matched Statutory Citations:</p>
                <ul className="text-xs text-gray-600 space-y-1">
                  {qaResult.citations.map((c, idx) => (
                    <li key={idx}>• <strong>{c.actName}</strong> ({c.section})</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default ResultDashboard;
