// Tiny static file server for the tests (no dependencies).
var http = require("http"), fs = require("fs"), path = require("path");
var TYPES = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".png": "image/png",
  ".webmanifest": "application/manifest+json", ".appcache": "text/cache-manifest", ".css": "text/css" };
module.exports = function start(root, port) {
  return new Promise(function (resolve) {
    var srv = http.createServer(function (req, res) {
      var p = decodeURIComponent(req.url.split("?")[0]); if (p === "/") p = "/index.html";
      var f = path.join(root, path.normalize(p).replace(/^([\\/]*\.\.)+/, ""));
      fs.readFile(f, function (err, data) {
        if (err) { res.writeHead(404); res.end("not found"); return; }
        res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(data);
      });
    });
    srv.listen(port, function () { resolve(srv); });
  });
};
