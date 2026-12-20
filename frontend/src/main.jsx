import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import apiClient from './api/client'
import { createHttpAdapters } from './api/voyageAdapters'
import { createVoyageService } from './api/voyageService'

const voyage = createVoyageService(createHttpAdapters(apiClient))

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App voyage={voyage} />
  </React.StrictMode>,
)
