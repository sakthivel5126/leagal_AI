import { useRef, useState } from 'react';
import DragDropUpload from './DragDropUpload';

const SAMPLE_CONTRACT = `SERVICE AND NON-DISCLOSURE AGREEMENT

This Service Agreement ("Agreement") is entered into on January 15, 2026 ("Effective Date"), by and between Apex Technologies Pvt. Ltd., having its registered office at Bengaluru ("Company"), and Horizon Legal Consultants LLP ("Consultant").

1. Scope of Services: Consultant shall deliver software compliance auditing and intellectual property review services in accordance with the Information Technology Act, 2000 and the Indian Contract Act, 1872.
2. Compensation & Payment Terms: Company shall pay Consultant a fee of INR 2,50,000 within 30 days of invoice receipt. Late payments shall incur interest at 1.5% per month.
3. Confidentiality & Rights: All proprietary source code, trade secrets, and client data disclosed shall remain strictly confidential for five (5) years following termination. Consultant retains rights to pre-existing general methodologies, while all custom deliverables vest exclusively with the Company upon full payment.
4. Termination & Liability Risk: Either party may terminate this Agreement with 30 days written notice. Consultant's aggregate liability shall not exceed the total fees paid, except in cases of gross negligence, data breach, or willful misconduct where unlimited indemnification applies.
5. Governing Law: This Agreement shall be governed by the laws of India, with exclusive jurisdiction in the courts of Bengaluru, Karnataka, expiring on January 14, 2027.`;

function DocumentUploadCard({ selectedFile, onFileSelect, onAnalyze, onAnalyzeText, error }) {
  const fileInputRef = useRef(null);
  const [mode, setMode] = useState('file'); // 'file' | 'text'
  const [pastedText, setPastedText] = useState('');
  const [docTitle, setDocTitle] = useState('Sample Service Agreement.txt');

  const handleBrowseClick = () => fileInputRef.current?.click();

  const handleFileChange = (e) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      onFileSelect(files[0]);
    }
  };

  const handleLoadSample = () => {
    setMode('text');
    setDocTitle('Apex_Service_NDA_Agreement.txt');
    setPastedText(SAMPLE_CONTRACT);
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="card">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Analyze Legal Document</h2>
            <p className="text-sm text-gray-500">Upload a file or paste contract text for Qwen AI + Indian Acts analysis</p>
          </div>
          <div className="inline-flex rounded-lg bg-gray-100 p-1 self-start">
            <button
              type="button"
              onClick={() => setMode('file')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition ${
                mode === 'file' ? 'bg-white text-primary-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Upload File
            </button>
            <button
              type="button"
              onClick={() => setMode('text')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition ${
                mode === 'text' ? 'bg-white text-primary-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Paste Text
            </button>
          </div>
        </div>

        {mode === 'file' ? (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={handleFileChange}
              className="hidden"
            />
            <DragDropUpload onFileSelect={onFileSelect} selectedFile={selectedFile} disabled={false} />
          </>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Document Title</label>
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
                placeholder="e.g. Employment_Contract.txt"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Legal Document Text</label>
              <textarea
                rows={8}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
                placeholder="Paste contract, agreement, notice, or legal judgment text here..."
              />
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
            <svg className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          {mode === 'file' ? (
            <>
              <button type="button" onClick={handleBrowseClick} className="btn-secondary flex items-center justify-center gap-2">
                Browse File
              </button>
              <button
                type="button"
                onClick={onAnalyze}
                disabled={!selectedFile}
                className="btn-primary flex items-center justify-center gap-2"
              >
                Analyze Document
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onAnalyzeText(pastedText, docTitle)}
              disabled={!pastedText.trim()}
              className="btn-primary flex items-center justify-center gap-2"
            >
              Analyze Pasted Text
            </button>
          )}
          <button type="button" onClick={handleLoadSample} className="btn-secondary text-sm">
            Load Sample Contract
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8">
        {[
          { title: 'Summary & Facts', desc: 'Concise overview, parties & dates' },
          { title: 'Clauses & Risks', desc: 'Rights, obligations & liabilities' },
          { title: 'Indian Acts RAG', desc: 'Relevant statutory sections matched' },
        ].map((item) => (
          <div key={item.title} className="card text-center py-4">
            <h3 className="font-semibold text-primary-700">{item.title}</h3>
            <p className="text-xs text-gray-500 mt-1">{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default DocumentUploadCard;
