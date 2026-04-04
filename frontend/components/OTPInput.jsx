import { useEffect, useRef } from 'react';

export default function OTPInput({ value = '', onChange, onComplete, disabled = false, error = false }) {
  const inputs = useRef([]);

  const fillBox = (index, digit) => {
    const newValue = value.split('');
    newValue[index] = digit;
    onChange(newValue.join(''));
  };

  const handleInput = (index, e) => {
    const digit = e.target.value.replace(/\D/g, ''); // Only digits
    if (digit) {
      fillBox(index, digit);
      if (index < 5) {
        inputs.current[index + 1]?.focus();
      } else {
        // All 6 digits filled
        if (onComplete) {
          onComplete(value.substring(0, index) + digit + value.substring(index + 1));
        }
      }
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (value[index]) {
        fillBox(index, '');
      } else if (index > 0) {
        inputs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      inputs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasteData.length > 0) {
      onChange(pasteData.padEnd(6, ''));
      if (pasteData.length === 6 && onComplete) {
        onComplete(pasteData);
      }
    }
  };

  return (
    <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginBottom: '24px' }}>
      {Array.from({ length: 6 }).map((_, i) => (
        <input
          key={i}
          ref={(el) => (inputs.current[i] = el)}
          type="text"
          inputMode="numeric"
          maxLength="1"
          value={value[i] || ''}
          onChange={(e) => handleInput(i, e)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={handlePaste}
          disabled={disabled}
          placeholder="–"
          style={{
            width: '48px',
            height: '56px',
            fontSize: '24px',
            fontWeight: '600',
            textAlign: 'center',
            border: `2px solid ${error ? '#ef4444' : '#27272a'}`,
            borderRadius: '10px',
            backgroundColor: '#18181b',
            color: '#fafafa',
            fontFamily: 'monospace',
            outline: 'none',
            transition: 'all 0.2s',
            cursor: disabled ? 'not-allowed' : 'text',
            opacity: disabled ? 0.5 : 1,
          }}
          onFocus={(e) => {
            if (!disabled) {
              e.target.style.borderColor = '#3b82f6';
              e.target.style.boxShadow = '0 0 0 3px rgba(59, 130, 246, 0.1)';
            }
          }}
          onBlur={(e) => {
            if (!error) {
              e.target.style.borderColor = '#27272a';
            }
            e.target.style.boxShadow = 'none';
          }}
        />
      ))}
    </div>
  );
}
