import { portfolioTypes } from "../pages/Category/portfolioData";
import { categoryLabels } from "./adminCopy";
import PortfolioPhotoTextFields from "./PortfolioPhotoTextFields";
import WorkspaceImageForm from "./WorkspaceImageForm";

export default function PortfolioPhotoUploadForm({ initialCategory, ...upload }) {
  return <WorkspaceImageForm label="Enviar foto como oculta" path="photos" {...upload}>
    <label>Categoria<select name="category" defaultValue={initialCategory}>
      {portfolioTypes.map(category => <option key={category} value={category}>{categoryLabels[category]}</option>)}
    </select></label>
    <PortfolioPhotoTextFields required />
  </WorkspaceImageForm>;
}
