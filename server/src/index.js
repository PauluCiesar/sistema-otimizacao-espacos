import { createApp } from './app.js';
import { createStore } from './store.js';

const PORT = process.env.PORT || 3001;
const store = createStore({ persist: process.env.NODE_ENV !== 'test' });
const app = createApp({ store });

app.listen(PORT, () => {
  console.log(`[API] Sistema de Gestao de Espacos ouvindo em http://localhost:${PORT}`);
});
