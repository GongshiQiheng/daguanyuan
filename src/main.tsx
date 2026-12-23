import ReactDOM from 'react-dom/client';
import {installAssetDelivery} from './loading/assetDelivery';
import App from './App';
import './styles/garden.css';
import './styles/reference-world.css';
import './styles/brand.css';
import './styles/simulation.css';
import './styles/simulation-experience.css';
import './styles/story.css';
import './styles/dreams.css';
import './styles/palette.css';
import './styles/workspace.css';
import './panels/book-index.css';
// The R3F canvas owns GPU resources; mount it once during local development.
installAssetDelivery();
ReactDOM.createRoot(document.getElementById('root')!).render(<App/>);
