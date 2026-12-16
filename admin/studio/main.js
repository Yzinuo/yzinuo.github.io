import { createApp } from 'vue'
import { config } from 'md-editor-v3'
import Studio from './Studio.vue'
import './studio.css'

// Do not load an unused third-party fullscreen script on the credential page.
config({ editorExtensions: { screenfull: { instance: { isEnabled: false } } } })

if (window.top === window.self)
  createApp(Studio).mount('#app')
else
  document.body.textContent = '请在独立窗口打开写作后台。'
