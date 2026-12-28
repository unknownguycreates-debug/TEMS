import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from '@/App'
import { refreshOnReturn, resume } from '@/lib/account'
import { BACKEND, messageOf } from '@/lib/api'
import '@/index.css'

const root = createRoot(document.getElementById('root')!)
const start = () =>
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )

if (BACKEND)
  resume().then(
    () => (refreshOnReturn(), start()),
    (e) => root.render(<p role="alert" className="p-8">{messageOf(e)} Then refresh this page.</p>),
  )
else start()
