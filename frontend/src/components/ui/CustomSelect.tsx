import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';

export interface SelectOption<T extends string | number = string> {
  value: T;
  label: string;
}

interface Props<T extends string | number> {
  id?: string;
  value: T | '';
  options: SelectOption<T>[];
  placeholder: string;
  onChange: (value: T) => void;
  disabled?: boolean;
  hasError?: boolean;
}

interface MenuPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  openUpward: boolean;
}

export function CustomSelect<T extends string | number>({
  id,
  value,
  options,
  placeholder,
  onChange,
  disabled = false,
  hasError = false,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  const computeMenuPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 6;
    const viewportMargin = 12;
    const preferredMaxHeight = 240;
    const estimatedHeight = Math.min(options.length * 40 + 14, preferredMaxHeight);
    const spaceBelow = window.innerHeight - rect.bottom - viewportMargin;
    const spaceAbove = rect.top - viewportMargin;
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const availableSpace = Math.max(120, Math.min(preferredMaxHeight, (openUpward ? spaceAbove : spaceBelow) - gap));
    const maxWidth = window.innerWidth - viewportMargin * 2;
    const width = Math.min(rect.width, maxWidth);
    const left = Math.max(viewportMargin, Math.min(rect.left, window.innerWidth - width - viewportMargin));
    const top = openUpward ? rect.top - gap : rect.bottom + gap;

    setMenuPos({
      top,
      left,
      width,
      maxHeight: availableSpace,
      openUpward,
    });
  }, [options.length]);

  useEffect(() => {
    if (!open) return;

    computeMenuPosition();

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    const handleReposition = () => {
      computeMenuPosition();
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, computeMenuPosition]);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open) {
      computeMenuPosition();
      const currentIdx = options.findIndex((opt) => opt.value === value);
      setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);
    }
    setOpen((prev) => !prev);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) {
        toggleOpen();
      } else {
        setHighlightedIndex((prev) => (prev + 1) % options.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        toggleOpen();
      } else {
        setHighlightedIndex((prev) => (prev - 1 + options.length) % options.length);
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!open) {
        toggleOpen();
      } else if (highlightedIndex >= 0 && options[highlightedIndex]) {
        onChange(options[highlightedIndex].value);
        setOpen(false);
      }
    }
  };

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggleOpen}
        onKeyDown={handleKeyDown}
        className={`w-full h-10 rounded-lg border-0 px-3.5 text-sm font-normal transition flex items-center justify-between gap-2 text-left focus:outline-none ${
          disabled
            ? 'bg-slate-100/70 text-slate-400 opacity-75 cursor-not-allowed'
            : hasError
            ? 'bg-rose-50 hover:bg-rose-50/90 text-slate-800 cursor-pointer'
            : open
            ? 'bg-slate-100 text-slate-800 cursor-pointer'
            : 'bg-slate-100/80 hover:bg-slate-100 text-slate-800 cursor-pointer'
        }`}
      >
        <span className={`truncate ${selectedOption ? 'text-slate-800' : 'text-slate-400'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-slate-600' : ''
          }`}
        />
      </button>

      {open &&
        !disabled &&
        menuPos &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: menuPos.top,
              left: menuPos.left,
              width: menuPos.width,
              maxHeight: menuPos.maxHeight,
              transform: menuPos.openUpward ? 'translateY(-100%)' : undefined,
            }}
            className="z-[200] rounded-xl bg-white border border-slate-200/90 shadow-lg shadow-slate-900/12 py-1.5 overflow-y-auto"
          >
            {options.map((option, idx) => {
              const isSelected = option.value === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <button
                  key={String(option.value)}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`w-[calc(100%-0.75rem)] mx-1.5 px-3 py-2 rounded-lg text-sm flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-50 text-emerald-700 font-medium'
                      : isHighlighted
                      ? 'bg-slate-100 text-slate-900 font-normal'
                      : 'text-slate-700 font-normal hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
