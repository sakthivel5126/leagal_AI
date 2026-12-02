import { useState } from 'react';
import Header from '../components/Header';
import DocumentUploadCard from '../components/DocumentUploadCard';
import LoadingAnimation from '../components/LoadingAnimation';
import ResultDashboard from '../components/ResultDashboard';
import ActsSearchModal from '../components/ActsSearchModal';
import { useDocumentAnalysis } from '../hooks/useDocumentAnalysis';

function Home() {
  const [actsOpen, setActsOpen] = useState(false);
  const {
    selectedFile,
    setSelectedFile,
    analysis,
    fileName,
    isLoading,
    error,
    history,
    analyzeDocument,
    analyzeText,
    openHistoryItem,
    removeHistoryItem,
    reset,
  } = useDocumentAnalysis();

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary-50 to-gray-50 flex flex-col">
      <Header onOpenActsSearch={() => setActsOpen(true)} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <section className="text-center mb-10 sm:mb-12">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 mb-4">
            AI-Powered Legal Document Assistant
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Upload your English legal documents (PDF, DOCX, or TXT) or paste contract text to receive
            structured AI insights and matched Indian statutory Acts.
          </p>
        </section>

        {!analysis && !isLoading && (
          <>
            <DocumentUploadCard
              selectedFile={selectedFile}
              onFileSelect={setSelectedFile}
              onAnalyze={analyzeDocument}
              onAnalyzeText={analyzeText}
              error={error}
            />

            {history.length > 0 && (
              <section className="max-w-2xl mx-auto mt-10">
                <div className="card">
                  <h3 className="text-base font-semibold text-gray-900 mb-3">Recent Document Analyses</h3>
                  <div className="divide-y divide-gray-100">
                    {history.map((doc) => (
                      <div key={doc._id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">{doc.originalName}</p>
                          <p className="text-xs text-gray-500 truncate">
                            {doc.status === 'completed'
                              ? doc.analysis?.summary || 'Analysis completed'
                              : `Status: ${doc.status}`}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {doc.status === 'completed' && (
                            <button
                              type="button"
                              onClick={() => openHistoryItem(doc._id)}
                              className="text-xs font-medium text-primary-700 hover:underline px-2 py-1"
                            >
                              View
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => removeHistoryItem(doc._id)}
                            className="text-xs text-red-600 hover:underline px-2 py-1"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}
          </>
        )}

        {isLoading && <LoadingAnimation fileName={selectedFile?.name || fileName} />}

        {analysis && !isLoading && (
          <ResultDashboard
            analysis={analysis}
            fileName={fileName}
            onReset={reset}
          />
        )}
      </main>

      <footer className="border-t border-gray-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 py-6 text-center text-sm text-gray-500">
          Legal Document Assistant &mdash; Qwen 2.5 1.5B LoRA + Indian Acts Corpus
        </div>
      </footer>

      <ActsSearchModal isOpen={actsOpen} onClose={() => setActsOpen(false)} />
    </div>
  );
}

export default Home;
