/**
 * @file React application root entrypoint mounting `<App />`.
 * @description Loads self-hosted Plus Jakarta Sans (600/700) and Inter (400-700) latin subsets cleanly under strict CSP.
 * @module @necxchange/frontend/main
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
