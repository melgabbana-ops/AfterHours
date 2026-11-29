type VisibilityDocument = Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;
type PageLifecycleWindow = Pick<Window, "addEventListener" | "removeEventListener">;

/**
 * Hide unencrypted aftercare text before the browser can snapshot a backgrounded
 * page. The draft stays in component memory and is not discarded.
 */
export function bindAftercareNoteAutoCollapse(
  windowTarget: PageLifecycleWindow,
  documentTarget: VisibilityDocument,
  collapse: () => void,
  collapseSynchronously: () => void = collapse,
): () => void {
  const collapseWhenHidden = () => {
    if (documentTarget.visibilityState !== "visible") collapseSynchronously();
  };
  const collapseOnPageHide = () => collapseSynchronously();

  documentTarget.addEventListener("visibilitychange", collapseWhenHidden);
  windowTarget.addEventListener("pagehide", collapseOnPageHide);
  if (documentTarget.visibilityState !== "visible") collapse();

  return () => {
    documentTarget.removeEventListener("visibilitychange", collapseWhenHidden);
    windowTarget.removeEventListener("pagehide", collapseOnPageHide);
  };
}
