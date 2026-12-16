import { createApp } from 'vue'
import Studio from './Studio.vue'
import './studio.css'

if (window.top === window.self)
  createApp(Studio).mount('#app')
else
  document.body.textContent = '请在独立窗口打开写作后台。'
