import ReactDOM from 'react-dom/client';
import {installAssetDelivery,savesData} from './loading/assetDelivery';
import App,{warmApproach} from './App';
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
import './styles/entry.css';
import './styles/novel.css';
// The R3F canvas owns GPU resources; mount it once during local development.
installAssetDelivery();
const launch=()=>ReactDOM.createRoot(document.getElementById('root')!).render(<App/>);
const sheets=Array.from(document.querySelectorAll<HTMLLinkElement>('link[data-entry-theme]'));
// A stalled stylesheet should not delay the independent garden transfer.
if(sheets.length&&!savesData())warmApproach();
if(!sheets.length)launch();
else void Promise.all(sheets.map(link=>new Promise<void>((resolve,reject)=>{
  link.onload=()=>resolve();
  link.onerror=()=>reject(Error('entry stylesheet'));
  link.rel='stylesheet';
  if(link.sheet)resolve();
}))).then(launch,()=>{
  const status=document.querySelector('.entry [role=status]');
  if(status)status.textContent='未能加载页面样式，请重新载入或打开轻量阅读。';
});
