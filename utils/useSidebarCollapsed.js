import { useCallback, useState } from "react";

// Every admin page mounts its own sidebar: keep collapsed / open between pages,
// so a menu click does not open a collapsed sidebar again (looked like a blink).
let collapsed = false;

export default function useSidebarCollapsed() {
  const [value, setValue] = useState(collapsed);

  const set = useCallback((next) => {
    setValue((previous) => {
      const resolved = typeof next === "function" ? next(previous) : next;
      collapsed = resolved;
      return resolved;
    });
  }, []);

  return [value, set];
}
