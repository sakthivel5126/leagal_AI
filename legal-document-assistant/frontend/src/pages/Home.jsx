import Header from '../components/Header';
import DocumentUploadCard from '../components/DocumentUploadCard';
import LoadingAnimation from '../components/LoadingAnimation';
import ResultDashboard from '../components/ResultDashboard';
import { useDocumentAnalysis } from '../hooks/useDocumentAnalysis';

function Home() {
  const {
    selectedFile,
    setSelectedFile,
    analysis,
    fileName,
    isLoading,
    error,
    analyzeDocument,
    reset,
  } = useDocumentAnalysis();

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary-50 to-gray-50">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Hero Section */}
        <section className="text-center mb-10 sm:mb-14">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 mb-4">
            AI-Powered Legal Document Assistant
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Upload your English legal documents (PDF or DOCX) and receive
            instant insights including summaries, key clauses, rights, dates, and risk analysis.
          </p>
        </section>

        {/* Upload Section */}
        {!analysis && !isLoading && (
          <DocumentUploadCard
            selectedFile={selectedFile}
            onFileSelect={setSelectedFile}
            onAnalyze={analyzeDocument}
            error={error}
          />
        )}

        {/* Loading State */}
        {isLoading && <LoadingAnimation fileName={selectedFile?.name} />}

        {/* Results Dashboard */}
        {analysis && !isLoading && (
          <ResultDashboard
            analysis={analysis}
            fileName={fileName}
            onReset={reset}
          />
        )}
      </main>

      <footer className="border-t border-gray-200 bg-white mt-16">
        <div className="max-w-7xl mx-auto px-4 py-6 text-center text-sm text-gray-500">
          Legal Document Assistant &mdash; Powered by modular AI architecture
        </div>
      </footer>
    </div>
  );
}

export default Home;
