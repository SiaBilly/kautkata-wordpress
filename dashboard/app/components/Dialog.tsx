// A window over the page with a title and a close button. Native <dialog>: Escape closes it and focus returns to the button.
import { useEffect, useId, useRef, type ReactNode } from "react";
import { useI18n } from "../i18n/t";

export function Dialog({ title, onClose, children }: { title: string | null; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const open = title !== null;
  useEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);

  return (
    <dialog ref={ref} className="kk-dialog" aria-labelledby={id} onClose={onClose}>
      {open && (
        <div className="kk-dialog-body">
          <div className="kk-dialog-head">
            <h2 id={id}>{title}</h2>
            <button type="button" className="kk-close" aria-label={t("help.close")} onClick={() => ref.current?.close()}>
              <s-icon type="x" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
