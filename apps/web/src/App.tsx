import { useState, useEffect } from 'react';

function App() {
  const [apiStatus, setApiStatus] = useState<string>('Checking...');

  useEffect(() => {
    const checkAPI = async () => {
      try {
        const response = await fetch(import.meta.env.VITE_API_URL?.replace('/api/v1', '/health') || 'http://localhost:3000/health');
        const data = await response.json();
        setApiStatus(data.status === 'healthy' ? 'Connected ✅' : 'Unhealthy ⚠️');
      } catch (error) {
        setApiStatus('Disconnected ❌');
      }
    };
    checkAPI();
  }, []);

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      fontFamily: 'system-ui, -apple-system, sans-serif'
    }}>
      <h1>Strap Production Tracker</h1>
      <p style={{ fontSize: '1.2em', color: '#666' }}>Development Environment</p>
      <div style={{
        marginTop: '2rem',
        padding: '1.5rem',
        border: '2px solid #e0e0e0',
        borderRadius: '8px',
        backgroundColor: '#f9f9f9'
      }}>
        <p><strong>API Status:</strong> {apiStatus}</p>
        <p><strong>Environment:</strong> {import.meta.env.VITE_ENV || 'development'}</p>
        <p><strong>API URL:</strong> {import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1'}</p>
      </div>
      <p style={{ marginTop: '2rem', color: '#888', fontSize: '0.9em' }}>
        Hot Module Replacement (HMR) is active - Try editing this file!
      </p>
    </div>
  );
}

export default App;
