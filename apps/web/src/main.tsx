import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ApiError } from './lib/api';
import './styles/index.css';

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => {
      // Cuando el JWT de 8 h expira, las paginas seguian mostrando estados
      // vacios. Un 401 global cierra la sesion y vuelve al login.
      if (
        error instanceof ApiError &&
        error.status === 401 &&
        window.location.pathname !== '/login'
      ) {
        window.location.assign('/login');
      }
    },
  }),
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
