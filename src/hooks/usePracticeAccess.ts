import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { loadPracticeAccess, practiceError, type PracticePeriodRow } from "@/lib/practice-data";
import { emptyPracticeAccess, type PracticeAccess } from "@/lib/practice-permissions";

export function usePracticeAccess() {
  const { user } = useAuth();
  const [state, setState] = useState<{ userId: string | null; access: PracticeAccess; periods: PracticePeriodRow[]; loading: boolean; error: string | null }>({ userId: null, access: emptyPracticeAccess(), periods: [], loading: true, error: null });
  const epoch = useRef(0);
  const reload = useCallback(async () => {
    const ticket = ++epoch.current;
    if (!user) { setState({ userId: null, access: emptyPracticeAccess(), periods: [], loading: false, error: null }); return; }
    // Background refresh must not unmount in-progress period forms.
    setState(s => ({ ...s, loading: s.userId !== user.id, error: null }));
    try {
      const next = await loadPracticeAccess();
      if (ticket === epoch.current) setState({ ...next, userId: user.id, loading: false, error: null });
    } catch (error) {
      if (ticket === epoch.current) setState({ userId: user.id, access: emptyPracticeAccess(), periods: [], loading: false, error: practiceError(error) });
    }
  }, [user]);
  useEffect(() => {
    void reload();
    const timer = window.setInterval(() => void reload(), 60000);
    const focus = () => void reload();
    window.addEventListener("focus", focus);
    return () => { epoch.current++; window.clearInterval(timer); window.removeEventListener("focus", focus); };
  }, [reload]);
  const current = state.userId === (user?.id ?? null);
  return { access: current ? state.access : emptyPracticeAccess(), periods: current ? state.periods : [], loading: !current || state.loading, error: current ? state.error : null, reload };
}