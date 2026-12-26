import { useEffect } from "react";
import "./ConfirmModal.css";

interface Props {
  title: string;
  message: string;
  cancelText: string;
  confirmText: string;
  onConfirm: () => void;
  onCancel?: () => void;
  onClose: () => void;
}

const ConfirmModal = ({
  title,
  message,
  cancelText,
  confirmText,
  onConfirm,
  onCancel,
  onClose,
}: Props) => {
  const handleConfirm = () => {
    onConfirm();
    onClose();
  };

  const handleCancel = () => {
    onCancel?.();
    onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCancel?.();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel, onClose]);

  return (
    <div
      className="confirm-modal"
      role="dialog"
      aria-modal="true"
      onClick={handleCancel}
    >
      <div className="confirm-modal__box" onClick={(e) => e.stopPropagation()}>
        <h4 className="confirm-modal__heading">{title}</h4>
        <p className="confirm-modal__message">{message}</p>
        <div className="confirm-modal__actions">
          <button
            className="confirm-modal__button confirm-modal__button--cancel"
            onClick={handleCancel}
          >
            {cancelText}
          </button>
          <button
            className="confirm-modal__button confirm-modal__button--confirm"
            onClick={handleConfirm}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
