type VisibilityDocument = Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;
type PageLifecycleWindow = Pick<Window, "addEventListener" | "removeEventListener">;

/**
 * Hide local safety signals and boundary notes before a mobile browser captures
 * a background snapshot. The component keeps its draft in memory.
 */
export function bindSafetyPlanAutoHide(
  windowTarget: PageLifecycleWindow,
  documentTarget: VisibilityDocument,
  hide: () => void,
  hideSynchronously: () => void = hide,
): () => void {
  const hideWhenHidden = () => {
    if (documentTarget.visibilityState !== "visible") hideSynchronously();
  };
  const hideOnPageHide = () => hideSynchronously();

  documentTarget.addEventListener("visibilitychange", hideWhenHidden);
  windowTarget.addEventListener("pagehide", hideOnPageHide);
  if (documentTarget.visibilityState !== "visible") hide();

  return () => {
    documentTarget.removeEventListener("visibilitychange", hideWhenHidden);
    windowTarget.removeEventListener("pagehide", hideOnPageHide);
  };
}
