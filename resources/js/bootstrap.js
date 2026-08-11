import axios from 'axios';
window.axios = axios;

window.axios.defaults.headers.common['X-Requested-With'] = 'XMLHttpRequest';

// No fijar X-CSRF-TOKEN desde el <meta>: Laravel prioriza ese header sobre la cookie
// XSRF-TOKEN. Tras login (session()->regenerate()) o "atrás" del navegador, el meta
// queda desfasado y provoca 419. Axios ya envía X-XSRF-TOKEN leyendo la cookie.
if (!document.cookie.split('; ').some((row) => row.startsWith('XSRF-TOKEN='))) {
    console.error('CSRF cookie not found: https://laravel.com/docs/csrf');
}
