import { useEffect, useState } from "react";
import { Button, Field, Input, Modal } from "../ui";

type PromptDialogProps = {
  open: boolean;
  title: string;
  label: string;
  hint?: string;
  defaultValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  validate?: (value: string) => string | null;
  onConfirm: (value: string) => void | Promise<void>;
  onClose: () => void;
};

export function PromptDialog({
  open,
  title,
  label,
  hint,
  defaultValue = "",
  placeholder,
  confirmLabel = "OK",
  validate,
  onConfirm,
  onClose
}: PromptDialogProps) {
  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setValue(defaultValue);
      setError(null);
      setBusy(false);
    }
  }, [open, defaultValue]);

  const submit = async () => {
    const trimmed = value.trim();
    if (!trimmed) {
      setError("Required");
      return;
    }
    if (validate) {
      const err = validate(trimmed);
      if (err) {
        setError(err);
        return;
      }
    }
    setBusy(true);
    try {
      await onConfirm(trimmed);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()} disabled={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <Field label={label} hint={hint} error={error ?? undefined}>
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void submit();
            }
          }}
          placeholder={placeholder}
          autoFocus
        />
      </Field>
    </Modal>
  );
}
