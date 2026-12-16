import './styles/common.css'
import './styles/animate.css'
import 'uno.css'
import '@unocss/reset/tailwind.css'
import './styles/theme.css'
import './journal/journal.css'

if (import.meta.env.MODE === 'pages')
  import('./journal/pages')
else
  import('./server-app')
