import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider } from './context/AuthContext';
import { EnumsProvider } from './context/EnumsContext';
import { Toaster } from 'react-hot-toast';
import { GOOGLE_CLIENT_ID } from './utils/config';

const root = ReactDOM.createRoot(document.getElementById('root'));

root.render(
  <React.StrictMode>
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <BrowserRouter>
        <AuthProvider>
          <EnumsProvider>
            <Toaster 
              position="top-right" 
              toastOptions={{
                duration: 4000,
                style: {
                  background: 'rgb(var(--color-surface))',
                  color: 'rgb(var(--color-content))',
                  border: '1px solid rgb(var(--color-border))',
                  borderRadius: '0.75rem',
                  fontSize: '0.875rem'
                }
              }}
            />
            <App />
          </EnumsProvider>
        </AuthProvider>
      </BrowserRouter>
    </GoogleOAuthProvider>
  </React.StrictMode>
);
