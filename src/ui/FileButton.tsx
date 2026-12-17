import { useRef } from 'react';

export interface FileButtonProps {
  label: string;
  onFile: (file: File) => void;
  accept?: string;
  className?: string;
  title?: string;
}

/** Shared hidden file-input button reused across all three diagram workspaces and the top shell. */
export function FileButton({
  label,
  onFile,
  accept = '.json,application/json',
  className,
  title,
}: FileButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className={className} title={title} onClick={() => inputRef.current?.click()}>
        {label}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        aria-label={label}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onFile(file);
        }}
      />
    </>
  );
}
