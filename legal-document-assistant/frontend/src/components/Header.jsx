function Header() {
  return (
    <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-600 rounded-lg flex items-center justify-center">
              <svg
                className="w-6 h-6 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900">LegalDoc AI</h1>
              <p className="text-xs text-gray-500 hidden sm:block">Document Analysis Assistant</p>
            </div>
          </div>

          <nav className="flex items-center gap-4">
            <span className="text-sm text-gray-500 hidden md:inline">
              PDF &amp; DOCX Supported
            </span>
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-primary-50 text-primary-700 rounded-full text-xs font-medium">
              <span className="w-2 h-2 bg-primary-500 rounded-full animate-pulse" />
              AI Ready
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
}

export default Header;
