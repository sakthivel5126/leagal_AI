/**
 * Reusable result card for displaying analysis sections.
 */
function ResultCard({ title, icon, children, variant = 'default', className = '' }) {
  const variantStyles = {
    default: 'border-gray-200',
    summary: 'border-primary-200 bg-primary-50/30',
    risk: 'border-red-200 bg-red-50/30',
    highlight: 'border-amber-200 bg-amber-50/30',
  };

  return (
    <div className={`card border ${variantStyles[variant] || variantStyles.default} ${className}`}>
      <div className="flex items-center gap-3 mb-4">
        <div className={`
          w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0
          ${variant === 'risk' ? 'bg-red-100 text-red-600' :
            variant === 'summary' ? 'bg-primary-100 text-primary-600' :
            variant === 'highlight' ? 'bg-amber-100 text-amber-600' :
            'bg-gray-100 text-gray-600'}
        `}>
          {icon}
        </div>
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
      </div>
      <div className="text-gray-700">{children}</div>
    </div>
  );
}

/**
 * List display for array-based analysis results.
 */
function ResultList({ items, emptyMessage = 'No items found.' }) {
  if (!items || items.length === 0) {
    return <p className="text-sm text-gray-500 italic">{emptyMessage}</p>;
  }

  return (
    <ul className="space-y-3">
      {items.map((item, index) => (
        <li key={index} className="flex gap-3 text-sm leading-relaxed">
          <span className="flex-shrink-0 w-6 h-6 bg-primary-100 text-primary-700 rounded-full
                           flex items-center justify-center text-xs font-semibold mt-0.5">
            {index + 1}
          </span>
          <span className="text-gray-700">{item}</span>
        </li>
      ))}
    </ul>
  );
}

export { ResultCard, ResultList };
export default ResultCard;
