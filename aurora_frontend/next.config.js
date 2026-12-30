/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  output: 'export', // static files only, for GitHub Pages
  trailingSlash: true,
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
};
