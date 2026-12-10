/**
 * @file React application root entrypoint mounting `<App />`.
 * @description Loads self-hosted Outfit (600/700) and DM Sans (400-700) latin subsets cleanly under strict CSP.
 * @module @necxchange/frontend/main
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/outfit/latin-600.css';
import '@fontsource/outfit/latin-700.css';
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-600.css';
import '@fontsource/dm-sans/latin-700.css';
import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
