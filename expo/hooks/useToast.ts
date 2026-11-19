import { useContext } from 'react';
import { ToastContext, ToastContextValue } from '@/components/ui/Toast';

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return ctx;
}

export default useToast;
