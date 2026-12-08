import { useEffect, useState } from "react";

export default function WorkspaceImageForm({ label, disabled, onConfirm, onCancel, children }) {
  const [selection, setSelection] = useState(null);
  const preview = selection?.preview;
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  return <form className="admin-photo-editor admin-upload-form" aria-label={label} onSubmit={event => {
    event.preventDefault();
    if (selection && !disabled) onConfirm(selection.file);
  }}>
    <label className="admin-file-picker">
      <input type="file" accept="image/jpeg,image/png,image/webp" required disabled={disabled}
        onChange={event => {
          const file = event.target.files[0];
          setSelection(file ? { file, preview: URL.createObjectURL(file) } : null);
        }} />
      <span>Selecionar imagem</span>
      <small>{selection?.file.name ?? "JPEG, PNG ou WebP"}</small>
    </label>
    {preview && <img src={preview} alt="Prévia da imagem selecionada" />}
    {children}
    <div className="admin-actions">
      <button type="submit" className="admin-primary" disabled={disabled || !selection}>{label}</button>
      <button type="button" disabled={disabled} onClick={onCancel}>Cancelar</button>
    </div>
  </form>;
}
