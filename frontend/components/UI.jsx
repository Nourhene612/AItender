import { Loader, AlertCircle } from "lucide-react";

export function Table({ columns, data, loading, error, emptyMessage = "No data found" }) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader className="w-6 h-6 animate-spin" style={{color: "var(--amber)"}} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center gap-3 py-12 px-4 rounded-lg border" style={{background: "var(--danger-bg)", borderColor: "var(--danger)"}}>
        <AlertCircle className="w-5 h-5 flex-shrink-0" style={{color: "var(--danger)"}} />
        <p className="text-sm" style={{color: "var(--danger)"}}>{error}</p>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center py-12" style={{color: "var(--text-secondary)"}}>
        <p className="text-sm">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto border rounded-lg" style={{borderColor: "var(--border)"}}>
      <table className="w-full text-sm">
        <thead style={{background: "var(--cream)"}}>
          <tr style={{borderBottomColor: "var(--border)"}}>
            {columns.map((col) => (
              <th
                key={col.key}
                className="px-6 py-3 text-start font-semibold"
                style={{color: "var(--text-primary)"}}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, idx) => (
            <tr
              key={row.id || idx}
              className="border-b transition hover:bg-opacity-50"
              style={{borderBottomColor: "var(--border)"}}
            >
              {columns.map((col) => (
                <td key={col.key} className="px-6 py-4">
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  disabled = false,
  ...props
}) {
  const baseStyles =
    "font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-2";

  const variants = {
    primary: "bg-brand-gold text-white hover:bg-brand-gold/90 disabled:opacity-50",
    secondary: "bg-brand-light text-brand-dark hover:bg-brand-light/80 border border-brand-border",
    danger: "text-white hover:opacity-90 disabled:opacity-50",
    ghost: "text-brand-dark hover:bg-brand-light",
  };

  const dangerStyle = variant === "danger" ? { background: "var(--danger)" } : {};

  const sizes = {
    sm: "px-3 py-2 text-xs",
    md: "px-4 py-2 text-sm",
    lg: "px-6 py-3 text-base",
  };

  return (
    <button
      className={`${baseStyles} ${variants[variant]} ${sizes[size]}`}
      style={dangerStyle}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({ children, className = "" }) {
  return (
    <div className={`bg-white border border-brand-border rounded-lg p-6 shadow-subtle ${className}`}>
      {children}
    </div>
  );
}

export function Badge({ children, variant = "default" }) {
  const baseStyle = "px-3 py-1 rounded-full text-xs font-medium";
  
  const getStyle = (v) => {
    switch(v) {
      case "success": return { background: "var(--success-bg)", color: "var(--success)" };
      case "warning": return { background: "var(--warning-bg)", color: "var(--warning)" };
      case "error": return { background: "var(--danger-bg)", color: "var(--danger)" };
      case "info": return { background: "var(--info-bg)", color: "var(--info)" };
      default: return { background: "var(--cream)", color: "var(--text-primary)" };
    }
  };

  return (
    <span className={baseStyle} style={getStyle(variant)}>
      {children}
    </span>
  );
}

export function Input({ label, error, helperText, ...props }) {
  return (
    <div className="w-full">
      {label && <label className="block text-sm font-medium mb-2" style={{color: "var(--text-primary)", fontFamily: "'Sora', sans-serif", fontSize: "11px", fontWeight: "600", letterSpacing: "0.05em"}}>{label}</label>}
      <input
        className={`w-full px-4 py-2 rounded-lg border transition-colors focus:outline-none focus:ring-2 ${
          error
            ? "border-var(--danger) focus:ring-var(--danger)/20"
            : "border-brand-border focus:ring-brand-gold/20"
        }`}
        style={error ? {borderColor: "var(--danger)"} : {}}
        {...props}
      />
      {helperText && <p className="text-xs mt-1" style={{color: "var(--text-secondary)"}}>{helperText}</p>}
      {error && <p className="text-xs mt-1" style={{color: "var(--danger)"}}>{error}</p>}
    </div>
  );
}

export function Select({ label, options, error, ...props }) {
  return (
    <div className="w-full">
      {label && <label className="block text-sm font-medium mb-2" style={{color: "var(--text-primary)", fontFamily: "'Sora', sans-serif", fontSize: "11px", fontWeight: "600", letterSpacing: "0.05em"}}>{label}</label>}
      <select
        className={`w-full px-4 py-2 rounded-lg border transition-colors focus:outline-none focus:ring-2 ${
          error
            ? "border-var(--danger) focus:ring-var(--danger)/20"
            : "border-brand-border focus:ring-brand-gold/20"
        }`}
        style={error ? {borderColor: "var(--danger)"} : {fontFamily: "'Plus Jakarta Sans', sans-serif"}}
        {...props}
      >
        <option value="">Select an option</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && <p className="text-xs mt-1" style={{color: "var(--danger)"}}>{error}</p>}
    </div>
  );
}
