import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'
import { initCloudSave } from '@/lib/playGames'

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)

// Restore/back up progress via Play Games Saved Games (native only, best-effort).
initCloudSave()
