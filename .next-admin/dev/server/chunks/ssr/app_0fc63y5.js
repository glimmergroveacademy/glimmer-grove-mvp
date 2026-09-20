module.exports = [
"[project]/app.js [app-ssr] (ecmascript, async loader)", ((__turbopack_context__) => {

__turbopack_context__.v((parentImport) => {
    return Promise.all([
  "server/chunks/ssr/_11y3y7c._.js",
  "server/chunks/ssr/node_modules_0ppe-md._.js"
].map((chunk) => __turbopack_context__.l(chunk))).then(() => {
        return parentImport("[project]/app.js [app-ssr] (ecmascript)");
    });
});
}),
];