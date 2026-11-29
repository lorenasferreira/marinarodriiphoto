import { useId } from "react";

export default function PortfolioPhotoTextFields({ disabled, title, altText, onChange, required = false }) {
  const titleHelp = useId();
  const altHelp = useId();

  function validate(event) {
    const input = event.currentTarget;
    input.setCustomValidity(required && !input.value.trim() ? "Preencha este campo." : "");
    onChange?.(event);
  }

  return <>
    <div className="admin-photo-field">
      <label>Título da foto{required && " (obrigatório)"}<input name="title" required={required} maxLength={160} disabled={disabled} value={title}
        aria-describedby={titleHelp} onChange={validate} /></label>
      <small id={titleHelp}>Dê um título curto que ajude a encontrar a foto, como “Retrato à luz da janela”. Evite nomes de arquivos da câmera ou de capturas de tela.</small>
    </div>
    <div className="admin-photo-field">
      <label>Texto alternativo{required && " (obrigatório)"}<input name="altText" required={required} maxLength={255} disabled={disabled} value={altText}
        aria-describedby={altHelp} onChange={validate} /></label>
      <small id={altHelp}>Descreva a cena para quem usa leitores de tela. Escreva no idioma que preferir. Para o site multilíngue, o inglês é uma opção.</small>
    </div>
  </>;
}
