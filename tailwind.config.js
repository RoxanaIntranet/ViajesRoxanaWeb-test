import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
    content: [
        './vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php',
        './storage/framework/views/*.php',
        './resources/views/**/*.blade.php',
        './resources/js/**/*.jsx',
        './resources/js/**/*.js',
    ],

    theme: {
        extend: {
            fontFamily: {
                sans: ['Figtree', ...defaultTheme.fontFamily.sans],
            },
            colors: {
                brand: {
                    DEFAULT: '#E53935',
                    dark: '#D32F2F',
                    navbar: '#d52e27',
                },
                surface: {
                    cream: '#F9F7F2',
                    input: '#F5F5F5',
                },
            },
            borderRadius: {
                auth: '1.5rem',
                input: '0.75rem',
            },
            boxShadow: {
                'auth-card': '0 8px 30px rgba(0, 0, 0, 0.08)',
            },
        },
    },

    plugins: [forms],
};
