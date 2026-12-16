import { createApp } from 'vue'
import { router } from './router'
import { pinia } from './store'
import App from './App.vue'

createApp(App).use(router).use(pinia).mount('#app')

const config = document.createElement('script')
config.src = import.meta.env.BASE_URL + 'js/mathjax.js'
config.onload = () => {
  const math = document.createElement('script')
  math.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js'
  document.head.append(math)
}
document.head.append(config)
