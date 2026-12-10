import React from 'react';
import { createRoot } from 'react-dom/client';
import { PortfolioShowcase } from './app/portfolio-showcase';
import './app/globals.css';
import './app/home.css';
const match=location.pathname.match(/^\/portfolio\/([^/]+)\/?$/);
createRoot(document.getElementById('root')!).render(<PortfolioShowcase embedded projectId={match?decodeURIComponent(match[1]):undefined}/>);
