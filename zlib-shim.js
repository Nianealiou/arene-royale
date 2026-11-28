/* Shim Zlib.Inflate for THREE.FBXLoader using pako */
window.Zlib = window.Zlib || {};
window.Zlib.Inflate = function (data) {
  this.data = data instanceof Uint8Array ? data : new Uint8Array(data);
};
window.Zlib.Inflate.prototype.decompress = function () {
  const out = pako.inflate(this.data);
  return out;
};
