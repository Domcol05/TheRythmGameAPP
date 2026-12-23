import React from 'react';
import { useAppStore } from '../../state/useAppStore';

export const Toast: React.FC = () => {
  const toastMessage = useAppStore((s) => s.toastMessage);

  return (
    <div className={`app-toast ${toastMessage ? 'show' : ''}`} role="status" aria-live="polite">
      {toastMessage}
    </div>
  );
};
