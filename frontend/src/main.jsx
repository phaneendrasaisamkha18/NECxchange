/**
 * @file React 19 application root entrypoint mounting `<App />`.
 * @description Loads design system fonts/styles and mounts the SPA into `#root`.
 * @module @necxchange/frontend/main
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
