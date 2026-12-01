import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './theme.css';
import './styles.css';
import './studio.css';
import './visual-refresh.css';
import './cinematic.css';
import './earth-explorer.css';
import './live-tracker.css';
import './report-history.css';
import './presentation.css';
import './production.css';
import './observatory.css';
import './appearance.css';
import './usability.css';
import './console-layout.css';
import './mission-workspace.css';
import './instrument-workspaces.css';

document.documentElement.dataset.theme = 'dark';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
