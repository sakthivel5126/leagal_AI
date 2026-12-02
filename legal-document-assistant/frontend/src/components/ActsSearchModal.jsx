import { useState } from 'react';
import { searchLegalActs } from '../services/api';

function ActsSearchModal({ isOpen, onClose }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);

  if (!isOpen) return null;

  const handleSearch = async (e) => {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setLoading(true);
    setError('');
    setSearched(true);
    try {
      const data = await searchLegalActs(query.trim(), 12);
      setResults(data.results || []);
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Search failed.');
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full max-h-[85vh] flex flex-col">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Indian Legal Acts Search</h3>
            <p className="text-xs text-gray-500">Search across indexed sections in DOCUMENTS/acts_csv.csv</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700 text-xl font-bold px-2"
          >
            &times;
          </button>
        </div>

        <form onSubmit={handleSearch} className="p-4 border-b border-gray-100 flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. Indian Contract Act indemnity, Aadhaar section 14, arbitration..."
            className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
          />
          <button type="submit" disabled={loading || query.trim().length < 2} className="btn-primary py-2 px-5 text-sm">
            {loading ? 'Searching...' : 'Search'}
          </button>
        </form>

        <div className="p-4 overflow-y-auto flex-1 space-y-3">
          {error && <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm">{error}</div>}
          {!error && searched && !loading && results.length === 0 && (
            <p className="text-sm text-gray-500 text-center py-6">No matching statutory sections found.</p>
          )}
          {!searched && (
            <p className="text-sm text-gray-500 text-center py-6">
              Enter an Act name, section number, or legal keyword to search.
            </p>
          )}
          {results.map((item, idx) => (
            <div key={idx} className="p-3 rounded-lg border border-gray-200 bg-gray-50">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-semibold text-sm text-primary-700">{item.actName}</span>
                <span className="text-xs bg-primary-100 text-primary-800 px-2 py-0.5 rounded font-medium">
                  Section {item.section}
                </span>
              </div>
              <p className="text-xs text-gray-700 leading-relaxed">{item.excerpt}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default ActsSearchModal;
