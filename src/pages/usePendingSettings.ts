import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { useAccount } from '../data/account';

export function usePendingSettings({
  formRef,
  dirty,
  valid,
  preparing = false,
  persist,
  discard,
  success,
}: {
  formRef: React.RefObject<HTMLFormElement | null>;
  dirty: boolean;
  valid: boolean;
  preparing?: boolean;
  persist: () => Promise<void>;
  discard: () => void;
  success: string;
}) {
  const { settingsLeaveRef, notify } = useAccount();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [logout, setLogout] = useState<() => void>();
  const locked = useRef(false);
  const busy = saving || preparing;
  const pending = dirty || busy;
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      pending &&
      (currentLocation.pathname === '/profile' ||
        currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  );
  const blocked = blocker.state === 'blocked';
  useLayoutEffect(() => {
    if (!pending) return;
    settingsLeaveRef.current = (action) => {
      if (!busy) setLogout(() => action);
    };
    return () => {
      settingsLeaveRef.current = null;
    };
  }, [settingsLeaveRef, pending, busy]);
  useEffect(() => {
    if (!pending) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [pending]);
  // Resume a blocked route only once, after the clean state commits.
  // Calling proceed in the submit handler as well can push two history entries.
  useEffect(() => {
    if (blocker.state === 'blocked' && !pending) blocker.proceed();
  }, [blocker, pending]);
  function cancel() {
    setLogout(undefined);
    blocker.reset?.();
  }
  function clear() {
    setSaved(false);
    setError('');
    notify(null);
  }
  function reset() {
    discard();
    clear();
  }
  function finishLogout() {
    if (logout) {
      setLogout(undefined);
      logout();
    }
  }
  function fail(text: string) {
    setSaved(false);
    setError(text);
    notify({ kind: 'error', text });
  }
  async function save(andLeave = false) {
    if (locked.current || busy || !dirty) return;
    if (!valid || !formRef.current?.checkValidity()) {
      if (andLeave) cancel();
      requestAnimationFrame(() => formRef.current?.reportValidity());
      return;
    }
    locked.current = true;
    clear();
    setSaving(true);
    try {
      await persist();
      setSaved(true);
      notify({ kind: 'success', text: success });
      if (andLeave) finishLogout();
    } catch (cause) {
      if (andLeave) cancel();
      fail(
        cause instanceof Error && cause.message
          ? cause.message
          : 'Could not save changes. Please retry.',
      );
    } finally {
      locked.current = false;
      setSaving(false);
    }
  }
  return {
    clear,
    reset,
    save,
    error,
    dirty,
    busy,
    saving,
    preparing,
    valid,
    success: saved && !dirty ? success : '',
    confirming: (blocked || !!logout) && pending,
    cancel,
    discardAndLeave: () => {
      reset();
      finishLogout();
    },
  };
}
