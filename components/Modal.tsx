"use client";

import { ReactNode, useEffect, useRef } from "react";

type ModalProps = {
  children: ReactNode;
  className: string;
  onClose: () => void;
  titulo: string;
};

/** O `<dialog>` nativo já cuida do foco, do Esc e do fundo inativo. */
export function Modal({ children, className, onClose, titulo }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      dialog?.close();
    };
  }, []);

  return (
    <dialog
      aria-label={titulo}
      className={className}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      ref={ref}
    >
      {children}
    </dialog>
  );
}
