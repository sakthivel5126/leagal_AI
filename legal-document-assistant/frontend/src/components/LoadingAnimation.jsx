/**
 * Animated loading indicator shown during document analysis.
 */
function LoadingAnimation({ fileName }) {
  return (
    <div className="max-w-lg mx-auto">
      <div className="card text-center py-12">
        {/* Animated Spinner */}
        <div className="relative w-20 h-20 mx-auto mb-6">
          <div className="absolute inset-0 border-4 border-primary-100 rounded-full" />
          <div className="absolute inset-0 border-4 border-primary-600 rounded-full border-t-transparent animate-spin" />
          <div className="absolute inset-3 border-4 border-primary-200 rounded-full border-b-transparent animate-spin"
            style={{ animationDirection: 'reverse', animationDuration: '1.5s' }} />
        </div>

        <h2 className="text-xl font-semibold text-gray-900 mb-2">
          Analyzing Document
        </h2>

        {fileName && (
          <p className="text-sm text-gray-500 mb-6 truncate px-4">
            Processing: <span className="font-medium text-gray-700">{fileName}</span>
          </p>
        )}

        {/* Progress Steps */}
        <div className="space-y-3 max-w-xs mx-auto text-left">
          {[
            { label: 'Extracting text from document', delay: '0s' },
            { label: 'Preprocessing legal content', delay: '0.5s' },
            { label: 'Generating legal insights', delay: '1s' },
          ].map((step, index) => (
            <div key={step.label} className="flex items-center gap-3">
              <div
                className="w-2 h-2 bg-primary-500 rounded-full animate-pulse-slow"
                style={{ animationDelay: step.delay }}
              />
              <span className="text-sm text-gray-600">{step.label}</span>
              {index < 2 && (
                <div className="ml-auto">
                  <div className="w-16 h-1 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary-500 rounded-full animate-pulse"
                      style={{ width: `${(index + 1) * 33}%`, animationDelay: step.delay }}
                    />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <p className="text-xs text-gray-400 mt-8">
          This may take a moment depending on document size
        </p>
      </div>
    </div>
  );
}

export default LoadingAnimation;
