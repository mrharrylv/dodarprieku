import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import { AuthProvider } from './context/auth'
import { ToastProvider } from './context/toast'
import { SessionRoot } from './session/SessionRoot'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('#root missing from index.html')

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <SessionRoot>
          <AuthProvider>
            <App />
          </AuthProvider>
        </SessionRoot>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
)
